import { computeHumanDoseAndTi } from './clinicalDoseAndSketcher';
import { computePkaAndLogDProfile } from './pkaAllometryAndRateLimit';
import type { CandidateEvaluation, ProteinTarget } from './types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round(v: number, digits = 2): number {
  const f = 10 ** digits;
  return Math.round(v * f) / f;
}

// ============================================================================
// 1. Multi-Organ PBPK Tissue Partitioning (Kp / Kp,uu) & CNS-MPO Lab
// ============================================================================

export type PbpkOrganId = 'brain' | 'liver' | 'tumor_target' | 'lung' | 'heart' | 'kidney';

export type RiskBand = 'LOW' | 'MODERATE' | 'HIGH';

export interface CnsMpoComponent {
  id: 'clogp' | 'logd74' | 'mw' | 'tpsa' | 'hbd' | 'pka';
  label: string;
  valueLabel: string;
  score: number; // 0 - 1.0
  idealRange: string;
}

export interface OrganDistributionRow {
  organId: PbpkOrganId;
  organName: string;
  kpTotal: number; // Tissue-to-plasma total partition ratio (Rodgers-Rowland)
  kpuuUnbound: number; // Unbound tissue-to-plasma partition ratio
  fuTissue: number;
  cuMaxNm: number; // Unbound peak concentration in tissue (nM)
  ic50CoverageHours: number; // Hours above target Ki/IC50 over 24h
  ic90CoverageHours: number; // Hours above IC90 over 24h
  phospholipidosisRisk: RiskBand;
  clinicalNote: string;
}

export interface PbpkTimePoint {
  hour: number;
  plasmaCuNm: number;
  organCuById: Record<PbpkOrganId, number>;
}

export interface PbpkTissueAssessment {
  moleculeName: string;
  targetSymbol: string;
  primaryTargetOrgan: PbpkOrganId;
  cnsMpoScore: number; // 0 - 6.0 (Pfizer Wager et al. 2010/2016)
  cnsMpoBand: 'HIGH_CNS' | 'BORDERLINE_CNS' | 'PERIPHERAL_RESTRICTED';
  cnsMpoComponents: CnsMpoComponent[];
  kpuuBrain: number;
  vssLKg: number;
  fuPlasma: number;
  ic50Nm: number;
  ic90Nm: number;
  phospholipidosisFlag: RiskBand;
  organs: OrganDistributionRow[];
  timeCourse24h: PbpkTimePoint[];
  pbpkTakeaways: string[];
}

function linearDesirability(value: number, idealMax: number, zeroAt: number): number {
  if (value <= idealMax) return 1.0;
  if (value >= zeroAt) return 0.0;
  return round(1 - (value - idealMax) / (zeroAt - idealMax), 2);
}

function tpsaCnsDesirability(tpsa: number): number {
  if (tpsa >= 40 && tpsa <= 90) return 1.0;
  if (tpsa < 20 || tpsa > 120) return 0.0;
  if (tpsa < 40) return round((tpsa - 20) / 20, 2);
  return round((120 - tpsa) / 30, 2);
}

export function evaluatePbpkTissueDistribution(
  evaluation: CandidateEvaluation,
  target: ProteinTarget
): PbpkTissueAssessment {
  const d = evaluation.descriptors;
  const pka = computePkaAndLogDProfile(evaluation.smiles, d);
  const dose = computeHumanDoseAndTi(evaluation, target);

  const mostBasicPka = pka.strongestBasePka ?? 5.5;
  const isCationicAmphiphile =
    (pka.ionClass === 'BASE' || pka.ionClass === 'ZWITTERION') && mostBasicPka >= 7.5 && d.logP >= 2.8;

  // Pfizer CNS-MPO 6-parameter desirability (each 0-1, sum 0-6)
  const sClogP = linearDesirability(d.logP, 3.0, 5.0);
  const sLogD = linearDesirability(pka.logD74, 2.0, 4.0);
  const sMw = linearDesirability(d.molecularWeight, 360, 500);
  const sTpsa = tpsaCnsDesirability(d.tpsa);
  const sHbd = d.hBondDonors <= 0.5 ? 1.0 : d.hBondDonors >= 3.5 ? 0.0 : round(1 - (d.hBondDonors - 0.5) / 3, 2);
  const sPka = linearDesirability(mostBasicPka, 8.0, 10.0);

  const cnsMpoComponents: CnsMpoComponent[] = [
    { id: 'clogp', label: 'cLogP', valueLabel: d.logP.toFixed(2), score: sClogP, idealRange: '≤ 3.0' },
    { id: 'logd74', label: 'LogD7.4', valueLabel: pka.logD74.toFixed(2), score: sLogD, idealRange: '≤ 2.0' },
    { id: 'mw', label: 'MW (Da)', valueLabel: d.molecularWeight.toFixed(0), score: sMw, idealRange: '≤ 360' },
    { id: 'tpsa', label: 'TPSA (Å²)', valueLabel: d.tpsa.toFixed(1), score: sTpsa, idealRange: '40–90' },
    { id: 'hbd', label: 'HBD', valueLabel: String(d.hBondDonors), score: sHbd, idealRange: '≤ 1' },
    { id: 'pka', label: 'Basic pKa', valueLabel: pka.strongestBasePka !== null ? pka.strongestBasePka.toFixed(1) : 'N/A', score: sPka, idealRange: '≤ 8.0' },
  ];

  const cnsMpoScore = round(cnsMpoComponents.reduce((acc, c) => acc + c.score, 0), 2);
  const cnsMpoBand: PbpkTissueAssessment['cnsMpoBand'] =
    cnsMpoScore >= 4.0 ? 'HIGH_CNS' : cnsMpoScore >= 3.0 ? 'BORDERLINE_CNS' : 'PERIPHERAL_RESTRICTED';

  // Estimate P-gp efflux penalty on Kp,uu,brain
  const pgpEffluxPenalty =
    d.molecularWeight > 460 || d.tpsa > 95 || d.hBondDonors >= 3
      ? 0.24
      : d.tpsa > 75 || d.hBondDonors >= 2
        ? 0.52
        : 0.92;
  const kpuuBrain = round(
    clamp(0.05 + (cnsMpoScore / 6) * 0.85 * pgpEffluxPenalty * (evaluation.admet.bbbPermeant ? 1.18 : 0.72), 0.03, 1.15),
    2
  );

  // Determine primary target organ based on target disease/symbol
  const targetText = `${target.symbol} ${target.diseaseArea} ${target.name}`.toLowerCase();
  const primaryTargetOrgan: PbpkOrganId =
    /cns|alzheimer|parkinson|neuro|glioma|brain|nlrp3|ripk1|tau/.test(targetText)
      ? 'brain'
      : /gck|pparg|glp1r|nash|liver|diabet|metabolic|hepat/.test(targetText)
        ? 'liver'
        : /sars|covid|lung|nsclc|egfr|kras|pulmon/.test(targetText)
          ? 'lung'
          : 'tumor_target';

  const lipoFactor = Math.pow(10, clamp(pka.logD74 * 0.22, -0.35, 1.05));
  const basicPhosphoFactor = isCationicAmphiphile ? 2.4 : pka.ionClass === 'BASE' ? 1.45 : pka.ionClass === 'ACID' ? 0.42 : 1.0;

  const organSpecs: Array<{
    id: PbpkOrganId;
    name: string;
    lipidMult: number;
    acidicPlMult: number;
    kpuuBase: number;
    noteHigh: string;
    noteNorm: string;
  }> = [
    {
      id: 'brain',
      name: 'Brain (CNS)',
      lipidMult: 1.35,
      acidicPlMult: 0.75,
      kpuuBase: kpuuBrain,
      noteHigh: 'Favorable BBB penetration (Kp,uu ≥ 0.30); suitable for CNS / brain-metastasis targets.',
      noteNorm: 'Peripheral-restricted brain exposure; low CNS off-target liability (or P-gp limited).',
    },
    {
      id: 'liver',
      name: 'Liver (Portal / Hepatic)',
      lipidMult: 1.25,
      acidicPlMult: 1.55,
      kpuuBase: pka.ionClass === 'ACID' ? 2.15 : 1.35,
      noteHigh: 'Strong hepatic partitioning (OATP/first-pass); beneficial for liver targets, monitor DILI.',
      noteNorm: 'Balanced hepatic distribution with moderate unbound liver-to-plasma ratio.',
    },
    {
      id: 'tumor_target',
      name: 'Solid Tumor / Target Tissue',
      lipidMult: 1.05,
      acidicPlMult: 1.25,
      kpuuBase: isCationicAmphiphile ? 1.28 : 0.88,
      noteHigh: 'Enhanced acidic microenvironment trapping (pH 6.5 tumor interstitium) boosts unbound Cu.',
      noteNorm: 'Passive equilibration with systemic plasma free fraction (Kp,uu ~0.8–1.0).',
    },
    {
      id: 'lung',
      name: 'Lung (Pulmonary)',
      lipidMult: 1.15,
      acidicPlMult: 2.05,
      kpuuBase: isCationicAmphiphile ? 1.65 : 1.02,
      noteHigh: 'High lysosomal trapping in alveolar macrophages; elevated phospholipidosis watchpoint.',
      noteNorm: 'Standard pulmonary perfusion-limited tissue exposure.',
    },
    {
      id: 'heart',
      name: 'Heart (Myocardium)',
      lipidMult: 0.95,
      acidicPlMult: 1.15,
      kpuuBase: 0.94,
      noteHigh: 'Elevated myocardial accumulation; verify hERG margin against cardiac tissue Cu,max.',
      noteNorm: 'Low myocardial accumulation; plasma free margin represents cardiac exposure well.',
    },
    {
      id: 'kidney',
      name: 'Kidney (Renal Cortex)',
      lipidMult: 1.0,
      acidicPlMult: 1.35,
      kpuuBase: pka.ionClass === 'ACID' ? 1.45 : 1.08,
      noteHigh: 'Renal tubular enrichment (OAT/OCT); monitor creatinine/KIM-1 in 28-day GLP tox.',
      noteNorm: 'Moderate renal tissue exposure consistent with passive filtration.',
    },
  ];

  // Simulate 24h 1-compartment unbound plasma profile + organ unbound profiles
  const hours = [0, 0.5, 1, 2, 4, 6, 8, 12, 16, 20, 24];
  const halfLifeH = clamp(dose.predictedHalfLifeH, 2.5, 36);
  const ke = Math.LN2 / halfLifeH;
  const ka = 1.35;
  const peakPlasmaCuNm = clamp(dose.predictedCmaxFreeNm, 5, 12000);
  const tPeak = Math.log(ka / ke) / Math.max(0.05, ka - ke);
  const peakShape = Math.max(0.01, Math.exp(-ke * tPeak) - Math.exp(-ka * tPeak));

  const plasmaSeries = hours.map((h) => {
    if (h === 0) return 0;
    const shape = Math.max(0, Math.exp(-ke * h) - Math.exp(-ka * h));
    return round(peakPlasmaCuNm * (shape / peakShape), 1);
  });

  const ic50Nm = round(dose.effectiveKiNm, 1);
  const ic90Nm = round(dose.ic90FreeNm, 1);

  const organs: OrganDistributionRow[] = organSpecs.map((spec) => {
    const kpTotal = round(
      clamp(0.35 + lipoFactor * spec.lipidMult * (basicPhosphoFactor * spec.acidicPlMult * 0.55), 0.18, 45),
      2
    );
    const kpuuUnbound = round(
      spec.id === 'brain'
        ? kpuuBrain
        : clamp(spec.kpuuBase * (0.85 + Math.min(0.45, Math.max(0, d.logP - 2) * 0.12)), 0.2, 3.2),
      2
    );
    const fuTissue = round(clamp((dose.fuPlasma * kpuuUnbound) / Math.max(0.15, kpTotal), 0.002, 0.95), 3);
    const cuMaxNm = round(peakPlasmaCuNm * kpuuUnbound, 1);

    // Estimate hours above IC50 and IC90 across 24h using trapezoidal sub-intervals
    let cov50 = 0;
    let cov90 = 0;
    for (let i = 0; i < hours.length - 1; i++) {
      const dt = hours[i + 1] - hours[i];
      const cAvg = ((plasmaSeries[i] + plasmaSeries[i + 1]) / 2) * kpuuUnbound;
      if (cAvg >= ic50Nm) cov50 += dt;
      if (cAvg >= ic90Nm) cov90 += dt;
    }

    const phosphoRisk: RiskBand =
      isCationicAmphiphile && kpTotal >= 8
        ? 'HIGH'
        : (isCationicAmphiphile && kpTotal >= 4) || kpTotal >= 14
          ? 'MODERATE'
          : 'LOW';

    return {
      organId: spec.id,
      organName: spec.name,
      kpTotal,
      kpuuUnbound,
      fuTissue,
      cuMaxNm,
      ic50CoverageHours: round(cov50, 1),
      ic90CoverageHours: round(cov90, 1),
      phospholipidosisRisk: phosphoRisk,
      clinicalNote:
        spec.id === 'brain'
          ? kpuuUnbound >= 0.3
            ? spec.noteHigh
            : spec.noteNorm
          : kpTotal >= 6 || kpuuUnbound >= 1.35
            ? spec.noteHigh
            : spec.noteNorm,
    };
  });

  const timeCourse24h: PbpkTimePoint[] = hours.map((h, idx) => {
    const pCu = plasmaSeries[idx];
    const organCuById = {} as Record<PbpkOrganId, number>;
    for (const row of organs) {
      // Slight physiological tissue lag (0.5h) at early timepoints for brain/tumor
      const lagMult =
        h <= 1 && (row.organId === 'brain' || row.organId === 'tumor_target') ? 0.72 : 1.0;
      organCuById[row.organId] = round(pCu * row.kpuuUnbound * lagMult, 1);
    }
    return { hour: h, plasmaCuNm: pCu, organCuById };
  });

  const avgKp = organs.reduce((acc, o) => acc + o.kpTotal, 0) / organs.length;
  const vssLKg = round(clamp(0.15 + avgKp * 0.42, 0.25, 16.5), 2);
  const phospholipidosisFlag: RiskBand = organs.some((o) => o.phospholipidosisRisk === 'HIGH')
    ? 'HIGH'
    : organs.some((o) => o.phospholipidosisRisk === 'MODERATE')
      ? 'MODERATE'
      : 'LOW';

  const primaryRow = organs.find((o) => o.organId === primaryTargetOrgan) ?? organs[0];
  const pbpkTakeaways: string[] = [
    `Pfizer CNS-MPO = ${cnsMpoScore}/6.0 (${cnsMpoBand.replace(/_/g, ' ')}) with predicted Kp,uu,brain = ${kpuuBrain}.`,
    `Primary target organ (${primaryRow.organName}) unbound Cu,max = ${primaryRow.cuMaxNm} nM, covering IC50 for ${primaryRow.ic50CoverageHours}h and IC90 for ${primaryRow.ic90CoverageHours}h per 24h QD cycle.`,
    phospholipidosisFlag === 'HIGH'
      ? `Cationic amphiphilic drug (CAD) profile (pKa ${mostBasicPka.toFixed(1)}, cLogP ${d.logP.toFixed(1)}) raises lung/liver lysosomal phospholipidosis risk (Vss ${vssLKg} L/kg).`
      : `Predicted human Vss = ${vssLKg} L/kg with ${phospholipidosisFlag.toLowerCase()} phospholipidosis risk across major organs.`,
  ];

  return {
    moleculeName: evaluation.name,
    targetSymbol: target.symbol,
    primaryTargetOrgan,
    cnsMpoScore,
    cnsMpoBand,
    cnsMpoComponents,
    kpuuBrain,
    vssLKg,
    fuPlasma: round(dose.fuPlasma, 3),
    ic50Nm,
    ic90Nm,
    phospholipidosisFlag,
    organs,
    timeCourse24h,
    pbpkTakeaways,
  };
}

// ============================================================================
// 2. ICH M7 Mutagenic Impurity & Nitrosamine (NDSRI / CPCA) Compliance Lab
// ============================================================================

export type CpcaCategory = 'CAT_1' | 'CAT_2' | 'CAT_3' | 'CAT_4' | 'CAT_5' | 'NOT_APPLICABLE';

export interface NitrosamineRiskSite {
  motifId: string;
  motifName: string;
  amineType: 'SECONDARY_ALIPHATIC' | 'CYCLIC_AMINE' | 'TERTIARY_DEALKYLATION' | 'AROMATIC_ANILINE' | 'GENOTOXIC_REAGENT';
  nitrosationRisk: RiskBand;
  mitigation: string;
}

export interface IchM7PurgeRow {
  impurityName: string;
  ichClass: 'Class 1' | 'Class 2' | 'Class 3' | 'Class 4' | 'Class 5';
  origin: string;
  requiredPurgeFactor: number;
  calculatedPurgeFactor: number;
  controlOption: 'Option 4 (Purge Waived)' | 'Option 3 (IPC Test)' | 'Option 1 (API Spec)';
  status: 'PASS' | 'MONITOR' | 'ACTION_REQUIRED';
}

export interface IchM7NitrosamineAssessment {
  moleculeName: string;
  targetSymbol: string;
  maxDailyDoseMg: number;
  cpcaCategory: CpcaCategory;
  cpcaPotencyScore: number; // FDA/EMA CPCA score (1-5+)
  acceptableIntakeNgDay: number; // 26.5, 100, 400, 1500 ng/day (ICH M7 TTC = 1500)
  apiLimitPpm: number; // AI (ng/day) / MDD (mg/day)
  tenPercentControlThresholdPpm: number;
  detectedSites: NitrosamineRiskSite[];
  purgeTable: IchM7PurgeRow[];
  complianceVerdict: 'LOW_RISK_TTC' | 'CONTROL_PLAN_REQUIRED' | 'STRICT_NDSRI_TESTING';
  cmcControls: string[];
}

export function evaluateIchM7Nitrosamine(
  evaluation: CandidateEvaluation,
  target: ProteinTarget
): IchM7NitrosamineAssessment {
  const smi = evaluation.smiles;
  const d = evaluation.descriptors;
  const dose = computeHumanDoseAndTi(evaluation, target);
  const maxDailyDoseMg = Math.max(1, Math.round(dose.predictedDailyDoseQdMg));

  const detectedSites: NitrosamineRiskSite[] = [];

  // Detect secondary/tertiary cyclic amines regardless of SMILES ring closure index (1-9)
  const hasPiperazineOrMorpholine =
    /N\dCCN|N\dCCOCC\d|N\dCCCC\d|N\dCCCCC\d|C\dCNCC\d|C\dCOCC\dN/i.test(smi);
  const hasSecondaryLinearAmine = /[^=c]N[C]/.test(smi) && !/C\(=O\)N/.test(smi);
  const hasTertiaryDialkylAmine = /N\(C\)C|N\(CC\)CC|CN\(C\)/.test(smi);
  const hasAniline = /c\d.*N|Nc\d/i.test(smi) && !/c\d.*NC\(=O\)|C\(=O\)Nc\d/i.test(smi);
  const hasAmideAnilinePrecursor = /C\(=O\)Nc\d|c\d.*NC\(=O\)/i.test(smi);
  const hasAlkylHalideOrSulfonate = /S\(=O\)\(=O\)O[C]|C[ClBrI](?!c)/.test(smi);
  const hasNitroOrHydrazine = /\[N\+\]\(=O\)\[O-\]|NN/i.test(smi);

  if (hasPiperazineOrMorpholine) {
    detectedSites.push({
      motifId: 'cyclic_amine',
      motifName: 'Cyclic Secondary / Tertiary Amine (Piperazine / Morpholine / Pyrrolidine)',
      amineType: 'CYCLIC_AMINE',
      nitrosationRisk: 'HIGH',
      mitigation: 'High NDSRI nitrosation rate with trace nitrite in excipients; enforce <0.5 ppm nitrite excipient spec + 0.2% ascorbic acid scavenger.',
    });
  }
  if (hasSecondaryLinearAmine) {
    detectedSites.push({
      motifId: 'sec_aliphatic',
      motifName: 'Unprotected Secondary Aliphatic Amine (R2NH)',
      amineType: 'SECONDARY_ALIPHATIC',
      nitrosationRisk: 'HIGH',
      mitigation: 'Direct nitrosamine precursor (α-CH2 active); control residual HNO2/NOx in final API crystallization and drying.',
    });
  }
  if (hasTertiaryDialkylAmine) {
    detectedSites.push({
      motifId: 'tert_amine',
      motifName: 'N,N-Dialkyl Tertiary Amine (Dealkylative Nitrosation)',
      amineType: 'TERTIARY_DEALKYLATION',
      nitrosationRisk: 'MODERATE',
      mitigation: 'Monitor trace secondary amine process impurity (N-desmethyl) and potential NDMA/NDEA carryover.',
    });
  }
  if (hasAniline) {
    detectedSites.push({
      motifId: 'free_aniline',
      motifName: 'Free Aromatic Amine / Aniline (Ames / Diazonium Alert)',
      amineType: 'AROMATIC_ANILINE',
      nitrosationRisk: 'HIGH',
      mitigation: 'ICH M7 Class 2/3 mutagenic alert; run OECD 471 Ames test and purge below TTC (1.5 µg/day) via salt recrystallization.',
    });
  } else if (hasAmideAnilinePrecursor) {
    detectedSites.push({
      motifId: 'anilide_precursor',
      motifName: 'Arylamide Coupling Precursor (Residual Aniline Carryover)',
      amineType: 'AROMATIC_ANILINE',
      nitrosationRisk: 'MODERATE',
      mitigation: 'Aniline starting material requires ICH M7 Option 4 purge calculation across amide coupling + workup.',
    });
  }
  if (hasAlkylHalideOrSulfonate || hasNitroOrHydrazine) {
    detectedSites.push({
      motifId: 'alkylating_reagent',
      motifName: hasNitroOrHydrazine
        ? 'Nitroaromatic / Hydrazine Moiety (ICH M7 Class 2/3)'
        : 'Alkyl Halide / Sulfonate Ester Potential (Cohort of Concern)',
      amineType: 'GENOTOXIC_REAGENT',
      nitrosationRisk: 'HIGH',
      mitigation: 'Avoid alcoholic solvents with sulfonic acids; demonstrate >1000× purge or LC-MS/MS release testing.',
    });
  }

  // FDA/EMA CPCA (2023) scoring approximation for NDSRI potency
  let cpcaCategory: CpcaCategory = 'NOT_APPLICABLE';
  let cpcaPotencyScore = 5;
  let acceptableIntakeNgDay = 1500; // Default ICH M7 lifetime TTC = 1.5 ug/day

  const hasVulnerableAmine = hasPiperazineOrMorpholine || hasSecondaryLinearAmine || hasTertiaryDialkylAmine;
  if (hasVulnerableAmine) {
    // Steric hindrance & EWG (F, CF3, SO2, C=O) deactivate α-hydroxylation -> higher CPCA score -> higher AI
    let score = hasSecondaryLinearAmine ? 1 : hasPiperazineOrMorpholine ? 2 : 3;
    if (d.molecularWeight > 460) score += 1;
    if (/F|S\(=O\)\(=O\)|C#N/.test(smi)) score += 1;
    if (d.ringCount >= 4) score += 1;
    cpcaPotencyScore = clamp(score, 1, 5);

    if (cpcaPotencyScore <= 1) {
      cpcaCategory = 'CAT_1';
      acceptableIntakeNgDay = 26.5;
    } else if (cpcaPotencyScore === 2) {
      cpcaCategory = 'CAT_2';
      acceptableIntakeNgDay = 100;
    } else if (cpcaPotencyScore === 3) {
      cpcaCategory = 'CAT_3';
      acceptableIntakeNgDay = 400;
    } else {
      cpcaCategory = cpcaPotencyScore === 4 ? 'CAT_4' : 'CAT_5';
      acceptableIntakeNgDay = 1500;
    }
  } else if (hasAniline || hasNitroOrHydrazine || hasAlkylHalideOrSulfonate) {
    cpcaCategory = 'CAT_5';
    cpcaPotencyScore = 5;
    acceptableIntakeNgDay = 1500;
  }

  // API Specification Limit (ppm) = AI (ng/day) / MDD (mg/day)
  // Check units: 1 ng / 1 mg = 1e-9 g / 1e-3 g = 1e-6 = 1 ppm! Exact identity!
  const apiLimitPpm = round(acceptableIntakeNgDay / maxDailyDoseMg, 2);
  const tenPercentControlThresholdPpm = round(apiLimitPpm * 0.1, 3);

  const reqPurgeBase = Math.max(10, Math.round(10000 / Math.max(0.25, apiLimitPpm)));

  const purgeTable: IchM7PurgeRow[] = [
    {
      impurityName: hasVulnerableAmine
        ? `N-Nitroso-${evaluation.name.split(' ')[0]} (NDSRI)`
        : 'Trace Small Nitrosamine (NDMA / NDEA)',
      ichClass: hasVulnerableAmine ? 'Class 1' : 'Class 3',
      origin: hasVulnerableAmine ? 'Drug Product / Excipient Nitrite Reaction' : 'Solvent / Amine Reagent Carryover',
      requiredPurgeFactor: hasVulnerableAmine ? reqPurgeBase : 100,
      calculatedPurgeFactor: hasVulnerableAmine ? Math.round(reqPurgeBase * (cpcaPotencyScore >= 4 ? 1.4 : 0.45)) : 850,
      controlOption:
        hasVulnerableAmine && cpcaPotencyScore <= 3
          ? 'Option 1 (API Spec)'
          : hasVulnerableAmine
            ? 'Option 3 (IPC Test)'
            : 'Option 4 (Purge Waived)',
      status:
        hasVulnerableAmine && cpcaPotencyScore <= 2
          ? 'ACTION_REQUIRED'
          : hasVulnerableAmine
            ? 'MONITOR'
            : 'PASS',
    },
    {
      impurityName: hasAmideAnilinePrecursor || hasAniline ? 'Residual Aryl Amine Intermediate' : 'Heteroaryl Coupling Starting Material',
      ichClass: hasAniline ? 'Class 2' : 'Class 3',
      origin: 'Penultimate Amide / Cross-Coupling Step',
      requiredPurgeFactor: Math.max(50, Math.round(reqPurgeBase * 0.4)),
      calculatedPurgeFactor: 1200,
      controlOption:
        hasAniline || 1200 < Math.max(50, Math.round(reqPurgeBase * 0.4))
          ? 'Option 3 (IPC Test)'
          : 'Option 4 (Purge Waived)',
      status:
        hasAniline || 1200 < Math.max(50, Math.round(reqPurgeBase * 0.4))
          ? 'MONITOR'
          : 'PASS',
    },
    {
      impurityName: 'Alkylating Reagent / Sulfonate Ester (EMS/MMS)',
      ichClass: hasAlkylHalideOrSulfonate ? 'Class 2' : 'Class 4',
      origin: 'Salt Formation / Alkylation Step',
      requiredPurgeFactor: hasAlkylHalideOrSulfonate ? 500 : 100,
      calculatedPurgeFactor: hasAlkylHalideOrSulfonate ? 320 : 2400,
      controlOption: hasAlkylHalideOrSulfonate ? 'Option 1 (API Spec)' : 'Option 4 (Purge Waived)',
      status: hasAlkylHalideOrSulfonate ? 'ACTION_REQUIRED' : 'PASS',
    },
    {
      impurityName: 'Process Degradant / Hydrolysis Product',
      ichClass: 'Class 5',
      origin: 'Final Isolation & Drying',
      requiredPurgeFactor: 10,
      calculatedPurgeFactor: 500,
      controlOption: 'Option 4 (Purge Waived)',
      status: 'PASS',
    },
  ];

  const complianceVerdict: IchM7NitrosamineAssessment['complianceVerdict'] =
    cpcaCategory === 'CAT_1' || cpcaCategory === 'CAT_2' || apiLimitPpm < 1.5
      ? 'STRICT_NDSRI_TESTING'
      : detectedSites.length > 0
        ? 'CONTROL_PLAN_REQUIRED'
        : 'LOW_RISK_TTC';

  const cmcControls: string[] = [];
  if (hasVulnerableAmine) {
    cmcControls.push(
      `CPCA ${cpcaCategory.replace('_', ' ')} assigns AI = ${acceptableIntakeNgDay} ng/day → API spec limit = ${apiLimitPpm} ppm at MDD ${maxDailyDoseMg} mg/day (10% reporting threshold: ${tenPercentControlThresholdPpm} ppm).`
    );
    cmcControls.push(
      'Screen low-nitrite excipient lots (MCC, crospovidone, Mg stearate <0.5 ppm NO2⁻) and add 0.1–0.5% propyl gallate / ascorbic acid if wet granulation is used.'
    );
  } else {
    cmcControls.push(
      `No direct secondary/tertiary nitrosatable amine detected; apply standard ICH M7 TTC = 1500 ng/day (API limit ${apiLimitPpm} ppm at MDD ${maxDailyDoseMg} mg/day).`
    );
  }
  if (hasAniline || hasAmideAnilinePrecursor) {
    cmcControls.push(
      'Run confirmatory bacterial reverse mutation (Ames OECD 471) on aryl amine intermediate and document Option 4 purge ≥1000× in Module 3.2.S.3.2.'
    );
  }
  cmcControls.push(
    'Include validated LC-MS/MS trace nitrosamine method (LOQ ≤ 10% of AI limit) in CRO GMP batch release specification.'
  );

  return {
    moleculeName: evaluation.name,
    targetSymbol: target.symbol,
    maxDailyDoseMg,
    cpcaCategory,
    cpcaPotencyScore,
    acceptableIntakeNgDay,
    apiLimitPpm,
    tenPercentControlThresholdPpm,
    detectedSites,
    purgeTable,
    complianceVerdict,
    cmcControls,
  };
}

// ============================================================================
// 3. Reactive Metabolite (GSH Trapping) & Idiosyncratic DILI (DILI-Sim / BSEP)
// ============================================================================

export interface BioactivationAlert {
  id: string;
  motifName: string;
  reactiveSpecies: string;
  trappingAgent: 'GSH (Soft Nucleophile)' | 'KCN / Methoxylamine (Hard Imine)' | 'Both GSH + KCN';
  severity: RiskBand;
  medChemDetoxSwap: string;
}

export interface DiliBenchmarkPoint {
  name: string;
  cLogP: number;
  dailyDoseMg: number;
  diliClass: 'SEVERE_WITHDRAWN' | 'MODERATE_WARNING' | 'CLEAN_LOW_DILI';
}

export const DILI_SIM_BENCHMARKS: DiliBenchmarkPoint[] = [
  { name: 'Troglitazone', cLogP: 4.5, dailyDoseMg: 400, diliClass: 'SEVERE_WITHDRAWN' },
  { name: 'Nefazodone', cLogP: 4.1, dailyDoseMg: 300, diliClass: 'SEVERE_WITHDRAWN' },
  { name: 'Lapatinib', cLogP: 5.1, dailyDoseMg: 1250, diliClass: 'MODERATE_WARNING' },
  { name: 'Gefitinib', cLogP: 3.7, dailyDoseMg: 250, diliClass: 'MODERATE_WARNING' },
  { name: 'Osimertinib', cLogP: 3.5, dailyDoseMg: 80, diliClass: 'CLEAN_LOW_DILI' },
  { name: 'Sitagliptin', cLogP: 1.5, dailyDoseMg: 100, diliClass: 'CLEAN_LOW_DILI' },
];

export interface ReactiveMetaboliteDiliAssessment {
  moleculeName: string;
  targetSymbol: string;
  dailyDoseMg: number;
  cLogP: number;
  ruleOfTwoTriggered: boolean; // Chen et al. FDA Rule-of-Two: Daily Dose >= 100 mg AND cLogP >= 3.0
  dailyCovalentBurdenMg: number; // Estimated daily reactive metabolite body burden (mg/day)
  bsepIc50Um: number; // Bile Salt Export Pump inhibition IC50
  bsepRisk: RiskBand;
  mitochondrialRisk: RiskBand;
  idiliRiskScore: number; // 0 - 100
  idiliVerdict: 'LOW_IDILI_RISK' | 'MODERATE_MONITOR_ALT' | 'HIGH_IDILI_LIABILITY';
  alerts: BioactivationAlert[];
  trappingAssayPlan: string[];
}

export function evaluateReactiveMetaboliteDili(
  evaluation: CandidateEvaluation,
  target: ProteinTarget
): ReactiveMetaboliteDiliAssessment {
  const smi = evaluation.smiles;
  const d = evaluation.descriptors;
  const dose = computeHumanDoseAndTi(evaluation, target);
  const dailyDoseMg = Math.max(2, Math.round(dose.predictedDailyDoseQdMg));

  const alerts: BioactivationAlert[] = [];

  if (
    /c\dccoc\d|c\dccsc\d|o\dcccc\d|s\dcccc\d/i.test(smi) ||
    (/c(\d)[^n]*[os]\1/.test(smi) && !/c\dnc[os]\d|s\dcnc\d|o\dcnc\d|c\dcn[os]\d|c\d[os]cn\d/.test(smi))
  ) {
    alerts.push({
      id: 'furan_thiophene',
      motifName: 'Furan / Thiophene Five-Membered Heterocycle',
      reactiveSpecies: 'Cis-enedione / S-oxide epoxide (CYP epoxidation)',
      trappingAgent: 'GSH (Soft Nucleophile)',
      severity: 'HIGH',
      medChemDetoxSwap: 'Replace furan/thiophene with oxazole, thiazole, pyrazole, or fluoro-phenyl isostere.',
    });
  }
  if (/C=CC\(=O\)N|C#CC\(=O\)N/i.test(smi)) {
    alerts.push({
      id: 'michael_acceptor',
      motifName: 'Acrylamide / Ynamide Michael Acceptor',
      reactiveSpecies: 'Direct electrophilic thiol conjugate (non-enzymatic)',
      trappingAgent: 'GSH (Soft Nucleophile)',
      severity: 'MODERATE',
      medChemDetoxSwap: 'Verify intrinsic GSH t1/2 > 90 min; tune β-dimethylaminomethyl substituent or test reversible cyanoacrylamide.',
    });
  }
  if (/c\dccc\(O\)cc\d|c\dccc\(N\)cc\d|Oc\dccc\(N/i.test(smi)) {
    alerts.push({
      id: 'quinone_imine',
      motifName: 'Aniline / Para-Aminophenol / Catechol Core',
      reactiveSpecies: 'Quinoneimine / ortho-quinone (2e⁻ CYP oxidation)',
      trappingAgent: 'GSH (Soft Nucleophile)',
      severity: 'HIGH',
      medChemDetoxSwap: 'Introduce meta-F or replace phenyl ring with 2-aminopyridine / pyrimidine to raise oxidation potential.',
    });
  }
  if (/C\(=O\)O(?![Cc\d])|O=C\(O\)|OC\(=O\)/.test(smi)) {
    alerts.push({
      id: 'acyl_glucuronide',
      motifName: 'Aliphatic / Benzylic Carboxylic Acid',
      reactiveSpecies: 'Acyl glucuronide (UGT acyl migration & protein adduct)',
      trappingAgent: 'GSH (Soft Nucleophile)',
      severity: 'MODERATE',
      medChemDetoxSwap: 'Measure acyl-glucuronide rearrangement t1/2 (>4h safe) or swap to tetrazole / acylsulfonamide bioisostere.',
    });
  }
  if (/c\dccc\dOCOc\dc\d|OCO/i.test(smi)) {
    alerts.push({
      id: 'methylenedioxy',
      motifName: 'Methylenedioxyphenyl (MDP) Ring',
      reactiveSpecies: 'Carbene-iron MI complex (CYP3A4 MBI)',
      trappingAgent: 'Both GSH + KCN',
      severity: 'HIGH',
      medChemDetoxSwap: 'Replace -OCH2O- with -OCF2O- (difluoro-MDP) or methoxy-fluoro phenyl.',
    });
  }
  if (/N\dCCCC\d|N\dCCCCC\d|N\dCCN/i.test(smi)) {
    alerts.push({
      id: 'cyclic_iminium',
      motifName: 'Cyclic Aliphatic Amine (Piperidine / Pyrrolidine / Piperazine)',
      reactiveSpecies: 'Reactive iminium ion (α-C oxidation by CYP/AO)',
      trappingAgent: 'KCN / Methoxylamine (Hard Imine)',
      severity: 'MODERATE',
      medChemDetoxSwap: 'Block α-carbon with gem-dimethyl, bridgehead sp³, or replace with morpholine/oxetane-amine.',
    });
  }
  if (/\[N\+\]\(=O\)\[O-\]|NN/i.test(smi)) {
    alerts.push({
      id: 'nitro_hydrazine',
      motifName: 'Nitroaromatic / Hydrazine Group',
      reactiveSpecies: 'Nitroso / hydroxylamine / diazonium radical',
      trappingAgent: 'Both GSH + KCN',
      severity: 'HIGH',
      medChemDetoxSwap: 'Replace nitro group with cyano (-CN), methylsulfonyl (-SO2Me), or trifluoromethyl (-CF3).',
    });
  }
  if (/c\dccsc\d|SCCN|SCC\(=O\)/i.test(smi) && !alerts.some((a) => a.id === 'furan_thiophene')) {
    alerts.push({
      id: 'thioether',
      motifName: 'Aliphatic Thioether / Thiazole Sulfur Oxidation Site',
      reactiveSpecies: 'Sulfoxide / reactive sulfenic acid intermediate',
      trappingAgent: 'GSH (Soft Nucleophile)',
      severity: 'LOW',
      medChemDetoxSwap: 'Pre-oxidize to metabolically stable sulfone (-SO2-) or replace sulfur linker with ether/methylene.',
    });
  }

  const ruleOfTwoTriggered = dailyDoseMg >= 100 && d.logP >= 3.0;
  const highAlerts = alerts.filter((a) => a.severity === 'HIGH').length;
  const modAlerts = alerts.filter((a) => a.severity === 'MODERATE').length;

  // Fraction converted to reactive metabolite scaled by structural alerts
  const rmFraction = clamp(0.015 + highAlerts * 0.085 + modAlerts * 0.032, 0.01, 0.45);
  const dailyCovalentBurdenMg = round(dailyDoseMg * rmFraction, 1);

  // BSEP inhibition strongly correlates with high MW (>450) + high cLogP (>3.2) + anionic/lipophilic bulk
  const bsepIc50Um = round(
    clamp(140 - d.logP * 22 - Math.max(0, d.molecularWeight - 380) * 0.24 - (/C\(=O\)O(?![C])/.test(smi) ? 25 : 0), 1.8, 180),
    1
  );
  const bsepRisk: RiskBand = bsepIc50Um < 25 ? 'HIGH' : bsepIc50Um < 65 ? 'MODERATE' : 'LOW';

  const mitochondrialRisk: RiskBand =
    (d.logP >= 4.0 && d.molecularWeight >= 450) || highAlerts >= 2
      ? 'HIGH'
      : d.logP >= 3.2 || highAlerts >= 1
        ? 'MODERATE'
        : 'LOW';

  const idiliRiskScore = Math.round(
    clamp(
      14 +
        (ruleOfTwoTriggered ? 28 : dailyDoseMg >= 100 || d.logP >= 3.5 ? 12 : 0) +
        highAlerts * 18 +
        modAlerts * 8 +
        (bsepRisk === 'HIGH' ? 16 : bsepRisk === 'MODERATE' ? 7 : 0) +
        (mitochondrialRisk === 'HIGH' ? 12 : mitochondrialRisk === 'MODERATE' ? 5 : 0),
      5,
      98
    )
  );

  const idiliVerdict: ReactiveMetaboliteDiliAssessment['idiliVerdict'] =
    idiliRiskScore >= 62
      ? 'HIGH_IDILI_LIABILITY'
      : idiliRiskScore >= 36
        ? 'MODERATE_MONITOR_ALT'
        : 'LOW_IDILI_RISK';

  const trappingAssayPlan: string[] = [];
  if (alerts.length > 0) {
    const needsKcn = alerts.some((a) => a.trappingAgent !== 'GSH (Soft Nucleophile)');
    trappingAssayPlan.push(
      `Run HLM + NADPH trapping screen with 5 mM GSH${needsKcn ? ' + 1 mM KCN (for cyclic iminium ions)' : ''} and LC-HRMS neutral-loss (129 Da) scan.`
    );
  } else {
    trappingAssayPlan.push(
      'No high-alert bioactivation motifs detected; run confirmatory HLM + GSH screening prior to GLP candidate nomination.'
    );
  }
  if (dailyCovalentBurdenMg >= 10 || ruleOfTwoTriggered) {
    trappingAssayPlan.push(
      `Daily covalent burden ~${dailyCovalentBurdenMg} mg/day (${ruleOfTwoTriggered ? 'FDA Rule-of-Two positive' : 'elevated dose'}); quantify [¹⁴C] covalent binding in human hepatocytes (target <50 pmol eq/mg protein) and lower QD dose <50 mg via potency/CL optimization.`
    );
  }
  if (bsepRisk !== 'LOW' || mitochondrialRisk !== 'LOW') {
    trappingAssayPlan.push(
      `Run inverted BSEP vesicle assay (pred IC50 ${bsepIc50Um} µM) + HepG2 glucose/galactose mitochondrial toxicity ratio before 28-day GLP studies.`
    );
  }

  return {
    moleculeName: evaluation.name,
    targetSymbol: target.symbol,
    dailyDoseMg,
    cLogP: round(d.logP, 2),
    ruleOfTwoTriggered,
    dailyCovalentBurdenMg,
    bsepIc50Um,
    bsepRisk,
    mitochondrialRisk,
    idiliRiskScore,
    idiliVerdict,
    alerts,
    trappingAssayPlan,
  };
}

// ============================================================================
// 4. Role / Domain Focus Workspace Preset Filtering (UX De-cluttering)
// ============================================================================

export type RoleFocusPreset = 'all' | 'medchem' | 'dmpk' | 'cmc' | 'clinical';

export const ROLE_FOCUS_STORAGE_KEY = 'dd_role_focus_v120';

export type ModuleDiscipline = 'medchem' | 'dmpk' | 'cmc' | 'clinical';

export function isDisciplineVisible(
  role: RoleFocusPreset,
  discipline: ModuleDiscipline
): boolean {
  if (role === 'all') return true;
  return role === discipline;
}
