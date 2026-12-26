import { analyzeMolecule, tanimotoSimilarity } from './smiles';
import {
  DEFAULT_DENOVO_SEED,
  selectSeededFallbackPool,
} from './deNovoDeterminism';
import { predictTox21 } from './predictions';
import {
  buildFallbackDeNovoForTarget,
  computeOffTargetSafetyPanel,
  computeSafetyStarRating,
  computeSynthesisFeasibility,
  type DeNovoCandidateInput,
  type DiscoveryModality,
} from './discoveryEngine';
import {
  buildMarkushPatentSearchBrief,
  buildStandardizedExportFilename,
} from './v129ReliabilityEngine';
import type { WetLabMeasurement } from './dmtaEngine';
import type { SavedResearchRun } from './historyService';
import type { CandidateEvaluation, ProteinTarget } from './types';

// ============================================================================
// 1. Bounded LRU + TTL Cache (Server-side & Client-side Bio/Compute Caching)
// ============================================================================

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
  createdAt: number;
}

export interface CacheStatsSnapshot {
  size: number;
  maxEntries: number;
  ttlMs: number;
  hits: number;
  misses: number;
  evictions: number;
  hitRate: number;
}

export class LruTtlCache<T> {
  private readonly store = new Map<string, CacheEntry<T>>();
  private readonly maxEntries: number;
  private readonly ttlMs: number;
  private hits = 0;
  private misses = 0;
  private evictions = 0;

  constructor(options: { maxEntries?: number; ttlMs?: number } = {}) {
    this.maxEntries = Math.max(4, options.maxEntries ?? 128);
    this.ttlMs = Math.max(1_000, options.ttlMs ?? 10 * 60_000);
  }

  get(key: string, now: number = Date.now()): T | undefined {
    const entry = this.store.get(key);
    if (!entry) {
      this.misses += 1;
      return undefined;
    }
    if (now > entry.expiresAt) {
      this.store.delete(key);
      this.misses += 1;
      return undefined;
    }
    this.store.delete(key);
    this.store.set(key, entry);
    this.hits += 1;
    return entry.value;
  }

  set(key: string, value: T, now: number = Date.now(), customTtlMs?: number): void {
    const ttl = customTtlMs !== undefined ? Math.max(500, customTtlMs) : this.ttlMs;
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
        this.evictions += 1;
      }
    }
    this.store.set(key, {
      value,
      createdAt: now,
      expiresAt: now + ttl,
    });
  }

  has(key: string, now: number = Date.now()): boolean {
    const entry = this.store.get(key);
    if (!entry) return false;
    if (now > entry.expiresAt) {
      this.store.delete(key);
      return false;
    }
    return true;
  }

  clear(): void {
    this.store.clear();
  }

  stats(): CacheStatsSnapshot {
    const total = this.hits + this.misses;
    return {
      size: this.store.size,
      maxEntries: this.maxEntries,
      ttlMs: this.ttlMs,
      hits: this.hits,
      misses: this.misses,
      evictions: this.evictions,
      hitRate: total > 0 ? Number((this.hits / total).toFixed(3)) : 0,
    };
  }
}

// ============================================================================
// 2. Medicinal Chemistry Hard Constraints Engine (Scaffold Lock + Property Box)
// ============================================================================

export interface MedChemHardConstraints {
  scaffoldLockSmiles: string;
  scaffoldMinTanimoto: number;
  maxMw: number;
  minLogP: number;
  maxLogP: number;
  maxTpsa: number;
  maxHbd: number;
  avoidPains: boolean;
  avoidHergRisk: boolean;
  avoidReactiveGroups: boolean;
}

export const DEFAULT_MEDCHEM_CONSTRAINTS: Record<DiscoveryModality, MedChemHardConstraints> = {
  oral_fic: {
    scaffoldLockSmiles: '',
    scaffoldMinTanimoto: 0.32,
    maxMw: 480,
    minLogP: 0.8,
    maxLogP: 4.2,
    maxTpsa: 115,
    maxHbd: 4,
    avoidPains: true,
    avoidHergRisk: true,
    avoidReactiveGroups: true,
  },
  cns_bic: {
    scaffoldLockSmiles: '',
    scaffoldMinTanimoto: 0.32,
    maxMw: 420,
    minLogP: 1.4,
    maxLogP: 3.8,
    maxTpsa: 85,
    maxHbd: 2,
    avoidPains: true,
    avoidHergRisk: true,
    avoidReactiveGroups: true,
  },
  selective_kinase: {
    scaffoldLockSmiles: '',
    scaffoldMinTanimoto: 0.32,
    maxMw: 500,
    minLogP: 1.0,
    maxLogP: 4.5,
    maxTpsa: 110,
    maxHbd: 4,
    avoidPains: true,
    avoidHergRisk: true,
    avoidReactiveGroups: true,
  },
};

export interface ConstraintViolationItem {
  code:
    | 'INVALID_SMILES'
    | 'SCAFFOLD_MISMATCH'
    | 'MW_EXCEEDED'
    | 'LOGP_OUT_OF_RANGE'
    | 'TPSA_EXCEEDED'
    | 'HBD_EXCEEDED'
    | 'PAINS_ALERT'
    | 'HERG_ALERT'
    | 'REACTIVE_GROUP';
  labelZh: string;
  labelEn: string;
  actual: string;
  limit: string;
}

export interface ConstraintCheckReport {
  passed: boolean;
  passCount: number;
  totalChecks: number;
  compliancePct: number;
  scaffoldSimilarity: number | null;
  scaffoldMatched: boolean | null;
  hergAlertFlag: boolean;
  painsCount: number;
  violations: ConstraintViolationItem[];
  metrics: {
    mw: number;
    logP: number;
    tpsa: number;
    hbd: number;
    saScore: number;
  } | null;
}

export function sanitizeHardConstraints(
  raw: unknown,
  modality: DiscoveryModality = 'oral_fic'
): MedChemHardConstraints {
  const base = DEFAULT_MEDCHEM_CONSTRAINTS[modality] ?? DEFAULT_MEDCHEM_CONSTRAINTS.oral_fic;
  if (!raw || typeof raw !== 'object') return { ...base };
  const r = raw as Record<string, unknown>;
  const clamp = (val: unknown, min: number, max: number, fallback: number): number => {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  };
  const minLogP = clamp(r.minLogP, -2, 6, base.minLogP);
  const maxLogP = Math.max(minLogP + 0.5, clamp(r.maxLogP, -1, 7, base.maxLogP));
  return {
    scaffoldLockSmiles:
      typeof r.scaffoldLockSmiles === 'string' ? r.scaffoldLockSmiles.trim().slice(0, 220) : '',
    scaffoldMinTanimoto: clamp(r.scaffoldMinTanimoto, 0.15, 0.85, base.scaffoldMinTanimoto),
    maxMw: clamp(r.maxMw, 220, 750, base.maxMw),
    minLogP,
    maxLogP,
    maxTpsa: clamp(r.maxTpsa, 30, 180, base.maxTpsa),
    maxHbd: Math.round(clamp(r.maxHbd, 0, 8, base.maxHbd)),
    avoidPains: typeof r.avoidPains === 'boolean' ? r.avoidPains : base.avoidPains,
    avoidHergRisk: typeof r.avoidHergRisk === 'boolean' ? r.avoidHergRisk : base.avoidHergRisk,
    avoidReactiveGroups:
      typeof r.avoidReactiveGroups === 'boolean'
        ? r.avoidReactiveGroups
        : base.avoidReactiveGroups,
  };
}

export function evaluateMedChemConstraints(
  smiles: string,
  constraints: MedChemHardConstraints
): ConstraintCheckReport {
  const parsed = analyzeMolecule(smiles);
  if (!parsed.success) {
    return {
      passed: false,
      passCount: 0,
      totalChecks: 1,
      compliancePct: 0,
      scaffoldSimilarity: null,
      scaffoldMatched: null,
      hergAlertFlag: false,
      painsCount: 0,
      violations: [
        {
          code: 'INVALID_SMILES',
          labelZh: 'SMILES 化学结构无效',
          labelEn: 'Invalid SMILES structure',
          actual: smiles.slice(0, 32),
          limit: 'RDKit-valid SMILES',
        },
      ],
      metrics: null,
    };
  }

  const d = parsed.descriptors;
  const tox21 = predictTox21(d);
  const sa = computeSynthesisFeasibility(smiles, d);
  const violations: ConstraintViolationItem[] = [];
  let totalChecks = 4; // MW, LogP, TPSA, HBD

  // 1. MW
  if (d.molecularWeight > constraints.maxMw) {
    violations.push({
      code: 'MW_EXCEEDED',
      labelZh: `分子量超限 (${d.molecularWeight.toFixed(0)} > ${constraints.maxMw})`,
      labelEn: `MW exceeded (${d.molecularWeight.toFixed(0)} > ${constraints.maxMw})`,
      actual: `${d.molecularWeight.toFixed(1)} Da`,
      limit: `<= ${constraints.maxMw} Da`,
    });
  }

  // 2. LogP
  if (d.logP < constraints.minLogP || d.logP > constraints.maxLogP) {
    violations.push({
      code: 'LOGP_OUT_OF_RANGE',
      labelZh: `cLogP 越界 (${d.logP.toFixed(2)} 不在 ${constraints.minLogP}~${constraints.maxLogP})`,
      labelEn: `cLogP out of box (${d.logP.toFixed(2)} vs ${constraints.minLogP}-${constraints.maxLogP})`,
      actual: d.logP.toFixed(2),
      limit: `${constraints.minLogP} ~ ${constraints.maxLogP}`,
    });
  }

  // 3. TPSA
  if (d.tpsa > constraints.maxTpsa) {
    violations.push({
      code: 'TPSA_EXCEEDED',
      labelZh: `TPSA 过高 (${d.tpsa.toFixed(0)} > ${constraints.maxTpsa} Å²)`,
      labelEn: `TPSA too high (${d.tpsa.toFixed(0)} > ${constraints.maxTpsa} Å²)`,
      actual: `${d.tpsa.toFixed(1)} Å²`,
      limit: `<= ${constraints.maxTpsa} Å²`,
    });
  }

  // 4. HBD
  if (d.hBondDonors > constraints.maxHbd) {
    violations.push({
      code: 'HBD_EXCEEDED',
      labelZh: `氢键供体超限 (${d.hBondDonors} > ${constraints.maxHbd})`,
      labelEn: `HBD exceeded (${d.hBondDonors} > ${constraints.maxHbd})`,
      actual: String(d.hBondDonors),
      limit: `<= ${constraints.maxHbd}`,
    });
  }

  // 5. Optional Scaffold Lock check
  let scaffoldSimilarity: number | null = null;
  let scaffoldMatched: boolean | null = null;
  if (constraints.scaffoldLockSmiles.trim().length >= 3) {
    const lockParsed = analyzeMolecule(constraints.scaffoldLockSmiles.trim());
    if (lockParsed.success) {
      totalChecks += 1;
      const sim = tanimotoSimilarity(d.morganOnBits, lockParsed.descriptors.morganOnBits);
      scaffoldSimilarity = Number(sim.toFixed(3));
      const canonicalClean = d.canonicalSmiles.toLowerCase();
      const lockClean = lockParsed.descriptors.canonicalSmiles.toLowerCase();
      const matched =
        lockClean.length >= 4 &&
        (canonicalClean.includes(lockClean) || sim >= constraints.scaffoldMinTanimoto);
      scaffoldMatched = matched;
      if (!matched) {
        violations.push({
          code: 'SCAFFOLD_MISMATCH',
          labelZh: `未保持锁定母核 (Tanimoto ${(sim * 100).toFixed(0)}% < ${(constraints.scaffoldMinTanimoto * 100).toFixed(0)}%)`,
          labelEn: `Scaffold lock drift (Tanimoto ${(sim * 100).toFixed(0)}% < ${(constraints.scaffoldMinTanimoto * 100).toFixed(0)}%)`,
          actual: `${(sim * 100).toFixed(0)}%`,
          limit: `>= ${(constraints.scaffoldMinTanimoto * 100).toFixed(0)}%`,
        });
      }
    }
  }

  // 6. PAINS alert check
  const painsAlerts = tox21.structuralAlerts.filter((a) =>
    /PAINS|quinone|rhodanine|catechol|nitro|azo|硝基|醌/i.test(a)
  );
  if (constraints.avoidPains) {
    totalChecks += 1;
    if (painsAlerts.length > 0) {
      violations.push({
        code: 'PAINS_ALERT',
        labelZh: `命中 PAINS 警示基团 (${painsAlerts[0]})`,
        labelEn: `PAINS structural alert (${painsAlerts[0]})`,
        actual: painsAlerts.join(', '),
        limit: '0 PAINS alerts',
      });
    }
  }

  // 7. hERG risk check
  const safetyPanel = computeOffTargetSafetyPanel(smiles, d, tox21);
  const hergItem = safetyPanel.hits.find((item) => item.targetCode === 'hERG');
  const hergAlertFlag = Boolean(hergItem && hergItem.riskBand === 'HIGH');
  if (constraints.avoidHergRisk) {
    totalChecks += 1;
    if (hergAlertFlag) {
      violations.push({
        code: 'HERG_ALERT',
        labelZh: `触发 hERG 心脏毒性风险 (${hergItem?.predictedIc50uM ?? '<10'} µM)`,
        labelEn: `hERG cardiac risk ALERT (${hergItem?.predictedIc50uM ?? '<10'} µM)`,
        actual: `${hergItem?.predictedIc50uM ?? '<10'} µM`,
        limit: 'LOW / MODERATE',
      });
    }
  }

  // 8. Reactive group check
  const reactiveHits = tox21.structuralAlerts.filter((a) =>
    /michael|aldehyde|epoxide|acyl|warhead|thiourea|hydrazine|reactive|迈克尔|醛|环氧/i.test(a)
  );
  if (constraints.avoidReactiveGroups) {
    totalChecks += 1;
    if (reactiveHits.length > 0) {
      violations.push({
        code: 'REACTIVE_GROUP',
        labelZh: `含反应性/共价警示基团 (${reactiveHits[0]})`,
        labelEn: `Reactive motif detected (${reactiveHits[0]})`,
        actual: reactiveHits.join(', '),
        limit: 'No reactive motifs',
      });
    }
  }

  const passCount = Math.max(0, totalChecks - violations.length);
  return {
    passed: violations.length === 0,
    passCount,
    totalChecks,
    compliancePct: Math.round((passCount / Math.max(1, totalChecks)) * 100),
    scaffoldSimilarity,
    scaffoldMatched,
    hergAlertFlag,
    painsCount: painsAlerts.length,
    violations,
    metrics: {
      mw: Number(d.molecularWeight.toFixed(1)),
      logP: Number(d.logP.toFixed(2)),
      tpsa: Number(d.tpsa.toFixed(1)),
      hbd: d.hBondDonors,
      saScore: sa.saScore,
    },
  };
}

export function buildConstraintPromptDirective(constraints: MedChemHardConstraints): string {
  const lines = [
    `STRICT HARD MEDICINAL CHEMISTRY CONSTRAINTS (every candidate MUST satisfy):`,
    `- Molecular Weight <= ${constraints.maxMw} Da`,
    `- cLogP strictly between ${constraints.minLogP} and ${constraints.maxLogP}`,
    `- TPSA <= ${constraints.maxTpsa} Å²`,
    `- Hydrogen Bond Donors (HBD) <= ${constraints.maxHbd}`,
  ];
  if (constraints.scaffoldLockSmiles.trim().length >= 3) {
    lines.push(
      `- SCAFFOLD LOCK: Preserve the core scaffold/ring system of SMILES "${constraints.scaffoldLockSmiles.trim()}" (maintain Tanimoto >= ${constraints.scaffoldMinTanimoto.toFixed(2)}) while decorating R-groups.`
    );
  }
  if (constraints.avoidPains) {
    lines.push(`- ZERO PAINS alerts (no nitroaromatics, rhodanines, catechols, quinones, azo groups).`);
  }
  if (constraints.avoidHergRisk) {
    lines.push(`- LOW hERG RISK: Avoid strongly basic lipophilic tertiary amines and excessive lipophilicity.`);
  }
  if (constraints.avoidReactiveGroups) {
    lines.push(`- ZERO reactive covalent warheads (no acrylamides, aldehydes, epoxides, acyl halides).`);
  }
  return lines.join('\n');
}

function applySafeTerminalDecoration(smiles: string, substituent: string): string | null {
  const trimmed = smiles.trim();
  const candidates = [
    trimmed.replace(/c1ccccc1/, `c1ccc(${substituent})cc1`),
    trimmed.replace(/c1ccncc1/, `c1cc(${substituent})ncc1`),
    trimmed.replace(/C\(=O\)N/, `C(=O)N(${substituent === 'F' ? 'C' : substituent})`),
  ];
  for (const cand of candidates) {
    if (cand !== trimmed && analyzeMolecule(cand).success) {
      return cand;
    }
  }
  return analyzeMolecule(trimmed).success ? trimmed : null;
}

export function buildConstrainedFallbackCandidates(
  targetSymbol: string,
  modality: DiscoveryModality,
  constraints: MedChemHardConstraints,
  seed = DEFAULT_DENOVO_SEED
): Array<DeNovoCandidateInput & { constraintReport: ConstraintCheckReport }> {
  const basePool = selectSeededFallbackPool(
    buildFallbackDeNovoForTarget(targetSymbol, modality),
    seed
  );
  const candidates: DeNovoCandidateInput[] = [...basePool];

  if (constraints.scaffoldLockSmiles.trim().length >= 3) {
    const lockParsed = analyzeMolecule(constraints.scaffoldLockSmiles.trim());
    if (lockParsed.success) {
      const baseSmiles = lockParsed.descriptors.canonicalSmiles;
      const decorations = [
        { suffix: 'F', tag: '氟代代谢阻断' },
        { suffix: 'C', tag: '甲基构象锁定' },
        { suffix: 'OC', tag: '甲氧基溶解度调节' },
      ];
      decorations.forEach((dec, idx) => {
        const candidateSmiles = applySafeTerminalDecoration(baseSmiles, dec.suffix);
        if (candidateSmiles) {
          candidates.unshift({
            name: `${targetSymbol}-Lock-${idx + 1}`,
            smiles: candidateSmiles,
            designRationale: `基于锁定母核的定向 R-基修饰（${dec.tag}），严格保持核心骨架拓扑并满足硬约束窗口。`,
            mechanismHypothesis: `保留母核关键氢键药效团并优化 ${targetSymbol} 口袋填充与理化性质。`,
            scaffoldClass: 'Scaffold-Locked Analog',
            isFallbackTemplate: true,
            generationSource: 'template-fallback',
          });
        }
      });
    }
  }

  return candidates
    .map((c) => ({
      ...c,
      constraintReport: evaluateMedChemConstraints(c.smiles, constraints),
    }))
    .sort((a, b) => {
      if (a.constraintReport.passed !== b.constraintReport.passed) {
        return a.constraintReport.passed ? -1 : 1;
      }
      return b.constraintReport.compliancePct - a.constraintReport.compliancePct;
    })
    .slice(0, 4);
}

// ============================================================================
// 3. DMTA Closed-Loop Wet-Lab Residual Learner & Lineage Evolution Engine
// ============================================================================

export interface WetLabResidualInsight {
  moleculeId: string;
  moleculeName: string;
  smiles: string;
  predictedPic50: number;
  measuredPic50: number;
  residualPic50: number; // measured - predicted (>0 outperformed prediction)
  measuredKiNm: number;
  safetyAlerts: number;
  classification: 'positive_anchor' | 'negative_cliff' | 'aligned';
}

export interface DmtaResidualSummary {
  matchedCount: number;
  meanResidualPic50: number;
  systematicBiasLabelZh: string;
  systematicBiasLabelEn: string;
  positiveAnchors: WetLabResidualInsight[];
  negativeCliffs: WetLabResidualInsight[];
  designDirectivesZh: string[];
  designDirectivesEn: string[];
}

export interface DmtaGenerationNode {
  id: string;
  parentId: string | null;
  generation: number; // 0 = Hit/Parent, 1 = Gen 1, 2 = Gen 2 ...
  name: string;
  smiles: string;
  modificationTagZh: string;
  modificationTagEn: string;
  rationaleZh: string;
  rationaleEn: string;
  estimatedPic50: number;
  deltaPic50: number;
  mpoScore: number;
  deltaMpo: number;
  safetyAlerts: number;
  deltaSafetyAlerts: number;
  safetyStars: number;
  saScore: number;
  deltaSa: number;
  mw: number;
  logP: number;
  tpsa: number;
  sourceMode: 'gemini-live' | 'deterministic-dmta';
  createdAt: string;
}

export function ic50NmToPic50(ic50Nm: number): number {
  const safe = Math.max(0.05, ic50Nm);
  return Number((9 - Math.log10(safe)).toFixed(2));
}

function estimateDryLabPic50(ev: CandidateEvaluation): number {
  // Derive consistent dry-lab baseline pIC50 from compositeScore + QED
  return Number(
    Math.max(5.5, Math.min(8.8, 5.6 + (ev.compositeScore / 100) * 2.5 + ev.descriptors.qedEstimate * 0.45)).toFixed(2)
  );
}

export function analyzeWetLabResiduals(
  evaluations: CandidateEvaluation[],
  measurements: WetLabMeasurement[]
): DmtaResidualSummary {
  const insights: WetLabResidualInsight[] = [];

  for (const m of measurements) {
    if (typeof m.measuredKiNm !== 'number' || !Number.isFinite(m.measuredKiNm) || m.measuredKiNm <= 0) {
      continue;
    }
    const match = evaluations.find((ev) => ev.moleculeId === m.moleculeId);
    if (!match) continue;

    const predictedPic50 = estimateDryLabPic50(match);
    const measuredPic50 = ic50NmToPic50(m.measuredKiNm);
    const residualPic50 = Number((measuredPic50 - predictedPic50).toFixed(2));
    const panel = computeOffTargetSafetyPanel(match.smiles, match.descriptors, match.tox21);
    const safetyAlerts = Math.max(0, 8 - panel.cleanTargetsCount);

    let classification: WetLabResidualInsight['classification'] = 'aligned';
    if (residualPic50 >= 0.3 && safetyAlerts <= 2) {
      classification = 'positive_anchor';
    } else if (residualPic50 <= -0.3 || safetyAlerts >= 4) {
      classification = 'negative_cliff';
    }

    insights.push({
      moleculeId: match.moleculeId,
      moleculeName: match.name,
      smiles: match.smiles,
      predictedPic50,
      measuredPic50,
      residualPic50,
      measuredKiNm: m.measuredKiNm,
      safetyAlerts,
      classification,
    });
  }

  const meanResidual =
    insights.length > 0
      ? Number(
          (insights.reduce((acc, i) => acc + i.residualPic50, 0) / insights.length).toFixed(2)
        )
      : 0;

  const positiveAnchors = insights
    .filter((i) => i.classification === 'positive_anchor')
    .sort((a, b) => b.residualPic50 - a.residualPic50);
  const negativeCliffs = insights
    .filter((i) => i.classification === 'negative_cliff')
    .sort((a, b) => a.residualPic50 - b.residualPic50);

  const systematicBiasLabelZh =
    insights.length === 0
      ? '尚未录入可匹配的湿实验 Ki/IC50 数据（将基于干实验 MPO 与 SafetyScreen 缺陷发起进化）'
      : meanResidual >= 0.25
        ? `干实验保守低估（均值残差 +${meanResidual.toFixed(2)} pIC50），骨架结合效率优于模型预期`
        : meanResidual <= -0.25
          ? `干实验存在乐观高估（均值残差 ${meanResidual.toFixed(2)} pIC50），需收紧脂溶性与脱靶罚分`
          : `预测与实测高度吻合（均值残差 ${meanResidual >= 0 ? '+' : ''}${meanResidual.toFixed(2)} pIC50），可稳步推进微调优化`;

  const systematicBiasLabelEn =
    insights.length === 0
      ? 'No matched wet-lab Ki/IC50 records yet (using dry-lab MPO & SafetyScreen bottlenecks)'
      : meanResidual >= 0.25
        ? `Dry-lab underestimated potency (mean residual +${meanResidual.toFixed(2)} pIC50)`
        : meanResidual <= -0.25
          ? `Dry-lab overestimated potency (mean residual ${meanResidual.toFixed(2)} pIC50); tighten lipophilicity/selectivity`
          : `Model well calibrated (mean residual ${meanResidual >= 0 ? '+' : ''}${meanResidual.toFixed(2)} pIC50)`;

  const designDirectivesZh: string[] = [];
  const designDirectivesEn: string[] = [];

  if (positiveAnchors.length > 0) {
    designDirectivesZh.push(
      `保留正向锚点 ${positiveAnchors[0].moleculeName}（实测 ${positiveAnchors[0].measuredKiNm} nM，超预期 +${positiveAnchors[0].residualPic50}）核心药效团`
    );
    designDirectivesEn.push(
      `Preserve positive anchor ${positiveAnchors[0].moleculeName} (measured ${positiveAnchors[0].measuredKiNm} nM, +${positiveAnchors[0].residualPic50} pIC50 beat)`
    );
  }
  if (negativeCliffs.length > 0) {
    designDirectivesZh.push(
      `规避负向悬崖 ${negativeCliffs[0].moleculeName}（残差 ${negativeCliffs[0].residualPic50} / ${negativeCliffs[0].safetyAlerts} 项脱靶告警）的高脂溶/碱性片段`
    );
    designDirectivesEn.push(
      `Avoid negative cliff ${negativeCliffs[0].moleculeName} (residual ${negativeCliffs[0].residualPic50}, ${negativeCliffs[0].safetyAlerts} off-target ALERTs)`
    );
  }
  if (designDirectivesZh.length === 0) {
    designDirectivesZh.push('优先降低 cLogP 0.4–0.8 单位并引入极性杂环/代谢阻断氟原子以扩大 SafetyScreen 安全边际');
    designDirectivesEn.push('Lower cLogP by 0.4-0.8 units and introduce polar heterocycles / metabolic fluorine to widen SafetyScreen margin');
  }

  return {
    matchedCount: insights.length,
    meanResidualPic50: meanResidual,
    systematicBiasLabelZh,
    systematicBiasLabelEn,
    positiveAnchors,
    negativeCliffs,
    designDirectivesZh,
    designDirectivesEn,
  };
}

export function buildRootDmtaNode(ev: CandidateEvaluation): DmtaGenerationNode {
  const panel = computeOffTargetSafetyPanel(ev.smiles, ev.descriptors, ev.tox21);
  const star = computeSafetyStarRating(panel);
  const sa = computeSynthesisFeasibility(ev.smiles, ev.descriptors);
  return {
    id: `dmta-root-${ev.moleculeId}`,
    parentId: null,
    generation: 0,
    name: ev.name,
    smiles: ev.smiles,
    modificationTagZh: '起点母体 (Hit / Lead)',
    modificationTagEn: 'Parent Seed (Hit / Lead)',
    rationaleZh: '当前湿实验校准与 DMTA 闭环进化的起点基准分子。',
    rationaleEn: 'Baseline parent molecule initiating closed-loop DMTA evolution.',
    estimatedPic50: estimateDryLabPic50(ev),
    deltaPic50: 0,
    mpoScore: Number(ev.compositeScore.toFixed(1)),
    deltaMpo: 0,
    safetyAlerts: star.alertCount,
    deltaSafetyAlerts: 0,
    safetyStars: star.stars,
    saScore: sa.saScore,
    deltaSa: 0,
    mw: Number(ev.descriptors.molecularWeight.toFixed(1)),
    logP: Number(ev.descriptors.logP.toFixed(2)),
    tpsa: Number(ev.descriptors.tpsa.toFixed(1)),
    sourceMode: 'deterministic-dmta',
    createdAt: new Date().toISOString(),
  };
}

interface DmtaTransformTemplate {
  suffix: string;
  tagZh: string;
  tagEn: string;
  rationaleZh: string;
  rationaleEn: string;
  transform: (smiles: string) => string[];
  pic50Bonus: number;
}

const DMTA_TRANSFORMS: DmtaTransformTemplate[] = [
  {
    suffix: 'F-Block',
    tagZh: '芳环氟代阻断 + 降脂溶',
    tagEn: 'Aryl-F Metabolic Block',
    rationaleZh: '基于湿实验残差反馈，在易代谢芳环引入氟原子或吡啶氮，压低 CYP3A4/hERG 脱靶风险并维持口袋结合力。',
    rationaleEn: 'Introduces metabolic fluorine / pyridine nitrogen to suppress CYP/hERG alerts while keeping pocket binding.',
    transform: (s) => [
      s.replace(/c1ccccc1/, 'c1cc(F)cnc1'),
      s.replace(/c1ccc\(Cl\)cc1/, 'c1ccc(F)nc1'),
      s.replace(/c1ccc\(C\)cc1/, 'c1ccc(F)cc1'),
      s.replace(/CC\(C\)/, 'CC(F)'),
    ],
    pic50Bonus: 0.28,
  },
  {
    suffix: 'Polar-N',
    tagZh: '极性杂环替换 (降 cLogP)',
    tagEn: 'Polar Heterocycle Swap',
    rationaleZh: '针对高 cLogP 与脱靶警示悬崖，以吡啶/吗啉/氧杂环替换疏水苯基，提升溶解度与 SafetyScreen 星级。',
    rationaleEn: 'Replaces lipophilic phenyl with polar heterocycle to lower cLogP and improve SafetyScreen stars.',
    transform: (s) => [
      s.replace(/c1ccccc1/, 'c1ccncc1'),
      s.replace(/N1CCCCC1/, 'N1CCOCC1'),
      s.replace(/C1CCCCC1/, 'C1CCOCC1'),
      s.replace(/CCCC/, 'CCOC'),
    ],
    pic50Bonus: 0.19,
  },
  {
    suffix: 'Fsp3-Lock',
    tagZh: 'Fsp3 构象锁定 (提选择性)',
    tagEn: 'Fsp3 Conformational Lock',
    rationaleZh: '引入环丙基/氧杂环丁烷等三维饱和片段，降低芳香平面性并扩大对同源靶点的选择性窗口。',
    rationaleEn: 'Adds 3D saturated cyclopropyl/oxetane motif to reduce aromatic flatness and improve selectivity.',
    transform: (s) => [
      s.replace(/C\(=O\)NC/, 'C(=O)NC1CC1'),
      s.replace(/OC\b/, 'OC1COC1'),
      s.replace(/c1ccc\(/, 'c1ncc('),
      s.replace(/Cl/, 'C#N'),
    ],
    pic50Bonus: 0.34,
  },
];

export function generateDeterministicDmtaNextGen(
  parentNode: DmtaGenerationNode,
  residuals: DmtaResidualSummary,
  targetSymbol: string,
  nextGeneration: number
): DmtaGenerationNode[] {
  const results: DmtaGenerationNode[] = [];
  const seen = new Set<string>([parentNode.smiles]);
  const biasShift = Math.max(-0.35, Math.min(0.45, residuals.meanResidualPic50 * 0.5));

  const safeFallbackPool = [
    'Fc1ccc(NC(=O)c2ccnc(N3CCOCC3)c2)cc1',
    'Cc1nc(NC(=O)C2CC2)cc(N2CCOCC2)n1',
    'N#Cc1ccc(C(=O)NC2CCC(O)CC2)cn1',
    'COc1ncc(C(=O)Nc2ccc(F)cn2)cc1C',
  ];

  DMTA_TRANSFORMS.forEach((tpl, idx) => {
    let chosenSmiles: string | null = null;
    for (const candidate of tpl.transform(parentNode.smiles)) {
      if (candidate !== parentNode.smiles && !seen.has(candidate) && analyzeMolecule(candidate).success) {
        chosenSmiles = candidate;
        break;
      }
    }
    if (!chosenSmiles) {
      const fb = safeFallbackPool[(idx + nextGeneration) % safeFallbackPool.length];
      if (!seen.has(fb) && analyzeMolecule(fb).success) {
        chosenSmiles = fb;
      }
    }
    if (!chosenSmiles) return;

    const parsed = analyzeMolecule(chosenSmiles);
    if (!parsed.success) return;
    seen.add(chosenSmiles);

    const d = parsed.descriptors;
    const tox21 = predictTox21(d);
    const panel = computeOffTargetSafetyPanel(chosenSmiles, d, tox21);
    const star = computeSafetyStarRating(panel);
    const sa = computeSynthesisFeasibility(chosenSmiles, d);

    const estPic50 = Number(
      Math.max(5.5, Math.min(9.6, parentNode.estimatedPic50 + tpl.pic50Bonus + biasShift)).toFixed(2)
    );
    const deltaSafetyAlerts = star.alertCount - parentNode.safetyAlerts;
    const mpoGain =
      (deltaSafetyAlerts < 0 ? Math.abs(deltaSafetyAlerts) * 4.2 : -deltaSafetyAlerts * 2.5) +
      (estPic50 - parentNode.estimatedPic50) * 6.5 +
      (d.logP < parentNode.logP ? 2.1 : -0.6);
    const nextMpo = Number(Math.max(35, Math.min(96, parentNode.mpoScore + mpoGain)).toFixed(1));

    results.push({
      id: `dmta-g${nextGeneration}-${idx + 1}-${Date.now().toString(36)}`,
      parentId: parentNode.id,
      generation: nextGeneration,
      name: `${targetSymbol}-G${nextGeneration}-${tpl.suffix}`,
      smiles: d.canonicalSmiles,
      modificationTagZh: tpl.tagZh,
      modificationTagEn: tpl.tagEn,
      rationaleZh: tpl.rationaleZh,
      rationaleEn: tpl.rationaleEn,
      estimatedPic50: estPic50,
      deltaPic50: Number((estPic50 - parentNode.estimatedPic50).toFixed(2)),
      mpoScore: nextMpo,
      deltaMpo: Number((nextMpo - parentNode.mpoScore).toFixed(1)),
      safetyAlerts: star.alertCount,
      deltaSafetyAlerts,
      safetyStars: star.stars,
      saScore: sa.saScore,
      deltaSa: Number((sa.saScore - parentNode.saScore).toFixed(2)),
      mw: Number(d.molecularWeight.toFixed(1)),
      logP: Number(d.logP.toFixed(2)),
      tpsa: Number(d.tpsa.toFixed(1)),
      sourceMode: 'deterministic-dmta',
      createdAt: new Date().toISOString(),
    });
  });

  return results;
}

// ============================================================================
// 4. Bio-Anchoring Types + Cross-Program Portfolio Decision Cockpit & Review Pack
// ============================================================================

export interface BioAnchorLigand {
  chemblId: string;
  name: string;
  smiles: string;
  pchemblValue: number | null;
  standardType: string;
  standardValueNm: number | null;
  maxPhase: number;
}

export interface BioAnchorTrial {
  nctId: string;
  title: string;
  phase: string;
  status: string;
  sponsor: string;
  terminationSignal: boolean;
}

export interface BioAnchorPaper {
  pmid: string;
  title: string;
  journal: string;
  year: string;
}

export interface BioAnchorBundle {
  targetSymbol: string;
  sourceMode: 'live-api' | 'hybrid-cached' | 'curated-fallback';
  cacheHit: boolean;
  fetchedAt: string;
  ligands: BioAnchorLigand[];
  trials: BioAnchorTrial[];
  papers: BioAnchorPaper[];
  clinicalRiskSignalZh: string;
  clinicalRiskSignalEn: string;
}

export type PortfolioGovernanceStatus = 'PENDING' | 'GO' | 'NEED_WETLAB' | 'NO_GO';

export interface PortfolioProgramScorecard {
  runId: string;
  targetSymbol: string;
  targetName: string;
  leadName: string;
  leadSmiles: string;
  savedAt: string;
  druggabilityScore: number; // 0-100 (X-axis)
  safetyMarginScore: number; // 0-100 (Y-axis)
  ftoNoveltyScore: number; // 0-100 (bubble size)
  predictedFihDoseMg: number;
  safetyAlerts: number;
  safetyStars: number;
  mpoScore: number;
  compositeDecisionIndex: number; // 0-100
  quadrant: 'STAR_ADVANCE' | 'SAFETY_FIX' | 'FTO_OR_TARGET_RISK' | 'DEPRIORITIZE';
  governanceStatus: PortfolioGovernanceStatus;
  reviewerNote: string;
}

export function buildPortfolioScorecardFromRun(
  run: SavedResearchRun,
  overrideStatus?: PortfolioGovernanceStatus,
  overrideNote?: string
): PortfolioProgramScorecard {
  const lead = run.candidates[0];
  const smiles = lead?.smiles ?? 'Cc1cc(C(=O)NC2Cc3ccc(F)cc3OCC2=O)no1';
  const parsed = analyzeMolecule(smiles);

  let safetyAlerts = 2;
  let safetyStars = 4;
  const mpoScore = Number((run.topCandidateScore ?? 72).toFixed(1));
  let ftoNoveltyScore = 76;
  let predictedFihDoseMg = 65;

  if (parsed.success) {
    const d = parsed.descriptors;
    const tox21 = predictTox21(d);
    const panel = computeOffTargetSafetyPanel(smiles, d, tox21);
    const star = computeSafetyStarRating(panel);
    safetyAlerts = star.alertCount;
    safetyStars = star.stars;
    const potencyProxy = Math.max(5.5, Math.min(9.0, 6.2 + mpoScore / 35));
    predictedFihDoseMg = Math.round(
      Math.max(
        8,
        Math.min(
          480,
          Math.pow(10, 8.3 - potencyProxy) *
            (1 + Math.max(0, d.logP - 2.5) * 0.25) *
            (d.molecularWeight / 380)
        )
      )
    );
    ftoNoveltyScore = Math.round(
      Math.max(42, Math.min(96, 58 + d.fractionCsp3 * 35 + Math.min(18, d.ringCount * 4)))
    );
  }

  const safetyMarginScore = Math.round(Math.max(15, Math.min(98, 96 - safetyAlerts * 13)));
  const druggabilityScore = Math.round(
    Math.max(
      30,
      Math.min(96, mpoScore * 0.72 + (predictedFihDoseMg <= 100 ? 22 : predictedFihDoseMg <= 200 ? 14 : 6))
    )
  );
  const compositeDecisionIndex = Number(
    (
      druggabilityScore * 0.34 +
      safetyMarginScore * 0.36 +
      ftoNoveltyScore * 0.18 +
      (predictedFihDoseMg <= 80 ? 12 : predictedFihDoseMg <= 160 ? 8 : 3)
    ).toFixed(1)
  );

  let quadrant: PortfolioProgramScorecard['quadrant'] = 'DEPRIORITIZE';
  if (druggabilityScore >= 68 && safetyMarginScore >= 68) {
    quadrant = 'STAR_ADVANCE';
  } else if (druggabilityScore >= 68 && safetyMarginScore < 68) {
    quadrant = 'SAFETY_FIX';
  } else if (druggabilityScore < 68 && safetyMarginScore >= 68) {
    quadrant = 'FTO_OR_TARGET_RISK';
  }

  const mappedStatus: PortfolioGovernanceStatus =
    overrideStatus ??
    (run.governanceDecision === 'GO'
      ? 'GO'
      : run.governanceDecision === 'KILL'
        ? 'NO_GO'
        : run.governanceDecision === 'HOLD'
          ? 'NEED_WETLAB'
          : 'PENDING');

  return {
    runId: run.id,
    targetSymbol: run.targetSymbol || 'TARGET',
    targetName: run.targetName || run.targetSymbol || 'Unknown Target',
    leadName: lead?.name ?? run.topCandidateName ?? `${run.targetSymbol}-Lead-1`,
    leadSmiles: smiles,
    savedAt: run.updatedAtIso || run.createdAtIso,
    druggabilityScore,
    safetyMarginScore,
    ftoNoveltyScore,
    predictedFihDoseMg,
    safetyAlerts,
    safetyStars,
    mpoScore,
    compositeDecisionIndex,
    quadrant,
    governanceStatus: mappedStatus,
    reviewerNote: overrideNote ?? run.reviewNote ?? run.decisionRationale ?? '',
  };
}

export function rankPortfolioScorecards(
  cards: PortfolioProgramScorecard[]
): PortfolioProgramScorecard[] {
  return [...cards].sort((a, b) => b.compositeDecisionIndex - a.compositeDecisionIndex);
}

export function buildStandardizedReviewPack(params: {
  cards: PortfolioProgramScorecard[];
  appVersion: string;
  modelProvenance?: string;
}): {
  baseFilename: string;
  markdownFilename: string;
  jsonFilename: string;
  markdownContent: string;
  jsonPayload: Record<string, unknown>;
} {
  const ranked = rankPortfolioScorecards(params.cards);
  const top = ranked[0];
  const targetTag =
    ranked.length === 1
      ? top?.targetSymbol ?? 'PORTFOLIO'
      : `${top?.targetSymbol ?? 'MULTI'}_x${ranked.length}`;
  const baseFilename = buildStandardizedExportFilename(targetTag, 'Portfolio_ReviewPack', 'md').replace(
    /\.md$/,
    ''
  );
  const generatedAt = new Date().toISOString();

  const syntheticTarget: ProteinTarget = {
    targetId: top?.targetSymbol ?? 'PORTFOLIO',
    symbol: top?.targetSymbol ?? 'PORTFOLIO',
    name: top?.targetName ?? 'Multi-Program Portfolio Target',
    diseaseArea: 'Portfolio Go/No-Go Review',
    uniprotId: 'N/A',
    pdbId: 'N/A',
    structureSource: 'AlphaFold DB v4',
    resolutionAngstrom: null,
    pLddtScore: 86,
    sequenceLength: 450,
    sequencePreview: 'M...',
    bindingPocketNote: 'Portfolio candidate binding site',
    pathway: 'Targeted Small Molecule',
  };

  const markushBrief = top
    ? buildMarkushPatentSearchBrief({
        target: syntheticTarget,
        moleculeName: top.leadName,
        smiles: top.leadSmiles,
        maxTanimoto: Number(((100 - top.ftoNoveltyScore) / 100).toFixed(2)),
        nearestDrug: 'Public Reference Benchmark',
      })
    : '';

  const tableRows = ranked
    .map(
      (c, i) =>
        `| #${i + 1} | **${c.targetSymbol}** | ${c.leadName} | ${c.compositeDecisionIndex} | ${c.druggabilityScore} | ${c.safetyMarginScore} (${c.safetyAlerts}/8 ALERT, ${c.safetyStars}★) | ${c.ftoNoveltyScore} | ${c.predictedFihDoseMg} mg | ${c.governanceStatus} |`
    )
    .join('\n');

  const markdownContent = [
    `# 药物研发多项目立项评审包 (Portfolio Go/No-Go Review Pack)`,
    ``,
    `## 1. 可复现清单 (Reproducibility Manifest)`,
    `- **平台版本**: ${params.appVersion}`,
    `- **模型与引擎版本**: ${params.modelProvenance ?? 'Deterministic MedChem + SafetyScreen-8 + Gemini 4'}`,
    `- **生成时间戳**: ${generatedAt}`,
    `- **纳入评审管线数**: ${ranked.length}`,
    `- **命名规范**: \`${baseFilename}\``,
    ``,
    `## 2. 跨项目四维组合对比矩阵 (Druggability × Safety × FTO × FIH)`,
    `| 排名 | 靶点 | 头号分子 | 综合指数 | 成药性 | 安全边际 (SafetyScreen-8) | FTO 新颖性 | 预测 FIH 剂量 | 评审状态 |`,
    `| --- | --- | --- | --- | --- | --- | --- | --- | --- |`,
    tableRows,
    ``,
    `## 3. 首选管线首轮湿实验验证设计卡 (${top?.targetSymbol ?? 'N/A'} / ${top?.leadName ?? 'N/A'})`,
    `- **SMILES**: \`${top?.leadSmiles ?? 'N/A'}\``,
    `- **一级生化实验**: 重组蛋白 ${top?.targetSymbol ?? 'Target'} 10-点剂量响应 IC50（三复孔，附临床阳性对照 + DMSO 阴性对照）。`,
    `- **早期安全与 ADMET 闸口**: hERG 膜片钳 + CYP3A4/2D6 抑制 + 肝微粒体稳定性（人/鼠）+ 热力学溶解度（pH 7.4）。`,
    `- **Go/No-Go 推进门槛**: 生化 IC50 < 100 nM、hERG IC50 > 10 µM（安全窗 > 100×）、人肝微粒体 T1/2 > 45 min。`,
    ``,
    `## 4. Markush 专利检索需求书（非专利新颖性结论）`,
    `> 免责声明：本平台 FTO 评分仅反映基于公开参考集的 Tanimoto 二维结构相似度，不构成正式法律自由实施（FTO）或专利新颖性结论。`,
    ``,
    markushBrief,
  ].join('\n');

  const jsonPayload = {
    schemaVersion: 'v1.32-review-pack',
    baseFilename,
    reproducibilityManifest: {
      appVersion: params.appVersion,
      modelProvenance: params.modelProvenance ?? 'Deterministic MedChem + SafetyScreen-8 + Gemini 4',
      generatedAt,
      programCount: ranked.length,
    },
    rankedPrograms: ranked,
    wetLabFirstRoundCard: top
      ? {
          targetSymbol: top.targetSymbol,
          leadName: top.leadName,
          smiles: top.leadSmiles,
          primaryAssay: `${top.targetSymbol} 10-pt IC50 biochemical assay (n=3, positive + DMSO controls)`,
          safetyGate: 'hERG patch-clamp + CYP3A4/2D6 + HLM stability + kinetic solubility',
          goThreshold: 'IC50 < 100 nM, hERG > 10 uM, HLM T1/2 > 45 min',
        }
      : null,
    markushPatentBrief: markushBrief,
  };

  return {
    baseFilename,
    markdownFilename: `${baseFilename}.md`,
    jsonFilename: `${baseFilename}.json`,
    markdownContent,
    jsonPayload,
  };
}
