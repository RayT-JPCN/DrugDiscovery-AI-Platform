import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType, type User } from '../firebase';
import {
  normalizeUsernameKey,
  sanitizeRunMetadataPatch,
  sanitizeStorageSlug,
  type PerUserDatabaseStats,
  type RunMetadataPatch,
  type ServerWorkspaceRunRecord,
} from './persistenceUtils';
import { runMolecularDocking } from './docking';
import type { Locale } from '../i18n/types';
import type { WetLabMeasurement } from './dmtaEngine';
import type {
  CandidateInputItem,
  GeminiResearchReport,
  ResearchProjectRun,
} from './types';

export interface SavedEvaluationSummary {
  moleculeId: string;
  name: string;
  smiles: string;
  rank: number;
  formula: string;
  mw: number;
  logP: number;
  tpsa: number;
  qed: number;
  lipinskiViolations: number;
  esolLogS: number;
  esolUncertainty: number;
  applicabilityDomain: string;
  tox21Risk: number;
  tox21Level: string;
  compositeScore: number;
  priorityTier: string;
  dockingAffinityKcal: number;
}

export interface SavedResearchRun {
  id: string;
  researchId: string;
  ownerId: string;
  ownerEmail?: string | null;
  ownerDisplayName?: string | null;
  source: 'cloud' | 'server' | 'local';
  targetId: string;
  targetSymbol: string;
  targetName: string;
  researchGoal: string;
  locale: Locale;
  candidateCount: number;
  topCandidateName: string;
  topCandidateScore: number;
  meanLogS: number;
  meanToxRisk: number;
  bestDockingKcal: number;
  candidates: CandidateInputItem[];
  evaluationSummaries: SavedEvaluationSummary[];
  retrievedDocIds: string[];
  hasAiReport: boolean;
  aiReport?: GeminiResearchReport | null;
  status: 'active' | 'archived';
  projectFolder?: string;
  tags?: string[];
  reviewNote?: string;
  isStarred?: boolean;
  governanceDecision?: 'PENDING' | 'GO' | 'HOLD' | 'KILL';
  decisionRationale?: string;
  decisionBy?: string;
  decisionUpdatedAtIso?: string;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface ChatTurn {
  id: string;
  runId: string;
  role: 'user' | 'assistant';
  content: string;
  citedDocIds: string[];
  modelName: string;
  createdAtIso: string;
}

export interface CandidateRankDiff {
  smiles: string;
  name: string;
  rankA: number;
  rankB: number;
  /** Positive means improved rank in Run B (e.g., #3 -> #1 = +2) */
  rankShift: number;
  scoreA: number;
  scoreB: number;
  deltaScore: number;
  logSA: number;
  logSB: number;
  deltaLogS: number;
  dockingA: number;
  dockingB: number;
  deltaDocking: number;
}

export interface RunComparisonDiff {
  runA: SavedResearchRun;
  runB: SavedResearchRun;
  isCrossTarget: boolean;
  deltaTopScore: number;
  deltaMeanLogS: number;
  deltaMeanToxRisk: number;
  deltaBestDockingKcal: number;
  sharedSmiles: string[];
  onlyInASmiles: string[];
  onlyInBSmiles: string[];
  candidateRankDiffs: CandidateRankDiff[];
  sharedDocIds: string[];
  onlyInADocIds: string[];
  onlyInBDocIds: string[];
}

const LOCAL_RUNS_STORAGE_KEY = 'drugdiscovery_saved_runs_v1';
const LOCAL_CHAT_STORAGE_KEY = 'drugdiscovery_chat_turns_v1';
const LOCAL_ASSAY_STORAGE_KEY = 'drugdiscovery_assay_feedback_v1';

function sanitizeId(raw: string, fallback: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40);
  return cleaned || fallback;
}

function round(v: number, digits = 2): number {
  const m = 10 ** digits;
  return Math.round(v * m) / m;
}

export function buildSavedRunFromActive(
  run: ResearchProjectRun,
  researchGoal: string,
  locale: Locale,
  ownerId: string,
  source: 'cloud' | 'server' | 'local',
  docId?: string,
  ownerMeta?: { ownerEmail?: string | null; ownerDisplayName?: string | null }
): SavedResearchRun {
  const trimmedCandidates = run.evaluations.slice(0, 500).map((e, idx) => ({
    id: sanitizeId(e.moleculeId, `MOL-${idx + 1}`),
    name: (e.name.trim() || `Candidate ${idx + 1}`).slice(0, 80),
    smiles: (e.smiles.trim() || 'C').slice(0, 500),
  }));

  const summaries: SavedEvaluationSummary[] = run.evaluations.slice(0, 500).map((e, idx) => {
    const dock = runMolecularDocking(e, run.target);
    return {
      moleculeId: sanitizeId(e.moleculeId, `MOL-${idx + 1}`),
      name: (e.name.trim() || `Candidate ${idx + 1}`).slice(0, 80),
      smiles: (e.smiles.trim() || 'C').slice(0, 500),
      rank: Math.max(1, Math.min(500, Math.round(e.rank || idx + 1))),
      formula: (e.descriptors.formula.trim() || 'C').slice(0, 40),
      mw: Math.max(1, Math.min(5000, e.descriptors.molecularWeight)),
      logP: Math.max(-20, Math.min(20, e.descriptors.logP)),
      tpsa: Math.max(0, Math.min(2000, e.descriptors.tpsa)),
      qed: Math.max(0, Math.min(1, e.descriptors.qedEstimate)),
      lipinskiViolations: Math.max(0, Math.min(4, Math.round(e.descriptors.lipinski.violations))),
      esolLogS: Math.max(-20, Math.min(10, e.esol.logS)),
      esolUncertainty: Math.max(0, Math.min(10, e.esol.uncertainty)),
      applicabilityDomain: (String(e.esol.applicabilityDomain).trim() || 'In-Domain').slice(0, 64),
      tox21Risk: Math.max(0, Math.min(1, e.tox21.overallRiskScore)),
      tox21Level: (String(e.tox21.overallRiskLevel).trim() || 'Low').slice(0, 64),
      compositeScore: Math.max(0, Math.min(100, e.compositeScore)),
      priorityTier: (String(e.priorityTier).trim() || 'Optimize').slice(0, 64),
      dockingAffinityKcal: Math.max(-25, Math.min(10, dock.bestAffinityKcalMol)),
    };
  });

  const top = summaries[0];
  const meanLogS =
    summaries.length > 0
      ? round(summaries.reduce((acc, s) => acc + s.esolLogS, 0) / summaries.length, 2)
      : 0;
  const meanToxRisk =
    summaries.length > 0
      ? round(summaries.reduce((acc, s) => acc + s.tox21Risk, 0) / summaries.length, 3)
      : 0;
  const bestDockingKcal =
    summaries.length > 0
      ? round(Math.min(...summaries.map((s) => s.dockingAffinityKcal)), 2)
      : -6.0;

  const nowIso = new Date().toISOString();
  const safeDocId =
    docId ??
    sanitizeId(`${run.researchId}-${Date.now().toString(36)}`, `RUN-${Date.now().toString(36)}`);

  return {
    id: safeDocId,
    researchId: sanitizeId(run.researchId, 'RES-2026-0001'),
    ownerId,
    ownerEmail: ownerMeta?.ownerEmail ?? null,
    ownerDisplayName: ownerMeta?.ownerDisplayName ?? null,
    source,
    targetId: sanitizeId(run.target.targetId, 'TARGET-EGFR'),
    targetSymbol: run.target.symbol.slice(0, 40),
    targetName: run.target.name.slice(0, 160),
    researchGoal: (researchGoal.trim() || `${run.target.symbol} research run`).slice(0, 600),
    locale,
    candidateCount: summaries.length,
    topCandidateName: (top?.name ?? 'N/A').slice(0, 120),
    topCandidateScore: top?.compositeScore ?? 0,
    meanLogS,
    meanToxRisk,
    bestDockingKcal,
    candidates: trimmedCandidates,
    evaluationSummaries: summaries,
    retrievedDocIds: run.retrievedDocuments.slice(0, 12).map((d) => d.documentId),
    hasAiReport: Boolean(run.aiReport),
    aiReport: run.aiReport ?? null,
    status: 'active',
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
  };
}

function sanitizeAiReportForFirestore(report: GeminiResearchReport) {
  const nonEmptyList = (arr: unknown[] | undefined, maxItems: number, maxLen: number): string[] =>
    (arr ?? [])
      .map((s) => String(s ?? '').trim().slice(0, maxLen))
      .filter((s) => s.length > 0)
      .slice(0, maxItems);

  const base: Record<string, unknown> = {
    executiveSummary: (report.executiveSummary.trim() || 'Computational research summary').slice(0, 4000),
    keyFindings: nonEmptyList(report.keyFindings, 15, 400),
    candidateRationales: (report.candidateRationales ?? []).slice(0, 20).map((c, idx) => ({
      moleculeName: (String(c.moleculeName ?? '').trim() || `Candidate ${idx + 1}`).slice(0, 120),
      assessment: (String(c.assessment ?? '').trim() || 'Evaluated').slice(0, 800),
      caution: (String(c.caution ?? '').trim() || 'Wet-lab confirmation required').slice(0, 500),
    })),
    uncertaintyAndDomainNote:
      (report.uncertaintyAndDomainNote.trim() || 'Computational applicability domain note').slice(0, 2500),
    recommendedExperiments: nonEmptyList(report.recommendedExperiments, 15, 400),
    citedDocumentIds: nonEmptyList(report.citedDocumentIds, 15, 64),
    scientificDisclaimer:
      (report.scientificDisclaimer.trim() || 'Computational research aid only; not clinical advice.').slice(0, 1500),
    generatedByModel: (report.generatedByModel.trim() || 'gemini-2.5-flash').slice(0, 80),
    generatedAt: (report.generatedAt.trim() || new Date().toISOString()).slice(0, 64),
  };

  if (report.reasoningMode === 'standard' || report.reasoningMode === 'deep') {
    base.reasoningMode = report.reasoningMode;
  }

  if (Array.isArray(report.reasoningTrace) && report.reasoningTrace.length > 0) {
    base.reasoningTrace = report.reasoningTrace.slice(0, 6).map((step, idx) => ({
      stage: (String(step.stage ?? '').trim() || `Stage ${idx + 1}`).slice(0, 120),
      evidence: (String(step.evidence ?? '').trim() || 'Deterministic quantitative output').slice(0, 500),
      conclusion: (String(step.conclusion ?? '').trim() || 'Verified').slice(0, 500),
      confidencePct: Math.max(0, Math.min(100, Math.round(Number(step.confidencePct) || 0))),
    }));
  }

  if (report.redTeamCritique) {
    const gate = report.redTeamCritique.decisionGate;
    const validGate = gate === 'GO' || gate === 'CONDITIONAL_GO' || gate === 'NO_GO' ? gate : 'CONDITIONAL_GO';
    base.redTeamCritique = {
      decisionGate: validGate,
      counterArguments: nonEmptyList(report.redTeamCritique.counterArguments, 6, 400),
      unresolvedRisks: nonEmptyList(report.redTeamCritique.unresolvedRisks, 6, 400),
      criticalAssayGate:
        (String(report.redTeamCritique.criticalAssayGate ?? '').trim() || 'Biochemical confirmation required').slice(
          0,
          500
        ),
    };
  }

  return base;
}

function getLocalRunsKey(storageSuffix?: string): string {
  if (!storageSuffix || storageSuffix === 'anonymous') {
    return LOCAL_RUNS_STORAGE_KEY;
  }
  return `drugdiscovery_saved_runs_v2_${sanitizeStorageSlug(storageSuffix)}`;
}

export function loadLocalSavedRuns(storageSuffix?: string): SavedResearchRun[] {
  try {
    const raw = window.localStorage.getItem(getLocalRunsKey(storageSuffix));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedResearchRun[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalRun(
  record: SavedResearchRun,
  storageSuffix?: string
): SavedResearchRun[] {
  const existing = loadLocalSavedRuns(storageSuffix).filter((r) => r.id !== record.id);
  const next = [record, ...existing].slice(0, 30);
  try {
    window.localStorage.setItem(getLocalRunsKey(storageSuffix), JSON.stringify(next));
  } catch {
    // ignore quota error
  }
  return next;
}

export function deleteLocalRun(id: string, storageSuffix?: string): SavedResearchRun[] {
  const next = loadLocalSavedRuns(storageSuffix).filter((r) => r.id !== id);
  try {
    window.localStorage.setItem(getLocalRunsKey(storageSuffix), JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function updateLocalRunMetadata(
  id: string,
  patch: RunMetadataPatch,
  storageSuffix?: string
): SavedResearchRun[] {
  const clean = sanitizeRunMetadataPatch(patch);
  const nowIso = new Date().toISOString();
  const next = loadLocalSavedRuns(storageSuffix).map((r) =>
    r.id === id ? { ...r, ...clean, updatedAtIso: nowIso } : r
  );
  try {
    window.localStorage.setItem(getLocalRunsKey(storageSuffix), JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

function mapCloudRunDoc(
  docId: string,
  data: Record<string, unknown>,
  fallbackOwnerId: string
): SavedResearchRun {
  const createdTs = data.createdAt as Timestamp | undefined;
  const updatedTs = data.updatedAt as Timestamp | undefined;
  return {
    id: docId,
    researchId: String(data.researchId ?? docId),
    ownerId: String(data.ownerId ?? fallbackOwnerId),
    ownerEmail: typeof data.ownerEmail === 'string' ? data.ownerEmail : null,
    ownerDisplayName: typeof data.ownerDisplayName === 'string' ? data.ownerDisplayName : null,
    source: 'cloud',
    targetId: String(data.targetId ?? 'TARGET-EGFR'),
    targetSymbol: String(data.targetSymbol ?? 'EGFR'),
    targetName: String(data.targetName ?? ''),
    researchGoal: String(data.researchGoal ?? ''),
    locale: (data.locale === 'ja' || data.locale === 'en' ? data.locale : 'zh') as Locale,
    candidateCount: Number(data.candidateCount ?? 0),
    topCandidateName: String(data.topCandidateName ?? ''),
    topCandidateScore: Number(data.topCandidateScore ?? 0),
    meanLogS: Number(data.meanLogS ?? 0),
    meanToxRisk: Number(data.meanToxRisk ?? 0),
    bestDockingKcal: Number(data.bestDockingKcal ?? -6.0),
    candidates: (data.candidates as CandidateInputItem[]) ?? [],
    evaluationSummaries: (data.evaluationSummaries as SavedEvaluationSummary[]) ?? [],
    retrievedDocIds: (data.retrievedDocIds as string[]) ?? [],
    hasAiReport: Boolean(data.hasAiReport),
    aiReport: (data.aiReport as GeminiResearchReport | undefined) ?? null,
    status: data.status === 'archived' ? 'archived' : 'active',
    projectFolder: typeof data.projectFolder === 'string' ? data.projectFolder : undefined,
    tags: Array.isArray(data.tags) ? data.tags.map((t) => String(t)).slice(0, 8) : undefined,
    reviewNote: typeof data.reviewNote === 'string' ? data.reviewNote : undefined,
    isStarred: typeof data.isStarred === 'boolean' ? data.isStarred : undefined,
    governanceDecision:
      data.governanceDecision === 'GO' ||
      data.governanceDecision === 'HOLD' ||
      data.governanceDecision === 'KILL' ||
      data.governanceDecision === 'PENDING'
        ? data.governanceDecision
        : undefined,
    decisionRationale:
      typeof data.decisionRationale === 'string' ? data.decisionRationale : undefined,
    decisionBy: typeof data.decisionBy === 'string' ? data.decisionBy : undefined,
    decisionUpdatedAtIso:
      typeof data.decisionUpdatedAtIso === 'string' ? data.decisionUpdatedAtIso : undefined,
    createdAtIso: createdTs?.toDate ? createdTs.toDate().toISOString() : new Date().toISOString(),
    updatedAtIso: updatedTs?.toDate ? updatedTs.toDate().toISOString() : new Date().toISOString(),
  };
}

export async function listCloudResearchRuns(uid: string): Promise<SavedResearchRun[]> {
  const path = 'researchRuns';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapCloudRunDoc(d.id, d.data() as Record<string, unknown>, uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listAllCloudResearchRunsForAdmin(
  user: User
): Promise<SavedResearchRun[]> {
  if (!user.emailVerified) return [];
  const path = 'researchRuns';
  try {
    const q = query(
      collection(db, path),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) =>
      mapCloudRunDoc(d.id, d.data() as Record<string, unknown>, String(d.data().ownerId ?? ''))
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCloudResearchRun(
  record: SavedResearchRun
): Promise<SavedResearchRun> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Authentication required to save to Cloud Firestore.');
  }
  const runId = sanitizeId(record.id, `RUN-${Date.now().toString(36)}`);
  const path = `researchRuns/${runId}`;

  const safeCandidates = record.candidates.slice(0, 500).map((c, idx) => ({
    id: sanitizeId(c.id, `MOL-${idx + 1}`),
    name: (String(c.name ?? '').trim() || `Candidate ${idx + 1}`).slice(0, 80),
    smiles: (String(c.smiles ?? '').trim() || 'C').slice(0, 500),
  }));

  const safeSummaries = record.evaluationSummaries.slice(0, safeCandidates.length).map((s, idx) => ({
    moleculeId: sanitizeId(s.moleculeId, safeCandidates[idx]?.id ?? `MOL-${idx + 1}`),
    name: (String(s.name ?? '').trim() || `Candidate ${idx + 1}`).slice(0, 80),
    smiles: (String(s.smiles ?? '').trim() || 'C').slice(0, 500),
    rank: Math.max(1, Math.min(500, Math.round(Number(s.rank) || idx + 1))),
    formula: (String(s.formula ?? '').trim() || 'C').slice(0, 40),
    mw: Math.max(1, Math.min(5000, Number(s.mw) || 100)),
    logP: Math.max(-20, Math.min(20, Number(s.logP) || 0)),
    tpsa: Math.max(0, Math.min(2000, Number(s.tpsa) || 0)),
    qed: Math.max(0, Math.min(1, Number(s.qed) || 0.5)),
    lipinskiViolations: Math.max(0, Math.min(4, Math.round(Number(s.lipinskiViolations) || 0))),
    esolLogS: Math.max(-20, Math.min(10, Number(s.esolLogS) || -3)),
    esolUncertainty: Math.max(0, Math.min(10, Number(s.esolUncertainty) || 0.5)),
    applicabilityDomain: (String(s.applicabilityDomain ?? '').trim() || 'In-Domain').slice(0, 64),
    tox21Risk: Math.max(0, Math.min(1, Number(s.tox21Risk) || 0)),
    tox21Level: (String(s.tox21Level ?? '').trim() || 'Low').slice(0, 64),
    compositeScore: Math.max(0, Math.min(100, Number(s.compositeScore) || 0)),
    priorityTier: (String(s.priorityTier ?? '').trim() || 'Optimize').slice(0, 64),
    dockingAffinityKcal: Math.max(-25, Math.min(10, Number(s.dockingAffinityKcal) || -6)),
  }));

  const count = Math.min(safeCandidates.length, safeSummaries.length);
  if (count === 0) {
    throw new Error('Cannot save a research run without evaluated candidates.');
  }

  const ownerEmail = auth.currentUser?.email?.trim().slice(0, 160) ?? '';
  const ownerDisplayName = (
    record.ownerDisplayName?.trim() ||
    auth.currentUser?.displayName?.trim() ||
    (ownerEmail ? ownerEmail.split('@')[0] : '')
  ).slice(0, 120);

  const payload: Record<string, unknown> = {
    researchId: sanitizeId(record.researchId, 'RES-2026-0001'),
    ownerId: uid,
    targetId: sanitizeId(record.targetId, 'TARGET-EGFR'),
    targetSymbol: (record.targetSymbol.trim() || 'TARGET').slice(0, 40),
    targetName: (record.targetName.trim() || 'Protein Target').slice(0, 160),
    researchGoal: (record.researchGoal.trim() || 'Computational research run').slice(0, 600),
    locale: record.locale,
    candidateCount: count,
    topCandidateName: (record.topCandidateName.trim() || safeCandidates[0].name).slice(0, 120),
    topCandidateScore: Math.max(0, Math.min(100, record.topCandidateScore)),
    meanLogS: Math.max(-20, Math.min(10, record.meanLogS)),
    meanToxRisk: Math.max(0, Math.min(1, record.meanToxRisk)),
    bestDockingKcal: Math.max(-25, Math.min(10, record.bestDockingKcal)),
    candidates: safeCandidates.slice(0, count),
    evaluationSummaries: safeSummaries.slice(0, count),
    retrievedDocIds: record.retrievedDocIds
      .map((s) => String(s ?? '').trim().slice(0, 64))
      .filter((s) => s.length > 0)
      .slice(0, 12),
    hasAiReport: Boolean(record.aiReport),
    status: 'active',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (ownerEmail && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(ownerEmail)) {
    payload.ownerEmail = ownerEmail;
  }
  if (ownerDisplayName) {
    payload.ownerDisplayName = ownerDisplayName;
  }

  if (record.aiReport) {
    payload.aiReport = sanitizeAiReportForFirestore(record.aiReport);
  }
  const cleanMeta = sanitizeRunMetadataPatch(record);
  if (cleanMeta.projectFolder !== undefined) payload.projectFolder = cleanMeta.projectFolder;
  if (cleanMeta.tags !== undefined) payload.tags = cleanMeta.tags;
  if (cleanMeta.reviewNote !== undefined) payload.reviewNote = cleanMeta.reviewNote;
  if (cleanMeta.isStarred !== undefined) payload.isStarred = cleanMeta.isStarred;
  if (cleanMeta.governanceDecision !== undefined) {
    payload.governanceDecision = cleanMeta.governanceDecision;
  }
  if (cleanMeta.decisionRationale !== undefined) {
    payload.decisionRationale = cleanMeta.decisionRationale;
  }
  if (cleanMeta.decisionBy !== undefined) payload.decisionBy = cleanMeta.decisionBy;
  if (cleanMeta.decisionUpdatedAtIso !== undefined) {
    payload.decisionUpdatedAtIso = cleanMeta.decisionUpdatedAtIso;
  }

  try {
    await setDoc(doc(db, 'researchRuns', runId), payload);
    return {
      ...record,
      id: runId,
      ownerId: uid,
      ownerEmail: ownerEmail || null,
      ownerDisplayName: ownerDisplayName || null,
      source: 'cloud',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

async function buildOptionalAuthHeaders(user: User | null): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  if (user) {
    try {
      const token = await user.getIdToken();
      if (token) headers.Authorization = `Bearer ${token}`;
    } catch {
      // fallback without bearer header
    }
  }
  return headers;
}

export async function saveServerWorkspaceRun(
  record: SavedResearchRun,
  user: User | null,
  guestUsername: string,
  persistenceSignature?: string
): Promise<SavedResearchRun | null> {
  const normalizedGuest = normalizeUsernameKey(guestUsername);
  if (!user && !normalizedGuest) {
    return null;
  }
  try {
    const headers = await buildOptionalAuthHeaders(user);
    const resp = await fetch('/api/workspace/runs', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        username: user ? undefined : guestUsername,
        run: {
          ...record,
          persistenceSignature,
        },
      }),
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as { run?: ServerWorkspaceRunRecord };
    return data.run ?? null;
  } catch {
    return null;
  }
}

export async function listServerWorkspaceRuns(
  user: User | null,
  guestUsername: string
): Promise<SavedResearchRun[]> {
  const normalizedGuest = normalizeUsernameKey(guestUsername);
  if (!user && !normalizedGuest) {
    return [];
  }
  try {
    const headers = await buildOptionalAuthHeaders(user);
    const url = user
      ? '/api/workspace/runs?limit=50'
      : `/api/workspace/runs?username=${encodeURIComponent(guestUsername)}&limit=50`;
    const resp = await fetch(url, {
      method: 'GET',
      headers,
    });
    if (!resp.ok) return [];
    const data = (await resp.json()) as { runs?: ServerWorkspaceRunRecord[] };
    return Array.isArray(data.runs) ? data.runs : [];
  } catch {
    return [];
  }
}

export async function deleteServerWorkspaceRun(
  runId: string,
  user: User | null,
  guestUsername: string
): Promise<boolean> {
  const safeRunId = sanitizeId(runId, 'RUN');
  try {
    const headers = await buildOptionalAuthHeaders(user);
    const qs =
      !user && normalizeUsernameKey(guestUsername)
        ? `?username=${encodeURIComponent(guestUsername)}`
        : '';
    const resp = await fetch(`/api/workspace/runs/${encodeURIComponent(safeRunId)}${qs}`, {
      method: 'DELETE',
      headers,
    });
    return resp.ok;
  } catch {
    return false;
  }
}

export async function updateServerWorkspaceRunMetadata(
  runId: string,
  patch: RunMetadataPatch,
  user: User | null,
  guestUsername: string
): Promise<SavedResearchRun | null> {
  const safeRunId = sanitizeId(runId, 'RUN');
  try {
    const headers = await buildOptionalAuthHeaders(user);
    const resp = await fetch(`/api/workspace/runs/${encodeURIComponent(safeRunId)}/metadata`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({
        username: user ? undefined : guestUsername,
        ...sanitizeRunMetadataPatch(patch),
      }),
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as { run?: ServerWorkspaceRunRecord };
    return data.run ?? null;
  } catch {
    return null;
  }
}

export interface AdminServerDatabaseSnapshot {
  accessLogs: import('./accessLogUtils').AccessLogEntry[];
  workspaceRuns: ServerWorkspaceRunRecord[];
  perUserStats?: PerUserDatabaseStats[];
  stats: {
    totalAccessLogs: number;
    totalWorkspaceRuns: number;
    uniqueUsernames: number;
    authenticatedRuns: number;
    guestRuns: number;
    totalMolecules?: number;
  };
  serverTimeIso: string;
}

export async function fetchAdminServerDatabase(
  user: User | null
): Promise<AdminServerDatabaseSnapshot | null> {
  if (!user?.emailVerified) return null;
  try {
    const headers = await buildOptionalAuthHeaders(user);
    const resp = await fetch('/api/admin/database', {
      method: 'GET',
      headers,
    });
    if (!resp.ok) return null;
    return (await resp.json()) as AdminServerDatabaseSnapshot;
  } catch {
    return null;
  }
}

export async function bulkDeleteAdminServerRuns(
  runIds: string[],
  user: User | null
): Promise<{ deletedCount: number; deletedIds: string[] } | null> {
  if (!user?.emailVerified || runIds.length === 0) return null;
  try {
    const headers = await buildOptionalAuthHeaders(user);
    const resp = await fetch('/api/admin/runs/bulk-delete', {
      method: 'POST',
      headers,
      body: JSON.stringify({ runIds: runIds.slice(0, 100) }),
    });
    if (!resp.ok) return null;
    return (await resp.json()) as { deletedCount: number; deletedIds: string[] };
  } catch {
    return null;
  }
}

export async function updateCloudRunMetadata(
  runId: string,
  patch: RunMetadataPatch
): Promise<void> {
  const safeRunId = sanitizeId(runId, 'RUN');
  const path = `researchRuns/${safeRunId}`;
  const clean = sanitizeRunMetadataPatch(patch);
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (clean.projectFolder !== undefined) payload.projectFolder = clean.projectFolder;
  if (clean.tags !== undefined) payload.tags = clean.tags;
  if (clean.reviewNote !== undefined) payload.reviewNote = clean.reviewNote;
  if (clean.isStarred !== undefined) payload.isStarred = clean.isStarred;
  if (clean.governanceDecision !== undefined) payload.governanceDecision = clean.governanceDecision;
  if (clean.decisionRationale !== undefined) payload.decisionRationale = clean.decisionRationale;
  if (clean.decisionBy !== undefined) payload.decisionBy = clean.decisionBy;
  if (clean.decisionUpdatedAtIso !== undefined) {
    payload.decisionUpdatedAtIso = clean.decisionUpdatedAtIso;
  }
  try {
    await updateDoc(doc(db, 'researchRuns', safeRunId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function attachAiReportToCloudRun(
  runId: string,
  report: GeminiResearchReport
): Promise<void> {
  const safeRunId = sanitizeId(runId, 'RUN');
  const path = `researchRuns/${safeRunId}`;
  try {
    await updateDoc(doc(db, 'researchRuns', safeRunId), {
      aiReport: sanitizeAiReportForFirestore(report),
      hasAiReport: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudResearchRun(runId: string): Promise<void> {
  const safeRunId = sanitizeId(runId, 'RUN');
  const path = `researchRuns/${safeRunId}`;
  try {
    await deleteDoc(doc(db, 'researchRuns', safeRunId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function loadLocalChatTurns(runId: string): ChatTurn[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_CHAT_STORAGE_KEY);
    if (!raw) return [];
    const map = JSON.parse(raw) as Record<string, ChatTurn[]>;
    return Array.isArray(map[runId]) ? map[runId] : [];
  } catch {
    return [];
  }
}

export function saveLocalChatTurns(runId: string, turns: ChatTurn[]): void {
  try {
    const raw = window.localStorage.getItem(LOCAL_CHAT_STORAGE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, ChatTurn[]>) : {};
    map[runId] = turns.slice(-40);
    window.localStorage.setItem(LOCAL_CHAT_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export async function saveCloudChatTurn(turn: ChatTurn): Promise<void> {
  const uid = auth.currentUser?.uid;
  const trimmedContent = turn.content.trim().slice(0, 6000);
  if (!uid || !trimmedContent) return;
  const runId = sanitizeId(turn.runId, 'RUN');
  const msgId = sanitizeId(turn.id, `MSG-${Date.now().toString(36)}`);
  const path = `researchRuns/${runId}/chatMessages/${msgId}`;
  try {
    await setDoc(doc(db, 'researchRuns', runId, 'chatMessages', msgId), {
      runId,
      ownerId: uid,
      role: turn.role,
      content: trimmedContent,
      citedDocIds: turn.citedDocIds
        .map((s) => String(s ?? '').trim().slice(0, 64))
        .filter((s) => s.length > 0)
        .slice(0, 12),
      modelName: (turn.modelName.trim() || 'gemini-2.5-flash').slice(0, 80),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function loadLocalAssayFeedback(runId: string): WetLabMeasurement[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_ASSAY_STORAGE_KEY);
    if (!raw) return [];
    const map = JSON.parse(raw) as Record<string, WetLabMeasurement[]>;
    return Array.isArray(map[runId]) ? map[runId] : [];
  } catch {
    return [];
  }
}

export function saveLocalAssayFeedback(runId: string, entries: WetLabMeasurement[]): void {
  try {
    const raw = window.localStorage.getItem(LOCAL_ASSAY_STORAGE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, WetLabMeasurement[]>) : {};
    map[runId] = entries.slice(0, 20);
    window.localStorage.setItem(LOCAL_ASSAY_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota error
  }
}

export async function saveCloudAssayFeedback(
  cloudRunId: string,
  entry: WetLabMeasurement
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const runId = sanitizeId(cloudRunId, 'RUN');
  const entryId = sanitizeId(
    `${entry.moleculeId}-${Date.now().toString(36)}`,
    `ASSAY-${Date.now().toString(36)}`
  );
  const path = `researchRuns/${runId}/assayFeedback/${entryId}`;

  const payload: Record<string, unknown> = {
    runId,
    ownerId: uid,
    moleculeId: sanitizeId(entry.moleculeId, 'MOL'),
    createdAt: serverTimestamp(),
  };
  let hasAnyMeasurement = false;
  if (typeof entry.measuredKiNm === 'number' && Number.isFinite(entry.measuredKiNm) && entry.measuredKiNm > 0) {
    payload.measuredKiNm = Math.max(0.01, Math.min(1_000_000, entry.measuredKiNm));
    hasAnyMeasurement = true;
  }
  if (typeof entry.measuredLogS === 'number' && Number.isFinite(entry.measuredLogS)) {
    payload.measuredLogS = Math.max(-15, Math.min(5, entry.measuredLogS));
    hasAnyMeasurement = true;
  }
  if (typeof entry.measuredToxPct === 'number' && Number.isFinite(entry.measuredToxPct)) {
    payload.measuredToxPct = Math.max(0, Math.min(100, entry.measuredToxPct));
    hasAnyMeasurement = true;
  }
  if (!hasAnyMeasurement) return;

  try {
    await setDoc(doc(db, 'researchRuns', runId, 'assayFeedback', entryId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listCloudAssayFeedback(
  cloudRunId: string,
  uid: string
): Promise<WetLabMeasurement[]> {
  const runId = sanitizeId(cloudRunId, 'RUN');
  const path = `researchRuns/${runId}/assayFeedback`;
  try {
    const q = query(
      collection(db, 'researchRuns', runId, 'assayFeedback'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    const seen = new Set<string>();
    const results: WetLabMeasurement[] = [];
    for (const d of snap.docs) {
      const data = d.data() as Record<string, unknown>;
      const moleculeId = String(data.moleculeId ?? d.id);
      if (seen.has(moleculeId)) continue;
      seen.add(moleculeId);
      results.push({
        moleculeId,
        measuredKiNm:
          typeof data.measuredKiNm === 'number' && Number.isFinite(data.measuredKiNm)
            ? data.measuredKiNm
            : null,
        measuredLogS:
          typeof data.measuredLogS === 'number' && Number.isFinite(data.measuredLogS)
            ? data.measuredLogS
            : null,
        measuredToxPct:
          typeof data.measuredToxPct === 'number' && Number.isFinite(data.measuredToxPct)
            ? data.measuredToxPct
            : null,
      });
    }
    return results;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function compareResearchRuns(
  runA: SavedResearchRun,
  runB: SavedResearchRun
): RunComparisonDiff {
  const setA = new Set(runA.candidates.map((c) => c.smiles));
  const setB = new Set(runB.candidates.map((c) => c.smiles));

  const sharedSmiles = [...setA].filter((s) => setB.has(s));
  const onlyInASmiles = [...setA].filter((s) => !setB.has(s));
  const onlyInBSmiles = [...setB].filter((s) => !setA.has(s));

  const mapA = new Map(runA.evaluationSummaries.map((e) => [e.smiles, e]));
  const mapB = new Map(runB.evaluationSummaries.map((e) => [e.smiles, e]));

  const candidateRankDiffs: CandidateRankDiff[] = sharedSmiles
    .map((smi) => {
      const a = mapA.get(smi);
      const b = mapB.get(smi);
      if (!a || !b) return null;
      return {
        smiles: smi,
        name: b.name || a.name,
        rankA: a.rank,
        rankB: b.rank,
        rankShift: a.rank - b.rank,
        scoreA: a.compositeScore,
        scoreB: b.compositeScore,
        deltaScore: round(b.compositeScore - a.compositeScore, 1),
        logSA: a.esolLogS,
        logSB: b.esolLogS,
        deltaLogS: round(b.esolLogS - a.esolLogS, 2),
        dockingA: a.dockingAffinityKcal,
        dockingB: b.dockingAffinityKcal,
        deltaDocking: round(b.dockingAffinityKcal - a.dockingAffinityKcal, 2),
      };
    })
    .filter((item): item is CandidateRankDiff => item !== null)
    .sort((x, y) => x.rankB - y.rankB);

  const docSetA = new Set(runA.retrievedDocIds ?? []);
  const docSetB = new Set(runB.retrievedDocIds ?? []);
  const sharedDocIds = [...docSetA].filter((id) => docSetB.has(id));
  const onlyInADocIds = [...docSetA].filter((id) => !docSetB.has(id));
  const onlyInBDocIds = [...docSetB].filter((id) => !docSetA.has(id));

  return {
    runA,
    runB,
    isCrossTarget: runA.targetId !== runB.targetId,
    deltaTopScore: round(runB.topCandidateScore - runA.topCandidateScore, 1),
    deltaMeanLogS: round(runB.meanLogS - runA.meanLogS, 2),
    deltaMeanToxRisk: round(runB.meanToxRisk - runA.meanToxRisk, 3),
    deltaBestDockingKcal: round(runB.bestDockingKcal - runA.bestDockingKcal, 2),
    sharedSmiles,
    onlyInASmiles,
    onlyInBSmiles,
    candidateRankDiffs,
    sharedDocIds,
    onlyInADocIds,
    onlyInBDocIds,
  };
}

export function buildComparisonMarkdown(diff: RunComparisonDiff): string {
  const lines: string[] = [
    `# Research Snapshot Comparison: ${diff.runA.researchId} (${diff.runA.targetSymbol}) vs ${diff.runB.researchId} (${diff.runB.targetSymbol})`,
    '',
    `| Metric | Run A (${diff.runA.targetSymbol}) | Run B (${diff.runB.targetSymbol}) | Delta (B - A) |`,
    '| --- | --- | --- | --- |',
    `| Top Candidate | ${diff.runA.topCandidateName} | ${diff.runB.topCandidateName} | — |`,
    `| Top Composite Score | ${diff.runA.topCandidateScore.toFixed(1)} | ${diff.runB.topCandidateScore.toFixed(1)} | ${diff.deltaTopScore >= 0 ? '+' : ''}${diff.deltaTopScore} |`,
    `| Mean ESOL LogS | ${diff.runA.meanLogS.toFixed(2)} | ${diff.runB.meanLogS.toFixed(2)} | ${diff.deltaMeanLogS >= 0 ? '+' : ''}${diff.deltaMeanLogS} |`,
    `| Mean Tox21 Risk | ${(diff.runA.meanToxRisk * 100).toFixed(1)}% | ${(diff.runB.meanToxRisk * 100).toFixed(1)}% | ${diff.deltaMeanToxRisk >= 0 ? '+' : ''}${(diff.deltaMeanToxRisk * 100).toFixed(1)}% |`,
    `| Best Docking ΔG (kcal/mol) | ${diff.runA.bestDockingKcal.toFixed(2)} | ${diff.runB.bestDockingKcal.toFixed(2)} | ${diff.deltaBestDockingKcal >= 0 ? '+' : ''}${diff.deltaBestDockingKcal} |`,
    '',
  ];

  if (diff.candidateRankDiffs.length > 0) {
    lines.push('## Shared Candidate Rank & Metric Shifts', '');
    lines.push('| Candidate | Rank A | Rank B | Rank Shift | ΔScore | ΔLogS | ΔDocking ΔG |');
    lines.push('| --- | --- | --- | --- | --- | --- | --- |');
    for (const c of diff.candidateRankDiffs) {
      lines.push(
        `| ${c.name} | #${c.rankA} | #${c.rankB} | ${c.rankShift >= 0 ? '+' : ''}${c.rankShift} | ${c.deltaScore >= 0 ? '+' : ''}${c.deltaScore} | ${c.deltaLogS >= 0 ? '+' : ''}${c.deltaLogS} | ${c.deltaDocking >= 0 ? '+' : ''}${c.deltaDocking} |`
      );
    }
    lines.push('');
  }

  lines.push(
    '## RAG Evidence Coverage',
    `- Shared Documents (${diff.sharedDocIds.length}): ${diff.sharedDocIds.join(', ') || 'None'}`,
    `- Only in Run A (${diff.onlyInADocIds.length}): ${diff.onlyInADocIds.join(', ') || 'None'}`,
    `- Only in Run B (${diff.onlyInBDocIds.length}): ${diff.onlyInBDocIds.join(', ') || 'None'}`,
    ''
  );

  return lines.join('\n');
}
