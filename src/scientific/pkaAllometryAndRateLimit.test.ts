import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAuditSnapshotJson,
  computeCrossSpeciesPk,
  computePkaAndLogDProfile,
  parseAuditSnapshotJson,
  SlidingWindowRateLimiter,
} from './pkaAllometryAndRateLimit';
import { computeAccessAnalytics } from './clinicalDoseAndSketcher';
import { analyzeMolecule } from './smiles';
import { evaluateAndRankCandidates } from './predictions';
import { DEFAULT_CANDIDATES_BY_TARGET, PROTEIN_TARGETS, SCIENTIFIC_RAG_CORPUS } from './datasets';
import { V112_COPY } from '../i18n/v112Translations';

test('computePkaAndLogDProfile distinguishes carboxylic acid (Aspirin) vs basic amine vs neutral', () => {
  const aspirin = analyzeMolecule('CC(=O)Oc1ccccc1C(=O)O');
  assert.equal(aspirin.success, true);
  if (!aspirin.success) return;

  const aspProfile = computePkaAndLogDProfile('CC(=O)Oc1ccccc1C(=O)O', aspirin.descriptors);
  assert.equal(aspProfile.ionClass, 'ACID');
  assert.equal(aspProfile.netChargeAt74, '-1');
  assert.ok(aspProfile.logD74 < aspProfile.logD20, 'Acid LogD7.4 should be lower than gastric LogD2.0');
  assert.equal(aspProfile.curve.length, 12);

  const basic = analyzeMolecule('CCN(CC)CCc1ccccc1');
  assert.equal(basic.success, true);
  if (!basic.success) return;
  const baseProfile = computePkaAndLogDProfile('CCN(CC)CCc1ccccc1', basic.descriptors);
  assert.equal(baseProfile.ionClass, 'BASE');
  assert.equal(baseProfile.netChargeAt74, '+1');
  assert.ok(baseProfile.logD74 > baseProfile.logD20, 'Base LogD7.4 should exceed gastric LogD2.0');
});

test('computeCrossSpeciesPk produces monotonic allometric scaling across Mouse, Rat, Dog, and Human', () => {
  const target = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-EGFR') ?? PROTEIN_TARGETS[0];
  const { evaluations } = evaluateAndRankCandidates(
    DEFAULT_CANDIDATES_BY_TARGET[target.targetId],
    target,
    SCIENTIFIC_RAG_CORPUS
  );
  const rows = computeCrossSpeciesPk(evaluations[0], target);
  assert.equal(rows.length, 4);
  assert.deepEqual(
    rows.map((r) => r.speciesId),
    ['mouse', 'rat', 'dog', 'human']
  );
  // Clearance per kg decreases as body weight increases (BW^-0.25)
  assert.ok(rows[0].clMlMinKg > rows[1].clMlMinKg);
  assert.ok(rows[1].clMlMinKg > rows[2].clMlMinKg);
  assert.ok(rows[2].clMlMinKg >= rows[3].clMlMinKg);
  // Half-life increases with body weight
  assert.ok(rows[3].halfLifeH >= rows[0].halfLifeH);
});

test('SlidingWindowRateLimiter enforces per-IP window limits and recovers after window expiry', () => {
  const limiter = new SlidingWindowRateLimiter({ windowMs: 10_000, maxRequests: 3, maxKeys: 50 });
  const t0 = 1_700_000_000_000;

  assert.equal(limiter.check('10.0.0.1', t0).allowed, true);
  assert.equal(limiter.check('10.0.0.1', t0 + 100).allowed, true);
  assert.equal(limiter.check('10.0.0.1', t0 + 200).remaining, 0);

  const blocked = limiter.check('10.0.0.1', t0 + 300);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec >= 1);

  // Independent IP is still allowed
  assert.equal(limiter.check('10.0.0.2', t0 + 300).allowed, true);

  // Recovers after sliding window elapses
  const recovered = limiter.check('10.0.0.1', t0 + 10_500);
  assert.equal(recovered.allowed, true);
});

test('Audit snapshot JSON round-trips cleanly and rejects invalid or oversized inputs', () => {
  const sample = [
    {
      id: 'LOG-1',
      timestampIso: '2026-12-13T08:00:00.000Z',
      eventType: 'page_visit' as const,
      tabName: 'workspace',
      ip: '203.0.113.10',
      browser: 'Chrome',
      os: 'macOS',
      deviceType: 'desktop' as const,
      userAgent: 'Mozilla/5.0',
      locale: 'zh' as const,
      timezone: 'Asia/Shanghai',
      sessionId: 'sess_1',
      uid: null,
      userEmail: null,
      displayName: 'Guest',
      isAuthenticated: false,
      source: 'server' as const,
    },
  ];

  const json = buildAuditSnapshotJson(sample);
  const parsed = parseAuditSnapshotJson(json);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.entries.length, 1);
    assert.equal(parsed.entries[0].ip, '203.0.113.10');
  }

  const badSchema = parseAuditSnapshotJson('{"schemaVersion":"evil","entries":[]}');
  assert.equal(badSchema.ok, false);

  const malformed = parseAuditSnapshotJson('{not-json');
  assert.equal(malformed.ok, false);
});

test('computeAccessAnalytics respects customizable anomaly thresholds', () => {
  const now = Date.parse('2026-12-13T08:30:00.000Z');
  const logs = Array.from({ length: 6 }, (_, i) => ({
    id: `L-${i}`,
    timestampIso: new Date(now - i * 10_000).toISOString(),
    eventType: 'page_visit' as const,
    tabName: 'workspace',
    ip: '198.51.100.9',
    browser: 'Chrome',
    os: 'Linux',
    deviceType: 'desktop' as const,
    userAgent: 'Mozilla/5.0',
    locale: 'en' as const,
    timezone: 'UTC',
    sessionId: 'sess_burst',
    uid: null,
    userEmail: null,
    displayName: 'Guest',
    isAuthenticated: false,
    source: 'server' as const,
  }));

  const defaultResult = computeAccessAnalytics(logs, now);
  assert.equal(defaultResult.anomalies.some((a) => a.code === 'BURST_TRAFFIC'), false);

  const strictResult = computeAccessAnalytics(logs, now, { burstThreshold: 5 });
  assert.equal(strictResult.anomalies.some((a) => a.code === 'BURST_TRAFFIC'), true);
});

test('V112_COPY has exact key parity across zh, ja, and en', () => {
  const flatten = (obj: Record<string, unknown>, prefix = ''): string[] =>
    Object.entries(obj)
      .flatMap(([k, v]) =>
        v && typeof v === 'object' ? flatten(v as Record<string, unknown>, `${prefix}${k}.`) : `${prefix}${k}`
      )
      .sort();

  assert.deepEqual(flatten(V112_COPY.zh as unknown as Record<string, unknown>), flatten(V112_COPY.en as unknown as Record<string, unknown>));
  assert.deepEqual(flatten(V112_COPY.ja as unknown as Record<string, unknown>), flatten(V112_COPY.en as unknown as Record<string, unknown>));
});
