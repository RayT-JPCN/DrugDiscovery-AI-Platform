import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSampleBenchmarksSdf,
  exportEnrichedLibrarySdf,
  parseSdfOrMolV2000,
} from './sdfInteropEngine';
import {
  buildRedactedSmilesMask,
  computeShareExpiryIso,
  createMoleculeReviewComment,
  isShareSnapshotExpired,
  parsePdbAtomicPocket,
} from './v134Engine';
import { evaluateAndRankCandidates } from './predictions';
import {
  buildServerShareSnapshotRecord,
  toPublicShareSnapshot,
} from './shareSnapshot';
import { DEFAULT_CANDIDATES_BY_TARGET, PROTEIN_TARGETS } from './datasets';

test('SDF V2000 parser & enriched exporter perform bidirectional roundtrip with wet-lab tags', () => {
  const sampleSdf = buildSampleBenchmarksSdf();
  const parsed = parseSdfOrMolV2000(sampleSdf);

  assert.equal(parsed.records.length, 5);
  assert.equal(parsed.validItems.length, 5);
  assert.equal(parsed.invalidRecords.length, 0);
  assert.equal(parsed.detectedWetLabCount, 5);
  assert.equal(parsed.records[0].measuredIc50Nm, 14.2);

  // Also test graph-only V2000 parsing (strip <SMILES> tags to force v2000GraphToSmiles)
  const strippedTagSdf = sampleSdf.replace(/>\s*<SMILES>\n[^\n]+\n\n/g, '');
  const graphParsed = parseSdfOrMolV2000(strippedTagSdf);
  assert.equal(graphParsed.validItems.length, 5);
  assert.equal(graphParsed.records[0].smilesSource, 'v2000-graph');

  // Test enriched multi-molecule export
  const target = PROTEIN_TARGETS[0];
  const candidates = DEFAULT_CANDIDATES_BY_TARGET[target.targetId] ?? [];
  const evalResult = evaluateAndRankCandidates(candidates, target, []);
  const evals = evalResult.evaluations;
  const exported = exportEnrichedLibrarySdf({
    evaluations: evals,
    target,
    appVersion: 'v1.34.0',
  });
  assert.ok(exported.filename.endsWith('_Enriched_Library.sdf'));
  assert.equal(exported.recordCount, evals.length);
  assert.ok(exported.content.includes('>  <MPO_SCORE>'));
  assert.ok(exported.content.includes('>  <SAFETY_STARS>'));
  assert.ok(exported.content.includes('>  <CHIRAL_CENTERS>'));
});

test('parsePdbAtomicPocket extracts real Cα backbone, 6Å pocket residues, and co-crystal HETATM ligand', () => {
  const mockPdb = [
    'ATOM      1  CA  CYS A 379      10.100  20.200  30.300  1.00 88.50           C  ',
    'ATOM      2  CA  ASN A 376      12.400  21.100  29.800  1.00 91.20           C  ',
    'ATOM      3  CA  LYS A 328      14.000  18.500  31.200  1.00 84.00           C  ',
    'ATOM      4  CA  VAL A 313      11.200  23.000  33.100  1.00 86.10           C  ',
    'ATOM      5  CA  ALA A 314      15.500  25.000  34.000  1.00 82.00           C  ',
    'ATOM      6  CA  GLY A 315      18.000  27.000  35.500  1.00 79.00           C  ',
    'ATOM      7  CA  LEU A 316      21.000  29.000  38.000  1.00 76.00           C  ',
    'ATOM      8  CA  PHE A 317      24.000  31.000  40.000  1.00 74.00           C  ',
    'HETATM   50  C1  INH A 901      11.000  20.800  30.500  1.00 20.00           C  ',
    'HETATM   51  N1  INH A 901      11.900  20.400  30.900  1.00 20.00           N  ',
    'HETATM   52  O1  INH A 901      12.600  21.200  31.300  1.00 20.00           O  ',
    'HETATM   53  C2  INH A 901      10.600  21.900  30.100  1.00 20.00           C  ',
    'HETATM   54  C3  INH A 901      11.500  22.500  31.200  1.00 20.00           C  ',
    'HETATM   55  F1  INH A 901      12.200  22.100  32.100  1.00 20.00           F  ',
    'HETATM   99  O   HOH A 999      11.100  20.900  30.600  1.00 30.00           O  ',
  ].join('\n');

  const parsed = parsePdbAtomicPocket(mockPdb);
  assert.ok(parsed);
  assert.equal(parsed?.residueCount, 8);
  assert.equal(parsed?.cocrystalLigandName, 'INH');
  assert.equal(parsed?.cocrystalAtoms.length, 6);
  assert.ok(parsed!.pocketResidues.some((r) => r.label === 'Cys379'));
  assert.ok(parsed!.pocketResidues.some((r) => r.label === 'Asn376'));
});

test('BD Data Room redaction mask, expiry enforcement, and team review thread creation work cleanly', () => {
  const mask = buildRedactedSmilesMask(462.9, 3.82);
  assert.ok(mask.includes('REDACTED'));
  assert.ok(mask.includes('462.9'));

  const pastIso = new Date(Date.now() - 60_000).toISOString();
  const futureIso = computeShareExpiryIso(7);
  assert.equal(isShareSnapshotExpired(pastIso), true);
  assert.equal(isShareSnapshotExpired(futureIso), false);
  assert.equal(isShareSnapshotExpired(null), false);

  const comment = createMoleculeReviewComment({
    targetSymbol: 'WEE1',
    moleculeName: 'Adavosertib-Analog-1',
    smiles: 'CN1CCNCC1',
    authorLabel: 'Dr. Chen',
    roleTag: 'MedChem',
    disposition: 'NEED_WETLAB',
    body: '建议优先补测 hERG Patch-Clamp 与肝微粒体稳定性。',
  });
  assert.equal(comment.roleTag, 'MedChem');
  assert.equal(comment.disposition, 'NEED_WETLAB');
  assert.equal(comment.resolved, false);

  // Verify server-side share snapshot strips raw SMILES when redactedSmiles=true
  const rawSmiles = 'CC(C)C[C@@H](C(=O)NC1=NN(C=C1)C[C@H](CO)O)N2CC(=CC2=O)OC3=CC=CC=C3Cl';
  const rec = buildServerShareSnapshotRecord({
    shareId: 'SHR-deadbeef1234',
    run: {
      id: 'run-1',
      source: 'server',
      researchId: 'RES-2026-0001',
      ownerId: 'u1',
      targetId: 'gck',
      targetSymbol: 'GCK',
      targetName: 'Glucokinase',
      researchGoal: 'Test',
      locale: 'zh',
      updatedAtIso: new Date().toISOString(),
      candidateCount: 1,
      topCandidateName: 'Dorzagliatin',
      topCandidateScore: 76.2,
      meanLogS: -4.1,
      meanToxRisk: 0.12,
      bestDockingKcal: -9.8,
      candidates: [{ id: 'c1', name: 'Dorzagliatin', smiles: rawSmiles }],
      evaluationSummaries: [
        {
          moleculeId: 'c1',
          name: 'Dorzagliatin',
          smiles: rawSmiles,
          rank: 1,
          formula: 'C22H26ClN3O5',
          mw: 462.9,
          logP: 3.82,
          tpsa: 86.2,
          qed: 0.72,
          lipinskiViolations: 0,
          esolLogS: -4.1,
          esolUncertainty: 0.4,
          applicabilityDomain: 'In-Domain',
          tox21Risk: 0.12,
          tox21Level: 'Low',
          compositeScore: 76.2,
          priorityTier: 'Advance',
          dockingAffinityKcal: -9.8,
        },
      ],
      retrievedDocIds: [],
      hasAiReport: false,
      status: 'active',
      createdAtIso: new Date().toISOString(),
    },
    ownerScopeKey: 'guest:researcher',
    ownerId: 'guest_researcher',
    ownerDisplayName: 'Lead Researcher',
    isAuthenticatedOwner: false,
    redactedSmiles: true,
    watermarkText: 'CONFIDENTIAL · BD DUE DILIGENCE',
    expiresInDays: 7,
  });
  const pub = toPublicShareSnapshot(rec);
  assert.equal(pub.redactedSmiles, true);
  assert.equal(pub.watermarkText, 'CONFIDENTIAL · BD DUE DILIGENCE');
  assert.ok(pub.expiresAtIso);
  assert.ok(pub.topCandidates[0].smiles.includes('REDACTED'));
  assert.ok(!pub.topCandidates[0].smiles.includes('NC1=NN'));
});
