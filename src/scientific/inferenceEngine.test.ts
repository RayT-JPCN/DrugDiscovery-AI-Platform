import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeComplexInference,
  computeCounterfactualSensitivity,
  computeScoreAttribution,
} from './inferenceEngine.ts';
import {
  DEFAULT_CANDIDATES_BY_TARGET,
  PROTEIN_TARGETS,
  SCIENTIFIC_RAG_CORPUS,
} from './datasets.ts';
import { evaluateAndRankCandidates } from './predictions.ts';
import { V15_TRANSLATIONS } from '../i18n/v15Translations.ts';

test('computeComplexInference outputs valid AF3 ipTM, Ranking Score, Boltzmann weights, and conformal intervals', () => {
  const gck = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-GCK')!;
  const cands = DEFAULT_CANDIDATES_BY_TARGET['TARGET-GCK'];
  const { evaluations } = evaluateAndRankCandidates(cands, gck, SCIENTIFIC_RAG_CORPUS);

  const top = evaluations[0];
  const ci = computeComplexInference(top, gck);

  assert.ok(ci.ipTm >= 0.35 && ci.ipTm <= 0.95, `ipTM out of range: ${ci.ipTm}`);
  assert.ok(ci.af3RankingScore >= 0.3 && ci.af3RankingScore <= 0.96);
  assert.equal(ci.poseBoltzmannWeights.length, 3);

  const probSum = ci.poseBoltzmannWeights.reduce((acc, p) => acc + p.probability, 0);
  assert.ok(Math.abs(probSum - 1.0) <= 0.02, `Boltzmann probabilities must sum to ~1, got ${probSum}`);
  assert.ok(
    ci.poseBoltzmannWeights[0].probability >= ci.poseBoltzmannWeights[1].probability,
    'Pose 1 must have highest Boltzmann probability'
  );

  assert.ok(ci.calibratedConfidencePct >= 25 && ci.calibratedConfidencePct <= 99);
  assert.ok(ci.conformalAffinity90[0] < ci.conformalAffinity90[1]);
  assert.ok(ci.conformalLogS90[0] < ci.conformalLogS90[1]);
});

test('computeScoreAttribution satisfies exact SHAP efficiency (baseline + sum(factors) === compositeScore)', () => {
  const gck = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-GCK')!;
  const cands = DEFAULT_CANDIDATES_BY_TARGET['TARGET-GCK'];
  const { evaluations } = evaluateAndRankCandidates(cands, gck, SCIENTIFIC_RAG_CORPUS);

  for (const ev of evaluations) {
    const ci = computeComplexInference(ev, gck);
    const attr = computeScoreAttribution(ev, ci);
    const reconstructed = Number(
      (
        attr.baselineScore +
        attr.factors.reduce((acc, f) => acc + f.contribution, 0)
      ).toFixed(1)
    );
    assert.ok(
      Math.abs(reconstructed - ev.compositeScore) <= 0.11,
      `Attribution sum ${reconstructed} should match compositeScore ${ev.compositeScore}`
    );
    assert.equal(attr.factors.length, ev.mechanismProfile ? 7 : 6);
  }
});

test('computeCounterfactualSensitivity ranks levers strictly by descending projected gain', () => {
  const gck = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-GCK')!;
  const cands = DEFAULT_CANDIDATES_BY_TARGET['TARGET-GCK'];
  const { evaluations } = evaluateAndRankCandidates(cands, gck, SCIENTIFIC_RAG_CORPUS);

  const worst = evaluations[evaluations.length - 1];
  const ci = computeComplexInference(worst, gck);
  const sensitivity = computeCounterfactualSensitivity(worst, ci);

  assert.equal(sensitivity.length, 4);
  for (let i = 1; i < sensitivity.length; i++) {
    assert.ok(
      sensitivity[i - 1].projectedScoreGain >= sensitivity[i].projectedScoreGain,
      'Sensitivity levers must be sorted descending by projected gain'
    );
  }
});

test('V15 translations have exact key parity across zh, ja, and en', () => {
  const flattenKeys = (obj: Record<string, unknown>, prefix = ''): string[] =>
    Object.entries(obj)
      .flatMap(([k, v]) =>
        v && typeof v === 'object' && !Array.isArray(v)
          ? flattenKeys(v as Record<string, unknown>, `${prefix}${k}.`)
          : [`${prefix}${k}`]
      )
      .sort();

  const zhKeys = flattenKeys(V15_TRANSLATIONS.zh as unknown as Record<string, unknown>);
  const jaKeys = flattenKeys(V15_TRANSLATIONS.ja as unknown as Record<string, unknown>);
  const enKeys = flattenKeys(V15_TRANSLATIONS.en as unknown as Record<string, unknown>);

  assert.deepEqual(zhKeys, jaKeys);
  assert.deepEqual(zhKeys, enKeys);
});
