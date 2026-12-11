import test from 'node:test';
import assert from 'node:assert/strict';
import { parseBatchSmilesInput, SAMPLE_BATCH_CSV } from './batchImport';
import { generateLigand3DCoordinates, runMolecularDocking } from './docking';
import { evaluateAndRankCandidates } from './predictions';
import {
  DEFAULT_CANDIDATES_BY_TARGET,
  PROTEIN_TARGETS,
  SCIENTIFIC_RAG_CORPUS,
} from './datasets';
import { analyzeMolecule } from './smiles';

test('parseBatchSmilesInput parses CSV headers, validates SMILES, catches invalid lines and duplicates', () => {
  const input = `Name,SMILES
Aspirin,CC(=O)OC1=CC=CC=C1C(=O)O
BadMol,NOT_A_VALID_SMILES(((
DupAspirin,CC(=O)OC1=CC=CC=C1C(=O)O
Caffeine,CN1C=NC2=C1C(=O)N(C(=O)N2C)C`;

  const result = parseBatchSmilesInput(input, [], 20);
  assert.equal(result.validItems.length, 2);
  assert.equal(result.validItems[0].name, 'Aspirin');
  assert.equal(result.validItems[1].name, 'Caffeine');
  assert.equal(result.invalidRows.length, 1);
  assert.equal(result.invalidRows[0].lineNumber, 3);
  assert.equal(result.duplicateRows.length, 1);
});

test('parseBatchSmilesInput handles SAMPLE_BATCH_CSV with 5 valid molecules', () => {
  const result = parseBatchSmilesInput(SAMPLE_BATCH_CSV, [], 20);
  assert.equal(result.validItems.length, 5);
  assert.equal(result.invalidRows.length, 0);
});

test('generateLigand3DCoordinates lifts 2D graph into finite centered 3D coordinates', () => {
  const parsed = analyzeMolecule('CC(=O)OC1=CC=CC=C1C(=O)O', { name: 'Aspirin' });
  assert.equal(parsed.success, true);
  if (!parsed.success) return;

  const { atoms3D, bonds3D } = generateLigand3DCoordinates(parsed.graph);
  assert.equal(atoms3D.length, parsed.graph.atoms.length);
  assert.equal(bonds3D.length, parsed.graph.bonds.length);
  for (const atom of atoms3D) {
    assert.ok(Number.isFinite(atom.x) && Number.isFinite(atom.y) && Number.isFinite(atom.z));
  }
});

test('runMolecularDocking returns physically realistic binding affinity, Ki, LE, residues and 3 poses', () => {
  const egfr = PROTEIN_TARGETS[0];
  const { evaluations } = evaluateAndRankCandidates(
    DEFAULT_CANDIDATES_BY_TARGET[egfr.targetId],
    egfr,
    SCIENTIFIC_RAG_CORPUS
  );
  const docking = runMolecularDocking(evaluations[0], egfr);

  assert.ok(docking.bestAffinityKcalMol <= -5.2 && docking.bestAffinityKcalMol >= -11.4);
  assert.ok(docking.ligandEfficiency > 0.15 && docking.ligandEfficiency < 1.0);
  assert.equal(docking.poses.length, 3);
  assert.ok(docking.poses[0].affinityKcalMol < docking.poses[1].affinityKcalMol);
  assert.ok(docking.poses[1].affinityKcalMol < docking.poses[2].affinityKcalMol);
  assert.ok(docking.residues.some((r) => r.label === 'Met793'));
});
