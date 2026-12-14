import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDeterministicEvolutionFallback,
  buildPreIndMarkdownDossier,
  buildSampleWetLabBenchmarkCsv,
  computeWetLabParityBenchmark,
  diagnoseLeadBottlenecks,
  evaluateAdcPayloadLinker,
  evaluateCombinationSynergy,
  evaluateEvolutionTrajectory,
  evaluateProtacDegrader,
} from './v114Engine';
import {
  buildFallbackDeNovoForTarget,
  buildFallbackTargetsForQuery,
  runAutomatedDryLabAutopilot,
  targetCandidateToProteinTarget,
  validateDeNovoCandidates,
} from './discoveryEngine';
import { DEFAULT_CANDIDATES_BY_TARGET, PROTEIN_TARGETS } from './datasets';
import { evaluateAndRankCandidates } from './predictions';
import { V114_COPY } from '../i18n/v114Translations';

function collectKeys(obj: unknown, prefix = ''): string[] {
  if (!obj || typeof obj !== 'object') return [prefix];
  return Object.entries(obj as Record<string, unknown>)
    .flatMap(([k, v]) => collectKeys(v, prefix ? `${prefix}.${k}` : k))
    .sort();
}

test('diagnoseLeadBottlenecks & evaluateEvolutionTrajectory execute R0->R3 trajectory cleanly', () => {
  const targets = buildFallbackTargetsForQuery('Triple-Negative Breast Cancer (TNBC)');
  const proteinTarget = targetCandidateToProteinTarget(targets[0]);
  const deNovo = validateDeNovoCandidates(buildFallbackDeNovoForTarget(targets[0].symbol, 'oral_fic'));
  const dossier = runAutomatedDryLabAutopilot(proteinTarget, deNovo, 'oral_fic');

  const bottlenecks = diagnoseLeadBottlenecks(dossier.lead, 'oral_fic');
  assert.ok(bottlenecks.length >= 1, 'Should diagnose at least one optimization bottleneck');

  const evolvedInputs = buildDeterministicEvolutionFallback(
    dossier.lead.evaluation.name,
    dossier.lead.evaluation.smiles,
    bottlenecks
  );
  assert.ok(evolvedInputs.length >= 2, 'Deterministic fallback should produce valid SMILES rounds');

  const traj = evaluateEvolutionTrajectory(proteinTarget, dossier.lead, evolvedInputs, 'oral_fic');
  assert.equal(traj.rounds[0].round, 0);
  assert.ok(traj.rounds.length >= 2, 'Should include baseline R0 plus evolved rounds');
  assert.ok(traj.bestSnapshot.mpoScore > 0);
  assert.ok(traj.bestSnapshot.offTargetTotal === 8);
});

test('evaluateProtacDegrader produces bRo5 metrics and bell-shaped Hook-Effect curve', () => {
  const target = PROTEIN_TARGETS[0];
  const { evaluations } = evaluateAndRankCandidates(
    DEFAULT_CANDIDATES_BY_TARGET[target.targetId],
    target,
    []
  );
  const lead = evaluations[0];

  const crbnRigid = evaluateProtacDegrader(lead, 'crbn_lenalidomide', 'rigid_piperazine');
  const vhlPeg4 = evaluateProtacDegrader(lead, 'vhl_vh032', 'peg4');

  assert.ok(crbnRigid.totalMw > lead.descriptors.molecularWeight + 250);
  assert.ok(vhlPeg4.totalMw > crbnRigid.totalMw, 'VHL+PEG4 should be heavier than CRBN+Rigid');
  assert.equal(crbnRigid.hookCurve.length, 11);
  // Hook effect: degradation peaks at intermediate concentration and drops at 10 uM
  const peak = Math.max(...crbnRigid.hookCurve.map((p) => p.degradationPct));
  const highConc = crbnRigid.hookCurve[crbnRigid.hookCurve.length - 1].degradationPct;
  assert.ok(peak > highConc, 'Bell-shaped Hook-Effect should show reduced degradation at 10 uM');
});

test('evaluateAdcPayloadLinker differentiates cleavable bystander vs non-cleavable confined ADC', () => {
  const target = PROTEIN_TARGETS[0];
  const { evaluations } = evaluateAndRankCandidates(
    DEFAULT_CANDIDATES_BY_TARGET[target.targetId],
    target,
    []
  );
  const payload = evaluations[0];

  const cleavable = evaluateAdcPayloadLinker(payload, 'ggfg_dxd', 8);
  const nonCleavable = evaluateAdcPayloadLinker(payload, 'smcc_noncleavable', 4);

  assert.ok(cleavable.bystanderScore > nonCleavable.bystanderScore);
  assert.ok(nonCleavable.plasmaHalfLifeDays > cleavable.plasmaHalfLifeDays);
  assert.ok(cleavable.adcTherapeuticIndex > 0);
});

test('buildPreIndMarkdownDossier produces structured Pre-IND & Markush patent summary', () => {
  const targets = buildFallbackTargetsForQuery('Alzheimer Neuroinflammation');
  const proteinTarget = targetCandidateToProteinTarget(targets[0]);
  const deNovo = validateDeNovoCandidates(buildFallbackDeNovoForTarget(targets[0].symbol, 'cns_bic'));
  const dossier = runAutomatedDryLabAutopilot(proteinTarget, deNovo, 'cns_bic');

  const md = buildPreIndMarkdownDossier({
    target: proteinTarget,
    diseaseQuery: 'Alzheimer Neuroinflammation',
    dossier,
    trials: {
      query: 'NLRP3',
      totalFetched: 1,
      phaseCounts: { PHASE2: 1 },
      studies: [
        {
          nctId: 'NCT05999999',
          title: 'Phase 2 Study of NLRP3 Inhibitor in Early AD',
          phase: 'PHASE2',
          status: 'RECRUITING',
          sponsor: 'Academic Consortium',
          conditions: ['Alzheimer Disease'],
          enrollment: 120,
          url: 'https://clinicaltrials.gov/study/NCT05999999',
        },
      ],
      source: 'ClinicalTrials.gov API v2',
      fetchedAt: new Date().toISOString(),
    },
  });

  assert.ok(md.includes('# Pre-IND Candidate Nomination & Markush IP Summary'));
  assert.ok(md.includes('NCT05999999'));
  assert.ok(md.includes('Formula (I)'));
});

test('evaluateCombinationSynergy & computeWetLabParityBenchmark compute valid synergy and R2/RMSE', () => {
  const target = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-EGFR') ?? PROTEIN_TARGETS[0];
  const { evaluations } = evaluateAndRankCandidates(
    DEFAULT_CANDIDATES_BY_TARGET[target.targetId],
    target,
    []
  );

  const combo = evaluateCombinationSynergy(evaluations[0], target, 'osimertinib');
  assert.ok(combo.blissSynergyScore >= 20 && combo.blissSynergyScore <= 95);
  assert.ok(combo.cypDdiOverlapRiskPct >= 10 && combo.cypDdiOverlapRiskPct <= 96);

  const sampleCsv = buildSampleWetLabBenchmarkCsv(evaluations, target);
  const bench = computeWetLabParityBenchmark(sampleCsv, evaluations, target, 'pIC50');
  assert.equal(bench.error, undefined);
  assert.equal(bench.matchedCount, evaluations.length);
  assert.ok(bench.rmse >= 0 && bench.rmse < 1.0);
  assert.ok(bench.withinHalfLogPct >= 50);

  // Oversized / empty safety check
  const emptyCheck = computeWetLabParityBenchmark('', evaluations, target, 'logS');
  assert.ok(Boolean(emptyCheck.error));
});

test('V114_COPY has exact nested key parity across zh, ja, and en', () => {
  const zhKeys = collectKeys(V114_COPY.zh);
  const jaKeys = collectKeys(V114_COPY.ja);
  const enKeys = collectKeys(V114_COPY.en);
  assert.deepEqual(zhKeys, jaKeys);
  assert.deepEqual(zhKeys, enKeys);
});
