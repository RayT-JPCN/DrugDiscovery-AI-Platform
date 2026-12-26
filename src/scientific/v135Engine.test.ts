import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CANDIDATES_BY_TARGET, PROTEIN_TARGETS } from './datasets';
import { evaluateAndRankCandidates } from './predictions';
import {
  analyzeMmpActivityCliffsAndSar,
  analyzeDmpkSomAndPkCurve,
  buildScaffoldHoppingAlternatives,
  buildLiveFtoPatentMemoMarkdown,
  classifyFtoRisk,
  normalizePubChemSimilarityHits,
  UpstreamCircuitBreaker,
} from './v135Engine';

test('v1.35.0 MMP Activity Cliff & R-Group SAR Matrix detects wet-lab cliffs and calibration residuals', () => {
  const gck = PROTEIN_TARGETS.find((t) => t.symbol.includes('GCK')) ?? PROTEIN_TARGETS[0];
  const candidates = DEFAULT_CANDIDATES_BY_TARGET[gck.targetId] ?? Object.values(DEFAULT_CANDIDATES_BY_TARGET)[0];
  const { evaluations } = evaluateAndRankCandidates(candidates, gck, []);

  // Inject real wet-lab IC50 tags creating a sharp Activity Cliff between #1 and #3
  const wetLab = [
    {
      moleculeName: evaluations[0].name,
      smiles: evaluations[0].smiles,
      measuredIc50Nm: 18, // pIC50 ~ 7.74
      measuredLogS: -4.4,
      source: 'sdf' as const,
      updatedAtIso: new Date().toISOString(),
    },
    {
      moleculeName: evaluations[2].name,
      smiles: evaluations[2].smiles,
      measuredIc50Nm: 1800, // pIC50 ~ 5.74 -> ΔpIC50 = -2.0 (Activity Cliff!)
      measuredLogS: -5.1,
      source: 'sdf' as const,
      updatedAtIso: new Date().toISOString(),
    },
  ];

  const report = analyzeMmpActivityCliffsAndSar(evaluations, wetLab);
  assert.equal(report.wetLabMatchedCount, 2);
  assert.ok(report.pairs.length >= 3, 'Should produce pairwise MMPs');
  assert.ok(report.cliffCount >= 1, 'Should flag at least 1 Activity Cliff');
  assert.ok(report.matrixCells.length >= 2, 'Should populate R-Group SAR Matrix cells');
  assert.ok(report.r1Labels.length >= 1 && report.r2Labels.length >= 1);
  assert.ok(Number.isFinite(report.maePic50) && Number.isFinite(report.rmsePic50));
  assert.ok(Number.isFinite(report.pairs[0].deltaLogS), 'deltaLogS should be finite');
});

test('v1.35.0 DMPK SoM detector & 1-Compartment Oral PK simulator respond monotonically to dose & QD/BID', () => {
  const gck = PROTEIN_TARGETS.find((t) => t.symbol.includes('GCK')) ?? PROTEIN_TARGETS[0];
  const candidates = DEFAULT_CANDIDATES_BY_TARGET[gck.targetId] ?? Object.values(DEFAULT_CANDIDATES_BY_TARGET)[0];
  const { evaluations } = evaluateAndRankCandidates(candidates, gck, []);
  const lead = evaluations[0];

  const pk100Qd = analyzeDmpkSomAndPkCurve(lead.smiles, lead.descriptors, lead.tox21, {
    doseMg: 100,
    regimen: 'QD',
    targetIc50Nm: 45,
  });
  const pk200Qd = analyzeDmpkSomAndPkCurve(lead.smiles, lead.descriptors, lead.tox21, {
    doseMg: 200,
    regimen: 'QD',
    targetIc50Nm: 45,
  });
  const pk100Bid = analyzeDmpkSomAndPkCurve(lead.smiles, lead.descriptors, lead.tox21, {
    doseMg: 100,
    regimen: 'BID',
    targetIc50Nm: 45,
  });

  assert.ok(pk100Qd.softSpots.length >= 1, 'Should identify CYP metabolic soft spots');
  assert.equal(pk100Qd.curve.length, 49, 'Should simulate 0..48h hourly PK curve');
  assert.ok(pk200Qd.freeCmaxNm > pk100Qd.freeCmaxNm * 1.8, 'Doubling dose must scale Cmax linearly');
  assert.ok(pk100Bid.freeCminSteadyNm >= pk100Qd.freeCminSteadyNm, 'BID should maintain >= trough vs QD');
  assert.ok(pk100Qd.tHalfHours > 0 && pk100Qd.bioavailabilityPct >= 12);
});

test('v1.35.0 PubChem FTO hit normalizer & Scaffold Hopping alternatives generate valid evasion analogs', () => {
  const query = 'CC(C)C[C@@H](C(=O)NC1=NN(C=C1)C[C@H](CO)O)N2CC(=CC2=O)OC3=CC=CC=C3Cl';
  const hits = normalizePubChemSimilarityHits(query, [
    {
      CID: 25150857,
      Title: 'Dorzagliatin',
      MolecularFormula: 'C22H27ClN4O5',
      MolecularWeight: 462.9,
      IsomericSMILES: query,
    },
    {
      CID: 999001,
      Title: 'Close Analog',
      MolecularFormula: 'C21H25ClN4O5',
      MolecularWeight: 448.9,
      CanonicalSMILES: 'CC(C)CC(C(=O)NC1=NN(C=C1)CCO)N2CC(=CC2=O)OC3=CC=CC=C3Cl',
    },
  ]);

  assert.equal(hits.length, 2);
  assert.equal(hits[0].cid, 25150857);
  assert.equal(hits[0].tanimoto, 1);
  assert.equal(hits[0].riskLevel, 'COLLISION');
  assert.equal(classifyFtoRisk(hits[0].tanimoto), 'HIGH_COLLISION');

  const hops = buildScaffoldHoppingAlternatives('Dorzagliatin', query, 'GCK');
  assert.equal(hops.length, 4);
  for (const h of hops) {
    assert.ok(h.tanimotoToParent < 0.95, 'Scaffold hop must diversify away from parent');
    assert.ok(h.smiles.length > 10);
  }

  const memo = buildLiveFtoPatentMemoMarkdown(
    'Dorzagliatin',
    'GCK',
    {
      querySmiles: query,
      thresholdPct: 85,
      sourceMode: 'live_pubchem',
      cacheHit: false,
      elapsedMs: 320,
      overallRisk: 'HIGH_COLLISION',
      maxTanimoto: 1,
      hits,
      disclaimer: 'Non-legal computational FTO screen.',
    },
    hops
  );
  assert.ok(memo.includes('CID 25150857') && memo.includes('Hop-Pyridyl'));
});

test('v1.35.0 UpstreamCircuitBreaker transitions CLOSED -> OPEN -> HALF_OPEN -> CLOSED', () => {
  const cb = new UpstreamCircuitBreaker({ failureThreshold: 2, cooldownMs: 5000 });
  const t0 = 1_000_000;
  assert.equal(cb.canRequest('pubchem', t0), true);
  cb.recordFailure('pubchem', t0);
  assert.equal(cb.getSnapshot('pubchem', t0).state, 'CLOSED');
  cb.recordFailure('pubchem', t0 + 100);
  assert.equal(cb.getSnapshot('pubchem', t0 + 100).state, 'OPEN');
  assert.equal(cb.canRequest('pubchem', t0 + 1000), false);
  assert.equal(cb.canRequest('pubchem', t0 + 5200), true);
  assert.equal(cb.getSnapshot('pubchem', t0 + 5200).state, 'HALF_OPEN');
  cb.recordSuccess('pubchem');
  assert.equal(cb.getSnapshot('pubchem', t0 + 5300).state, 'CLOSED');
});
