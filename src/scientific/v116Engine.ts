import { analyzeMolecule, tanimotoSimilarity } from './smiles';
import { evaluateAndRankCandidates } from './predictions';
import { SCIENTIFIC_RAG_CORPUS } from './datasets';
import { computeSafetyPharmacology } from './preclinicalEngine';
import { computeHumanDoseAndTi } from './clinicalDoseAndSketcher';
import { computePkaAndLogDProfile } from './pkaAllometryAndRateLimit';
import { computeSynthesisAndPains } from './dmtaEngine';
import {
  applySarTransformAndCompare,
  evaluateBcsAndFormulation,
  SAR_RGROUP_TRANSFORMS,
  type BcsClass,
} from './v115Engine';
import type { CandidateEvaluation, ProteinTarget } from './types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round(v: number, digits = 2): number {
  const f = 10 ** digits;
  return Math.round(v * f) / f;
}

// ============================================================================
// 1. Live Patent Novelty & Freedom-to-Operate (FTO) Scanner + De-Collision Hop
// ============================================================================

export type FtoRiskTier = 'GREEN_LIGHT' | 'NEAR_NEIGHBOR' | 'HIGH_COLLISION';

export interface FtoNeighborHit {
  cid: number | null;
  name: string;
  formula: string;
  molecularWeight: number;
  smiles: string;
  tanimoto: number;
  source: 'PubChem Live' | 'Approved Drug Reference';
  pubchemUrl: string | null;
  iupacName: string;
}

export interface FtoDeCollisionSuggestion {
  transformId: string;
  strategyLabel: string;
  rationale: string;
  name: string;
  smiles: string;
  tanimotoToParent: number;
  tanimotoToNearestPriorArt: number;
  collisionDropPct: number;
  mpoScore: number;
  deltaMpo: number;
  newFtoTier: FtoRiskTier;
}

export interface FtoScanReport {
  queryName: string;
  querySmiles: string;
  sourceMode: 'pubchem-live' | 'local-fallback';
  scannedAtIso: string;
  thresholdPct: number;
  maxTanimoto: number;
  noveltyPct: number;
  riskTier: FtoRiskTier;
  summaryHeadline: string;
  neighbors: FtoNeighborHit[];
  deCollisionHops: FtoDeCollisionSuggestion[];
  fallbackNotice: string | null;
}

const LOCAL_PATENT_REFERENCE_SET: Array<{
  cid: number;
  name: string;
  smiles: string;
}> = [
  { cid: 2244, name: 'Aspirin (Acetylsalicylic Acid)', smiles: 'CC(=O)OC1=CC=CC=C1C(=O)O' },
  { cid: 176870, name: 'Erlotinib (Tarceva)', smiles: 'COCCOc1cc2ncnc(Nc3cccc(C#C)c3)c2cc1OCCOC' },
  { cid: 71496458, name: 'Osimertinib (Tagrisso)', smiles: 'COc1cc(N(C)CCN(C)C)c(NC(=O)C=C)cc1Nc2nccc(n2)c3cn(C)c4ccccc34' },
  { cid: 137278711, name: 'Sotorasib (Lumakras)', smiles: 'C=CC(=O)N1CCN(c2nc(=O)n(c3c(C)ccnc3C(C)C)c4nc(c5c(F)cccc5O)c(F)cc24)CC1C' },
  { cid: 42611257, name: 'Vemurafenib (Zelboraf)', smiles: 'CCCS(=O)(=O)Nc1ccc(F)c(C(=O)c2c[nH]c3ncc(c4ccc(Cl)cc4)cc23)c1F' },
  { cid: 23725625, name: 'Olaparib (Lynparza)', smiles: 'O=C(c1cc(Cc2n[nH]c(=O)c3ccccc23)ccc1F)N4CCN(C(=O)C5CC5)CC4' },
  { cid: 4091, name: 'Metformin', smiles: 'CN(C)C(=N)NC(=N)N' },
  { cid: 4369359, name: 'Sitagliptin (Januvia)', smiles: 'N[C@@H](CC(=O)N1CCn2c(nnc2C(F)(F)F)C1)Cc3cc(F)c(F)cc3F' },
  { cid: 444795, name: 'Piragliatin (RO4389620)', smiles: 'CS(=O)(=O)c1ccc(cc1Cl)[C@@H](C[C@H]2CCC(=O)C2)C(=O)Nc3cnccn3' },
  { cid: 71522699, name: 'Dorzagliatin (HMS5552)', smiles: 'CC(C)C[C@@H](C(=O)NC1=NN(C=C1)C[C@H](CO)O)N2CC(=CC2=O)OC3=CC=CC=C3Cl' },
  { cid: 216239, name: 'Sorafenib (Nexavar)', smiles: 'CNC(=O)c1cc(Oc2ccc(NC(=O)Nc3ccc(Cl)c(C(F)(F)F)c3)cc2)ccn1' },
  { cid: 123631, name: 'Gefitinib (Iressa)', smiles: 'COc1cc2ncnc(Nc3ccc(F)c(Cl)c3)c2cc1OCCCN1CCOCC1' },
  { cid: 2519, name: 'Caffeine', smiles: 'CN1C=NC2=C1C(=O)N(C(=O)N2C)C' },
  { cid: 3152, name: 'Donepezil (Aricept)', smiles: 'COc1cc2c(cc1OC)C(=O)C(CC3CCN(Cc4ccccc4)CC3)C2' },
];

export function classifyFtoRiskTier(maxTanimoto: number): FtoRiskTier {
  if (maxTanimoto >= 0.85) return 'HIGH_COLLISION';
  if (maxTanimoto >= 0.7) return 'NEAR_NEIGHBOR';
  return 'GREEN_LIGHT';
}

export interface RawPubChemSimilarityHit {
  cid: number;
  smiles: string;
  formula?: string;
  molecularWeight?: number;
  iupacName?: string;
  synonym?: string;
}

export function evaluateFtoNoveltyFromHits(params: {
  queryName: string;
  querySmiles: string;
  target: ProteinTarget;
  livePubChemHits: RawPubChemSimilarityHit[];
  sourceMode: 'pubchem-live' | 'local-fallback';
  thresholdPct?: number;
  fallbackNotice?: string | null;
}): FtoScanReport {
  const thresholdPct = clamp(Math.round(params.thresholdPct ?? 80), 70, 98);
  const parsedQuery = analyzeMolecule(params.querySmiles, { name: params.queryName });
  const queryBits = parsedQuery.success ? parsedQuery.descriptors.morganOnBits : [];
  const canonicalQuery = parsedQuery.success
    ? parsedQuery.descriptors.canonicalSmiles
    : params.querySmiles.trim();

  const neighborMap = new Map<string, FtoNeighborHit>();

  // 1. Score live PubChem hits with deterministic Morgan Tanimoto
  for (const hit of params.livePubChemHits) {
    if (!hit.smiles || typeof hit.cid !== 'number' || !Number.isInteger(hit.cid) || hit.cid <= 0) {
      continue;
    }
    const parsedHit = analyzeMolecule(hit.smiles);
    if (!parsedHit.success) continue;
    const sim = round(tanimotoSimilarity(queryBits, parsedHit.descriptors.morganOnBits), 3);
    const key = `CID-${hit.cid}`;
    neighborMap.set(key, {
      cid: hit.cid,
      name: hit.synonym?.trim() || `PubChem CID ${hit.cid}`,
      formula: hit.formula || parsedHit.descriptors.formula,
      molecularWeight: round(
        typeof hit.molecularWeight === 'number' && Number.isFinite(hit.molecularWeight)
          ? hit.molecularWeight
          : parsedHit.descriptors.molecularWeight,
        1
      ),
      smiles: parsedHit.descriptors.canonicalSmiles,
      tanimoto: sim,
      source: 'PubChem Live',
      pubchemUrl: `https://pubchem.ncbi.nlm.nih.gov/compound/${hit.cid}`,
      iupacName: (hit.iupacName || '').slice(0, 140),
    });
  }

  // 2. Always cross-check against curated approved drugs reference set
  for (const ref of LOCAL_PATENT_REFERENCE_SET) {
    const key = `CID-${ref.cid}`;
    if (neighborMap.has(key)) continue;
    const parsedRef = analyzeMolecule(ref.smiles);
    if (!parsedRef.success) continue;
    const sim = round(tanimotoSimilarity(queryBits, parsedRef.descriptors.morganOnBits), 3);
    if (sim >= 0.35 || params.sourceMode === 'local-fallback') {
      neighborMap.set(key, {
        cid: ref.cid,
        name: ref.name,
        formula: parsedRef.descriptors.formula,
        molecularWeight: round(parsedRef.descriptors.molecularWeight, 1),
        smiles: parsedRef.descriptors.canonicalSmiles,
        tanimoto: sim,
        source: 'Approved Drug Reference',
        pubchemUrl: `https://pubchem.ncbi.nlm.nih.gov/compound/${ref.cid}`,
        iupacName: ref.name,
      });
    }
  }

  const neighbors = Array.from(neighborMap.values())
    .sort((a, b) => b.tanimoto - a.tanimoto)
    .slice(0, 8);

  const topNeighbor = neighbors[0] ?? null;
  const maxTanimoto = topNeighbor ? topNeighbor.tanimoto : 0.25;
  const noveltyPct = Math.round(clamp((1 - maxTanimoto) * 100, 0, 100));
  const riskTier = classifyFtoRiskTier(maxTanimoto);

  // 3. Build De-Collision Scaffold Hop Suggestions
  const topNeighborParsed = topNeighbor ? analyzeMolecule(topNeighbor.smiles) : null;
  const topNeighborBits = topNeighborParsed?.success
    ? topNeighborParsed.descriptors.morganOnBits
    : queryBits;

  const hopCandidates: FtoDeCollisionSuggestion[] = [];
  const seenSmiles = new Set<string>([canonicalQuery]);

  for (const tf of SAR_RGROUP_TRANSFORMS) {
    const comp = applySarTransformAndCompare(
      canonicalQuery,
      params.queryName,
      tf.id,
      params.target
    );
    if (!comp || seenSmiles.has(comp.modified.smiles)) continue;
    seenSmiles.add(comp.modified.smiles);
    const modParsed = analyzeMolecule(comp.modified.smiles);
    if (!modParsed.success) continue;
    const simToPriorArt = round(
      tanimotoSimilarity(modParsed.descriptors.morganOnBits, topNeighborBits),
      3
    );
    const dropPct = Math.round((maxTanimoto - simToPriorArt) * 100);
    hopCandidates.push({
      transformId: tf.id,
      strategyLabel: tf.shortLabel,
      rationale: tf.medChemGoal,
      name: `${params.queryName.replace(/\s*\[.*\]$/, '')} [FTO-Hop ${tf.shortLabel}]`,
      smiles: comp.modified.smiles,
      tanimotoToParent: comp.tanimotoToParent,
      tanimotoToNearestPriorArt: simToPriorArt,
      collisionDropPct: dropPct,
      mpoScore: comp.modified.mpoScore,
      deltaMpo: comp.deltaMpo,
      newFtoTier: classifyFtoRiskTier(simToPriorArt),
    });
  }

  // Rank hops by largest prior-art collision drop + MPO preservation
  hopCandidates.sort(
    (a, b) =>
      b.collisionDropPct * 1.4 + b.mpoScore * 0.45 - (a.collisionDropPct * 1.4 + a.mpoScore * 0.45)
  );

  const summaryHeadline =
    riskTier === 'HIGH_COLLISION'
      ? `High prior-art overlap detected (Tanimoto ${maxTanimoto.toFixed(2)} vs ${topNeighbor?.name ?? 'known compound'}). Scaffold hop recommended before IP filing.`
      : riskTier === 'NEAR_NEIGHBOR'
        ? `Analog-space neighbor detected (Tanimoto ${maxTanimoto.toFixed(2)} vs ${topNeighbor?.name ?? 'prior art'}). Verify Markush claims & consider bioisosteric hop.`
        : `Clear chemical novelty space (Max Tanimoto ${maxTanimoto.toFixed(2)}, Novelty ${noveltyPct}%). Favorable FTO posture for composition-of-matter claims.`;

  return {
    queryName: params.queryName,
    querySmiles: canonicalQuery,
    sourceMode: params.sourceMode,
    scannedAtIso: new Date().toISOString(),
    thresholdPct,
    maxTanimoto,
    noveltyPct,
    riskTier,
    summaryHeadline,
    neighbors,
    deCollisionHops: hopCandidates.slice(0, 3),
    fallbackNotice: params.fallbackNotice ?? null,
  };
}

// ============================================================================
// 2. Phase I Clinical Dose Escalation & PopPK Monte Carlo Simulator (MABEL -> RP2D)
// ============================================================================

export type EscalationDesignType = 'BOIN' | '3+3';

export interface PopPkCurvePoint {
  hour: number;
  p5Nm: number;
  p50Nm: number;
  p95Nm: number;
  cypPmMedianNm: number;
}

export interface Phase1CohortResult {
  cohortIndex: number;
  label: string;
  doseMgQd: number;
  plannedSubjects: number;
  medianCmaxNm: number;
  p95CmaxNm: number;
  auc24NgHml: number;
  targetIc90CoveragePct: number; // % of virtual subjects achieving >=12h above IC90
  dltRiskPct: number; // % predicted Grade >=3 DLT (QTc/DILI/off-target)
  boinDecision: 'ESCALATE' | 'STAY_RP2D' | 'DE_ESCALATE';
  isRecommendedRp2d: boolean;
}

export interface CdxBiomarkerPlan {
  companionDiagnostic: string;
  pdBiomarker: string;
  patientStratification: string;
  cypGenotypeGuidance: string;
}

export interface PopPkPhase1Report {
  candidateName: string;
  targetSymbol: string;
  designType: EscalationDesignType;
  virtualSubjectsCount: number;
  includeCypPmSubgroup: boolean;
  cypPmPrevalencePct: number;
  cypPmExposureFold: number;
  targetIc90Nm: number;
  dltThresholdCmaxNm: number;
  mabelStartDoseMg: number;
  recommendedRp2dMg: number;
  estimatedMtdMg: number;
  therapeuticWindowFold: number;
  pkCurveAtRp2d: PopPkCurvePoint[];
  cohorts: Phase1CohortResult[];
  cdxPlan: CdxBiomarkerPlan;
}

function deterministicHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleStandardNormal(rng: () => number): number {
  const u1 = Math.max(1e-7, rng());
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = clamp((p / 100) * (sorted.length - 1), 0, sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

function buildCdxPlanForTarget(
  target: ProteinTarget,
  cypPmFold: number,
  cypDominantIsoform: string
): CdxBiomarkerPlan {
  const sym = target.symbol.toUpperCase();
  const text = `${sym} ${target.diseaseArea} ${target.pathway}`.toLowerCase();

  if (sym.includes('EGFR')) {
    return {
      companionDiagnostic: 'ctDNA / Tissue NGS Panel (EGFR Ex19del / L858R / T790M / C797S)',
      pdBiomarker: 'Tumor p-EGFR (Tyr1068) & p-ERK1/2 IHC suppression ≥ 80% at Day 15',
      patientStratification: 'Enrich Stage IIIB/IV NSCLC progressing on 3rd-gen EGFR TKI with C797S clone.',
      cypGenotypeGuidance: `Monitor ${cypDominantIsoform} strong inhibitors; predicted ${cypPmFold.toFixed(1)}× AUC shift in poor metabolizers.`,
    };
  }
  if (sym.includes('KRAS') || text.includes('ras')) {
    return {
      companionDiagnostic: 'FDA-cleared Liquid Biopsy (KRAS G12C/G12D/G12V allele frequency)',
      pdBiomarker: 'PBMC / biopsy DUSP6 mRNA & p-ERK suppression + ctDNA molecular clearance at Cycle 2',
      patientStratification: 'Stratify by co-mutations (STK11 / KEAP1 / TP53) across NSCLC, CRC & PDAC cohorts.',
      cypGenotypeGuidance: `Exclude strong ${cypDominantIsoform} inducers; genotype PM subgroup (${cypPmFold.toFixed(1)}× exposure ratio).`,
    };
  }
  if (sym.includes('GCK') || text.includes('diabetes') || sym.includes('PPARG') || sym.includes('GLP1R')) {
    return {
      companionDiagnostic: 'GCK-MODY2 / T2DM Genetic Screening + Baseline C-Peptide & HbA1c (7.5%–10.5%)',
      pdBiomarker: '2-hour Postprandial Glucose (PPG) & Glucose-Stimulated Insulin Secretion (GSIS) AUC',
      patientStratification: 'Stratify T2DM cohorts by preserved β-cell reserve (HOMA-β) & hypoglycemia risk.',
      cypGenotypeGuidance: `Dose-adjust 50% in ${cypDominantIsoform} PM patients (${cypPmFold.toFixed(1)}× predicted AUC elevation).`,
    };
  }
  if (sym.includes('WEE1') || text.includes('tnbc') || text.includes('ddr')) {
    return {
      companionDiagnostic: 'HRD / TP53-Mutant / CCNE1-Amplified Solid Tumor NGS Companion Diagnostic',
      pdBiomarker: 'Paired biopsy p-CDK1 (Tyr15) reduction ≥ 70% + γH2AX DNA-damage induction',
      patientStratification: 'Prioritize TP53-mutated TNBC & platinum-resistant ovarian cancer with high replication stress.',
      cypGenotypeGuidance: `Intermittent 5-on/2-off dosing advised for ${cypDominantIsoform} PM carriers (${cypPmFold.toFixed(1)}× exposure).`,
    };
  }
  return {
    companionDiagnostic: `Target-Engaged NGS & ${target.symbol} Expression IHC / ctDNA Assay`,
    pdBiomarker: `Downstream ${target.symbol} pathway phosphorylation & soluble PD marker ≥ 75% inhibition`,
    patientStratification: `Biomarker-selected ${target.diseaseArea} expansion cohort following BOIN dose confirmation.`,
    cypGenotypeGuidance: `Track ${cypDominantIsoform} genotype & strong DDI comedications (${cypPmFold.toFixed(1)}× PM AUC shift).`,
  };
}

export function simulatePopPkAndPhase1Escalation(
  candidate: CandidateEvaluation,
  target: ProteinTarget,
  options?: {
    designType?: EscalationDesignType;
    includeCypPmSubgroup?: boolean;
  }
): PopPkPhase1Report {
  const designType: EscalationDesignType = options?.designType ?? 'BOIN';
  const includeCypPmSubgroup = options?.includeCypPmSubgroup ?? true;
  const virtualSubjectsCount = 100;
  const cypPmPrevalencePct = includeCypPmSubgroup ? 15 : 0;

  const doseInfo = computeHumanDoseAndTi(candidate, target, null);
  const safety = computeSafetyPharmacology(candidate, target, null);
  const bcs = evaluateBcsAndFormulation(candidate, target);
  const mw = Math.max(150, candidate.descriptors.molecularWeight);

  // Determine dominant CYP risk for PM exposure shift
  const cyp3a4 = safety.cypDdi.find((c) => c.isoform === 'CYP3A4')?.inhibitionRiskPct ?? 30;
  const cyp2d6 = safety.cypDdi.find((c) => c.isoform === 'CYP2D6')?.inhibitionRiskPct ?? 20;
  const dominantIsoform = cyp2d6 > cyp3a4 ? 'CYP2D6' : 'CYP3A4';
  const cypPmExposureFold = round(
    clamp(1.45 + (Math.max(cyp3a4, cyp2d6) / 100) * 1.65, 1.5, 3.2),
    2
  );

  // Derive pharmacokinetic constants (1-compartment oral steady-state approximation)
  const fOral = clamp(bcs.formulatedOralFPct / 100, 0.18, 0.9);
  const baseClLph = clamp(18 + (candidate.descriptors.logP - 2.2) * 5.2, 6, 48); // L/h
  const baseVdL = clamp(45 + candidate.descriptors.logP * 18, 25, 220); // L
  const baseKa = clamp(1.15 - (bcs.doseNumberDo > 5 ? 0.35 : 0), 0.45, 1.8); // 1/h

  // Derive target IC90 (nM) and total-plasma DLT threshold Cmax (nM) accounting for unbound fraction fu,p
  const targetIc90Nm = round(
    clamp(Math.max(8, 260 - candidate.compositeScore * 2.3), 12, 240),
    1
  );
  const fuPlasma = clamp(doseInfo.fuPlasma ?? 0.12, 0.04, 0.45);
  const hergNm = safety.hergIc50Um * 1000;
  const toxFactor = clamp(1 - candidate.tox21.overallRiskScore * 0.45, 0.45, 1.0);
  const totalPlasmaHergDltNm = (hergNm * 0.15) / fuPlasma;
  const dltThresholdCmaxNm = round(
    clamp(Math.min(totalPlasmaHergDltNm, 22000) * toxFactor, 900, 18000),
    0
  );

  // Build 5-step Phase I dose escalation ladder around predicted FIH/QD dose
  const mabelRaw = Math.max(5, Math.round(doseInfo.fihStartingDoseMg / 5) * 5);
  const targetDose = Math.max(mabelRaw * 4, Math.min(800, Math.round(doseInfo.predictedDailyDoseQdMg / 10) * 10));
  const rawSteps = [
    mabelRaw,
    Math.max(mabelRaw * 2, Math.round((targetDose * 0.4) / 5) * 5),
    Math.max(mabelRaw * 4, Math.round((targetDose * 0.85) / 10) * 10),
    Math.max(mabelRaw * 6, Math.round((targetDose * 1.6) / 10) * 10),
    Math.max(mabelRaw * 10, Math.round((targetDose * 2.8) / 10) * 10),
  ];
  // Strictly monotonic steps
  const doseSteps: number[] = [];
  for (let i = 0; i < rawSteps.length; i++) {
    const prev = doseSteps[i - 1] ?? 0;
    doseSteps.push(Math.max(prev + 10, rawSteps[i]));
  }

  // Generate 100 virtual subjects with deterministic seed
  const seed = deterministicHash(`${candidate.smiles}|${target.targetId}|v116-poppk`);
  const rng = createMulberry32(seed);
  const subjects = Array.from({ length: virtualSubjectsCount }, (_, idx) => {
    const isPm = includeCypPmSubgroup && idx < 15;
    const clMult = Math.exp(sampleStandardNormal(rng) * 0.34) * (isPm ? 1 / cypPmExposureFold : 1);
    const vdMult = Math.exp(sampleStandardNormal(rng) * 0.24);
    const fMult = clamp(Math.exp(sampleStandardNormal(rng) * 0.22), 0.45, 1.55);
    const kaMult = Math.exp(sampleStandardNormal(rng) * 0.28);
    return {
      isPm,
      cl: Math.max(1.8, baseClLph * clMult),
      vd: Math.max(15, baseVdL * vdMult),
      f: clamp(fOral * fMult, 0.1, 0.95),
      ka: clamp(baseKa * kaMult, 0.25, 2.8),
    };
  });

  const concNmAtHour = (
    subj: (typeof subjects)[number],
    doseMg: number,
    hour: number
  ): number => {
    if (hour <= 0) return 0;
    const ke = subj.cl / subj.vd;
    const ka = Math.abs(subj.ka - ke) < 0.03 ? subj.ka + 0.08 : subj.ka;
    // Steady-state accumulation factor at 24h dosing interval
    const acc = 1 / Math.max(0.15, 1 - Math.exp(-ke * 24));
    const doseUg = doseMg * 1000;
    // mg/L * 1e6 / mw = nM; (ug / L) / mw * 1000 = nM
    const cUgPerL =
      ((subj.f * doseUg * ka) / (subj.vd * (ka - ke))) *
      (Math.exp(-ke * hour) - Math.exp(-ka * hour)) *
      acc;
    return Math.max(0, (cUgPerL / mw) * 1000);
  };

  const cohortLabels = ['DL1 · MABEL', 'DL2 · PAD', 'DL3 · Target', 'DL4 · High', 'DL5 · MTD Check'];
  const evalHours = [0.5, 1, 2, 4, 6, 8, 12, 16, 20, 24];

  const cohorts: Phase1CohortResult[] = doseSteps.map((doseMg, idx) => {
    const cmaxList: number[] = [];
    const aucList: number[] = [];
    let ic90PassCount = 0;
    let dltCount = 0;

    for (const s of subjects) {
      let cmax = 0;
      let hoursAboveIc90 = 0;
      for (let h = 1; h <= 24; h++) {
        const c = concNmAtHour(s, doseMg, h);
        if (c > cmax) cmax = c;
        if (c >= targetIc90Nm) hoursAboveIc90++;
      }
      // Also check peak around 1.5h
      const cPeakEarly = concNmAtHour(s, doseMg, 1.5);
      if (cPeakEarly > cmax) cmax = cPeakEarly;
      cmaxList.push(cmax);

      const aucNgHml = ((s.f * doseMg * 1e6) / (s.cl * 1000)); // ng*h/mL
      aucList.push(aucNgHml);

      if (hoursAboveIc90 >= 12) ic90PassCount++;
      // Probabilistic DLT logistic curve around dltThresholdCmaxNm
      const ratio = cmax / dltThresholdCmaxNm;
      const dltProb = 1 / (1 + Math.exp(-4.2 * (ratio - 1.05)));
      if (dltProb >= 0.5 || ratio >= 1.15) dltCount++;
    }

    cmaxList.sort((a, b) => a - b);
    aucList.sort((a, b) => a - b);
    const medianCmaxNm = round(percentile(cmaxList, 50), 1);
    const p95CmaxNm = round(percentile(cmaxList, 95), 1);
    const auc24NgHml = round(percentile(aucList, 50), 0);
    const targetIc90CoveragePct = Math.round((ic90PassCount / virtualSubjectsCount) * 100);
    const dltRiskPct = Math.round((dltCount / virtualSubjectsCount) * 100);

    const boinDecision: Phase1CohortResult['boinDecision'] =
      dltRiskPct >= 30
        ? 'DE_ESCALATE'
        : targetIc90CoveragePct >= 70 && dltRiskPct <= 20
          ? 'STAY_RP2D'
          : 'ESCALATE';

    return {
      cohortIndex: idx + 1,
      label: cohortLabels[idx],
      doseMgQd: doseMg,
      plannedSubjects: designType === 'BOIN' ? (idx >= 2 ? 6 : 3) : 3,
      medianCmaxNm,
      p95CmaxNm,
      auc24NgHml,
      targetIc90CoveragePct,
      dltRiskPct,
      boinDecision,
      isRecommendedRp2d: false,
    };
  });

  // Select optimal RP2D: first safe cohort (DLT <= 22%) achieving >= 65% IC90 coverage, else highest safe cohort, else DL1
  const safeCohorts = cohorts.filter((c) => c.dltRiskPct <= 22);
  const rp2dCohort =
    safeCohorts.find((c) => c.targetIc90CoveragePct >= 65) ??
    safeCohorts[safeCohorts.length - 1] ??
    cohorts[0];
  rp2dCohort.isRecommendedRp2d = true;
  if (rp2dCohort.dltRiskPct < 30) {
    rp2dCohort.boinDecision = 'STAY_RP2D';
  }

  // MTD is the highest dose with DLT < 30% (never below RP2D when RP2D is tolerated)
  const firstToxicIdx = cohorts.findIndex((c) => c.dltRiskPct >= 30);
  const mtdCohort =
    firstToxicIdx === -1
      ? cohorts[cohorts.length - 1]
      : firstToxicIdx === 0
        ? cohorts[0]
        : cohorts[firstToxicIdx - 1];

  // Build 0-24h PopPK percentile curve at RP2D
  const curveHours = [0, ...evalHours];
  const pkCurveAtRp2d: PopPkCurvePoint[] = curveHours.map((hour) => {
    if (hour === 0) {
      return { hour: 0, p5Nm: 0, p50Nm: 0, p95Nm: 0, cypPmMedianNm: 0 };
    }
    const allVals = subjects.map((s) => concNmAtHour(s, rp2dCohort.doseMgQd, hour)).sort((a, b) => a - b);
    const pmVals = subjects
      .filter((s) => s.isPm)
      .map((s) => concNmAtHour(s, rp2dCohort.doseMgQd, hour))
      .sort((a, b) => a - b);
    return {
      hour,
      p5Nm: round(percentile(allVals, 5), 1),
      p50Nm: round(percentile(allVals, 50), 1),
      p95Nm: round(percentile(allVals, 95), 1),
      cypPmMedianNm: round(
        pmVals.length > 0 ? percentile(pmVals, 50) : percentile(allVals, 50) * cypPmExposureFold,
        1
      ),
    };
  });

  const therapeuticWindowFold = round(
    clamp(dltThresholdCmaxNm / Math.max(1, rp2dCohort.medianCmaxNm), 0.8, 45),
    1
  );

  return {
    candidateName: candidate.name,
    targetSymbol: target.symbol,
    designType,
    virtualSubjectsCount,
    includeCypPmSubgroup,
    cypPmPrevalencePct,
    cypPmExposureFold,
    targetIc90Nm,
    dltThresholdCmaxNm,
    mabelStartDoseMg: doseSteps[0],
    recommendedRp2dMg: rp2dCohort.doseMgQd,
    estimatedMtdMg: mtdCohort.doseMgQd,
    therapeuticWindowFold,
    pkCurveAtRp2d,
    cohorts,
    cdxPlan: buildCdxPlanForTarget(target, cypPmExposureFold, dominantIsoform),
  };
}

// ============================================================================
// 3. Process Chemistry Route, PMI Green Metrics, CoG ($/kg) & CRO RFQ Generator
// ============================================================================

export interface ProcessChemistryStep {
  stepNumber: number;
  reactionType: string;
  transformation: string;
  reagentsAndConditions: string;
  solvent: string;
  stepYieldPct: number;
  stepPmi: number; // kg raw materials & solvent per kg intermediate
  buildingBlockSource: 'Commercial (Enamine / Sigma In-Stock)' | 'Catalog (1–2 wk Lead)' | 'Custom Intermediate';
  processHazardFlag: string;
}

export interface ProcessChemRfqReport {
  candidateName: string;
  canonicalSmiles: string;
  formula: string;
  molecularWeight: number;
  saScore: number;
  stepCount: number;
  overallYieldPct: number;
  totalPmi: number; // Process Mass Intensity (green chemistry benchmark: < 40 ideal)
  greenChemRating: 'GREEN_OPTIMAL' | 'MODERATE_SOLVENT' | 'HIGH_WASTE_NEEDS_OPT';
  buildingBlockAvailabilityPct: number;
  croGramLeadTimeWeeks: number;
  croGramQuoteUsd: number; // 500 mg - 1 g discovery synthesis quote
  gmpKgCogUsdRange: [number, number]; // $/kg at 10 kg GMP clinical batch scale
  heavyMetalAlert: boolean;
  steps: ProcessChemistryStep[];
  rfqMarkdown: string;
}

export function generateProcessChemAndRfq(
  smiles: string,
  name: string,
  targetSymbol?: string
): ProcessChemRfqReport | null {
  const parsed = analyzeMolecule(smiles, { name });
  if (!parsed.success) return null;

  const d = parsed.descriptors;
  const s = d.canonicalSmiles;
  const retro = computeSynthesisAndPains(s);
  const saScoreVal = retro?.saScore ?? 3.5;

  const steps: ProcessChemistryStep[] = [];
  let heavyMetalAlert = false;

  // Step 1: Core heterocycle / aryl halogenation or scaffold assembly
  if (/[nN]/.test(s) && d.aromaticRingCount >= 2) {
    steps.push({
      stepNumber: 1,
      reactionType: 'SNAr / Heteroaryl Coupling',
      transformation: 'Core halo-heterocycle condensation with primary building block',
      reagentsAndConditions: 'DIPEA (2.2 eq), NMP or i-PrOH, 90 °C, 8 h',
      solvent: 'i-PrOH / NMP',
      stepYieldPct: 86,
      stepPmi: 14.2,
      buildingBlockSource: 'Commercial (Enamine / Sigma In-Stock)',
      processHazardFlag: 'Low exotherm; control HCl salt neutralization',
    });
  } else {
    steps.push({
      stepNumber: 1,
      reactionType: 'Aryl Functionalization',
      transformation: 'Selective substitution on commercially available aryl core',
      reagentsAndConditions: 'K2CO3 (2.0 eq), MeCN, 75 °C, 6 h',
      solvent: 'MeCN',
      stepYieldPct: 88,
      stepPmi: 12.8,
      buildingBlockSource: 'Commercial (Enamine / Sigma In-Stock)',
      processHazardFlag: 'Nominal thermal profile',
    });
  }

  // Step 2: Cross-coupling (Suzuki / Buchwald-Hartwig) for multi-ring drug scaffolds
  if (d.aromaticRingCount >= 2 || /Cl|Br/.test(s)) {
    heavyMetalAlert = true;
    const isBuchwald = /Nc|cN/.test(s);
    steps.push({
      stepNumber: steps.length + 1,
      reactionType: isBuchwald ? 'Buchwald-Hartwig Amination' : 'Suzuki-Miyaura Cross-Coupling',
      transformation: isBuchwald
        ? 'Pd-catalyzed C–N bond installation on aryl/heteroaryl halide'
        : 'Pd-catalyzed biaryl C–C coupling with boronic acid/pinacol ester',
      reagentsAndConditions: isBuchwald
        ? 'Pd2(dba)3 (2 mol%), XPhos (4 mol%), Cs2CO3, 1,4-dioxane, 100 °C'
        : 'Pd(dppf)Cl2 (1.5 mol%), K3PO4, 2-MeTHF / H2O (4:1), 80 °C',
      solvent: isBuchwald ? '1,4-Dioxane' : '2-MeTHF / H2O',
      stepYieldPct: isBuchwald ? 78 : 83,
      stepPmi: isBuchwald ? 21.5 : 17.6,
      buildingBlockSource: 'Commercial (Enamine / Sigma In-Stock)',
      processHazardFlag: 'ICH Q3D Pd residue < 10 ppm (SiliaMetS Thiol scavenger required)',
    });
  }

  // Step 3: Amide / Sulfonamide / Urea bond construction
  if (/S\(=O\)\(=O\)/.test(s)) {
    steps.push({
      stepNumber: steps.length + 1,
      reactionType: 'Sulfonylation',
      transformation: 'Sulfonyl chloride coupling onto amine/aryl intermediate',
      reagentsAndConditions: 'Et3N (2.5 eq), DMAP (5 mol%), EtOAc, 0 → 25 °C, 4 h',
      solvent: 'EtOAc',
      stepYieldPct: 84,
      stepPmi: 13.5,
      buildingBlockSource: 'Catalog (1–2 wk Lead)',
      processHazardFlag: 'Mild exotherm during sulfonyl chloride addition (keep < 10 °C)',
    });
  } else if (/C\(=O\)N|NC\(=O\)/.test(s)) {
    steps.push({
      stepNumber: steps.length + 1,
      reactionType: 'T3P Amide Coupling',
      transformation: 'Process-friendly propylphosphonic anhydride (T3P) amide bond formation',
      reagentsAndConditions: 'T3P (50% in EtOAc, 1.3 eq), DIPEA (2.5 eq), EtOAc, 25 °C, 3 h',
      solvent: 'EtOAc (Green Class 3)',
      stepYieldPct: 87,
      stepPmi: 11.9,
      buildingBlockSource: 'Commercial (Enamine / Sigma In-Stock)',
      processHazardFlag: 'Avoids explosive HATU/HOBt; water-soluble T3P byproducts',
    });
  }

  // Step 4: Fluorination / Late-stage tail installation (morpholine, piperazine, oxetane, warhead)
  if (/F|N1CC|C2COC2|C=CC\(=O\)/.test(s)) {
    const isWarhead = /C=CC\(=O\)/.test(s);
    steps.push({
      stepNumber: steps.length + 1,
      reactionType: isWarhead ? 'Acryloyl Warhead Installation' : 'Late-Stage Solubilizing Tail / Deprotection',
      transformation: isWarhead
        ? 'Controlled acylation with acryloyl chloride / 3-chloropropionyl elimination'
        : 'Boc deprotection & polar heterocycle / fluoro-tail installation',
      reagentsAndConditions: isWarhead
        ? 'Acryloyl chloride (1.05 eq), NaHCO3, THF / H2O (3:1), −10 °C, 1 h'
        : '4M HCl in CPME, then K2CO3 / MeCN, 50 °C, 4 h',
      solvent: isWarhead ? 'THF / H2O' : 'CPME / MeCN',
      stepYieldPct: isWarhead ? 74 : 82,
      stepPmi: isWarhead ? 19.2 : 15.4,
      buildingBlockSource: isWarhead ? 'Catalog (1–2 wk Lead)' : 'Commercial (Enamine / Sigma In-Stock)',
      processHazardFlag: isWarhead
        ? 'Polymerization / Michael dimerization control (BHT stabilizer 100 ppm)'
        : 'Standard workup; monitor residual solvent < ICH Q3C limit',
    });
  }

  // Final Step: Recrystallization & GMP Salt/Polymorph Isolation
  steps.push({
    stepNumber: steps.length + 1,
    reactionType: 'API Recrystallization & Polishing',
    transformation: 'Charcoal / metal scavenger polish filtration & controlled cooling crystallization',
    reagentsAndConditions: 'EtOH / H2O (3:1), 65 °C → 5 °C (0.2 °C/min), seed 1 wt%',
    solvent: 'EtOH / H2O (Green)',
    stepYieldPct: 91,
    stepPmi: 9.8,
    buildingBlockSource: 'Commercial (Enamine / Sigma In-Stock)',
    processHazardFlag: 'Verify HPLC purity ≥ 99.0% & XRPD polymorph Form A',
  });

  const overallYieldPct = round(
    steps.reduce((acc, st) => acc * (st.stepYieldPct / 100), 1) * 100,
    1
  );
  const totalPmi = round(
    steps.reduce((acc, st) => acc + st.stepPmi, 0),
    1
  );
  const greenChemRating: ProcessChemRfqReport['greenChemRating'] =
    totalPmi <= 45
      ? 'GREEN_OPTIMAL'
      : totalPmi <= 72
        ? 'MODERATE_SOLVENT'
        : 'HIGH_WASTE_NEEDS_OPT';

  const inStockCount = steps.filter((st) => st.buildingBlockSource.startsWith('Commercial')).length;
  const buildingBlockAvailabilityPct = Math.round((inStockCount / steps.length) * 100);

  const croGramLeadTimeWeeks = clamp(Math.round(steps.length * 1.1 + (saScoreVal > 4.5 ? 2 : 0)), 3, 10);
  const croGramQuoteUsd = Math.round((1200 + steps.length * 680 + saScoreVal * 240) / 50) * 50;
  const cogBase = Math.round((1400 + steps.length * 850 + totalPmi * 32 + (heavyMetalAlert ? 950 : 0)) / 100) * 100;
  const gmpKgCogUsdRange: [number, number] = [cogBase, Math.round((cogBase * 1.45) / 100) * 100];

  const rfqLines = [
    `# CRO Custom Synthesis Request for Quotation (RFQ)`,
    `> Prepared by 旺财工作室 · DrugDiscovery AI Platform (v1.16.0 Process Chemistry Module)`,
    ``,
    `## 1. Target Compound Specification`,
    `- **Compound ID / Name**: ${name}`,
    targetSymbol ? `- **Program Target**: ${targetSymbol}` : `- **Program Target**: Small-Molecule Discovery Program`,
    `- **Canonical SMILES**: \`${d.canonicalSmiles}\``,
    `- **Molecular Formula / MW**: \`${d.formula}\` (\`${d.molecularWeight.toFixed(2)} Da\`)`,
    `- **Requested Quantity**: \`1.0 g\` (Discovery PK/Tox Grade) + Optional \`25 g\` Non-GMP Scale-Up Quote`,
    `- **Release Acceptance Criteria**: LC-MS / HPLC Purity ≥ 98.0% (254 nm & ELSD), ¹H NMR, HRMS, Residual Pd < 10 ppm (ICP-MS), Certificate of Analysis (CoA).`,
    ``,
    `## 2. Proposed ${steps.length}-Step Process Route (Est. Overall Yield: ${overallYieldPct}% | PMI: ${totalPmi})`,
    `| Step | Reaction Class | Reagents & Conditions | Solvent | Est. Yield | PMI | Process / Safety Note |`,
    `| :--- | :--- | :--- | :--- | ---: | ---: | :--- |`,
    ...steps.map(
      (st) =>
        `| ${st.stepNumber} | ${st.reactionType} | ${st.reagentsAndConditions} | ${st.solvent} | ${st.stepYieldPct}% | ${st.stepPmi} | ${st.processHazardFlag} |`
    ),
    ``,
    `## 3. Commercial & Timeline Benchmark`,
    `- **Building Block Availability**: ${buildingBlockAvailabilityPct}% in-stock commercial starting materials`,
    `- **Benchmark Lead Time (1 g)**: ~${croGramLeadTimeWeeks} weeks`,
    `- **Benchmark Discovery Quote (1 g)**: ~$${croGramQuoteUsd.toLocaleString()} USD`,
    `- **Projected GMP CoG (10 kg scale)**: $${gmpKgCogUsdRange[0].toLocaleString()} – $${gmpKgCogUsdRange[1].toLocaleString()} / kg`,
    ``,
    `*Note: Computational route & CoG estimate for CRO scoping and medicinal chemistry prioritization.*`,
  ];

  return {
    candidateName: name,
    canonicalSmiles: d.canonicalSmiles,
    formula: d.formula,
    molecularWeight: round(d.molecularWeight, 2),
    saScore: round(saScoreVal, 1),
    stepCount: steps.length,
    overallYieldPct,
    totalPmi,
    greenChemRating,
    buildingBlockAvailabilityPct,
    croGramLeadTimeWeeks,
    croGramQuoteUsd,
    gmpKgCogUsdRange,
    heavyMetalAlert,
    steps,
    rfqMarkdown: rfqLines.join('\n'),
  };
}

// ============================================================================
// 4. Global Pin-to-Compare Multi-Molecule Workbench (Max 4 Molecules)
// ============================================================================

export const PINNED_COMPARE_STORAGE_KEY = 'drug_discovery_pinned_compare_v116';
export const MAX_PINNED_MOLECULES = 4;

export interface PinnedMoleculeItem {
  id: string;
  name: string;
  smiles: string;
  sourceLabel: string;
  targetSymbol: string;
  pinnedAtIso: string;
}

export interface ComparedMoleculeRow {
  item: PinnedMoleculeItem;
  formula: string;
  mw: number;
  logP: number;
  logD74: number;
  tpsa: number;
  logS: number;
  hergIc50Um: number;
  fihDoseMg: number;
  saScore: number;
  bcsClass: BcsClass;
  mpoScore: number;
  toxRiskPct: number;
}

export function sanitizePinnedItem(raw: unknown): PinnedMoleculeItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.smiles !== 'string' || !r.smiles.trim()) return null;
  const parsed = analyzeMolecule(r.smiles.trim());
  if (!parsed.success) return null;
  return {
    id:
      typeof r.id === 'string' && r.id.trim()
        ? r.id.trim().slice(0, 64)
        : `PIN-${parsed.moleculeId}`,
    name:
      typeof r.name === 'string' && r.name.trim()
        ? r.name.trim().slice(0, 100)
        : parsed.moleculeId,
    smiles: parsed.descriptors.canonicalSmiles,
    sourceLabel:
      typeof r.sourceLabel === 'string' && r.sourceLabel.trim()
        ? r.sourceLabel.trim().slice(0, 48)
        : 'Workbench',
    targetSymbol:
      typeof r.targetSymbol === 'string' && r.targetSymbol.trim()
        ? r.targetSymbol.trim().slice(0, 32)
        : 'TARGET',
    pinnedAtIso:
      typeof r.pinnedAtIso === 'string' && r.pinnedAtIso.trim()
        ? r.pinnedAtIso
        : new Date().toISOString(),
  };
}

export function addPinnedMolecule(
  current: PinnedMoleculeItem[],
  candidate: {
    name: string;
    smiles: string;
    sourceLabel: string;
    targetSymbol: string;
  }
): PinnedMoleculeItem[] {
  const clean = sanitizePinnedItem({
    ...candidate,
    id: `PIN-${Date.now().toString(36)}`,
    pinnedAtIso: new Date().toISOString(),
  });
  if (!clean) return current;
  const deduped = current.filter((item) => item.smiles !== clean.smiles);
  return [clean, ...deduped].slice(0, MAX_PINNED_MOLECULES);
}

export function loadPinnedMolecules(): PinnedMoleculeItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(PINNED_COMPARE_STORAGE_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr
      .map((x) => sanitizePinnedItem(x))
      .filter((x): x is PinnedMoleculeItem => x !== null)
      .slice(0, MAX_PINNED_MOLECULES);
  } catch {
    return [];
  }
}

export function savePinnedMolecules(items: PinnedMoleculeItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      PINNED_COMPARE_STORAGE_KEY,
      JSON.stringify(items.slice(0, MAX_PINNED_MOLECULES))
    );
  } catch {
    // ignore quota errors
  }
}

export function evaluatePinnedComparison(
  items: PinnedMoleculeItem[],
  target: ProteinTarget
): {
  rows: ComparedMoleculeRow[];
  bestByMetric: {
    mpoId: string | null;
    logSId: string | null;
    hergId: string | null;
    fihDoseId: string | null;
    saScoreId: string | null;
  };
} {
  const rows: ComparedMoleculeRow[] = [];
  for (const item of items.slice(0, MAX_PINNED_MOLECULES)) {
    const { evaluations } = evaluateAndRankCandidates(
      [{ id: item.id, name: item.name, smiles: item.smiles }],
      target,
      SCIENTIFIC_RAG_CORPUS
    );
    const ev = evaluations[0];
    if (!ev) continue;
    const pka = computePkaAndLogDProfile(ev.smiles, ev.descriptors);
    const safety = computeSafetyPharmacology(ev, target, null);
    const dose = computeHumanDoseAndTi(ev, target, null);
    const retro = computeSynthesisAndPains(ev.smiles);
    const bcs = evaluateBcsAndFormulation(ev, target);
    rows.push({
      item,
      formula: ev.descriptors.formula,
      mw: round(ev.descriptors.molecularWeight, 1),
      logP: round(ev.descriptors.logP, 2),
      logD74: round(pka.logD74, 2),
      tpsa: round(ev.descriptors.tpsa, 1),
      logS: round(ev.esol.logS, 2),
      hergIc50Um: round(safety.hergIc50Um, 2),
      fihDoseMg: dose.predictedDailyDoseQdMg,
      saScore: round(retro?.saScore ?? 3.5, 1),
      bcsClass: bcs.bcsClass,
      mpoScore: round(ev.compositeScore, 1),
      toxRiskPct: round(ev.tox21.overallRiskScore * 100, 1),
    });
  }

  const pickMax = (fn: (r: ComparedMoleculeRow) => number) =>
    rows.length > 0 ? rows.reduce((a, b) => (fn(b) > fn(a) ? b : a)).item.id : null;
  const pickMin = (fn: (r: ComparedMoleculeRow) => number) =>
    rows.length > 0 ? rows.reduce((a, b) => (fn(b) < fn(a) ? b : a)).item.id : null;

  return {
    rows,
    bestByMetric: {
      mpoId: pickMax((r) => r.mpoScore),
      logSId: pickMax((r) => r.logS),
      hergId: pickMax((r) => r.hergIc50Um),
      fihDoseId: pickMin((r) => r.fihDoseMg),
      saScoreId: pickMin((r) => r.saScore),
    },
  };
}
