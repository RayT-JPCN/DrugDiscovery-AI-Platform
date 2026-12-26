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
  buildSeedAnnotations,
  buildSeedComments,
  sanitizeAnnotationPayload,
  sanitizeCommentPayload,
  type DmtaStage,
  type MoleculeAnnotationItem,
  type MoleculeCommentItem,
  type MoleculeTag,
  type ReviewerRoleTag,
} from './collaborationEngine';

const LOCAL_ANNOTATIONS_KEY = 'wangcai_dmta_annotations_v127';
const LOCAL_COMMENTS_KEY = 'wangcai_dmta_comments_v127';

function toIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string' && val.length > 0) return val;
  return new Date().toISOString();
}

export function loadLocalAnnotations(): MoleculeAnnotationItem[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_ANNOTATIONS_KEY);
    if (!raw) {
      const seeds = buildSeedAnnotations();
      window.localStorage.setItem(LOCAL_ANNOTATIONS_KEY, JSON.stringify(seeds));
      return seeds;
    }
    const parsed = JSON.parse(raw) as MoleculeAnnotationItem[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : buildSeedAnnotations();
  } catch {
    return buildSeedAnnotations();
  }
}

export function saveLocalAnnotations(items: MoleculeAnnotationItem[]): void {
  try {
    window.localStorage.setItem(LOCAL_ANNOTATIONS_KEY, JSON.stringify(items.slice(0, 60)));
  } catch {
    // Ignore storage quota errors in sandboxed iframes
  }
}

export function loadLocalComments(): Record<string, MoleculeCommentItem[]> {
  try {
    const raw = window.localStorage.getItem(LOCAL_COMMENTS_KEY);
    if (!raw) {
      const seeds = buildSeedComments();
      window.localStorage.setItem(LOCAL_COMMENTS_KEY, JSON.stringify(seeds));
      return seeds;
    }
    const parsed = JSON.parse(raw) as Record<string, MoleculeCommentItem[]>;
    return parsed && typeof parsed === 'object' ? parsed : buildSeedComments();
  } catch {
    return buildSeedComments();
  }
}

export function saveLocalComments(map: Record<string, MoleculeCommentItem[]>): void {
  try {
    window.localStorage.setItem(LOCAL_COMMENTS_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

function mapDocToAnnotation(
  id: string,
  data: Record<string, unknown>,
  fallbackOwnerId: string
): MoleculeAnnotationItem {
  return {
    id,
    ownerId: String(data.ownerId ?? fallbackOwnerId),
    ownerEmail: String(data.ownerEmail ?? ''),
    targetSymbol: String(data.targetSymbol ?? 'GCK'),
    moleculeName: String(data.moleculeName ?? 'Candidate'),
    smiles: String(data.smiles ?? ''),
    tag: (data.tag as MoleculeTag) ?? 'REVIEWING',
    dmtaStage: (data.dmtaStage as DmtaStage) ?? 'DESIGN',
    mpoScore: Number(data.mpoScore ?? 0),
    note: String(data.note ?? ''),
    status: data.status === 'archived' ? 'archived' : 'active',
    storageMode: 'cloud',
    createdAtIso: toIso(data.createdAt),
    updatedAtIso: toIso(data.updatedAt),
  };
}

export async function listCloudAnnotations(user: User): Promise<MoleculeAnnotationItem[]> {
  const colPath = 'moleculeAnnotations';
  try {
    const q = query(
      collection(db, colPath),
      where('ownerId', '==', user.uid),
      orderBy('updatedAt', 'desc'),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapDocToAnnotation(d.id, d.data(), user.uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export async function listAllCloudAnnotationsForAdmin(
  user: User
): Promise<MoleculeAnnotationItem[]> {
  if (!user.emailVerified) return [];
  const colPath = 'moleculeAnnotations';
  try {
    const q = query(
      collection(db, colPath),
      orderBy('updatedAt', 'desc'),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapDocToAnnotation(d.id, d.data(), ''));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export async function createCloudAnnotation(
  user: User,
  payload: {
    targetSymbol: string;
    moleculeName: string;
    smiles: string;
    tag: MoleculeTag;
    dmtaStage: DmtaStage;
    mpoScore: number;
    note: string;
  }
): Promise<MoleculeAnnotationItem> {
  const clean = sanitizeAnnotationPayload(payload);
  const annotationId = `ANNO_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const docPath = `moleculeAnnotations/${annotationId}`;
  const ownerEmail = (user.email ?? 'researcher@wangcai-studio.ai').slice(0, 160);

  try {
    await setDoc(doc(db, 'moleculeAnnotations', annotationId), {
      ownerId: user.uid,
      ownerEmail,
      ...clean,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = new Date().toISOString();
    return {
      id: annotationId,
      ownerId: user.uid,
      ownerEmail,
      ...clean,
      status: 'active',
      storageMode: 'cloud',
      createdAtIso: now,
      updatedAtIso: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function updateCloudAnnotation(
  annotationId: string,
  patch: {
    tag: MoleculeTag;
    dmtaStage: DmtaStage;
    note: string;
  }
): Promise<void> {
  const docPath = `moleculeAnnotations/${annotationId}`;
  try {
    await updateDoc(doc(db, 'moleculeAnnotations', annotationId), {
      tag: patch.tag,
      dmtaStage: patch.dmtaStage,
      note: patch.note.trim().slice(0, 600),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteCloudAnnotation(annotationId: string): Promise<void> {
  const docPath = `moleculeAnnotations/${annotationId}`;
  try {
    await deleteDoc(doc(db, 'moleculeAnnotations', annotationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export async function listCloudAnnotationComments(
  annotationId: string
): Promise<MoleculeCommentItem[]> {
  const colPath = `moleculeAnnotations/${annotationId}/comments`;
  try {
    const q = query(
      collection(db, 'moleculeAnnotations', annotationId, 'comments'),
      orderBy('createdAt', 'asc'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        annotationId,
        ownerId: String(data.ownerId ?? ''),
        authorEmail: String(data.authorEmail ?? ''),
        roleTag: (data.roleTag as ReviewerRoleTag) ?? 'MedChem',
        body: String(data.body ?? ''),
        createdAtIso: toIso(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export async function createCloudAnnotationComment(
  user: User,
  annotationId: string,
  payload: { roleTag: ReviewerRoleTag; body: string }
): Promise<MoleculeCommentItem> {
  const clean = sanitizeCommentPayload(payload);
  if (!clean.body) {
    throw new Error('Comment body cannot be empty');
  }
  const commentId = `CMT_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const docPath = `moleculeAnnotations/${annotationId}/comments/${commentId}`;
  const authorEmail = (user.email ?? 'researcher@wangcai-studio.ai').slice(0, 160);

  try {
    await setDoc(doc(db, 'moleculeAnnotations', annotationId, 'comments', commentId), {
      ownerId: user.uid,
      authorEmail,
      roleTag: clean.roleTag,
      body: clean.body,
      createdAt: serverTimestamp(),
    });
    return {
      id: commentId,
      annotationId,
      ownerId: user.uid,
      authorEmail,
      roleTag: clean.roleTag,
      body: clean.body,
      createdAtIso: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}
