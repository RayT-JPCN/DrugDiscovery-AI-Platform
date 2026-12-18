import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeRunPersistenceSignature,
  mergeSavedResearchRuns,
  normalizeUsernameKey,
  resolveActiveIdentityScope,
  sanitizeServerWorkspaceRun,
} from './persistenceUtils';
import type { SavedResearchRun } from './historyService';
import { MAX_WORKSPACE_CANDIDATES, parseBatchSmilesInput } from './batchImport';
import {
  formatVhtsLibraryAsSmilesText,
  generateCuratedVhtsLibrary,
  runVirtualHtsFunnel,
  selectVhtsWorkspaceSyncHits,
} from './v117Engine';
import { PROTEIN_TARGETS } from './datasets';

test('normalizeUsernameKey canonicalizes casing, whitespace, and strips unsafe chars', () => {
  assert.equal(normalizeUsernameKey('  Alice  Chen  '), 'alice chen');
  assert.equal(normalizeUsernameKey('Dr_Wang<script>'), 'dr_wangscript');
  assert.equal(normalizeUsernameKey('   '), '');
  assert.equal(normalizeUsernameKey(null), '');
});

test('resolveActiveIdentityScope isolates authenticated UIDs from guest usernames', () => {
  const authScope = resolveActiveIdentityScope(
    { uid: 'uid_abc123', email: 'kandodotang@gmail.com', displayName: 'Kando' },
    'alice'
  );
  assert.equal(authScope.scopeKey, 'uid:uid_abc123');
  assert.equal(authScope.isAuthenticated, true);
  assert.equal(authScope.ownerEmail, 'kandodotang@gmail.com');
  assert.equal(authScope.displayUsername, 'Kando');

  const guestScope = resolveActiveIdentityScope(null, '  Dr. Li  ');
  assert.equal(guestScope.scopeKey, 'guest:dr. li');
  assert.equal(guestScope.isAuthenticated, false);
  assert.equal(guestScope.ownerEmail, null);
  assert.equal(guestScope.displayUsername, 'Dr. Li');

  const anonScope = resolveActiveIdentityScope(null, '');
  assert.equal(anonScope.scopeKey, 'guest:anonymous');
  assert.equal(anonScope.localStorageSuffix, 'anonymous');
});

test('computeRunPersistenceSignature detects meaningful run updates and ignores duplicates', () => {
  const sig1 = computeRunPersistenceSignature({
    targetId: 'TARGET-GCK',
    candidates: [{ name: 'Dorzagliatin', smiles: 'CCO' }],
    researchGoal: 'Screen GCK',
    hasAiReport: false,
  });
  const sig2 = computeRunPersistenceSignature({
    targetId: 'TARGET-GCK',
    candidates: [{ name: 'Dorzagliatin', smiles: 'CCO' }],
    researchGoal: 'Screen GCK',
    hasAiReport: false,
  });
  const sigWithReport = computeRunPersistenceSignature({
    targetId: 'TARGET-GCK',
    candidates: [{ name: 'Dorzagliatin', smiles: 'CCO' }],
    researchGoal: 'Screen GCK',
    hasAiReport: true,
    aiReportGeneratedAt: '2026-12-16T10:00:00Z',
  });
  assert.equal(sig1, sig2);
  assert.notEqual(sig1, sigWithReport);
});

test('sanitizeServerWorkspaceRun rejects invalid payloads and enforces strict bounds', () => {
  const rejected = sanitizeServerWorkspaceRun(
    { targetId: 'TARGET-GCK', candidates: [] },
    {
      ownerScopeKey: 'guest:alice',
      ownerId: 'guest_alice',
      ownerEmail: null,
      ownerDisplayName: 'Alice',
      isAuthenticatedOwner: false,
    }
  );
  assert.equal(rejected, null);

  const sanitized = sanitizeServerWorkspaceRun(
    {
      id: 'RUN/../../evil',
      researchId: 'RES-2026-0099',
      targetId: 'TARGET-EGFR',
      targetSymbol: 'EGFR',
      targetName: 'Epidermal Growth Factor Receptor',
      researchGoal: 'A'.repeat(1200),
      locale: 'zh',
      topCandidateName: 'Osimertinib',
      topCandidateScore: 999,
      candidates: [{ id: 'MOL-1', name: 'Osimertinib', smiles: 'CN(C)CCN' }],
      evaluationSummaries: [
        {
          moleculeId: 'MOL-1',
          name: 'Osimertinib',
          smiles: 'CN(C)CCN',
          rank: 1,
          formula: 'C28H33N7O2',
          mw: 499.6,
          logP: 3.1,
          tpsa: 87.5,
          qed: 0.72,
          lipinskiViolations: 0,
          esolLogS: -4.2,
          esolUncertainty: 0.4,
          applicabilityDomain: 'In-Domain',
          tox21Risk: 0.18,
          tox21Level: 'Low',
          compositeScore: 88.4,
          priorityTier: 'Advance',
          dockingAffinityKcal: -9.4,
        },
      ],
    },
    {
      ownerScopeKey: 'guest:alice',
      ownerId: 'guest_alice',
      ownerEmail: null,
      ownerDisplayName: 'Alice',
      isAuthenticatedOwner: false,
    }
  );

  assert.ok(sanitized);
  assert.equal(sanitized.id, 'RUN_______evil');
  assert.equal(sanitized.researchGoal.length, 600);
  assert.equal(sanitized.topCandidateScore, 100);
  assert.equal(sanitized.ownerScopeKey, 'guest:alice');
  assert.equal(sanitized.isAuthenticatedOwner, false);
  assert.equal(sanitized.source, 'server');
});

test('mergeSavedResearchRuns prioritizes cloud > server > local and sorts newest first', () => {
  const baseRun = (
    id: string,
    source: SavedResearchRun['source'],
    updatedAtIso: string
  ): SavedResearchRun => ({
    id,
    researchId: 'RES-2026-0001',
    ownerId: 'uid_1',
    ownerDisplayName: 'Alice',
    source,
    targetId: 'TARGET-GCK',
    targetSymbol: 'GCK',
    targetName: 'Glucokinase',
    researchGoal: 'Goal',
    locale: 'zh',
    candidateCount: 1,
    topCandidateName: 'Dorzagliatin',
    topCandidateScore: 80,
    meanLogS: -3.2,
    meanToxRisk: 0.2,
    bestDockingKcal: -8.1,
    candidates: [{ id: 'MOL-1', name: 'Dorzagliatin', smiles: 'CCO' }],
    evaluationSummaries: [],
    retrievedDocIds: [],
    hasAiReport: false,
    aiReport: null,
    status: 'active',
    createdAtIso: updatedAtIso,
    updatedAtIso,
  });

  const merged = mergeSavedResearchRuns(
    [
      baseRun('RUN-1', 'local', '2026-12-16T10:00:00Z'),
      baseRun('RUN-2', 'server', '2026-12-16T12:00:00Z'),
    ],
    [
      baseRun('RUN-1', 'cloud', '2026-12-16T09:00:00Z'),
    ]
  );

  assert.equal(merged.length, 2);
  assert.equal(merged[0].id, 'RUN-2');
  assert.equal(merged[1].id, 'RUN-1');
  assert.equal(merged[1].source, 'cloud');
});

test('batch import, vHTS sync, and server persistence support 320+ (up to 500) candidate SMILES', () => {
  assert.equal(MAX_WORKSPACE_CANDIDATES, 500);
  const lib340 = generateCuratedVhtsLibrary(340);
  assert.equal(lib340.length, 340);

  const csvText = `SMILES,Name\n${formatVhtsLibraryAsSmilesText(lib340)}`;
  const parsed = parseBatchSmilesInput(csvText, []);
  assert.ok(parsed.validItems.length > 300, `Expected >300 valid SMILES, got ${parsed.validItems.length}`);
  assert.equal(parsed.truncatedCount, 0);

  const vhtsRes = runVirtualHtsFunnel(lib340, PROTEIN_TARGETS[0]);
  const syncedAll = selectVhtsWorkspaceSyncHits(vhtsRes, 500);
  assert.ok(syncedAll.length > 300, `Expected >300 synced vHTS hits, got ${syncedAll.length}`);

  const sanitized = sanitizeServerWorkspaceRun(
    {
      id: 'RUN-LARGE-340',
      researchId: 'RES-2026-0340',
      targetId: PROTEIN_TARGETS[0].targetId,
      targetSymbol: PROTEIN_TARGETS[0].symbol,
      targetName: PROTEIN_TARGETS[0].name,
      researchGoal: '340-SMILES screening run',
      locale: 'zh',
      candidates: parsed.validItems,
      evaluationSummaries: parsed.validItems.map((c, idx) => ({
        moleculeId: c.id,
        name: c.name,
        smiles: c.smiles,
        rank: idx + 1,
        formula: 'C18H18N4O',
        mw: 310.4,
        logP: 2.5,
        tpsa: 68.2,
        qed: 0.72,
        lipinskiViolations: 0,
        esolLogS: -3.4,
        esolUncertainty: 0.45,
        applicabilityDomain: 'In-Domain',
        tox21Risk: 0.16,
        tox21Level: 'Low',
        compositeScore: 76.5,
        priorityTier: 'Advance',
        dockingAffinityKcal: -8.3,
      })),
    },
    {
      ownerScopeKey: 'guest:batch_tester',
      ownerId: 'guest_batch_tester',
      ownerEmail: null,
      ownerDisplayName: 'batch_tester',
      isAuthenticatedOwner: false,
    }
  );
  assert.ok(sanitized);
  assert.equal(sanitized.candidateCount, parsed.validItems.length);
  assert.equal(sanitized.candidates.length, parsed.validItems.length);
  assert.equal(sanitized.evaluationSummaries[sanitized.evaluationSummaries.length - 1].rank, parsed.validItems.length);
});

test('sanitizeRunMetadataPatch, computeAdminUserStats, and buildAdminGovernanceCsv sanitize metadata and aggregate user throughput', async () => {
  const { sanitizeRunMetadataPatch, computeAdminUserStats, buildAdminGovernanceCsv } = await import(
    './persistenceUtils'
  );
  const patch = sanitizeRunMetadataPatch({
    projectFolder: '  GCK Phase 1  ',
    tags: ['lead', 'lead', '  glucose-dep  ', '', 'a'.repeat(50)],
    reviewNote: 'Validated 4 mM safety margin',
    isStarred: true,
  });
  assert.equal(patch.projectFolder, 'GCK Phase 1');
  assert.equal(patch.isStarred, true);
  assert.equal(patch.tags?.length, 3);
  assert.equal(patch.tags?.[2].length, 32);

  const mockRun = (id: string, owner: string, count: number, starred: boolean): SavedResearchRun => ({
    id,
    researchId: `RES-${id}`,
    ownerId: owner,
    ownerDisplayName: owner,
    ownerEmail: `${owner}@lab.org`,
    source: 'server',
    targetId: 'TARGET-GCK',
    targetSymbol: 'GCK',
    targetName: 'Glucokinase',
    researchGoal: 'Screen',
    locale: 'zh',
    candidateCount: count,
    topCandidateName: 'Dorzagliatin',
    topCandidateScore: 81.2,
    meanLogS: -3.2,
    meanToxRisk: 0.19,
    bestDockingKcal: -8.6,
    candidates: [],
    evaluationSummaries: [],
    retrievedDocIds: [],
    hasAiReport: true,
    aiReport: null,
    status: 'active',
    projectFolder: 'GCK-Q4',
    isStarred: starred,
    reviewNote: 'Ready for synthesis',
    createdAtIso: '2026-12-16T10:00:00Z',
    updatedAtIso: '2026-12-16T12:00:00Z',
  });

  const stats = computeAdminUserStats([
    mockRun('R1', 'alice', 320, true),
    mockRun('R2', 'alice', 40, false),
    mockRun('R3', 'bob', 12, false),
  ]);
  assert.equal(stats.length, 2);
  assert.equal(stats[0].displayName, 'alice');
  assert.equal(stats[0].totalMolecules, 360);
  assert.equal(stats[0].starredCount, 1);
  assert.ok(stats[0].estimatedStorageKb > stats[1].estimatedStorageKb);

  const csv = buildAdminGovernanceCsv([mockRun('R1', 'alice', 320, true)]);
  assert.ok(csv.includes('run_id,research_id,source'));
  assert.ok(csv.includes('GCK-Q4'));
  assert.ok(csv.includes('yes'));
});


