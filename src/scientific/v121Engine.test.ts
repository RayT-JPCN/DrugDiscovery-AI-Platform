import test from 'node:test';
import assert from 'node:assert/strict';
import { PROTEIN_TARGETS, SCIENTIFIC_RAG_CORPUS } from './datasets';
import { evaluateAndRankCandidates } from './predictions';
import { V121_COPY } from '../i18n/v121Translations';
import {
  buildExecutivePrintableDossierData,
  buildPortfolioMatrixPoints,
  buildStandaloneHtmlDossier,
  evaluateCdxScreeningFunnel,
  evaluateFoodEffectAndSpecialPop,
  evaluateIchS10S5Safety,
} from './v121Engine';

const egfrTarget = PROTEIN_TARGETS.find((t) => t.symbol.toUpperCase().includes('EGFR')) ?? PROTEIN_TARGETS[0];
const gckTarget = PROTEIN_TARGETS.find((t) => t.symbol.toUpperCase().includes('GCK')) ?? PROTEIN_TARGETS[0];

const osimertinibSmiles = 'COc1cc(N(C)CCN(C)C)c(NC(=O)C=C)cc1Nc2nccc(n2)c3cn(C)c4ccccc34';
const aspirinSmiles = 'CC(=O)Oc1ccccc1C(=O)O';

const {
  evaluations: [osiEval],
} = evaluateAndRankCandidates(
  [{ id: 'osi', name: 'Osimertinib', smiles: osimertinibSmiles }],
  egfrTarget,
  SCIENTIFIC_RAG_CORPUS
);

const {
  evaluations: [aspEval],
} = evaluateAndRankCandidates(
  [{ id: 'asp', name: 'Aspirin', smiles: aspirinSmiles }],
  gckTarget,
  SCIENTIFIC_RAG_CORPUS
);

test('evaluateFoodEffectAndSpecialPop computes 6 cohorts, valid clearance split, and 24h Fed vs Fasted curve', () => {
  const res = evaluateFoodEffectAndSpecialPop(osiEval, egfrTarget);
  assert.equal(res.cohorts.length, 6);
  assert.ok(Math.abs(res.feRenalFraction + res.fmHepaticFraction - 1) < 0.02);
  assert.equal(res.timeCourse.length, 25);
  const sevHep = res.cohorts.find((c) => c.id === 'hepatic_severe')!;
  const ref = res.cohorts.find((c) => c.id === 'normal')!;
  assert.equal(ref.aucRatio, 1.0);
  assert.ok(sevHep.aucRatio > ref.aucRatio);
  assert.ok(res.draftFdaLabel.length > 40);
});

test('evaluateIchS10S5Safety differentiates polycyclic oncology covalent inhibitor vs simple benign acid', () => {
  const osiSafe = evaluateIchS10S5Safety(osiEval, egfrTarget);
  const aspSafe = evaluateIchS10S5Safety(aspEval, gckTarget);

  assert.equal(osiSafe.uvSpectrum.length, 25);
  assert.ok(osiSafe.mecAt290To700LmolCm > aspSafe.mecAt290To700LmolCm);
  assert.notEqual(osiSafe.phototoxVerdict, 'WAIVED_MEC_LT_1000');
  assert.equal(osiSafe.efdRiskBand, 'HIGH');
  assert.ok(osiSafe.wocbpContraceptionDays >= 30);
  assert.ok(osiSafe.malePartnerContraceptionDays >= 90);
  assert.equal(aspSafe.phototoxVerdict, 'WAIVED_MEC_LT_1000');
  assert.ok(!aspSafe.alerts.some((a) => a.id === 'oncology_antiproliferative'));
  const maxSolarAsp = Math.max(
    ...aspSafe.uvSpectrum.filter((p) => p.wavelengthNm >= 290).map((p) => p.mecLmolCm)
  );
  assert.ok(Math.abs(maxSolarAsp - aspSafe.mecAt290To700LmolCm) <= 2);
  assert.ok(maxSolarAsp < 1000);
});

test('evaluateCdxScreeningFunnel responds monotonically to enrolled N and assay modality switch', () => {
  const ngs = evaluateCdxScreeningFunnel(osiEval, egfrTarget, {
    assayModality: 'tissue_ngs',
    targetEnrolledN: 100,
    sitesCount: 30,
  });
  const ctdna = evaluateCdxScreeningFunnel(osiEval, egfrTarget, {
    assayModality: 'liquid_ctdna',
    targetEnrolledN: 100,
    sitesCount: 30,
  });
  const larger = evaluateCdxScreeningFunnel(osiEval, egfrTarget, {
    assayModality: 'tissue_ngs',
    targetEnrolledN: 200,
    sitesCount: 30,
  });

  assert.equal(ngs.stages.length, 5);
  assert.ok(ngs.totalScreenedN > ngs.targetEnrolledN);
  assert.ok(larger.totalScreenedN > ngs.totalScreenedN);
  assert.ok(ngs.diagnosticBudgetUsdK > ctdna.diagnosticBudgetUsdK);
  assert.ok(ngs.screenFailureRatePct > 50 && ngs.screenFailureRatePct < 98);
});

test('buildPortfolioMatrixPoints and Printable Executive Dossier build clean portfolio bubbles and HTML output', () => {
  const points = buildPortfolioMatrixPoints(undefined, [], [], true);
  assert.ok(points.length >= 3);
  for (const pt of points) {
    assert.ok(pt.tppReadinessScore >= 0 && pt.tppReadinessScore <= 100);
    assert.ok(pt.clinicalRiskScore >= 0 && pt.clinicalRiskScore <= 100);
    assert.ok(pt.enpvUsdM > 0);
  }

  const dossier = buildExecutivePrintableDossierData(osiEval, egfrTarget, 'NSCLC third-gen EGFR');
  const html = buildStandaloneHtmlDossier(dossier);
  assert.ok(html.includes('Osimertinib'));
  assert.ok(html.includes('ICH S10 Phototoxicity'));
  assert.ok(html.includes('Companion Diagnostics'));
});

test('V121_COPY maintains exact nested key parity across zh, ja, and en locales', () => {
  const flatten = (obj: Record<string, unknown>, prefix = ''): string[] =>
    Object.entries(obj)
      .flatMap(([k, v]) =>
        v && typeof v === 'object' && !Array.isArray(v)
          ? flatten(v as Record<string, unknown>, `${prefix}${k}.`)
          : [`${prefix}${k}`]
      )
      .sort();

  const zhKeys = flatten(V121_COPY.zh as unknown as Record<string, unknown>);
  const jaKeys = flatten(V121_COPY.ja as unknown as Record<string, unknown>);
  const enKeys = flatten(V121_COPY.en as unknown as Record<string, unknown>);
  assert.deepEqual(zhKeys, jaKeys);
  assert.deepEqual(zhKeys, enKeys);
});
