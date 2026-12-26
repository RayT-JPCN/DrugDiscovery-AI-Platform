import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CANDIDATES_BY_TARGET, PROTEIN_TARGETS, SCIENTIFIC_RAG_CORPUS } from './datasets';
import { evaluateAndRankCandidates } from './predictions';
import {
  applyWinningMmpTransform,
  computeParetoFrontier,
  mineMatchedMolecularPairs,
} from './paretoMmpEngine';

test('computeParetoFrontier accurately identifies non-dominated Front 1 leads on MoA vs LogS', () => {
  const target = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-GCK')!;
  const batch = evaluateAndRankCandidates(
    DEFAULT_CANDIDATES_BY_TARGET['TARGET-GCK'],
    target,
    SCIENTIFIC_RAG_CORPUS
  );

  const frontier = computeParetoFrontier(batch.evaluations, target, 'moaScore', 'esolLogS');
  assert.equal(frontier.points.length, batch.evaluations.length);
  assert.ok(frontier.front1Ids.length >= 1, 'At least one non-dominated Pareto optimal molecule must exist');
  const dorz = batch.evaluations.find((e) => e.name.toLowerCase().includes('dorzagliatin'));
  assert.ok(dorz && frontier.front1Ids.includes(dorz.moleculeId));
});

test('mineMatchedMolecularPairs extracts pairs with finite FEP-proxy ΔΔG and applies winning transform validly', () => {
  const target = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-GCK')!;
  const batch = evaluateAndRankCandidates(
    DEFAULT_CANDIDATES_BY_TARGET['TARGET-GCK'],
    target,
    SCIENTIFIC_RAG_CORPUS
  );

  const pairs = mineMatchedMolecularPairs(batch.evaluations, target, 4);
  assert.ok(pairs.length >= 2);
  for (const p of pairs) {
    assert.ok(Number.isFinite(p.deltaDeltaGKcalMol));
    assert.ok(p.tanimoto >= 0 && p.tanimoto <= 1);
    assert.ok(p.transformLabel.length > 0);
  }

  const lead = batch.evaluations[0];
  const applied = applyWinningMmpTransform(lead.smiles, lead.name, 'F');
  assert.equal(applied.success, true);
  assert.ok(applied.analogSmiles && applied.analogSmiles !== lead.smiles);
  assert.ok(applied.analogName?.includes('+F'));
});
