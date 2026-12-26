// ============================================================================
// Deterministic Seed & Reproducible Replay Utilities for De Novo & SSE Engines
// ============================================================================
// Pure, zero-dependency, isomorphic module (runs identically in Node server
// and browser client) so any De Novo or SSE run can be reproduced bit-for-bit
// from its explicit integer seed and canonical parameter fingerprint.
// ============================================================================

export const DEFAULT_DENOVO_SEED = 42;
export const MIN_DENOVO_SEED = 1;
export const MAX_DENOVO_SEED = 2_147_483_647;

/**
 * Validates and normalizes an incoming random seed into a positive 32-bit
 * signed integer. Invalid, empty, or non-finite values default to 42.
 */
export function normalizeDeNovoSeed(raw: unknown): number {
  if (raw === null || raw === undefined || raw === '') return DEFAULT_DENOVO_SEED;
  const parsed = typeof raw === 'number' ? raw : Number(String(raw).trim());
  if (!Number.isFinite(parsed)) return DEFAULT_DENOVO_SEED;
  const intVal = Math.trunc(parsed);
  if (intVal < MIN_DENOVO_SEED) return DEFAULT_DENOVO_SEED;
  if (intVal > MAX_DENOVO_SEED) return MAX_DENOVO_SEED;
  return intVal;
}

/**
 * Fast, deterministic Mulberry32 PRNG (32-bit state) — zero Math.random() usage.
 */
export function createMulberry32(seed: number): () => number {
  let a = normalizeDeNovoSeed(seed) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Dual-pass 32-bit FNV-1a hash returning an 8-character uppercase hex digest.
 * Deterministic across all JS runtimes (Node / V8 / browsers).
 */
function fnv1aHex(input: string, salt = 0x811c9dc5): string {
  let h = salt >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).toUpperCase().padStart(8, '0');
}

export interface DeNovoDeterminismInput {
  endpoint: 'denovo' | 'denovo-stream';
  targetSymbol: string;
  modality: string;
  locale: string;
  seed: number;
  constraintsKey?: string;
  anchorSmiles?: string[];
}

export interface DeNovoDeterminismKey {
  seed: number;
  cacheKey: string;
  fingerprint: string;
}

/**
 * Builds a canonical cache key and human-readable audit fingerprint for any
 * De Novo / SSE generation request so identical inputs + seed always replay
 * identically.
 */
export function buildDeterministicDeNovoKey(
  input: DeNovoDeterminismInput
): DeNovoDeterminismKey {
  const seed = normalizeDeNovoSeed(input.seed);
  const target = input.targetSymbol.trim().toUpperCase();
  const modality = input.modality.trim().toLowerCase();
  const locale = input.locale.trim().toLowerCase();
  const anchors = (input.anchorSmiles ?? [])
    .map((s) => s.trim())
    .filter(Boolean)
    .sort()
    .join('|');
  const constraintsPart = (input.constraintsKey ?? '').trim();

  const canonical = [
    `ep=${input.endpoint}`,
    `t=${target}`,
    `m=${modality}`,
    `l=${locale}`,
    `s=${seed}`,
    `c=${constraintsPart}`,
    `a=${anchors}`,
  ].join('::');

  const h1 = fnv1aHex(canonical, 0x811c9dc5);
  const h2 = fnv1aHex(canonical + '::v136', 0x9e3779b1);
  const cacheKey = `${input.endpoint}:${target}:${modality}:${locale}:${seed}:${h1}${h2}`;
  const fingerprint = `SEED-${seed} · #${h1}`;

  return { seed, cacheKey, fingerprint };
}

/**
 * Deterministically shuffles/orders a fallback candidate pool using the explicit
 * seed. Keeps seed === DEFAULT_DENOVO_SEED (42) in canonical primary order for
 * clean baseline reproducibility; alternate seeds produce distinct deterministic
 * permutations without ever calling Math.random().
 */
export function selectSeededFallbackPool<T>(items: T[], seed: number): T[] {
  const normalized = normalizeDeNovoSeed(seed);
  const copy = [...items];
  if (normalized === DEFAULT_DENOVO_SEED || copy.length <= 1) {
    return copy;
  }
  const rng = createMulberry32(normalized);
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

/**
 * Computes the next explicit exploration seed deterministically from the current
 * seed so clicking "Roll Seed" never relies on Math.random() and remains auditable.
 */
export function nextExplorationSeed(currentSeed: number): number {
  const s = normalizeDeNovoSeed(currentSeed);
  const next = ((Math.imul(s, 1664525) + 1013904223) >>> 0) % 900_000 + 1000;
  return next === s ? s + 1 : next;
}
