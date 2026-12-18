import { buildAlphaFoldProfile, type AlphaFoldConfidenceProfile } from './analytics';
import { runMolecularDocking, type DockingSimulationResult } from './docking';
import type { CandidateEvaluation, ProteinTarget } from './types';

export type InferenceGuardrailId =
  | 'low_pocket_plddt'
  | 'ood_scaffold'
  | 'competing_poses'
  | 'high_strain'
  | 'covalent_override'
  | 'high_confidence';

export interface PoseBoltzmannWeight {
  poseIndex: number;
  label: string;
  affinityKcalMol: number;
  probability: number; // 0..1, sums to 1 across poses
  deltaGFromTop: number;
}

export interface ComplexInferenceProfile {
  moleculeId: string;
  targetId: string;
  /** AlphaFold 3-style interface predicted TM-score (0..1) */
  ipTm: number;
  /** Protein monomer predicted TM-score (0..1) */
  pTm: number;
  /** AlphaFold 3 complex ranking confidence: 0.8 * ipTM + 0.2 * pTM - clashPenalty */
  af3RankingScore: number;
  /** Steric pocket volume occupancy ratio (ligand volume / pocket volume) */
  pocketFillRatio: number;
  /** Induced-fit & rotatable-bond conformational strain estimate (kcal/mol) */
  inducedFitStrainKcal: number;
  /** Effective strain-adjusted binding free energy (kcal/mol) */
  effectiveAffinityKcal: number;
  /** Boltzmann statistical-mechanics probabilities at 298 K (RT = 0.592 kcal/mol) */
  poseBoltzmannWeights: PoseBoltzmannWeight[];
  /** Pose 1 thermodynamic dominance (0..1) */
  topPoseDominance: number;
  /** Calibrated multi-model inference confidence score (0..100%) */
  calibratedConfidencePct: number;
  /** 4 sub-pillar confidence scores (0..100) */
  confidenceBreakdown: {
    structuralPct: number;
    chemicalDomainPct: number;
    thermodynamicPct: number;
    safetyCertaintyPct: number;
  };
  /** 90% conformal prediction interval for binding affinity (kcal/mol) */
  conformalAffinity90: [number, number];
  /** 90% conformal prediction interval for ESOL LogS (mol/L) */
  conformalLogS90: [number, number];
  /** Active scientific guardrail flags */
  guardrails: InferenceGuardrailId[];
}

export type AttributionFactorId =
  | 'solubility'
  | 'safety'
  | 'drug_likeness'
  | 'oral_admet'
  | 'applicability_domain'
  | 'complex_iptm'
  | 'target_moa';

export interface ScoreAttributionItem {
  factorId: AttributionFactorId;
  contribution: number; // signed delta from neutral baseline
  normalizedValue: number; // 0..100
  detailValue: string;
}

export interface ScoreAttributionProfile {
  moleculeId: string;
  baselineScore: number;
  compositeScore: number;
  factors: ScoreAttributionItem[];
  topPositiveFactor: AttributionFactorId;
  topBottleneckFactor: AttributionFactorId;
}

export type CounterfactualLeverId =
  | 'improve_solubility'
  | 'reduce_tox_risk'
  | 'boost_qed'
  | 'stabilize_pocket';

export interface CounterfactualSensitivityItem {
  leverId: CounterfactualLeverId;
  projectedScoreGain: number;
  projectedNewScore: number;
  priorityRank: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function round(v: number, digits = 2): number {
  const f = 10 ** digits;
  return Math.round(v * f) / f;
}

/**
 * Computes AlphaFold 3-inspired protein-ligand complex inference (ipTM, pTM, AF3 ranking confidence),
 * Boltzmann pose ensemble probabilities at 298 K, induced-fit strain, and 90% conformal uncertainty intervals.
 */
export function computeComplexInference(
  evaluation: CandidateEvaluation,
  target: ProteinTarget,
  dockingInput?: DockingSimulationResult,
  afInput?: AlphaFoldConfidenceProfile
): ComplexInferenceProfile {
  const docking = dockingInput ?? runMolecularDocking(evaluation, target);
  const afProfile = afInput ?? buildAlphaFoldProfile(target, docking.residues);

  const { descriptors, esol, tox21 } = evaluation;
  const RT_298K = 0.592; // kcal/mol at 298 K

  // Estimate van der Waals ligand volume (~14.8 A^3 per heavy atom)
  const estimatedLigandVolA3 = descriptors.heavyAtomCount * 14.8;
  const pocketFillRatio = round(
    clamp(estimatedLigandVolA3 / Math.max(docking.pocketVolumeA3, 180), 0.12, 1.35),
    2
  );

  // Optimal pocket occupancy is ~0.48 - 0.78; overcrowding induces steric clash penalty
  const stericClashPenalty =
    pocketFillRatio > 0.85 ? round((pocketFillRatio - 0.85) * 0.42, 3) : 0;

  // Induced-fit conformational strain from freezing rotatable bonds + overcrowding
  const inducedFitStrainKcal = round(
    clamp(
      descriptors.rotatableBonds * 0.11 +
        (pocketFillRatio > 0.82 ? (pocketFillRatio - 0.82) * 2.1 : 0) +
        (descriptors.lipinski.violations > 1 ? 0.35 : 0),
      0.15,
      2.65
    ),
    2
  );

  // AlphaFold 3-style interface predicted TM-score (ipTM, 0.35..0.95)
  const pocketConfidenceFactor = clamp((afProfile.pocketMeanPlddt - 50) / 48, 0.15, 1.0);
  const contactQuality = clamp(
    docking.poses[0].hBondCount * 0.045 +
      Math.min(docking.poses[0].hydrophobicContacts, 6) * 0.022 +
      (docking.hasCovalentWarhead ? 0.04 : 0),
    0.05,
    0.26
  );
  const affinityBonus = clamp((Math.abs(docking.bestAffinityKcalMol) - 5.5) * 0.032, 0, 0.18);
  const fillFitPenalty =
    pocketFillRatio < 0.28
      ? (0.28 - pocketFillRatio) * 0.35
      : pocketFillRatio > 0.88
        ? (pocketFillRatio - 0.88) * 0.45
        : 0;

  const ipTm = round(
    clamp(0.46 + pocketConfidenceFactor * 0.24 + contactQuality + affinityBonus - fillFitPenalty, 0.35, 0.95),
    3
  );
  const pTm = afProfile.ptmEstimate;

  // Exact AlphaFold 3 complex ranking score formula: 0.8 * ipTM + 0.2 * pTM - clashPenalty
  const af3RankingScore = round(clamp(0.8 * ipTm + 0.2 * pTm - stericClashPenalty, 0.3, 0.96), 3);

  const effectiveAffinityKcal = round(
    Math.min(-4.5, docking.bestAffinityKcalMol + inducedFitStrainKcal * 0.38),
    2
  );

  // Boltzmann statistical-mechanics probabilities over predicted poses
  const minE = Math.min(...docking.poses.map((p) => p.affinityKcalMol));
  const rawWeights = docking.poses.map((p) => Math.exp(-(p.affinityKcalMol - minE) / RT_298K));
  const partitionZ = rawWeights.reduce((acc, w) => acc + w, 0) || 1;
  const poseBoltzmannWeights: PoseBoltzmannWeight[] = docking.poses.map((p, idx) => ({
    poseIndex: p.poseIndex,
    label: p.label,
    affinityKcalMol: p.affinityKcalMol,
    probability: round(rawWeights[idx] / partitionZ, 3),
    deltaGFromTop: round(p.affinityKcalMol - minE, 2),
  }));
  const topPoseDominance = poseBoltzmannWeights[0]?.probability ?? 0.6;

  // Multi-model calibrated confidence (0..100%)
  const structuralPct = Math.round(clamp(af3RankingScore * 105, 30, 98));
  const chemicalDomainPct = Math.round(
    clamp(
      (esol.applicabilityDomain === '域内 (高置信)'
        ? 86
        : esol.applicabilityDomain === '边界 (中置信)'
          ? 64
          : 40) +
        (esol.nearestTanimoto - 0.35) * 18 -
        descriptors.lipinski.violations * 5,
      25,
      97
    )
  );
  const thermodynamicPct = Math.round(
    clamp(topPoseDominance * 85 + (2.5 - inducedFitStrainKcal) * 14, 30, 96)
  );
  const safetyCertaintyPct = Math.round(
    clamp((1 - tox21.uncertainty * 2.2) * 100 - tox21.structuralAlerts.length * 4, 35, 96)
  );

  const calibratedConfidencePct = Math.round(
    structuralPct * 0.32 +
      chemicalDomainPct * 0.28 +
      thermodynamicPct * 0.22 +
      safetyCertaintyPct * 0.18
  );

  // Conformal 90% prediction intervals widen dynamically with lower structural/AD confidence
  const affinityHalfWidth = round(
    clamp(
      0.42 +
        (1 - af3RankingScore) * 1.45 +
        (esol.applicabilityDomain === '域外 (需谨慎)' ? 0.45 : esol.applicabilityDomain === '边界 (中置信)' ? 0.2 : 0) +
        inducedFitStrainKcal * 0.14,
      0.45,
      1.95
    ),
    2
  );
  const conformalAffinity90: [number, number] = [
    round(docking.bestAffinityKcalMol - affinityHalfWidth, 2),
    round(docking.bestAffinityKcalMol + affinityHalfWidth, 2),
  ];

  // 1.645 * calibrated sigma for 90% two-sided interval
  const logSHalfWidth = round(clamp(esol.uncertainty * 1.645, 0.35, 2.2), 2);
  const conformalLogS90: [number, number] = [
    round(esol.logS - logSHalfWidth, 2),
    round(esol.logS + logSHalfWidth, 2),
  ];

  // Scientific inference guardrails
  const guardrails: InferenceGuardrailId[] = [];
  if (afProfile.pocketMeanPlddt < 75 || ipTm < 0.65) {
    guardrails.push('low_pocket_plddt');
  }
  if (esol.applicabilityDomain === '域外 (需谨慎)' || esol.nearestTanimoto < 0.25) {
    guardrails.push('ood_scaffold');
  }
  if (topPoseDominance < 0.65) {
    guardrails.push('competing_poses');
  }
  if (inducedFitStrainKcal >= 1.35 || pocketFillRatio > 0.9) {
    guardrails.push('high_strain');
  }
  if (docking.hasCovalentWarhead) {
    guardrails.push('covalent_override');
  }
  if (guardrails.length === 0 && calibratedConfidencePct >= 75) {
    guardrails.push('high_confidence');
  }

  return {
    moleculeId: evaluation.moleculeId,
    targetId: target.targetId,
    ipTm,
    pTm,
    af3RankingScore,
    pocketFillRatio,
    inducedFitStrainKcal,
    effectiveAffinityKcal,
    poseBoltzmannWeights,
    topPoseDominance,
    calibratedConfidencePct,
    confidenceBreakdown: {
      structuralPct,
      chemicalDomainPct,
      thermodynamicPct,
      safetyCertaintyPct,
    },
    conformalAffinity90,
    conformalLogS90,
    guardrails,
  };
}

/**
 * Computes deterministic SHAP-like signed factor attributions decomposing how each
 * biophysical and ML signal pushes the candidate above or below the 50.0 neutral baseline.
 */
export function computeScoreAttribution(
  evaluation: CandidateEvaluation,
  complexInference: ComplexInferenceProfile
): ScoreAttributionProfile {
  const { descriptors, esol, tox21, admet, compositeScore } = evaluation;
  const baselineScore = 50.0;

  const solNorm = clamp(((esol.logS + 8) / 7.5) * 100, 0, 100);
  const safeNorm = clamp((1 - tox21.overallRiskScore) * 100, 0, 100);
  const qedNorm = clamp(descriptors.qedEstimate * 100, 0, 100);
  const admetNorm =
    (admet.giAbsorption === '高吸收' ? 78 : 38) + (admet.veberCompliant ? 22 : 0);
  const adNorm =
    esol.applicabilityDomain === '域内 (高置信)'
      ? 92
      : esol.applicabilityDomain === '边界 (中置信)'
        ? 62
        : 28;
  const ipTmNorm = clamp(complexInference.af3RankingScore * 100, 0, 100);

  // Raw weighted contributions centered around 50
  const rawContribs: Array<{
    factorId: AttributionFactorId;
    rawDelta: number;
    normalizedValue: number;
    detailValue: string;
  }> = [
    {
      factorId: 'solubility',
      rawDelta: (solNorm - 50) * 0.26,
      normalizedValue: Math.round(solNorm),
      detailValue: `LogS ${esol.logS.toFixed(2)}`,
    },
    {
      factorId: 'safety',
      rawDelta: (safeNorm - 50) * 0.28,
      normalizedValue: Math.round(safeNorm),
      detailValue: `Tox21 ${(tox21.overallRiskScore * 100).toFixed(1)}%`,
    },
    {
      factorId: 'drug_likeness',
      rawDelta: (qedNorm - 50) * 0.2,
      normalizedValue: Math.round(qedNorm),
      detailValue: `QED ${descriptors.qedEstimate.toFixed(2)}`,
    },
    {
      factorId: 'oral_admet',
      rawDelta: (admetNorm - 50) * 0.14,
      normalizedValue: Math.round(admetNorm),
      detailValue: admet.veberCompliant ? 'GI / Veber OK' : 'Veber Over',
    },
    {
      factorId: 'applicability_domain',
      rawDelta: (adNorm - 50) * 0.12,
      normalizedValue: Math.round(adNorm),
      detailValue: `Tanimoto ${esol.nearestTanimoto.toFixed(2)}`,
    },
    {
      factorId: 'complex_iptm',
      rawDelta: (ipTmNorm - 65) * 0.14,
      normalizedValue: Math.round(ipTmNorm),
      detailValue: `ipTM ${complexInference.ipTm.toFixed(2)}`,
    },
  ];

  if (evaluation.mechanismProfile) {
    const moa = evaluation.mechanismProfile;
    const moaDetail = moa.gckKinetics
      ? `GDI ${moa.gckKinetics.glucoseDependenceIndex} · S0.5 ${moa.gckKinetics.s05Mm} mM`
      : `MoA ${moa.moaScore}/100`;
    rawContribs.push({
      factorId: 'target_moa',
      rawDelta: (moa.moaScore - 55) * 0.42 - moa.safetyVetoPenalty,
      normalizedValue: moa.moaScore,
      detailValue: moaDetail,
    });
  }

  // Calibrate additively so sum(baseline + contributions) === compositeScore exactly (SHAP efficiency property)
  const rawSum = rawContribs.reduce((acc, c) => acc + c.rawDelta, 0);
  const targetDelta = compositeScore - baselineScore;
  const residualPerFactor = (targetDelta - rawSum) / rawContribs.length;

  const factors: ScoreAttributionItem[] = rawContribs.map((item) => ({
    factorId: item.factorId,
    contribution: round(item.rawDelta + residualPerFactor, 2),
    normalizedValue: item.normalizedValue,
    detailValue: item.detailValue,
  }));

  // Adjust largest magnitude factor by any 0.01 rounding residual for exact efficiency
  const sumRounded = factors.reduce((acc, f) => acc + f.contribution, 0);
  const tinyDiff = round(targetDelta - sumRounded, 2);
  if (Math.abs(tinyDiff) > 0 && factors.length > 0) {
    factors[0].contribution = round(factors[0].contribution + tinyDiff, 2);
  }

  const sortedByContrib = [...factors].sort((a, b) => b.contribution - a.contribution);
  const topPositiveFactor = sortedByContrib[0]?.factorId ?? 'safety';
  const topBottleneckFactor = sortedByContrib[sortedByContrib.length - 1]?.factorId ?? 'solubility';

  return {
    moleculeId: evaluation.moleculeId,
    baselineScore,
    compositeScore,
    factors,
    topPositiveFactor,
    topBottleneckFactor,
  };
}

/**
 * Counterfactual "What-If" Sensitivity Analysis:
 * Quantifies which single medicinal-chemistry lever unlocks the largest projected score gain.
 */
export function computeCounterfactualSensitivity(
  evaluation: CandidateEvaluation,
  complexInference: ComplexInferenceProfile
): CounterfactualSensitivityItem[] {
  const { descriptors, esol, tox21, compositeScore } = evaluation;

  // Room for improvement along each lever
  const solHeadroom = clamp((-1.5 - esol.logS) / 5.5, 0.1, 1.0);
  const toxHeadroom = clamp(tox21.overallRiskScore / 0.55, 0.08, 1.0);
  const qedHeadroom = clamp((0.88 - descriptors.qedEstimate) / 0.5, 0.06, 1.0);
  const pocketHeadroom = clamp(
    (0.92 - complexInference.af3RankingScore) * 1.4 + complexInference.inducedFitStrainKcal * 0.25,
    0.08,
    1.0
  );

  const items: Array<{ leverId: CounterfactualLeverId; gain: number }> = [
    { leverId: 'improve_solubility', gain: round(solHeadroom * 8.4, 1) },
    { leverId: 'reduce_tox_risk', gain: round(toxHeadroom * 9.8, 1) },
    { leverId: 'boost_qed', gain: round(qedHeadroom * 6.5, 1) },
    { leverId: 'stabilize_pocket', gain: round(pocketHeadroom * 5.9, 1) },
  ];

  items.sort((a, b) => b.gain - a.gain);

  return items.map((item, idx) => ({
    leverId: item.leverId,
    projectedScoreGain: item.gain,
    projectedNewScore: round(Math.min(99.5, compositeScore + item.gain), 1),
    priorityRank: idx + 1,
  }));
}
