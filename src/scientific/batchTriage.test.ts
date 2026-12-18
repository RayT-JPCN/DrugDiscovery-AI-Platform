import test from 'node:test';
import assert from 'node:assert/strict';
import { PROTEIN_TARGETS, DEFAULT_CANDIDATES_BY_TARGET, SCIENTIFIC_RAG_CORPUS } from './datasets';
import { evaluateAndRankCandidates } from './predictions';
import {
  buildCandidatesSubsetCsv,
  computeCandidateFilterCounts,
  filterCandidatesByTriage,
  keepTopNCandidates,
  pruneHighRiskOrVetoCandidates,
  removeSelectedCandidates,
} from './batchTriage';

const gckTarget = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-GCK')!;
const gckCandidates = DEFAULT_CANDIDATES_BY_TARGET['TARGET-GCK'];
const { evaluations: gckEvals } = evaluateAndRankCandidates(gckCandidates, gckTarget, SCIENTIFIC_RAG_CORPUS);

test('computeCandidateFilterCounts accurately partitions GCK candidates by mechanism and risk', () => {
  const counts = computeCandidateFilterCounts(gckCandidates, gckEvals);
  assert.equal(counts.ALL, gckCandidates.length);
  assert.ok(counts.MOA_OPTIMAL >= 1, 'Dorzagliatin should be MOA_OPTIMAL');
  assert.ok(counts.HIGH_RISK_OR_VETO >= 2, 'Piragliatin & Globalagliatin should be flagged as veto/high-risk');
  assert.ok(counts.LIPINSKI_ZERO >= 2, 'At least 2 GCK candidates have 0 Lipinski violations');
});

test('filterCandidatesByTriage combines quick filter and text search', () => {
  const vetoOnly = filterCandidatesByTriage(gckCandidates, gckEvals, 'HIGH_RISK_OR_VETO', '');
  assert.ok(vetoOnly.length >= 2);
  assert.ok(vetoOnly.every((e) => e.evaluation?.mechanismProfile?.verdict === 'LIABILITY_VETO' || e.evaluation?.tox21.overallRiskLevel === '高风险警戒'));

  const searched = filterCandidatesByTriage(gckCandidates, gckEvals, 'ALL', 'dorzagliatin');
  assert.equal(searched.length, 1);
  assert.equal(searched[0].item.id, 'MOL-DORZ');
});

test('pruneHighRiskOrVetoCandidates removes vetoed sulfone GKAs while preserving Dorzagliatin & TTP399', () => {
  const res = pruneHighRiskOrVetoCandidates(gckCandidates, gckEvals);
  assert.ok(res.removedCount >= 2);
  assert.ok(res.next.some((c) => c.id === 'MOL-DORZ'));
  assert.ok(!res.next.some((c) => c.id === 'MOL-PIRA'));
});

test('keepTopNCandidates keeps highest-ranked candidates in rank order', () => {
  const res = keepTopNCandidates(gckCandidates, gckEvals, 2);
  assert.equal(res.next.length, 2);
  assert.equal(res.removedCount, gckCandidates.length - 2);
  assert.equal(res.next[0].id, gckEvals[0].moleculeId);
});

test('removeSelectedCandidates never empties the candidate list', () => {
  const allIds = new Set(gckCandidates.map((c) => c.id));
  const res = removeSelectedCandidates(gckCandidates, allIds);
  assert.equal(res.next.length, 1);
  assert.equal(res.removedCount, gckCandidates.length - 1);
});

test('buildCandidatesSubsetCsv exports valid CSV with header and mechanism columns', () => {
  const csv = buildCandidatesSubsetCsv(gckCandidates.slice(0, 2), gckEvals, gckTarget.symbol);
  const lines = csv.split('\n');
  assert.equal(lines.length, 3);
  assert.ok(lines[0].includes('MechanismVerdict'));
  assert.ok(lines[1].includes('MOL-DORZ'));
});
