export type AccessEventType = 'page_visit' | 'login' | 'logout' | 'tab_switch';
export type DeviceType = 'desktop' | 'mobile' | 'tablet' | 'bot' | 'unknown';
export type AccessLogSource = 'server' | 'cloud';
export type AccessPrivacyScope = 'admin' | 'user' | 'session';
export type AccessLocale = 'zh' | 'ja' | 'en';

export interface ParsedUserAgent {
  browser: string;
  os: string;
  deviceType: DeviceType;
}

export interface WhoAmIResponse {
  ip: string;
  userAgent: string;
  browser: string;
  os: string;
  deviceType: DeviceType;
  serverTimeIso: string;
}

export interface AccessLogEntry {
  id: string;
  timestampIso: string;
  ip: string;
  eventType: AccessEventType;
  tabName: string;
  browser: string;
  os: string;
  deviceType: DeviceType;
  locale: AccessLocale;
  timezone: string;
  sessionId: string;
  uid: string | null;
  userEmail: string | null;
  displayName: string;
  isAuthenticated: boolean;
  source: AccessLogSource;
}

export interface AccessLogStats {
  totalEvents: number;
  uniqueIps: number;
  uniqueSessions: number;
  authenticatedUsers: number;
  loginEvents: number;
}

const VALID_EVENTS: ReadonlySet<AccessEventType> = new Set([
  'page_visit',
  'login',
  'logout',
  'tab_switch',
]);

function normalizeSingleIp(raw: string): string | null {
  let cleaned = raw.trim();
  if (!cleaned) return null;
  // Strip IPv6 brackets and optional port for bracketed IPv6 e.g. [::1]:443
  if (cleaned.startsWith('[')) {
    const closeIdx = cleaned.indexOf(']');
    if (closeIdx > 1) {
      cleaned = cleaned.slice(1, closeIdx);
    }
  }
  // Strip IPv4-mapped IPv6 prefix ::ffff:
  if (cleaned.toLowerCase().startsWith('::ffff:')) {
    cleaned = cleaned.slice(7);
  }
  // Strip IPv4:port suffix if present (single colon with digits after)
  if (/^\d{1,3}(\.\d{1,3}){3}:\d+$/.test(cleaned)) {
    cleaned = cleaned.split(':')[0] ?? cleaned;
  }
  cleaned = cleaned.slice(0, 64);
  if (!/^[0-9a-fA-F:.]+$/.test(cleaned)) {
    return null;
  }
  if (cleaned.length < 2) return null;
  return cleaned;
}

function readHeaderString(
  headers: Record<string, string | string[] | undefined>,
  name: string
): string | null {
  const lower = name.toLowerCase();
  const value = headers[lower] ?? headers[name];
  if (typeof value === 'string') return value;
  if (Array.isArray(value) && typeof value[0] === 'string') return value[0];
  return null;
}

export function extractClientIp(
  headers: Record<string, string | string[] | undefined>,
  remoteAddress?: string | null
): string {
  const candidates: string[] = [];

  const cfIp = readHeaderString(headers, 'cf-connecting-ip');
  if (cfIp) candidates.push(cfIp);

  const realIp = readHeaderString(headers, 'x-real-ip');
  if (realIp) candidates.push(realIp);

  const forwarded = readHeaderString(headers, 'x-forwarded-for');
  if (forwarded) {
    const hops = forwarded.split(',').map((h) => h.trim()).filter(Boolean);
    if (hops.length > 0) {
      candidates.push(hops[0]);
    }
  }

  if (typeof remoteAddress === 'string' && remoteAddress.trim()) {
    candidates.push(remoteAddress);
  }

  for (const candidate of candidates) {
    const normalized = normalizeSingleIp(candidate);
    if (normalized) return normalized;
  }
  return 'unknown';
}

export function parseUserAgent(uaRaw: string | null | undefined): ParsedUserAgent {
  const ua = typeof uaRaw === 'string' ? uaRaw.trim() : '';
  if (!ua) {
    return { browser: 'Unknown', os: 'Unknown', deviceType: 'unknown' };
  }

  const lower = ua.toLowerCase();

  // Device type
  let deviceType: DeviceType = 'desktop';
  if (/bot|crawler|spider|curl|wget|python-requests|postman|headlesschrome/i.test(ua)) {
    deviceType = lower.includes('headlesschrome') ? 'desktop' : 'bot';
  } else if (/ipad|tablet|playbook|silk/i.test(ua) || (lower.includes('android') && !lower.includes('mobile'))) {
    deviceType = 'tablet';
  } else if (/mobile|iphone|ipod|android.*mobile|windows phone/i.test(ua)) {
    deviceType = 'mobile';
  }

  // OS
  let os = 'Unknown';
  if (/iphone|ipad|ipod/i.test(ua)) {
    os = 'iOS';
  } else if (/android/i.test(ua)) {
    os = 'Android';
  } else if (/mac os x|macintosh/i.test(ua)) {
    os = 'macOS';
  } else if (/windows nt/i.test(ua)) {
    os = 'Windows';
  } else if (/cros/i.test(ua)) {
    os = 'ChromeOS';
  } else if (/linux/i.test(ua)) {
    os = 'Linux';
  }

  // Browser
  let browser = 'Unknown';
  if (/edg\/|edge\//i.test(ua)) {
    browser = 'Edge';
  } else if (/opr\/|opera/i.test(ua)) {
    browser = 'Opera';
  } else if (/firefox\/|fxios/i.test(ua)) {
    browser = 'Firefox';
  } else if (/headlesschrome/i.test(ua)) {
    browser = 'Chromium (Headless)';
  } else if (/chrome\/|crios/i.test(ua)) {
    browser = 'Chrome';
  } else if (/safari\//i.test(ua) && !/chrome\//i.test(ua)) {
    browser = 'Safari';
  } else if (/curl\//i.test(ua)) {
    browser = 'cURL';
  }

  return { browser, os, deviceType };
}

export function sanitizeGuestLabel(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\x00-\x1f\x7f<>]/g, '')
    .trim()
    .slice(0, 40);
}

export function isValidSessionId(raw: unknown): raw is string {
  return typeof raw === 'string' && /^[a-zA-Z0-9_-]{6,64}$/.test(raw);
}

export function normalizeAccessEventType(raw: unknown): AccessEventType {
  if (typeof raw === 'string' && VALID_EVENTS.has(raw as AccessEventType)) {
    return raw as AccessEventType;
  }
  return 'page_visit';
}

export function normalizeTabName(raw: unknown): string {
  if (typeof raw !== 'string') return 'workspace';
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
  return cleaned || 'workspace';
}

export function normalizeAccessLocale(raw: unknown): AccessLocale {
  if (raw === 'ja' || raw === 'en' || raw === 'zh') return raw;
  return 'zh';
}

export function normalizeTimezone(raw: unknown): string {
  if (typeof raw !== 'string') return 'UTC';
  const cleaned = raw.replace(/[^a-zA-Z0-9_/+:\-]/g, '').slice(0, 48);
  return cleaned || 'UTC';
}

export function escapeCsvCell(value: unknown): string {
  let str = value == null ? '' : String(value);
  // Prevent CSV/Excel formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildAccessLogsCsv(logs: AccessLogEntry[]): string {
  const header = [
    'Timestamp',
    'Event',
    'User',
    'Email',
    'IP',
    'Tab',
    'Browser',
    'OS',
    'Device',
    'Locale',
    'SessionId',
    'Source',
  ].join(',');

  const rows = logs.map((entry) =>
    [
      entry.timestampIso,
      entry.eventType,
      entry.displayName,
      entry.userEmail ?? '',
      entry.ip,
      entry.tabName,
      entry.browser,
      entry.os,
      entry.deviceType,
      entry.locale,
      entry.sessionId,
      entry.source,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return `\uFEFF${[header, ...rows].join('\r\n')}`;
}

export function mergeAndDedupeAccessLogs(
  serverLogs: AccessLogEntry[],
  cloudLogs: AccessLogEntry[]
): AccessLogEntry[] {
  const combined: AccessLogEntry[] = [...cloudLogs];

  for (const sLog of serverLogs) {
    const sTime = Date.parse(sLog.timestampIso);
    const hasCloudDuplicate = cloudLogs.some((cLog) => {
      if (cLog.id === sLog.id) return true;
      if (
        cLog.sessionId === sLog.sessionId &&
        cLog.eventType === sLog.eventType &&
        cLog.tabName === sLog.tabName
      ) {
        const cTime = Date.parse(cLog.timestampIso);
        if (Number.isFinite(sTime) && Number.isFinite(cTime)) {
          return Math.abs(cTime - sTime) <= 4000;
        }
      }
      return false;
    });
    if (!hasCloudDuplicate) {
      combined.push(sLog);
    }
  }

  return combined.sort((a, b) => Date.parse(b.timestampIso) - Date.parse(a.timestampIso));
}

export function computeAccessLogStats(logs: AccessLogEntry[]): AccessLogStats {
  const ips = new Set<string>();
  const sessions = new Set<string>();
  const users = new Set<string>();
  let loginEvents = 0;

  for (const log of logs) {
    if (log.ip && log.ip !== 'unknown') ips.add(log.ip);
    if (log.sessionId) sessions.add(log.sessionId);
    if (log.uid) users.add(log.uid);
    if (log.eventType === 'login') loginEvents += 1;
  }

  return {
    totalEvents: logs.length,
    uniqueIps: ips.size,
    uniqueSessions: sessions.size,
    authenticatedUsers: users.size,
    loginEvents,
  };
}
