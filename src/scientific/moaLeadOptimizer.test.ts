import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CANDIDATES_BY_TARGET, PROTEIN_TARGETS, SCIENTIFIC_RAG_CORPUS } from './datasets';
import { evaluateAndRankCandidates } from './predictions';
import { generateMoaGuidedAnalogs } from './moaLeadOptimizer';
import { analyzeMolecule } from './smiles';

describe('moaLeadOptimizer (Mechanism-Guided Molecular Lead Optimizer)', () => {
  it('repairs Piragliatin GCK clinical hypoglycemia veto and improves MoA + composite score', () => {
    const gck = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-GCK')!;
    const gckMols = DEFAULT_CANDIDATES_BY_TARGET['TARGET-GCK'];
    const { evaluations: evals } = evaluateAndRankCandidates(gckMols, gck, SCIENTIFIC_RAG_CORPUS);
    const piragliatin = evals.find((e) => e.name.toLowerCase().includes('piragliatin'))!;
    assert.ok(piragliatin, 'Piragliatin should exist in GCK benchmark');
    assert.equal(piragliatin.mechanismProfile?.verdict, 'LIABILITY_VETO');

    const report = generateMoaGuidedAnalogs(piragliatin, gck);
    assert.ok(report.analogs.length >= 5, 'Should generate at least 5 valid GCK analogs');
    assert.ok(report.repairedCount >= 3, 'Should repair GCK MoA veto in multiple analogs');
    assert.ok(report.bestAnalog !== null);
    assert.equal(report.bestAnalog.moaRepaired, true);
    assert.ok(
      report.bestAnalog.deltaMoaScore > 20,
      `Expected MoA score improvement > 20, got ${report.bestAnalog.deltaMoaScore}`
    );
    assert.ok(
      report.bestAnalog.deltaCompositeScore > 0,
      `Expected composite score improvement > 0, got ${report.bestAnalog.deltaCompositeScore}`
    );

    for (const a of report.analogs) {
      const parsed = analyzeMolecule(a.smiles);
      assert.equal(parsed.success, true, `Analog ${a.id} SMILES must parse cleanly`);
      if (parsed.success) {
        assert.ok(parsed.descriptors.heavyAtomCount >= 10, `Analog ${a.id} SMILES must be valid`);
      }
      assert.notEqual(a.smiles, piragliatin.smiles);
    }
  });

  it('generates EGFR T790M mutant-selective covalent analogs from Gefitinib', () => {
    const egfr = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-EGFR')!;
    const egfrMols = DEFAULT_CANDIDATES_BY_TARGET['TARGET-EGFR'];
    const { evaluations: evals } = evaluateAndRankCandidates(egfrMols, egfr, SCIENTIFIC_RAG_CORPUS);
    const gefitinib = evals.find((e) => e.name.toLowerCase().includes('gefitinib')) ?? evals[0];

    const report = generateMoaGuidedAnalogs(gefitinib, egfr);
    assert.ok(report.analogs.length >= 5);
    assert.ok(report.bestAnalog !== null);
    assert.ok(report.bestAnalog.deltaMoaScore >= 0);
  });

  it('generates PPARG SPPARM partial-agonist analogs from Rosiglitazone', () => {
    const pparg = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-PPARG')!;
    const rosi = {
      id: 'ROSI-TEST',
      name: 'Rosiglitazone',
      smiles: 'CN(CCOc1ccc(CC2SC(=O)NC2=O)cc1)c1ccccn1',
    };
    const { evaluations } = evaluateAndRankCandidates([rosi], pparg, SCIENTIFIC_RAG_CORPUS);
    const parent = evaluations[0];
    const report = generateMoaGuidedAnalogs(parent, pparg);
    assert.ok(report.analogs.length >= 5);
    assert.ok(report.analogs.some((a) => !a.smiles.includes('SC(=O)NC2=O')));
  });
});
