import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPipelineChemistCsv,
  buildPipelineChemistSdf,
  classifyAnalogParetoGain,
  parseDiscoverySessionDraft,
  parsePipelineProvenance,
  scanParentMultiSiteAnalogs,
  serializeDiscoverySessionDraft,
  type DiscoverySessionDraft,
} from './v137PlatformUpgrades';
import { generateMoaGuidedAnalogs } from './moaLeadOptimizer';
import { evaluateAndRankCandidates } from './predictions';
import { SCIENTIFIC_RAG_CORPUS } from './datasets';
import type { ProgramPipelineCandidate } from './v115Engine';
import type { ProteinTarget } from './types';

const LPAR1_TARGET: ProteinTarget = {
  targetId: 'DISC-LPAR1-1',
  symbol: 'LPAR1',
  name: 'Lysophosphatidic acid receptor 1',
  uniprotId: 'Q92633',
  pdbId: '4Z34',
  diseaseArea: 'Idiopathic Pulmonary Fibrosis (IPF)',
  structureSource: 'RCSB PDB (X-Ray)',
  resolutionAngstrom: 2.9,
  pLddtScore: 91.2,
  pathway: 'GPCR Signaling',
  sequenceLength: 364,
  sequencePreview: 'MAAISTSIPVISQPQFTAMNEPQCFYNESIAFFYNRSGKHLATEWNTVSKLVMGLGITVCIFIMLANLLVMVAIYVN',
  bindingPocketNote: 'GPCR orthosteric pocket with Arg124/Lys294 ionic anchor for carboxylic acid antagonists.',
};

test('scanParentMultiSiteAnalogs enumerates distinct multi-site parent-derived edits for LPAR1-IPF-05', () => {
  const parentSmiles = 'Cc1onc(-c2ccccc2)c1NC(=O)OC(C)c1ccc(C(=O)O)cc1';
  const proposals = scanParentMultiSiteAnalogs(parentSmiles, 'LPAR1-IPF-05', 'LPAR1');
  assert.ok(proposals.length >= 8, `Expected >= 8 distinct multi-site proposals, got ${proposals.length}`);
  const uniqueSmiles = new Set(proposals.map((p) => p.smiles));
  assert.equal(uniqueSmiles.size, proposals.length, 'All proposed SMILES must be unique');
  assert.ok(proposals.some((p) => p.suffix.startsWith('AZA-')), 'Should include multi-site aza-scan edits');
  assert.ok(proposals.some((p) => p.suffix.startsWith('FLU-')), 'Should include multi-site fluoro-block edits');
});

test('generateMoaGuidedAnalogs on LPAR1-IPF-05 achieves positive gain or Pareto improvement with zero BRAF/V600E bleed', () => {
  const parentSmiles = 'Cc1onc(-c2ccccc2)c1NC(=O)OC(C)c1ccc(C(=O)O)cc1';
  const { evaluations } = evaluateAndRankCandidates(
    [{ id: 'LPAR1-IPF-05', name: 'LPAR1-IPF-05', smiles: parentSmiles }],
    LPAR1_TARGET,
    SCIENTIFIC_RAG_CORPUS
  );
  const report = generateMoaGuidedAnalogs(evaluations[0], LPAR1_TARGET);
  assert.ok(report.scannedSitesCount >= 10, `Expected >= 10 scanned sites, got ${report.scannedSitesCount}`);
  assert.ok(report.analogs.length >= 4, 'Should return at least 4 ranked analogs');
  assert.ok(
    report.positiveGainCount + report.paretoTradeoffCount >= 1,
    'High-scoring LPAR1-IPF-05 should yield at least 1 positive-gain or Pareto-improved analog'
  );
  assert.ok(
    (report.bestAnalog?.deltaCompositeScore ?? -99) > -2.5,
    `Top analog should not suffer a -9.1 cliff, got ${report.bestAnalog?.deltaCompositeScore}`
  );
  for (const a of report.analogs) {
    assert.ok(!/V600E|BRAF/i.test(`${a.strategyZh} ${a.editSummaryZh}`), 'Must never bleed BRAF/V600E copy');
  }
});

test('classifyAnalogParetoGain distinguishes POSITIVE_GAIN, PARETO_TRADEOFF, and SUBOPTIMAL', () => {
  assert.equal(
    classifyAnalogParetoGain({ deltaCompositeScore: 1.8, deltaMoaScore: 0, deltaLogS: 0.4, deltaToxRisk: -0.02 }).tier,
    'POSITIVE_GAIN'
  );
  assert.equal(
    classifyAnalogParetoGain({ deltaCompositeScore: -1.1, deltaMoaScore: 0, deltaLogS: 0.65, deltaToxRisk: 0 }).tier,
    'PARETO_TRADEOFF'
  );
  assert.equal(
    classifyAnalogParetoGain({ deltaCompositeScore: -8.5, deltaMoaScore: -2, deltaLogS: -0.3, deltaToxRisk: 0.05 }).tier,
    'SUBOPTIMAL'
  );
});

test('Discovery session draft serializer normalizes running stages and round-trips cleanly', () => {
  const draft: DiscoverySessionDraft = {
    version: 1,
    savedAtIso: '2026-12-25T19:00:00.000Z',
    diseaseQuery: '特发性肺纤维化 IPF',
    modality: 'oral_fic',
    stages: ['done', 'done', 'running', 'idle', 'idle'],
    sourceBadgeMode: 'gemini-live',
    aiNotice: null,
    targets: [
      {
        targetId: 'DISC-LPAR1-1',
        symbol: 'LPAR1',
        name: 'Lysophosphatidic acid receptor 1',
        uniprotId: 'Q92633',
        pdbId: '4Z34',
        diseaseArea: 'IPF',
        pathway: 'GPCR Signaling',
        druggabilityScore: 89,
        evidenceScore: 91,
        pocketType: 'Orthosteric',
        competitiveLandscape: 'Best-in-Class',
        rationale: 'Validated IPF target',
        bindingPocketNote: 'Arg124 anchor',
        sequenceLength: 364,
        sequencePreview: 'MAAISTSIPVIS',
        pLddtScore: 91.2,
        sourceEvidence: 'Gemini + UniProt',
      },
    ],
    selectedTargetId: 'DISC-LPAR1-1',
    deNovoCandidates: [],
    deNovoSourceMode: 'gemini-live',
    deNovoSeed: 42,
    deterministicDeNovoMode: true,
    lastSeedFingerprint: 'abc123',
    lastSeedReplayHit: false,
    hardConstraints: {
      scaffoldLockSmiles: '',
      scaffoldMinTanimoto: 0.32,
      maxMw: 480,
      minLogP: 0.8,
      maxLogP: 4.2,
      maxTpsa: 115,
      maxHbd: 4,
      avoidPains: true,
      avoidHergRisk: true,
      avoidReactiveGroups: true,
    },
    rankingMode: 'balanced_mpo',
    inspectedMoleculeId: null,
    evolution: null,
    adoptedEvolution: null,
    promoteBaselineOverride: false,
    hasDossier: false,
  };

  const json = serializeDiscoverySessionDraft(draft);
  const restored = parseDiscoverySessionDraft(json);
  assert.ok(restored !== null);
  assert.equal(restored.diseaseQuery, '特发性肺纤维化 IPF');
  assert.deepEqual(restored.stages, ['done', 'done', 'idle', 'idle', 'idle']);
  assert.equal(restored.targets[0].symbol, 'LPAR1');
});

test('parsePipelineProvenance extracts evolved round, R0 SMILES, deltas, and Chemist SDF/CSV export packs', () => {
  const sampleItem: ProgramPipelineCandidate = {
    id: 'PIPE_TEST_01',
    ownerId: 'u1',
    programName: 'IPF · LPAR1',
    targetSymbol: 'LPAR1',
    moleculeName: 'LPAR1-IPF-05-R2-Aza [进化 R2]',
    smiles: 'Cc1onc(-c2ccncc2)c1NC(=O)OC(C)c1ccc(C(=O)O)cc1',
    stage: 'LEAD',
    decision: 'GO',
    mpoScore: 81.4,
    fihDoseMg: 42.5,
    logD74: 1.85,
    bcsClass: 'BCS I',
    reviewNote:
      '多轮先导进化 R2（基线 R0: LPAR1-IPF-05 → ΔMPO +3.2, FIH -28%, SafetyScreen-8 8/8 [+1], FTO 94%）· 吡啶替换降低脂溶性 [R0_SMILES:Cc1onc(-c2ccccc2)c1NC(=O)OC(C)c1ccc(C(=O)O)cc1]',
    reviewerEmail: 'chemist@example.com',
    status: 'active',
    storageMode: 'local',
    createdAtIso: '2026-12-25T19:00:00.000Z',
    updatedAtIso: '2026-12-25T19:00:00.000Z',
  };

  const prov = parsePipelineProvenance(sampleItem);
  assert.equal(prov.sourceKind, 'evolved');
  assert.equal(prov.evolvedRound, 2);
  assert.equal(prov.parentName, 'LPAR1-IPF-05');
  assert.equal(prov.parentSmiles, 'Cc1onc(-c2ccccc2)c1NC(=O)OC(C)c1ccc(C(=O)O)cc1');
  assert.equal(prov.deltaMpoLabel, 'ΔMPO +3.2');
  assert.equal(prov.fihDeltaLabel, 'FIH -28%');
  assert.equal(prov.safetyLabel, 'SafetyScreen-8 8/8 [+1]');
  assert.equal(prov.ftoLabel, 'FTO 94%');

  const sdf = buildPipelineChemistSdf([sampleItem]);
  assert.ok(sdf.includes('V2000'), 'SDF must contain V2000 molblock');
  assert.ok(sdf.includes('<TARGET_SYMBOL>\nLPAR1'), 'SDF must include target tag');
  assert.ok(sdf.includes('<PARENT_R0_SMILES>\nCc1onc(-c2ccccc2)c1NC(=O)OC(C)c1ccc(C(=O)O)cc1'), 'SDF must include parent R0 SMILES');
  assert.ok(sdf.trim().endsWith('$$$$'), 'SDF must terminate with $$$$');

  const csv = buildPipelineChemistCsv([sampleItem]);
  assert.ok(csv.startsWith('\uFEFFMolecule_Name,Target_Symbol'), 'CSV must start with UTF-8 BOM and header');
  assert.ok(csv.includes('Evolved R2'), 'CSV must include provenance label');
  assert.ok(csv.includes('LPAR1-IPF-05'), 'CSV must include parent R0 name');
  assert.ok(!csv.includes('[R0_SMILES:'), 'CSV review note column should strip raw internal R0_SMILES tag');
});
