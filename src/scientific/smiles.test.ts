import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeMolecule, tanimotoSimilarity } from './smiles';

test('analyzes Aspirin SMILES with accurate molecular weight and descriptors', () => {
  const res = analyzeMolecule('CC(=O)OC1=CC=CC=C1C(=O)O', { name: 'Aspirin' });
  assert.equal(res.success, true);
  if (!res.success) return;

  // True MW of Aspirin (C9H8O4) = 180.16 Da
  assert.ok(Math.abs(res.descriptors.molecularWeight - 180.16) < 0.2, `Got MW ${res.descriptors.molecularWeight}`);
  assert.equal(res.descriptors.formula, 'C9H8O4');
  assert.equal(res.descriptors.hBondDonors, 1);
  assert.equal(res.descriptors.hBondAcceptors, 4);
  assert.equal(res.descriptors.ringCount, 1);
  assert.equal(res.descriptors.aromaticRingCount, 1);
  assert.ok(res.descriptors.logP > 0.2 && res.descriptors.logP < 2.2, `Got Aspirin LogP ${res.descriptors.logP}`);
  assert.equal(res.descriptors.lipinski.passed, true);
  assert.equal(res.descriptors.lipinski.violations, 0);
  assert.ok(res.descriptors.morganOnBits.length >= 10);
  assert.equal(res.graph.atoms.length, 13);
});

test('analyzes Caffeine SMILES with accurate formula and molecular weight', () => {
  const res = analyzeMolecule('CN1C=NC2=C1C(=O)N(C(=O)N2C)C', { name: 'Caffeine' });
  assert.equal(res.success, true);
  if (!res.success) return;

  // True MW of Caffeine (C8H10N4O2) = 194.19 Da
  assert.ok(Math.abs(res.descriptors.molecularWeight - 194.19) < 0.2, `Got MW ${res.descriptors.molecularWeight}`);
  assert.equal(res.descriptors.formula, 'C8H10N4O2');
  assert.equal(res.descriptors.ringCount, 2);
});

test('analyzes Erlotinib SMILES and computes deterministic 2D coordinates', () => {
  const res = analyzeMolecule('COCCOc1cc2ncnc(Nc3cccc(C#C)c3)c2cc1OCCOC', { name: 'Erlotinib' });
  assert.equal(res.success, true);
  if (!res.success) return;

  // True MW of Erlotinib (C22H23N3O4) ≈ 393.44 Da
  assert.ok(Math.abs(res.descriptors.molecularWeight - 393.44) < 1.5, `Got MW ${res.descriptors.molecularWeight}`);
  assert.equal(res.descriptors.ringCount, 3);
  assert.ok(res.graph.atoms.every((a) => Number.isFinite(a.x) && Number.isFinite(a.y)));
});

test('rejects invalid SMILES strings with explicit error messages', () => {
  const emptyRes = analyzeMolecule('   ');
  assert.equal(emptyRes.success, false);

  const unclosedRing = analyzeMolecule('C1CCCCC');
  assert.equal(unclosedRing.success, false);

  const badChar = analyzeMolecule('CC(=O)INVALID$$$');
  assert.equal(badChar.success, false);

  const unclosedBranch = analyzeMolecule('CC(=O');
  assert.equal(unclosedBranch.success, false);
});

test('computes deterministic Morgan fingerprint Tanimoto similarity', () => {
  const a1 = analyzeMolecule('CC(=O)OC1=CC=CC=C1C(=O)O');
  const a2 = analyzeMolecule('CC(=O)OC1=CC=CC=C1C(=O)O');
  const b = analyzeMolecule('COCCOc1cc2ncnc(Nc3cccc(C#C)c3)c2cc1OCCOC');
  assert.equal(a1.success, true);
  assert.equal(a2.success, true);
  assert.equal(b.success, true);
  if (!a1.success || !a2.success || !b.success) return;

  assert.equal(tanimotoSimilarity(a1.descriptors.morganOnBits, a2.descriptors.morganOnBits), 1);
  const crossSim = tanimotoSimilarity(a1.descriptors.morganOnBits, b.descriptors.morganOnBits);
  assert.ok(crossSim >= 0 && crossSim < 0.8, `Expected cross similarity < 0.8, got ${crossSim}`);
});
