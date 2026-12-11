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
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { runMolecularDocking } from './docking';
import type { Locale } from '../i18n/types';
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
  source: 'cloud' | 'local';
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

export interface RunComparisonDiff {
  runA: SavedResearchRun;
  runB: SavedResearchRun;
  deltaTopScore: number;
  deltaMeanLogS: number;
  deltaMeanToxRisk: number;
  deltaBestDockingKcal: number;
  sharedSmiles: string[];
  onlyInASmiles: string[];
  onlyInBSmiles: string[];
}

const LOCAL_RUNS_STORAGE_KEY = 'drugdiscovery_saved_runs_v1';
const LOCAL_CHAT_STORAGE_KEY = 'drugdiscovery_chat_turns_v1';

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
  source: 'cloud' | 'local',
  docId?: string
): SavedResearchRun {
  const trimmedCandidates = run.evaluations.slice(0, 20).map((e) => ({
    id: sanitizeId(e.moleculeId, 'MOL'),
    name: e.name.slice(0, 80),
    smiles: e.smiles.slice(0, 500),
  }));

  const summaries: SavedEvaluationSummary[] = run.evaluations.slice(0, 20).map((e) => {
    const dock = runMolecularDocking(e, run.target);
    return {
      moleculeId: e.moleculeId.slice(0, 40),
      name: e.name.slice(0, 80),
      smiles: e.smiles.slice(0, 500),
      rank: e.rank,
      formula: e.descriptors.formula.slice(0, 40),
      mw: e.descriptors.molecularWeight,
      logP: e.descriptors.logP,
      tpsa: e.descriptors.tpsa,
      qed: e.descriptors.qedEstimate,
      lipinskiViolations: e.descriptors.lipinski.violations,
      esolLogS: e.esol.logS,
      esolUncertainty: e.esol.uncertainty,
      applicabilityDomain: e.esol.applicabilityDomain,
      tox21Risk: e.tox21.overallRiskScore,
      tox21Level: e.tox21.overallRiskLevel,
      compositeScore: e.compositeScore,
      priorityTier: e.priorityTier,
      dockingAffinityKcal: dock.bestAffinityKcalMol,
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
  return {
    executiveSummary: report.executiveSummary.slice(0, 4000),
    keyFindings: report.keyFindings.slice(0, 15).map((s) => String(s).slice(0, 400)),
    candidateRationales: (report.candidateRationales ?? []).slice(0, 20).map((c) => ({
      moleculeName: String(c.moleculeName).slice(0, 120),
      assessment: String(c.assessment).slice(0, 800),
      caution: String(c.caution).slice(0, 500),
    })),
    uncertaintyAndDomainNote: report.uncertaintyAndDomainNote.slice(0, 2500),
    recommendedExperiments: report.recommendedExperiments
      .slice(0, 15)
      .map((s) => String(s).slice(0, 400)),
    citedDocumentIds: report.citedDocumentIds.slice(0, 15).map((s) => String(s).slice(0, 64)),
    scientificDisclaimer: report.scientificDisclaimer.slice(0, 1500),
    generatedByModel: report.generatedByModel.slice(0, 80),
    generatedAt: report.generatedAt.slice(0, 64),
  };
}

export function loadLocalSavedRuns(): SavedResearchRun[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_RUNS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedResearchRun[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalRun(record: SavedResearchRun): SavedResearchRun[] {
  const existing = loadLocalSavedRuns().filter((r) => r.id !== record.id);
  const next = [record, ...existing].slice(0, 30);
  try {
    window.localStorage.setItem(LOCAL_RUNS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore quota error
  }
  return next;
}

export function deleteLocalRun(id: string): SavedResearchRun[] {
  const next = loadLocalSavedRuns().filter((r) => r.id !== id);
  try {
    window.localStorage.setItem(LOCAL_RUNS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export async function listCloudResearchRuns(uid: string): Promise<SavedResearchRun[]> {
  const path = 'researchRuns';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      const createdTs = data.createdAt as Timestamp | undefined;
      const updatedTs = data.updatedAt as Timestamp | undefined;
      return {
        id: d.id,
        researchId: String(data.researchId ?? d.id),
        ownerId: String(data.ownerId ?? uid),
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
        createdAtIso: createdTs?.toDate ? createdTs.toDate().toISOString() : new Date().toISOString(),
        updatedAtIso: updatedTs?.toDate ? updatedTs.toDate().toISOString() : new Date().toISOString(),
      };
    });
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

  const payload: Record<string, unknown> = {
    researchId: sanitizeId(record.researchId, 'RES-2026-0001'),
    ownerId: uid,
    targetId: sanitizeId(record.targetId, 'TARGET-EGFR'),
    targetSymbol: record.targetSymbol.slice(0, 40),
    targetName: record.targetName.slice(0, 160),
    researchGoal: record.researchGoal.slice(0, 600),
    locale: record.locale,
    candidateCount: Math.max(1, Math.min(20, Math.round(record.candidateCount))),
    topCandidateName: record.topCandidateName.slice(0, 120),
    topCandidateScore: Math.max(0, Math.min(100, record.topCandidateScore)),
    meanLogS: Math.max(-20, Math.min(10, record.meanLogS)),
    meanToxRisk: Math.max(0, Math.min(1, record.meanToxRisk)),
    bestDockingKcal: Math.max(-20, Math.min(5, record.bestDockingKcal)),
    candidates: record.candidates.slice(0, 20),
    evaluationSummaries: record.evaluationSummaries.slice(0, 20),
    retrievedDocIds: record.retrievedDocIds.slice(0, 12),
    hasAiReport: Boolean(record.aiReport),
    status: 'active',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (record.aiReport) {
    payload.aiReport = sanitizeAiReportForFirestore(record.aiReport);
  }

  try {
    await setDoc(doc(db, 'researchRuns', runId), payload);
    return {
      ...record,
      id: runId,
      ownerId: uid,
      source: 'cloud',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function attachAiReportToCloudRun(
  runId: string,
  report: GeminiResearchReport
): Promise<void> {
  const path = `researchRuns/${runId}`;
  try {
    await updateDoc(doc(db, 'researchRuns', runId), {
      aiReport: sanitizeAiReportForFirestore(report),
      hasAiReport: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudResearchRun(runId: string): Promise<void> {
  const path = `researchRuns/${runId}`;
  try {
    await deleteDoc(doc(db, 'researchRuns', runId));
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
  if (!uid) return;
  const runId = sanitizeId(turn.runId, 'RUN');
  const msgId = sanitizeId(turn.id, `MSG-${Date.now().toString(36)}`);
  const path = `researchRuns/${runId}/chatMessages/${msgId}`;
  try {
    await setDoc(doc(db, 'researchRuns', runId, 'chatMessages', msgId), {
      runId,
      ownerId: uid,
      role: turn.role,
      content: turn.content.slice(0, 6000),
      citedDocIds: turn.citedDocIds.slice(0, 12),
      modelName: turn.modelName.slice(0, 80),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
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

  return {
    runA,
    runB,
    deltaTopScore: round(runB.topCandidateScore - runA.topCandidateScore, 1),
    deltaMeanLogS: round(runB.meanLogS - runA.meanLogS, 2),
    deltaMeanToxRisk: round(runB.meanToxRisk - runA.meanToxRisk, 3),
    deltaBestDockingKcal: round(runB.bestDockingKcal - runA.bestDockingKcal, 2),
    sharedSmiles,
    onlyInASmiles,
    onlyInBSmiles,
  };
}
