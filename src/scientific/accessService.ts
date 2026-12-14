import {
  collection,
  doc,
  getDoc,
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
import {
  db,
  handleFirestoreError,
  OperationType,
  type User,
} from '../firebase';
import {
  sanitizeGuestLabel,
  type AccessEventType,
  type AccessLocale,
  type AccessLogEntry,
  type AccessLogStats,
  type AccessPrivacyScope,
  type WhoAmIResponse,
} from './accessLogUtils';
import type { AccessAuditAnalytics } from './clinicalDoseAndSketcher';

const SESSION_STORAGE_KEY = 'drugdiscovery_visitor_session_id_v1';
const GUEST_LABEL_STORAGE_KEY = 'drugdiscovery_guest_label_v1';
const PLATFORM_ADMIN_EMAIL = 'kandodotang@gmail.com';

export interface CloudUserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: 'researcher' | 'admin';
  lastLoginIp: string;
  loginCount: number;
  createdAtIso: string;
  lastLoginAtIso: string;
}

export interface ServerAccessLogsResponse {
  scope: AccessPrivacyScope;
  isAdmin: boolean;
  logs: AccessLogEntry[];
  stats: AccessLogStats;
  analytics?: AccessAuditAnalytics;
  siteTotals: AccessLogStats;
  serverTimeIso: string;
}

export function isPlatformAdminEmail(email: string | null | undefined): boolean {
  return typeof email === 'string' && email.trim().toLowerCase() === PLATFORM_ADMIN_EMAIL;
}

export function getOrCreateVisitorSessionId(): string {
  try {
    const existing = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{6,64}$/.test(existing)) {
      return existing;
    }
    const rand = Math.random().toString(36).slice(2, 10);
    const created = `sess_${Date.now().toString(36)}_${rand}`;
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, created);
    return created;
  } catch {
    return `sess_${Date.now().toString(36)}_mem`;
  }
}

export function getStoredGuestLabel(): string {
  try {
    return sanitizeGuestLabel(window.localStorage.getItem(GUEST_LABEL_STORAGE_KEY) ?? '');
  } catch {
    return '';
  }
}

export function saveStoredGuestLabel(label: string): string {
  const sanitized = sanitizeGuestLabel(label);
  try {
    if (sanitized) {
      window.localStorage.setItem(GUEST_LABEL_STORAGE_KEY, sanitized);
    } else {
      window.localStorage.removeItem(GUEST_LABEL_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
  return sanitized;
}

async function getAuthHeaders(user: User | null): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (user) {
    try {
      const token = await user.getIdToken();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    } catch {
      // fallback without bearer header
    }
  }
  return headers;
}

export async function fetchWhoAmI(): Promise<WhoAmIResponse | null> {
  try {
    const resp = await fetch('/api/access/whoami', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!resp.ok) return null;
    return (await resp.json()) as WhoAmIResponse;
  } catch {
    return null;
  }
}

export async function recordServerAccessEvent(
  params: {
    eventType: AccessEventType;
    tabName: string;
    locale: AccessLocale;
    guestLabel?: string;
    sessionId?: string;
  },
  user: User | null
): Promise<AccessLogEntry | null> {
  const sessionId = params.sessionId ?? getOrCreateVisitorSessionId();
  let timezone = 'UTC';
  try {
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    timezone = 'UTC';
  }

  try {
    const headers = await getAuthHeaders(user);
    const resp = await fetch('/api/access/log', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        eventType: params.eventType,
        tabName: params.tabName,
        locale: params.locale,
        timezone,
        sessionId,
        guestLabel: params.guestLabel ?? getStoredGuestLabel(),
      }),
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as { entry?: AccessLogEntry };
    return data.entry ?? null;
  } catch {
    return null;
  }
}

export async function fetchServerAccessLogs(
  sessionId: string,
  user: User | null
): Promise<ServerAccessLogsResponse | null> {
  try {
    const headers = await getAuthHeaders(user);
    const url = `/api/access/logs?sessionId=${encodeURIComponent(sessionId)}&limit=100`;
    const resp = await fetch(url, {
      method: 'GET',
      headers,
    });
    if (!resp.ok) return null;
    return (await resp.json()) as ServerAccessLogsResponse;
  } catch {
    return null;
  }
}

function toSafeIp(ip: string | null | undefined): string {
  const cleaned = typeof ip === 'string' ? ip.trim().slice(0, 64) : '';
  if (cleaned.length >= 2 && /^[0-9a-fA-F:.,a-zA-Z_-]+$/.test(cleaned)) {
    return cleaned;
  }
  return 'unknown';
}

function timestampToIso(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string' && value) return value;
  return new Date().toISOString();
}

export async function upsertCloudUserProfile(
  user: User,
  detectedIp: string
): Promise<CloudUserProfile | null> {
  if (!user.emailVerified || !user.email) return null;

  const docPath = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const safeIp = toSafeIp(detectedIp);
  const safeDisplayName = (user.displayName?.trim() || user.email.split('@')[0] || 'Researcher').slice(0, 120);
  const safePhoto = typeof user.photoURL === 'string' ? user.photoURL.slice(0, 500) : '';

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const payload: Record<string, unknown> = {
        uid: user.uid,
        email: user.email.slice(0, 160),
        displayName: safeDisplayName,
        role: 'researcher',
        lastLoginIp: safeIp,
        loginCount: 1,
        createdAt: serverTimestamp(),
        lastLoginAt: serverTimestamp(),
      };
      if (safePhoto) {
        payload.photoURL = safePhoto;
      }
      await setDoc(ref, payload);
      const nowIso = new Date().toISOString();
      return {
        uid: user.uid,
        email: user.email,
        displayName: safeDisplayName,
        photoURL: safePhoto || undefined,
        role: isPlatformAdminEmail(user.email) ? 'admin' : 'researcher',
        lastLoginIp: safeIp,
        loginCount: 1,
        createdAtIso: nowIso,
        lastLoginAtIso: nowIso,
      };
    }

    const existing = snap.data() as Record<string, unknown>;
    const prevCount = typeof existing.loginCount === 'number' && Number.isInteger(existing.loginCount)
      ? existing.loginCount
      : 1;
    const nextCount = Math.min(1000000, prevCount + 1);
    const updatePayload: Record<string, unknown> = {
      displayName: safeDisplayName,
      lastLoginIp: safeIp,
      loginCount: nextCount,
      lastLoginAt: serverTimestamp(),
    };
    if (safePhoto) {
      updatePayload.photoURL = safePhoto;
    }
    await updateDoc(ref, updatePayload);
    return {
      uid: user.uid,
      email: user.email,
      displayName: safeDisplayName,
      photoURL: safePhoto || (typeof existing.photoURL === 'string' ? existing.photoURL : undefined),
      role:
        existing.role === 'admin' || isPlatformAdminEmail(user.email) ? 'admin' : 'researcher',
      lastLoginIp: safeIp,
      loginCount: nextCount,
      createdAtIso: timestampToIso(existing.createdAt),
      lastLoginAtIso: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, docPath);
  }
}

export async function fetchCloudUserProfile(user: User): Promise<CloudUserProfile | null> {
  if (!user.emailVerified || !user.email) return null;
  const docPath = `users/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', user.uid));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    return {
      uid: String(data.uid ?? user.uid),
      email: String(data.email ?? user.email),
      displayName: String(data.displayName ?? user.displayName ?? 'Researcher'),
      photoURL: typeof data.photoURL === 'string' ? data.photoURL : undefined,
      role: data.role === 'admin' || isPlatformAdminEmail(user.email) ? 'admin' : 'researcher',
      lastLoginIp: String(data.lastLoginIp ?? 'unknown'),
      loginCount: typeof data.loginCount === 'number' ? data.loginCount : 1,
      createdAtIso: timestampToIso(data.createdAt),
      lastLoginAtIso: timestampToIso(data.lastLoginAt),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, docPath);
  }
}

export async function saveCloudAccessLog(
  user: User,
  entry: {
    ip: string;
    eventType: AccessEventType;
    tabName: string;
    browser: string;
    os: string;
    deviceType: AccessLogEntry['deviceType'];
    locale: AccessLocale;
    sessionId: string;
  }
): Promise<void> {
  if (!user.emailVerified || !user.email) return;
  const logId = `LOG_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const docPath = `accessLogs/${logId}`;
  const safeDisplayName = (user.displayName?.trim() || user.email.split('@')[0] || 'Researcher').slice(0, 120);

  try {
    await setDoc(doc(db, 'accessLogs', logId), {
      uid: user.uid,
      userEmail: user.email.slice(0, 160),
      displayName: safeDisplayName,
      ip: toSafeIp(entry.ip),
      eventType: entry.eventType,
      tabName: entry.tabName.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || 'workspace',
      browser: (entry.browser || 'Unknown').slice(0, 64),
      os: (entry.os || 'Unknown').slice(0, 64),
      deviceType: entry.deviceType || 'unknown',
      locale: entry.locale,
      sessionId: entry.sessionId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'sess_default',
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, docPath);
  }
}

export async function listCloudAccessLogs(
  user: User,
  isAdmin: boolean
): Promise<AccessLogEntry[]> {
  if (!user.emailVerified) return [];
  const colPath = 'accessLogs';
  try {
    const colRef = collection(db, colPath);
    const q = isAdmin
      ? query(colRef, orderBy('createdAt', 'desc'), limit(100))
      : query(colRef, where('uid', '==', user.uid), limit(100));

    const snap = await getDocs(q);
    const entries: AccessLogEntry[] = snap.docs.map((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      return {
        id: docSnap.id,
        timestampIso: timestampToIso(d.createdAt),
        ip: String(d.ip ?? 'unknown'),
        eventType: (d.eventType as AccessEventType) ?? 'page_visit',
        tabName: String(d.tabName ?? 'workspace'),
        browser: String(d.browser ?? 'Unknown'),
        os: String(d.os ?? 'Unknown'),
        deviceType: (d.deviceType as AccessLogEntry['deviceType']) ?? 'unknown',
        locale: (d.locale as AccessLocale) ?? 'zh',
        timezone: 'UTC',
        sessionId: String(d.sessionId ?? ''),
        uid: typeof d.uid === 'string' ? d.uid : null,
        userEmail: typeof d.userEmail === 'string' ? d.userEmail : null,
        displayName: String(d.displayName ?? 'Researcher'),
        isAuthenticated: true,
        source: 'cloud',
      };
    });

    return entries.sort((a, b) => Date.parse(b.timestampIso) - Date.parse(a.timestampIso));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, colPath);
  }
}

export async function listCloudUserProfiles(
  user: User,
  isAdmin: boolean
): Promise<CloudUserProfile[]> {
  if (!user.emailVerified || !isAdmin) return [];
  const colPath = 'users';
  try {
    const q = query(collection(db, colPath), limit(50));
    const snap = await getDocs(q);
    const profiles: CloudUserProfile[] = snap.docs.map((docSnap) => {
      const data = docSnap.data() as Record<string, unknown>;
      const email = String(data.email ?? '');
      return {
        uid: String(data.uid ?? docSnap.id),
        email,
        displayName: String(data.displayName ?? email.split('@')[0] ?? 'Researcher'),
        photoURL: typeof data.photoURL === 'string' ? data.photoURL : undefined,
        role: data.role === 'admin' || isPlatformAdminEmail(email) ? 'admin' : 'researcher',
        lastLoginIp: String(data.lastLoginIp ?? 'unknown'),
        loginCount: typeof data.loginCount === 'number' ? data.loginCount : 1,
        createdAtIso: timestampToIso(data.createdAt),
        lastLoginAtIso: timestampToIso(data.lastLoginAt),
      };
    });
    return profiles.sort((a, b) => Date.parse(b.lastLoginAtIso) - Date.parse(a.lastLoginAtIso));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, colPath);
  }
}
