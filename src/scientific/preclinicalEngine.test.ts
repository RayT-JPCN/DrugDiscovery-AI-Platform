import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CANDIDATES_BY_TARGET,
  PROTEIN_TARGETS,
  SCIENTIFIC_RAG_CORPUS,
} from './datasets';
import { evaluateAndRankCandidates } from './predictions';
import { analyzeMolecule } from './smiles';
import { MPO_PRESETS } from './medicinalChemistry';
import {
  computeBioisostereHops,
  computeFepAndWaterMap,
  computeSafetyPharmacology,
  evaluateTppCompliance,
} from './preclinicalEngine';
import { V19_TRANSLATIONS } from '../i18n/v19Translations';

const gckTarget = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-GCK') ?? PROTEIN_TARGETS[0];
const egfrTarget = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-EGFR') ?? PROTEIN_TARGETS[0];
const gckBatch = evaluateAndRankCandidates(
  DEFAULT_CANDIDATES_BY_TARGET['TARGET-GCK'],
  gckTarget,
  SCIENTIFIC_RAG_CORPUS
).evaluations;
const egfrBatch = evaluateAndRankCandidates(
  DEFAULT_CANDIDATES_BY_TARGET['TARGET-EGFR'],
  egfrTarget,
  SCIENTIFIC_RAG_CORPUS
).evaluations;

test('computeSafetyPharmacology returns valid hERG IC50, QTc margin, 4 CYP DDI isoforms, and P-gp efflux', () => {
  const aspirinEval = evaluateAndRankCandidates(
    [{ id: 'ASP', name: 'Aspirin', smiles: 'CC(=O)OC1=CC=CC=C1C(=O)O' }],
    gckTarget,
    []
  ).evaluations[0];
  const osimEval = egfrBatch.find((e) => e.name.toLowerCase().includes('osimertinib')) ?? egfrBatch[0];

  const aspSafety = computeSafetyPharmacology(aspirinEval, gckTarget);
  const osimSafety = computeSafetyPharmacology(osimEval, egfrTarget);

  assert.equal(aspSafety.cypDdi.length, 4);
  assert.ok(aspSafety.hergIc50Um > osimSafety.hergIc50Um, 'Acidic Aspirin should have cleaner hERG IC50 than lipophilic basic kinase inhibitor');
  assert.ok(aspSafety.pgpEffluxRatio >= 1.0 && aspSafety.pgpEffluxRatio <= 20);
  assert.ok(aspSafety.predictedKpuu > 0 && aspSafety.predictedKpuu <= 1);
  assert.ok(osimSafety.hergSafetyMarginFold >= 1);
});

test('computeBioisostereHops generates valid, chemically distinct bioisostere analogs with patent novelty', () => {
  const erlotinib = egfrBatch.find((e) => e.name.toLowerCase().includes('erlotinib')) ?? egfrBatch[0];
  const result = computeBioisostereHops(erlotinib.smiles, erlotinib.name, egfrTarget);
  assert.ok(result);
  assert.ok(result.hops.length >= 3, `Expected >= 3 valid hops, got ${result.hops.length}`);
  for (const hop of result.hops) {
    const parsed = analyzeMolecule(hop.smiles);
    assert.equal(parsed.success, true, `Bioisostere hop ${hop.strategyId} must produce valid SMILES: ${hop.smiles}`);
    assert.ok(hop.patentNoveltyPct >= 5 && hop.patentNoveltyPct <= 95);
    assert.ok(Number.isFinite(hop.deltaLogS) && Number.isFinite(hop.deltaDockingKcal));
  }
});

test('computeFepAndWaterMap builds connected perturbation graph with cycle closures and pocket water sites', () => {
  const fep = computeFepAndWaterMap(gckBatch, gckTarget, gckBatch[0].moleculeId);
  assert.equal(fep.nodes.length, 4);
  assert.ok(fep.edges.length >= 5, '4 nodes with ring + chord should produce >= 5 perturbation edges');
  assert.ok(fep.cycles.length >= 1, 'Closed perturbation network must report at least 1 thermodynamic 3-cycle');
  assert.ok(fep.meanCycleClosureErrorKcal >= 0 && fep.meanCycleClosureErrorKcal < 1.0);
  assert.ok(fep.waterSites.length >= 3, 'Pocket WaterMap must identify >= 3 hydration sites');
  assert.ok(fep.bestFepEdge !== null);
});

test('evaluateTppCompliance evaluates 6 gates per candidate and tightens under CNS BIC preset', () => {
  const oralReport = evaluateTppCompliance(gckBatch, gckTarget, MPO_PRESETS.oral_peripheral, [], 'oral_fic');
  const cnsReport = evaluateTppCompliance(gckBatch, gckTarget, MPO_PRESETS.oral_peripheral, [], 'cns_bic');

  assert.equal(oralReport.rows.length, gckBatch.length);
  for (const row of oralReport.rows) {
    assert.equal(row.gates.length, 6);
    assert.equal(row.passCount + row.warningCount + row.vetoCount, 6);
  }
  assert.equal(
    oralReport.readyCount + oralReport.conditionalCount + oralReport.vetoedCount,
    gckBatch.length
  );
  assert.ok(cnsReport.thresholds.maxPgpEr < oralReport.thresholds.maxPgpEr);
  assert.ok(cnsReport.thresholds.minHergMarginFold > oralReport.thresholds.minHergMarginFold);
});

test('V19_TRANSLATIONS have exact nested key parity across zh, ja, and en', () => {
  const collectKeys = (obj: Record<string, unknown>, prefix = ''): string[] =>
    Object.entries(obj)
      .flatMap(([k, v]) =>
        v && typeof v === 'object' && !Array.isArray(v)
          ? collectKeys(v as Record<string, unknown>, prefix ? `${prefix}.${k}` : k)
          : [prefix ? `${prefix}.${k}` : k]
      )
      .sort();

  const zhKeys = collectKeys(V19_TRANSLATIONS.zh as unknown as Record<string, unknown>);
  const jaKeys = collectKeys(V19_TRANSLATIONS.ja as unknown as Record<string, unknown>);
  const enKeys = collectKeys(V19_TRANSLATIONS.en as unknown as Record<string, unknown>);

  assert.deepEqual(jaKeys, zhKeys);
  assert.deepEqual(enKeys, zhKeys);
});
