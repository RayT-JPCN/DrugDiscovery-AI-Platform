import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildServerShareSnapshotRecord,
  normalizeGovernanceDecision,
  toPublicShareSnapshot,
} from './shareSnapshot';
import type { SavedResearchRun } from './historyService';

describe('shareSnapshot (Governance Decision & PII-Safe Revocable Share Links)', () => {
  it('normalizes valid Go/Hold/Kill decisions and rejects invalid strings to PENDING', () => {
    assert.equal(normalizeGovernanceDecision('go'), 'GO');
    assert.equal(normalizeGovernanceDecision('HOLD'), 'HOLD');
    assert.equal(normalizeGovernanceDecision('kill'), 'KILL');
    assert.equal(normalizeGovernanceDecision('INVALID_STATE'), 'PENDING');
    assert.equal(normalizeGovernanceDecision(null), 'PENDING');
  });

  it('strips ownerScopeKey, ownerId, and ownerDisplayName when projecting public read-only snapshot', () => {
    const mockRun: SavedResearchRun = {
      id: 'RUN-01',
      researchId: 'RES-2026-001',
      ownerId: 'uid_secret_123',
      ownerEmail: 'researcher@private-pharma.com',
      ownerDisplayName: 'Dr. Secret',
      source: 'server',
      targetId: 'TARGET-GCK',
      targetSymbol: 'GCK',
      targetName: 'Glucokinase',
      researchGoal: 'Select glucose-dependent GKA',
      locale: 'zh',
      candidateCount: 1,
      topCandidateName: 'Dorzagliatin',
      topCandidateScore: 84.2,
      meanLogS: -4.1,
      meanToxRisk: 0.14,
      bestDockingKcal: -8.9,
      candidates: [{ id: 'GCK-01', name: 'Dorzagliatin', smiles: 'CCO' }],
      evaluationSummaries: [
        {
          moleculeId: 'GCK-01',
          name: 'Dorzagliatin',
          smiles: 'CCO',
          rank: 1,
          formula: 'C22H25ClN4O4',
          mw: 444.9,
          logP: 3.1,
          tpsa: 88,
          qed: 0.72,
          lipinskiViolations: 0,
          esolLogS: -4.1,
          esolUncertainty: 0.4,
          applicabilityDomain: 'In-Domain',
          tox21Risk: 0.14,
          tox21Level: 'Low',
          compositeScore: 84.2,
          priorityTier: 'Advance',
          dockingAffinityKcal: -8.9,
        },
      ],
      retrievedDocIds: ['DOC-GCK-1'],
      hasAiReport: false,
      status: 'active',
      governanceDecision: 'GO',
      decisionRationale: 'Approved for wet-lab assay',
      createdAtIso: '2026-12-17T00:00:00.000Z',
      updatedAtIso: '2026-12-17T00:00:00.000Z',
    };

    const serverRec = buildServerShareSnapshotRecord({
      shareId: 'SHR-abc123def456',
      run: mockRun,
      ownerScopeKey: 'uid:uid_secret_123',
      ownerId: 'uid_secret_123',
      ownerDisplayName: 'Dr. Secret',
      isAuthenticatedOwner: true,
    });

    const pub = toPublicShareSnapshot(serverRec) as unknown as Record<string, unknown>;
    assert.equal(pub.shareId, 'SHR-abc123def456');
    assert.equal(pub.governanceDecision, 'GO');
    assert.equal('ownerId' in pub, false, 'Public snapshot must not expose ownerId');
    assert.equal('ownerScopeKey' in pub, false, 'Public snapshot must not expose ownerScopeKey');
    assert.equal('ownerEmail' in pub, false, 'Public snapshot must not expose ownerEmail');
    assert.equal('runId' in pub, false, 'Public snapshot must not expose internal runId');
  });
});
