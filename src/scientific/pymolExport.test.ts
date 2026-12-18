import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CANDIDATES_BY_TARGET, PROTEIN_TARGETS, SCIENTIFIC_RAG_CORPUS } from './datasets';
import { evaluateAndRankCandidates } from './predictions';
import { runMolecularDocking } from './docking';
import { buildPymolScript, computePocketPlipComparison } from './pymolExport';

describe('pymolExport & PLIP Dual-Ligand Comparison', () => {
  it('computes residue-by-residue PLIP distance deltas for Dorzagliatin vs Piragliatin on GCK', () => {
    const gck = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-GCK')!;
    const gckMols = DEFAULT_CANDIDATES_BY_TARGET['TARGET-GCK'];
    const { evaluations: evals } = evaluateAndRankCandidates(gckMols, gck, SCIENTIFIC_RAG_CORPUS);
    const dorz = evals.find((e) => e.name.toLowerCase().includes('dorzagliatin'))!;
    const pira = evals.find((e) => e.name.toLowerCase().includes('piragliatin'))!;

    const dockPrimary = runMolecularDocking(dorz, gck);
    const dockSecondary = runMolecularDocking(pira, gck);
    const comparison = computePocketPlipComparison(dockPrimary, dockSecondary, gck);

    assert.equal(comparison.rows.length, dockPrimary.residues.length);
    assert.ok(comparison.deltaAffinityKcal !== null);
    assert.ok(comparison.rows.every((r) => r.secondaryDistanceA !== null && r.deltaDistanceA !== null));
    assert.ok(comparison.takeawayZh.includes('Dorzagliatin'));
  });

  it('generates a complete PyMOL .pml script with PDB fetch, dual-ligand coordinates, and PLIP distance commands', () => {
    const egfr = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-EGFR')!;
    const egfrMols = DEFAULT_CANDIDATES_BY_TARGET['TARGET-EGFR'];
    const { evaluations: evals } = evaluateAndRankCandidates(egfrMols, egfr, SCIENTIFIC_RAG_CORPUS);

    const dockA = runMolecularDocking(evals[0], egfr);
    const dockB = runMolecularDocking(evals[1], egfr);
    const pml = buildPymolScript(dockA, dockB, egfr, 1);

    assert.ok(pml.includes(`fetch ${egfr.pdbId}`));
    assert.ok(pml.includes('cmd.read_pdbstr(primary_pdb'));
    assert.ok(pml.includes('cmd.read_pdbstr(secondary_pdb'));
    assert.ok(pml.includes('HETATM'));
    assert.ok(pml.includes('distance plip_'));
    assert.ok(pml.includes('select pocket_key_residues'));
  });
});
