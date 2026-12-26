import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseUploadedPdbText,
  parseUploadedSdfLigand,
  validatePdbIdInput,
} from './pdbStructureEngine';

test('validatePdbIdInput validates standard 4-character RCSB PDB codes', () => {
  assert.equal(validatePdbIdInput('4ixc'), '4IXC');
  assert.equal(validatePdbIdInput(' 1M17 '), '1M17');
  assert.equal(validatePdbIdInput('ABCD'), null);
  assert.equal(validatePdbIdInput('4IXC1'), null);
});

test('parseUploadedPdbText extracts metadata and centered C-alpha coordinates cleanly', () => {
  const samplePdb = [
    'TITLE     HUMAN GLUCOKINASE ALLOSTERIC COMPLEX',
    'EXPDTA    X-RAY DIFFRACTION',
    'REMARK   2 RESOLUTION.    2.00 ANGSTROMS.',
    'ATOM      2  CA  ALA A   1      10.000  20.000  30.000  1.00 88.50           C',
    'ATOM      7  CA  GLY A   2      13.800  20.500  30.200  1.00 91.20           C',
    'ATOM     11  CA  VAL A   3      16.200  23.100  31.400  1.00 93.00           C',
    'ATOM     18  CA  TYR A   4      19.100  21.800  34.000  1.00 89.40           C',
    'ATOM     24  CA  ARG A   5      22.000  19.200  33.100  1.00 85.10           C',
    'HETATM  101  C1  LIG A 501      15.000  21.000  31.000  1.00 25.00           C',
  ].join('\n');

  const res = parseUploadedPdbText(samplePdb, '4IXC_local.pdb');
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.data.resolutionAngstrom, 2.0);
    assert.equal(res.data.residueCount, 5);
    assert.equal(res.data.hetatmCount, 1);
    assert.deepEqual(res.data.chains, ['A']);
    assert.equal(res.data.caPoints.length, 5);
    assert.ok(res.data.caPoints.every((pt) => Math.hypot(pt[0], pt[1], pt[2]) <= 4.5));
  }
});

test('parseUploadedSdfLigand parses MDL V2000 coordinates and bonds cleanly', () => {
  const sampleSdf = [
    'Aspirin-Overlay',
    '  WangCaiStudio',
    '',
    '  4  3  0  0  0  0  0  0  0  0999 V2000',
    '    0.0000    0.0000    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0',
    '    1.4000    0.0000    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0',
    '    2.1000    1.2100    0.1000 O   0  0  0  0  0  0  0  0  0  0  0  0',
    '    2.1000   -1.2100   -0.1000 N   0  0  0  0  0  0  0  0  0  0  0  0',
    '  1  2  1  0  0  0  0',
    '  2  3  2  0  0  0  0',
    '  2  4  1  0  0  0  0',
    'M  END',
    '$$$$',
  ].join('\n');

  const res = parseUploadedSdfLigand(sampleSdf, 'aspirin.sdf');
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.data.name, 'Aspirin-Overlay');
    assert.equal(res.data.atoms.length, 4);
    assert.equal(res.data.bonds.length, 3);
    assert.equal(res.data.bonds[1].order, 2);
    assert.equal(res.data.heavyAtomCount, 4);
  }
});
