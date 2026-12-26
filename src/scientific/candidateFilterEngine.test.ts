import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CANDIDATES_BY_TARGET, PROTEIN_TARGETS, SCIENTIFIC_RAG_CORPUS } from './datasets';
import { evaluateAndRankCandidates } from './predictions';
import {
  applyMultiAxisCandidateFilter,
  buildMultiMoleculeRadarBundle,
  DEFAULT_MULTI_AXIS_FILTER,
  isMultiAxisFilterActive,
} from './candidateFilterEngine';

test('applyMultiAxisCandidateFilter narrows candidate pool across MW, LogS, Tox21, MoA, and Lipinski axes', () => {
  const target = PROTEIN_TARGETS[0];
  const candidates = DEFAULT_CANDIDATES_BY_TARGET[target.targetId] ?? [];
  const { evaluations } = evaluateAndRankCandidates(candidates, target, SCIENTIFIC_RAG_CORPUS);
  const evalMap = new Map(evaluations.map((e) => [e.moleculeId, e]));
  const entries = candidates.map((item, idx) => ({
    item,
    index: idx + 1,
    evaluation: evalMap.get(item.id),
  }));

  assert.equal(isMultiAxisFilterActive(DEFAULT_MULTI_AXIS_FILTER), false);
  assert.equal(applyMultiAxisCandidateFilter(entries, DEFAULT_MULTI_AXIS_FILTER).length, entries.length);

  const strict = {
    ...DEFAULT_MULTI_AXIS_FILTER,
    maxMw: 450,
    maxToxPct: 45,
    maxLipinskiViolations: 0,
  };
  assert.equal(isMultiAxisFilterActive(strict), true);
  const filtered = applyMultiAxisCandidateFilter(entries, strict);
  for (const row of filtered) {
    assert.ok(row.evaluation);
    assert.ok(row.evaluation.descriptors.molecularWeight <= 450);
    assert.ok(row.evaluation.tox21.overallRiskScore * 100 <= 45);
    assert.ok(row.evaluation.descriptors.lipinski.violations <= 0);
  }
});

test('buildMultiMoleculeRadarBundle produces valid radar polygons and identifies metric winners', () => {
  const target = PROTEIN_TARGETS[0];
  const candidates = DEFAULT_CANDIDATES_BY_TARGET[target.targetId] ?? [];
  const { evaluations } = evaluateAndRankCandidates(candidates, target, SCIENTIFIC_RAG_CORPUS);

  const bundle = buildMultiMoleculeRadarBundle(evaluations.slice(0, 4));
  assert.equal(bundle.axes.length, 5);
  assert.equal(bundle.series.length, Math.min(4, evaluations.length));
  for (const s of bundle.series) {
    assert.equal(s.scores.length, 5);
    assert.equal(s.polygonPoints.split(' ').length, 5);
  }
  assert.ok(bundle.bestByMetric.mpoId);
  assert.ok(bundle.bestByMetric.lowToxId);
});
