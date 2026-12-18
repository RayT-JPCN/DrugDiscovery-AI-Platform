import { sanitizeGuestLabel } from './accessLogUtils';
import type { SavedEvaluationSummary, SavedResearchRun } from './historyService';
import type { CandidateInputItem, GeminiResearchReport } from './types';

export interface ActiveIdentityScope {
  scopeKey: string;
  displayUsername: string;
  ownerEmail: string | null;
  isAuthenticated: boolean;
  localStorageSuffix: string;
}

export interface ServerWorkspaceRunRecord extends SavedResearchRun {
  ownerScopeKey: string;
  isAuthenticatedOwner: boolean;
  persistenceSignature?: string;
}

export interface RunMetadataPatch {
  projectFolder?: string;
  tags?: string[];
  reviewNote?: string;
  isStarred?: boolean;
  governanceDecision?: 'PENDING' | 'GO' | 'HOLD' | 'KILL';
  decisionRationale?: string;
  decisionBy?: string;
  decisionUpdatedAtIso?: string;
}

export interface PerUserDatabaseStats {
  ownerKey: string;
  displayName: string;
  email: string | null;
  isAuthenticated: boolean;
  runCount: number;
  totalMolecules: number;
  starredCount: number;
  estimatedStorageKb: number;
  lastActiveIso: string;
}

export function sanitizeRunMetadataPatch(raw: unknown): RunMetadataPatch {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const obj = raw as Record<string, unknown>;
  const patch: RunMetadataPatch = {};

  if (typeof obj.projectFolder === 'string') {
    patch.projectFolder = obj.projectFolder.trim().slice(0, 60);
  }
  if (typeof obj.reviewNote === 'string') {
    patch.reviewNote = obj.reviewNote.trim().slice(0, 600);
  }
  if (typeof obj.isStarred === 'boolean') {
    patch.isStarred = obj.isStarred;
  }
  if (Array.isArray(obj.tags)) {
    const cleaned = Array.from(
      new Set(
        obj.tags
          .map((t) => (typeof t === 'string' ? t.trim().slice(0, 32) : ''))
          .filter((t) => t.length > 0)
      )
    ).slice(0, 8);
    patch.tags = cleaned;
  }
  if (typeof obj.governanceDecision === 'string') {
    const upper = obj.governanceDecision.trim().toUpperCase();
    if (upper === 'PENDING' || upper === 'GO' || upper === 'HOLD' || upper === 'KILL') {
      patch.governanceDecision = upper;
    }
  }
  if (typeof obj.decisionRationale === 'string') {
    patch.decisionRationale = obj.decisionRationale.trim().slice(0, 600);
  }
  if (typeof obj.decisionBy === 'string' && obj.decisionBy.trim()) {
    patch.decisionBy = obj.decisionBy.trim().slice(0, 80);
  }
  if (typeof obj.decisionUpdatedAtIso === 'string' && obj.decisionUpdatedAtIso.trim()) {
    patch.decisionUpdatedAtIso = obj.decisionUpdatedAtIso.trim().slice(0, 64);
  }

  return patch;
}

export function normalizeUsernameKey(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const sanitized = sanitizeGuestLabel(raw).replace(/\s+/g, ' ').trim();
  if (!sanitized) return '';
  return sanitized.toLowerCase().slice(0, 40);
}

export function sanitizeStorageSlug(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 48);
  return cleaned || 'default';
}

export function resolveActiveIdentityScope(
  user: { uid: string; email?: string | null; displayName?: string | null } | null,
  guestLabel: string
): ActiveIdentityScope {
  if (user?.uid) {
    const email = typeof user.email === 'string' && user.email.trim() ? user.email.trim() : null;
    const displayName =
      typeof user.displayName === 'string' && user.displayName.trim()
        ? user.displayName.trim().slice(0, 120)
        : email
          ? email.split('@')[0].slice(0, 120)
          : 'Researcher';
    return {
      scopeKey: `uid:${user.uid}`,
      displayUsername: displayName,
      ownerEmail: email,
      isAuthenticated: true,
      localStorageSuffix: `uid_${sanitizeStorageSlug(user.uid)}`,
    };
  }

  const displayLabel = sanitizeGuestLabel(guestLabel);
  const normalized = normalizeUsernameKey(displayLabel);
  if (normalized) {
    return {
      scopeKey: `guest:${normalized}`,
      displayUsername: displayLabel,
      ownerEmail: null,
      isAuthenticated: false,
      localStorageSuffix: `user_${sanitizeStorageSlug(normalized)}`,
    };
  }

  return {
    scopeKey: 'guest:anonymous',
    displayUsername: '',
    ownerEmail: null,
    isAuthenticated: false,
    localStorageSuffix: 'anonymous',
  };
}

export function computeRunPersistenceSignature(params: {
  targetId: string;
  candidates: Array<{ smiles: string; name?: string }>;
  researchGoal: string;
  hasAiReport: boolean;
  aiReportGeneratedAt?: string | null;
  vhtsInputCount?: number | null;
  vhtsSyncedCount?: number | null;
}): string {
  const capped = params.candidates.slice(0, 500);
  const sampleItems =
    capped.length <= 20
      ? capped
      : [...capped.slice(0, 12), ...capped.slice(-8)];
  const smilesPart = `n=${capped.length};` + sampleItems
    .map((c) => `${(c.name ?? '').trim().slice(0, 40)}:${c.smiles.trim().slice(0, 120)}`)
    .join('|');
  const goalPart = params.researchGoal.trim().slice(0, 160);
  const reportPart = params.hasAiReport
    ? `ai:${(params.aiReportGeneratedAt ?? 'yes').slice(0, 40)}`
    : 'ai:no';
  const vhtsPart =
    typeof params.vhtsInputCount === 'number'
      ? `vhts:${params.vhtsInputCount}:${params.vhtsSyncedCount ?? 0}`
      : 'vhts:none';
  return `${params.targetId.trim()}::${goalPart}::${smilesPart}::${reportPart}::${vhtsPart}`;
}

function safeId(raw: unknown, fallback: string, maxLen = 64): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, maxLen);
  return cleaned || fallback;
}

function safeText(raw: unknown, fallback: string, maxLen: number): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.trim().slice(0, maxLen);
  return cleaned || fallback;
}

function clampNum(raw: unknown, min: number, max: number, fallback: number): number {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

function sanitizeAiReport(raw: unknown): GeminiResearchReport | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const rec = raw as Record<string, unknown>;
  const exec = safeText(rec.executiveSummary, '', 4000);
  if (!exec) return null;

  const strList = (val: unknown, maxItems: number, maxLen: number): string[] =>
    Array.isArray(val)
      ? val
          .map((item) => (typeof item === 'string' ? item.trim().slice(0, maxLen) : ''))
          .filter(Boolean)
          .slice(0, maxItems)
      : [];

  const rationales = Array.isArray(rec.candidateRationales)
    ? rec.candidateRationales.slice(0, 20).map((item, idx) => {
        const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
        return {
          moleculeName: safeText(obj.moleculeName, `Candidate ${idx + 1}`, 120),
          assessment: safeText(obj.assessment, 'Evaluated', 800),
          caution: safeText(obj.caution, 'Wet-lab confirmation required', 500),
        };
      })
    : [];

  const report: GeminiResearchReport = {
    executiveSummary: exec,
    keyFindings: strList(rec.keyFindings, 15, 400),
    candidateRationales: rationales,
    uncertaintyAndDomainNote: safeText(
      rec.uncertaintyAndDomainNote,
      'Computational applicability domain note',
      2500
    ),
    recommendedExperiments: strList(rec.recommendedExperiments, 15, 400),
    citedDocumentIds: strList(rec.citedDocumentIds, 15, 64),
    scientificDisclaimer: safeText(
      rec.scientificDisclaimer,
      'Computational research aid only; not clinical advice.',
      1500
    ),
    generatedByModel: safeText(rec.generatedByModel, 'gemini-2.5-flash', 80),
    generatedAt: safeText(rec.generatedAt, new Date().toISOString(), 64),
  };

  if (rec.reasoningMode === 'standard' || rec.reasoningMode === 'deep') {
    report.reasoningMode = rec.reasoningMode;
  }

  if (Array.isArray(rec.reasoningTrace) && rec.reasoningTrace.length > 0) {
    report.reasoningTrace = rec.reasoningTrace.slice(0, 6).map((step, idx) => {
      const obj = (step && typeof step === 'object' ? step : {}) as Record<string, unknown>;
      return {
        stage: safeText(obj.stage, `Stage ${idx + 1}`, 120),
        evidence: safeText(obj.evidence, 'Deterministic quantitative output', 500),
        conclusion: safeText(obj.conclusion, 'Verified', 500),
        confidencePct: Math.round(clampNum(obj.confidencePct, 0, 100, 0)),
      };
    });
  }

  if (rec.redTeamCritique && typeof rec.redTeamCritique === 'object') {
    const crit = rec.redTeamCritique as Record<string, unknown>;
    const gate =
      crit.decisionGate === 'GO' ||
      crit.decisionGate === 'CONDITIONAL_GO' ||
      crit.decisionGate === 'NO_GO'
        ? crit.decisionGate
        : 'CONDITIONAL_GO';
    report.redTeamCritique = {
      decisionGate: gate,
      counterArguments: strList(crit.counterArguments, 6, 400),
      unresolvedRisks: strList(crit.unresolvedRisks, 6, 400),
      criticalAssayGate: safeText(
        crit.criticalAssayGate,
        'Biochemical confirmation required',
        500
      ),
    };
  }

  return report;
}

export function sanitizeServerWorkspaceRun(
  raw: unknown,
  ownerContext: {
    ownerScopeKey: string;
    ownerId: string;
    ownerEmail: string | null;
    ownerDisplayName: string;
    isAuthenticatedOwner: boolean;
  }
): ServerWorkspaceRunRecord | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const data = raw as Record<string, unknown>;

  if (!Array.isArray(data.candidates) || data.candidates.length === 0) {
    return null;
  }

  const candidates: CandidateInputItem[] = data.candidates
    .slice(0, 500)
    .map((item, idx) => {
      const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
      const smiles = safeText(obj.smiles, '', 500);
      if (!smiles) return null;
      return {
        id: safeId(obj.id, `MOL-${idx + 1}`, 40),
        name: safeText(obj.name, `Candidate ${idx + 1}`, 80),
        smiles,
      };
    })
    .filter((item): item is CandidateInputItem => item !== null);

  if (candidates.length === 0) return null;

  const rawSummaries = Array.isArray(data.evaluationSummaries) ? data.evaluationSummaries : [];
  const evaluationSummaries: SavedEvaluationSummary[] = rawSummaries
    .slice(0, candidates.length)
    .map((item, idx) => {
      const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
      const fallbackCand = candidates[idx];
      return {
        moleculeId: safeId(obj.moleculeId, fallbackCand.id, 40),
        name: safeText(obj.name, fallbackCand.name, 80),
        smiles: safeText(obj.smiles, fallbackCand.smiles, 500),
        rank: Math.round(clampNum(obj.rank, 1, 500, idx + 1)),
        formula: safeText(obj.formula, 'C', 40),
        mw: clampNum(obj.mw, 1, 5000, 300),
        logP: clampNum(obj.logP, -20, 20, 2),
        tpsa: clampNum(obj.tpsa, 0, 2000, 60),
        qed: clampNum(obj.qed, 0, 1, 0.5),
        lipinskiViolations: Math.round(clampNum(obj.lipinskiViolations, 0, 4, 0)),
        esolLogS: clampNum(obj.esolLogS, -20, 10, -3),
        esolUncertainty: clampNum(obj.esolUncertainty, 0, 10, 0.5),
        applicabilityDomain: safeText(obj.applicabilityDomain, 'In-Domain', 64),
        tox21Risk: clampNum(obj.tox21Risk, 0, 1, 0.2),
        tox21Level: safeText(obj.tox21Level, 'Low', 64),
        compositeScore: clampNum(obj.compositeScore, 0, 100, 50),
        priorityTier: safeText(obj.priorityTier, 'Optimize', 64),
        dockingAffinityKcal: clampNum(obj.dockingAffinityKcal, -25, 10, -6.5),
      };
    });

  const nowIso = new Date().toISOString();
  const locale = data.locale === 'ja' || data.locale === 'en' ? data.locale : 'zh';
  const aiReport = sanitizeAiReport(data.aiReport);
  const retrievedDocIds = Array.isArray(data.retrievedDocIds)
    ? data.retrievedDocIds
        .map((id) => (typeof id === 'string' ? id.trim().slice(0, 64) : ''))
        .filter(Boolean)
        .slice(0, 12)
    : [];

  const recordId = safeId(
    data.id,
    `SRVRUN-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    64
  );

  const signature = computeRunPersistenceSignature({
    targetId: safeId(data.targetId, 'TARGET-GCK', 40),
    candidates,
    researchGoal: safeText(data.researchGoal, 'Computational research run', 600),
    hasAiReport: Boolean(aiReport),
    aiReportGeneratedAt: aiReport?.generatedAt ?? null,
  });

  return {
    id: recordId,
    researchId: safeId(data.researchId, 'RES-2026-0001', 40),
    ownerId: ownerContext.ownerId,
    ownerEmail: ownerContext.ownerEmail,
    ownerDisplayName: ownerContext.ownerDisplayName.slice(0, 120),
    ownerScopeKey: ownerContext.ownerScopeKey,
    isAuthenticatedOwner: ownerContext.isAuthenticatedOwner,
    source: 'server',
    targetId: safeId(data.targetId, 'TARGET-GCK', 40),
    targetSymbol: safeText(data.targetSymbol, 'GCK', 40),
    targetName: safeText(data.targetName, 'Protein Target', 160),
    researchGoal: safeText(data.researchGoal, 'Computational research run', 600),
    locale,
    candidateCount: candidates.length,
    topCandidateName: safeText(data.topCandidateName, candidates[0].name, 120),
    topCandidateScore: clampNum(data.topCandidateScore, 0, 100, evaluationSummaries[0]?.compositeScore ?? 0),
    meanLogS: clampNum(data.meanLogS, -20, 10, -3),
    meanToxRisk: clampNum(data.meanToxRisk, 0, 1, 0.2),
    bestDockingKcal: clampNum(data.bestDockingKcal, -25, 10, -6.5),
    candidates,
    evaluationSummaries,
    retrievedDocIds,
    hasAiReport: Boolean(aiReport),
    aiReport,
    status: data.status === 'archived' ? 'archived' : 'active',
    ...sanitizeRunMetadataPatch(data),
    createdAtIso: safeText(data.createdAtIso, nowIso, 64),
    updatedAtIso: nowIso,
    persistenceSignature: safeText(data.persistenceSignature, signature, 600),
  };
}

const SOURCE_RANK: Record<SavedResearchRun['source'], number> = {
  cloud: 3,
  server: 2,
  local: 1,
};

export function mergeSavedResearchRuns(
  primary: SavedResearchRun[],
  secondary: SavedResearchRun[],
  maxCount = 100
): SavedResearchRun[] {
  const byId = new Map<string, SavedResearchRun>();
  const all = [...primary, ...secondary];

  for (const run of all) {
    if (!run?.id) continue;
    const existing = byId.get(run.id);
    if (!existing) {
      byId.set(run.id, run);
      continue;
    }
    const existingRank = SOURCE_RANK[existing.source] ?? 0;
    const candidateRank = SOURCE_RANK[run.source] ?? 0;
    const existingTs = Date.parse(existing.updatedAtIso || existing.createdAtIso) || 0;
    const candidateTs = Date.parse(run.updatedAtIso || run.createdAtIso) || 0;

    if (
      candidateRank > existingRank ||
      (candidateRank === existingRank && candidateTs > existingTs)
    ) {
      byId.set(run.id, {
        ...existing,
        ...run,
        ownerEmail: run.ownerEmail ?? existing.ownerEmail,
        ownerDisplayName: run.ownerDisplayName ?? existing.ownerDisplayName,
        projectFolder: run.projectFolder ?? existing.projectFolder,
        tags: run.tags ?? existing.tags,
        reviewNote: run.reviewNote ?? existing.reviewNote,
        isStarred: run.isStarred ?? existing.isStarred,
        governanceDecision: run.governanceDecision ?? existing.governanceDecision,
        decisionRationale: run.decisionRationale ?? existing.decisionRationale,
        decisionBy: run.decisionBy ?? existing.decisionBy,
        decisionUpdatedAtIso: run.decisionUpdatedAtIso ?? existing.decisionUpdatedAtIso,
      });
    }
  }

  return [...byId.values()]
    .sort((a, b) => {
      const tsB = Date.parse(b.updatedAtIso || b.createdAtIso) || 0;
      const tsA = Date.parse(a.updatedAtIso || a.createdAtIso) || 0;
      return tsB - tsA;
    })
    .slice(0, maxCount);
}

export function computeAdminUserStats(
  runs: Array<SavedResearchRun & { ownerScopeKey?: string; isAuthenticatedOwner?: boolean }>
): PerUserDatabaseStats[] {
  const byOwner = new Map<string, PerUserDatabaseStats>();

  for (const run of runs) {
    const ownerKey =
      run.ownerScopeKey ||
      (run.ownerEmail ? `email:${run.ownerEmail.toLowerCase()}` : `owner:${run.ownerId || 'unknown'}`);
    const estBytes =
      480 +
      (run.candidates?.length ?? run.candidateCount ?? 0) * 340 +
      (run.hasAiReport ? 3200 : 0);
    const estKb = estBytes / 1024;
    const tsIso = run.updatedAtIso || run.createdAtIso || '';

    const prev = byOwner.get(ownerKey);
    if (!prev) {
      byOwner.set(ownerKey, {
        ownerKey,
        displayName: run.ownerDisplayName || run.ownerEmail || run.ownerId || 'Unknown',
        email: run.ownerEmail ?? null,
        isAuthenticated: Boolean(run.isAuthenticatedOwner ?? run.source === 'cloud'),
        runCount: 1,
        totalMolecules: run.candidateCount || run.candidates?.length || 0,
        starredCount: run.isStarred ? 1 : 0,
        estimatedStorageKb: Math.round(estKb * 10) / 10,
        lastActiveIso: tsIso,
      });
    } else {
      prev.runCount += 1;
      prev.totalMolecules += run.candidateCount || run.candidates?.length || 0;
      prev.starredCount += run.isStarred ? 1 : 0;
      prev.estimatedStorageKb = Math.round((prev.estimatedStorageKb + estKb) * 10) / 10;
      if ((Date.parse(tsIso) || 0) > (Date.parse(prev.lastActiveIso) || 0)) {
        prev.lastActiveIso = tsIso;
      }
      if (!prev.email && run.ownerEmail) prev.email = run.ownerEmail;
    }
  }

  return Array.from(byOwner.values()).sort((a, b) => b.totalMolecules - a.totalMolecules);
}

function escapeCsvField(val: unknown): string {
  const s = String(val ?? '');
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildAdminGovernanceCsv(runs: SavedResearchRun[]): string {
  const header = [
    'run_id',
    'research_id',
    'source',
    'owner_name',
    'owner_email',
    'target_symbol',
    'candidate_count',
    'top_candidate',
    'top_score',
    'project_folder',
    'starred',
    'governance_decision',
    'decision_rationale',
    'review_note',
    'updated_at_iso',
  ].join(',');

  const lines = runs.map((r) =>
    [
      r.id,
      r.researchId,
      r.source,
      r.ownerDisplayName ?? r.ownerId,
      r.ownerEmail ?? '',
      r.targetSymbol,
      r.candidateCount,
      r.topCandidateName,
      r.topCandidateScore.toFixed(1),
      r.projectFolder ?? '',
      r.isStarred ? 'yes' : 'no',
      r.governanceDecision ?? 'PENDING',
      r.decisionRationale ?? '',
      r.reviewNote ?? '',
      r.updatedAtIso || r.createdAtIso,
    ]
      .map(escapeCsvField)
      .join(',')
  );

  return [header, ...lines].join('\n');
}
