import test from 'node:test';
import assert from 'node:assert/strict';
import { PROTEIN_TARGETS, SCIENTIFIC_RAG_CORPUS } from './datasets';
import { evaluateAndRankCandidates } from './predictions';
import {
  evaluateAdcPayload,
  evaluateGlobalRegulatoryAndLandscape,
  evaluateProtacDesign,
  simulateSteadyStatePk,
} from './v122Engine';
import {
  evaluateCommercialAccessModel,
  evaluateConformationAndImhb,
  getMarketRegionPreset,
  localizeAdcGuidance,
  localizePathwayRationale,
  localizeProtacGuidance,
  localizeRegulatoryPillars,
  localizeSteadyPkGuidance,
  matchesDashboardCardQuery,
  simulateClinicalEfficacyCohort,
} from './v123Engine';
import { V123_COPY } from '../i18n/v123Translations';

const egfrTarget = PROTEIN_TARGETS.find((t) => t.symbol.toUpperCase().includes('EGFR')) ?? PROTEIN_TARGETS[0];
const gckTarget = PROTEIN_TARGETS.find((t) => t.symbol.toUpperCase().includes('GCK')) ?? PROTEIN_TARGETS[0];

const { evaluations: egfrEvals } = evaluateAndRankCandidates(
  [
    {
      id: 'osimertinib',
      name: 'Osimertinib',
      smiles: 'COc1cc(N(C)CCN(C)C)c(NC(=O)C=C)cc1Nc2nccc(n2)c3cn(C)c4ccccc34',
    },
  ],
  egfrTarget,
  SCIENTIFIC_RAG_CORPUS
);

const { evaluations: gckEvals } = evaluateAndRankCandidates(
  [
    {
      id: 'dorzagliatin',
      name: 'Dorzagliatin',
      smiles: 'CC(C)C[C@@H](C(=O)NC1=NN(C=C1)C[C@H](CO)O)N2CC(=CC2=O)OC3=CC=CC=C3Cl',
    },
  ],
  gckTarget,
  SCIENTIFIC_RAG_CORPUS
);

test('simulateClinicalEfficacyCohort models Oncology RECIST/KM and Metabolic HbA1c monotonically across dose tiers', () => {
  const oncLow = simulateClinicalEfficacyCohort(egfrEvals[0], egfrTarget, {
    doseTier: 'low',
    biomarkerSelected: true,
  });
  const oncHigh = simulateClinicalEfficacyCohort(egfrEvals[0], egfrTarget, {
    doseTier: 'high',
    biomarkerSelected: true,
  });

  assert.equal(oncLow.modality, 'ONCOLOGY');
  assert.equal(oncLow.patients.length, 40);
  assert.equal(oncLow.survivalCurve.length, 25);
  assert.ok(oncHigh.orrPct >= oncLow.orrPct, 'High dose should not lower ORR');
  assert.ok(oncHigh.grade3PlusAePct > oncLow.grade3PlusAePct, 'High dose increases Grade >=3 AE rate');

  const metTarget = simulateClinicalEfficacyCohort(gckEvals[0], gckTarget, {
    doseTier: 'target',
    biomarkerSelected: false,
  });
  assert.equal(metTarget.modality, 'METABOLIC');
  assert.equal(metTarget.timeUnit, 'weeks');
  assert.ok(metTarget.meanDelta < 0, 'T2DM candidate should reduce HbA1c');
});

test('evaluateCommercialAccessModel computes 10-year revenue ramp, LoE drop, and regional pricing sensitivity', () => {
  const usPreset = getMarketRegionPreset(egfrTarget, 'us');
  const cnPreset = getMarketRegionPreset(egfrTarget, 'cn_nrdl');

  const usModel = evaluateCommercialAccessModel(egfrEvals[0], egfrTarget, {
    region: 'us',
    annualNetPriceUsd: usPreset.defaultAnnualPriceUsd,
    peakSharePct: 25,
    launchYear: 2029,
  });
  const usHighShare = evaluateCommercialAccessModel(egfrEvals[0], egfrTarget, {
    region: 'us',
    annualNetPriceUsd: usPreset.defaultAnnualPriceUsd,
    peakSharePct: 40,
    launchYear: 2029,
  });
  const cnModel = evaluateCommercialAccessModel(egfrEvals[0], egfrTarget, {
    region: 'cn_nrdl',
    annualNetPriceUsd: cnPreset.defaultAnnualPriceUsd,
    peakSharePct: 25,
    launchYear: 2029,
  });

  assert.equal(usModel.revenueCurve.length, 10);
  assert.ok(usHighShare.peakSalesUsdM > usModel.peakSalesUsdM, 'Higher peak share yields higher peak sales');
  assert.ok(usModel.cumulative10YrRevenueUsdM > usModel.peakSalesUsdM);
  assert.ok(cnModel.annualNetPriceUsd < usModel.annualNetPriceUsd, 'China NRDL price is lower than US Commercial');
  assert.ok(usModel.loeDropPct >= 30 && usModel.loeDropPct <= 88);
});

test('evaluateConformationAndImhb shields polarity in membrane medium and estimates finite torsional strain', () => {
  const water = evaluateConformationAndImhb(gckEvals[0], 'water');
  const membrane = evaluateConformationAndImhb(gckEvals[0], 'membrane');

  assert.equal(water.activeDisplayTpsaA2, water.exposedTpsaA2);
  assert.equal(membrane.activeDisplayTpsaA2, membrane.shieldedEtpsaA2);
  assert.ok(membrane.imhbCount >= 1, 'Dorzagliatin should exhibit at least one IMHB motif');
  assert.ok(membrane.shieldedEtpsaA2 < water.exposedTpsaA2, 'Membrane eTPSA should be lower than exposed TPSA');
  assert.ok(membrane.torsionalStrainKcalMol >= 0.8 && membrane.torsionalStrainKcalMol <= 7.4);
});

test('matchesDashboardCardQuery performs multi-token case-insensitive filtering cleanly', () => {
  assert.equal(matchesDashboardCardQuery('', 'anything'), true);
  assert.equal(matchesDashboardCardQuery('protac crbn', 'PROTAC Degrader CRBN VHL bRo5'), true);
  assert.equal(matchesDashboardCardQuery('fda nmpa', 'Global Regulatory FDA NMPA EMA'), true);
  assert.equal(matchesDashboardCardQuery('fda dili', 'Global Regulatory FDA NMPA EMA'), false);
});

test('v1.22 dynamic guidance localizers output native zh and ja copy without English fallback', () => {
  const protac = evaluateProtacDesign(gckEvals[0], gckTarget, { e3Ligase: 'CRBN', linkerClass: 'RIGID_PIPERAZINE', linkerLengthAtoms: 8 });
  const adc = evaluateAdcPayload(gckEvals[0], { dar: 4, linkerClass: 'CLEAVABLE_VC_PAB' });
  const pk = simulateSteadyStatePk(gckEvals[0], gckTarget, { regimen: 'QD', route: 'PO', useLoadingDose: true, simulateMissedDose: true });
  const reg = evaluateGlobalRegulatoryAndLandscape(gckEvals[0], gckTarget);

  const zhProtac = localizeProtacGuidance(protac, 'zh');
  const jaProtac = localizeProtacGuidance(protac, 'ja');
  const zhAdc = localizeAdcGuidance(adc, 'zh');
  const zhPk = localizeSteadyPkGuidance(pk, 'zh');
  const zhPillars = localizeRegulatoryPillars(reg, 'zh');
  const zhPath = localizePathwayRationale('nmpa_btd', 'HIGH', 'fallback', 'zh');

  assert.ok(/[\u4e00-\u9fff]/.test(zhProtac.join(' ')), 'PROTAC zh guidance must contain Chinese');
  assert.ok(/[\u3040-\u30ff\u4e00-\u9fff]/.test(jaProtac.join(' ')), 'PROTAC ja guidance must contain Japanese');
  assert.ok(/[\u4e00-\u9fff]/.test(zhAdc.join(' ')), 'ADC zh guidance must contain Chinese');
  assert.ok(/[\u4e00-\u9fff]/.test(zhPk.join(' ')), 'Steady PK zh guidance must contain Chinese');
  assert.ok(/[\u4e00-\u9fff]/.test(zhPillars.join(' ')), 'Regulatory pillars zh must contain Chinese');
  assert.ok(/[\u4e00-\u9fff]/.test(zhPath), 'Pathway rationale zh must contain Chinese');
});

test('V123_COPY maintains exact nested key parity across zh, ja, and en locales', () => {
  const collectKeys = (obj: Record<string, unknown>, prefix = ''): string[] =>
    Object.keys(obj)
      .sort()
      .flatMap((k) => {
        const val = obj[k];
        const next = prefix ? `${prefix}.${k}` : k;
        return val && typeof val === 'object' ? collectKeys(val as Record<string, unknown>, next) : [next];
      });

  const zhKeys = collectKeys(V123_COPY.zh as unknown as Record<string, unknown>);
  const jaKeys = collectKeys(V123_COPY.ja as unknown as Record<string, unknown>);
  const enKeys = collectKeys(V123_COPY.en as unknown as Record<string, unknown>);

  assert.deepEqual(jaKeys, zhKeys);
  assert.deepEqual(enKeys, zhKeys);
});
