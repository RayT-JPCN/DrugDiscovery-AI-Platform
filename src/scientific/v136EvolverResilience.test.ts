import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeMolecule } from './smiles';
import {
  buildDeterministicEvolutionFallback,
  buildEvolutionCacheKey,
  withAsyncTimeout,
  type EvolutionBottleneck,
} from './v114Engine';
import { UpstreamCircuitBreaker } from './v135Engine';

const SAMPLE_BOTTLENECKS: EvolutionBottleneck[] = [
  {
    code: 'OFF_TARGET_HERG',
    severity: 'HIGH',
    metricSummary: 'hERG IC50 2.1 uM (HIGH)',
    remediationDirective: 'Attenuate basic amine pKa and lower cLogP.',
  },
  {
    code: 'HIGH_FIH_DOSE',
    severity: 'MEDIUM',
    metricSummary: 'FIH QD 240 mg/day',
    remediationDirective: 'Block CYP3A4 soft spots with aryl fluorination.',
  },
];

test('withAsyncTimeout resolves fast promises and rejects stalled promises with TimeoutError', async () => {
  const fastResult = await withAsyncTimeout(Promise.resolve('ok-fast'), 500, 'Should not timeout');
  assert.equal(fastResult, 'ok-fast');

  const stalled = new Promise<string>(() => {
    // intentionally never resolves
  });
  await assert.rejects(
    () => withAsyncTimeout(stalled, 260, 'Evolution timed out'),
    (err: unknown) => {
      assert.ok(err instanceof Error);
      assert.equal(err.name, 'TimeoutError');
      assert.match(err.message, /Evolution timed out/);
      return true;
    }
  );
});

test('buildDeterministicEvolutionFallback always generates 3 distinct chemically valid rounds across diverse scaffolds', () => {
  const parents = [
    { name: 'LPAR1-IPF-05', smiles: 'Cc1onc(-c2ccc(C(=O)NC(C)c3ccc(Cl)cc3)cc2)c1C(=O)O' },
    { name: 'Dorzagliatin', smiles: 'CC(C)C[C@@H](C(=O)NC1=NN(C=C1)C[C@H](CO)O)N2CC(=CC2=O)OC3=CC=CC=C3Cl' },
    { name: 'Osimertinib', smiles: 'COc1cc(N(C)CCN(C)C)c(NC(=O)C=C)cc1Nc2nccc(n2)c3cn(C)c4ccccc34' },
    { name: 'SimpleAcid', smiles: 'CC(=O)Oc1ccccc1C(=O)O' },
  ];

  for (const parent of parents) {
    const parentCanon = analyzeMolecule(parent.smiles);
    assert.ok(parentCanon.success);

    const rounds = buildDeterministicEvolutionFallback(
      parent.name,
      parent.smiles,
      SAMPLE_BOTTLENECKS,
      'zh'
    );
    assert.equal(rounds.length, 3, `Expected 3 valid rounds for ${parent.name}`);
    const seen = new Set<string>([parentCanon.descriptors.canonicalSmiles]);
    for (let i = 0; i < rounds.length; i += 1) {
      const r = rounds[i];
      assert.equal(r.round, i + 1);
      const parsed = analyzeMolecule(r.smiles);
      assert.ok(parsed.success, `Round ${r.round} SMILES invalid for ${parent.name}: ${r.smiles}`);
      assert.ok(!seen.has(parsed.descriptors.canonicalSmiles), `Duplicate SMILES in ${parent.name} R${r.round}`);
      seen.add(parsed.descriptors.canonicalSmiles);
    }
  }
});

test('UpstreamCircuitBreaker opens on consecutive evolution timeouts, reports cooldown, recovers via HALF_OPEN, and resets cleanly', () => {
  const cb = new UpstreamCircuitBreaker({ failureThreshold: 3, cooldownMs: 30_000 });
  const t0 = 1_700_000_000_000;

  assert.equal(cb.canRequest('gemini-evolve', t0), true);
  cb.recordFailure('gemini-evolve', t0 + 100);
  cb.recordFailure('gemini-evolve', t0 + 200);
  assert.equal(cb.getSnapshot('gemini-evolve', t0 + 200).state, 'CLOSED');

  cb.recordFailure('gemini-evolve', t0 + 300);
  assert.equal(cb.getSnapshot('gemini-evolve', t0 + 300).state, 'OPEN');
  assert.equal(cb.canRequest('gemini-evolve', t0 + 5_000), false);
  assert.ok(cb.remainingCooldownMs('gemini-evolve', t0 + 5_000) > 20_000);

  // After cooldown -> transitions to HALF_OPEN
  assert.equal(cb.canRequest('gemini-evolve', t0 + 31_000), true);
  assert.equal(cb.getSnapshot('gemini-evolve', t0 + 31_000).state, 'HALF_OPEN');

  // Success closes breaker
  cb.recordSuccess('gemini-evolve');
  assert.equal(cb.getSnapshot('gemini-evolve', t0 + 31_100).state, 'CLOSED');
  assert.equal(cb.getSnapshot('gemini-evolve', t0 + 31_100).consecutiveFailures, 0);

  // Manual reset returns an OPEN breaker to CLOSED immediately
  cb.recordFailure('gemini-evolve', t0 + 40_000);
  cb.recordFailure('gemini-evolve', t0 + 40_100);
  cb.recordFailure('gemini-evolve', t0 + 40_200);
  assert.equal(cb.getSnapshot('gemini-evolve', t0 + 40_300).state, 'OPEN');
  const resetSnap = cb.reset('gemini-evolve');
  assert.equal(resetSnap.state, 'CLOSED');
  assert.equal(resetSnap.consecutiveFailures, 0);
});

test('buildEvolutionCacheKey is deterministic and distinguishes target, seed, and bottlenecks', () => {
  const k1 = buildEvolutionCacheKey({
    targetSymbol: 'lpar1',
    parentCanonicalSmiles: 'Cc1ccccc1',
    modality: 'oral_fic',
    locale: 'zh',
    bottleneckCodes: ['HIGH_FIH_DOSE', 'OFF_TARGET_HERG'],
    seed: 42,
  });
  const k2 = buildEvolutionCacheKey({
    targetSymbol: 'LPAR1',
    parentCanonicalSmiles: 'Cc1ccccc1',
    modality: 'oral_fic',
    locale: 'zh',
    bottleneckCodes: ['OFF_TARGET_HERG', 'HIGH_FIH_DOSE'],
    seed: 42,
  });
  const k3 = buildEvolutionCacheKey({
    targetSymbol: 'LPAR1',
    parentCanonicalSmiles: 'Cc1ccccc1',
    modality: 'oral_fic',
    locale: 'zh',
    bottleneckCodes: ['OFF_TARGET_HERG', 'HIGH_FIH_DOSE'],
    seed: 99,
  });
  assert.equal(k1, k2);
  assert.notEqual(k1, k3);
});
