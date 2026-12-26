import type { SavedEvaluationSummary, SavedResearchRun } from './historyService';
import { buildRedactedSmilesMask, computeShareExpiryIso } from './v134Engine';

export type GovernanceDecision = 'PENDING' | 'GO' | 'HOLD' | 'KILL';

export interface PublicShareCandidateRow {
  rank: number;
  moleculeId: string;
  name: string;
  smiles: string;
  mw: number;
  logP: number;
  esolLogS: number;
  tox21Risk: number;
  compositeScore: number;
  priorityTier: string;
  dockingAffinityKcal: number;
}

export interface PublicShareSnapshot {
  shareId: string;
  researchId: string;
  targetSymbol: string;
  targetName: string;
  researchGoal: string;
  governanceDecision: GovernanceDecision;
  decisionRationale: string;
  decisionBy: string;
  decisionUpdatedAtIso: string | null;
  candidateCount: number;
  topCandidateName: string;
  topCandidateScore: number;
  meanLogS: number;
  meanToxRisk: number;
  bestDockingKcal: number;
  topCandidates: PublicShareCandidateRow[];
  aiExecutiveSummary: string | null;
  createdAtIso: string;
  active: boolean;
  redactedSmiles?: boolean;
  watermarkText?: string;
  expiresAtIso?: string | null;
}

export interface ServerShareSnapshotRecord extends PublicShareSnapshot {
  runId: string;
  ownerScopeKey: string;
  ownerId: string;
  ownerDisplayName: string;
  isAuthenticatedOwner: boolean;
  revokedAtIso: string | null;
}

const VALID_DECISIONS = new Set<GovernanceDecision>(['PENDING', 'GO', 'HOLD', 'KILL']);

export function normalizeGovernanceDecision(raw: unknown): GovernanceDecision {
  if (typeof raw === 'string') {
    const upper = raw.trim().toUpperCase() as GovernanceDecision;
    if (VALID_DECISIONS.has(upper)) return upper;
  }
  return 'PENDING';
}

export function buildServerShareSnapshotRecord(params: {
  shareId: string;
  run: SavedResearchRun;
  ownerScopeKey: string;
  ownerId: string;
  ownerDisplayName: string;
  isAuthenticatedOwner: boolean;
  decisionOverride?: GovernanceDecision;
  rationaleOverride?: string;
  redactedSmiles?: boolean;
  watermarkText?: string;
  expiresInDays?: number | null;
}): ServerShareSnapshotRecord {
  const { run } = params;
  const topCandidates: PublicShareCandidateRow[] = (run.evaluationSummaries ?? [])
    .slice(0, 30)
    .map((s: SavedEvaluationSummary, idx) => ({
      rank: Number.isFinite(s.rank) ? s.rank : idx + 1,
      moleculeId: String(s.moleculeId ?? `MOL-${idx + 1}`).slice(0, 40),
      name: String(s.name ?? `Candidate ${idx + 1}`).slice(0, 80),
      smiles: String(s.smiles ?? '').slice(0, 500),
      mw: Number.isFinite(s.mw) ? Number(s.mw.toFixed(1)) : 300,
      logP: Number.isFinite(s.logP) ? Number(s.logP.toFixed(2)) : 2.0,
      esolLogS: Number.isFinite(s.esolLogS) ? Number(s.esolLogS.toFixed(2)) : -3.0,
      tox21Risk: Number.isFinite(s.tox21Risk) ? Number(s.tox21Risk.toFixed(3)) : 0.2,
      compositeScore: Number.isFinite(s.compositeScore) ? Number(s.compositeScore.toFixed(1)) : 50,
      priorityTier: String(s.priorityTier ?? 'Optimize').slice(0, 64),
      dockingAffinityKcal: Number.isFinite(s.dockingAffinityKcal)
        ? Number(s.dockingAffinityKcal.toFixed(2))
        : -6.5,
    }));

  const decision = normalizeGovernanceDecision(
    params.decisionOverride ?? run.governanceDecision ?? 'PENDING'
  );
  const rationale = String(
    params.rationaleOverride ?? run.decisionRationale ?? run.reviewNote ?? ''
  )
    .trim()
    .slice(0, 600);

  return {
    shareId: params.shareId,
    runId: run.id,
    ownerScopeKey: params.ownerScopeKey,
    ownerId: params.ownerId,
    ownerDisplayName: params.ownerDisplayName.slice(0, 120),
    isAuthenticatedOwner: params.isAuthenticatedOwner,
    researchId: run.researchId.slice(0, 40),
    targetSymbol: run.targetSymbol.slice(0, 40),
    targetName: run.targetName.slice(0, 160),
    researchGoal: run.researchGoal.slice(0, 600),
    governanceDecision: decision,
    decisionRationale: rationale,
    decisionBy: (run.decisionBy || params.ownerDisplayName || 'Research Team').slice(0, 80),
    decisionUpdatedAtIso: run.decisionUpdatedAtIso ?? null,
    candidateCount: Math.max(topCandidates.length, run.candidateCount || 0),
    topCandidateName: run.topCandidateName.slice(0, 120),
    topCandidateScore: Number(run.topCandidateScore.toFixed(1)),
    meanLogS: Number(run.meanLogS.toFixed(2)),
    meanToxRisk: Number(run.meanToxRisk.toFixed(3)),
    bestDockingKcal: Number(run.bestDockingKcal.toFixed(2)),
    topCandidates,
    aiExecutiveSummary: run.aiReport?.executiveSummary
      ? run.aiReport.executiveSummary.slice(0, 1800)
      : null,
    createdAtIso: new Date().toISOString(),
    revokedAtIso: null,
    active: true,
    redactedSmiles: Boolean(params.redactedSmiles),
    watermarkText: (params.watermarkText ?? '').trim().slice(0, 80),
    expiresAtIso: computeShareExpiryIso(params.expiresInDays),
  };
}

/**
 * Strips owner PII (ownerId, ownerScopeKey, ownerEmail, internal flags) before returning a public read-only snapshot.
 * When `redactedSmiles` is enabled (BD Due-Diligence Data Room mode), masks raw chemical structures server-side
 * before serialization so external recipients cannot inspect SMILES via DevTools or network responses.
 */
export function toPublicShareSnapshot(record: ServerShareSnapshotRecord): PublicShareSnapshot {
  const isRedacted = Boolean(record.redactedSmiles);
  return {
    shareId: record.shareId,
    researchId: record.researchId,
    targetSymbol: record.targetSymbol,
    targetName: record.targetName,
    researchGoal: record.researchGoal,
    governanceDecision: record.governanceDecision,
    decisionRationale: record.decisionRationale,
    decisionBy: record.decisionBy,
    decisionUpdatedAtIso: record.decisionUpdatedAtIso,
    candidateCount: record.candidateCount,
    topCandidateName: record.topCandidateName,
    topCandidateScore: record.topCandidateScore,
    meanLogS: record.meanLogS,
    meanToxRisk: record.meanToxRisk,
    bestDockingKcal: record.bestDockingKcal,
    topCandidates: isRedacted
      ? record.topCandidates.map((c) => ({
          ...c,
          smiles: buildRedactedSmilesMask(c.mw, c.logP),
        }))
      : record.topCandidates,
    aiExecutiveSummary: record.aiExecutiveSummary,
    createdAtIso: record.createdAtIso,
    active: record.active,
    redactedSmiles: isRedacted,
    watermarkText: record.watermarkText || '',
    expiresAtIso: record.expiresAtIso ?? null,
  };
}
