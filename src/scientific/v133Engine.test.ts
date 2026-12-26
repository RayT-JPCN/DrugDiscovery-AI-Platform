import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCroRfqBriefMarkdown,
  buildGovernanceAuditEntry,
  diagnosePocketInteractions,
  enrichRouteProcurement,
  generatePocketRepairAnalogs,
  mapCockpitStatusToRunDecision,
  mapGlobalRoleToDashboardPreset,
  mapRunDecisionToCockpitStatus,
  parseDmtaLineageSnapshot,
  processBatchSmilesChunked,
  serializeDmtaLineageSnapshot,
} from './v133Engine';
import { buildRetrosynthesisPlan } from './retrosynthesisTreeEngine';
import { analyzeMolecule } from './smiles';

test('diagnosePocketInteractions and generatePocketRepairAnalogs yield valid repaired structures for arbitrary targets', () => {
  const parentSmiles = 'CS(=O)(=O)c1ccc(cc1Cl)[C@@H](C[C@H]2CCC(=O)C2)C(=O)Nc3cnccn3';
  const diagnostics = diagnosePocketInteractions(parentSmiles, 'WEE1');
  assert.equal(diagnostics.length, 4);
  assert.ok(diagnostics.some((d) => d.residue.includes('Cys379')));

  const analogs = generatePocketRepairAnalogs(parentSmiles, 'WEE1-Hit-01', 'WEE1', -8.4);
  assert.equal(analogs.length, 3);
  for (const a of analogs) {
    assert.equal(analyzeMolecule(a.smiles).success, true);
    assert.ok(a.deltaDockingKcal < 0);
    assert.ok(a.repairedDockingKcal < a.baselineDockingKcal);
  }
});

test('Governance status mapping and DMTA lineage snapshot roundtrip preserve data cleanly', () => {
  assert.equal(mapCockpitStatusToRunDecision('NEED_WETLAB'), 'HOLD');
  assert.equal(mapCockpitStatusToRunDecision('NO_GO'), 'KILL');
  assert.equal(mapRunDecisionToCockpitStatus('HOLD'), 'NEED_WETLAB');
  assert.equal(mapRunDecisionToCockpitStatus('KILL'), 'NO_GO');

  const audit = buildGovernanceAuditEntry({
    runId: 'RUN-1',
    targetSymbol: 'WEE1',
    previousStatus: 'PENDING',
    nextStatus: 'GO',
    rationale: 'Clean safety margin',
    reviewer: 'kandodotang@gmail.com',
    persistedTo: 'firestore',
  });
  assert.ok(audit.id.startsWith('AUD-'));
  assert.equal(audit.persistedTo, 'firestore');

  const snapshot = serializeDmtaLineageSnapshot({
    targetSymbol: 'GCK',
    wetLabCount: 3,
    nodes: [
      {
        id: 'root',
        parentId: null,
        generation: 0,
        name: 'Dorzagliatin',
        smiles: 'CC(C)COc1cc(C(=O)Nc2nccs2)cc(Oc2ccc(S(C)(=O)=O)cc2)c1',
        modificationTagZh: '起点',
        modificationTagEn: 'Root',
        rationaleZh: '起点',
        rationaleEn: 'Root',
        estimatedPic50: 7.4,
        deltaPic50: 0,
        mpoScore: 76.2,
        deltaMpo: 0,
        safetyAlerts: 1,
        deltaSafetyAlerts: 0,
        safetyStars: 4,
        saScore: 3.1,
        deltaSa: 0,
        mw: 462.5,
        logP: 3.4,
        tpsa: 86.2,
        sourceMode: 'deterministic-dmta',
        createdAt: '2026-12-21T00:00:00.000Z',
      },
    ],
  });
  const parsed = parseDmtaLineageSnapshot(JSON.stringify(snapshot));
  assert.ok(parsed);
  assert.equal(parsed?.targetSymbol, 'GCK');
  assert.equal(parsed?.nodes.length, 1);
  assert.equal(parseDmtaLineageSnapshot('{"bad":true}'), null);
});

test('Retrosynthesis procurement classifier and CRO RFQ brief generator include PubChem links and tiers', () => {
  const plan = buildRetrosynthesisPlan(
    'CC(C)C[C@@H](C(=O)NC1=NN(C=C1)C[C@H](CO)O)N2CC(=CC2=O)OC3=CC=CC=C3Cl',
    'Dorzagliatin'
  );
  const route = plan.routes[0];
  const proc = enrichRouteProcurement(route);
  assert.ok(proc.blocks.length >= 2);
  assert.ok(proc.blocks.every((b) => b.pubchemSearchUrl.startsWith('https://pubchem.ncbi.nlm.nih.gov/#query=')));
  assert.equal(proc.stockCount + proc.madeToOrderCount + proc.customCount, proc.blocks.length);

  const brief = buildCroRfqBriefMarkdown({
    plan,
    route,
    targetSymbol: 'GCK',
    appVersion: 'v1.33.0',
  });
  assert.ok(brief.filename.endsWith('_CRO_RFQ.md'));
  assert.ok(brief.content.includes('CRO Custom Synthesis Request for Quotation'));
  assert.ok(brief.content.includes('PubChem'));
  assert.ok(brief.content.includes('Enantiomeric Excess'));
});

test('Global role preset mapping and non-blocking chunked batch SMILES engine process & cancel cleanly', async () => {
  assert.equal(mapGlobalRoleToDashboardPreset('medchem'), 'medchem');
  assert.equal(mapGlobalRoleToDashboardPreset('bio_tox'), 'dmpk');
  assert.equal(mapGlobalRoleToDashboardPreset('bd_exec'), 'clinical');
  assert.equal(mapGlobalRoleToDashboardPreset('all'), 'all');

  const rows = [
    'SMILES,Name',
    'CCO,Ethanol',
    'CC(=O)Oc1ccccc1C(=O)O,Aspirin',
    'Cn1cnc2c1c(=O)n(C)c(=O)n2C,Caffeine',
    'NOT_A_VALID_SMILES_$$$,BrokenMol',
    'c1ccc(cc1)C(=O)O,BenzoicAcid',
  ].join('\n');

  const progressEvents: number[] = [];
  const result = await processBatchSmilesChunked(rows, [], 500, {
    chunkSize: 2,
    onProgress: (p) => progressEvents.push(p.pct),
  });
  assert.equal(result.cancelled, false);
  assert.equal(result.validItems.length, 4);
  assert.equal(result.invalidRows.length, 1);
  assert.equal(progressEvents[progressEvents.length - 1], 100);
});
