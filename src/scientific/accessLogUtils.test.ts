import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAccessLogsCsv,
  computeAccessLogStats,
  escapeCsvCell,
  extractClientIp,
  isValidSessionId,
  mergeAndDedupeAccessLogs,
  parseUserAgent,
  sanitizeGuestLabel,
  type AccessLogEntry,
} from './accessLogUtils.ts';
import { V110_COPY } from '../i18n/v110Translations.ts';

test('extractClientIp prioritizes trusted proxy headers and normalizes IPv4-mapped IPv6', () => {
  assert.equal(
    extractClientIp({ 'x-forwarded-for': '203.0.113.42, 10.0.0.1' }, '::ffff:127.0.0.1'),
    '203.0.113.42'
  );
  assert.equal(
    extractClientIp({ 'cf-connecting-ip': '198.51.100.7', 'x-forwarded-for': '203.0.113.42' }),
    '198.51.100.7'
  );
  assert.equal(extractClientIp({}, '::ffff:192.168.1.25'), '192.168.1.25');
  assert.equal(extractClientIp({}, '::1'), '::1');
  assert.equal(extractClientIp({ 'x-forwarded-for': '<script>alert(1)</script>' }, null), 'unknown');
});

test('parseUserAgent accurately identifies browser, OS, and device type', () => {
  const macChrome = parseUserAgent(
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
  );
  assert.deepEqual(macChrome, { browser: 'Chrome', os: 'macOS', deviceType: 'desktop' });

  const iphoneSafari = parseUserAgent(
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
  );
  assert.deepEqual(iphoneSafari, { browser: 'Safari', os: 'iOS', deviceType: 'mobile' });

  const winEdge = parseUserAgent(
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0'
  );
  assert.deepEqual(winEdge, { browser: 'Edge', os: 'Windows', deviceType: 'desktop' });
});

test('sanitizeGuestLabel and isValidSessionId block injection and oversize strings', () => {
  assert.equal(sanitizeGuestLabel('  Dr. <Lin>\x07 Wang  '), 'Dr. Lin Wang');
  assert.equal(sanitizeGuestLabel('A'.repeat(100)).length, 40);
  assert.equal(isValidSessionId('sess_abc123-XYZ'), true);
  assert.equal(isValidSessionId('../bad'), false);
  assert.equal(isValidSessionId('abc'), false);
});

test('escapeCsvCell and buildAccessLogsCsv neutralize spreadsheet formula injection', () => {
  assert.equal(escapeCsvCell('=HYPERLINK("http://evil")'), `"'=HYPERLINK(""http://evil"")"`);
  assert.equal(escapeCsvCell('+SUM(A1:A2)'), `'+SUM(A1:A2)`);
  assert.equal(escapeCsvCell('normal, value'), '"normal, value"');

  const sample: AccessLogEntry[] = [
    {
      id: 'LOG-1',
      timestampIso: '2026-12-12T10:00:00.000Z',
      ip: '203.0.113.10',
      eventType: 'login',
      tabName: 'auth',
      browser: 'Chrome',
      os: 'macOS',
      deviceType: 'desktop',
      locale: 'zh',
      timezone: 'Asia/Tokyo',
      sessionId: 'sess_123456',
      uid: 'uid_1',
      userEmail: 'researcher@example.com',
      displayName: '=CMD()',
      isAuthenticated: true,
      source: 'cloud',
    },
  ];
  const csv = buildAccessLogsCsv(sample);
  assert.ok(csv.startsWith('\uFEFFTimestamp,Event,User,Email,IP,'));
  assert.ok(csv.includes(`'=CMD()`));
  assert.ok(csv.includes('203.0.113.10'));
});

test('mergeAndDedupeAccessLogs prefers cloud persistence and computes accurate stats', () => {
  const serverLogs: AccessLogEntry[] = [
    {
      id: 'srv-1',
      timestampIso: '2026-12-12T10:00:01.000Z',
      ip: '203.0.113.10',
      eventType: 'login',
      tabName: 'auth',
      browser: 'Chrome',
      os: 'macOS',
      deviceType: 'desktop',
      locale: 'zh',
      timezone: 'UTC',
      sessionId: 'sess_alpha',
      uid: 'uid_1',
      userEmail: 'a@example.com',
      displayName: 'Alice',
      isAuthenticated: true,
      source: 'server',
    },
    {
      id: 'srv-2',
      timestampIso: '2026-12-12T10:05:00.000Z',
      ip: '203.0.113.20',
      eventType: 'page_visit',
      tabName: 'workspace',
      browser: 'Firefox',
      os: 'Linux',
      deviceType: 'desktop',
      locale: 'en',
      timezone: 'UTC',
      sessionId: 'sess_beta',
      uid: null,
      userEmail: null,
      displayName: 'Guest',
      isAuthenticated: false,
      source: 'server',
    },
  ];
  const cloudLogs: AccessLogEntry[] = [
    {
      ...serverLogs[0],
      id: 'cloud-1',
      timestampIso: '2026-12-12T10:00:02.000Z',
      source: 'cloud',
    },
  ];

  const merged = mergeAndDedupeAccessLogs(serverLogs, cloudLogs);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].id, 'srv-2');
  assert.equal(merged[1].id, 'cloud-1');
  assert.equal(merged[1].source, 'cloud');

  const stats = computeAccessLogStats(merged);
  assert.deepEqual(stats, {
    totalEvents: 2,
    uniqueIps: 2,
    uniqueSessions: 2,
    authenticatedUsers: 1,
    loginEvents: 1,
  });
});

function collectKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...collectKeys(v as Record<string, unknown>, full));
    } else {
      keys.push(full);
    }
  }
  return keys.sort();
}

test('V110_COPY maintains exact nested key parity across zh, ja, and en locales', () => {
  const zhKeys = collectKeys(V110_COPY.zh as unknown as Record<string, unknown>);
  const jaKeys = collectKeys(V110_COPY.ja as unknown as Record<string, unknown>);
  const enKeys = collectKeys(V110_COPY.en as unknown as Record<string, unknown>);
  assert.deepEqual(jaKeys, zhKeys);
  assert.deepEqual(enKeys, zhKeys);
  assert.ok(zhKeys.length >= 60);
});
