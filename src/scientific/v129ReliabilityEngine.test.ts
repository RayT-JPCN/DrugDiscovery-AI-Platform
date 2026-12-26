import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CANDIDATES_BY_TARGET, PROTEIN_TARGETS, SCIENTIFIC_RAG_CORPUS } from './datasets';
import { evaluateAndRankCandidates } from './predictions';
import { runAutomatedDryLabAutopilot, validateDeNovoCandidates } from './discoveryEngine';
import {
  analyzeChiralityAndSaBreakdown,
  assessTargetDruggabilityAdvice,
  buildConfidenceBadges,
  buildMarkushPatentSearchBrief,
  buildOfficialResearchBundleJson,
  buildRankingConsistencyReport,
  buildReproducibilityManifest,
  buildStandardizedExportFilename,
  buildWetLabExperimentDesignPlan,
  runCrossTargetConsistencyAudit,
} from './v129ReliabilityEngine';
import { isChunkLoadErrorMessage } from '../utils/lazyWithRetry';

test('buildRankingConsistencyReport detects Piragliatin/Dorzagliatin GCK inversion and computes clinical Spearman rho', () => {
  const gck = PROTEIN_TARGETS.find((t) => t.symbol.includes('GCK'))!;
  const cands = DEFAULT_CANDIDATES_BY_TARGET[gck.targetId];
  const { evaluations: evals } = evaluateAndRankCandidates(cands, gck, SCIENTIFIC_RAG_CORPUS);

  const report = buildRankingConsistencyReport(evals, gck.symbol);
  assert.equal(report.rows.length, evals.length);
  assert.ok(report.invertedCount >= 2, 'Should flag Dorzagliatin promotion and Piragliatin demotion');
  const pira = report.rows.find((r) => r.name.toLowerCase().includes('piragliatin'));
  const dorz = report.rows.find((r) => r.name.toLowerCase().includes('dorzagliatin'));
  assert.ok(pira && pira.inversionDirection === 'DEMOTED');
  assert.ok(dorz && dorz.inversionDirection === 'PROMOTED');
  assert.equal(report.moaClinicalRho, 1);
});

test('assessTargetDruggabilityAdvice returns explicit degradation pivot for TCF7L2 and SLC30A8 instead of skipping', () => {
  const tcf = assessTargetDruggabilityAdvice({
    symbol: 'TCF7L2',
    druggabilityScore: 34,
    evidenceScore: 95,
    pocketType: 'PPI Interface',
  });
  assert.equal(tcf.needsDegradation, true);
  assert.equal(tcf.severity, 'HARD_UNDRUGGABLE');
  assert.ok(tcf.recommendedModalityZh.includes('PROTAC'));

  const slc = assessTargetDruggabilityAdvice({
    symbol: 'SLC30A8',
    druggabilityScore: 42,
    evidenceScore: 92,
    pocketType: 'Allosteric',
  });
  assert.equal(slc.needsDegradation, true);
  assert.ok(slc.recommendedModalityEn.includes('siRNA'));
});

test('buildMarkushPatentSearchBrief includes explicit legal non-novelty disclaimer and target/SMILES metadata', () => {
  const gck = PROTEIN_TARGETS.find((t) => t.symbol.includes('GCK'))!;
  const brief = buildMarkushPatentSearchBrief({
    moleculeName: 'Dorzagliatin',
    smiles: DEFAULT_CANDIDATES_BY_TARGET[gck.targetId][0].smiles,
    target: gck,
    maxTanimoto: 0.72,
    nearestDrug: 'HMS5552',
  });
  assert.ok(brief.includes('绝不构成专利新颖性'));
  assert.ok(brief.includes('Markush'));
  assert.ok(brief.includes('UniProt'));
  assert.ok(brief.includes('C07D'));
});

test('analyzeChiralityAndSaBreakdown decomposes stereocenters and SA components', () => {
  const chiral = analyzeChiralityAndSaBreakdown(
    'CC(C)C[C@@H](C(=O)NC1=NN(C=C1)C[C@H](CO)O)N2CC(=CC2=O)OC3=CC=CC=C3Cl',
    3.6
  );
  assert.equal(chiral.specifiedStereoCenters, 2);
  assert.equal(chiral.rLikeCount, 1);
  assert.equal(chiral.sLikeCount, 1);
  assert.ok(chiral.stereoPenalty > 0);
  assert.ok(chiral.keyDisconnection.includes('Amide'));
});

test('buildWetLabExperimentDesignPlan generates synthesis steps, Tier-1 assays, and positive/negative controls', () => {
  const gck = PROTEIN_TARGETS.find((t) => t.symbol.includes('GCK'))!;
  const deNovo = validateDeNovoCandidates(
    DEFAULT_CANDIDATES_BY_TARGET[gck.targetId].slice(0, 3).map((c) => ({
      name: c.name,
      smiles: c.smiles,
      designRationale: 'Allosteric GKA',
      mechanismHypothesis: 'Glucose-dependent activation',
      scaffoldClass: 'GKA',
    }))
  );
  const dossier = runAutomatedDryLabAutopilot(gck, deNovo, 'oral_fic');
  const plan = buildWetLabExperimentDesignPlan(dossier);
  assert.ok(plan.criticalAssays.length >= 4);
  assert.ok(plan.positiveControl.name.includes('Dorzagliatin'));
  assert.ok(plan.negativeControl.name.includes('Piragliatin'));
});

test('runCrossTargetConsistencyAudit catches covalent warhead mismatch in chronic metabolic target', () => {
  const gck = PROTEIN_TARGETS.find((t) => t.symbol.includes('GCK'))!;
  const cands = [
    ...DEFAULT_CANDIDATES_BY_TARGET[gck.targetId].slice(0, 2),
    {
      id: 'COV-TEST',
      name: 'Acrylamide Test',
      smiles: 'C=CC(=O)Nc1ccccc1',
    },
  ];
  const { evaluations: evals } = evaluateAndRankCandidates(cands, gck, SCIENTIFIC_RAG_CORPUS);
  const audit = runCrossTargetConsistencyAudit(
    {
      researchId: 'RES-TEST',
      createdAt: new Date().toISOString(),
      target: gck,
      tasks: {
        molecularProperties: true,
        esolSolubility: true,
        tox21Screening: true,
        admetPrediction: true,
        literatureReview: false,
        candidatePrioritization: true,
      },
      evaluations: evals,
      retrievedDocuments: [],
      agentLogs: [],
      aiReport: null,
    },
    PROTEIN_TARGETS
  );
  assert.equal(audit.overallStatus, 'INCONSISTENT');
  assert.ok(audit.findings.some((f) => f.severity === 'CONFLICT'));
});

test('reproducibility manifest, confidence badges, standardized export naming, and chunk-error detection work cleanly', () => {
  const gck = PROTEIN_TARGETS.find((t) => t.symbol.includes('GCK'))!;
  const { evaluations: evals } = evaluateAndRankCandidates(
    DEFAULT_CANDIDATES_BY_TARGET[gck.targetId],
    gck,
    SCIENTIFIC_RAG_CORPUS
  );

  const manifest = buildReproducibilityManifest({
    target: gck,
    stageLabel: 'Predictions',
    smilesList: evals.map((e) => e.smiles),
    timestampIso: '2026-12-20T06:00:00.000Z',
  });
  assert.ok(manifest.manifestId.startsWith('REP-20261220-'));
  assert.ok(manifest.inputFingerprint.startsWith('FNV32-'));

  const badges = buildConfidenceBadges({ evaluation: evals[0], target: gck });
  assert.equal(badges.length, 4);
  assert.ok(badges.some((b) => b.id === 'af3-iptm' && b.valueText.includes('ipTM')));
  assert.ok(badges.some((b) => b.id === 'vina-md' && b.caveatZh.includes('100ns MD')));

  const filename = buildStandardizedExportFilename(
    'GCK (Glucokinase)',
    'Stage5_Dossier',
    'json',
    '2026-12-20'
  );
  assert.equal(filename, '2026-12-20_GCK_Stage5_Dossier.json');

  const bundle = JSON.parse(
    buildOfficialResearchBundleJson({
      target: gck,
      stageLabel: 'Predictions',
      evaluations: evals,
    })
  );
  assert.equal(bundle.schema, 'WANGCAI_OFFICIAL_RESEARCH_BUNDLE_V1');
  assert.equal(bundle.candidates.length, evals.length);

  assert.equal(
    isChunkLoadErrorMessage('Failed to fetch dynamically imported module: /assets/DiscoveryAutopilotView.js'),
    true
  );
  assert.equal(isChunkLoadErrorMessage('Normal syntax error'), false);
});
