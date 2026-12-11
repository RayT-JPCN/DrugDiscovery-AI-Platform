import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeMolecule } from './smiles';
import {
  evaluateAndRankCandidates,
  predictAdmet,
  predictEsolSolubility,
  predictTox21,
  retrieveScientificEvidence,
} from './predictions';
import {
  DEFAULT_CANDIDATES_BY_TARGET,
  PROTEIN_TARGETS,
  SCIENTIFIC_RAG_CORPUS,
} from './datasets';

test('Delaney ESOL predicts realistic aqueous solubility for Aspirin and Erlotinib', () => {
  const aspirin = analyzeMolecule('CC(=O)OC1=CC=CC=C1C(=O)O');
  assert.equal(aspirin.success, true);
  if (!aspirin.success) return;
  const esolAsp = predictEsolSolubility(aspirin.descriptors);
  // Experimental Aspirin LogS ≈ -1.6; Delaney model yields around -1.4 to -2.4
  assert.ok(esolAsp.logS > -3.0 && esolAsp.logS < -0.5, `Got Aspirin LogS ${esolAsp.logS}`);
  assert.equal(esolAsp.applicabilityDomain, '域内 (高置信)');
  assert.equal(esolAsp.splitter, 'scaffold');

  const erlo = analyzeMolecule('COCCOc1cc2ncnc(Nc3cccc(C#C)c3)c2cc1OCCOC');
  assert.equal(erlo.success, true);
  if (!erlo.success) return;
  const esolErlo = predictEsolSolubility(erlo.descriptors);
  // Erlotinib is less soluble than Aspirin
  assert.ok(esolErlo.logS < esolAsp.logS, `Expected Erlotinib LogS (${esolErlo.logS}) < Aspirin (${esolAsp.logS})`);
});

test('Tox21 detects covalent Michael acceptor alert on Osimertinib vs low risk on Aspirin', () => {
  const aspirin = analyzeMolecule('CC(=O)OC1=CC=CC=C1C(=O)O');
  const osim = analyzeMolecule('COc1cc(N(C)CCN(C)C)c(NC(=O)C=C)cc1Nc2nccc(n2)c3cn(C)c4ccccc34');
  assert.equal(aspirin.success && osim.success, true);
  if (!aspirin.success || !osim.success) return;

  const toxAsp = predictTox21(aspirin.descriptors);
  const toxOsim = predictTox21(osim.descriptors);

  assert.equal(toxAsp.overallRiskLevel, '低风险');
  assert.ok(toxOsim.structuralAlerts.some((a) => a.includes('Michael')));
  assert.ok(toxOsim.overallRiskScore > toxAsp.overallRiskScore);
});

test('ADMET profiler classifies oral absorption and radar metrics within 0-100', () => {
  const ibu = analyzeMolecule('CC(C)CC1=CC=C(C=C1)C(C)C(=O)O');
  assert.equal(ibu.success, true);
  if (!ibu.success) return;

  const esol = predictEsolSolubility(ibu.descriptors);
  const tox = predictTox21(ibu.descriptors);
  const admet = predictAdmet(ibu.descriptors, esol, tox);

  assert.equal(admet.giAbsorption, '高吸收');
  assert.equal(admet.veberCompliant, true);
  for (const val of Object.values(admet.radarMetrics)) {
    assert.ok(val >= 0 && val <= 100);
  }
});

test('evaluateAndRankCandidates ranks EGFR batch deterministically and surfaces invalid SMILES', () => {
  const egfr = PROTEIN_TARGETS[0];
  const candidates = [
    ...DEFAULT_CANDIDATES_BY_TARGET['TARGET-EGFR'],
    { id: 'BAD-1', name: 'Invalid Mol', smiles: 'NOT_A_SMILES###' },
  ];
  const { evaluations, errors } = evaluateAndRankCandidates(candidates, egfr, SCIENTIFIC_RAG_CORPUS);

  assert.equal(evaluations.length, 4);
  assert.equal(errors.length, 1);
  assert.equal(evaluations[0].rank, 1);
  assert.ok(evaluations[0].compositeScore >= evaluations[1].compositeScore);
});

test('Scientific RAG retrieval prioritizes EGFR PubMed/ChEMBL documents for EGFR target', () => {
  const docs = retrieveScientificEvidence(SCIENTIFIC_RAG_CORPUS, {
    targetId: 'TARGET-EGFR',
    moleculeNames: ['Erlotinib', 'Osimertinib'],
  });
  assert.ok(docs.length >= 3);
  assert.equal(docs[0].targetId, 'TARGET-EGFR');
  assert.ok(docs[0].relevanceScore >= docs[docs.length - 1].relevanceScore);
});
