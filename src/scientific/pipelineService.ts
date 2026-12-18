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
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, type User } from '../firebase';
import {
  buildSeedPipelineCandidates,
  sanitizePipelinePayload,
  type BcsClass,
  type PipelineDecision,
  type PipelineStage,
  type ProgramPipelineCandidate,
} from './v115Engine';

const LOCAL_PIPELINE_KEY = 'wangcai_program_pipeline_v115';

function toIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string' && val.length > 0) return val;
  return new Date().toISOString();
}

export function loadLocalPipelineCandidates(): ProgramPipelineCandidate[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_PIPELINE_KEY);
    if (!raw) {
      const seeds = buildSeedPipelineCandidates();
      window.localStorage.setItem(LOCAL_PIPELINE_KEY, JSON.stringify(seeds));
      return seeds;
    }
    const parsed = JSON.parse(raw) as ProgramPipelineCandidate[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : buildSeedPipelineCandidates();
  } catch {
    return buildSeedPipelineCandidates();
  }
}

export function saveLocalPipelineCandidates(items: ProgramPipelineCandidate[]): void {
  try {
    window.localStorage.setItem(LOCAL_PIPELINE_KEY, JSON.stringify(items.slice(0, 50)));
  } catch {
    // Ignore storage quota errors in sandboxed iframes
  }
}

export async function listCloudPipelineCandidates(
  user: User
): Promise<ProgramPipelineCandidate[]> {
  const colPath = 'programCandidates';
  try {
    const q = query(
      collection(db, colPath),
      where('ownerId', '==', user.uid),
      orderBy('updatedAt', 'desc'),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId ?? user.uid),
        programName: String(data.programName ?? 'Drug Program'),
        targetSymbol: String(data.targetSymbol ?? 'TARGET'),
        moleculeName: String(data.moleculeName ?? 'Lead'),
        smiles: String(data.smiles ?? ''),
        stage: (data.stage as PipelineStage) ?? 'HIT',
        decision: (data.decision as PipelineDecision) ?? 'PENDING',
        mpoScore: Number(data.mpoScore ?? 0),
        fihDoseMg: Number(data.fihDoseMg ?? 100),
        logD74: Number(data.logD74 ?? 2),
        bcsClass: (data.bcsClass as BcsClass) ?? 'BCS IIa',
        reviewNote: String(data.reviewNote ?? ''),
        reviewerEmail: String(data.reviewerEmail ?? user.email ?? ''),
        status: data.status === 'archived' ? 'archived' : 'active',
        storageMode: 'cloud',
        createdAtIso: toIso(data.createdAt),
        updatedAtIso: toIso(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export async function listAllCloudPipelineCandidatesForAdmin(
  user: User
): Promise<ProgramPipelineCandidate[]> {
  if (!user.emailVerified) return [];
  const colPath = 'programCandidates';
  try {
    const q = query(
      collection(db, colPath),
      orderBy('updatedAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId ?? ''),
        programName: String(data.programName ?? 'Drug Program'),
        targetSymbol: String(data.targetSymbol ?? 'TARGET'),
        moleculeName: String(data.moleculeName ?? 'Lead'),
        smiles: String(data.smiles ?? ''),
        stage: (data.stage as PipelineStage) ?? 'HIT',
        decision: (data.decision as PipelineDecision) ?? 'PENDING',
        mpoScore: Number(data.mpoScore ?? 0),
        fihDoseMg: Number(data.fihDoseMg ?? 100),
        logD74: Number(data.logD74 ?? 2),
        bcsClass: (data.bcsClass as BcsClass) ?? 'BCS IIa',
        reviewNote: String(data.reviewNote ?? ''),
        reviewerEmail: String(data.reviewerEmail ?? ''),
        status: data.status === 'archived' ? 'archived' : 'active',
        storageMode: 'cloud',
        createdAtIso: toIso(data.createdAt),
        updatedAtIso: toIso(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export async function createCloudPipelineCandidate(
  user: User,
  payload: {
    programName: string;
    targetSymbol: string;
    moleculeName: string;
    smiles: string;
    stage: PipelineStage;
    decision: PipelineDecision;
    mpoScore: number;
    fihDoseMg: number;
    logD74: number;
    bcsClass: BcsClass;
    reviewNote: string;
  }
): Promise<ProgramPipelineCandidate> {
  const clean = sanitizePipelinePayload(payload);
  const itemId = `PIPE_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const docPath = `programCandidates/${itemId}`;
  const email = (user.email ?? 'researcher@wangcai-studio.ai').slice(0, 160);

  try {
    await setDoc(doc(db, 'programCandidates', itemId), {
      ownerId: user.uid,
      ...clean,
      reviewerEmail: email,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = new Date().toISOString();
    return {
      id: itemId,
      ownerId: user.uid,
      ...clean,
      reviewerEmail: email,
      status: 'active',
      storageMode: 'cloud',
      createdAtIso: now,
      updatedAtIso: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function updateCloudPipelineCandidate(
  itemId: string,
  patch: {
    stage: PipelineStage;
    decision: PipelineDecision;
    reviewNote: string;
    programName: string;
  }
): Promise<void> {
  const docPath = `programCandidates/${itemId}`;
  try {
    await updateDoc(doc(db, 'programCandidates', itemId), {
      stage: patch.stage,
      decision: patch.decision,
      reviewNote: patch.reviewNote.trim().slice(0, 600),
      programName: patch.programName.trim().slice(0, 100) || 'Untitled Program',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function archiveCloudPipelineCandidate(itemId: string): Promise<void> {
  const docPath = `programCandidates/${itemId}`;
  try {
    await updateDoc(doc(db, 'programCandidates', itemId), {
      status: 'archived',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteCloudPipelineCandidate(itemId: string): Promise<void> {
  const docPath = `programCandidates/${itemId}`;
  try {
    await deleteDoc(doc(db, 'programCandidates', itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}
