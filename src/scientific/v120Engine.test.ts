import test from 'node:test';
import assert from 'node:assert/strict';
import { PROTEIN_TARGETS, SCIENTIFIC_RAG_CORPUS } from './datasets';
import { evaluateAndRankCandidates } from './predictions';
import {
  evaluateIchM7Nitrosamine,
  evaluatePbpkTissueDistribution,
  evaluateReactiveMetaboliteDili,
  isDisciplineVisible,
} from './v120Engine';
import { V120_COPY } from '../i18n/v120Translations';

const egfrTarget = PROTEIN_TARGETS.find((t) => t.symbol === 'EGFR') ?? PROTEIN_TARGETS[0];
const gckTarget = PROTEIN_TARGETS.find((t) => t.symbol === 'GCK') ?? PROTEIN_TARGETS[0];

const sampleRanked = evaluateAndRankCandidates(
  [
    {
      id: 'osimertinib-test',
      name: 'Osimertinib',
      smiles: 'COc1cc(N(C)CCN(C)C)c(NC(=O)C=C)cc1Nc2nccc(n2)c3cn(C)c4ccccc34',
    },
    {
      id: 'compact-cns',
      name: 'Compact CNS Probe',
      smiles: 'Cc1ccc(C(=O)Nc2ccccn2)cc1F',
    },
    {
      id: 'furan-acid-risk',
      name: 'Furan Acid Risk Probe',
      smiles: 'O=C(O)CCc1ccc(-c2ccc(N3CCN(C)CC3)cc2)o1',
    },
  ],
  egfrTarget,
  SCIENTIFIC_RAG_CORPUS
);

const osiEval = sampleRanked.evaluations.find((e) => e.moleculeId === 'osimertinib-test')!;
const compactEval = sampleRanked.evaluations.find((e) => e.moleculeId === 'compact-cns')!;
const furanEval = sampleRanked.evaluations.find((e) => e.moleculeId === 'furan-acid-risk')!;

test('evaluatePbpkTissueDistribution computes 6 organs, Pfizer CNS-MPO (0-6), and 24h time course', () => {
  const pbpkCompact = evaluatePbpkTissueDistribution(compactEval, egfrTarget);
  const pbpkOsi = evaluatePbpkTissueDistribution(osiEval, egfrTarget);

  assert.equal(pbpkCompact.organs.length, 6);
  assert.equal(pbpkCompact.cnsMpoComponents.length, 6);
  assert.ok(pbpkCompact.cnsMpoScore >= 0 && pbpkCompact.cnsMpoScore <= 6);
  assert.ok(pbpkCompact.cnsMpoScore > pbpkOsi.cnsMpoScore, 'Compact low-MW probe should score higher on CNS-MPO than larger TKI');
  assert.ok(pbpkCompact.timeCourse24h.length === 11);
  assert.ok(Number.isFinite(pbpkCompact.kpuuBrain) && pbpkCompact.kpuuBrain > 0);
  assert.ok(pbpkCompact.pbpkTakeaways.length >= 3);
});

test('evaluateIchM7Nitrosamine detects piperazine/tertiary amine NDSRI risk and computes exact API ppm limit', () => {
  const furanM7 = evaluateIchM7Nitrosamine(furanEval, gckTarget);
  const compactM7 = evaluateIchM7Nitrosamine(compactEval, gckTarget);

  assert.ok(furanM7.detectedSites.some((s) => s.motifId === 'cyclic_amine'));
  assert.notEqual(furanM7.cpcaCategory, 'NOT_APPLICABLE');
  assert.ok(furanM7.acceptableIntakeNgDay > 0 && furanM7.acceptableIntakeNgDay <= 1500);
  // Check mathematical identity: API limit (ppm) = AI (ng/day) / MDD (mg/day)
  const expectedPpm = Math.round((furanM7.acceptableIntakeNgDay / furanM7.maxDailyDoseMg) * 100) / 100;
  assert.equal(furanM7.apiLimitPpm, expectedPpm);
  assert.equal(furanM7.purgeTable.length, 4);
  assert.equal(compactM7.cpcaCategory, 'NOT_APPLICABLE');
});

test('evaluateReactiveMetaboliteDili flags furan + acyl-glucuronide + cyclic iminium alerts and computes BSEP & iDILI score', () => {
  const furanDili = evaluateReactiveMetaboliteDili(furanEval, gckTarget);
  const compactDili = evaluateReactiveMetaboliteDili(compactEval, gckTarget);

  assert.ok(furanDili.alerts.some((a) => a.id === 'furan_thiophene'));
  assert.ok(furanDili.alerts.some((a) => a.id === 'acyl_glucuronide'));
  assert.ok(furanDili.idiliRiskScore > compactDili.idiliRiskScore);
  assert.ok(furanDili.bsepIc50Um > 0);
  assert.ok(furanDili.trappingAssayPlan.length >= 1);
});

test('isDisciplineVisible filters disciplines cleanly for role presets', () => {
  assert.equal(isDisciplineVisible('all', 'medchem'), true);
  assert.equal(isDisciplineVisible('all', 'cmc'), true);
  assert.equal(isDisciplineVisible('dmpk', 'dmpk'), true);
  assert.equal(isDisciplineVisible('dmpk', 'cmc'), false);
  assert.equal(isDisciplineVisible('clinical', 'clinical'), true);
  assert.equal(isDisciplineVisible('clinical', 'medchem'), false);
});

test('V120_COPY maintains exact nested key parity across zh, ja, and en locales', () => {
  const flattenKeys = (obj: Record<string, unknown>, prefix = ''): string[] =>
    Object.entries(obj).flatMap(([k, v]) =>
      v && typeof v === 'object' && !Array.isArray(v)
        ? flattenKeys(v as Record<string, unknown>, prefix ? `${prefix}.${k}` : k)
        : [prefix ? `${prefix}.${k}` : k]
    ).sort();

  const zhKeys = flattenKeys(V120_COPY.zh as unknown as Record<string, unknown>);
  const jaKeys = flattenKeys(V120_COPY.ja as unknown as Record<string, unknown>);
  const enKeys = flattenKeys(V120_COPY.en as unknown as Record<string, unknown>);

  assert.deepEqual(jaKeys, zhKeys);
  assert.deepEqual(enKeys, zhKeys);
  assert.ok(zhKeys.length >= 50);
});
