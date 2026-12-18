import { computeHumanDoseAndTi } from './clinicalDoseAndSketcher';
import { runMolecularDocking } from './docking';
import type { SavedResearchRun } from './historyService';
import type { CandidateEvaluation, ProteinTarget, ResearchProjectRun } from './types';
import { evaluateBcsAndFormulation, type ProgramPipelineCandidate } from './v115Engine';
import { evaluateClinicalDdiProfile, evaluatePhase2AndEnpv } from './v119Engine';
import {
  evaluateIchM7Nitrosamine,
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
// 1. Clinical Pharmacology: Food Effect & Special Populations (Renal / Hepatic)
// ============================================================================

export type FoodLabelDirective =
  | 'TAKE_WITHOUT_REGARD_TO_FOOD'
  | 'TAKE_WITH_FOOD'
  | 'TAKE_FASTED';

export type DosingAction =
  | 'NO_CHANGE'
  | 'REDUCE_25_PCT'
  | 'REDUCE_50_PCT'
  | 'REDUCE_75_PCT'
  | 'AVOID_CONTRAINDICATED';

export interface SpecialPopCohort {
  id:
    | 'normal'
    | 'hepatic_mild'
    | 'hepatic_moderate'
    | 'hepatic_severe'
    | 'renal_moderate'
    | 'renal_severe';
  label: string;
  organSystem: 'REF' | 'HEPATIC' | 'RENAL';
  criteria: string;
  aucRatio: number; // Relative to Normal (1.00 = reference)
  cmaxRatio: number;
  recommendedDoseMg: number;
  dosingAction: DosingAction;
  labelNote: string;
}

export interface FoodPkPoint {
  hour: number;
  fastedNm: number;
  fedNm: number;
}

export interface FoodEffectSpecialPopAssessment {
  moleculeName: string;
  targetSymbol: string;
  bcsClass: string;
  referenceDailyDoseMg: number;
  halfLifeHours: number;
  feRenalFraction: number; // 0 - 1
  fmHepaticFraction: number; // 0 - 1
  fedAucRatio: number;
  fedCmaxRatio: number;
  tmaxShiftHours: number;
  foodDirective: FoodLabelDirective;
  cohorts: SpecialPopCohort[];
  timeCourse: FoodPkPoint[];
  draftFdaLabel: string;
}

function snapClinicalDoseMg(rawMg: number): number {
  if (rawMg <= 5) return Math.max(1, Math.round(rawMg));
  if (rawMg <= 25) return Math.round(rawMg / 2.5) * 2.5;
  if (rawMg <= 100) return Math.round(rawMg / 5) * 5;
  return Math.round(rawMg / 10) * 10;
}

export function evaluateFoodEffectAndSpecialPop(
  evaluation: CandidateEvaluation,
  target: ProteinTarget
): FoodEffectSpecialPopAssessment {
  const d = evaluation.descriptors;
  const bcs = evaluateBcsAndFormulation(evaluation, target);
  const dose = computeHumanDoseAndTi(evaluation, target);

  const referenceDailyDoseMg = Math.max(5, snapClinicalDoseMg(dose.predictedDailyDoseQdMg));
  const halfLifeHours = round(clamp(dose.predictedHalfLifeH, 2.5, 48), 1);

  // Estimate renal unchanged excretion fraction (fe) vs hepatic metabolic/biliary clearance (fm)
  // Smaller, polar, lower LogD molecules clear more via renal filtration/secretion
  let fe = 0.22;
  if (d.molecularWeight < 350) fe += 0.18;
  else if (d.molecularWeight > 500) fe -= 0.11;
  if (bcs.logD74 < 1.2) fe += 0.24;
  else if (bcs.logD74 > 3.2) fe -= 0.14;
  if (d.tpsa > 105) fe += 0.1;
  fe = round(clamp(fe, 0.05, 0.78), 2);
  const fm = round(1 - fe, 2);

  // Food effect driven by BCS class, LogD7.4, and FeSSIF/FaSSIF solubility fold
  const rawFoodFold = bcs.foodEffectFold;
  let fedAucRatio = 1.05;
  if (bcs.bcsClass === 'BCS I') {
    fedAucRatio = round(clamp(0.96 + (rawFoodFold - 1) * 0.15, 0.92, 1.16), 2);
  } else if (bcs.bcsClass === 'BCS III') {
    // High-solubility, low-permeability drugs often show a mild negative food effect
    fedAucRatio = round(clamp(0.82 - Math.max(0, (d.tpsa - 110) * 0.002), 0.62, 0.92), 2);
  } else if (bcs.bcsClass === 'BCS IIa' || bcs.bcsClass === 'BCS IIb') {
    fedAucRatio = round(clamp(1.15 + (rawFoodFold - 1) * 0.52, 1.18, 2.65), 2);
  } else {
    // BCS IV
    fedAucRatio = round(clamp(1.25 + (rawFoodFold - 1) * 0.58, 1.25, 2.85), 2);
  }

  const fedCmaxRatio = round(
    fedAucRatio >= 1
      ? clamp(fedAucRatio * 0.88, 0.85, 2.4)
      : clamp(fedAucRatio * 0.84, 0.52, 0.95),
    2
  );
  const tmaxShiftHours = round(
    bcs.bcsClass === 'BCS IIa' || bcs.bcsClass === 'BCS IIb' || bcs.bcsClass === 'BCS IV'
      ? 1.5
      : 0.8,
    1
  );

  let foodDirective: FoodLabelDirective = 'TAKE_WITHOUT_REGARD_TO_FOOD';
  if (fedAucRatio >= 1.45) {
    foodDirective = 'TAKE_WITH_FOOD';
  } else if (fedAucRatio <= 0.75) {
    foodDirective = 'TAKE_FASTED';
  }

  // Mechanistic AUC fold-change in hepatic & renal impairment:
  // AUC_impaired / AUC_normal ≈ 1 / (fm * hepaticFracRemaining + fe * renalFracRemaining)
  const calcExposureRatio = (hepRemain: number, renRemain: number) => {
    const clFrac = Math.max(0.18, fm * hepRemain + fe * renRemain);
    return round(1 / clFrac, 2);
  };

  const makeAction = (
    aucRatio: number,
    isSevereOrgan: boolean
  ): { action: DosingAction; doseMg: number; note: string } => {
    if (aucRatio >= 3.2 || (isSevereOrgan && aucRatio >= 2.6)) {
      return {
        action: 'AVOID_CONTRAINDICATED',
        doseMg: 0,
        note: `Avoid use (${aucRatio.toFixed(2)}× exposure increase exceeds safety margin).`,
      };
    }
    if (aucRatio >= 2.2) {
      const reduced = snapClinicalDoseMg(referenceDailyDoseMg * 0.35);
      return {
        action: 'REDUCE_75_PCT',
        doseMg: reduced,
        note: `Reduce daily dose to ${reduced} mg QD and monitor clinical AEs.`,
      };
    }
    if (aucRatio >= 1.55) {
      const reduced = snapClinicalDoseMg(referenceDailyDoseMg * 0.5);
      return {
        action: 'REDUCE_50_PCT',
        doseMg: reduced,
        note: `Reduce starting dose by 50% (${reduced} mg QD).`,
      };
    }
    if (aucRatio >= 1.3) {
      const reduced = snapClinicalDoseMg(referenceDailyDoseMg * 0.75);
      return {
        action: 'REDUCE_25_PCT',
        doseMg: reduced,
        note: `Consider 25% dose reduction (${reduced} mg QD) if poorly tolerated.`,
      };
    }
    return {
      action: 'NO_CHANGE',
      doseMg: referenceDailyDoseMg,
      note: 'No starting dose adjustment required.',
    };
  };

  const hepMildAuc = calcExposureRatio(0.78, 1.0);
  const hepModAuc = calcExposureRatio(0.48, 1.0);
  const hepSevAuc = calcExposureRatio(0.28, 0.95);
  const renModAuc = calcExposureRatio(1.0, 0.45);
  const renSevAuc = calcExposureRatio(0.95, 0.2);

  const mHepMild = makeAction(hepMildAuc, false);
  const mHepMod = makeAction(hepModAuc, false);
  const mHepSev = makeAction(hepSevAuc, true);
  const mRenMod = makeAction(renModAuc, false);
  const mRenSev = makeAction(renSevAuc, true);

  const cohorts: SpecialPopCohort[] = [
    {
      id: 'normal',
      label: 'Normal Organ Function (Ref)',
      organSystem: 'REF',
      criteria: 'Normal hepatic & eGFR ≥ 90 mL/min',
      aucRatio: 1.0,
      cmaxRatio: 1.0,
      recommendedDoseMg: referenceDailyDoseMg,
      dosingAction: 'NO_CHANGE',
      labelNote: 'Standard recommended clinical QD regimen.',
    },
    {
      id: 'hepatic_mild',
      label: 'Mild Hepatic (Child-Pugh A)',
      organSystem: 'HEPATIC',
      criteria: 'Child-Pugh Score 5–6',
      aucRatio: hepMildAuc,
      cmaxRatio: round(1 + (hepMildAuc - 1) * 0.65, 2),
      recommendedDoseMg: mHepMild.doseMg,
      dosingAction: mHepMild.action,
      labelNote: mHepMild.note,
    },
    {
      id: 'hepatic_moderate',
      label: 'Moderate Hepatic (Child-Pugh B)',
      organSystem: 'HEPATIC',
      criteria: 'Child-Pugh Score 7–9',
      aucRatio: hepModAuc,
      cmaxRatio: round(1 + (hepModAuc - 1) * 0.68, 2),
      recommendedDoseMg: mHepMod.doseMg,
      dosingAction: mHepMod.action,
      labelNote: mHepMod.note,
    },
    {
      id: 'hepatic_severe',
      label: 'Severe Hepatic (Child-Pugh C)',
      organSystem: 'HEPATIC',
      criteria: 'Child-Pugh Score 10–15',
      aucRatio: hepSevAuc,
      cmaxRatio: round(1 + (hepSevAuc - 1) * 0.7, 2),
      recommendedDoseMg: mHepSev.doseMg,
      dosingAction: mHepSev.action,
      labelNote: mHepSev.note,
    },
    {
      id: 'renal_moderate',
      label: 'Moderate Renal (CKD Stage 3)',
      organSystem: 'RENAL',
      criteria: 'eGFR 30–59 mL/min/1.73m²',
      aucRatio: renModAuc,
      cmaxRatio: round(1 + (renModAuc - 1) * 0.55, 2),
      recommendedDoseMg: mRenMod.doseMg,
      dosingAction: mRenMod.action,
      labelNote: mRenMod.note,
    },
    {
      id: 'renal_severe',
      label: 'Severe Renal (CKD Stage 4–5)',
      organSystem: 'RENAL',
      criteria: 'eGFR < 30 mL/min (non-dialysis)',
      aucRatio: renSevAuc,
      cmaxRatio: round(1 + (renSevAuc - 1) * 0.6, 2),
      recommendedDoseMg: mRenSev.doseMg,
      dosingAction: mRenSev.action,
      labelNote: mRenSev.note,
    },
  ];

  // Generate 24h Fasted vs High-Fat Fed plasma concentration curve (nM)
  const ke = Math.LN2 / halfLifeHours;
  const kaFasted = 1.25;
  const kaFed = 0.62;
  const peakFastedRef = Math.max(40, round(dose.predictedCmaxFreeNm / Math.max(0.02, dose.fuPlasma), 0));

  const timeCourse: FoodPkPoint[] = [];
  const evalCurve = (t: number, ka: number, scale: number) => {
    if (t === 0) return 0;
    const raw = (ka / Math.max(0.05, ka - ke)) * (Math.exp(-ke * t) - Math.exp(-ka * t));
    return Math.max(0, raw * scale);
  };

  // Normalize fasted peak to peakFastedRef
  let maxRawFasted = 0.001;
  let maxRawFed = 0.001;
  for (let h = 0.5; h <= 24; h += 0.5) {
    maxRawFasted = Math.max(maxRawFasted, evalCurve(h, kaFasted, 1));
    maxRawFed = Math.max(maxRawFed, evalCurve(h, kaFed, 1));
  }
  const fastedScale = peakFastedRef / maxRawFasted;
  const fedScale = (peakFastedRef * fedCmaxRatio) / maxRawFed;

  for (let h = 0; h <= 24; h += 1) {
    timeCourse.push({
      hour: h,
      fastedNm: round(evalCurve(h, kaFasted, fastedScale), 1),
      fedNm: round(evalCurve(h, kaFed, fedScale), 1),
    });
  }

  const foodSentence =
    foodDirective === 'TAKE_WITH_FOOD'
      ? `Administer ${referenceDailyDoseMg} mg orally once daily WITH FOOD (high-fat meal increases AUC ${fedAucRatio.toFixed(2)}× and improves ${bcs.bcsClass} dissolution).`
      : foodDirective === 'TAKE_FASTED'
        ? `Administer ${referenceDailyDoseMg} mg orally once daily on an EMPTY STOMACH (≥1h before or ≥2h after meals; food reduces AUC to ${fedAucRatio.toFixed(2)}×).`
        : `Administer ${referenceDailyDoseMg} mg orally once daily WITH OR WITHOUT FOOD (fed/fasted AUC ratio ${fedAucRatio.toFixed(2)}× within 0.80–1.25 bioequivalence corridor).`;

  const draftFdaLabel = `${foodSentence} Hepatic Impairment (fm ${(fm * 100).toFixed(0)}%): Child-Pugh A (${mHepMild.note}) Child-Pugh B (${mHepMod.note}) Child-Pugh C (${mHepSev.note}) Renal Impairment (fe ${(fe * 100).toFixed(0)}%): eGFR 30–59 (${mRenMod.note}) eGFR <30 (${mRenSev.note})`;

  return {
    moleculeName: evaluation.name,
    targetSymbol: target.symbol,
    bcsClass: bcs.bcsClass,
    referenceDailyDoseMg,
    halfLifeHours,
    feRenalFraction: fe,
    fmHepaticFraction: fm,
    fedAucRatio,
    fedCmaxRatio,
    tmaxShiftHours,
    foodDirective,
    cohorts,
    timeCourse,
    draftFdaLabel,
  };
}

// ============================================================================
// 2. ICH S10 Phototoxicity & ICH S5 Reproductive / EFD Toxicology Lab
// ============================================================================

export interface UvSpectrumPoint {
  wavelengthNm: number;
  mecLmolCm: number;
}

export interface IchS5Alert {
  id: string;
  category: 'PHOTOTOX' | 'REPRO_EFD';
  motif: string;
  severity: 'LOW' | 'MODERATE' | 'HIGH';
  regulatoryImpact: string;
}

export interface IchS10S5Assessment {
  moleculeName: string;
  targetSymbol: string;
  // ICH S10 Phototoxicity
  peakUvNm: number;
  mecAt290To700LmolCm: number; // Statutory ICH S10 threshold = 1000 L·mol⁻¹·cm⁻¹
  phototoxVerdict: 'WAIVED_MEC_LT_1000' | '3T3_NRU_REQUIRED' | 'HIGH_PHOTOTOX_RISK';
  ocularMelaninRisk: 'LOW' | 'MODERATE' | 'HIGH';
  uvSpectrum: UvSpectrumPoint[];
  // ICH S5 Embryo-Fetal Development (EFD) & Repro
  placentalTransferRatio: number; // Fetal/Maternal unbound ratio (0.10 - 0.95)
  efdRiskBand: 'LOW' | 'MODERATE' | 'HIGH';
  wocbpContraceptionDays: number; // 5 × t1/2 + safety buffer per FDA guidance
  malePartnerContraceptionDays: number;
  efdStudyTiming: string;
  alerts: IchS5Alert[];
  indActionPlan: string[];
}

export function evaluateIchS10S5Safety(
  evaluation: CandidateEvaluation,
  target: ProteinTarget
): IchS10S5Assessment {
  const smi = evaluation.smiles;
  const d = evaluation.descriptors;
  const dose = computeHumanDoseAndTi(evaluation, target);
  const alerts: IchS5Alert[] = [];

  // Chromophore detection for UV 290-700 nm absorption (ICH S10)
  const hasBicyclicHetero = /c\dccc\d[cnos]|n\dccc\dcc\d|c\dncnc\d/i.test(smi);
  const hasExtendedPolyaryl = d.aromaticRingCount >= 3;
  const hasNitroOrAzo = /\[N\+\]\(=O\)\[O-\]|N=N/i.test(smi);
  const hasConjugatedEnone = /C=CC\(=O\)|c\dccc\(C\(=O\)/i.test(smi);
  const hasFluoroQuinoloneLike = /F.*C\(=O\)O|O=c\d.*n.*F/i.test(smi);

  let peakUvNm = 258 + d.aromaticRingCount * 16;
  let mec290 = 320 + d.aromaticRingCount * 220;

  if (hasBicyclicHetero) {
    peakUvNm += 24;
    mec290 += 950;
    alerts.push({
      id: 'bicyclic_chromophore',
      category: 'PHOTOTOX',
      motif: 'Bicyclic / Quinazoline / Heteroaryl UV Chromophore',
      severity: 'MODERATE',
      regulatoryImpact: 'Absorbs near UVA/UVB boundary (290–350 nm); verify MEC in neutral/acidic methanol.',
    });
  }
  if (hasExtendedPolyaryl) {
    peakUvNm += 18;
    mec290 += 1250;
    alerts.push({
      id: 'polyaryl_conjugation',
      category: 'PHOTOTOX',
      motif: `Extended Poly-Aromatic System (${d.aromaticRingCount} Aromatic Rings)`,
      severity: d.aromaticRingCount >= 4 ? 'HIGH' : 'MODERATE',
      regulatoryImpact: 'MEC > 1000 L·mol⁻¹·cm⁻¹ at ≥290 nm triggers ICH S10 in vitro 3T3 NRU phototoxicity assay.',
    });
  }
  if (hasNitroOrAzo || hasFluoroQuinoloneLike) {
    peakUvNm += 38;
    mec290 += 2600;
    alerts.push({
      id: 'high_photoreactive_motif',
      category: 'PHOTOTOX',
      motif: 'High-MEC Photoreactive Nitro / Fluoroquinolone-like Core',
      severity: 'HIGH',
      regulatoryImpact: 'High ROS / singlet-oxygen phototoxicity hazard; mandatory 3T3 NRU + clinical sunscreen restriction.',
    });
  } else if (hasConjugatedEnone) {
    peakUvNm += 14;
    mec290 += 680;
  }

  peakUvNm = Math.round(clamp(peakUvNm, 250, 425));
  const mecAt290To700LmolCm = Math.round(clamp(mec290, 220, 14500));

  const phototoxVerdict: IchS10S5Assessment['phototoxVerdict'] =
    mecAt290To700LmolCm < 1000
      ? 'WAIVED_MEC_LT_1000'
      : mecAt290To700LmolCm >= 3500 || alerts.some((a) => a.category === 'PHOTOTOX' && a.severity === 'HIGH')
        ? 'HIGH_PHOTOTOX_RISK'
        : '3T3_NRU_REQUIRED';

  // Melanin binding in retina/skin correlates with basic amines + lipophilicity
  const hasBasicAmine = /N\dCCN|CN\(C\)|N\dCCCC\d|N\dCCCCC\d/i.test(smi);
  const ocularMelaninRisk: IchS10S5Assessment['ocularMelaninRisk'] =
    hasBasicAmine && d.logP >= 3.2
      ? 'HIGH'
      : hasBasicAmine || d.logP >= 3.8
        ? 'MODERATE'
        : 'LOW';

  // Generate 25-point UV-Vis absorption curve (260 - 500 nm, step 10 nm)
  // Calibrated so max(MEC for λ >= 290 nm) matches mecAt290To700LmolCm exactly
  const solarCenter = Math.max(290, peakUvNm);
  const solarSigma = 22 + (hasExtendedPolyaryl ? 12 : 0);
  const uvcCenter = Math.min(272, peakUvNm);
  const rawPoints: Array<{ wl: number; solar: number; uvc: number }> = [];
  let maxSolarRaw = 0.001;
  for (let wl = 260; wl <= 500; wl += 10) {
    const solar =
      Math.exp(-Math.pow(wl - solarCenter, 2) / (2 * solarSigma * solarSigma)) +
      0.28 * Math.exp(-Math.pow(wl - (solarCenter + 28), 2) / (2 * 20 * 20));
    // Deep-UV aromatic π→π* band (<290 nm) decays rapidly before 290 nm
    const uvc = wl < 290 ? Math.exp(-Math.pow(wl - uvcCenter, 2) / (2 * 13 * 13)) : 0;
    if (wl >= 290 && solar > maxSolarRaw) maxSolarRaw = solar;
    rawPoints.push({ wl, solar, uvc });
  }
  const uvcAmp = Math.max(mecAt290To700LmolCm * 1.15, 1150);
  const uvSpectrum: UvSpectrumPoint[] = rawPoints.map(({ wl, solar, uvc }) => {
    const solarScaled = (solar / maxSolarRaw) * mecAt290To700LmolCm;
    const total = wl < 290 ? Math.max(solarScaled, uvc * uvcAmp) : solarScaled;
    return { wavelengthNm: wl, mecLmolCm: Math.round(Math.max(25, total)) };
  });

  // ICH S5 Embryo-Fetal Development (EFD) & Placental Transfer
  const txt = `${target.symbol} ${target.diseaseArea}`.toLowerCase();
  const isMetabolicOrViral = /glucokinase|gck|diabetes|t2dm|mody|pparg|glp1r|sars|covid|mpro/.test(txt);
  const isOncology =
    !isMetabolicOrViral &&
    /cancer|nsclc|melanoma|tumor|oncology|leukemia|egfr|braf|kras|wee1|alk|her2|btk|cdk/.test(txt);
  const hasCovalentOrAlkylator =
    /C=CC\(=O\)N|NC\(=O\)C=C|C#CC\(=O\)N|NC\(=O\)C#C|CCl|CBr|OS\(=O\)\(=O\)/i.test(smi);
  const hasGlutarimideOrRetinoid = /O=C\dCCC\(=O\)N\d|C=CC=CC=CC\(=O\)O/i.test(smi);
  const hasSulfonamideCa = /S\(=O\)\(=O\)N(?![A-Za-z])|NS\(=O\)\(=O\)/i.test(smi);

  // Passive placental transfer is high for MW < 500, moderate LogP, low TPSA
  let placental = 0.72 - Math.max(0, (d.molecularWeight - 350) / 700) - Math.max(0, (d.tpsa - 80) / 260);
  if (d.logP < 0.5) placental -= 0.12;
  const placentalTransferRatio = round(clamp(placental, 0.14, 0.94), 2);

  if (isOncology) {
    alerts.push({
      id: 'oncology_antiproliferative',
      category: 'REPRO_EFD',
      motif: `Anti-Proliferative Oncology Target (${target.symbol})`,
      severity: 'HIGH',
      regulatoryImpact: 'Mechanism-based embryo-fetal lethality/teratogenicity risk under ICH S9 / S5.',
    });
  }
  if (hasCovalentOrAlkylator) {
    alerts.push({
      id: 'covalent_efd_risk',
      category: 'REPRO_EFD',
      motif: 'Covalent Electrophile / DNA-Reactive Motif',
      severity: 'HIGH',
      regulatoryImpact: 'Requires genotoxicity + male & female contraception (ICH S5 / FDA Oncology Contraception Guidance).',
    });
  }
  if (hasGlutarimideOrRetinoid) {
    alerts.push({
      id: 'classic_teratogen',
      category: 'REPRO_EFD',
      motif: 'Known Teratogenic Structural Class (Glutarimide / Retinoid)',
      severity: 'HIGH',
      regulatoryImpact: 'High skeletal/visceral malformation hazard; REMS pregnancy prevention program likely required.',
    });
  }
  if (hasSulfonamideCa) {
    alerts.push({
      id: 'sulfonamide_efd',
      category: 'REPRO_EFD',
      motif: 'Sulfonamide / Carbonic Anhydrase Teratogenicity Alert',
      severity: 'MODERATE',
      regulatoryImpact: 'Monitor post-axial forelimb ectrodactyly in preliminary rat/rabbit dose-range EFD.',
    });
  }

  const highReproAlerts = alerts.filter((a) => a.category === 'REPRO_EFD' && a.severity === 'HIGH').length;
  const modReproAlerts = alerts.filter((a) => a.category === 'REPRO_EFD' && a.severity === 'MODERATE').length;
  const efdRiskBand: IchS10S5Assessment['efdRiskBand'] =
    highReproAlerts >= 1 ? 'HIGH' : modReproAlerts >= 1 || placentalTransferRatio >= 0.65 ? 'MODERATE' : 'LOW';

  // FDA Contraception Duration Guidance: 5 × t1/2 washout (+30 days for WOCBP if teratogenic/genotoxic; +90 days for males if genotoxic)
  const fiveHalfLivesDays = Math.max(1, Math.ceil((5 * dose.predictedHalfLifeH) / 24));
  const wocbpContraceptionDays =
    efdRiskBand === 'HIGH' ? fiveHalfLivesDays + 30 : efdRiskBand === 'MODERATE' ? fiveHalfLivesDays + 14 : fiveHalfLivesDays + 7;
  const malePartnerContraceptionDays =
    hasCovalentOrAlkylator ? fiveHalfLivesDays + 90 : efdRiskBand === 'HIGH' ? fiveHalfLivesDays + 30 : fiveHalfLivesDays;

  const efdStudyTiming = isOncology
    ? 'ICH S9 pathway: Rat + Rabbit EFD studies may be deferred until NDA/BLA submission (mandatory WOCBP contraception in Phase I–III).'
    : 'ICH M3(R2) / S5 pathway: Preliminary EFD (pEFD) in 2 species required prior to Phase II (>150 WOCBP) or definitive GLP EFD before Phase III.';

  const indActionPlan: string[] = [
    phototoxVerdict === 'WAIVED_MEC_LT_1000'
      ? `ICH S10 Phototoxicity Waiver supported: peak UV ${peakUvNm} nm and MEC ${mecAt290To700LmolCm} L·mol⁻¹·cm⁻¹ (<1000 cutoff at 290–700 nm); document UV-Vis spectrum in IND Module 2.4.`
      : `ICH S10 Action: MEC ${mecAt290To700LmolCm} L·mol⁻¹·cm⁻¹ exceeds 1000 L·mol⁻¹·cm⁻¹ cutoff → execute OECD TG 432 3T3 NRU phototoxicity assay before large outpatient Phase II trials.`,
    `ICH S5 Contraception Protocol: Require highly effective contraception for ${wocbpContraceptionDays} days post-last dose in WOCBP (5×t1/2 = ${fiveHalfLivesDays}d washout + safety buffer) and ${malePartnerContraceptionDays} days in male patients.`,
    efdStudyTiming,
  ];

  return {
    moleculeName: evaluation.name,
    targetSymbol: target.symbol,
    peakUvNm,
    mecAt290To700LmolCm,
    phototoxVerdict,
    ocularMelaninRisk,
    uvSpectrum,
    placentalTransferRatio,
    efdRiskBand,
    wocbpContraceptionDays,
    malePartnerContraceptionDays,
    efdStudyTiming,
    alerts,
    indActionPlan,
  };
}

// ============================================================================
// 3. Companion Diagnostics (CDx) & Patient Stratification Screening Funnel
// ============================================================================

export type CdxAssayModality = 'tissue_ngs' | 'liquid_ctdna' | 'ihc_pcr';

export interface CdxFunnelStage {
  id: string;
  label: string;
  count: number;
  conversionPct: number; // % of previous stage
  cumulativePct: number; // % of initial screened pool
}

export interface CdxScreeningAssessment {
  targetSymbol: string;
  biomarkerName: string;
  assayModality: CdxAssayModality;
  assayCostPerTestUsd: number;
  assayTurnaroundDays: number;
  assaySensitivityPct: number;
  sampleQcPassPct: number;
  biomarkerPrevalencePct: number;
  clinicalEligibilityPassPct: number;
  targetEnrolledN: number;
  sitesCount: number;
  totalScreenedN: number;
  screenFailureRatePct: number;
  diagnosticBudgetUsdK: number;
  estimatedEnrollmentMonths: number;
  cdxRegulatoryPath: 'FDA_PMA_CLASS_III_CODEV' | 'FDA_510K_COMPLEMENTARY' | 'CLINICAL_BIOMARKER_LDT';
  stages: CdxFunnelStage[];
  operationalChecklist: string[];
}

interface TargetBiomarkerProfile {
  biomarkerName: string;
  prevalencePct: number;
  isOncologyPrecision: boolean;
}

function getTargetBiomarkerProfile(target: ProteinTarget): TargetBiomarkerProfile {
  const sym = target.symbol.toUpperCase();
  if (sym.includes('EGFR')) {
    return { biomarkerName: 'EGFR Exon19del / L858R / T790M', prevalencePct: 28, isOncologyPrecision: true };
  }
  if (sym.includes('BRAF')) {
    return { biomarkerName: 'BRAF V600E / V600K Mutation', prevalencePct: 42, isOncologyPrecision: true };
  }
  if (sym.includes('KRAS')) {
    return { biomarkerName: 'KRAS G12C Somatic Mutation', prevalencePct: 14, isOncologyPrecision: true };
  }
  if (sym.includes('GCK')) {
    return { biomarkerName: 'T2DM HbA1c 7.5–10% / MODY2 GCK Variant', prevalencePct: 38, isOncologyPrecision: false };
  }
  if (sym.includes('PPARG')) {
    return { biomarkerName: 'Insulin Resistance HOMA-IR / Pro12Ala', prevalencePct: 32, isOncologyPrecision: false };
  }
  if (sym.includes('GLP1R')) {
    return { biomarkerName: 'T2DM / Obesity BMI ≥ 30 Stratification', prevalencePct: 48, isOncologyPrecision: false };
  }
  if (sym.includes('SARS') || sym.includes('MPRO')) {
    return { biomarkerName: 'RT-PCR Confirmed High-Risk COVID-19', prevalencePct: 62, isOncologyPrecision: false };
  }
  return { biomarkerName: `${target.symbol} Pathway Biomarker Positive`, prevalencePct: 30, isOncologyPrecision: true };
}

const ASSAY_SPECS: Record<
  CdxAssayModality,
  { costUsd: number; turnaroundDays: number; sensitivityPct: number; qcPassPct: number; label: string }
> = {
  tissue_ngs: {
    costUsd: 2850,
    turnaroundDays: 14,
    sensitivityPct: 95,
    qcPassPct: 84, // FFPE tissue attrition
    label: 'Tissue Comprehensive NGS Panel',
  },
  liquid_ctdna: {
    costUsd: 1950,
    turnaroundDays: 7,
    sensitivityPct: 81, // Lower shedding sensitivity in early stage
    qcPassPct: 96, // Blood draw high QC pass
    label: 'Liquid Biopsy ctDNA Plasma Panel',
  },
  ihc_pcr: {
    costUsd: 420,
    turnaroundDays: 4,
    sensitivityPct: 89,
    qcPassPct: 92,
    label: 'Targeted RT-PCR / IHC Assay',
  },
};

export function evaluateCdxScreeningFunnel(
  evaluation: CandidateEvaluation,
  target: ProteinTarget,
  overrides?: {
    assayModality?: CdxAssayModality;
    targetEnrolledN?: number;
    sitesCount?: number;
  }
): CdxScreeningAssessment {
  const phase2 = evaluatePhase2AndEnpv(evaluation, target);
  const profile = getTargetBiomarkerProfile(target);

  const assayModality: CdxAssayModality =
    overrides?.assayModality ?? (profile.isOncologyPrecision ? 'tissue_ngs' : 'ihc_pcr');
  const spec = ASSAY_SPECS[assayModality];
  const targetEnrolledN = Math.round(clamp(overrides?.targetEnrolledN ?? phase2.totalEnrolledN, 30, 400));
  const sitesCount = Math.round(clamp(overrides?.sitesCount ?? Math.max(15, phase2.recommendedSites), 8, 100));

  const clinicalEligibilityPassPct = profile.isOncologyPrecision ? 72 : 78;
  const biomarkerPosYield = (profile.prevalencePct / 100) * (spec.sensitivityPct / 100);
  const overallYield =
    (spec.qcPassPct / 100) * biomarkerPosYield * (clinicalEligibilityPassPct / 100);

  const totalScreenedN = Math.max(targetEnrolledN + 10, Math.ceil(targetEnrolledN / Math.max(0.03, overallYield)));
  const stageQcCount = Math.round(totalScreenedN * (spec.qcPassPct / 100));
  const stageBmPosCount = Math.max(targetEnrolledN, Math.round(stageQcCount * biomarkerPosYield));
  const stageEligibleCount = Math.max(targetEnrolledN, Math.round(stageBmPosCount * (clinicalEligibilityPassPct / 100)));

  const screenFailureRatePct = round(((totalScreenedN - targetEnrolledN) / totalScreenedN) * 100, 1);
  const diagnosticBudgetUsdK = round((stageQcCount * spec.costUsd) / 1000, 1);

  // Enrollment speed depends on site count, turnaround friction, and prevalence
  const screenedPerSitePerMonth = assayModality === 'liquid_ctdna' ? 3.4 : assayModality === 'ihc_pcr' ? 3.8 : 2.5;
  const rawMonths = totalScreenedN / (sitesCount * screenedPerSitePerMonth) + 2.5; // +2.5 mo site startup
  const estimatedEnrollmentMonths = round(clamp(rawMonths, 5, 48), 1);

  const cdxRegulatoryPath: CdxScreeningAssessment['cdxRegulatoryPath'] =
    profile.isOncologyPrecision && profile.prevalencePct <= 35
      ? 'FDA_PMA_CLASS_III_CODEV'
      : profile.isOncologyPrecision
        ? 'FDA_510K_COMPLEMENTARY'
        : 'CLINICAL_BIOMARKER_LDT';

  const stages: CdxFunnelStage[] = [
    {
      id: 'prescreened',
      label: 'Pre-Screened Patients',
      count: totalScreenedN,
      conversionPct: 100,
      cumulativePct: 100,
    },
    {
      id: 'qc_passed',
      label: `Sample QC Pass (${spec.qcPassPct}%)`,
      count: stageQcCount,
      conversionPct: spec.qcPassPct,
      cumulativePct: round((stageQcCount / totalScreenedN) * 100, 1),
    },
    {
      id: 'biomarker_pos',
      label: `Biomarker+ (${profile.prevalencePct}% × ${spec.sensitivityPct}% sens)`,
      count: stageBmPosCount,
      conversionPct: round(biomarkerPosYield * 100, 1),
      cumulativePct: round((stageBmPosCount / totalScreenedN) * 100, 1),
    },
    {
      id: 'eligible',
      label: `Clinical Eligibility Pass (${clinicalEligibilityPassPct}%)`,
      count: stageEligibleCount,
      conversionPct: clinicalEligibilityPassPct,
      cumulativePct: round((stageEligibleCount / totalScreenedN) * 100, 1),
    },
    {
      id: 'enrolled',
      label: 'Randomized / Enrolled Target N',
      count: targetEnrolledN,
      conversionPct: round((targetEnrolledN / Math.max(1, stageEligibleCount)) * 100, 1),
      cumulativePct: round((targetEnrolledN / totalScreenedN) * 100, 1),
    },
  ];

  const operationalChecklist: string[] = [
    `Screen ${totalScreenedN} patients across ${sitesCount} sites (~${estimatedEnrollmentMonths} months) to enroll N=${targetEnrolledN} (${screenFailureRatePct}% screen-failure rate).`,
    `Selected assay (${spec.label}): $${spec.costUsd.toLocaleString()}/test × ${stageQcCount} QC-passed samples = $${diagnosticBudgetUsdK.toLocaleString()}K total diagnostic spend (${spec.turnaroundDays}-day TAT).`,
    cdxRegulatoryPath === 'FDA_PMA_CLASS_III_CODEV'
      ? 'Initiate FDA CDRH Pre-Sub (Q-Sub) with diagnostic partner prior to Phase II FPI to align bridging study & PMA co-approval.'
      : 'Bank plasma/FFPE specimens under IRB protocol to enable retrospective analytical concordance if companion claim expands.',
  ];

  return {
    targetSymbol: target.symbol,
    biomarkerName: profile.biomarkerName,
    assayModality,
    assayCostPerTestUsd: spec.costUsd,
    assayTurnaroundDays: spec.turnaroundDays,
    assaySensitivityPct: spec.sensitivityPct,
    sampleQcPassPct: spec.qcPassPct,
    biomarkerPrevalencePct: profile.prevalencePct,
    clinicalEligibilityPassPct,
    targetEnrolledN,
    sitesCount,
    totalScreenedN,
    screenFailureRatePct,
    diagnosticBudgetUsdK,
    estimatedEnrollmentMonths,
    cdxRegulatoryPath,
    stages,
    operationalChecklist,
  };
}

// ============================================================================
// 4. Cross-Project Portfolio Bubble Matrix & Printable Executive PDF Dossier
// ============================================================================

export interface PortfolioMatrixPoint {
  id: string;
  programName: string;
  targetSymbol: string;
  leadName: string;
  stage: string;
  tppReadinessScore: number; // X axis: 0 - 100 (higher = better)
  clinicalRiskScore: number; // Y axis: 0 - 100 (higher = riskier)
  enpvUsdM: number; // Bubble radius driver ($M)
  dockingKcal: number;
  source: 'CURRENT' | 'SAVED_RUN' | 'PIPELINE' | 'BENCHMARK';
  quadrant: 'STAR_PRIORITY' | 'HIGH_VALUE_DERISK' | 'SAFE_INCREMENTAL' | 'REASSESS';
}

export function buildPortfolioMatrixPoints(
  currentRun: ResearchProjectRun | undefined,
  savedRuns: SavedResearchRun[],
  pipelineItems: ProgramPipelineCandidate[],
  includeBenchmarks = true
): PortfolioMatrixPoint[] {
  const points: PortfolioMatrixPoint[] = [];
  const seenKeys = new Set<string>();

  const classifyQuadrant = (tpp: number, risk: number): PortfolioMatrixPoint['quadrant'] => {
    if (tpp >= 65 && risk <= 45) return 'STAR_PRIORITY';
    if (tpp >= 65 && risk > 45) return 'HIGH_VALUE_DERISK';
    if (tpp < 65 && risk <= 45) return 'SAFE_INCREMENTAL';
    return 'REASSESS';
  };

  if (currentRun && currentRun.evaluations[0]) {
    const lead = currentRun.evaluations[0];
    const p2 = evaluatePhase2AndEnpv(lead, currentRun.target);
    const dili = evaluateReactiveMetaboliteDili(lead, currentRun.target);
    const dock = runMolecularDocking(lead, currentRun.target);
    const tpp = round(clamp(lead.compositeScore * 1.15, 35, 96), 1);
    const risk = round(clamp(lead.tox21.overallRiskScore * 50 + dili.idiliRiskScore * 0.45, 12, 92), 1);
    const key = `cur-${currentRun.target.symbol}-${lead.name}`;
    seenKeys.add(key);
    points.push({
      id: 'current-active',
      programName: `${currentRun.researchId} (Active)`,
      targetSymbol: currentRun.target.symbol,
      leadName: lead.name,
      stage: 'Active Workspace',
      tppReadinessScore: tpp,
      clinicalRiskScore: risk,
      enpvUsdM: Math.max(40, Math.round(p2.baseEnpvUsdM)),
      dockingKcal: round(dock.bestAffinityKcalMol, 2),
      source: 'CURRENT',
      quadrant: classifyQuadrant(tpp, risk),
    });
  }

  for (const item of pipelineItems.slice(0, 8)) {
    const key = `pipe-${item.targetSymbol}-${item.moleculeName}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    const tpp = round(clamp(item.mpoScore * 1.06, 32, 96), 1);
    const risk = round(
      clamp(
        (100 - item.mpoScore) * 0.55 +
          (item.fihDoseMg > 120 ? 18 : 6) +
          (item.bcsClass === 'BCS IV' ? 12 : 0),
        14,
        90
      ),
      1
    );
    const stageMult = item.stage === 'PRE_IND' ? 1.35 : item.stage === 'PCC' ? 1.15 : item.stage === 'LEAD' ? 0.95 : 0.75;
    const estEnpv = Math.round(clamp(120 + (tpp - 40) * 6.5 * stageMult, 45, 780));
    const estDocking = round(clamp(-6.5 - (item.mpoScore / 100) * 3.8, -11.2, -6.2), 2);
    points.push({
      id: `pipe-${item.id}`,
      programName: item.programName || `${item.targetSymbol} Program`,
      targetSymbol: item.targetSymbol,
      leadName: item.moleculeName,
      stage: item.stage,
      tppReadinessScore: tpp,
      clinicalRiskScore: risk,
      enpvUsdM: estEnpv,
      dockingKcal: estDocking,
      source: 'PIPELINE',
      quadrant: classifyQuadrant(tpp, risk),
    });
  }

  for (const run of savedRuns.slice(0, 6)) {
    const key = `run-${run.targetSymbol}-${run.topCandidateName}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    const tpp = round(clamp(run.topCandidateScore * 1.12, 30, 95), 1);
    const risk = round(clamp(run.meanToxRisk * 90 + (run.meanLogS < -5.5 ? 16 : 5), 12, 88), 1);
    const estEnpv = Math.round(clamp(90 + (tpp - 35) * 5.8, 35, 620));
    points.push({
      id: `run-${run.id}`,
      programName: run.researchId,
      targetSymbol: run.targetSymbol,
      leadName: run.topCandidateName,
      stage: 'Saved Run',
      tppReadinessScore: tpp,
      clinicalRiskScore: risk,
      enpvUsdM: estEnpv,
      dockingKcal: round(run.bestDockingKcal, 2),
      source: 'SAVED_RUN',
      quadrant: classifyQuadrant(tpp, risk),
    });
  }

  if (includeBenchmarks) {
    const benchmarks: Array<Omit<PortfolioMatrixPoint, 'quadrant'>> = [
      {
        id: 'bench-egfr',
        programName: 'Ref · EGFR 3rd-Gen NSCLC',
        targetSymbol: 'EGFR',
        leadName: 'Osimertinib Ref',
        stage: 'Phase III Ref',
        tppReadinessScore: 84.5,
        clinicalRiskScore: 28.0,
        enpvUsdM: 640,
        dockingKcal: -9.8,
        source: 'BENCHMARK',
      },
      {
        id: 'bench-kras',
        programName: 'Ref · KRAS G12C Solid Tumor',
        targetSymbol: 'KRAS G12C',
        leadName: 'Sotorasib Ref',
        stage: 'Phase II Ref',
        tppReadinessScore: 72.0,
        clinicalRiskScore: 54.0,
        enpvUsdM: 490,
        dockingKcal: -8.9,
        source: 'BENCHMARK',
      },
      {
        id: 'bench-gck',
        programName: 'Ref · GCK Allosteric T2DM',
        targetSymbol: 'GCK',
        leadName: 'Dorzagliatin Ref',
        stage: 'NDA Ref',
        tppReadinessScore: 79.0,
        clinicalRiskScore: 31.5,
        enpvUsdM: 520,
        dockingKcal: -8.7,
        source: 'BENCHMARK',
      },
    ];
    for (const b of benchmarks) {
      if (!points.some((p) => p.targetSymbol === b.targetSymbol && p.source === 'BENCHMARK')) {
        points.push({ ...b, quadrant: classifyQuadrant(b.tppReadinessScore, b.clinicalRiskScore) });
      }
    }
  }

  return points;
}

export interface ExecutivePrintableDossierData {
  generatedDate: string;
  platformVersion: string;
  moleculeName: string;
  smiles: string;
  targetSymbol: string;
  diseaseArea: string;
  researchGoal: string;
  rank: number;
  compositeScore: number;
  mw: number;
  cLogP: number;
  tpsa: number;
  logS: number;
  dockingKcal: number;
  fihDoseMg: number;
  tiFold: number;
  pbpk: ReturnType<typeof evaluatePbpkTissueDistribution>;
  ddi: ReturnType<typeof evaluateClinicalDdiProfile>;
  dili: ReturnType<typeof evaluateReactiveMetaboliteDili>;
  ichM7: ReturnType<typeof evaluateIchM7Nitrosamine>;
  foodPop: FoodEffectSpecialPopAssessment;
  s10s5: IchS10S5Assessment;
  cdx: CdxScreeningAssessment;
  phase2: ReturnType<typeof evaluatePhase2AndEnpv>;
  boardVerdict: 'GO_TO_IND' | 'CONDITIONAL_OPTIMIZE' | 'HOLD_REFORMULATE';
}

export function buildExecutivePrintableDossierData(
  evaluation: CandidateEvaluation,
  target: ProteinTarget,
  researchGoal = ''
): ExecutivePrintableDossierData {
  const dose = computeHumanDoseAndTi(evaluation, target);
  const pbpk = evaluatePbpkTissueDistribution(evaluation, target);
  const ddi = evaluateClinicalDdiProfile(evaluation, target);
  const dili = evaluateReactiveMetaboliteDili(evaluation, target);
  const ichM7 = evaluateIchM7Nitrosamine(evaluation, target);
  const foodPop = evaluateFoodEffectAndSpecialPop(evaluation, target);
  const s10s5 = evaluateIchS10S5Safety(evaluation, target);
  const cdx = evaluateCdxScreeningFunnel(evaluation, target);
  const phase2 = evaluatePhase2AndEnpv(evaluation, target);

  const criticalFlags =
    (dili.idiliVerdict === 'HIGH_IDILI_LIABILITY' ? 1 : 0) +
    (ichM7.complianceVerdict === 'STRICT_NDSRI_TESTING' ? 1 : 0) +
    (ddi.fdaDdiVerdict === 'CONTRAINDICATED_OR_LABEL_RESTRICTION' ? 1 : 0) +
    (s10s5.phototoxVerdict === 'HIGH_PHOTOTOX_RISK' ? 1 : 0);

  const boardVerdict: ExecutivePrintableDossierData['boardVerdict'] =
    criticalFlags === 0 && evaluation.compositeScore >= 60 && phase2.baseEnpvUsdM >= 150
      ? 'GO_TO_IND'
      : criticalFlags >= 2 || evaluation.compositeScore < 42
        ? 'HOLD_REFORMULATE'
        : 'CONDITIONAL_OPTIMIZE';

  const dock = runMolecularDocking(evaluation, target);

  return {
    generatedDate: new Date().toISOString().slice(0, 10),
    platformVersion: 'v1.25.0',
    moleculeName: evaluation.name,
    smiles: evaluation.smiles,
    targetSymbol: target.symbol,
    diseaseArea: target.diseaseArea,
    researchGoal,
    rank: evaluation.rank,
    compositeScore: round(evaluation.compositeScore, 1),
    mw: round(evaluation.descriptors.molecularWeight, 1),
    cLogP: round(evaluation.descriptors.logP, 2),
    tpsa: round(evaluation.descriptors.tpsa, 1),
    logS: round(evaluation.esol.logS, 2),
    dockingKcal: round(dock.bestAffinityKcalMol, 2),
    fihDoseMg: Math.round(dose.predictedDailyDoseQdMg),
    tiFold: round(dose.therapeuticIndexFold, 1),
    pbpk,
    ddi,
    dili,
    ichM7,
    foodPop,
    s10s5,
    cdx,
    phase2,
    boardVerdict,
  };
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildStandaloneHtmlDossier(data: ExecutivePrintableDossierData): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Executive Pre-IND Dossier — ${escapeHtml(data.moleculeName)} (${escapeHtml(data.targetSymbol)})</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #0f172a; max-width: 960px; margin: 28px auto; padding: 0 24px; line-height: 1.5; }
  h1 { font-size: 22px; margin: 0 0 6px; }
  h2 { font-size: 14px; text-transform: uppercase; letter-spacing: 0.04em; color: #1d4ed8; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; margin: 22px 0 10px; }
  .meta { font-size: 12px; color: #475569; font-family: ui-monospace, monospace; }
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin: 12px 0; }
  .kpi { border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px; background: #f8fafc; }
  .kpi .lbl { font-size: 11px; color: #64748b; }
  .kpi .val { font-size: 16px; font-weight: 700; font-family: ui-monospace, monospace; margin-top: 2px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 8px; }
  th, td { border-bottom: 1px solid #e2e8f0; padding: 6px 8px; text-align: left; }
  th { background: #f8fafc; color: #475569; font-size: 11px; }
  .mono { font-family: ui-monospace, monospace; }
  @media print { body { margin: 0; max-width: 100%; } }
</style>
</head>
<body>
  <h1>Executive Candidate Nomination & Pre-IND Dossier: ${escapeHtml(data.moleculeName)}</h1>
  <div class="meta">Target: ${escapeHtml(data.targetSymbol)} · Indication: ${escapeHtml(data.diseaseArea)} · Verdict: ${escapeHtml(data.boardVerdict)} · Generated ${escapeHtml(data.generatedDate)} · Platform ${escapeHtml(data.platformVersion)}</div>
  <div class="meta" style="margin-top:4px;word-break:break-all;">SMILES: ${escapeHtml(data.smiles)}</div>

  <h2>1. Core Lead Profile & Commercial Value</h2>
  <div class="grid">
    <div class="kpi"><div class="lbl">Composite Score</div><div class="val">${data.compositeScore} / 100</div></div>
    <div class="kpi"><div class="lbl">Predicted FIH Dose / TI</div><div class="val">${data.fihDoseMg} mg · ${data.tiFold}×</div></div>
    <div class="kpi"><div class="lbl">Phase II Base eNPV</div><div class="val">$${data.phase2.baseEnpvUsdM}M</div></div>
    <div class="kpi"><div class="lbl">Cumulative PoS</div><div class="val">${data.phase2.cumulativePosPct}%</div></div>
  </div>

  <h2>2. PBPK, Clinical DDI & Food / Special Population Pharmacology</h2>
  <table>
    <tr><th>Domain</th><th>Key Quantitative Metrics</th><th>Clinical / Regulatory Directive</th></tr>
    <tr><td>PBPK & CNS-MPO</td><td class="mono">CNS-MPO ${data.pbpk.cnsMpoScore.toFixed(2)}/6.0 · Kp,uu ${data.pbpk.kpuuBrain.toFixed(2)} · Vss ${data.pbpk.vssLKg.toFixed(2)} L/kg</td><td>${escapeHtml(data.pbpk.cnsMpoBand)} · Phospholipidosis ${escapeHtml(data.pbpk.phospholipidosisFlag)}</td></tr>
    <tr><td>Food Effect & BCS</td><td class="mono">${escapeHtml(data.foodPop.bcsClass)} · Fed/Fasted AUC ${data.foodPop.fedAucRatio}× · fe ${(data.foodPop.feRenalFraction * 100).toFixed(0)}%</td><td>${escapeHtml(data.foodPop.foodDirective)}</td></tr>
    <tr><td>Clinical DDI</td><td class="mono">PPI Drop -${data.ddi.ppiExposureDropPct}%</td><td>${escapeHtml(data.ddi.fdaDdiVerdict)}</td></tr>
  </table>

  <h2>3. Translational Toxicology & Regulatory Compliance (DILI / ICH M7 / S10 / S5)</h2>
  <table>
    <tr><th>Safety Pillar</th><th>Metrics</th><th>Verdict / Action</th></tr>
    <tr><td>Reactive Metabolites & iDILI</td><td class="mono">iDILI ${data.dili.idiliRiskScore}/100 · BSEP IC50 ${data.dili.bsepIc50Um} µM · Burden ${data.dili.dailyCovalentBurdenMg} mg/d</td><td>${escapeHtml(data.dili.idiliVerdict)}</td></tr>
    <tr><td>ICH M7 & Nitrosamines</td><td class="mono">CPCA ${escapeHtml(data.ichM7.cpcaCategory)} · AI ${data.ichM7.acceptableIntakeNgDay} ng/d · Limit ${data.ichM7.apiLimitPpm} ppm</td><td>${escapeHtml(data.ichM7.complianceVerdict)}</td></tr>
    <tr><td>ICH S10 Phototoxicity</td><td class="mono">Peak ${data.s10s5.peakUvNm} nm · MEC ${data.s10s5.mecAt290To700LmolCm} L/mol·cm</td><td>${escapeHtml(data.s10s5.phototoxVerdict)}</td></tr>
    <tr><td>ICH S5 EFD & Repro</td><td class="mono">Placental Ratio ${data.s10s5.placentalTransferRatio} · WOCBP Washout ${data.s10s5.wocbpContraceptionDays}d</td><td>EFD ${escapeHtml(data.s10s5.efdRiskBand)}</td></tr>
  </table>

  <h2>4. Companion Diagnostics (CDx) & Clinical Enrollment Funnel</h2>
  <p style="font-size:12px;">Biomarker: <strong>${escapeHtml(data.cdx.biomarkerName)}</strong> (${data.cdx.biomarkerPrevalencePct}% prevalence) · Target Enrolled N=${data.cdx.targetEnrolledN} → Total Screened <strong>${data.cdx.totalScreenedN}</strong> (${data.cdx.screenFailureRatePct}% screen fail) · Est. Enrollment <strong>${data.cdx.estimatedEnrollmentMonths} months</strong> across ${data.cdx.sitesCount} sites · Diagnostic Budget <strong>$${data.cdx.diagnosticBudgetUsdK}K</strong>.</p>
  <p style="font-size:11px;color:#64748b;margin-top:20px;border-top:1px solid #e2e8f0;padding-top:8px;">Draft FDA/NMPA Label Guidance: ${escapeHtml(data.foodPop.draftFdaLabel)}</p>
</body>
</html>`;
}
