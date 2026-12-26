import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CANDIDATES_BY_TARGET, PROTEIN_TARGETS, SCIENTIFIC_RAG_CORPUS } from './datasets';
import { evaluateAndRankCandidates } from './predictions';
import {
  buildSampleCroAssayCsv,
  computeRegressionMetrics,
  parseAndCalibrateWetLabBatch,
} from './wetLabBatchEngine';

test('computeRegressionMetrics calculates accurate R², RMSE, MAE, bias, and Spearman rho', () => {
  const pred = [-4.0, -5.0, -6.0, -7.0];
  const obs = [-3.6, -4.6, -5.6, -6.6]; // exact +0.4 constant offset
  const metrics = computeRegressionMetrics(pred, obs);

  assert.equal(metrics.n, 4);
  assert.equal(metrics.rSquared, 1);
  assert.equal(metrics.spearmanRho, 1);
  assert.equal(metrics.meanBias, 0.4);
  assert.equal(metrics.rmse, 0.4);
  assert.equal(metrics.mae, 0.4);
});

test('parseAndCalibrateWetLabBatch matches sample CRO CSV and recalibrates full candidate pool', () => {
  const target = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-GCK')!;
  const batch = evaluateAndRankCandidates(
    DEFAULT_CANDIDATES_BY_TARGET['TARGET-GCK'],
    target,
    SCIENTIFIC_RAG_CORPUS
  );

  const sampleCsv = buildSampleCroAssayCsv(batch.evaluations);
  const result = parseAndCalibrateWetLabBatch(sampleCsv, batch.evaluations);

  assert.equal(result.matchedCount, batch.evaluations.length);
  assert.ok(result.logSMetrics.rSquared > 0.9);
  assert.ok(result.logSMetrics.meanBias > 0);
  assert.equal(result.calibratedCandidates.length, batch.evaluations.length);
  assert.ok(result.calibratedCandidates.every((c) => Number.isFinite(c.calibratedScore)));
  assert.ok(result.calibratedCandidates.some((c) => c.hasExperimentalData));
});

test('parseAndCalibrateWetLabBatch handles partial batch and applies bias to unmeasured molecules', () => {
  const target = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-GCK')!;
  const batch = evaluateAndRankCandidates(
    DEFAULT_CANDIDATES_BY_TARGET['TARGET-GCK'],
    target,
    SCIENTIFIC_RAG_CORPUS
  );

  const first = batch.evaluations[0];
  const partialCsv = [
    'Name,Measured_LogS,IC50_nM,CLint_uL_min_mg,hERG_uM',
    `${first.name.split('(')[0].trim()},${(first.esol.logS + 0.8).toFixed(2)},12,15,28`,
    'Unknown-Compound-XYZ,-3.2,45,20,10',
  ].join('\n');

  const result = parseAndCalibrateWetLabBatch(partialCsv, batch.evaluations);
  assert.equal(result.matchedCount, 1);
  assert.equal(result.unmatchedRows.length, 1);
  const unmeasured = result.calibratedCandidates.find((c) => !c.hasExperimentalData);
  assert.ok(unmeasured);
  // Bias (+0.8 * 0.85 = +0.68) shifted unmeasured candidate's calibratedLogS upward
  assert.ok(unmeasured.calibratedLogS > unmeasured.originalLogS);
});
