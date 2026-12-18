import test from 'node:test';
import assert from 'node:assert/strict';
import { PROTEIN_TARGETS, SCIENTIFIC_RAG_CORPUS } from './datasets';
import { evaluateAndRankCandidates } from './predictions';
import { V122_COPY } from '../i18n/v122Translations';
import {
  analyzeSarActivityCliffs,
  buildSessionSnapshotJson,
  evaluateAdcPayload,
  evaluateGlobalRegulatoryAndLandscape,
  evaluateProtacDesign,
  parseAndValidateSessionSnapshot,
  simulateSteadyStatePk,
} from './v122Engine';

const egfrTarget = PROTEIN_TARGETS.find((t) => t.symbol.toUpperCase().includes('EGFR')) ?? PROTEIN_TARGETS[0];
const gckTarget = PROTEIN_TARGETS.find((t) => t.symbol.toUpperCase().includes('GCK')) ?? PROTEIN_TARGETS[0];

const { evaluations: egfrBatch } = evaluateAndRankCandidates(
  [
    {
      id: 'osi',
      name: 'Osimertinib',
      smiles: 'COc1cc(N(C)CCN(C)C)c(NC(=O)C=C)cc1Nc2nccc(n2)c3cn(C)c4ccccc34',
    },
    {
      id: 'osi-f',
      name: 'Osimertinib-FluoroAnalog',
      smiles: 'COc1cc(N(C)CCN(C)C)c(NC(=O)C=C)cc1Nc2nccc(n2)c3cn(C)c4ccc(F)cc34',
    },
    {
      id: 'gef',
      name: 'Gefitinib',
      smiles: 'COc1cc2ncnc(Nc3ccc(F)c(Cl)c3)c2cc1OCCCN4CCOCC4',
    },
  ],
  egfrTarget,
  SCIENTIFIC_RAG_CORPUS
);

const osiEval = egfrBatch[0];

test('evaluateProtacDesign & evaluateAdcPayload respond accurately to E3 ligase, linker rigidity, and DAR changes', () => {
  const crbnRigid = evaluateProtacDesign(osiEval, egfrTarget, {
    e3Ligase: 'CRBN',
    linkerClass: 'RIGID_PIPERAZINE',
    linkerLengthAtoms: 8,
  });
  const vhlPeg = evaluateProtacDesign(osiEval, egfrTarget, {
    e3Ligase: 'VHL',
    linkerClass: 'PEG',
    linkerLengthAtoms: 14,
  });

  assert.equal(crbnRigid.bro5Axes.length, 5);
  assert.ok(vhlPeg.chimeraMw > crbnRigid.chimeraMw);
  assert.ok(vhlPeg.abbvieMps > crbnRigid.abbvieMps);
  assert.ok(crbnRigid.cooperativityAlpha > vhlPeg.cooperativityAlpha);

  const dar2 = evaluateAdcPayload(osiEval, { dar: 2, linkerClass: 'CLEAVABLE_VC_PAB' });
  const dar8 = evaluateAdcPayload(osiEval, { dar: 8, linkerClass: 'CLEAVABLE_VC_PAB' });
  const nonCleavable = evaluateAdcPayload(osiEval, { dar: 4, linkerClass: 'NON_CLEAVABLE_SMCC' });

  assert.ok(dar8.hicHydrophobicityScore > dar2.hicHydrophobicityScore);
  assert.ok(dar2.bystanderScore > nonCleavable.bystanderScore);
  assert.equal(nonCleavable.bystanderBand, 'LOW_TRAPPED');
});

test('simulateSteadyStatePk models QD vs BID peak/trough swings, loading dose, and missed-dose drop', () => {
  const qd = simulateSteadyStatePk(osiEval, egfrTarget, {
    regimen: 'QD',
    route: 'PO',
    useLoadingDose: false,
    simulateMissedDose: false,
  });
  const bid = simulateSteadyStatePk(osiEval, egfrTarget, {
    regimen: 'BID',
    route: 'PO',
    useLoadingDose: false,
    simulateMissedDose: false,
  });
  const missed = simulateSteadyStatePk(osiEval, egfrTarget, {
    regimen: 'QD',
    route: 'PO',
    useLoadingDose: true,
    simulateMissedDose: true,
  });

  assert.ok(qd.timePoints.length >= 80);
  assert.ok(bid.peakTroughRatio < qd.peakTroughRatio);
  assert.ok(bid.accumulationRatioR >= qd.accumulationRatioR);
  assert.equal(missed.loadingDoseMg, missed.perDoseMg * 2);
  assert.ok(missed.missedDoseDropPct > 5);
  assert.ok(missed.timePoints.some((pt) => pt.freeConcNm < pt.baselineFreeConcNm));
});

test('evaluateGlobalRegulatoryAndLandscape returns target benchmarks, patent cliff, and 5 global pathways', () => {
  const reg = evaluateGlobalRegulatoryAndLandscape(osiEval, egfrTarget);
  assert.ok(reg.competitors.length >= 2);
  assert.equal(reg.pathways.length, 5);
  assert.ok(reg.earliestPatentCliffYear >= 2030);
  assert.ok(reg.estimatedMonthsSavedTotal > 0);
  assert.ok(reg.differentiationEdges.length >= 1);
});

test('analyzeSarActivityCliffs computes pairwise Tanimoto & SALI scores and session JSON round-trips cleanly', () => {
  const sar = analyzeSarActivityCliffs(egfrBatch, 'composite');
  assert.equal(sar.moleculeCount, 3);
  assert.equal(sar.pairCount, 3);
  assert.ok(sar.topCliff !== null);
  assert.ok(sar.pairs[0].saliScore >= sar.pairs[sar.pairs.length - 1].saliScore);

  const json = buildSessionSnapshotJson({
    target: gckTarget,
    researchGoal: 'MODY2 GCK activation',
    candidates: [{ id: 'c1', name: 'Aspirin', smiles: 'CC(=O)Oc1ccccc1C(=O)O' }],
    tasks: {
      molecularProperties: true,
      esolSolubility: true,
      tox21Screening: true,
      admetPrediction: true,
      literatureReview: true,
      candidatePrioritization: true,
    },
  });
  const parsed = parseAndValidateSessionSnapshot(json);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.snapshot.target.targetId, gckTarget.targetId);
    assert.equal(parsed.snapshot.candidates.length, 1);
  }

  const bad = parseAndValidateSessionSnapshot('{"schema":"WRONG"}');
  assert.equal(bad.ok, false);
});

test('V122_COPY maintains exact nested key parity across zh, ja, and en locales', () => {
  const flatten = (obj: Record<string, unknown>, prefix = ''): string[] =>
    Object.entries(obj)
      .flatMap(([k, v]) =>
        v && typeof v === 'object' && !Array.isArray(v)
          ? flatten(v as Record<string, unknown>, `${prefix}${k}.`)
          : [`${prefix}${k}`]
      )
      .sort();

  const zhKeys = flatten(V122_COPY.zh as unknown as Record<string, unknown>);
  const jaKeys = flatten(V122_COPY.ja as unknown as Record<string, unknown>);
  const enKeys = flatten(V122_COPY.en as unknown as Record<string, unknown>);
  assert.deepEqual(zhKeys, jaKeys);
  assert.deepEqual(zhKeys, enKeys);
});
