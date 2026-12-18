import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CANDIDATES_BY_TARGET,
  PROTEIN_TARGETS,
  SCIENTIFIC_RAG_CORPUS,
} from './datasets';
import { evaluateAndRankCandidates } from './predictions';
import { runMolecularDocking } from './docking';
import {
  buildSampleWetLabCsv,
  computeCalibrationAnalytics,
  computeSynthesisAndPains,
  computeWetLabCalibration,
  parseWetLabAssayCsv,
  simulateOralPkPd,
} from './dmtaEngine';
import {
  exportCandidatesSdf,
  exportDockedComplexPdb,
  exportSingleMoleculeSdf,
} from './chemExport';
import { V17_TRANSLATIONS } from '../i18n/v17Translations';

const gckTarget = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-GCK')!;
const egfrTarget = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-EGFR')!;

test('computeSynthesisAndPains returns valid SA score, Fsp3, retrosynthesis steps, and catches Michael acceptor on Osimertinib', () => {
  const aspirin = computeSynthesisAndPains('CC(=O)Oc1ccccc1C(=O)O');
  assert.ok(aspirin);
  assert.ok(aspirin.saScore >= 1.2 && aspirin.saScore <= 4.0, `Aspirin should be easy to synthesize, got ${aspirin.saScore}`);
  assert.equal(aspirin.painsPassed, true);
  assert.ok(aspirin.retrosynthesisSteps.length >= 1);

  const osiSmiles = DEFAULT_CANDIDATES_BY_TARGET['TARGET-EGFR'].find((c) =>
    c.name.toLowerCase().includes('osimertinib')
  )!.smiles;
  const osi = computeSynthesisAndPains(osiSmiles);
  assert.ok(osi);
  assert.equal(osi.painsPassed, false, 'Osimertinib Michael acceptor should trigger high-severity PAINS/covalent alert');
  assert.ok(osi.painsAlerts.some((a) => a.id === 'michael_acceptor'));
  assert.ok(osi.fsp3 >= 0 && osi.fsp3 <= 1);
});

test('computeWetLabCalibration computes affinity RMSE, shrinks 90% conformal uncertainty, and picks Wave 2 unmeasured candidate', () => {
  const { evaluations } = evaluateAndRankCandidates(
    DEFAULT_CANDIDATES_BY_TARGET['TARGET-GCK'],
    gckTarget,
    SCIENTIFIC_RAG_CORPUS
  );
  const top = evaluations[0];
  const cal = computeWetLabCalibration(evaluations, gckTarget, [
    { moleculeId: top.moleculeId, measuredKiNm: 25, measuredLogS: -4.2 },
  ]);

  assert.equal(cal.measuredCount, 1);
  assert.ok(cal.affinityRmseKcal !== null && cal.affinityRmseKcal >= 0);
  assert.ok(cal.logSRmse !== null && cal.logSRmse >= 0);
  assert.ok(cal.avgUncertaintyReductionPct > 10);
  assert.ok(cal.nextWaveRecommendationId && cal.nextWaveRecommendationId !== top.moleculeId);

  const testedUpdate = cal.updates.find((u) => u.moleculeId === top.moleculeId)!;
  assert.equal(testedUpdate.isMeasured, true);
  assert.equal(testedUpdate.uncertaintyReductionPct, 75);
});

test('parseWetLabAssayCsv, buildSampleWetLabCsv, and computeCalibrationAnalytics produce R^2, Spearman rho, and multi-round DMTA metrics', () => {
  const { evaluations } = evaluateAndRankCandidates(
    DEFAULT_CANDIDATES_BY_TARGET['TARGET-GCK'],
    gckTarget,
    SCIENTIFIC_RAG_CORPUS
  );
  const csv = buildSampleWetLabCsv(evaluations, gckTarget);
  const parsed = parseWetLabAssayCsv(`${csv}\nUNKNOWN-MOL-999,50,-3.2,15,,2`, evaluations);

  assert.equal(parsed.matchedCount, evaluations.length);
  assert.deepEqual(parsed.unmatchedRows, ['UNKNOWN-MOL-999']);

  const summary = computeWetLabCalibration(evaluations, gckTarget, parsed.measurements);
  const analytics = computeCalibrationAnalytics(summary, parsed.measurements);

  assert.equal(analytics.scatterPoints.length, evaluations.length);
  assert.ok(analytics.rSquared !== null && analytics.rSquared >= 0 && analytics.rSquared <= 1);
  assert.ok(analytics.spearmanRho !== null && analytics.spearmanRho >= -1 && analytics.spearmanRho <= 1);
  assert.ok(analytics.maeKcal !== null && analytics.maeKcal >= 0);
  assert.ok(analytics.dmtaRounds.length >= 2, 'Should track multiple DMTA rounds');
});

test('simulateOralPkPd generates 25 hourly points (0..24h) and BID increases exposure vs QD', () => {
  const { evaluations } = evaluateAndRankCandidates(
    DEFAULT_CANDIDATES_BY_TARGET['TARGET-GCK'],
    gckTarget,
    SCIENTIFIC_RAG_CORPUS
  );
  const lead = evaluations[0];
  const qd = simulateOralPkPd(lead, gckTarget, 50, 'QD');
  const bid = simulateOralPkPd(lead, gckTarget, 50, 'BID');

  assert.equal(qd.curve.length, 25);
  assert.equal(bid.curve.length, 25);
  assert.ok(qd.cMaxFreeNm > 0);
  assert.ok(bid.cTrough24hNm > qd.cTrough24hNm, 'BID dosing should yield higher 24h trough concentration than QD');
  assert.ok(bid.meanTargetOccupancyPct >= qd.meanTargetOccupancyPct);
  assert.ok(['OPTIMAL', 'NARROW_WINDOW', 'SUBTHERAPEUTIC'].includes(qd.windowVerdict));
});

test('PDB and SDF exporters generate valid standard structural blocks with coordinates and property tags', () => {
  const { evaluations } = evaluateAndRankCandidates(
    DEFAULT_CANDIDATES_BY_TARGET['TARGET-EGFR'],
    egfrTarget,
    SCIENTIFIC_RAG_CORPUS
  );
  const lead = evaluations[0];
  const dock = runMolecularDocking(lead, egfrTarget);
  const pdb = exportDockedComplexPdb(dock, egfrTarget, 1);
  assert.match(pdb, /^HEADER /);
  assert.match(pdb, /\nATOM  /);
  assert.match(pdb, /\nHETATM/);
  assert.match(pdb, /\nCONECT/);
  assert.match(pdb, /\nEND\n$/);

  const singleSdf = exportSingleMoleculeSdf(lead.smiles, lead.name)!;
  assert.ok(singleSdf.includes('V2000'));
  assert.ok(singleSdf.includes('M  END'));
  assert.ok(singleSdf.includes('>  <SMILES>'));
  assert.ok(singleSdf.includes('$$$$'));

  const batchSdf = exportCandidatesSdf(evaluations, egfrTarget);
  const recordCount = (batchSdf.match(/\$\$\$\$/g) ?? []).length;
  assert.equal(recordCount, evaluations.length);
  assert.ok(batchSdf.includes('>  <AF3_IPTM>'));
});

test('V17_TRANSLATIONS have exact nested key parity across zh, ja, and en', () => {
  const flatten = (obj: Record<string, unknown>, prefix = ''): string[] => {
    const out: string[] = [];
    for (const [k, v] of Object.entries(obj)) {
      const full = prefix ? `${prefix}.${k}` : k;
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        out.push(...flatten(v as Record<string, unknown>, full));
      } else {
        out.push(full);
      }
    }
    return out.sort();
  };
  assert.deepEqual(
    flatten(V17_TRANSLATIONS.zh as unknown as Record<string, unknown>),
    flatten(V17_TRANSLATIONS.ja as unknown as Record<string, unknown>)
  );
  assert.deepEqual(
    flatten(V17_TRANSLATIONS.zh as unknown as Record<string, unknown>),
    flatten(V17_TRANSLATIONS.en as unknown as Record<string, unknown>)
  );
});
