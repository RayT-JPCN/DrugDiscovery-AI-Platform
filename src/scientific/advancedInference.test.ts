import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CANDIDATES_BY_TARGET,
  PROTEIN_TARGETS,
  SCIENTIFIC_RAG_CORPUS,
} from './datasets';
import { evaluateAndRankCandidates } from './predictions';
import {
  computeActiveLearningPlan,
  computeMutationalResistance,
  computeRedTeamAudit,
  runBeamSearchOptimization,
} from './advancedInference';
import { V16_TRANSLATIONS } from '../i18n/v16Translations';

const gckTarget = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-GCK')!;
const egfrTarget = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-EGFR')!;

test('computeRedTeamAudit returns valid Decision Gate, Pro/Con evidence, and detects covalent risk on EGFR Osimertinib', () => {
  const { evaluations } = evaluateAndRankCandidates(
    DEFAULT_CANDIDATES_BY_TARGET['TARGET-EGFR'],
    egfrTarget,
    SCIENTIFIC_RAG_CORPUS
  );
  const osimertinib = evaluations.find((e) => e.name.toLowerCase().includes('osimertinib'))!;
  assert.ok(osimertinib, 'Osimertinib should exist in EGFR preset');

  const audit = computeRedTeamAudit(osimertinib, egfrTarget);
  assert.ok(['GO', 'CONDITIONAL_GO', 'NO_GO'].includes(audit.decisionGate));
  assert.ok(audit.gateScore >= 12 && audit.gateScore <= 98);
  assert.ok(
    audit.contradictions.some((c) => c.code === 'covalent_selectivity_risk'),
    'Red-Team critic should flag covalent selectivity risk for Osimertinib'
  );
  assert.ok(audit.verificationChecklist.includes('gate_covalent_ms_audit'));
});

test('computeActiveLearningPlan computes Gaussian EI, UCB, novelty, and recommends a non-empty Next-Wave Assay Panel', () => {
  const { evaluations } = evaluateAndRankCandidates(
    DEFAULT_CANDIDATES_BY_TARGET['TARGET-GCK'],
    gckTarget,
    SCIENTIFIC_RAG_CORPUS
  );
  const plan = computeActiveLearningPlan(evaluations, gckTarget);
  assert.equal(plan.candidates.length, evaluations.length);
  assert.ok(plan.recommendedWaveIds.length >= 2 && plan.recommendedWaveIds.length <= 3);
  assert.ok(plan.expectedUncertaintyDropPct >= 18 && plan.expectedUncertaintyDropPct <= 58);

  // Verify UCB descending ordering and presence of EXPLOIT
  for (let i = 1; i < plan.candidates.length; i++) {
    assert.ok(plan.candidates[i - 1].ucbScore >= plan.candidates[i].ucbScore);
  }
  assert.ok(plan.candidates.some((c) => c.action === 'EXPLOIT'));
  for (const c of plan.candidates) {
    assert.ok(c.expectedImprovement >= 0);
    assert.ok(c.structuralNovelty > 0 && c.structuralNovelty <= 1);
    assert.ok(c.informationGainScore >= 15 && c.informationGainScore <= 98);
  }
});

test('computeMutationalResistance flags severe C797S resistance loss for covalent EGFR inhibitor Osimertinib', () => {
  const { evaluations } = evaluateAndRankCandidates(
    DEFAULT_CANDIDATES_BY_TARGET['TARGET-EGFR'],
    egfrTarget,
    SCIENTIFIC_RAG_CORPUS
  );
  const resistance = computeMutationalResistance(evaluations, egfrTarget);
  assert.ok(resistance.mutations.some((m) => m.mutationId === 'EGFR-C797S'));
  assert.ok(resistance.mostResilientMoleculeId);

  const osiProfile = resistance.candidates.find((c) =>
    c.moleculeName.toLowerCase().includes('osimertinib')
  )!;
  const c797s = osiProfile.cells.find((c) => c.mutationId === 'EGFR-C797S')!;
  assert.ok(c797s.deltaDeltaGKcal > 2.0, `Expected >2.0 kcal/mol loss at C797S, got ${c797s.deltaDeltaGKcal}`);
  assert.equal(c797s.status, 'RESISTANT_LOSS');
  assert.ok(c797s.kiFoldChange > 15);
});

test('runBeamSearchOptimization explores Gen 1 -> Gen 2 trajectories with valid distinct transforms and finite deltas', () => {
  const piragliatin = DEFAULT_CANDIDATES_BY_TARGET['TARGET-GCK'][1];
  const res = runBeamSearchOptimization(
    piragliatin.smiles,
    piragliatin.name,
    gckTarget,
    SCIENTIFIC_RAG_CORPUS,
    3
  );
  assert.ok(res, 'Beam search should return a valid optimization result');
  assert.ok(res.exploredNodes > 6, 'Should explore multiple Gen 1 and Gen 2 nodes');
  assert.ok(res.trajectories.length >= 1 && res.trajectories.length <= 6);
  for (const t of res.trajectories) {
    assert.notEqual(t.gen1TransformId, t.gen2TransformId, 'Gen 2 must apply a complementary transform');
    assert.ok(Number.isFinite(t.deltaScore));
    assert.ok(Number.isFinite(t.deltaDockingKcal));
    assert.ok(t.gen2IpTm > 0 && t.gen2IpTm < 1);
  }
});

test('V16_TRANSLATIONS have exact nested key parity across zh, ja, and en', () => {
  const flattenKeys = (obj: Record<string, unknown>, prefix = ''): string[] => {
    const out: string[] = [];
    for (const [k, v] of Object.entries(obj)) {
      const full = prefix ? `${prefix}.${k}` : k;
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        out.push(...flattenKeys(v as Record<string, unknown>, full));
      } else {
        out.push(full);
      }
    }
    return out.sort();
  };
  const zhKeys = flattenKeys(V16_TRANSLATIONS.zh as unknown as Record<string, unknown>);
  const jaKeys = flattenKeys(V16_TRANSLATIONS.ja as unknown as Record<string, unknown>);
  const enKeys = flattenKeys(V16_TRANSLATIONS.en as unknown as Record<string, unknown>);
  assert.deepEqual(zhKeys, jaKeys);
  assert.deepEqual(zhKeys, enKeys);
});
