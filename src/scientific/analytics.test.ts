import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAlphaFoldProfile,
  buildPairwiseSarComparison,
  classifyPlddtBand,
  computeParetoFront,
  computeSimilarityAndSarMatrix,
} from './analytics';
import { DEFAULT_CANDIDATES_BY_TARGET, PROTEIN_TARGETS, SCIENTIFIC_RAG_CORPUS } from './datasets';
import { runMolecularDocking } from './docking';
import { evaluateAndRankCandidates } from './predictions';

test('buildAlphaFoldProfile builds valid pLDDT bands, 16x16 PAE matrix, and official DB links for GCK', () => {
  const gck = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-GCK')!;
  const batch = evaluateAndRankCandidates(
    DEFAULT_CANDIDATES_BY_TARGET['TARGET-GCK'],
    gck,
    SCIENTIFIC_RAG_CORPUS
  );
  const dock = runMolecularDocking(batch.evaluations[0], gck);

  const profile = buildAlphaFoldProfile(gck, dock.residues);
  assert.equal(profile.uniprotId, 'P35557');
  assert.equal(profile.alphafoldUrl, 'https://alphafold.ebi.ac.uk/entry/P35557');
  assert.equal(profile.uniprotUrl, 'https://www.uniprot.org/uniprotkb/P35557');
  assert.equal(profile.pdbUrl, 'https://www.rcsb.org/structure/4IXC');
  assert.equal(profile.paeMatrix.length, 16);
  assert.equal(profile.paeMatrix[0].length, 16);
  assert.equal(profile.residueConfidences.length, dock.residues.length);
  assert.ok(profile.pocketMeanPlddt >= 60 && profile.pocketMeanPlddt <= 99);
  assert.equal(classifyPlddtBand(93.4), 'very_high');
  assert.equal(classifyPlddtBand(81.0), 'confident');
  assert.equal(classifyPlddtBand(62.5), 'low');
  assert.equal(classifyPlddtBand(41.0), 'very_low');
});

test('computeParetoFront accurately identifies non-dominated candidates across LogS, QED, and Safety', () => {
  const gck = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-GCK')!;
  const batch = evaluateAndRankCandidates(
    DEFAULT_CANDIDATES_BY_TARGET['TARGET-GCK'],
    gck,
    SCIENTIFIC_RAG_CORPUS
  );
  const pareto = computeParetoFront(batch.evaluations);

  assert.equal(pareto.points.length, batch.evaluations.length);
  assert.ok(pareto.frontCount >= 1);

  // Every Front-1 point must not be dominated by any other point
  const front1 = pareto.points.filter((p) => p.isParetoOptimal);
  for (const pt of front1) {
    assert.equal(pt.paretoFront, 1);
    assert.equal(pt.dominatedByIds.length, 0);
  }

  // Globalagliatin (poor LogS, lower QED, higher Tox) should be dominated by Piragliatin/Dorzagliatin
  const glob = pareto.points.find((p) => p.moleculeId === 'MOL-GLOB');
  assert.ok(glob);
  assert.equal(glob.isParetoOptimal, false);
  assert.ok(glob.dominatedByIds.length >= 1);
});

test('computeSimilarityAndSarMatrix returns symmetric Tanimoto matrix, clusters, and SAR deltas', () => {
  const pparg = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-PPARG')!;
  const batch = evaluateAndRankCandidates(
    DEFAULT_CANDIDATES_BY_TARGET['TARGET-PPARG'],
    pparg,
    SCIENTIFIC_RAG_CORPUS
  );
  const sar = computeSimilarityAndSarMatrix(batch.evaluations, 0.35);

  const n = batch.evaluations.length;
  assert.equal(sar.matrix.length, n);
  for (let i = 0; i < n; i++) {
    assert.equal(sar.matrix[i][i], 1);
    for (let j = 0; j < n; j++) {
      assert.equal(sar.matrix[i][j], sar.matrix[j][i]);
      assert.ok(sar.matrix[i][j] >= 0 && sar.matrix[i][j] <= 1);
    }
  }

  // Pioglitazone & Rosiglitazone share the thiazolidinedione scaffold, so Tanimoto > 0.35
  const pio = batch.evaluations.find((e) => e.moleculeId === 'MOL-PIOG')!;
  const rosi = batch.evaluations.find((e) => e.moleculeId === 'MOL-ROSI')!;
  const pair = buildPairwiseSarComparison(pio, rosi);
  assert.ok(pair.tanimoto > 0.3, `Expected TZD pair Tanimoto > 0.3, got ${pair.tanimoto}`);
  assert.ok(sar.clusters.length >= 1 && sar.clusters.length <= n);
});

test('ANALYTICS_TRANSLATIONS has identical complete keys across zh, ja, and en', async () => {
  const { ANALYTICS_TRANSLATIONS } = await import('../i18n/analyticsTranslations');
  const flattenKeys = (obj: Record<string, unknown>, prefix = ''): string[] =>
    Object.entries(obj).flatMap(([k, v]) =>
      v && typeof v === 'object' && !Array.isArray(v)
        ? flattenKeys(v as Record<string, unknown>, `${prefix}${k}.`)
        : [`${prefix}${k}`]
    );
  const zhKeys = flattenKeys(ANALYTICS_TRANSLATIONS.zh as unknown as Record<string, unknown>).sort();
  const jaKeys = flattenKeys(ANALYTICS_TRANSLATIONS.ja as unknown as Record<string, unknown>).sort();
  const enKeys = flattenKeys(ANALYTICS_TRANSLATIONS.en as unknown as Record<string, unknown>).sort();
  assert.deepEqual(jaKeys, zhKeys);
  assert.deepEqual(enKeys, zhKeys);
});

