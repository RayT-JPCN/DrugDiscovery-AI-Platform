import { computeHumanDoseAndTi } from './clinicalDoseAndSketcher';
import { analyzeMolecule, tanimotoSimilarity } from './smiles';
import type {
  CandidateEvaluation,
  CandidateInputItem,
  ProteinTarget,
  ResearchTaskFlags,
} from './types';
import {
  evaluatePbpkTissueDistribution,
  evaluateReactiveMetaboliteDili,
} from './v120Engine';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function round(val: number, digits = 2): number {
  const m = Math.pow(10, digits);
  return Math.round(val * m) / m;
}

// ============================================================================
// 1. Next-Gen Modality Lab: bRo5 PROTAC Degrader & ADC Linker-Payload Engine
// ============================================================================

export type ProtacE3Ligase = 'CRBN' | 'VHL';
export type ProtacLinkerClass = 'PEG' | 'ALKYL' | 'RIGID_PIPERAZINE';
export type AdcDarLevel = 2 | 4 | 6 | 8;
export type AdcLinkerClass =
  | 'CLEAVABLE_VC_PAB'
  | 'CLEAVABLE_DISULFIDE'
  | 'NON_CLEAVABLE_SMCC';

export interface ProtacDesignOptions {
  e3Ligase: ProtacE3Ligase;
  linkerClass: ProtacLinkerClass;
  linkerLengthAtoms: number; // 4..16
}

export interface AdcPayloadOptions {
  dar: AdcDarLevel;
  linkerClass: AdcLinkerClass;
}

export interface Bro5RuleAxis {
  id: string;
  label: string;
  value: number;
  limit: number;
  unit: string;
  passed: boolean;
  pctOfLimit: number;
}

export interface ProtacAssessment {
  e3Ligase: ProtacE3Ligase;
  linkerClass: ProtacLinkerClass;
  linkerLengthAtoms: number;
  chimeraMw: number;
  chimeraLogP: number;
  chimeraTpsa: number;
  chimeraHbd: number;
  chimeraHba: number;
  chimeraRotB: number;
  chimeraAromaticRings: number;
  abbvieMps: number; // AbbVie Multi-Parametric Score: |cLogP - 3| + ArRings + RotB (<= 14 favorable oral bRo5)
  oralPermeabilityBand: 'ORAL_VIABLE' | 'FORMULATION_NEEDED' | 'IV_ONLY';
  cooperativityAlpha: number; // Ternary complex cooperativity estimate (0.4 - 8.0)
  hookEffectWindowFold: number; // DC50 to hook-effect concentration ratio
  predictedDc50Nm: number;
  dmaxPct: number;
  bro5Axes: Bro5RuleAxis[];
  designNotes: string[];
}

export interface AdcPayloadAssessment {
  dar: AdcDarLevel;
  linkerClass: AdcLinkerClass;
  payloadLogP: number;
  payloadTpsa: number;
  payloadMw: number;
  hicHydrophobicityScore: number; // 0 - 100 (higher = worse aggregation / fast clearance)
  aggregationRiskBand: 'LOW' | 'MODERATE' | 'HIGH';
  bystanderScore: number; // 0 - 100
  bystanderBand: 'HIGH_BYSTANDER' | 'MODERATE_BYSTANDER' | 'LOW_TRAPPED';
  plasmaStabilityDays: number;
  recommendedConjugation: string;
  adcVerdict: 'OPTIMAL_ADC_CANDIDATE' | 'HYDROPHILIC_LINKER_NEEDED' | 'HIGH_AGGREGATION_RISK';
  designNotes: string[];
}

export function evaluateProtacDesign(
  evaluation: CandidateEvaluation,
  target: ProteinTarget,
  options: ProtacDesignOptions = {
    e3Ligase: 'CRBN',
    linkerClass: 'RIGID_PIPERAZINE',
    linkerLengthAtoms: 8,
  }
): ProtacAssessment {
  const d = evaluation.descriptors;
  const len = Math.round(clamp(options.linkerLengthAtoms, 4, 16));

  // E3 ligase recruiting ligand physicochemical deltas
  const e3Delta =
    options.e3Ligase === 'CRBN'
      ? { mw: 258, logP: 0.35, tpsa: 83.5, hbd: 1, hba: 4, rotB: 1, arRings: 2 }
      : { mw: 430, logP: 2.05, tpsa: 112.0, hbd: 3, hba: 5, rotB: 6, arRings: 2 };

  // Linker deltas per chain length
  const linkerDelta =
    options.linkerClass === 'PEG'
      ? {
          mw: len * 15.2,
          logP: -0.22 * (len / 3),
          tpsa: Math.floor(len / 3) * 9.2 + 9.2,
          hbd: 0,
          hba: Math.max(1, Math.floor(len / 3) + 1),
          rotB: Math.max(2, len - 1),
          arRings: 0,
        }
      : options.linkerClass === 'ALKYL'
        ? {
            mw: len * 14.0,
            logP: 0.42 * len,
            tpsa: 0,
            hbd: 0,
            hba: 0,
            rotB: Math.max(2, len - 1),
            arRings: 0,
          }
        : {
            // Rigid piperazine / spirocyclic linker dramatically lowers RotB & improves oral bRo5 absorption
            mw: len * 16.5 + 24,
            logP: 0.14 * len - 0.3,
            tpsa: 12.8,
            hbd: 0,
            hba: 2,
            rotB: Math.max(1, Math.round(len * 0.35)),
            arRings: 0,
          };

  // Warhead attachment removes 1 exit-vector H (~2 Da) and adds amide/ether exit vector
  const chimeraMw = round(d.molecularWeight + e3Delta.mw + linkerDelta.mw - 2, 1);
  const chimeraLogP = round(d.logP + e3Delta.logP + linkerDelta.logP, 2);
  const chimeraTpsa = round(d.tpsa + e3Delta.tpsa + linkerDelta.tpsa, 1);
  const chimeraHbd = d.hBondDonors + e3Delta.hbd + linkerDelta.hbd;
  const chimeraHba = d.hBondAcceptors + e3Delta.hba + linkerDelta.hba;
  const chimeraRotB = d.rotatableBonds + e3Delta.rotB + linkerDelta.rotB;
  const chimeraAromaticRings = d.aromaticRingCount + e3Delta.arRings + linkerDelta.arRings;

  // AbbVie Multi-Parametric Score (DeGoey et al., J. Med. Chem. 2018):
  // MPS = |cLogP - 3| + AromaticRings + RotatableBonds (<= 14 favorable oral bRo5 space)
  const abbvieMps = round(Math.abs(chimeraLogP - 3) + chimeraAromaticRings + chimeraRotB, 1);

  const oralPermeabilityBand: ProtacAssessment['oralPermeabilityBand'] =
    abbvieMps <= 14.5 && chimeraMw <= 950 && chimeraHbd <= 4
      ? 'ORAL_VIABLE'
      : abbvieMps <= 19.5 && chimeraMw <= 1100
        ? 'FORMULATION_NEEDED'
        : 'IV_ONLY';

  // Ternary complex cooperativity (α) peaks around 7-11 atoms, boosted by rigidified linkers
  const distFromOptLen = Math.abs(len - 9);
  const rigidBonus = options.linkerClass === 'RIGID_PIPERAZINE' ? 1.35 : options.linkerClass === 'PEG' ? 0.95 : 1.05;
  const e3Bonus = options.e3Ligase === 'VHL' ? 1.15 : 1.0;
  const cooperativityAlpha = round(
    clamp((4.2 - distFromOptLen * 0.42) * rigidBonus * e3Bonus, 0.45, 7.8),
    2
  );

  // Higher cooperativity widens the window before hook effect sets in
  const hookEffectWindowFold = Math.round(clamp(cooperativityAlpha * 42 + 25, 20, 420));
  const dose = computeHumanDoseAndTi(evaluation, target);
  const predictedDc50Nm = round(
    clamp((dose.effectiveKiNm * 0.72) / Math.max(0.5, Math.sqrt(cooperativityAlpha)), 0.4, 2500),
    1
  );
  const dmaxPct = Math.round(
    clamp(64 + cooperativityAlpha * 6.5 - (len < 6 ? 14 : 0) - (len > 14 ? 9 : 0), 42, 97)
  );

  const bro5Axes: Bro5RuleAxis[] = [
    {
      id: 'mw',
      label: 'Chimera MW',
      value: chimeraMw,
      limit: 1000,
      unit: 'Da',
      passed: chimeraMw <= 1000,
      pctOfLimit: round(clamp((chimeraMw / 1000) * 100, 10, 140), 0),
    },
    {
      id: 'logp',
      label: 'cLogP',
      value: chimeraLogP,
      limit: 6.5,
      unit: '',
      passed: chimeraLogP <= 6.5 && chimeraLogP >= 1.5,
      pctOfLimit: round(clamp((Math.max(0, chimeraLogP) / 6.5) * 100, 10, 140), 0),
    },
    {
      id: 'tpsa',
      label: 'TPSA',
      value: chimeraTpsa,
      limit: 200,
      unit: 'Å²',
      passed: chimeraTpsa <= 200,
      pctOfLimit: round(clamp((chimeraTpsa / 200) * 100, 10, 140), 0),
    },
    {
      id: 'hbd',
      label: 'HBD',
      value: chimeraHbd,
      limit: 5,
      unit: '',
      passed: chimeraHbd <= 5,
      pctOfLimit: round(clamp((chimeraHbd / 5) * 100, 10, 140), 0),
    },
    {
      id: 'rotb',
      label: 'RotB',
      value: chimeraRotB,
      limit: 15,
      unit: '',
      passed: chimeraRotB <= 15,
      pctOfLimit: round(clamp((chimeraRotB / 15) * 100, 10, 140), 0),
    },
  ];

  const designNotes: string[] = [
    options.e3Ligase === 'CRBN'
      ? 'CRBN (lenalidomide/pomalidomide IMiD) keeps chimera MW compact (+258 Da) and HBD low, favoring oral bioavailability; counter-screen IKZF1/3 & GSPT1 neosubstrates.'
      : 'VHL peptidomimetic ligand (+430 Da, +3 HBD) increases ternary selectivity and avoids IMiD teratogenicity, but raises AbbVie MPS—consider rigidified linkers or IV/amorphous solid dispersion.',
    options.linkerClass === 'RIGID_PIPERAZINE'
      ? `Rigid piperazine/spiro linker (${len} atoms) cuts rotatable bonds to ${chimeraRotB} and boosts cooperativity α=${cooperativityAlpha}, widening the hook-effect margin (${hookEffectWindowFold}×).`
      : options.linkerClass === 'PEG'
        ? `Flexible PEG linker (${len} atoms) lowers cLogP to ${chimeraLogP} for solubility, but adds rotatable bonds (${chimeraRotB}); rigidify central segment to improve AbbVie MPS.`
        : `Alkyl chain (${len} atoms) elevates lipophilicity (cLogP ${chimeraLogP}) and CYP3A4 clearance liability; insert heteroatom or piperidine ring to lower LogP.`,
    oralPermeabilityBand === 'ORAL_VIABLE'
      ? `AbbVie MPS ${abbvieMps} (≤14.5) sits inside the oral bRo5 absorption corridor (comparable to clinical CRBN degraders like ARV-110/ARV-471).`
      : `AbbVie MPS ${abbvieMps} exceeds oral bRo5 sweet spot (14.5); trim warhead aromatic rings or switch to CRBN + rigid piperazine linker to restore oral F%.`,
  ];

  return {
    e3Ligase: options.e3Ligase,
    linkerClass: options.linkerClass,
    linkerLengthAtoms: len,
    chimeraMw,
    chimeraLogP,
    chimeraTpsa,
    chimeraHbd,
    chimeraHba,
    chimeraRotB,
    chimeraAromaticRings,
    abbvieMps,
    oralPermeabilityBand,
    cooperativityAlpha,
    hookEffectWindowFold,
    predictedDc50Nm,
    dmaxPct,
    bro5Axes,
    designNotes,
  };
}

export function evaluateAdcPayload(
  evaluation: CandidateEvaluation,
  options: AdcPayloadOptions = {
    dar: 4,
    linkerClass: 'CLEAVABLE_VC_PAB',
  }
): AdcPayloadAssessment {
  const d = evaluation.descriptors;
  const dar = options.dar;

  const linkerHydrophobicityPenalty =
    options.linkerClass === 'CLEAVABLE_VC_PAB'
      ? 14
      : options.linkerClass === 'CLEAVABLE_DISULFIDE'
        ? 8
        : 5;

  // HIC aggregation score grows sharply with payload cLogP * DAR
  const rawHic = Math.max(0, d.logP + 0.5) * dar * 3.1 + linkerHydrophobicityPenalty;
  const hicHydrophobicityScore = Math.round(clamp(rawHic, 12, 98));
  const aggregationRiskBand: AdcPayloadAssessment['aggregationRiskBand'] =
    hicHydrophobicityScore >= 68
      ? 'HIGH'
      : hicHydrophobicityScore >= 44
        ? 'MODERATE'
        : 'LOW';

  // Bystander permeability requires membrane-permeable neutral free payload (cleavable linker)
  let bystanderScore = 22;
  if (options.linkerClass === 'NON_CLEAVABLE_SMCC') {
    // Charged Lys-SMCC catabolite cannot cross neighboring tumor cell membranes
    bystanderScore = Math.round(clamp(16 + (d.logP > 3 ? 6 : 0), 10, 28));
  } else {
    const logPBonus = d.logP >= 1.5 && d.logP <= 4.8 ? 48 : d.logP > 4.8 ? 34 : 24;
    const tpsaBonus = d.tpsa <= 95 ? 26 : d.tpsa <= 130 ? 15 : 5;
    const mwBonus = d.molecularWeight <= 550 ? 12 : 4;
    bystanderScore = Math.round(clamp(logPBonus + tpsaBonus + mwBonus, 24, 95));
  }

  const bystanderBand: AdcPayloadAssessment['bystanderBand'] =
    bystanderScore >= 65
      ? 'HIGH_BYSTANDER'
      : bystanderScore >= 38
        ? 'MODERATE_BYSTANDER'
        : 'LOW_TRAPPED';

  const plasmaStabilityDays =
    options.linkerClass === 'NON_CLEAVABLE_SMCC'
      ? round(clamp(11.5 - dar * 0.45, 6.2, 11.0), 1)
      : options.linkerClass === 'CLEAVABLE_VC_PAB'
        ? round(clamp(8.4 - dar * 0.42, 4.0, 7.8), 1)
        : round(clamp(6.0 - dar * 0.38, 2.5, 5.5), 1);

  const recommendedConjugation =
    dar >= 6
      ? 'Hydrophilic PEG8/Polysarcosine Masked Interchain Cys (DAR 6–8 homogenous)'
      : aggregationRiskBand === 'HIGH'
        ? 'Site-Specific Engineered Cys (THIOMAB) + β-Glucuronide Hydrophilic Spacer'
        : 'Site-Specific Glycan or Engineered Cys Conjugation (Uniform DAR 2–4)';

  const adcVerdict: AdcPayloadAssessment['adcVerdict'] =
    aggregationRiskBand === 'HIGH'
      ? 'HIGH_AGGREGATION_RISK'
      : aggregationRiskBand === 'MODERATE'
        ? 'HYDROPHILIC_LINKER_NEEDED'
        : 'OPTIMAL_ADC_CANDIDATE';

  const designNotes: string[] = [
    `Payload cLogP ${d.logP.toFixed(2)} at DAR ${dar} yields HIC Hydrophobicity Index ${hicHydrophobicityScore}/100 (${aggregationRiskBand} aggregation & rapid liver RES clearance risk).`,
    options.linkerClass === 'NON_CLEAVABLE_SMCC'
      ? 'Non-cleavable SMCC linker maximizes systemic stability (minimal free payload leakage) but produces charged Lys-SMCC catabolite—best suited for homogeneous high-antigen tumors without bystander need.'
      : `Cleavable linker releases neutral membrane-permeable payload (Bystander Score ${bystanderScore}/100), enabling eradication of heterogeneous target-low neighbor tumor cells.`,
    dar >= 6 && d.logP > 2.8
      ? 'At DAR ≥ 6 with cLogP > 2.8, incorporate hydrophilic polysarcosine or PEGylated glucuronide masking to avoid HIC shift and accelerated hepatic clearance.'
      : `Conjugation strategy: ${recommendedConjugation}.`,
  ];

  return {
    dar,
    linkerClass: options.linkerClass,
    payloadLogP: round(d.logP, 2),
    payloadTpsa: round(d.tpsa, 1),
    payloadMw: round(d.molecularWeight, 1),
    hicHydrophobicityScore,
    aggregationRiskBand,
    bystanderScore,
    bystanderBand,
    plasmaStabilityDays,
    recommendedConjugation,
    adcVerdict,
    designNotes,
  };
}

// ============================================================================
// 2. Multi-Dose Steady-State PK & Missed-Dose Simulator (PO / IV / SC)
// ============================================================================

export type PkRegimen = 'QD' | 'BID' | 'QW';
export type PkRoute = 'PO' | 'IV' | 'SC';

export interface SteadyStatePkOptions {
  regimen: PkRegimen;
  route: PkRoute;
  useLoadingDose: boolean;
  simulateMissedDose: boolean;
}

export interface SteadyStatePkPoint {
  hour: number;
  day: number;
  freeConcNm: number;
  baselineFreeConcNm: number;
}

export interface SteadyStatePkAssessment {
  moleculeName: string;
  regimen: PkRegimen;
  route: PkRoute;
  useLoadingDose: boolean;
  simulateMissedDose: boolean;
  horizonDays: number;
  intervalHours: number;
  perDoseMg: number;
  loadingDoseMg: number;
  halfLifeHours: number;
  ic50Nm: number;
  ic90Nm: number;
  toxCeilingNm: number;
  cssMaxNm: number;
  cssMinNm: number;
  cssAvgNm: number;
  peakTroughRatio: number;
  accumulationRatioR: number;
  timeToSteadyStateDays: number;
  timeAboveIc90Pct: number;
  timeAboveIc50Pct: number;
  missedDoseHour: number | null;
  missedDoseDropPct: number;
  timePoints: SteadyStatePkPoint[];
  clinicalGuidance: string[];
}

export function simulateSteadyStatePk(
  evaluation: CandidateEvaluation,
  target: ProteinTarget,
  options: SteadyStatePkOptions = {
    regimen: 'QD',
    route: 'PO',
    useLoadingDose: false,
    simulateMissedDose: false,
  }
): SteadyStatePkAssessment {
  const dose = computeHumanDoseAndTi(evaluation, target);
  const halfLifeHours = round(clamp(dose.predictedHalfLifeH, 3.0, 48.0), 1);
  const ke = Math.LN2 / halfLifeHours;

  const intervalHours = options.regimen === 'BID' ? 12 : options.regimen === 'QD' ? 24 : 168;
  const horizonDays = options.regimen === 'QW' ? 14 : 7;
  const horizonHours = horizonDays * 24;

  // Dose per administration scaled to keep weekly/daily mass balanced
  const dailyMg = Math.max(5, Math.round(dose.predictedDailyDoseQdMg));
  const perDoseMg =
    options.regimen === 'BID'
      ? Math.max(5, Math.round(dailyMg * 0.5))
      : options.regimen === 'QD'
        ? dailyMg
        : Math.max(20, Math.round(dailyMg * 4.5));
  const loadingDoseMg = options.useLoadingDose ? perDoseMg * 2 : perDoseMg;

  // Absorption rate & bioavailability factor relative to oral baseline
  const ka = options.route === 'IV' ? 8.0 : options.route === 'PO' ? 1.15 : 0.28;
  const oralBioF = clamp(dose.oralBioavailabilityPct / 100, 0.05, 0.98);
  const routeBioMult =
    options.route === 'IV'
      ? clamp(1 / Math.max(0.25, oralBioF), 1.1, 2.2)
      : options.route === 'SC'
        ? clamp(0.78 / Math.max(0.25, oralBioF), 0.9, 1.6)
        : 1.0;

  // Calibrate single-dose amplitude so PO QD single dose matches predictedCmaxFreeNm
  const singleDoseShape = (dt: number, kaVal: number): number => {
    if (dt < 0) return 0;
    if (kaVal >= 6.0) {
      // IV 15-min bolus/infusion peak
      const rise = dt < 0.25 ? dt / 0.25 : 1;
      return rise * Math.exp(-ke * Math.max(0, dt - 0.25));
    }
    if (Math.abs(kaVal - ke) < 0.04) {
      return dt * kaVal * Math.exp(-ke * dt);
    }
    return Math.max(0, (kaVal / (kaVal - ke)) * (Math.exp(-ke * dt) - Math.exp(-kaVal * dt)));
  };

  let poUnitPeak = 0.001;
  for (let t = 0.25; t <= 24; t += 0.25) {
    poUnitPeak = Math.max(poUnitPeak, singleDoseShape(t, 1.15));
  }
  const doseScaleFactor = (Math.max(10, dose.predictedCmaxFreeNm) / poUnitPeak) * (perDoseMg / dailyMg) * routeBioMult;

  const doseTimes: Array<{ time: number; mult: number }> = [];
  for (let t = 0; t < horizonHours; t += intervalHours) {
    doseTimes.push({ time: t, mult: t === 0 && options.useLoadingDose ? 2.0 : 1.0 });
  }

  // Missed dose at Day 4 (72h) for QD/BID or Day 7 (168h) for QW
  const missedDoseHour = options.simulateMissedDose
    ? options.regimen === 'QW'
      ? 168
      : 72
    : null;

  const evalAt = (t: number, skipHour: number | null): number => {
    let sum = 0;
    for (const dItem of doseTimes) {
      if (skipHour !== null && dItem.time === skipHour) continue;
      if (t >= dItem.time) {
        sum += dItem.mult * doseScaleFactor * singleDoseShape(t - dItem.time, ka);
      }
    }
    return round(Math.max(0, sum), 1);
  };

  const stepHours = horizonDays === 14 ? 4 : 2;
  const timePoints: SteadyStatePkPoint[] = [];
  for (let h = 0; h <= horizonHours; h += stepHours) {
    timePoints.push({
      hour: h,
      day: round(h / 24, 2),
      baselineFreeConcNm: evalAt(h, null),
      freeConcNm: evalAt(h, missedDoseHour),
    });
  }

  // Steady-state interval metrics (last full dosing interval of baseline curve)
  const ssStart = Math.max(0, horizonHours - intervalHours);
  const ssSamples: number[] = [];
  for (let h = ssStart; h <= horizonHours; h += 0.5) {
    ssSamples.push(evalAt(h, null));
  }
  const cssMaxNm = round(Math.max(...ssSamples, 1), 1);
  const cssMinNm = round(Math.min(...ssSamples), 1);
  const cssAvgNm = round(ssSamples.reduce((a, b) => a + b, 0) / Math.max(1, ssSamples.length), 1);
  const peakTroughRatio = round(cssMaxNm / Math.max(0.5, cssMinNm), 2);
  const accumulationRatioR = round(1 / Math.max(0.05, 1 - Math.exp(-ke * intervalHours)), 2);
  const timeToSteadyStateDays = round((4.32 * halfLifeHours) / 24, 1);

  const ic50Nm = round(Math.max(0.5, dose.effectiveKiNm * 1.4), 1);
  const ic90Nm = round(Math.max(ic50Nm * 3.2, dose.ic90FreeNm), 1);
  const toxCeilingNm = round(cssMaxNm * clamp(dose.therapeuticIndexFold * 0.28, 1.4, 5.5), 1);

  const aboveIc90Count = ssSamples.filter((c) => c >= ic90Nm).length;
  const aboveIc50Count = ssSamples.filter((c) => c >= ic50Nm).length;
  const timeAboveIc90Pct = Math.round((aboveIc90Count / Math.max(1, ssSamples.length)) * 100);
  const timeAboveIc50Pct = Math.round((aboveIc50Count / Math.max(1, ssSamples.length)) * 100);

  let missedDoseDropPct = 0;
  if (missedDoseHour !== null) {
    const checkHour = Math.min(horizonHours, missedDoseHour + intervalHours);
    const baseAtCheck = Math.max(1, evalAt(checkHour, null));
    const missedAtCheck = evalAt(checkHour, missedDoseHour);
    missedDoseDropPct = Math.round(clamp(((baseAtCheck - missedAtCheck) / baseAtCheck) * 100, 0, 99));
  }

  const clinicalGuidance: string[] = [
    `${options.route} ${perDoseMg} mg ${options.regimen}${options.useLoadingDose ? ` with ${loadingDoseMg} mg Day-1 loading dose` : ''} reaches steady state in ~${timeToSteadyStateDays} days (accumulation R=${accumulationRatioR}×, peak/trough ${peakTroughRatio}×).`,
    timeAboveIc90Pct >= 75
      ? `Strong target coverage: Free plasma concentration stays above IC90 (${ic90Nm} nM) for ${timeAboveIc90Pct}% of the steady-state dosing interval.`
      : `Sub-optimal trough coverage (${timeAboveIc90Pct}% time > IC90 ${ic90Nm} nM); evaluate switching to BID dosing or extended-release / SC depot to dampen peak-to-trough swings.`,
    options.simulateMissedDose
      ? `Simulated missed dose at ${missedDoseHour}h lowers trough exposure by ${missedDoseDropPct}%—if missed by <${Math.round(intervalHours / 2)}h instruct patients to take immediately, otherwise resume next scheduled dose without doubling.`
      : `Toggle 'Simulate Missed Dose' to quantify trough forgiveness and patient adherence margin.`,
  ];

  return {
    moleculeName: evaluation.name,
    regimen: options.regimen,
    route: options.route,
    useLoadingDose: options.useLoadingDose,
    simulateMissedDose: options.simulateMissedDose,
    horizonDays,
    intervalHours,
    perDoseMg,
    loadingDoseMg,
    halfLifeHours,
    ic50Nm,
    ic90Nm,
    toxCeilingNm,
    cssMaxNm,
    cssMinNm,
    cssAvgNm,
    peakTroughRatio,
    accumulationRatioR,
    timeToSteadyStateDays,
    timeAboveIc90Pct,
    timeAboveIc50Pct,
    missedDoseHour,
    missedDoseDropPct,
    timePoints,
    clinicalGuidance,
  };
}

// ============================================================================
// 3. Global Competitive Landscape & FDA / NMPA / EMA Accelerated Pathways
// ============================================================================

export interface CompetitorBenchmark {
  drugName: string;
  sponsor: string;
  stage: 'Approved' | 'Phase III' | 'Phase II';
  patentCliffYear: number;
  referenceMpoScore: number;
  brainPenetrant: boolean;
  keyLimitation: string;
}

export interface RegulatoryPathwayMatch {
  id: 'fda_fast_track' | 'fda_btd' | 'fda_orphan' | 'nmpa_btd' | 'ema_prime';
  agency: 'FDA' | 'NMPA' | 'EMA';
  pathwayName: string;
  eligibility: 'HIGH' | 'MODERATE' | 'STANDARD';
  monthsSaved: number;
  rationale: string;
}

export interface GlobalRegulatoryAssessment {
  targetSymbol: string;
  moleculeName: string;
  positioning: 'FIRST_IN_CLASS_NOVEL' | 'BEST_IN_CLASS_DIFFERENTIATED' | 'FAST_FOLLOWER';
  earliestPatentCliffYear: number;
  estimatedMonthsSavedTotal: number;
  competitors: CompetitorBenchmark[];
  differentiationEdges: string[];
  pathways: RegulatoryPathwayMatch[];
}

const TARGET_COMPETITORS: Record<string, CompetitorBenchmark[]> = {
  EGFR: [
    {
      drugName: 'Osimertinib (Tagrisso)',
      sponsor: 'AstraZeneca',
      stage: 'Approved',
      patentCliffYear: 2032,
      referenceMpoScore: 76,
      brainPenetrant: true,
      keyLimitation: 'C797S acquired resistance & QTc prolongation monitoring',
    },
    {
      drugName: 'Lazertinib (Lazcluze)',
      sponsor: 'Yuhan / J&J',
      stage: 'Approved',
      patentCliffYear: 2035,
      referenceMpoScore: 72,
      brainPenetrant: true,
      keyLimitation: 'Requires amivantamab combo for 1L differentiation; paresthesia',
    },
    {
      drugName: 'BLU-945 (4th-Gen)',
      sponsor: 'Blueprint',
      stage: 'Phase II',
      patentCliffYear: 2039,
      referenceMpoScore: 64,
      brainPenetrant: false,
      keyLimitation: 'Limited CNS penetration & monotherapy durability',
    },
  ],
  BRAF: [
    {
      drugName: 'Encorafenib (Braftovi)',
      sponsor: 'Pfizer',
      stage: 'Approved',
      patentCliffYear: 2031,
      referenceMpoScore: 71,
      brainPenetrant: false,
      keyLimitation: 'Poor BBB penetration in melanoma brain metastases',
    },
    {
      drugName: 'Dabrafenib (Tafinlar)',
      sponsor: 'Novartis',
      stage: 'Approved',
      patentCliffYear: 2030,
      referenceMpoScore: 68,
      brainPenetrant: false,
      keyLimitation: 'Pyrexia toxicity & paradoxical MAPK activation',
    },
    {
      drugName: 'PF-07284890 (Brain-Penetrant)',
      sponsor: 'Pfizer',
      stage: 'Phase II',
      patentCliffYear: 2040,
      referenceMpoScore: 74,
      brainPenetrant: true,
      keyLimitation: 'Early clinical readout; class-related MEK combo requirement',
    },
  ],
  KRAS: [
    {
      drugName: 'Sotorasib (Lumakras)',
      sponsor: 'Amgen',
      stage: 'Approved',
      patentCliffYear: 2037,
      referenceMpoScore: 67,
      brainPenetrant: false,
      keyLimitation: 'High 960 mg QD pill burden, hepatotoxicity & modest PFS',
    },
    {
      drugName: 'Adagrasib (Krazati)',
      sponsor: 'BMS / Mirati',
      stage: 'Approved',
      patentCliffYear: 2038,
      referenceMpoScore: 70,
      brainPenetrant: true,
      keyLimitation: '600 mg BID GI intolerance & QTc/CYP3A4 DDI burden',
    },
    {
      drugName: 'Divarasib (GDC-6036)',
      sponsor: 'Roche',
      stage: 'Phase III',
      patentCliffYear: 2040,
      referenceMpoScore: 75,
      brainPenetrant: false,
      keyLimitation: 'Emerging resistance mutations & combination toxicity',
    },
  ],
  GCK: [
    {
      drugName: 'Dorzagliatin (华堂宁)',
      sponsor: 'Hua Medicine',
      stage: 'Approved',
      patentCliffYear: 2033,
      referenceMpoScore: 73,
      brainPenetrant: false,
      keyLimitation: '75 mg BID dosing; China-first approval, ex-China bridging needed',
    },
    {
      drugName: 'Cadisegliatin (TTP399)',
      sponsor: 'vTv Therapeutics',
      stage: 'Phase III',
      patentCliffYear: 2036,
      referenceMpoScore: 69,
      brainPenetrant: false,
      keyLimitation: 'Focused on T1DM adjunct; high daily dose (800 mg)',
    },
    {
      drugName: 'PB-201',
      sponsor: 'PegBio',
      stage: 'Phase III',
      patentCliffYear: 2037,
      referenceMpoScore: 66,
      brainPenetrant: false,
      keyLimitation: 'Transient hypertriglyceridemia & hypoglycemia monitoring',
    },
  ],
  MPRO: [
    {
      drugName: 'Nirmatrelvir / Ritonavir',
      sponsor: 'Pfizer',
      stage: 'Approved',
      patentCliffYear: 2036,
      referenceMpoScore: 70,
      brainPenetrant: false,
      keyLimitation: 'Severe CYP3A4 DDI due to ritonavir boosting; viral rebound',
    },
    {
      drugName: 'Ensitrelvir (Xocova)',
      sponsor: 'Shionogi',
      stage: 'Approved',
      patentCliffYear: 2039,
      referenceMpoScore: 75,
      brainPenetrant: false,
      keyLimitation: 'CYP3A4 inhibition & teratogenicity warning in WOCBP',
    },
  ],
};

export function evaluateGlobalRegulatoryAndLandscape(
  evaluation: CandidateEvaluation,
  target: ProteinTarget
): GlobalRegulatoryAssessment {
  const sym = target.symbol.toUpperCase();
  const key = sym.includes('EGFR')
    ? 'EGFR'
    : sym.includes('BRAF')
      ? 'BRAF'
      : sym.includes('KRAS')
        ? 'KRAS'
        : sym.includes('GCK')
          ? 'GCK'
          : sym.includes('MPRO') || sym.includes('SARS')
            ? 'MPRO'
            : 'GENERAL';

  const competitors: CompetitorBenchmark[] = TARGET_COMPETITORS[key] ?? [
    {
      drugName: `${target.symbol} Standard-of-Care Ref`,
      sponsor: 'Global Big Pharma',
      stage: 'Approved',
      patentCliffYear: 2032,
      referenceMpoScore: 68,
      brainPenetrant: false,
      keyLimitation: 'Sub-optimal selectivity, DDI burden, or BID dosing convenience',
    },
    {
      drugName: `Next-Gen ${target.symbol} Clinical Lead`,
      sponsor: 'Clinical Biotech',
      stage: 'Phase II',
      patentCliffYear: 2038,
      referenceMpoScore: 72,
      brainPenetrant: false,
      keyLimitation: 'Limited long-term safety follow-up',
    },
  ];

  const pbpk = evaluatePbpkTissueDistribution(evaluation, target);
  const dili = evaluateReactiveMetaboliteDili(evaluation, target);
  const dose = computeHumanDoseAndTi(evaluation, target);

  const avgBenchScore =
    competitors.reduce((s, c) => s + c.referenceMpoScore, 0) / Math.max(1, competitors.length);
  const earliestPatentCliffYear = Math.min(...competitors.map((c) => c.patentCliffYear));

  const differentiationEdges: string[] = [];
  if (pbpk.cnsMpoScore >= 4.0 && competitors.some((c) => !c.brainPenetrant)) {
    differentiationEdges.push(
      `CNS / Brain Metastasis Advantage: CNS-MPO ${pbpk.cnsMpoScore.toFixed(2)}/6.0 (Kp,uu ${pbpk.kpuuBrain.toFixed(2)}) outperforms non-brain-penetrant SoC.`
    );
  }
  if (dili.idiliVerdict === 'LOW_IDILI_RISK') {
    differentiationEdges.push(
      `Cleaner Liver Safety Margin: Low iDILI risk (${dili.idiliRiskScore}/100) mitigates hepatotoxicity warnings seen in class peers.`
    );
  }
  if (dose.predictedDailyDoseQdMg <= 150) {
    differentiationEdges.push(
      `Low Oral Pill Burden: Predicted ${Math.round(dose.predictedDailyDoseQdMg)} mg QD dosing improves adherence over high-dose / BID competitors.`
    );
  }
  if (evaluation.compositeScore >= avgBenchScore - 2) {
    differentiationEdges.push(
      `Competitive MPO Profile: Composite score ${evaluation.compositeScore.toFixed(1)} matches or exceeds target benchmark mean (${avgBenchScore.toFixed(1)}).`
    );
  }
  if (differentiationEdges.length === 0) {
    differentiationEdges.push(
      `Differentiation Opportunity: Focus lead optimization on lowering daily dose (<150 mg QD) and expanding therapeutic index (${dose.therapeuticIndexFold.toFixed(1)}×) ahead of ${earliestPatentCliffYear} patent cliff.`
    );
  }

  const positioning: GlobalRegulatoryAssessment['positioning'] =
    key === 'GENERAL' && evaluation.compositeScore >= 68
      ? 'FIRST_IN_CLASS_NOVEL'
      : differentiationEdges.length >= 2 && evaluation.compositeScore >= 58
        ? 'BEST_IN_CLASS_DIFFERENTIATED'
        : 'FAST_FOLLOWER';

  const txt = `${target.symbol} ${target.diseaseArea}`.toLowerCase();
  const isOncology = /cancer|nsclc|melanoma|tumor|egfr|braf|kras/.test(txt);
  const isOrphanSubset = /mody2|melanoma|kras|nsclc/.test(txt);
  const isChinaPriority = /gck|diabetes|t2dm|egfr|nsclc/.test(txt);
  const hasStrongDiff = positioning !== 'FAST_FOLLOWER';

  const pathways: RegulatoryPathwayMatch[] = [
    {
      id: 'fda_fast_track',
      agency: 'FDA',
      pathwayName: 'FDA Fast Track Designation',
      eligibility: isOncology || hasStrongDiff ? 'HIGH' : 'MODERATE',
      monthsSaved: isOncology || hasStrongDiff ? 6 : 3,
      rationale: isOncology
        ? 'Serious life-threatening oncology indication with unmet resistance/CNS need; eligible for rolling NDA submission.'
        : 'Addresses chronic disease unmet need with differentiated clinical profile; frequent FDA End-of-Phase meetings.',
    },
    {
      id: 'fda_btd',
      agency: 'FDA',
      pathwayName: 'FDA Breakthrough Therapy (BTD)',
      eligibility: hasStrongDiff && (isOncology || evaluation.compositeScore >= 64) ? 'HIGH' : 'MODERATE',
      monthsSaved: hasStrongDiff && isOncology ? 12 : 6,
      rationale: hasStrongDiff
        ? 'Clear Best-in-Class differentiation (CNS/safety/dose) supports substantial clinical improvement claim upon Phase Ib/II PoC.'
        : 'Requires stronger clinical efficacy delta over approved SoC to qualify for BTD.',
    },
    {
      id: 'fda_orphan',
      agency: 'FDA',
      pathwayName: 'FDA Orphan Drug Designation (ODD)',
      eligibility: isOrphanSubset ? 'HIGH' : 'STANDARD',
      monthsSaved: isOrphanSubset ? 4 : 0,
      rationale: isOrphanSubset
        ? 'Genetically defined sub-population (<200,000 US prevalence, e.g. MODY2 / mutation-specific tumor) qualifies for 7-yr US exclusivity & PDUFA fee waiver.'
        : 'Broad mass-market prevalence exceeds US orphan threshold unless restricted to rare genetic sub-cohort.',
    },
    {
      id: 'nmpa_btd',
      agency: 'NMPA',
      pathwayName: 'NMPA 突破性治疗品种 / 优先审评',
      eligibility: isChinaPriority || hasStrongDiff ? 'HIGH' : 'MODERATE',
      monthsSaved: isChinaPriority || hasStrongDiff ? 9 : 4,
      rationale: isChinaPriority
        ? 'High China epidemiological prevalence (EGFR+ NSCLC / T2DM-MODY2) aligns with CDE Priority Review (130-day statutory review clock).'
        : 'Eligible for NMPA Priority Review if Phase II data demonstrates clear clinical superiority over domestic SoC.',
    },
    {
      id: 'ema_prime',
      agency: 'EMA',
      pathwayName: 'EMA PRIME (Priority Medicines)',
      eligibility: isOncology && hasStrongDiff ? 'HIGH' : 'MODERATE',
      monthsSaved: isOncology && hasStrongDiff ? 6 : 2,
      rationale:
        isOncology && hasStrongDiff
          ? 'Early CHMP rapporteur appointment and Accelerated Assessment (150-day EU review) for differentiated oncology lead.'
          : 'Standard centralized EMA MAA pathway unless compelling head-to-head advantage is demonstrated.',
    },
  ];

  // Realistic non-additive accelerated schedule compression (take top regional savings capped at 18 mo)
  const fdaMax = Math.max(pathways[0].monthsSaved, pathways[1].monthsSaved);
  const nmpaBonus = Math.round(pathways[3].monthsSaved * 0.4);
  const estimatedMonthsSavedTotal = Math.min(18, fdaMax + nmpaBonus);

  return {
    targetSymbol: target.symbol,
    moleculeName: evaluation.name,
    positioning,
    earliestPatentCliffYear,
    estimatedMonthsSavedTotal,
    competitors,
    differentiationEdges,
    pathways,
  };
}

// ============================================================================
// 4. Batch SAR Activity Cliff (SALI) Analyzer & Session JSON Snapshot Archive
// ============================================================================

export type SaliMetricKey = 'composite' | 'logs' | 'tox';

export interface SarCliffPair {
  id: string;
  molAId: string;
  molAName: string;
  molBId: string;
  molBName: string;
  tanimoto: number; // 0..1
  valA: number;
  valB: number;
  deltaProp: number;
  saliScore: number; // |ΔP| / (1 - Tanimoto + 0.05)
  cliffClass: 'SHARP_CLIFF' | 'MODERATE_SENSITIVITY' | 'SMOOTH_SAR';
  deltaMw: number;
  deltaLogP: number;
  deltaTpsa: number;
  structuralDriverHint: string;
}

export interface SarActivityCliffSummary {
  metric: SaliMetricKey;
  metricLabel: string;
  moleculeCount: number;
  pairCount: number;
  sharpCliffCount: number;
  meanTanimoto: number;
  topCliff: SarCliffPair | null;
  pairs: SarCliffPair[];
}

export function analyzeSarActivityCliffs(
  evaluations: CandidateEvaluation[],
  metric: SaliMetricKey = 'composite'
): SarActivityCliffSummary {
  const metricLabel =
    metric === 'composite'
      ? 'Composite MPO Score (0–100)'
      : metric === 'logs'
        ? 'ESOL Water Solubility (LogS)'
        : 'Tox21 Overall Risk (%)';

  const getVal = (ev: CandidateEvaluation): number => {
    if (metric === 'composite') return round(ev.compositeScore, 1);
    if (metric === 'logs') return round(ev.esol.logS, 2);
    return round(ev.tox21.overallRiskScore * 100, 1);
  };

  // Normalization multiplier so SALI thresholds behave consistently across metrics
  const scaleTo100 = metric === 'logs' ? 18 : 1;

  const pairs: SarCliffPair[] = [];
  for (let i = 0; i < evaluations.length; i += 1) {
    for (let j = i + 1; j < evaluations.length; j += 1) {
      const a = evaluations[i];
      const b = evaluations[j];
      const sim = tanimotoSimilarity(a.descriptors.morganOnBits, b.descriptors.morganOnBits);
      const valA = getVal(a);
      const valB = getVal(b);
      const deltaProp = round(Math.abs(valA - valB), 2);
      const saliScore = round((deltaProp * scaleTo100) / (1 - sim + 0.08), 1);

      const deltaMw = round(b.descriptors.molecularWeight - a.descriptors.molecularWeight, 1);
      const deltaLogP = round(b.descriptors.logP - a.descriptors.logP, 2);
      const deltaTpsa = round(b.descriptors.tpsa - a.descriptors.tpsa, 1);

      const cliffClass: SarCliffPair['cliffClass'] =
        saliScore >= 32 || (sim >= 0.35 && deltaProp * scaleTo100 >= 15)
          ? 'SHARP_CLIFF'
          : saliScore >= 16
            ? 'MODERATE_SENSITIVITY'
            : 'SMOOTH_SAR';

      const driverParts: string[] = [];
      if (Math.abs(deltaLogP) >= 0.6) {
        driverParts.push(`ΔcLogP ${deltaLogP > 0 ? '+' : ''}${deltaLogP}`);
      }
      if (Math.abs(deltaTpsa) >= 15) {
        driverParts.push(`ΔTPSA ${deltaTpsa > 0 ? '+' : ''}${deltaTpsa} Å²`);
      }
      if (Math.abs(deltaMw) >= 25) {
        driverParts.push(`ΔMW ${deltaMw > 0 ? '+' : ''}${deltaMw} Da`);
      }
      const structuralDriverHint =
        driverParts.length > 0
          ? driverParts.join(' · ')
          : `Subtle scaffold/substituent switch (Tanimoto ${(sim * 100).toFixed(0)}%)`;

      pairs.push({
        id: `${a.moleculeId}__${b.moleculeId}`,
        molAId: a.moleculeId,
        molAName: a.name,
        molBId: b.moleculeId,
        molBName: b.name,
        tanimoto: round(sim, 3),
        valA,
        valB,
        deltaProp,
        saliScore,
        cliffClass,
        deltaMw,
        deltaLogP,
        deltaTpsa,
        structuralDriverHint,
      });
    }
  }

  pairs.sort((x, y) => y.saliScore - x.saliScore);

  const meanTanimoto =
    pairs.length > 0
      ? round(pairs.reduce((acc, p) => acc + p.tanimoto, 0) / pairs.length, 3)
      : 0;
  const sharpCliffCount = pairs.filter((p) => p.cliffClass === 'SHARP_CLIFF').length;

  return {
    metric,
    metricLabel,
    moleculeCount: evaluations.length,
    pairCount: pairs.length,
    sharpCliffCount,
    meanTanimoto,
    topCliff: pairs[0] ?? null,
    pairs,
  };
}

export interface ResearchSessionSnapshot {
  schema: 'WANGCAI_DRUGDISCOVERY_SESSION_V1';
  platformVersion: string;
  exportedAtIso: string;
  target: ProteinTarget;
  researchGoal: string;
  candidates: CandidateInputItem[];
  tasks: ResearchTaskFlags;
}

export function buildSessionSnapshotJson(input: {
  target: ProteinTarget;
  researchGoal: string;
  candidates: CandidateInputItem[];
  tasks: ResearchTaskFlags;
}): string {
  const payload: ResearchSessionSnapshot = {
    schema: 'WANGCAI_DRUGDISCOVERY_SESSION_V1',
    platformVersion: 'v1.31.0',
    exportedAtIso: new Date().toISOString(),
    target: input.target,
    researchGoal: input.researchGoal,
    candidates: input.candidates.slice(0, 500),
    tasks: input.tasks,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseAndValidateSessionSnapshot(
  rawJson: string
): { ok: true; snapshot: ResearchSessionSnapshot } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(rawJson) as Partial<ResearchSessionSnapshot>;
    if (!parsed || parsed.schema !== 'WANGCAI_DRUGDISCOVERY_SESSION_V1') {
      return {
        ok: false,
        error: 'Invalid snapshot schema: expected WANGCAI_DRUGDISCOVERY_SESSION_V1.',
      };
    }
    if (!parsed.target || !parsed.target.targetId || !parsed.target.symbol) {
      return { ok: false, error: 'Snapshot is missing a valid protein target definition.' };
    }
    if (!Array.isArray(parsed.candidates) || parsed.candidates.length === 0) {
      return { ok: false, error: 'Snapshot must contain at least 1 candidate molecule.' };
    }

    const validCandidates: CandidateInputItem[] = [];
    for (const item of parsed.candidates.slice(0, 500)) {
      if (!item || typeof item.smiles !== 'string' || !item.smiles.trim()) continue;
      const check = analyzeMolecule(item.smiles.trim());
      if (check.success) {
        validCandidates.push({
          id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `IMP-${validCandidates.length + 1}`,
          name: typeof item.name === 'string' && item.name.trim() ? item.name.trim() : `Imported #${validCandidates.length + 1}`,
          smiles: item.smiles.trim(),
        });
      }
    }

    if (validCandidates.length === 0) {
      return { ok: false, error: 'No valid SMILES structures found in imported snapshot.' };
    }

    const defaultTasks: ResearchTaskFlags = {
      molecularProperties: true,
      esolSolubility: true,
      tox21Screening: true,
      admetPrediction: true,
      literatureReview: true,
      candidatePrioritization: true,
    };

    return {
      ok: true,
      snapshot: {
        schema: 'WANGCAI_DRUGDISCOVERY_SESSION_V1',
        platformVersion: typeof parsed.platformVersion === 'string' ? parsed.platformVersion : 'v1.31.0',
        exportedAtIso: typeof parsed.exportedAtIso === 'string' ? parsed.exportedAtIso : new Date().toISOString(),
        target: parsed.target,
        researchGoal: typeof parsed.researchGoal === 'string' ? parsed.researchGoal : '',
        candidates: validCandidates,
        tasks: { ...defaultTasks, ...(parsed.tasks ?? {}) },
      },
    };
  } catch {
    return { ok: false, error: 'Malformed JSON file: unable to parse research session snapshot.' };
  }
}
