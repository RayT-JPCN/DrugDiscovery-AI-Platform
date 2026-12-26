import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeWetLabResiduals,
  buildConstrainedFallbackCandidates,
  buildConstraintPromptDirective,
  buildPortfolioScorecardFromRun,
  buildRootDmtaNode,
  buildStandardizedReviewPack,
  DEFAULT_MEDCHEM_CONSTRAINTS,
  evaluateMedChemConstraints,
  generateDeterministicDmtaNextGen,
  ic50NmToPic50,
  LruTtlCache,
  rankPortfolioScorecards,
  sanitizeHardConstraints,
} from './v132Engine';
import { analyzeMolecule } from './smiles';
import { evaluateAndRankCandidates } from './predictions';
import { PROTEIN_TARGETS, SCIENTIFIC_RAG_CORPUS } from './datasets';
import type { SavedResearchRun } from './historyService';

test('LruTtlCache enforces LRU eviction, TTL expiration, and accurate hit rate stats', () => {
  const cache = new LruTtlCache<string>({ maxEntries: 4, ttlMs: 5_000 });
  const t0 = 1_000_000;

  cache.set('k1', 'v1', t0);
  cache.set('k2', 'v2', t0 + 10);
  cache.set('k3', 'v3', t0 + 20);
  cache.set('k4', 'v4', t0 + 30);

  // Touch k1 so k2 becomes least-recently-used
  assert.equal(cache.get('k1', t0 + 40), 'v1');

  // Inserting k5 should evict k2
  cache.set('k5', 'v5', t0 + 50);
  assert.equal(cache.get('k2', t0 + 60), undefined);
  assert.equal(cache.get('k1', t0 + 60), 'v1');
  assert.equal(cache.get('k5', t0 + 60), 'v5');

  // TTL expiry after 5000ms
  assert.equal(cache.get('k5', t0 + 6_000), undefined);
  const st = cache.stats();
  assert.equal(st.evictions, 1);
  assert.equal(st.hits, 3);
  assert.equal(st.misses, 2);
});

test('evaluateMedChemConstraints detects MW/LogP/TPSA/Scaffold Lock violations accurately', () => {
  const strict = sanitizeHardConstraints(
    {
      scaffoldLockSmiles: 'c1ccc(NC(=O)c2ccncc2)cc1',
      scaffoldMinTanimoto: 0.35,
      maxMw: 380,
      minLogP: 0.5,
      maxLogP: 3.5,
      maxTpsa: 85,
      maxHbd: 2,
      avoidPains: true,
      avoidHergRisk: true,
      avoidReactiveGroups: true,
    },
    'cns_bic'
  );

  const goodReport = evaluateMedChemConstraints('Fc1ccc(NC(=O)c2ccncc2)cc1', strict);
  assert.equal(goodReport.passed, true);
  assert.equal(goodReport.scaffoldMatched, true);
  assert.equal(goodReport.violations.length, 0);

  const badReport = evaluateMedChemConstraints(
    'CCCCCCCCCCCC(=O)Nc1ccc(c2ccc(C(=O)O)cc2)cc1',
    strict
  );
  assert.equal(badReport.passed, false);
  assert.ok(badReport.violations.some((v) => v.code === 'SCAFFOLD_MISMATCH'));
  assert.ok(
    badReport.violations.some((v) => v.code === 'MW_EXCEEDED' || v.code === 'LOGP_OUT_OF_RANGE')
  );

  const directive = buildConstraintPromptDirective(strict);
  assert.ok(directive.includes('SCAFFOLD LOCK'));
  assert.ok(directive.includes('Molecular Weight <= 380'));
});

test('buildConstrainedFallbackCandidates produces valid scaffold-locked analogs when lock is set', () => {
  const constraints = {
    ...DEFAULT_MEDCHEM_CONSTRAINTS.oral_fic,
    scaffoldLockSmiles: 'c1ccc(NC(=O)c2ccncc2)cc1',
  };
  const list = buildConstrainedFallbackCandidates('WEE1', 'selective_kinase', constraints);
  assert.ok(list.length >= 3);
  for (const item of list) {
    assert.equal(analyzeMolecule(item.smiles).success, true);
    assert.ok(item.constraintReport.totalChecks >= 4);
  }
});

test('DMTA residual learner and next-gen generator build valid Gen N+1 lineage nodes', () => {
  const target = PROTEIN_TARGETS[0];
  const { evaluations: ranked } = evaluateAndRankCandidates(
    [
      { id: 'lead-a', name: 'Lead-A', smiles: 'Fc1ccc(NC(=O)c2ccnc(N3CCOCC3)c2)cc1' },
      { id: 'lead-b', name: 'Lead-B', smiles: 'COc1ccc(CC(=O)N2CCC(c3ccc(Cl)cc3)CC2)cc1' },
    ],
    target,
    SCIENTIFIC_RAG_CORPUS
  );
  assert.equal(ranked.length, 2);

  const summary = analyzeWetLabResiduals(ranked, [
    {
      moleculeId: ranked[0].moleculeId,
      measuredKiNm: 18,
      dmtaRound: 1,
    },
    {
      moleculeId: ranked[1].moleculeId,
      measuredKiNm: 2400,
      dmtaRound: 1,
    },
  ]);

  assert.equal(summary.matchedCount, 2);
  assert.equal(ic50NmToPic50(100), 7);
  assert.ok(summary.designDirectivesZh.length >= 1);

  const root = buildRootDmtaNode(ranked[0]);
  const gen1 = generateDeterministicDmtaNextGen(root, summary, target.symbol, 1);
  assert.ok(gen1.length >= 2);
  for (const node of gen1) {
    assert.equal(node.parentId, root.id);
    assert.equal(node.generation, 1);
    assert.equal(analyzeMolecule(node.smiles).success, true);
    assert.ok(Number.isFinite(node.deltaMpo));
  }
});

test('Portfolio scorecard ranking and standardized review pack export follow naming and manifest specs', () => {
  const sampleRuns: SavedResearchRun[] = [
    {
      id: 'run-gck',
      researchId: 'RES-GCK-01',
      ownerId: 'tester',
      source: 'local',
      targetId: 'gck',
      targetSymbol: 'GCK',
      targetName: 'Glucokinase',
      researchGoal: 'T2D allosteric activator',
      locale: 'zh',
      candidateCount: 1,
      topCandidateName: 'GCK-Lead-01',
      topCandidateScore: 84,
      meanLogS: -3.1,
      meanToxRisk: 0.18,
      bestDockingKcal: -8.9,
      candidates: [
        { id: 'gck-1', name: 'GCK-Lead-01', smiles: 'Fc1ccc(NC(=O)c2ccnc(N3CCOCC3)c2)cc1' },
      ],
      evaluationSummaries: [],
      retrievedDocIds: [],
      hasAiReport: false,
      status: 'active',
      governanceDecision: 'GO',
      reviewNote: 'Strong safety margin',
      createdAtIso: '2026-12-20T10:00:00.000Z',
      updatedAtIso: '2026-12-20T10:00:00.000Z',
    },
    {
      id: 'run-wee1',
      researchId: 'RES-WEE1-01',
      ownerId: 'tester',
      source: 'local',
      targetId: 'wee1',
      targetSymbol: 'WEE1',
      targetName: 'WEE1 G2 Checkpoint Kinase',
      researchGoal: 'TNBC synthetic lethality',
      locale: 'zh',
      candidateCount: 1,
      topCandidateName: 'WEE1-Lead-01',
      topCandidateScore: 76,
      meanLogS: -3.8,
      meanToxRisk: 0.34,
      bestDockingKcal: -9.2,
      candidates: [
        { id: 'wee1-1', name: 'WEE1-Lead-01', smiles: 'Cc1ccc(C(=O)Nc2ccc(Cl)cc2)cc1' },
      ],
      evaluationSummaries: [],
      retrievedDocIds: [],
      hasAiReport: false,
      status: 'active',
      governanceDecision: 'HOLD',
      reviewNote: 'Needs hERG follow-up',
      createdAtIso: '2026-12-20T11:00:00.000Z',
      updatedAtIso: '2026-12-20T11:00:00.000Z',
    },
  ];

  const cards = sampleRuns.map((r) => buildPortfolioScorecardFromRun(r));
  const ranked = rankPortfolioScorecards(cards);
  assert.equal(ranked.length, 2);
  assert.ok(ranked[0].compositeDecisionIndex >= ranked[1].compositeDecisionIndex);

  const pack = buildStandardizedReviewPack({
    cards: ranked,
    appVersion: 'v1.32.0',
  });
  assert.match(pack.markdownFilename, /^\d{4}-\d{2}-\d{2}_.+_Portfolio_ReviewPack\.md$/);
  assert.match(pack.jsonFilename, /^\d{4}-\d{2}-\d{2}_.+_Portfolio_ReviewPack\.json$/);
  assert.ok(pack.markdownContent.includes('v1.32.0'));
  assert.ok(pack.markdownContent.includes('Markush'));
  assert.ok(pack.markdownContent.includes('可复现清单'));
});
