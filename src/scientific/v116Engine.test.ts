import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addPinnedMolecule,
  evaluateFtoNoveltyFromHits,
  evaluatePinnedComparison,
  generateProcessChemAndRfq,
  MAX_PINNED_MOLECULES,
  simulatePopPkAndPhase1Escalation,
} from './v116Engine';
import { PROTEIN_TARGETS, SCIENTIFIC_RAG_CORPUS } from './datasets';
import { evaluateAndRankCandidates } from './predictions';
import { V116_COPY } from '../i18n/v116Translations';

const EGFR_TARGET = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-EGFR') ?? PROTEIN_TARGETS[0];
const GCK_TARGET = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-GCK') ?? PROTEIN_TARGETS[0];

test('evaluateFtoNoveltyFromHits flags exact approved drug collision and generates de-collision hops', () => {
  const erlotinibSmiles = 'COCCOc1cc2ncnc(Nc3cccc(C#C)c3)c2cc1OCCOC';
  const report = evaluateFtoNoveltyFromHits({
    queryName: 'Erlotinib Query',
    querySmiles: erlotinibSmiles,
    target: EGFR_TARGET,
    livePubChemHits: [
      {
        cid: 176870,
        smiles: erlotinibSmiles,
        formula: 'C22H23N3O4',
        molecularWeight: 393.4,
        synonym: 'Erlotinib',
        iupacName: 'N-(3-ethynylphenyl)-6,7-bis(2-methoxyethoxy)quinazolin-4-amine',
      },
    ],
    sourceMode: 'pubchem-live',
    thresholdPct: 80,
  });

  assert.equal(report.riskTier, 'HIGH_COLLISION');
  assert.ok(report.maxTanimoto >= 0.99);
  assert.ok(report.neighbors.length >= 1);
  assert.equal(report.neighbors[0].pubchemUrl, 'https://pubchem.ncbi.nlm.nih.gov/compound/176870');
  assert.ok(report.deCollisionHops.length >= 2);
  assert.ok(report.deCollisionHops.every((h) => h.tanimotoToNearestPriorArt < report.maxTanimoto));
});

test('simulatePopPkAndPhase1Escalation runs N=100 Monte Carlo with CYP PM shift and valid RP2D cohort', () => {
  const { evaluations } = evaluateAndRankCandidates(
    [
      {
        id: 'MOL-PIRA',
        name: 'Piragliatin',
        smiles: 'CS(=O)(=O)c1ccc(cc1Cl)[C@@H](C[C@H]2CCC(=O)C2)C(=O)Nc3cnccn3',
      },
    ],
    GCK_TARGET,
    SCIENTIFIC_RAG_CORPUS
  );

  const report = simulatePopPkAndPhase1Escalation(evaluations[0], GCK_TARGET, {
    designType: 'BOIN',
    includeCypPmSubgroup: true,
  });

  assert.equal(report.virtualSubjectsCount, 100);
  assert.equal(report.cypPmPrevalencePct, 15);
  assert.ok(report.cypPmExposureFold > 1.4);
  assert.equal(report.cohorts.length, 5);
  assert.equal(report.cohorts.filter((c) => c.isRecommendedRp2d).length, 1);
  // Monotonic dose steps
  for (let i = 1; i < report.cohorts.length; i++) {
    assert.ok(report.cohorts[i].doseMgQd > report.cohorts[i - 1].doseMgQd);
  }
  // Percentile ordering on curve points at t > 0
  const t2 = report.pkCurveAtRp2d.find((pt) => pt.hour === 2);
  assert.ok(t2);
  assert.ok(t2.p95Nm >= t2.p50Nm && t2.p50Nm >= t2.p5Nm);
  assert.ok(report.cdxPlan.companionDiagnostic.includes('GCK'));
});

test('generateProcessChemAndRfq builds multi-step process route, PMI, CoG range, and CRO RFQ Markdown', () => {
  const report = generateProcessChemAndRfq(
    'COc1cc(N(C)CCN(C)C)c(NC(=O)C=C)cc1Nc2nccc(n2)c3cn(C)c4ccccc34',
    'Osimertinib',
    'EGFR'
  );
  assert.ok(report);
  assert.ok(report.stepCount >= 3 && report.stepCount <= 6);
  assert.ok(report.overallYieldPct > 15 && report.overallYieldPct < 95);
  assert.ok(report.totalPmi > 20);
  assert.ok(report.gmpKgCogUsdRange[1] > report.gmpKgCogUsdRange[0]);
  assert.ok(report.rfqMarkdown.includes('CRO Custom Synthesis Request for Quotation'));
  assert.ok(report.rfqMarkdown.includes('Osimertinib'));
});

test('Pin-to-Compare deduplicates, caps at 4 molecules, and computes metric winners', () => {
  const samples = [
    { name: 'Aspirin', smiles: 'CC(=O)OC1=CC=CC=C1C(=O)O' },
    { name: 'Erlotinib', smiles: 'COCCOc1cc2ncnc(Nc3cccc(C#C)c3)c2cc1OCCOC' },
    { name: 'Piragliatin', smiles: 'CS(=O)(=O)c1ccc(cc1Cl)[C@@H](C[C@H]2CCC(=O)C2)C(=O)Nc3cnccn3' },
    { name: 'Caffeine', smiles: 'CN1C=NC2=C1C(=O)N(C(=O)N2C)C' },
    { name: 'Metformin', smiles: 'CN(C)C(=N)NC(=N)N' },
  ];
  let pinned: ReturnType<typeof addPinnedMolecule> = [];
  for (const s of samples) {
    pinned = addPinnedMolecule(pinned, {
      ...s,
      sourceLabel: 'Explorer',
      targetSymbol: 'EGFR',
    });
  }
  assert.equal(pinned.length, MAX_PINNED_MOLECULES);

  const comp = evaluatePinnedComparison(pinned, EGFR_TARGET);
  assert.equal(comp.rows.length, MAX_PINNED_MOLECULES);
  assert.ok(comp.bestByMetric.mpoId);
  assert.ok(comp.bestByMetric.logSId);
  assert.ok(comp.bestByMetric.fihDoseId);
});

test('V116_COPY has exact nested key parity across zh, ja, and en', () => {
  const flatten = (obj: unknown, prefix = ''): string[] => {
    if (!obj || typeof obj !== 'object') return [prefix];
    return Object.entries(obj as Record<string, unknown>)
      .flatMap(([k, v]) => flatten(v, prefix ? `${prefix}.${k}` : k))
      .sort();
  };
  const zhKeys = flatten(V116_COPY.zh);
  const jaKeys = flatten(V116_COPY.ja);
  const enKeys = flatten(V116_COPY.en);
  assert.deepEqual(jaKeys, zhKeys);
  assert.deepEqual(enKeys, zhKeys);
});
