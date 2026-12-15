import test from 'node:test';
import assert from 'node:assert/strict';
import { PROTEIN_TARGETS, SCIENTIFIC_RAG_CORPUS } from './datasets';
import { evaluateAndRankCandidates } from './predictions';
import {
  attachVisualBuilderFragment,
  evaluateClinicalDdiProfile,
  evaluatePhase2AndEnpv,
  evaluateSaltAndSolidStateCmc,
  VISUAL_BUILDER_FRAGMENTS,
} from './v119Engine';
import { V119_COPY } from '../i18n/v119Translations';

function getSampleEvaluation() {
  const target = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-EGFR') ?? PROTEIN_TARGETS[0];
  const ranked = evaluateAndRankCandidates(
    [
      {
        id: 'TEST-OSIM',
        name: 'Osimertinib',
        smiles: 'COc1cc(N(C)CCN(C)C)c(NC(=O)C=C)cc1Nc2nccc(n2)c3cn(C)c4ccccc34',
      },
      {
        id: 'TEST-GEFI',
        name: 'Gefitinib',
        smiles: 'COc1cc2ncnc(Nc3ccc(F)c(Cl)c3)c2cc1OCCCN1CCOCC1',
      },
    ],
    target,
    SCIENTIFIC_RAG_CORPUS
  );
  return { target, evaluation: ranked.evaluations[0] };
}

test('evaluateClinicalDdiProfile returns 5 CYPs, 3 transporters, 6 co-medications, and valid FDA verdict', () => {
  const { target, evaluation } = getSampleEvaluation();
  const ddi = evaluateClinicalDdiProfile(evaluation, target);

  assert.equal(ddi.cypTable.length, 5);
  assert.equal(ddi.transporters.length, 3);
  assert.equal(ddi.coMedications.length, 6);
  assert.ok(ddi.cmaxUnboundUm > 0);
  for (const row of ddi.cypTable) {
    assert.ok(row.ic50Um > 0);
    assert.ok(row.fdaR1Ratio >= 1.0);
    assert.ok(row.victimFmPct >= 0 && row.victimFmPct <= 100);
  }
  const fmSum = ddi.cypTable.reduce((s, r) => s + r.victimFmPct, 0);
  assert.ok(fmSum <= 100, `Expected fm% sum <= 100, got ${fmSum}`);
  assert.ok(ddi.protocolRecommendations.length >= 1);
  assert.ok(
    [
      'NO_CLINICAL_DDI_NEEDED',
      'CLINICAL_DDI_STUDY_REQUIRED',
      'CONTRAINDICATED_OR_LABEL_RESTRICTION',
    ].includes(ddi.fdaDdiVerdict)
  );
});

test('evaluateSaltAndSolidStateCmc screens 10 counter-ions, 5 dissolution media, and 5 ICH Q1A pathways', () => {
  const { target, evaluation } = getSampleEvaluation();
  const cmc = evaluateSaltAndSolidStateCmc(evaluation, target);

  assert.equal(cmc.counterions.length, 10);
  assert.equal(cmc.counterions[0].recommended, true);
  assert.ok(cmc.counterions[0].overallScore >= cmc.counterions[9].overallScore);
  assert.equal(cmc.dissolutionProfile.length, 5);
  for (const pt of cmc.dissolutionProfile) {
    assert.ok(pt.solubilityUgMl > 0);
    assert.ok(pt.dissolved45MinPct >= 0 && pt.dissolved45MinPct <= 100);
  }
  assert.ok(cmc.foodEffectRatio > 0);
  assert.equal(cmc.forcedDegradation.length, 5);
  for (const deg of cmc.forcedDegradation) {
    assert.ok(deg.predictedLoss7dPct > 0 && deg.predictedLoss7dPct <= 100);
  }
});

test('evaluatePhase2AndEnpv responds monotonically to power and biomarker prevalence', () => {
  const { target, evaluation } = getSampleEvaluation();
  const base = evaluatePhase2AndEnpv(evaluation, target, {
    designMode: 'two_arm_rct',
    biomarkerPrevalencePct: 60,
    powerPct: 80,
    controlResponsePct: 20,
    treatmentResponsePct: 45,
  });
  const higherPower = evaluatePhase2AndEnpv(evaluation, target, {
    designMode: 'two_arm_rct',
    biomarkerPrevalencePct: 60,
    powerPct: 90,
    controlResponsePct: 20,
    treatmentResponsePct: 45,
  });
  const rarerBiomarker = evaluatePhase2AndEnpv(evaluation, target, {
    designMode: 'two_arm_rct',
    biomarkerPrevalencePct: 20,
    powerPct: 80,
    controlResponsePct: 20,
    treatmentResponsePct: 45,
  });

  assert.ok(higherPower.enrolledPerArm >= base.enrolledPerArm);
  assert.ok(rarerBiomarker.totalScreenedN > base.totalScreenedN);
  assert.equal(base.posSteps.length, 4);
  assert.equal(base.scenarios.length, 3);
  assert.ok(base.scenarios[2].enpvUsdM > base.scenarios[0].enpvUsdM, 'Bull eNPV should exceed Bear eNPV');
  assert.ok(base.cumulativePosPct > 0 && base.cumulativePosPct < 100);
});

test('attachVisualBuilderFragment validly attaches fragments and computes deltas', () => {
  const parentSmiles = 'COc1cc2ncnc(Nc3ccc(F)c(Cl)c3)c2cc1OCCCN1CCOCC1'; // Gefitinib
  assert.ok(VISUAL_BUILDER_FRAGMENTS.length >= 10);

  for (const fragId of ['morpholine', 'fluoro', 'cyclopropyl', 'cyano', 'pyridyl']) {
    const res = attachVisualBuilderFragment(parentSmiles, fragId);
    assert.equal(res.success, true, `Expected ${fragId} attachment to succeed: ${res.error}`);
    assert.ok(res.deltaMw > 0, `Expected positive ΔMW for ${fragId}`);
    assert.ok(res.nextAnalysis?.success === true);
    assert.notEqual(res.nextSmiles, parentSmiles);
  }
});

test('V119_COPY maintains exact key parity across zh, ja, and en locales', () => {
  const flattenKeys = (obj: Record<string, unknown>, prefix = ''): string[] =>
    Object.entries(obj).flatMap(([k, v]) =>
      v && typeof v === 'object' && !Array.isArray(v)
        ? flattenKeys(v as Record<string, unknown>, `${prefix}${k}.`)
        : [`${prefix}${k}`]
    ).sort();

  const zhKeys = flattenKeys(V119_COPY.zh as unknown as Record<string, unknown>);
  const jaKeys = flattenKeys(V119_COPY.ja as unknown as Record<string, unknown>);
  const enKeys = flattenKeys(V119_COPY.en as unknown as Record<string, unknown>);

  assert.deepEqual(jaKeys, zhKeys);
  assert.deepEqual(enKeys, zhKeys);
});
