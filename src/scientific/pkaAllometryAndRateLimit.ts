import { computeHumanDoseAndTi } from './clinicalDoseAndSketcher';
import type { AccessEventType, AccessLogEntry } from './accessLogUtils';
import type { WetLabMeasurement } from './dmtaEngine';
import type { CandidateEvaluation, MolecularDescriptors, ProteinTarget } from './types';

// ============================================================================
// 1. Ionization (pKa) & Physiological pH 7.4 LogD Profile (Henderson-Hasselbalch)
// ============================================================================

export type IonizationClass = 'NEUTRAL' | 'ACID' | 'BASE' | 'ZWITTERION';
export type PermeabilityRiskFlag = 'OPTIMAL' | 'HIGH_LIPOPHILICITY' | 'IONIZED_LOW_PERM';

export interface LogDCurvePoint {
  ph: number;
  logD: number;
}

export interface PkaLogDProfile {
  ionClass: IonizationClass;
  strongestAcidPka: number | null;
  strongestBasePka: number | null;
  logP: number;
  logD74: number;
  logD20: number; // Gastric pH 2.0
  ionizedFraction74Pct: number;
  netChargeAt74: '-1' | '0' | '+1' | '±0';
  permeabilityFlag: PermeabilityRiskFlag;
  ionizableMotifs: string[];
  curve: LogDCurvePoint[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round(v: number, digits = 2): number {
  const f = Math.pow(10, digits);
  return Math.round(v * f) / f;
}

export function computePkaAndLogDProfile(
  smiles: string,
  descriptors: MolecularDescriptors
): PkaLogDProfile {
  const s = smiles.trim();
  const motifs: string[] = [];
  const acidPkas: number[] = [];
  const basePkas: number[] = [];

  // Acidic ionizable groups (match unsubstituted -COOH even if an ester like Aspirin is also present)
  if (/C\(=O\)O(?=$|\)|\])|C\(=O\)\[O-\]|(?<![A-Za-z0-9])OC\(=O\)/i.test(s)) {
    acidPkas.push(4.25);
    motifs.push('Carboxylic Acid (pKa ~4.3)');
  }
  if (/c1nnnn1|c1nnn\[nH\]1/i.test(s)) {
    acidPkas.push(4.85);
    motifs.push('Tetrazole Bioisostere (pKa ~4.9)');
  }
  if (/S\(=O\)\(=O\)N/i.test(s)) {
    acidPkas.push(7.6);
    motifs.push('Sulfonamide NH (pKa ~7.6)');
  }
  if (/c[0-9]?c.*O(?![A-Za-z0-9])|Oc1ccc/i.test(s) && !acidPkas.includes(4.25)) {
    acidPkas.push(9.6);
    motifs.push('Phenolic -OH (pKa ~9.6)');
  }

  // Basic ionizable groups
  // Aliphatic tertiary / secondary / primary amine (case-sensitive: uppercase N/C only, excluding amides & aromatic ncc)
  const hasAmide = /C\(=O\)N|NC\(=O\)/.test(s);
  const hasAliphaticAmine =
    /N\(C\)C|CCN|N[1-9]CCN|N[1-9]CCO|NCC/.test(s) ||
    (!hasAmide && /[^c=]N(?![=+a-z])/.test(s));
  if (hasAliphaticAmine) {
    // Morpholine is less basic (~7.4) than piperazine/alkylamine (~9.1)
    if (/N[1-9]CCO|O[1-9]CCN/.test(s)) {
      basePkas.push(7.35);
      motifs.push('Morpholine N (pKa ~7.4)');
    } else {
      basePkas.push(9.05);
      motifs.push('Aliphatic Amine (pKa ~9.1)');
    }
  }
  if (/c1ccncc1|n1ccccc1|c2ccncc2/i.test(s)) {
    basePkas.push(5.2);
    motifs.push('Pyridine N (pKa ~5.2)');
  }
  if (/ncnc/i.test(s)) {
    basePkas.push(4.6);
    motifs.push('Quinazoline / Pyrimidine N (pKa ~4.6)');
  }

  const strongestAcidPka = acidPkas.length > 0 ? round(Math.min(...acidPkas), 2) : null;
  const strongestBasePka = basePkas.length > 0 ? round(Math.max(...basePkas), 2) : null;

  const ionClass: IonizationClass =
    strongestAcidPka !== null && strongestBasePka !== null && strongestBasePka >= 6.5 && strongestAcidPka <= 8.0
      ? 'ZWITTERION'
      : strongestAcidPka !== null && strongestAcidPka <= 8.5
        ? 'ACID'
        : strongestBasePka !== null && strongestBasePka >= 5.0
          ? 'BASE'
          : 'NEUTRAL';

  const calcLogD = (ph: number): number => {
    let denom = 1;
    if (strongestAcidPka !== null) {
      denom += Math.pow(10, clamp(ph - strongestAcidPka, -6, 6));
    }
    if (strongestBasePka !== null) {
      denom += Math.pow(10, clamp(strongestBasePka - ph, -6, 6));
    }
    // Zwitterions retain slight lipophilicity via intramolecular H-bonding/ion-pairing
    const penalty = ionClass === 'ZWITTERION' ? Math.log10(denom) * 0.72 : Math.log10(denom);
    return round(clamp(descriptors.logP - penalty, -4.5, 7.5), 2);
  };

  const curve: LogDCurvePoint[] = [];
  for (let ph = 1; ph <= 12; ph++) {
    curve.push({ ph, logD: calcLogD(ph) });
  }

  const logD74 = calcLogD(7.4);
  const logD20 = calcLogD(2.0);

  // Ionized fraction at physiological pH 7.4
  let acidIon = 0;
  let baseIon = 0;
  if (strongestAcidPka !== null) {
    const r = Math.pow(10, clamp(7.4 - strongestAcidPka, -6, 6));
    acidIon = r / (1 + r);
  }
  if (strongestBasePka !== null) {
    const r = Math.pow(10, clamp(strongestBasePka - 7.4, -6, 6));
    baseIon = r / (1 + r);
  }

  const ionizedFraction74Pct = round(clamp(Math.max(acidIon, baseIon) * 100, 0, 99.9), 1);

  let netChargeAt74: PkaLogDProfile['netChargeAt74'] = '0';
  if (acidIon >= 0.5 && baseIon >= 0.5) {
    netChargeAt74 = '±0';
  } else if (acidIon >= 0.5) {
    netChargeAt74 = '-1';
  } else if (baseIon >= 0.5) {
    netChargeAt74 = '+1';
  }

  const permeabilityFlag: PermeabilityRiskFlag =
    logD74 > 3.5
      ? 'HIGH_LIPOPHILICITY'
      : logD74 < 0.0 || (ionizedFraction74Pct > 92 && descriptors.tpsa > 105)
        ? 'IONIZED_LOW_PERM'
        : 'OPTIMAL';

  return {
    ionClass,
    strongestAcidPka,
    strongestBasePka,
    logP: descriptors.logP,
    logD74,
    logD20,
    ionizedFraction74Pct,
    netChargeAt74,
    permeabilityFlag,
    ionizableMotifs: motifs.length > 0 ? motifs : ['Neutral / Non-ionizable at pH 7.4'],
    curve,
  };
}

// ============================================================================
// 2. Cross-Species Allometric PK Scaling (Mouse / Rat / Beagle Dog -> Human)
// ============================================================================

export interface SpeciesPkRow {
  speciesId: 'mouse' | 'rat' | 'dog' | 'human';
  bodyWeightKg: number;
  clMlMinKg: number;
  vdLKg: number;
  halfLifeH: number;
  oralBioavailabilityPct: number;
  equivalentDoseMgKg: number;
}

export function computeCrossSpeciesPk(
  evaluation: CandidateEvaluation,
  target: ProteinTarget,
  wetLab: WetLabMeasurement | null = null
): SpeciesPkRow[] {
  const human = computeHumanDoseAndTi(evaluation, target, wetLab);
  const humanBw = 70;
  const humanClTotal = human.clHumanMlMinKg * humanBw; // mL/min
  const humanVdLKg = clamp(
    0.55 + Math.max(0, evaluation.descriptors.logP) * 0.65 + (evaluation.descriptors.hBondDonors <= 1 ? 0.3 : 0),
    0.35,
    6.5
  );
  const humanDoseMgKg = human.predictedDailyDoseQdMg / humanBw;

  // Allometric scaling exponents: CL ~ BW^0.75 (so CL/kg ~ (BW/70)^-0.25), Vd/kg ~ constant, t1/2 ~ (BW/70)^0.25
  const speciesDefs: Array<{ id: SpeciesPkRow['speciesId']; bw: number; fMod: number; kmFactor: number }> = [
    { id: 'mouse', bw: 0.025, fMod: 0.9, kmFactor: 12.3 },
    { id: 'rat', bw: 0.25, fMod: 0.85, kmFactor: 6.2 },
    { id: 'dog', bw: 10, fMod: 1.05, kmFactor: 1.8 },
    { id: 'human', bw: 70, fMod: 1.0, kmFactor: 1.0 },
  ];

  return speciesDefs.map((sp) => {
    if (sp.id === 'human') {
      return {
        speciesId: 'human',
        bodyWeightKg: 70,
        clMlMinKg: human.clHumanMlMinKg,
        vdLKg: round(humanVdLKg, 2),
        halfLifeH: human.predictedHalfLifeH,
        oralBioavailabilityPct: human.oralBioavailabilityPct,
        equivalentDoseMgKg: round(humanDoseMgKg, 2),
      };
    }

    const ratio = sp.bw / humanBw;
    const clTotal = humanClTotal * Math.pow(ratio, 0.75);
    const clMlMinKg = round(clamp(clTotal / sp.bw, 0.8, 140), 2);
    const vdLKg = round(clamp(humanVdLKg * Math.pow(ratio, 0.02), 0.3, 8.0), 2);
    const clLH = (clMlMinKg * sp.bw * 60) / 1000;
    const halfLifeH = round(clamp((0.693 * vdLKg * sp.bw) / Math.max(0.001, clLH), 0.3, 36), 1);
    const oralBioavailabilityPct = round(clamp(human.oralBioavailabilityPct * sp.fMod, 8, 95), 1);
    const equivalentDoseMgKg = round(clamp(humanDoseMgKg * sp.kmFactor, 0.05, 500), 2);

    return {
      speciesId: sp.id,
      bodyWeightKg: sp.bw,
      clMlMinKg,
      vdLKg,
      halfLifeH,
      oralBioavailabilityPct,
      equivalentDoseMgKg,
    };
  });
}

// ============================================================================
// 3. Sliding-Window Per-IP Rate Limiter (Memory-Bounded)
// ============================================================================

export interface RateLimitDecision {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSec: number;
}

export class SlidingWindowRateLimiter {
  private readonly windowMs: number;
  private readonly maxRequests: number;
  private readonly maxKeys: number;
  private readonly buckets = new Map<string, number[]>();

  constructor(options: { windowMs: number; maxRequests: number; maxKeys?: number }) {
    this.windowMs = Math.max(1000, options.windowMs);
    this.maxRequests = Math.max(1, options.maxRequests);
    this.maxKeys = Math.max(50, options.maxKeys ?? 2000);
  }

  check(key: string, nowMs = Date.now()): RateLimitDecision {
    const safeKey = key.slice(0, 128) || 'unknown';
    const cutoff = nowMs - this.windowMs;
    const existing = this.buckets.get(safeKey);
    const recent = existing ? existing.filter((ts) => ts > cutoff) : [];

    if (recent.length >= this.maxRequests) {
      const oldest = recent[0] ?? nowMs;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + this.windowMs - nowMs) / 1000));
      this.buckets.set(safeKey, recent);
      return {
        allowed: false,
        limit: this.maxRequests,
        remaining: 0,
        retryAfterSec,
      };
    }

    recent.push(nowMs);
    // Refresh insertion order & enforce bounded Map size
    if (this.buckets.has(safeKey)) {
      this.buckets.delete(safeKey);
    } else if (this.buckets.size >= this.maxKeys) {
      const oldestKey = this.buckets.keys().next().value;
      if (oldestKey !== undefined) this.buckets.delete(oldestKey);
    }
    this.buckets.set(safeKey, recent);

    return {
      allowed: true,
      limit: this.maxRequests,
      remaining: Math.max(0, this.maxRequests - recent.length),
      retryAfterSec: 0,
    };
  }
}

// ============================================================================
// 4. Access Audit Snapshot JSON Export & Strict Validation
// ============================================================================

export interface AuditSnapshotBundle {
  schemaVersion: 'drugdiscovery-audit-snapshot-v1';
  exportedAtIso: string;
  entryCount: number;
  entries: AccessLogEntry[];
}

const VALID_EVENTS = new Set<AccessEventType>(['page_visit', 'login', 'logout', 'tab_switch']);
const VALID_DEVICES = new Set(['desktop', 'mobile', 'tablet', 'bot', 'unknown']);
const MAX_SNAPSHOT_BYTES = 1_048_576; // 1 MB

export function buildAuditSnapshotJson(entries: AccessLogEntry[]): string {
  const payload: AuditSnapshotBundle = {
    schemaVersion: 'drugdiscovery-audit-snapshot-v1',
    exportedAtIso: new Date().toISOString(),
    entryCount: entries.length,
    entries: entries.slice(0, 500),
  };
  return JSON.stringify(payload, null, 2);
}

export function parseAuditSnapshotJson(
  rawText: string
): { ok: true; entries: AccessLogEntry[] } | { ok: false; error: string } {
  if (typeof rawText !== 'string' || rawText.length === 0) {
    return { ok: false, error: 'Snapshot file is empty.' };
  }
  if (rawText.length > MAX_SNAPSHOT_BYTES) {
    return { ok: false, error: 'Snapshot file exceeds 1 MB safety limit.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'Invalid JSON format.' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Invalid snapshot root structure.' };
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.schemaVersion !== 'drugdiscovery-audit-snapshot-v1' || !Array.isArray(obj.entries)) {
    return { ok: false, error: 'Unsupported audit snapshot schemaVersion.' };
  }

  const sanitized: AccessLogEntry[] = [];
  for (const item of obj.entries.slice(0, 500)) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const rec = item as Record<string, unknown>;
    const id = typeof rec.id === 'string' && rec.id.trim() ? rec.id.trim().slice(0, 100) : '';
    const timestampIso =
      typeof rec.timestampIso === 'string' && Number.isFinite(Date.parse(rec.timestampIso))
        ? rec.timestampIso.slice(0, 40)
        : '';
    const eventType =
      typeof rec.eventType === 'string' && VALID_EVENTS.has(rec.eventType as AccessEventType)
        ? (rec.eventType as AccessEventType)
        : null;
    if (!id || !timestampIso || !eventType) continue;

    const deviceRaw = typeof rec.deviceType === 'string' ? rec.deviceType : 'unknown';
    const deviceType = (VALID_DEVICES.has(deviceRaw) ? deviceRaw : 'unknown') as AccessLogEntry['deviceType'];

    sanitized.push({
      id,
      timestampIso,
      eventType,
      tabName: typeof rec.tabName === 'string' ? rec.tabName.slice(0, 40) : 'workspace',
      ip: typeof rec.ip === 'string' ? rec.ip.slice(0, 64) : 'unknown',
      browser: typeof rec.browser === 'string' ? rec.browser.slice(0, 60) : 'Unknown',
      os: typeof rec.os === 'string' ? rec.os.slice(0, 60) : 'Unknown',
      deviceType,
      locale: rec.locale === 'ja' || rec.locale === 'en' ? rec.locale : 'zh',
      timezone: typeof rec.timezone === 'string' ? rec.timezone.slice(0, 64) : 'UTC',
      sessionId: typeof rec.sessionId === 'string' ? rec.sessionId.slice(0, 80) : 'snapshot',
      uid: typeof rec.uid === 'string' && rec.uid.trim() ? rec.uid.slice(0, 128) : null,
      userEmail:
        typeof rec.userEmail === 'string' && rec.userEmail.trim() ? rec.userEmail.slice(0, 120) : null,
      displayName:
        typeof rec.displayName === 'string' && rec.displayName.trim()
          ? rec.displayName.slice(0, 80)
          : 'Snapshot Entry',
      isAuthenticated: Boolean(rec.isAuthenticated),
      source: rec.source === 'cloud' ? 'cloud' : 'server',
    });
  }

  if (sanitized.length === 0) {
    return { ok: false, error: 'No valid access log entries found in snapshot.' };
  }

  return { ok: true, entries: sanitized };
}
