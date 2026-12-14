import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeMultiTargetSelectivity,
  generateLeadOptimizationAnalogs,
  parseResearchBundle,
  RESEARCH_BUNDLE_SCHEMA_VERSION,
  serializeResearchBundle,
} from './leadOptimization.ts';
import {
  DEFAULT_CANDIDATES_BY_TARGET,
  PROTEIN_TARGETS,
  SCIENTIFIC_RAG_CORPUS,
} from './datasets.ts';
import { evaluateAndRankCandidates } from './predictions.ts';
import { V14_TRANSLATIONS } from '../i18n/v14Translations.ts';

test('Lead Optimization generates valid R-group analogs with exact deltas against parent', () => {
  const gck = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-GCK')!;
  const aspirinSmiles = 'CC(=O)OC1=CC=CC=C1C(=O)O';
  const result = generateLeadOptimizationAnalogs(aspirinSmiles, 'Aspirin', gck, SCIENTIFIC_RAG_CORPUS);

  assert.ok(result, 'Expected non-null lead optimization result');
  assert.equal(result.targetSymbol, gck.symbol);
  assert.ok(result.analogs.length >= 4, `Expected >= 4 valid analogs, got ${result.analogs.length}`);

  const fluoro = result.analogs.find((a) => a.transformId === 'fluorination');
  assert.ok(fluoro, 'Expected fluorination analog');
  assert.ok(fluoro.deltaMw > 17 && fluoro.deltaMw < 20, `Expected F deltaMW ~18 Da, got ${fluoro.deltaMw}`);
  assert.equal(
    Number((fluoro.mw - result.parentMw).toFixed(2)),
    fluoro.deltaMw,
    'deltaMw must equal analog MW - parent MW'
  );
  assert.equal(
    Number((fluoro.dockingKcal - result.parentDockingKcal).toFixed(2)),
    fluoro.deltaDockingKcal,
    'deltaDockingKcal must equal analog docking - parent docking'
  );
});

test('Lead Optimization applies Cl->F bioisostere when parent contains Chlorine', () => {
  const egfr = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-EGFR')!;
  const dorzagliatin = DEFAULT_CANDIDATES_BY_TARGET['TARGET-GCK'][0];
  const result = generateLeadOptimizationAnalogs(
    dorzagliatin.smiles,
    dorzagliatin.name,
    egfr,
    SCIENTIFIC_RAG_CORPUS
  );
  assert.ok(result);
  assert.ok(
    result.analogs.some((a) => a.transformId === 'cl-to-f-bioisostere'),
    'Expected Cl->F bioisostere analog for chlorinated parent Dorzagliatin'
  );
});

test('Multi-Target Cross-Selectivity computes complete matrix and ΔΔG', () => {
  const gck = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-GCK')!;
  const pparg = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-PPARG')!;
  const glp1r = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-GLP1R')!;
  const cands = DEFAULT_CANDIDATES_BY_TARGET['TARGET-GCK'];
  const { evaluations } = evaluateAndRankCandidates(cands, gck, SCIENTIFIC_RAG_CORPUS);

  const matrix = computeMultiTargetSelectivity(evaluations, [pparg, gck, glp1r], gck.targetId);
  assert.equal(matrix.targets.length, 3);
  assert.equal(matrix.targets[0].targetId, 'TARGET-GCK', 'Primary target must be column 0');
  assert.equal(matrix.rows.length, evaluations.length);

  for (const row of matrix.rows) {
    assert.equal(row.cells.length, 3);
    const expectedDelta = Number(
      (row.primaryAffinityKcalMol - row.bestOffTargetAffinityKcalMol).toFixed(2)
    );
    assert.equal(row.selectivityDeltaDeltaG, expectedDelta);
    assert.ok(['高选择性', '选择性均衡', '脱靶警示'].includes(row.selectivityStatus));
  }
});

test('Research Project Bundle round-trips cleanly and rejects invalid or oversized payloads', () => {
  const gck = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-GCK')!;
  const cands = DEFAULT_CANDIDATES_BY_TARGET['TARGET-GCK'].slice(0, 3);

  const serialized = serializeResearchBundle({
    researchId: 'RES-2026-0099',
    locale: 'zh',
    target: gck,
    researchGoal: 'Validate GCK activator leads',
    candidates: cands,
    aiReport: null,
    chatTurns: [
      {
        id: 'MSG-1',
        runId: 'RES-2026-0099',
        role: 'user',
        content: 'Compare Dorzagliatin vs Piragliatin',
        citedDocIds: [],
        modelName: 'user',
        createdAtIso: '2026-12-11T00:00:00.000Z',
      },
    ],
  });

  const parsed = parseResearchBundle(serialized);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.bundle.schemaVersion, RESEARCH_BUNDLE_SCHEMA_VERSION);
    assert.equal(parsed.bundle.target.targetId, 'TARGET-GCK');
    assert.equal(parsed.bundle.candidates.length, 3);
    assert.equal(parsed.bundle.chatTurns.length, 1);
  }

  assert.equal(parseResearchBundle('not valid json').ok, false);
  assert.equal(parseResearchBundle(JSON.stringify({ schemaVersion: '9.0.0' })).ok, false);
  assert.equal(parseResearchBundle('x'.repeat(600_000)).ok, false);
});

test('V14 translations have exact key parity across zh, ja, and en', () => {
  const flattenKeys = (obj: Record<string, unknown>, prefix = ''): string[] =>
    Object.entries(obj)
      .flatMap(([k, v]) =>
        v && typeof v === 'object' && !Array.isArray(v)
          ? flattenKeys(v as Record<string, unknown>, `${prefix}${k}.`)
          : [`${prefix}${k}`]
      )
      .sort();

  const zhKeys = flattenKeys(V14_TRANSLATIONS.zh as unknown as Record<string, unknown>);
  const jaKeys = flattenKeys(V14_TRANSLATIONS.ja as unknown as Record<string, unknown>);
  const enKeys = flattenKeys(V14_TRANSLATIONS.en as unknown as Record<string, unknown>);

  assert.deepEqual(zhKeys, jaKeys);
  assert.deepEqual(zhKeys, enKeys);
});
