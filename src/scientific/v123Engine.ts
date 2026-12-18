import type { Locale } from '../i18n/types';
import { computeHumanDoseAndTi } from './clinicalDoseAndSketcher';
import {
  evaluateGlobalRegulatoryAndLandscape,
  simulateSteadyStatePk,
  type AdcPayloadAssessment,
  type GlobalRegulatoryAssessment,
  type ProtacAssessment,
  type SteadyStatePkAssessment,
} from './v122Engine';
import type { CandidateEvaluation, ProteinTarget } from './types';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function round(val: number, digits = 2): number {
  const m = Math.pow(10, digits);
  return Math.round(val * m) / m;
}

/** Deterministic PRNG (Mulberry32) seeded from molecule SMILES + target symbol */
function createSeededRng(seedStr: string): () => number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i += 1) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let a = h >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function isOncologyTarget(target: ProteinTarget): boolean {
  const hay = `${target.symbol} ${target.diseaseArea} ${target.name}`.toLowerCase();
  return /cancer|nsclc|melanoma|tumor|egfr|braf|kras|wee1/.test(hay);
}

function isAntiviralTarget(target: ProteinTarget): boolean {
  const hay = `${target.symbol} ${target.diseaseArea} ${target.name}`.toLowerCase();
  return /mpro|sars|viral|virus|covid/.test(hay);
}

// ============================================================================
// 1. Virtual Patient Cohort Clinical Efficacy & Kaplan-Meier Simulator (v1.23)
// ============================================================================

export type EfficacyDoseTier = 'low' | 'target' | 'high';
export type ClinicalCohortModality = 'ONCOLOGY' | 'METABOLIC' | 'ANTIVIRAL';
export type RecistClass = 'CR' | 'PR' | 'SD' | 'PD';

export interface VirtualPatientOutcome {
  patientId: number;
  /** Oncology: % tumor size change (-100 to +45); Metabolic: ΔHbA1c % (-2.5 to +0.4); Antiviral: Δlog10 viral load (-4.0 to +0.3) */
  deltaValue: number;
  responseClass: RecistClass;
  isResponder: boolean;
  pfsTime: number;
}

export interface SurvivalCurvePoint {
  time: number; // months (oncology), weeks (metabolic), or days (antiviral)
  candidatePct: number;
  socPct: number;
}

export interface ClinicalEfficacyCohortResult {
  modality: ClinicalCohortModality;
  doseTier: EfficacyDoseTier;
  biomarkerSelected: boolean;
  simulatedDoseMg: number;
  cohortSize: number;
  patients: VirtualPatientOutcome[];
  orrPct: number; // Responder rate (Oncology ORR; Metabolic HbA1c <= -0.7%; Antiviral <= -1.5 log10)
  dcrPct: number; // Disease control rate (Oncology CR+PR+SD; Metabolic/Antiviral non-worsening %)
  meanDelta: number;
  socMeanDelta: number;
  medianTimeToEvent: number; // mPFS months (Oncology) or median durability weeks (Metabolic) or median recovery days (Antiviral)
  socMedianTimeToEvent: number;
  hazardRatio: number;
  grade3PlusAePct: number;
  timeUnit: 'months' | 'weeks' | 'days';
  responderThreshold: number;
  survivalCurve: SurvivalCurvePoint[];
  benefitRiskVerdict: 'HIGH_THERAPEUTIC_GAIN' | 'BALANCED_CLINICAL' | 'NARROW_WINDOW';
  guidance: Record<Locale, string[]>;
}

export function simulateClinicalEfficacyCohort(
  evaluation: CandidateEvaluation,
  target: ProteinTarget,
  options: {
    doseTier: EfficacyDoseTier;
    biomarkerSelected: boolean;
  }
): ClinicalEfficacyCohortResult {
  const dose = computeHumanDoseAndTi(evaluation, target);
  const pk = simulateSteadyStatePk(evaluation, target, {
    regimen: 'QD',
    route: 'PO',
    useLoadingDose: false,
    simulateMissedDose: false,
  });

  const modality: ClinicalCohortModality = isOncologyTarget(target)
    ? 'ONCOLOGY'
    : isAntiviralTarget(target)
      ? 'ANTIVIRAL'
      : 'METABOLIC';

  const doseMult = options.doseTier === 'low' ? 0.5 : options.doseTier === 'high' ? 1.8 : 1.0;
  const simulatedDoseMg = Math.max(5, Math.round(dose.predictedDailyDoseQdMg * doseMult));

  // Target coverage driver (0..1)
  const baseCov = clamp(pk.timeAboveIc90Pct / 100, 0.15, 0.98);
  const doseEffBoost = options.doseTier === 'low' ? -0.22 : options.doseTier === 'high' ? 0.14 : 0;
  const bioBoost = options.biomarkerSelected ? 0.16 : -0.06;
  const potencyFactor = clamp(1 - Math.log10(Math.max(0.5, dose.effectiveKiNm)) / 5.5, 0.2, 0.95);
  const effIndex = clamp(0.45 * baseCov + 0.35 * potencyFactor + 0.2 * (evaluation.compositeScore / 100) + doseEffBoost + bioBoost, 0.12, 0.96);

  // Toxicity / Grade >=3 AE driver
  const baseToxRisk = clamp(evaluation.tox21.overallRiskScore, 0.05, 0.95);
  const tiProtection = clamp(Math.log10(Math.max(1, dose.therapeuticIndexFold)) / 2.2, 0, 1);
  const doseToxBump = options.doseTier === 'low' ? -9 : options.doseTier === 'high' ? 18 : 0;
  const modalityBaseAe = modality === 'ONCOLOGY' ? 24 : modality === 'METABOLIC' ? 8 : 7;
  const grade3PlusAePct = Math.round(
    clamp(modalityBaseAe + baseToxRisk * 24 - tiProtection * 14 + doseToxBump, 3, 68)
  );

  const cohortSize = 40;
  const rng = createSeededRng(`${evaluation.smiles}|${target.symbol}|${options.doseTier}|${options.biomarkerSelected}`);
  const patients: VirtualPatientOutcome[] = [];

  const responderThreshold = modality === 'ONCOLOGY' ? -30 : modality === 'METABOLIC' ? -0.7 : -1.5;

  for (let i = 0; i < cohortSize; i += 1) {
    // Box-Muller approximate normal noise
    const u1 = Math.max(0.0001, rng());
    const u2 = rng();
    const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);

    if (modality === 'ONCOLOGY') {
      const meanShrink = -10 - effIndex * 54; // -16% to -62%
      const delta = round(clamp(meanShrink + z * 24, -100, 42), 1);
      const cls: RecistClass =
        delta <= -90 ? 'CR' : delta <= -30 ? 'PR' : delta <= 20 ? 'SD' : 'PD';
      const pfs = round(clamp(4 + (-delta / 100) * 14 + (effIndex * 6) + rng() * 4, 1.2, 24), 1);
      patients.push({
        patientId: i + 1,
        deltaValue: delta,
        responseClass: cls,
        isResponder: cls === 'CR' || cls === 'PR',
        pfsTime: pfs,
      });
    } else if (modality === 'METABOLIC') {
      const meanHba1c = -0.35 - effIndex * 1.25; // -0.5% to -1.55%
      const delta = round(clamp(meanHba1c + z * 0.42, -2.5, 0.4), 2);
      const cls: RecistClass =
        delta <= -1.4 ? 'CR' : delta <= -0.7 ? 'PR' : delta <= 0 ? 'SD' : 'PD';
      const dur = round(clamp(8 + (-delta) * 10 + rng() * 5, 2, 24), 1);
      patients.push({
        patientId: i + 1,
        deltaValue: delta,
        responseClass: cls,
        isResponder: delta <= responderThreshold,
        pfsTime: dur,
      });
    } else {
      const meanViral = -0.8 - effIndex * 2.1; // -1.0 to -2.8 log10
      const delta = round(clamp(meanViral + z * 0.65, -4.0, 0.3), 2);
      const cls: RecistClass =
        delta <= -2.6 ? 'CR' : delta <= -1.5 ? 'PR' : delta <= -0.4 ? 'SD' : 'PD';
      const rec = round(clamp(3 + (-delta) * 2.8 + rng() * 2, 2, 14), 1);
      patients.push({
        patientId: i + 1,
        deltaValue: delta,
        responseClass: cls,
        isResponder: delta <= responderThreshold,
        pfsTime: rec,
      });
    }
  }

  // Sort waterfall from worst (top-left positive/small drop) to deepest response (bottom-right negative)
  patients.sort((a, b) => b.deltaValue - a.deltaValue);

  const responders = patients.filter((p) => p.isResponder).length;
  const controlled = patients.filter((p) => p.responseClass !== 'PD').length;
  const orrPct = Math.round((responders / cohortSize) * 100);
  const dcrPct = Math.round((controlled / cohortSize) * 100);
  const meanDelta = round(
    patients.reduce((acc, p) => acc + p.deltaValue, 0) / cohortSize,
    modality === 'ONCOLOGY' ? 1 : 2
  );
  const socMeanDelta = modality === 'ONCOLOGY' ? -24.5 : modality === 'METABOLIC' ? -0.78 : -1.45;

  const timeUnit: 'months' | 'weeks' | 'days' =
    modality === 'ONCOLOGY' ? 'months' : modality === 'METABOLIC' ? 'weeks' : 'days';
  const maxTime = modality === 'ANTIVIRAL' ? 14 : 24;
  const socMedianTimeToEvent = modality === 'ONCOLOGY' ? 8.2 : modality === 'METABOLIC' ? 13.5 : 8.5;

  // Compute empirical Kaplan-Meier curve from patient event times vs SoC exponential survival
  const sortedTimes = [...patients].map((p) => p.pfsTime).sort((a, b) => a - b);
  const medianTimeToEvent = round(sortedTimes[Math.floor(cohortSize / 2)], 1);
  const socLambda = Math.LN2 / socMedianTimeToEvent;
  const hazardRatio = round(clamp(socMedianTimeToEvent / Math.max(1.5, medianTimeToEvent), 0.28, 1.65), 2);

  const survivalCurve: SurvivalCurvePoint[] = [];
  const step = modality === 'ANTIVIRAL' ? 1 : 1;
  for (let t = 0; t <= maxTime; t += step) {
    const alive = patients.filter((p) => p.pfsTime >= t).length;
    const candidatePct = Math.round((alive / cohortSize) * 100);
    const socPct = Math.round(100 * Math.exp(-socLambda * t));
    survivalCurve.push({ time: t, candidatePct, socPct });
  }

  const benefitRiskVerdict: ClinicalEfficacyCohortResult['benefitRiskVerdict'] =
    orrPct >= 55 && grade3PlusAePct <= 30 && hazardRatio <= 0.78
      ? 'HIGH_THERAPEUTIC_GAIN'
      : orrPct >= 35 && grade3PlusAePct <= 45
        ? 'BALANCED_CLINICAL'
        : 'NARROW_WINDOW';

  const guidance: Record<Locale, string[]> = {
    zh: [
      modality === 'ONCOLOGY'
        ? `在 ${simulatedDoseMg} mg QD（${options.biomarkerSelected ? '生物标志物富集' : '全人群'}）下，40 例虚拟队列预测 ORR ${orrPct}%、DCR ${dcrPct}%，中位 PFS ${medianTimeToEvent} 个月（对比 SoC ${socMedianTimeToEvent} 个月，HR=${hazardRatio}）。`
        : modality === 'METABOLIC'
          ? `在 ${simulatedDoseMg} mg QD 方案下，40 例虚拟 T2DM 队列平均 ΔHbA1c 为 ${meanDelta}%（达标应答率 ${orrPct}%，对比标准疗法 ${socMeanDelta}%），疗效维持中位时长 ${medianTimeToEvent} 周。`
          : `在 ${simulatedDoseMg} mg 方案下，40 例虚拟抗病毒队列第 5 天平均病毒载量下降 ${meanDelta} log10（应答率 ${orrPct}%，对比 SoC ${socMeanDelta} log10）。`,
      `预计 ≥3 级不良反应发生率为 ${grade3PlusAePct}%（治疗窗 TI=${dose.therapeuticIndexFold.toFixed(1)}×）；${options.doseTier === 'high' ? '高剂量档虽提升深度应答，但需在 II 期剂量优化（FDA Project Optimus）中重点权衡耐受性。' : options.doseTier === 'low' ? '低剂量档安全性优异，若谷浓度覆盖不足可考虑切换至目标 RP2D 档位。' : '目标 RP2D 档位在疗效深度与安全性之间取得较佳平衡。'}`,
      options.biomarkerSelected
        ? `伴随诊断生物标志物富集显著抬升了应答深度与 PFS 分离度，建议 II 期采用精准分层入组策略。`
        : `当前为非富集全人群模拟；开启生物标志物筛选可显著压缩样本量并提升风险比 HR 优势。`,
    ],
    ja: [
      modality === 'ONCOLOGY'
        ? `${simulatedDoseMg} mg QD（${options.biomarkerSelected ? 'バイオマーカー濃縮' : '全集団'}）で40例仮想コホートの予測ORRは ${orrPct}%、DCR ${dcrPct}%、mPFS ${medianTimeToEvent} ヶ月（SoC ${socMedianTimeToEvent} ヶ月比 HR=${hazardRatio}）。`
        : modality === 'METABOLIC'
          ? `${simulatedDoseMg} mg QD で40例仮想T2DMコホートの平均 ΔHbA1c は ${meanDelta}%（レスポンダー率 ${orrPct}%、SoC ${socMeanDelta}%）、持続期間中央値 ${medianTimeToEvent} 週。`
          : `${simulatedDoseMg} mg で40例仮想コホートの平均ウイルス量低下は ${meanDelta} log10（奏効率 ${orrPct}%、SoC ${socMeanDelta} log10）。`,
      `Grade ≥3 有害事象率は ${grade3PlusAePct}%（TI=${dose.therapeuticIndexFold.toFixed(1)}×）。${options.doseTier === 'high' ? '高用量群は深い奏効を示す一方、FDA Project Optimus に沿った忍容性検証が必要です。' : options.doseTier === 'low' ? '低用量群は高い安全性を示しますが、曝露不足時は目標RP2Dへの引き上げを検討してください。' : '目標RP2Dは有効性と安全性のバランスが良好です。'}`,
      options.biomarkerSelected
        ? `バイオマーカー濃縮により奏効深度とHR改善が明確化されており、Phase II での層別化組入れを推奨します。`
        : `現在は非層別集団の予測です。バイオマーカー選抜を有効化すると奏効率とHR優位性が向上します。`,
    ],
    en: [
      modality === 'ONCOLOGY'
        ? `At ${simulatedDoseMg} mg QD (${options.biomarkerSelected ? 'biomarker-selected' : 'all-comers'}), the N=40 virtual cohort projects ORR ${orrPct}%, DCR ${dcrPct}%, and mPFS ${medianTimeToEvent} mo vs SoC ${socMedianTimeToEvent} mo (HR ${hazardRatio}).`
        : modality === 'METABOLIC'
          ? `At ${simulatedDoseMg} mg QD, the N=40 virtual T2DM cohort projects mean ΔHbA1c ${meanDelta}% (${orrPct}% responders vs SoC ${socMeanDelta}%), with ${medianTimeToEvent}-week median glycemic durability.`
          : `At ${simulatedDoseMg} mg, the N=40 viral cohort projects mean ${meanDelta} log10 Day-5 viral load drop (${orrPct}% responders vs SoC ${socMeanDelta} log10).`,
      `Projected Grade ≥3 AE rate is ${grade3PlusAePct}% (TI ${dose.therapeuticIndexFold.toFixed(1)}×). ${options.doseTier === 'high' ? 'High dose deepens responses but requires FDA Project Optimus tolerability balancing.' : options.doseTier === 'low' ? 'Low dose minimizes toxicity; escalate toward target RP2D if trough IC90 coverage lags.' : 'Target RP2D tier balances response depth and clinical tolerability.'}`,
      options.biomarkerSelected
        ? `Biomarker enrichment materially strengthens response separation and HR; prioritize CDx-guided Phase II enrollment.`
        : `Currently simulating unenriched all-comers; enabling biomarker selection boosts ORR and narrows trial size.`,
    ],
  };

  return {
    modality,
    doseTier: options.doseTier,
    biomarkerSelected: options.biomarkerSelected,
    simulatedDoseMg,
    cohortSize,
    patients,
    orrPct,
    dcrPct,
    meanDelta,
    socMeanDelta,
    medianTimeToEvent,
    socMedianTimeToEvent,
    hazardRatio,
    grade3PlusAePct,
    timeUnit,
    responderThreshold,
    survivalCurve,
    benefitRiskVerdict,
    guidance,
  };
}

// ============================================================================
// 2. Global Market Access, Pricing & 10-Year Revenue / LoE Curve (v1.23)
// ============================================================================

export type CommercialMarketRegion = 'us' | 'eu5' | 'cn_nrdl';

export interface MarketRegionPreset {
  region: CommercialMarketRegion;
  defaultAnnualPriceUsd: number;
  minPriceUsd: number;
  maxPriceUsd: number;
  priceStepUsd: number;
  eligiblePatientsK: number; // thousands of biomarker-eligible diagnosed patients
  grossToNetPct: number; // net realization after rebates/discounts (%)
  defaultPeakSharePct: number;
}

export interface YearlyRevenuePoint {
  yearIndex: number; // 1..10
  calendarYear: number;
  treatedPatientsK: number;
  netRevenueUsdM: number;
  isPostLoe: boolean;
}

export interface CommercialAccessAssessment {
  region: CommercialMarketRegion;
  annualNetPriceUsd: number;
  peakSharePct: number;
  launchYear: number;
  patentCliffYear: number;
  eligiblePatientsK: number;
  grossToNetPct: number;
  peakSalesUsdM: number;
  cumulative10YrRevenueUsdM: number;
  yearsToPeak: number;
  loeDropPct: number;
  payerAccessTier: 'PREFERRED_TIER1' | 'STEP_EDIT_PA' | 'RESTRICTED_HTA';
  commercialVerdict: 'BLOCKBUSTER' | 'STRONG_SPECIALTY' | 'NICHE_ASSET';
  revenueCurve: YearlyRevenuePoint[];
  guidance: Record<Locale, string[]>;
}

export function getMarketRegionPreset(
  target: ProteinTarget,
  region: CommercialMarketRegion
): MarketRegionPreset {
  const onc = isOncologyTarget(target);
  if (region === 'us') {
    return onc
      ? {
          region: 'us',
          defaultAnnualPriceUsd: 168000,
          minPriceUsd: 60000,
          maxPriceUsd: 280000,
          priceStepUsd: 4000,
          eligiblePatientsK: 34,
          grossToNetPct: 76,
          defaultPeakSharePct: 24,
        }
      : {
          region: 'us',
          defaultAnnualPriceUsd: 6400,
          minPriceUsd: 1800,
          maxPriceUsd: 14000,
          priceStepUsd: 200,
          eligiblePatientsK: 820,
          grossToNetPct: 58,
          defaultPeakSharePct: 18,
        };
  }
  if (region === 'eu5') {
    return onc
      ? {
          region: 'eu5',
          defaultAnnualPriceUsd: 92000,
          minPriceUsd: 35000,
          maxPriceUsd: 160000,
          priceStepUsd: 3000,
          eligiblePatientsK: 42,
          grossToNetPct: 82,
          defaultPeakSharePct: 21,
        }
      : {
          region: 'eu5',
          defaultAnnualPriceUsd: 3100,
          minPriceUsd: 900,
          maxPriceUsd: 7500,
          priceStepUsd: 100,
          eligiblePatientsK: 960,
          grossToNetPct: 78,
          defaultPeakSharePct: 15,
        };
  }
  // China NRDL (国谈)
  return onc
    ? {
        region: 'cn_nrdl',
        defaultAnnualPriceUsd: 15500,
        minPriceUsd: 5000,
        maxPriceUsd: 45000,
        priceStepUsd: 500,
        eligiblePatientsK: 185,
        grossToNetPct: 88,
        defaultPeakSharePct: 26,
      }
    : {
        region: 'cn_nrdl',
        defaultAnnualPriceUsd: 960,
        minPriceUsd: 300,
        maxPriceUsd: 3200,
        priceStepUsd: 60,
        eligiblePatientsK: 3400,
        grossToNetPct: 86,
        defaultPeakSharePct: 16,
      };
}

export function evaluateCommercialAccessModel(
  evaluation: CandidateEvaluation,
  target: ProteinTarget,
  options: {
    region: CommercialMarketRegion;
    annualNetPriceUsd: number;
    peakSharePct: number;
    launchYear: number;
  }
): CommercialAccessAssessment {
  const reg = evaluateGlobalRegulatoryAndLandscape(evaluation, target);
  const preset = getMarketRegionPreset(target, options.region);

  // Asset exclusivity cliff: max of target benchmark cliff + 2 yrs (NCE composition-of-matter) or launchYear + 6
  const patentCliffYear = Math.max(reg.earliestPatentCliffYear + 2, options.launchYear + 6);
  const shareClamped = clamp(options.peakSharePct, 4, 55);
  const priceClamped = clamp(options.annualNetPriceUsd, preset.minPriceUsd, preset.maxPriceUsd);

  // Differentiation multiplier from global positioning
  const diffMult =
    reg.positioning === 'FIRST_IN_CLASS_NOVEL'
      ? 1.18
      : reg.positioning === 'BEST_IN_CLASS_DIFFERENTIATED'
        ? 1.06
        : 0.92;

  // Classic pharma uptake ramp (Years 1..10): S-curve reaching peak at Year 6, followed by LoE generic erosion
  const baseRamp = [0.14, 0.34, 0.58, 0.78, 0.93, 1.0, 0.98, 0.95, 0.92, 0.89];
  const revenueCurve: YearlyRevenuePoint[] = [];

  let peakSalesUsdM = 0;
  let yearsToPeak = 6;
  let cumulative10YrRevenueUsdM = 0;
  let preLoeRev = 0;
  let postLoeRev = 0;

  for (let i = 0; i < 10; i += 1) {
    const calendarYear = options.launchYear + i;
    const yearsPostLoe = calendarYear - patentCliffYear;
    const isPostLoe = yearsPostLoe >= 0;

    let loeFactor = 1.0;
    if (yearsPostLoe === 0) loeFactor = 0.52;
    else if (yearsPostLoe === 1) loeFactor = 0.24;
    else if (yearsPostLoe >= 2) loeFactor = 0.14;

    const shareFrac = (shareClamped / 100) * baseRamp[i] * diffMult * loeFactor;
    const treatedPatientsK = round(preset.eligiblePatientsK * shareFrac, 1);
    const grossRevM = (treatedPatientsK * 1000 * priceClamped) / 1_000_000;
    const netRevenueUsdM = round(grossRevM * (preset.grossToNetPct / 100), 1);

    if (!isPostLoe) preLoeRev = netRevenueUsdM;
    if (yearsPostLoe === 1) postLoeRev = netRevenueUsdM;

    if (netRevenueUsdM > peakSalesUsdM) {
      peakSalesUsdM = netRevenueUsdM;
      yearsToPeak = i + 1;
    }
    cumulative10YrRevenueUsdM += netRevenueUsdM;

    revenueCurve.push({
      yearIndex: i + 1,
      calendarYear,
      treatedPatientsK,
      netRevenueUsdM,
      isPostLoe,
    });
  }

  cumulative10YrRevenueUsdM = round(cumulative10YrRevenueUsdM, 0);
  const loeDropPct =
    preLoeRev > 0 && postLoeRev > 0
      ? Math.round(clamp(((preLoeRev - postLoeRev) / preLoeRev) * 100, 30, 88))
      : 76;

  // Payer access tier based on price relative to market reference & differentiation
  const priceRatio = priceClamped / preset.defaultAnnualPriceUsd;
  const payerAccessTier: CommercialAccessAssessment['payerAccessTier'] =
    priceRatio <= 1.05 && reg.positioning !== 'FAST_FOLLOWER'
      ? 'PREFERRED_TIER1'
      : priceRatio <= 1.25
        ? 'STEP_EDIT_PA'
        : 'RESTRICTED_HTA';

  const commercialVerdict: CommercialAccessAssessment['commercialVerdict'] =
    peakSalesUsdM >= 1000
      ? 'BLOCKBUSTER'
      : peakSalesUsdM >= 400
        ? 'STRONG_SPECIALTY'
        : 'NICHE_ASSET';

  const regionName: Record<Locale, Record<CommercialMarketRegion, string>> = {
    zh: { us: '美国商业医保', eu5: '欧盟五国 HTA', cn_nrdl: '中国国家医保谈判 (NRDL)' },
    ja: { us: '米国商業保険', eu5: '欧州5カ国 HTA', cn_nrdl: '中国 NRDL 薬価交渉' },
    en: { us: 'US Commercial Payer', eu5: 'EU5 HTA', cn_nrdl: 'China NRDL' },
  };

  const guidance: Record<Locale, string[]> = {
    zh: [
      `在${regionName.zh[options.region]}市场按年净药价 $${priceClamped.toLocaleString()}、峰值市占率 ${shareClamped}% 测算，第 ${yearsToPeak} 年达到峰值销售 $${peakSalesUsdM.toLocaleString()}M，10 年累计净营收 $${cumulative10YrRevenueUsdM.toLocaleString()}M。`,
      `预计 ${patentCliffYear} 年迎来核心化合物专利悬崖（LoE），仿制药上市后次年销售额将回落约 ${loeDropPct}%，建议提前布局二线联合疗法或缓释新剂型专利延长生命周期。`,
      payerAccessTier === 'PREFERRED_TIER1'
        ? `当前定价与临床差异化匹配度高，有望直接获得首选目录（Preferred Tier 1）快速准入放量。`
        : payerAccessTier === 'STEP_EDIT_PA'
          ? `预计面临医保前置审批（PA / Step-Edit），建议在 III 期临床提前收集头对头 PRO 生活质量与卫生经济学（HEOR）证据。`
          : `定价显著高于区域基准，HTA 支付方拒付风险偏高，建议通过风险共担协议（Outcome-Based Contract）或调低净价换取放量。`,
    ],
    ja: [
      `${regionName.ja[options.region]}で年間正味薬価 $${priceClamped.toLocaleString()}・ピークシェア ${shareClamped}% の場合、発売 ${yearsToPeak} 年目にピーク売上 $${peakSalesUsdM.toLocaleString()}M、10年累計 $${cumulative10YrRevenueUsdM.toLocaleString()}M を見込みます。`,
      `${patentCliffYear} 年の特許満了（LoE）後はジェネリック参入により翌年約 ${loeDropPct}% の売上減少が想定されます。併用療法や徐放製剤によるライフサイクル延長を推奨します。`,
      payerAccessTier === 'PREFERRED_TIER1'
        ? `価格設定と差別化プロファイルの整合性が高く、優先収載（Preferred Tier 1）での迅速な立ち上がりが期待できます。`
        : payerAccessTier === 'STEP_EDIT_PA'
          ? `事前承認（PA）要件が想定されるため、Phase III で PRO や医療経済（HEOR）データの取得を推奨します。`
          : `地域基準比で高薬価のため HTA 評価の障壁が高く、成果連動型価格契約（Outcome-Based）の検討が必要です。`,
    ],
    en: [
      `In ${regionName.en[options.region]} at $${priceClamped.toLocaleString()}/yr net price and ${shareClamped}% peak share, sales peak at $${peakSalesUsdM.toLocaleString()}M in Year ${yearsToPeak} with $${cumulative10YrRevenueUsdM.toLocaleString()}M 10-year cumulative net revenue.`,
      `Patent cliff (LoE) hits in ${patentCliffYear}, driving ~${loeDropPct}% generic erosion in Year +1; plan lifecycle management (fixed-dose combos or XR formulation) 3 years prior.`,
      payerAccessTier === 'PREFERRED_TIER1'
        ? `Pricing aligns tightly with differentiation profile, supporting rapid Preferred Tier 1 formulary uptake.`
        : payerAccessTier === 'STEP_EDIT_PA'
          ? `Expect Prior Authorization / Step-Edit hurdles; embed PRO and HEOR endpoints into Phase III to protect net price.`
          : `Net price exceeds regional HTA reference ceiling; evaluate outcomes-based rebating or modest price concession to unlock volume.`,
    ],
  };

  return {
    region: options.region,
    annualNetPriceUsd: priceClamped,
    peakSharePct: shareClamped,
    launchYear: options.launchYear,
    patentCliffYear,
    eligiblePatientsK: preset.eligiblePatientsK,
    grossToNetPct: preset.grossToNetPct,
    peakSalesUsdM,
    cumulative10YrRevenueUsdM,
    yearsToPeak,
    loeDropPct,
    payerAccessTier,
    commercialVerdict,
    revenueCurve,
    guidance,
  };
}

// ============================================================================
// 3. 3D Conformational Strain, IMHB & Chameleonic Permeability Lab (v1.23)
// ============================================================================

export type DielectricMedium = 'water' | 'membrane';

export interface ImhbMotifMatch {
  id: string;
  ringSize: '5-membered' | '6-membered';
  label: Record<Locale, string>;
  tpsaShieldingA2: number;
}

export interface ConformationImhbAssessment {
  medium: DielectricMedium;
  exposedTpsaA2: number;
  shieldedEtpsaA2: number;
  activeDisplayTpsaA2: number;
  tpsaDeltaA2: number;
  imhbCount: number;
  imhbMotifs: ImhbMotifMatch[];
  chameleonicityIndex: number; // 0-100
  torsionalStrainKcalMol: number;
  strainBand: 'LOW_STRAIN' | 'MODERATE_STRAIN' | 'HIGH_STRAIN';
  strainDrivers: Record<Locale, string[]>;
  permeabilityClass: 'HIGH_CHAMELEON' | 'BALANCED_ORAL' | 'POLARITY_LIMITED';
  guidance: Record<Locale, string[]>;
}

export function evaluateConformationAndImhb(
  evaluation: CandidateEvaluation,
  medium: DielectricMedium
): ConformationImhbAssessment {
  const d = evaluation.descriptors;
  const smi = evaluation.smiles;
  const exposedTpsaA2 = round(d.tpsa, 1);

  const imhbMotifs: ImhbMotifMatch[] = [];

  // 1) Amide / urea NH adjacent to heterocyclic N or carbonyl (classic 5/6-membered IMHB)
  if (/C\(=O\)N[cCnN]|NC\(=O\)N|c1n[cCnN]/.test(smi)) {
    imhbMotifs.push({
      id: 'amide-het-imhb',
      ringSize: '6-membered',
      label: {
        zh: '酰胺/脲基 N–H ··· 杂环氮/羰基氧（6元环 IMHB）',
        ja: 'アミド/ウレア N–H ··· 複素環N/カルボニルO（6員環 IMHB）',
        en: 'Amide/Urea N–H ··· Heterocycle N / C=O (6-membered IMHB)',
      },
      tpsaShieldingA2: 14.5,
    });
  }

  // 2) Hydroxyl / alcohol adjacent to carbonyl or ether oxygen (5-membered IMHB)
  if (/O\)?C.*O|CO\)O|C\(=O\).*O/.test(smi) && d.hBondDonors >= 1) {
    imhbMotifs.push({
      id: 'hydroxyl-carbonyl-imhb',
      ringSize: '5-membered',
      label: {
        zh: '羟基 O–H ··· 邻位羰基/醚氧（5元环屏蔽）',
        ja: 'ヒドロキシル O–H ··· 近接カルボニル/エーテルO（5員環遮蔽）',
        en: 'Hydroxyl O–H ··· Proximal Carbonyl / Ether O (5-membered IMHB)',
      },
      tpsaShieldingA2: 11.2,
    });
  }

  // 3) Sulfonamide / sulfone polar shielding with adjacent N–H or heteroaryl
  if (/S\(=O\)\(=O\)/.test(smi) && d.hBondDonors >= 1) {
    imhbMotifs.push({
      id: 'sulfone-nh-imhb',
      ringSize: '6-membered',
      label: {
        zh: '砜基/磺酰胺 S=O ··· 邻位供体氢键折叠（极性内敛）',
        ja: 'スルホン/スルホンアミド S=O ··· 近接ドナー折畳み',
        en: 'Sulfone/Sulfonamide S=O ··· Proximal Donor Folding',
      },
      tpsaShieldingA2: 10.4,
    });
  }

  // 4) Large flexible scaffold (bRo5 / macrocycle-like polar collapse)
  if (d.molecularWeight >= 440 && d.rotatableBonds >= 6 && d.hBondAcceptors >= 5 && d.hBondDonors >= 1) {
    imhbMotifs.push({
      id: 'hydrophobic-collapse',
      ringSize: '6-membered',
      label: {
        zh: '低介电膜环境柔性骨架疏水塌缩（变色龙极性遮蔽）',
        ja: '低誘電膜環境での柔軟骨格疎水折畳み（カメレオン遮蔽）',
        en: 'Low-Dielectric Membrane Backbone Collapse (Chameleonic Shielding)',
      },
      tpsaShieldingA2: 9.8,
    });
  }

  const totalShielding = Math.min(
    exposedTpsaA2 * 0.34,
    imhbMotifs.reduce((acc, m) => acc + m.tpsaShieldingA2, 0)
  );
  const shieldedEtpsaA2 = round(Math.max(12, exposedTpsaA2 - totalShielding), 1);
  const tpsaDeltaA2 = round(exposedTpsaA2 - shieldedEtpsaA2, 1);
  const activeDisplayTpsaA2 = medium === 'water' ? exposedTpsaA2 : shieldedEtpsaA2;

  // Chameleonicity Index (0..100): quantifies conformational ΔTPSA adaptability between water (ε=78) and lipid membrane (ε=4.8)
  const chameleonicityIndex = Math.round(
    clamp((tpsaDeltaA2 / 42) * 72 + Math.min(28, d.rotatableBonds * 3.2), 6, 98)
  );

  // Bioactive Conformational Torsional Strain Energy (kcal/mol)
  const hasOrthoBiaryl = /c1.*c2.*(Cl|F|C|O)/.test(smi) && d.aromaticRingCount >= 2;
  const hasTertiaryAmide = /N\(C\(=O\)/.test(smi);
  const hasSpiroOrStrainedRing = /C1CC1|C2CC2|C3CC3|C6CC6/.test(smi);

  const torsionalStrainKcalMol = round(
    clamp(
      1.15 +
        d.rotatableBonds * 0.24 +
        (hasOrthoBiaryl ? 0.95 : 0) +
        (hasTertiaryAmide ? 0.65 : 0) +
        (hasSpiroOrStrainedRing ? 0.55 : 0) -
        Math.min(0.8, imhbMotifs.length * 0.25),
      0.8,
      7.4
    ),
    2
  );

  const strainBand: ConformationImhbAssessment['strainBand'] =
    torsionalStrainKcalMol <= 3.0
      ? 'LOW_STRAIN'
      : torsionalStrainKcalMol <= 4.6
        ? 'MODERATE_STRAIN'
        : 'HIGH_STRAIN';

  const strainDrivers: Record<Locale, string[]> = {
    zh: [
      `可旋转键熵罚贡献：${d.rotatableBonds} 个旋转键对应约 +${round(d.rotatableBonds * 0.24, 2)} kcal/mol 结合构象冻结代价。`,
      ...(hasOrthoBiaryl
        ? ['邻位取代联芳基/杂环二面角存在空间扭转张力（+0.95 kcal/mol），可评估正交构象预组织优势。']
        : []),
      ...(hasTertiaryAmide
        ? ['叔酰胺 C–N 旋转势垒（cis/trans 异构平衡）贡献约 +0.65 kcal/mol 构象能耗。']
        : []),
      ...(hasSpiroOrStrainedRing
        ? ['小环/环丙烷刚性桥联提供构象锁定，但引入 +0.55 kcal/mol 局部角张力。']
        : []),
      imhbMotifs.length > 0
        ? `检测到 ${imhbMotifs.length} 组分子内氢键（IMHB）预组织作用，帮助稳定生物活性构象并降低极性暴露（ΔTPSA -${tpsaDeltaA2} Å²）。`
        : '未检测到显著分子内氢键（IMHB），分子在水中与脂膜中的极性表面积基本一致。',
    ],
    ja: [
      `回転可能結合エントロピー罰則：${d.rotatableBonds} 結合により約 +${round(d.rotatableBonds * 0.24, 2)} kcal/mol の結合配座固定コスト。`,
      ...(hasOrthoBiaryl
        ? ['オルト置換ビアリール二面角の立体ねじれ歪み（+0.95 kcal/mol）を検出。']
        : []),
      ...(hasTertiaryAmide
        ? ['三級アミド C–N 回転障壁（cis/trans 平衡）が約 +0.65 kcal/mol 寄与。']
        : []),
      ...(hasSpiroOrStrainedRing
        ? ['小員環・シクロプロパン剛直化により +0.55 kcal/mol の環歪み寄与。']
        : []),
      imhbMotifs.length > 0
        ? `${imhbMotifs.length} 件の分子内水素結合（IMHB）により膜内での有効極性表面積を -${tpsaDeltaA2} Å² 遮蔽します。`
        : '顕著な分子内水素結合（IMHB）は未検出で、水相と膜相で極性表面積はほぼ不変です。',
    ],
    en: [
      `Rotatable-bond freezing penalty: ${d.rotatableBonds} rotatable bonds contribute ~+${round(d.rotatableBonds * 0.24, 2)} kcal/mol to bioactive binding strain.`,
      ...(hasOrthoBiaryl
        ? ['Ortho-substituted biaryl dihedral twist contributes +0.95 kcal/mol torsional strain (can aid orthogonal pre-organization).']
        : []),
      ...(hasTertiaryAmide
        ? ['Tertiary amide cis/trans rotational barrier adds ~+0.65 kcal/mol conformational strain.']
        : []),
      ...(hasSpiroOrStrainedRing
        ? ['Strained small-ring / cyclopropyl motif introduces +0.55 kcal/mol local angular tension while locking exit vectors.']
        : []),
      imhbMotifs.length > 0
        ? `${imhbMotifs.length} intramolecular H-bond (IMHB) motif(s) pre-organize the bioactive state and shield ${tpsaDeltaA2} Å² of polarity in lipid membranes.`
        : 'No strong IMHB ring detected; exposed polar surface area remains largely unchanged across water and lipid bilayers.',
    ],
  };

  const permeabilityClass: ConformationImhbAssessment['permeabilityClass'] =
    tpsaDeltaA2 >= 16 && shieldedEtpsaA2 <= 105
      ? 'HIGH_CHAMELEON'
      : shieldedEtpsaA2 <= 115
        ? 'BALANCED_ORAL'
        : 'POLARITY_LIMITED';

  const guidance: Record<Locale, string[]> = {
    zh: [
      `水相暴露 TPSA 为 ${exposedTpsaA2} Å²，进入低介电脂膜环境（ε=4.8）后因 IMHB 折叠降至有效 eTPSA ${shieldedEtpsaA2} Å²（屏蔽幅度 -${tpsaDeltaA2} Å²，变色龙指数 ${chameleonicityIndex}/100）。`,
      strainBand === 'LOW_STRAIN'
        ? `生物活性构象张力能仅 ${torsionalStrainKcalMol} kcal/mol（<3.0 kcal/mol 黄金阈值），结合口袋亲和力损失极低。`
        : `生物活性构象张力能达 ${torsionalStrainKcalMol} kcal/mol，建议通过局部环化或去除冗余柔性链（当前 RotB=${d.rotatableBonds}）降低结合熵罚，有望换取 3–8 倍 Ki 提升。`,
      permeabilityClass === 'HIGH_CHAMELEON'
        ? `具备典型“分子变色龙”特征：水相保持水溶性、膜相隐藏氢键供体，适合突破 bRo5 口服吸收天花板。`
        : permeabilityClass === 'BALANCED_ORAL'
          ? `膜相有效极性 eTPSA（${shieldedEtpsaA2} Å²）处于口服高渗透区间（≤115 Å²），被动跨膜扩散阻力较低。`
          : `即使计入 IMHB 屏蔽，膜相 eTPSA 仍高于 115 Å²，建议引入 N-甲基化或邻位 6 元环 IMHB 进一步遮蔽暴露供体。`,
    ],
    ja: [
      `水相露出 TPSA ${exposedTpsaA2} Å² に対し、低誘電膜環境（ε=4.8）では IMHB 折畳みにより有効 eTPSA ${shieldedEtpsaA2} Å²（遮蔽幅 -${tpsaDeltaA2} Å²、カメレオン指数 ${chameleonicityIndex}/100）へ低下します。`,
      strainBand === 'LOW_STRAIN'
        ? `活性配座ひずみエネルギーは ${torsionalStrainKcalMol} kcal/mol（<3.0 kcal/mol 理想域）で、結合エネルギー損失は最小限です。`
        : `活性配座ひずみが ${torsionalStrainKcalMol} kcal/mol とやや高めです。環化による剛直化や柔軟鎖削減（RotB=${d.rotatableBonds}）で 3–8 倍の親和性向上が見込めます。`,
      permeabilityClass === 'HIGH_CHAMELEON'
        ? `典型的な「分子カメレオン」特性を示し、水溶性と膜透過性を両立できます。`
        : permeabilityClass === 'BALANCED_ORAL'
          ? `膜相有効 eTPSA（${shieldedEtpsaA2} Å²）は経口高透過域（≤115 Å²）に収まっています。`
          : `IMHB 遮蔽後も eTPSA が 115 Å² を上回るため、N-メチル化や6員環 IMHB の導入を推奨します。`,
    ],
    en: [
      `Aqueous exposed TPSA (${exposedTpsaA2} Å²) drops to shielded membrane eTPSA ${shieldedEtpsaA2} Å² at ε=4.8 (ΔTPSA -${tpsaDeltaA2} Å², Chameleonicity ${chameleonicityIndex}/100).`,
      strainBand === 'LOW_STRAIN'
        ? `Bioactive conformational strain is low (${torsionalStrainKcalMol} kcal/mol < 3.0 kcal/mol ideal cutoff), preserving binding ΔG efficiency.`
        : `Conformational strain (${torsionalStrainKcalMol} kcal/mol) penalizes potency; rigidifying flexible torsions (RotB=${d.rotatableBonds}) via cyclization can recover 3–8× Ki.`,
      permeabilityClass === 'HIGH_CHAMELEON'
        ? `Strong molecular chameleon profile: polar in water for solubility, folded in bilayers for passive permeability.`
        : permeabilityClass === 'BALANCED_ORAL'
          ? `Membrane eTPSA (${shieldedEtpsaA2} Å²) sits comfortably inside the high-permeability oral window (≤115 Å²).`
          : `Even after IMHB shielding, eTPSA exceeds 115 Å²; consider N-methylation or engineered 6-membered IMHB rings to mask exposed donors.`,
    ],
  };

  return {
    medium,
    exposedTpsaA2,
    shieldedEtpsaA2,
    activeDisplayTpsaA2,
    tpsaDeltaA2,
    imhbCount: imhbMotifs.length,
    imhbMotifs,
    chameleonicityIndex,
    torsionalStrainKcalMol,
    strainBand,
    strainDrivers,
    permeabilityClass,
    guidance,
  };
}

// ============================================================================
// 4. Full Trilingual Dynamic Guidance Localizer for v1.22 Modules + Quick Filter
// ============================================================================

export function localizeProtacGuidance(
  res: ProtacAssessment,
  locale: Locale
): string[] {
  if (locale === 'en') return res.designNotes;
  const e3Name = res.e3Ligase === 'CRBN' ? 'CRBN（来那度胺/泊马度胺类 IMiD）' : 'VHL（羟脯氨酸模拟肽配体）';
  const e3NameJa = res.e3Ligase === 'CRBN' ? 'CRBN（IMiD リガンド）' : 'VHL（ヒドロキシプロリン誘導体）';
  if (locale === 'zh') {
    return [
      res.e3Ligase === 'CRBN'
        ? `${e3Name}配体分子量更紧凑（+258 Da）且氢键供体更少，有利于口服吸收；需同步开展 IKZF1/3 与 GSPT1 新底物脱靶反筛。`
        : `${e3Name}配体可规避 CRBN 新底物致畸风险，但会引入更高分子量（+430 Da）与更多 HBD，通常偏向静脉给药或高载药无定形分散体（ASD）。`,
      res.linkerClass === 'RIGID_PIPERAZINE'
        ? `刚性哌嗪/螺环连接子（${res.linkerLengthAtoms} 原子）将可旋转键压低至 ${res.chimeraRotB}，并将三元复合物协同系数 α 提升至 ${res.cooperativityAlpha}×，显著拓宽 Hook 效应安全窗（${res.hookEffectWindowFold}×）。`
        : `当前柔性连接子（${res.linkerLengthAtoms} 原子，RotB=${res.chimeraRotB}）构象熵较高；替换为刚性哌嗪/吡啶连接子有望提升协同系数 α 与细胞膜渗透性。`,
      res.abbvieMps <= 14.5
        ? `AbbVie bRo5 MPS 评分 ${res.abbvieMps}（≤14.5 黄金阈值）处于口服 PROTAC 优选区间，支持口服临床开发。`
        : `AbbVie bRo5 MPS 评分 ${res.abbvieMps} 超出口服甜点区（14.5），建议削减弹头芳环数或切换为 CRBN + 刚性哌嗪连接子以恢复口服生物利用度。`,
    ];
  }
  return [
    res.e3Ligase === 'CRBN'
      ? `${e3NameJa}は分子量増加（+258 Da）と HBD を抑え経口吸収に有利ですが、IKZF1/3・GSPT1 ネオ基質のカウンタースクリーニングが必要です。`
      : `${e3NameJa}は IMiD 型ネオ基質リスクを回避できますが、MW（+430 Da）と HBD 増加により非経口投与や ASD 製剤化が必要になる傾向があります。`,
    res.linkerClass === 'RIGID_PIPERAZINE'
      ? `剛直ピペラジン/スピロリンカー（${res.linkerLengthAtoms} 原子）により RotB を ${res.chimeraRotB} へ低減し、協同性 α=${res.cooperativityAlpha}×・フック効果窓 ${res.hookEffectWindowFold}× を確保します。`
      : `柔軟リンカー（${res.linkerLengthAtoms} 原子, RotB=${res.chimeraRotB}）はエントロピー損失が大きく、剛直ピペラジン骨格への置換で α と膜透過性の向上が見込めます。`,
    res.abbvieMps <= 14.5
      ? `AbbVie bRo5 MPS スコア ${res.abbvieMps}（≤14.5）は経口 PROTAC 最適域内です。`
      : `AbbVie bRo5 MPS ${res.abbvieMps} が経口最適域（14.5）を上回るため、芳香環数削減または CRBN＋剛直リンカーへの変更を推奨します。`,
  ];
}

export function localizeAdcGuidance(
  res: AdcPayloadAssessment,
  locale: Locale
): string[] {
  if (locale === 'en') return res.designNotes;
  if (locale === 'zh') {
    return [
      `毒素载荷 cLogP ${res.payloadLogP} 在 DAR=${res.dar} 条件下 HIC 疏水聚集指数为 ${res.hicHydrophobicityScore}/100（聚集风险：${res.aggregationRiskBand === 'LOW' ? '低' : res.aggregationRiskBand === 'MODERATE' ? '中' : '高'}，影响肝脏网状内皮清除速率）。`,
      res.linkerClass === 'NON_CLEAVABLE_SMCC'
        ? `不可裂解 SMCC 连接子释放带电赖氨酸加合物，几乎无旁观者效应（${res.bystanderScore}/100），血浆半衰期更稳健（${res.plasmaStabilityDays} 天），适合靶点高均一表达肿瘤。`
        : `可裂解连接子在肿瘤微环境释放中性透膜载荷（旁观者评分 ${res.bystanderScore}/100），可有效清除异质性低表达邻近肿瘤细胞。`,
      `推荐偶联与亲水修饰策略：${res.recommendedConjugation}。`,
    ];
  }
  return [
    `ペイロード cLogP ${res.payloadLogP}・DAR=${res.dar} で HIC 疎水凝集指数は ${res.hicHydrophobicityScore}/100（凝集リスク: ${res.aggregationRiskBand}）。`,
    res.linkerClass === 'NON_CLEAVABLE_SMCC'
      ? `非開裂性 SMCC リンカーは荷電付加体を放出しバイスタンダー効果が低く（${res.bystanderScore}/100）、血漿安定性（t1/2 ${res.plasmaStabilityDays} 日）に優れます。`
      : `開裂性リンカーは膜透過性ペイロードを放出し（バイスタンダー ${res.bystanderScore}/100）、不均一発現腫瘍への殺細胞効果を高めます。`,
    `推奨コンジュゲーション戦略：${res.recommendedConjugation}。`,
  ];
}

export function localizeSteadyPkGuidance(
  sim: SteadyStatePkAssessment,
  locale: Locale
): string[] {
  if (locale === 'en') return sim.clinicalGuidance;
  if (locale === 'zh') {
    return [
      `${sim.route} ${sim.perDoseMg} mg ${sim.regimen}${sim.useLoadingDose ? `（首日 ${sim.loadingDoseMg} mg 2× 负荷剂量）` : ''} 预计约 ${sim.timeToSteadyStateDays} 天达到稳态（蓄积因子 R=${sim.accumulationRatioR}×，稳态峰谷比 ${sim.peakTroughRatio}×）。`,
      sim.timeAboveIc90Pct >= 75
        ? `靶点覆盖充分：稳态给药周期内游离血药浓度有 ${sim.timeAboveIc90Pct}% 时间维持在 IC90（${sim.ic90Nm} nM）以上，具备强持续药效基础。`
        : `谷浓度靶点覆盖偏低（仅 ${sim.timeAboveIc90Pct}% 时间高于 IC90 ${sim.ic90Nm} nM）；建议评估改为 BID 分次给药或缓释/皮下长效剂型以平抑峰谷波动。`,
      sim.simulateMissedDose && sim.missedDoseHour !== null
        ? `模拟在 ${sim.missedDoseHour}h（第 ${Math.round(sim.missedDoseHour / 24) + 1} 天）漏服一次后，谷浓度暴露下降 ${sim.missedDoseDropPct}%；建议在临床说明书中明确：漏服未超 ${Math.round(sim.intervalHours / 2)} 小时立即补服，超时则按原计划服下一次（严禁双倍剂量）。`
        : `可勾选“模拟第 4 天漏服一次”定量评估谷浓度容错边际（Forgiveness）与患者依从性风险。`,
    ];
  }
  return [
    `${sim.route} ${sim.perDoseMg} mg ${sim.regimen}${sim.useLoadingDose ? `（初日 ${sim.loadingDoseMg} mg 負荷投与）` : ''} は約 ${sim.timeToSteadyStateDays} 日で定常状態に到達します（蓄積比 R=${sim.accumulationRatioR}×、Cmax/Cmin ${sim.peakTroughRatio}×）。`,
    sim.timeAboveIc90Pct >= 75
      ? `標的被覆良好：定常投与間隔の ${sim.timeAboveIc90Pct}% で遊離血漿濃度が IC90（${sim.ic90Nm} nM）を上回ります。`
      : `トラフ被覆不足（IC90 ${sim.ic90Nm} nM 超過時間 ${sim.timeAboveIc90Pct}%）。BID 投与や徐放・SC デポ化によるピーク/トラフ比低減を検討してください。`,
    sim.simulateMissedDose && sim.missedDoseHour !== null
      ? `${sim.missedDoseHour}h 時点の飲み忘れでトラフ曝露が ${sim.missedDoseDropPct}% 低下します。${Math.round(sim.intervalHours / 2)}時間以内は即時服用、超過時は次回通常量とする服薬指導が推奨されます。`
      : `「4日目の飲み忘れを模擬」を有効化すると、トラフ許容幅と服薬アドヒアランス耐性を定量評価できます。`,
  ];
}

export function localizeRegulatoryPillars(
  reg: GlobalRegulatoryAssessment,
  locale: Locale
): string[] {
  if (locale === 'en') return reg.differentiationEdges;
  if (locale === 'zh') {
    return reg.differentiationEdges.map((p) => {
      if (p.includes('Dosing Convenience')) {
        const m = p.match(/(\d+)\s*mg QD/);
        return `给药便利性优势：预测人体日剂量仅 ${m ? m[1] : '<100'} mg QD，口服依从性优于每日两次（BID）或高药片负荷竞品。`;
      }
      if (p.includes('Safety Window')) {
        const m = p.match(/([\d.]+)×/);
        return `安全窗差异化：临床前治疗指数（TI）达 ${m ? m[1] : '>15'}×，显著降低心脏/靶点内源毒性相关的临床减量与停药率。`;
      }
      if (p.includes('CNS Penetration')) {
        return `透脑覆盖优势：具备血脑屏障穿透潜力，可覆盖脑转移灶（如 EGFR 突变 NSCLC 颅内病灶）构建核心临床壁垒。`;
      }
      if (p.includes('Differentiation Opportunity')) {
        const m = p.match(/index\s*\(([\d.]+)×\).*ahead of (\d{4})/i);
        return `核心差异化突破口：建议在 ${m ? m[2] : reg.earliestPatentCliffYear} 年首波竞品专利悬崖前，优先将人体日剂量压低至 <150 mg QD 并把治疗窗（当前 ${m ? m[1] : '7.0'}×）拉升至 ≥15×。`;
      }
      if (p.includes('CNS / Brain Metastasis Advantage')) {
        const m = p.match(/CNS-MPO\s*([\d.]+)\/6\.0.*Kp,uu\s*([\d.]+)/i);
        return `中枢/脑转移渗透优势：CNS-MPO ${m ? m[1] : '4.5'}/6.0（Kp,uu ${m ? m[2] : '0.35'}），显著优于非透脑标准疗法。`;
      }
      if (p.includes('Cleaner Liver Safety Margin')) {
        const m = p.match(/\((\d+)\/100\)/);
        return `更洁净的肝脏安全窗：iDILI 特异质肝毒风险仅 ${m ? m[1] : '15'}/100，有望规避同类竞品黑框/肝酶升高警示。`;
      }
      if (p.includes('Low Oral Pill Burden')) {
        const m = p.match(/Predicted\s*(\d+)\s*mg QD/i);
        return `低口服片剂负担：预计每日一次 ${m ? m[1] : '80'} mg QD 给药，依从性明显优于高剂量或 BID 竞品。`;
      }
      if (p.includes('Competitive MPO Profile')) {
        const m = p.match(/score\s*([\d.]+).*mean\s*\(([\d.]+)\)/i);
        return `高竞争力综合成药性（MPO）：综合评分 ${m ? m[1] : '72.0'} 持平或超越同靶点标杆均值（${m ? m[2] : '70.0'}）。`;
      }
      return p;
    });
  }
  return reg.differentiationEdges.map((p) => {
    if (p.includes('Dosing Convenience') || p.includes('Low Oral Pill Burden')) {
      const m = p.match(/(\d+)\s*mg QD/);
      return `服薬利便性優位：予測ヒト1日用量は ${m ? m[1] : '<150'} mg QD で、高用量・BID 既存薬に対しアドヒアランス優位性を確保できます。`;
    }
    if (p.includes('Safety Window')) {
      const m = p.match(/([\d.]+)×/);
      return `安全域の差別化：治療係数（TI）${m ? m[1] : '>15'}× により臨床での用量減量・中止リスクを低減します。`;
    }
    if (p.includes('Cleaner Liver Safety Margin')) {
      const m = p.match(/\((\d+)\/100\)/);
      return `肝安全域の優位性：iDILI リスク ${m ? m[1] : '15'}/100 と低リスクであり、同クラス薬の肝障害懸念を回避できます。`;
    }
    if (p.includes('CNS Penetration') || p.includes('CNS / Brain Metastasis Advantage')) {
      return `脳移行性優位：高い CNS-MPO・BBB 透過性プロファイルにより脳転移病変に対する臨床的差別化が可能です。`;
    }
    if (p.includes('Competitive MPO Profile')) {
      const m = p.match(/score\s*([\d.]+).*mean\s*\(([\d.]+)\)/i);
      return `高競争力 MPO プロファイル：総合スコア ${m ? m[1] : '72.0'} が同標的ベンチマーク平均（${m ? m[2] : '70.0'}）以上を達成しています。`;
    }
    if (p.includes('Differentiation Opportunity')) {
      return `差別化の重点：${reg.earliestPatentCliffYear} 年の特許満了前に 1日用量 <150 mg QD かつ TI ≥15× を目指すリード最適化を推奨します。`;
    }
    return p;
  });
}

export function localizePathwayRationale(
  pathwayId: string,
  eligibility: 'HIGH' | 'MODERATE' | 'STANDARD',
  fallback: string,
  locale: Locale
): string {
  if (locale === 'en') return fallback;
  if (locale === 'zh') {
    switch (pathwayId) {
      case 'fda_fast_track':
        return eligibility === 'HIGH'
          ? '针对严重/危及生命适应症且具备显著未满足临床需求，支持 FDA 滚动审评（Rolling Review）与高频沟通。'
          : '面向慢性/重大疾病未满足临床需求且具备差异化特征，可申请 FDA 关键阶段会议加速指导。';
      case 'fda_btd':
        return eligibility === 'HIGH'
          ? '综合成药性与安全窗相对标准疗法（SoC）优势突出，具备 I/II 期初步临床数据申报突破性疗法（BTD）潜力。'
          : '需在早期临床中验证相对已上市标准疗法的显著终点改善，方可满足 FDA BTD 门槛。';
      case 'fda_orphan':
        return eligibility === 'HIGH'
          ? '精准基因分型亚群（美国患病人数 <20 万，如 MODY2 或特定突变实体瘤）契合孤儿药认定，享 7 年市场独占期与 PDUFA 费用豁免。'
          : '需界定罕见基因亚型或特定难治适应症，以满足美国 <20 万患病人数的孤儿药认定门槛。';
      case 'nmpa_btd':
        return eligibility === 'HIGH'
          ? '中国患者基数高且临床未满足需求迫切（如 EGFR+ NSCLC / T2DM-MODY2），高度契合 CDE 突破性治疗与 130 工作日优先审评。'
          : '可通过中国本土创新药临床价值导向通道申报 CDE 优先审评，缩短 IND 至 NDA 注册周期。';
      case 'ema_prime':
        return eligibility === 'HIGH'
          ? '凭借突出临床未满足需求与机制创新优势，有望入选 EMA PRIME 通道获取早期科学建议与加速审评（150 天）。'
          : '若缺乏头对头压倒性疗效优势，常规走 EMA 集中审批（MAA）标准流程。';
      default:
        return fallback;
    }
  }
  switch (pathwayId) {
    case 'fda_fast_track':
      return eligibility === 'HIGH'
        ? '重篤疾患のアンメットニーズに合致し、FDA ローリング審査および密接な協議が利用可能です。'
        : '差別化された臨床プロファイルに基づき、FDA の迅速相談枠組みを活用可能です。';
    case 'fda_btd':
      return eligibility === 'HIGH'
        ? '既存標準治療（SoC）に対する明確な優位性が期待され、早期臨床データでの BTD 指定候補です。'
        : 'BTD 指定には既存標準治療を上回る明確な臨床的改善の立証が必要です。';
    case 'fda_orphan':
      return eligibility === 'HIGH'
        ? '希少遺伝子サブタイプ（米国有病者 <20万人）に合致し、7年間の市場独占権と申請料免除対象です。'
        : '希少サブ集団の定義によりオーファンドラッグ指定要件を満たす必要があります。';
    case 'nmpa_btd':
      return eligibility === 'HIGH'
        ? '中国での高い有病率と医療ニーズに合致し、CDE 優先審査（130営業日枠）の有力候補です。'
        : '中国 CDE の臨床価値重視パスによる優先審査申請を検討可能です。';
    case 'ema_prime':
      return eligibility === 'HIGH'
        ? '高いアンメットニーズと差別化により EMA PRIME（早期科学助言・迅速審査）の対象候補です。'
        : '既存薬比の顕著な優位性がない場合は通常の EMA 中央審査（MAA）が適用されます。';
    default:
      return fallback;
  }
}

export function matchesDashboardCardQuery(query: string, searchableText: string): boolean {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return true;
  const hay = searchableText.toLowerCase();
  const tokens = trimmed.split(/\s+/).filter(Boolean);
  return tokens.every((tok) => hay.includes(tok));
}
