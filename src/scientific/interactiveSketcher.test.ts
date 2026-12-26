import test from 'node:test';
import assert from 'node:assert/strict';
import { PROTEIN_TARGETS } from './datasets';
import {
  applySketcherEdit,
  evaluateSketcherComparison,
  SKETCHER_RGROUP_OPTIONS,
} from './interactiveSketcher';

const BENZENE_AMIDE = 'O=C(Nc1ccccc1)c2ccccc2';

test('applySketcherEdit attaches complex MedChem R-groups (-CF3, -OMe, -COOH, morpholine, pyrazole) validly', () => {
  const rGroups = ['F', 'CF3', 'OH', 'OMe', 'COOH', 'CN', 'CH3', 'NH2', 'MORPH', 'PYRAZOLE'] as const;
  assert.equal(SKETCHER_RGROUP_OPTIONS.length, 10);

  for (const rg of rGroups) {
    // Atom #5 is an aromatic CH carbon on the phenyl ring
    const res = applySketcherEdit(BENZENE_AMIDE, 5, { kind: 'attach_rgroup', rgroup: rg });
    assert.equal(res.success, true, `Expected R-group ${rg} attachment to succeed: ${res.error}`);
    assert.ok(res.nextSmiles && res.nextSmiles.length > BENZENE_AMIDE.length);
  }
});

test('applySketcherEdit supports element swap, terminal atom deletion, and rejects invalid valence', () => {
  const swap = applySketcherEdit(BENZENE_AMIDE, 5, { kind: 'replace_element', element: 'N' });
  assert.equal(swap.success, true);
  assert.ok(swap.nextSmiles?.toLowerCase().includes('n'));

  // Attaching F onto already-attached terminal F should fail valence check
  const withF = applySketcherEdit('c1ccccc1F', 6, { kind: 'attach_rgroup', rgroup: 'CH3' });
  assert.equal(withF.success, false);

  // Deleting terminal F (degree-1 atom #6) succeeds
  const delF = applySketcherEdit('c1ccccc1F', 6, { kind: 'delete_atom' });
  assert.equal(delF.success, true);
  assert.ok(!delF.nextSmiles?.includes('F'));
});

test('evaluateSketcherComparison computes live target-aware deltas including GCK 4 mM fold activation', () => {
  const gckTarget = PROTEIN_TARGETS.find((t) => t.symbol.toUpperCase().includes('GCK')) ?? PROTEIN_TARGETS[0];
  const parentSmiles = 'CS(=O)(=O)c1ccc(cc1)C(CC2CCCC2)C(=O)Nc3nccs3';
  const edited = applySketcherEdit(parentSmiles, 5, { kind: 'attach_rgroup', rgroup: 'OH' });
  assert.equal(edited.success, true);

  const cmp = evaluateSketcherComparison(parentSmiles, edited.nextSmiles!, gckTarget, 'Parent', 'Edited');
  assert.ok(cmp);
  assert.equal(cmp.radarAxes.length, 5);
  assert.ok(Number.isFinite(cmp.deltaScore));
  assert.ok(Number.isFinite(cmp.deltaLogS));
  assert.ok(cmp.parentGckFold4mM !== null && cmp.editedGckFold4mM !== null);
  assert.ok(cmp.deltaGckFold4mM !== null);
});
