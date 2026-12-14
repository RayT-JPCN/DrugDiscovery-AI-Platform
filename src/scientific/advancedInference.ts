import { tanimotoSimilarity } from './smiles';
import { evaluateAndRankCandidates } from './predictions';
import { runMolecularDocking } from './docking';
import { computeComplexInference } from './inferenceEngine';
import {
  generateLeadOptimizationAnalogs,
  type RGroupTransformId,
} from './leadOptimization';
import type {
  CandidateEvaluation,
  CandidateInputItem,
  ProteinTarget,
  ResearchDocument,
} from './types';

const RT_298K = 0.001987204 * 298.15; // ~0.5924 kcal/mol

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round(v: number, digits = 2): number {
  const f = Math.pow(10, digits);
  return Math.round(v * f) / f;
}

// Abramowitz & Stegun standard normal CDF & PDF for Gaussian Expected Improvement (EI)
function normalPdf(z: number): number {
  return Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);
}

function normalCdf(z: number): number {
  const sign = z < 0 ? -1 : 1;
  const x = Math.abs(z) / Math.sqrt(2);
  const t = 1 / (1 + 0.3275911 * x);
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t +
      0.254829592) *
      t) *
      Math.exp(-x * x);
  return 0.5 * (1 + sign * y);
}

// ============================================================================
// 1. Adversarial Critic / Red-Team Verification & Pro/Con Evidence Matrix
// ============================================================================

export type DecisionGateLevel = 'GO' | 'CONDITIONAL_GO' | 'NO_GO';

export type ProEvidenceCode =
  | 'strong_af3_interface'
  | 'dominant_boltzmann_pose'
  | 'clean_tox_profile'
  | 'favorable_solubility'
  | 'lipinski_veber_compliant'
  | 'high_calibrated_confidence';

export type ConEvidenceCode =
  | 'ood_chemical_space'
  | 'elevated_tox_or_alerts'
  | 'poor_aqueous_solubility'
  | 'wide_conformal_uncertainty'
  | 'high_induced_fit_strain'
  | 'competing_docking_poses';

export type ContradictionCode =
  | 'high_iptm_low_ad'
  | 'strong_affinity_high_tox'
  | 'good_score_competing_poses'
  | 'covalent_selectivity_risk'
  | 'high_qed_poor_solubility'
  | 'high_strain_override';

export type VerificationGateCode =
  | 'gate_spr_itc_binding'
  | 'gate_kinetic_solubility'
  | 'gate_cyp_herg_tox'
  | 'gate_offtarget_kinome'
  | 'gate_covalent_ms_audit';

export interface RedTeamAuditReport {
  moleculeId: string;
  moleculeName: string;
  targetSymbol: string;
  decisionGate: DecisionGateLevel;
  gateScore: number;
  proEvidence: Array<{ code: ProEvidenceCode; metric: string; weight: number }>;
  conEvidence: Array<{ code: ConEvidenceCode; metric: string; severity: 'high' | 'medium' }>;
  contradictions: Array<{
    code: ContradictionCode;
    summaryMetric: string;
    severity: 'high' | 'medium';
  }>;
  verificationChecklist: VerificationGateCode[];
}

export function computeRedTeamAudit(
  evaluation: CandidateEvaluation,
  target: ProteinTarget
): RedTeamAuditReport {
  const docking = runMolecularDocking(evaluation, target);
  const complex = computeComplexInference(evaluation, target, docking);
  const { descriptors, esol, tox21, admet } = evaluation;

  const proEvidence: RedTeamAuditReport['proEvidence'] = [];
  const conEvidence: RedTeamAuditReport['conEvidence'] = [];
  const contradictions: RedTeamAuditReport['contradictions'] = [];
  const gates = new Set<VerificationGateCode>(['gate_spr_itc_binding']);

  // Supporting evidence (Pro)
  if (complex.ipTm >= 0.75) {
    proEvidence.push({
      code: 'strong_af3_interface',
      metric: `ipTM ${complex.ipTm.toFixed(3)} · AF3 ${complex.af3RankingScore.toFixed(3)}`,
      weight: 22,
    });
  }
  if (complex.topPoseDominance >= 0.65) {
    proEvidence.push({
      code: 'dominant_boltzmann_pose',
      metric: `Pose 1 P=${Math.round(complex.topPoseDominance * 100)}% · ΔG ${docking.bestAffinityKcalMol.toFixed(2)}`,
      weight: 16,
    });
  }
  if (tox21.overallRiskScore <= 0.35 && tox21.structuralAlerts.length === 0) {
    proEvidence.push({
      code: 'clean_tox_profile',
      metric: `Tox21 ${(tox21.overallRiskScore * 100).toFixed(1)}% · 0 alerts`,
      weight: 20,
    });
  }
  if (esol.logS >= -4.5) {
    proEvidence.push({
      code: 'favorable_solubility',
      metric: `LogS ${esol.logS.toFixed(2)} (${esol.solubilityMgL.toFixed(1)} mg/L)`,
      weight: 14,
    });
  }
  if (descriptors.lipinski.violations === 0 && admet.veberCompliant) {
    proEvidence.push({
      code: 'lipinski_veber_compliant',
      metric: `QED ${descriptors.qedEstimate.toFixed(2)} · MW ${descriptors.molecularWeight.toFixed(0)} Da`,
      weight: 14,
    });
  }
  if (complex.calibratedConfidencePct >= 74) {
    proEvidence.push({
      code: 'high_calibrated_confidence',
      metric: `${complex.calibratedConfidencePct}% calibrated`,
      weight: 14,
    });
  }

  // Counter-evidence / Red-Team challenges (Con)
  const isOod = esol.applicabilityDomain === '域外 (需谨慎)' || esol.nearestTanimoto < 0.25;
  if (isOod) {
    conEvidence.push({
      code: 'ood_chemical_space',
      metric: `Tanimoto ${esol.nearestTanimoto.toFixed(2)} · ${esol.applicabilityDomain}`,
      severity: 'high',
    });
    gates.add('gate_kinetic_solubility');
  }
  if (tox21.overallRiskScore >= 0.45 || tox21.structuralAlerts.length > 0) {
    conEvidence.push({
      code: 'elevated_tox_or_alerts',
      metric: `Tox21 ${(tox21.overallRiskScore * 100).toFixed(1)}% · ${tox21.structuralAlerts.length} alert(s)`,
      severity: tox21.overallRiskScore >= 0.6 || tox21.structuralAlerts.length >= 2 ? 'high' : 'medium',
    });
    gates.add('gate_cyp_herg_tox');
  }
  if (esol.logS <= -5.2) {
    conEvidence.push({
      code: 'poor_aqueous_solubility',
      metric: `LogS ${esol.logS.toFixed(2)} · 90% CI [${complex.conformalLogS90[0].toFixed(2)}, ${complex.conformalLogS90[1].toFixed(2)}]`,
      severity: esol.logS <= -6.2 ? 'high' : 'medium',
    });
    gates.add('gate_kinetic_solubility');
  }
  const affinitySpan = round(complex.conformalAffinity90[1] - complex.conformalAffinity90[0], 2);
  if (affinitySpan >= 2.2) {
    conEvidence.push({
      code: 'wide_conformal_uncertainty',
      metric: `ΔG 90% CI span ${affinitySpan.toFixed(2)} kcal/mol`,
      severity: affinitySpan >= 2.8 ? 'high' : 'medium',
    });
  }
  if (complex.inducedFitStrainKcal >= 1.25) {
    conEvidence.push({
      code: 'high_induced_fit_strain',
      metric: `+${complex.inducedFitStrainKcal.toFixed(2)} kcal/mol strain · fill ${Math.round(complex.pocketFillRatio * 100)}%`,
      severity: complex.inducedFitStrainKcal >= 1.65 ? 'high' : 'medium',
    });
  }
  if (complex.topPoseDominance < 0.65) {
    conEvidence.push({
      code: 'competing_docking_poses',
      metric: `Pose 1 P=${Math.round(complex.topPoseDominance * 100)}%`,
      severity: 'medium',
    });
  }

  // Cross-model contradictions detected by Red-Team Critic
  if (complex.ipTm >= 0.75 && isOod) {
    contradictions.push({
      code: 'high_iptm_low_ad',
      summaryMetric: `ipTM ${complex.ipTm.toFixed(2)} vs Tanimoto ${esol.nearestTanimoto.toFixed(2)}`,
      severity: 'high',
    });
  }
  if (docking.bestAffinityKcalMol <= -8.5 && (tox21.overallRiskScore >= 0.45 || tox21.structuralAlerts.length > 0)) {
    contradictions.push({
      code: 'strong_affinity_high_tox',
      summaryMetric: `ΔG ${docking.bestAffinityKcalMol.toFixed(2)} vs Tox21 ${(tox21.overallRiskScore * 100).toFixed(0)}%`,
      severity: 'high',
    });
    gates.add('gate_offtarget_kinome');
  }
  if (evaluation.compositeScore >= 58 && complex.topPoseDominance < 0.65) {
    contradictions.push({
      code: 'good_score_competing_poses',
      summaryMetric: `Score ${evaluation.compositeScore.toFixed(1)} vs Pose 1 ${Math.round(complex.topPoseDominance * 100)}%`,
      severity: 'medium',
    });
  }
  if (docking.hasCovalentWarhead) {
    contradictions.push({
      code: 'covalent_selectivity_risk',
      summaryMetric: `Covalent warhead · Tox21 ${(tox21.overallRiskScore * 100).toFixed(0)}%`,
      severity: 'high',
    });
    gates.add('gate_covalent_ms_audit');
    gates.add('gate_offtarget_kinome');
  }
  if (descriptors.qedEstimate >= 0.62 && esol.logS <= -5.2) {
    contradictions.push({
      code: 'high_qed_poor_solubility',
      summaryMetric: `QED ${descriptors.qedEstimate.toFixed(2)} vs LogS ${esol.logS.toFixed(2)}`,
      severity: 'medium',
    });
  }
  if (complex.inducedFitStrainKcal >= 1.35 && docking.bestAffinityKcalMol <= -8.0) {
    contradictions.push({
      code: 'high_strain_override',
      summaryMetric: `Raw ΔG ${docking.bestAffinityKcalMol.toFixed(2)} → Eff ${complex.effectiveAffinityKcal.toFixed(2)}`,
      severity: 'medium',
    });
  }

  // Compute Gate Score & GO / CONDITIONAL_GO / NO_GO decision
  const highCons = conEvidence.filter((c) => c.severity === 'high').length;
  const highContradictions = contradictions.filter((c) => c.severity === 'high').length;
  const rawGate =
    evaluation.compositeScore * 0.52 +
    complex.calibratedConfidencePct * 0.38 +
    complex.af3RankingScore * 18 -
    highCons * 9 -
    highContradictions * 6 -
    (conEvidence.length - highCons) * 3;
  const gateScore = Math.round(clamp(rawGate, 12, 98));

  let decisionGate: DecisionGateLevel = 'CONDITIONAL_GO';
  if (
    gateScore >= 70 &&
    highCons === 0 &&
    tox21.overallRiskScore < 0.45 &&
    evaluation.compositeScore >= 60
  ) {
    decisionGate = 'GO';
  } else if (
    gateScore < 48 ||
    tox21.overallRiskScore >= 0.68 ||
    evaluation.compositeScore < 42
  ) {
    decisionGate = 'NO_GO';
  }

  return {
    moleculeId: evaluation.moleculeId,
    moleculeName: evaluation.name,
    targetSymbol: target.symbol,
    decisionGate,
    gateScore,
    proEvidence,
    conEvidence,
    contradictions,
    verificationChecklist: Array.from(gates),
  };
}

// ============================================================================
// 2. Bayesian Active Learning & Expected Information Gain (EI / UCB)
// ============================================================================

export type ActiveLearningAction = 'EXPLOIT' | 'EXPLORE' | 'DEFER';

export interface ActiveLearningCandidate {
  moleculeId: string;
  moleculeName: string;
  compositeScore: number;
  predictiveSigma: number;
  expectedImprovement: number;
  ucbScore: number;
  structuralNovelty: number;
  informationGainScore: number;
  action: ActiveLearningAction;
  calibratedConfidencePct: number;
  conformalAffinitySpan: number;
}

export interface ActiveLearningPlan {
  targetSymbol: string;
  incumbentScore: number;
  kappa: number;
  candidates: ActiveLearningCandidate[];
  recommendedWaveIds: string[];
  expectedUncertaintyDropPct: number;
}

export function computeActiveLearningPlan(
  evaluations: CandidateEvaluation[],
  target: ProteinTarget
): ActiveLearningPlan {
  const kappa = 1.65;
  if (evaluations.length === 0) {
    return {
      targetSymbol: target.symbol,
      incumbentScore: 0,
      kappa,
      candidates: [],
      recommendedWaveIds: [],
      expectedUncertaintyDropPct: 0,
    };
  }

  const maxScore = Math.max(...evaluations.map((e) => e.compositeScore));
  // Reference threshold slightly below current top score so high-uncertainty challengers register meaningful EI
  const incumbentThreshold = round(maxScore - 3.5, 2);

  const items: ActiveLearningCandidate[] = evaluations.map((ev, idx) => {
    const docking = runMolecularDocking(ev, target);
    const complex = computeComplexInference(ev, target, docking);

    // Structural novelty relative to peers in the batch using Morgan fingerprints
    const peerSims: number[] = [];
    for (let j = 0; j < evaluations.length; j++) {
      if (j === idx) continue;
      peerSims.push(
        tanimotoSimilarity(ev.descriptors.morganOnBits, evaluations[j].descriptors.morganOnBits)
      );
    }
    peerSims.sort((a, b) => b - a);
    const meanNearestPeer =
      peerSims.length > 0
        ? peerSims.slice(0, 2).reduce((acc, v) => acc + v, 0) / Math.min(2, peerSims.length)
        : 0.25;
    const structuralNovelty = round(clamp(1 - meanNearestPeer, 0.08, 0.96), 2);

    // Predictive sigma in composite-score units derived from conformal intervals + AD uncertainty
    const affinitySpan = round(complex.conformalAffinity90[1] - complex.conformalAffinity90[0], 2);
    const logSSpan = round(complex.conformalLogS90[1] - complex.conformalLogS90[0], 2);
    const adDispersion =
      ev.esol.applicabilityDomain === '域外 (需谨慎)'
        ? 6.8
        : ev.esol.applicabilityDomain === '边界 (中置信)'
          ? 4.1
          : 2.0;
    const predictiveSigma = round(
      clamp(affinitySpan * 2.2 + logSSpan * 1.4 + adDispersion, 2.5, 19.5),
      2
    );

    // Exact Gaussian Expected Improvement: EI = (mu - f*) * Phi(z) + sigma * phi(z)
    const mu = ev.compositeScore;
    const z = (mu - incumbentThreshold) / predictiveSigma;
    const eiRaw = Math.max(0, (mu - incumbentThreshold) * normalCdf(z) + predictiveSigma * normalPdf(z));
    const expectedImprovement = round(eiRaw, 2);
    const ucbScore = round(clamp(mu + kappa * predictiveSigma, 0, 115), 1);

    // Information gain combines predictive variance, structural novelty, and boundary proximity
    const boundaryProximity = Math.exp(-Math.pow((mu - incumbentThreshold) / 14, 2));
    const informationGainScore = Math.round(
      clamp(
        predictiveSigma * 3.1 + structuralNovelty * 28 + boundaryProximity * 18,
        15,
        98
      )
    );

    return {
      moleculeId: ev.moleculeId,
      moleculeName: ev.name,
      compositeScore: ev.compositeScore,
      predictiveSigma,
      expectedImprovement,
      ucbScore,
      structuralNovelty,
      informationGainScore,
      action: 'DEFER' as ActiveLearningAction,
      calibratedConfidencePct: complex.calibratedConfidencePct,
      conformalAffinitySpan: affinitySpan,
    };
  });

  // Assign EXPLOIT (highest score lead), EXPLORE (highest info-gain / EI non-incumbent), and DEFER
  const byScore = [...items].sort((a, b) => b.compositeScore - a.compositeScore);
  const topExploit = byScore[0];
  if (topExploit) topExploit.action = 'EXPLOIT';

  const remaining = items.filter((it) => it.moleculeId !== topExploit?.moleculeId);
  const byExploreUtility = [...remaining].sort(
    (a, b) =>
      b.informationGainScore * 0.6 +
      b.expectedImprovement * 3.2 -
      (a.informationGainScore * 0.6 + a.expectedImprovement * 3.2)
  );
  const exploreSlots = Math.min(2, Math.max(1, Math.floor(items.length / 2)));
  for (let i = 0; i < Math.min(exploreSlots, byExploreUtility.length); i++) {
    const candidate = byExploreUtility[i];
    // If candidate is also very strong and confident, mark EXPLOIT; otherwise EXPLORE
    if (candidate.compositeScore >= maxScore - 3.5 && candidate.calibratedConfidencePct >= 75) {
      candidate.action = 'EXPLOIT';
    } else {
      candidate.action = 'EXPLORE';
    }
  }

  // Sort final output by UCB descending (acquisition ranking)
  const ranked = [...items].sort((a, b) => b.ucbScore - a.ucbScore);

  const recommendedWaveIds: string[] = [];
  if (topExploit) recommendedWaveIds.push(topExploit.moleculeId);
  for (const cand of byExploreUtility) {
    if (recommendedWaveIds.length >= Math.min(3, items.length)) break;
    if (!recommendedWaveIds.includes(cand.moleculeId)) {
      recommendedWaveIds.push(cand.moleculeId);
    }
  }

  const waveItems = items.filter((it) => recommendedWaveIds.includes(it.moleculeId));
  const avgWaveInfo =
    waveItems.length > 0
      ? waveItems.reduce((acc, it) => acc + it.informationGainScore, 0) / waveItems.length
      : 0;
  const expectedUncertaintyDropPct = Math.round(clamp(avgWaveInfo * 0.56, 18, 58));

  return {
    targetSymbol: target.symbol,
    incumbentScore: round(maxScore, 1),
    kappa,
    candidates: ranked,
    recommendedWaveIds,
    expectedUncertaintyDropPct,
  };
}

// ============================================================================
// 3. Target Pocket Mutational Resistance Inference (ΔΔG_mut & Ki Fold Shift)
// ============================================================================

export type MutationMechanism =
  | 'steric_gatekeeper'
  | 'covalent_anchor_loss'
  | 'hbond_loss'
  | 'allosteric_shift'
  | 'hydrophobic_collapse';

export type ResistanceStatus = 'RESILIENT' | 'MODERATE_SHIFT' | 'RESISTANT_LOSS';

export interface TargetMutationSpec {
  mutationId: string;
  label: string;
  mechanism: MutationMechanism;
  clinicalContext: { zh: string; ja: string; en: string };
  baseStericShift: number; // kcal/mol baseline steric clash for bulky scaffolds
  baseHbondPenalty: number; // kcal/mol penalty proportional to HBD/HBA dependence
  baseCovalentPenalty: number; // extra kcal/mol loss if molecule relies on covalent warhead
  plddtDelta: number; // pocket pLDDT shift under mutation
}

const TARGET_MUTATION_CATALOG: Record<string, TargetMutationSpec[]> = {
  'TARGET-GCK': [
    {
      mutationId: 'GCK-V62M',
      label: 'V62M (Allosteric Hinge)',
      mechanism: 'allosteric_shift',
      clinicalContext: {
        zh: 'GCK 变构铰链区激活/调节位点突变，改变闭态构象平衡与激活剂响应',
        ja: 'GCK アロステリックヒンジ変異。閉構造平衡と活性化剤応答に影響',
        en: 'Allosteric hinge mutation altering closed-state equilibrium and GKA sensitivity',
      },
      baseStericShift: 0.72,
      baseHbondPenalty: 0.35,
      baseCovalentPenalty: 0,
      plddtDelta: -3.2,
    },
    {
      mutationId: 'GCK-G72R',
      label: 'G72R (MODY2 Pocket Wall)',
      mechanism: 'steric_gatekeeper',
      clinicalContext: {
        zh: 'MODY2 热点位点突变，引入大体积带正电侧链造成变构口袋空间位阻',
        ja: 'MODY2 ホットスポット変異。嵩高い陽電荷側鎖がポケット立体障害を誘発',
        en: 'MODY2 pocket wall substitution introducing bulky positively charged steric clash',
      },
      baseStericShift: 1.48,
      baseHbondPenalty: 0.48,
      baseCovalentPenalty: 0,
      plddtDelta: -6.5,
    },
    {
      mutationId: 'GCK-A456V',
      label: 'A456V (Alpha-13 Helix)',
      mechanism: 'hydrophobic_collapse',
      clinicalContext: {
        zh: 'C 端 α13 螺旋界面疏水重排，影响疏水尾链贴合与诱导契合张力',
        ja: 'C 末端 α13 ヘリックス界面の疎水再配列により誘導適合歪みが変化',
        en: 'C-terminal α13 helix hydrophobic shift modulating induced-fit packing',
      },
      baseStericShift: 0.55,
      baseHbondPenalty: 0.22,
      baseCovalentPenalty: 0,
      plddtDelta: -2.4,
    },
  ],
  'TARGET-EGFR': [
    {
      mutationId: 'EGFR-T790M',
      label: 'T790M (Gatekeeper)',
      mechanism: 'steric_gatekeeper',
      clinicalContext: {
        zh: '经典 NSCLC 守门残基突变，增大 ATP 亲和力并阻挡第一代可逆 TKI 进入深口袋',
        ja: '代表的なゲートキーパー耐性変異。第一世代可逆 TKI の結合を立体阻害',
        en: 'Classic gatekeeper resistance mutation sterically blocking 1st-gen reversible TKIs',
      },
      baseStericShift: 1.75,
      baseHbondPenalty: 0.45,
      baseCovalentPenalty: -0.55, // 3rd-gen covalent scaffolds are designed to tolerate T790M
      plddtDelta: -4.1,
    },
    {
      mutationId: 'EGFR-C797S',
      label: 'C797S (Covalent Anchor)',
      mechanism: 'covalent_anchor_loss',
      clinicalContext: {
        zh: '第三代不可逆抑制剂（如奥希替尼）核心耐药突变，彻底破坏 Cys797 共价键锚点',
        ja: '第三世代共有結合阻害剤（オシメルチニブ等）の主要耐性変異。共有結合点を喪失',
        en: 'Primary 3rd-gen resistance mutation abolishing the Cys797 Michael-acceptor covalent bond',
      },
      baseStericShift: 0.35,
      baseHbondPenalty: 0.32,
      baseCovalentPenalty: 2.65,
      plddtDelta: -2.8,
    },
    {
      mutationId: 'EGFR-L858R',
      label: 'L858R (Activation Loop)',
      mechanism: 'allosteric_shift',
      clinicalContext: {
        zh: '激酶激活环致敏突变，稳定活性构象并对多数喹唑啉/嘧啶骨架保持良好结合',
        ja: 'キナーゼ活性化ループ感受性変異。多くの骨格に対して結合親和性を維持',
        en: 'Sensitizing activation-loop mutation stabilizing catalytic pocket conformation',
      },
      baseStericShift: -0.22,
      baseHbondPenalty: 0.1,
      baseCovalentPenalty: -0.15,
      plddtDelta: -1.5,
    },
  ],
  'TARGET-BRAF': [
    {
      mutationId: 'BRAF-L505H',
      label: 'L505H (αC-Helix Resistance)',
      mechanism: 'steric_gatekeeper',
      clinicalContext: {
        zh: 'αC 螺旋区获得性耐药突变，压缩疏水后袋并削弱维莫非尼类磺酰胺锚定',
        ja: 'αC ヘリックス耐性変異。疎水バックポケットを狭めスルホンアミド結合を弱化',
        en: 'Acquired αC-helix resistance mutation narrowing the hydrophobic back pocket',
      },
      baseStericShift: 1.42,
      baseHbondPenalty: 0.52,
      baseCovalentPenalty: 0,
      plddtDelta: -5.0,
    },
    {
      mutationId: 'BRAF-T529I',
      label: 'T529I (Gatekeeper)',
      mechanism: 'steric_gatekeeper',
      clinicalContext: {
        zh: 'BRAF 守门残基突变，引发疏水空间冲突并破坏关键氢键网络',
        ja: 'BRAF ゲートキーパー変異。立体衝突と水素結合ネットワークの破綻を誘発',
        en: 'Gatekeeper substitution creating steric clash and disrupting hinge H-bonding',
      },
      baseStericShift: 1.68,
      baseHbondPenalty: 0.62,
      baseCovalentPenalty: 0,
      plddtDelta: -4.4,
    },
  ],
  'TARGET-KRAS': [
    {
      mutationId: 'KRAS-Y96D',
      label: 'Y96D (Switch-II Pocket)',
      mechanism: 'hbond_loss',
      clinicalContext: {
        zh: 'Switch-II 口袋关键耐药突变，破坏 Tyr96 芳香堆积与氢键稳定性',
        ja: 'Switch-II ポケット主要耐性変異。芳香族スタッキングと水素結合を損なう',
        en: 'Switch-II pocket resistance mutation disrupting Tyr96 π-stacking and H-bonding',
      },
      baseStericShift: 0.95,
      baseHbondPenalty: 1.15,
      baseCovalentPenalty: 0.45,
      plddtDelta: -7.2,
    },
    {
      mutationId: 'KRAS-R68S',
      label: 'R68S (Switch-II Rim)',
      mechanism: 'allosteric_shift',
      clinicalContext: {
        zh: 'Switch-II 边缘构象重排突变，增加口袋柔性并降低配体占据稳定性',
        ja: 'Switch-II 縁部変異。ポケット柔軟性が増大し配位子の安定性を低下',
        en: 'Switch-II rim mutation increasing loop flexibility and reducing occupancy',
      },
      baseStericShift: 0.78,
      baseHbondPenalty: 0.72,
      baseCovalentPenalty: 0.25,
      plddtDelta: -6.1,
    },
  ],
  'TARGET-MPRO': [
    {
      mutationId: 'MPRO-E166V',
      label: 'E166V (S1 Pocket Anchor)',
      mechanism: 'hbond_loss',
      clinicalContext: {
        zh: 'Nirmatrelvir 临床高耐药突变，破坏 S1 亚口袋关键骨架/侧链氢键',
        ja: 'ニルマトレルビル主要耐性変異。S1 ポケットの重要水素結合を喪失',
        en: 'Major Nirmatrelvir resistance mutation abolishing key S1 pocket H-bonds',
      },
      baseStericShift: 1.05,
      baseHbondPenalty: 1.38,
      baseCovalentPenalty: 0.35,
      plddtDelta: -4.8,
    },
    {
      mutationId: 'MPRO-S144A',
      label: 'S144A (Oxyanion Hole)',
      mechanism: 'covalent_anchor_loss',
      clinicalContext: {
        zh: '氧阴离子洞附近突变，削弱共价/半缩硫醛过渡态稳定化作用',
        ja: 'オキシアニオンホール近傍変異。共有結合遷移状態の安定化を低下',
        en: 'Oxyanion-hole mutation destabilizing covalent transition-state adducts',
      },
      baseStericShift: 0.58,
      baseHbondPenalty: 0.65,
      baseCovalentPenalty: 1.35,
      plddtDelta: -3.5,
    },
  ],
  'TARGET-PPARG': [
    {
      mutationId: 'PPARG-P12A',
      label: 'P12A (GWAS Variant)',
      mechanism: 'allosteric_shift',
      clinicalContext: {
        zh: '遗传性 2 型糖尿病 GWAS 经典多态性位点，轻微调制配体结合域转录活性',
        ja: '2 型糖尿病 GWAS 多型。リガンド結合ドメインの転写活性を微調整',
        en: 'Classic T2DM GWAS polymorphism subtly modulating LBD co-activator coupling',
      },
      baseStericShift: 0.28,
      baseHbondPenalty: 0.22,
      baseCovalentPenalty: 0,
      plddtDelta: -1.8,
    },
    {
      mutationId: 'PPARG-R288H',
      label: 'R288H (Helix-3 Pocket)',
      mechanism: 'hbond_loss',
      clinicalContext: {
        zh: 'LBD Helix-3 极性口袋突变，显著削弱酸性/噻唑烷二酮头基静电氢键',
        ja: 'LBD Helix-3 変異。酸性/TZD ヘッド基の静電・水素結合を大幅に弱化',
        en: 'LBD Helix-3 mutation weakening polar/TZD headgroup hydrogen bonding',
      },
      baseStericShift: 0.85,
      baseHbondPenalty: 1.22,
      baseCovalentPenalty: 0,
      plddtDelta: -5.2,
    },
  ],
  'TARGET-GLP1R': [
    {
      mutationId: 'GLP1R-W33S',
      label: 'W33S (ECD Lid)',
      mechanism: 'hydrophobic_collapse',
      clinicalContext: {
        zh: '胞外域 Trp33 关键门控突变，直接影响非肽类口服小分子激动剂（如 Danuglipron）结合',
        ja: '細胞外ドメイン Trp33 変異。非ペプチド経口作動薬の結合に大きく影響',
        en: 'Critical ECD Trp33 lid mutation strongly impacting non-peptide oral agonists',
      },
      baseStericShift: 1.32,
      baseHbondPenalty: 0.78,
      baseCovalentPenalty: 0,
      plddtDelta: -6.4,
    },
    {
      mutationId: 'GLP1R-R190A',
      label: 'R190A (TM2 Polar Core)',
      mechanism: 'hbond_loss',
      clinicalContext: {
        zh: '跨膜区 TM2 极性锚点缺失，削弱小分子羧酸/杂环极性接触',
        ja: '膜貫通 TM2 極性アンカー変異。極性接触の安定性を低下',
        en: 'Transmembrane TM2 polar core mutation weakening carboxylic/polar contacts',
      },
      baseStericShift: 0.64,
      baseHbondPenalty: 1.15,
      baseCovalentPenalty: 0,
      plddtDelta: -4.9,
    },
  ],
};

function getMutationsForTarget(target: ProteinTarget): TargetMutationSpec[] {
  if (TARGET_MUTATION_CATALOG[target.targetId]) {
    return TARGET_MUTATION_CATALOG[target.targetId];
  }
  return [
    {
      mutationId: `${target.symbol}-GK`,
      label: `${target.symbol} Gatekeeper (Steric)`,
      mechanism: 'steric_gatekeeper',
      clinicalContext: {
        zh: '结合口袋守门位点大体积残基替换模拟，评估高填充配体的空间耐受性',
        ja: '結合ポケットのゲートキーパー立体障害シミュレーション',
        en: 'Simulated bulky gatekeeper substitution probing steric clash tolerance',
      },
      baseStericShift: 1.35,
      baseHbondPenalty: 0.45,
      baseCovalentPenalty: 0,
      plddtDelta: -4.5,
    },
    {
      mutationId: `${target.symbol}-HB`,
      label: `${target.symbol} Hinge H-Bond Loss`,
      mechanism: 'hbond_loss',
      clinicalContext: {
        zh: '铰链区关键氢键残基丙氨酸扫描突变，检验氢键网络冗余度',
        ja: 'ヒンジ水素結合残基のアラニンスキャン変異シミュレーション',
        en: 'Alanine-scan hinge mutation probing H-bond network redundancy',
      },
      baseStericShift: 0.55,
      baseHbondPenalty: 1.05,
      baseCovalentPenalty: 0.5,
      plddtDelta: -3.8,
    },
  ];
}

export interface MutationCellResult {
  mutationId: string;
  mutationLabel: string;
  wtAffinityKcal: number;
  mutAffinityKcal: number;
  deltaDeltaGKcal: number;
  kiFoldChange: number;
  deltaIpTm: number;
  status: ResistanceStatus;
}

export interface CandidateMutationalProfile {
  moleculeId: string;
  moleculeName: string;
  wtAffinityKcal: number;
  robustnessScore: number; // 0..100 (higher = more mutation-resilient)
  cells: MutationCellResult[];
}

export interface MutationalResistanceProfile {
  targetSymbol: string;
  mutations: TargetMutationSpec[];
  candidates: CandidateMutationalProfile[];
  mostResilientMoleculeId: string | null;
}

export function computeMutationalResistance(
  evaluations: CandidateEvaluation[],
  target: ProteinTarget
): MutationalResistanceProfile {
  const mutations = getMutationsForTarget(target);

  const candidates: CandidateMutationalProfile[] = evaluations.map((ev) => {
    const docking = runMolecularDocking(ev, target);
    const complex = computeComplexInference(ev, target, docking);
    const { descriptors } = ev;

    // Steric sensitivity rises when pocket fill ratio or MW is high
    const stericFactor = clamp((complex.pocketFillRatio - 0.55) * 1.45 + (descriptors.molecularWeight - 340) / 380, 0.35, 1.65);
    // H-bond dependency rises with polar contact count
    const topPoseHbonds = docking.poses[0]?.hBondCount ?? 2;
    const hbondFactor = clamp((topPoseHbonds + descriptors.hBondDonors * 0.4) / 4.2, 0.35, 1.55);

    const cells: MutationCellResult[] = mutations.map((mut) => {
      const stericTerm = mut.baseStericShift * stericFactor;
      const hbondTerm = mut.baseHbondPenalty * hbondFactor;
      const covalentTerm = docking.hasCovalentWarhead ? mut.baseCovalentPenalty : 0;

      // Aromatic flexibility cushions slight allosteric shifts
      const flexibilityRelief = descriptors.rotatableBonds >= 5 && mut.mechanism === 'allosteric_shift' ? -0.18 : 0;

      const deltaDeltaGKcal = round(
        clamp(stericTerm + hbondTerm + covalentTerm + flexibilityRelief, -1.2, 4.2),
        2
      );
      const mutAffinityKcal = round(
        clamp(docking.bestAffinityKcalMol + deltaDeltaGKcal, -13.2, -3.5),
        2
      );
      const kiFoldChange = round(clamp(Math.exp(deltaDeltaGKcal / RT_298K), 0.15, 999), 1);
      const deltaIpTm = round(
        clamp(-Math.max(0, deltaDeltaGKcal) * 0.068 + mut.plddtDelta * 0.008, -0.35, 0.05),
        3
      );

      const status: ResistanceStatus =
        kiFoldChange <= 3.0
          ? 'RESILIENT'
          : kiFoldChange <= 15.0
            ? 'MODERATE_SHIFT'
            : 'RESISTANT_LOSS';

      return {
        mutationId: mut.mutationId,
        mutationLabel: mut.label,
        wtAffinityKcal: docking.bestAffinityKcalMol,
        mutAffinityKcal,
        deltaDeltaGKcal,
        kiFoldChange,
        deltaIpTm,
        status,
      };
    });

    const meanLoss =
      cells.length > 0
        ? cells.reduce((acc, c) => acc + Math.max(0, c.deltaDeltaGKcal), 0) / cells.length
        : 0;
    const worstLoss =
      cells.length > 0 ? Math.max(...cells.map((c) => Math.max(0, c.deltaDeltaGKcal))) : 0;

    const robustnessScore = Math.round(clamp(100 - meanLoss * 24 - worstLoss * 12, 10, 98));

    return {
      moleculeId: ev.moleculeId,
      moleculeName: ev.name,
      wtAffinityKcal: docking.bestAffinityKcalMol,
      robustnessScore,
      cells,
    };
  });

  const sortedByRobustness = [...candidates].sort((a, b) => b.robustnessScore - a.robustnessScore);

  return {
    targetSymbol: target.symbol,
    mutations,
    candidates,
    mostResilientMoleculeId: sortedByRobustness[0]?.moleculeId ?? null,
  };
}

// ============================================================================
// 4. Multi-Step Beam-Search Lead Optimization (Parent -> Gen 1 -> Gen 2)
// ============================================================================

export interface BeamSearchTrajectory {
  id: string;
  gen1TransformId: RGroupTransformId;
  gen2TransformId: RGroupTransformId;
  gen1Name: string;
  gen2Name: string;
  gen1Smiles: string;
  gen2Smiles: string;
  gen1Score: number;
  gen2Score: number;
  deltaScore: number;
  deltaLogS: number;
  deltaToxRisk: number;
  deltaDockingKcal: number;
  deltaIpTm: number;
  gen2Mw: number;
  gen2LogS: number;
  gen2Qed: number;
  gen2ToxRisk: number;
  gen2DockingKcal: number;
  gen2IpTm: number;
  lipinskiViolations: number;
  improvedCount: number;
}

export interface BeamSearchOptimizationResult {
  parentName: string;
  parentSmiles: string;
  parentScore: number;
  parentLogS: number;
  parentToxRisk: number;
  parentDockingKcal: number;
  parentIpTm: number;
  exploredNodes: number;
  beamWidth: number;
  trajectories: BeamSearchTrajectory[];
}

export function runBeamSearchOptimization(
  parentSmiles: string,
  parentName: string,
  target: ProteinTarget,
  corpus: ResearchDocument[] = [],
  beamWidth = 3
): BeamSearchOptimizationResult | null {
  const gen1Res = generateLeadOptimizationAnalogs(parentSmiles, parentName, target, corpus);
  if (!gen1Res || gen1Res.analogs.length === 0) return null;

  // Evaluate parent complex inference for baseline ipTM
  const { evaluations: parentEvalList } = evaluateAndRankCandidates(
    [{ id: 'PARENT', name: parentName, smiles: gen1Res.parentSmiles }],
    target,
    corpus
  );
  const parentEval = parentEvalList[0];
  if (!parentEval) return null;
  const parentComplex = computeComplexInference(parentEval, target);

  // Select top diverse Gen 1 beams (filtering severe Lipinski regressions)
  const parentLipinski = parentEval.descriptors.lipinski.violations;
  const viableGen1 = gen1Res.analogs
    .filter((a) => a.lipinskiViolations <= Math.max(2, parentLipinski + 1))
    .sort((a, b) => {
      const scoreA = a.compositeScore - a.dockingKcal * 1.6 + a.improvedMetrics * 1.2;
      const scoreB = b.compositeScore - b.dockingKcal * 1.6 + b.improvedMetrics * 1.2;
      return scoreB - scoreA;
    })
    .slice(0, clamp(beamWidth, 1, 4));

  // Expand each Gen 1 beam into Gen 2 complementary edits
  const seenSmiles = new Set<string>([
    gen1Res.parentSmiles,
    ...gen1Res.analogs.map((a) => a.smiles),
  ]);
  let exploredNodes = gen1Res.analogs.length;

  interface RawGen2Candidate {
    id: string;
    gen1TransformId: RGroupTransformId;
    gen2TransformId: RGroupTransformId;
    gen1Name: string;
    gen2Name: string;
    gen1Smiles: string;
    gen2Smiles: string;
    gen1Score: number;
  }

  const rawGen2: RawGen2Candidate[] = [];
  for (const g1 of viableGen1) {
    const g2Res = generateLeadOptimizationAnalogs(g1.smiles, g1.name, target, corpus);
    if (!g2Res) continue;
    exploredNodes += g2Res.analogs.length;

    for (const g2 of g2Res.analogs) {
      // Avoid applying the exact same transform twice in a row
      if (g2.transformId === g1.transformId) continue;
      if (seenSmiles.has(g2.smiles)) continue;
      if (g2.lipinskiViolations > Math.max(2, parentLipinski + 1)) continue;
      seenSmiles.add(g2.smiles);

      rawGen2.push({
        id: `BEAM-${rawGen2.length + 1}`,
        gen1TransformId: g1.transformId,
        gen2TransformId: g2.transformId,
        gen1Name: g1.name,
        gen2Name: `${parentName} [G1→G2]`,
        gen1Smiles: g1.smiles,
        gen2Smiles: g2.smiles,
        gen1Score: g1.compositeScore,
      });
    }
  }

  if (rawGen2.length === 0) {
    return {
      parentName,
      parentSmiles: gen1Res.parentSmiles,
      parentScore: gen1Res.parentCompositeScore,
      parentLogS: gen1Res.parentLogS,
      parentToxRisk: gen1Res.parentToxRisk,
      parentDockingKcal: gen1Res.parentDockingKcal,
      parentIpTm: parentComplex.ipTm,
      exploredNodes,
      beamWidth,
      trajectories: [],
    };
  }

  // Evaluate top 14 Gen 2 candidates in a single batch
  const batchInputs: CandidateInputItem[] = rawGen2.slice(0, 14).map((item) => ({
    id: item.id,
    name: item.gen2Name,
    smiles: item.gen2Smiles,
  }));
  const { evaluations: gen2Evals } = evaluateAndRankCandidates(batchInputs, target, corpus);
  const evalMap = new Map(gen2Evals.map((e) => [e.moleculeId, e]));

  const trajectories: BeamSearchTrajectory[] = [];
  for (const item of rawGen2.slice(0, 14)) {
    const ev = evalMap.get(item.id);
    if (!ev) continue;
    const dock = runMolecularDocking(ev, target);
    const complex = computeComplexInference(ev, target, dock);

    const deltaScore = round(ev.compositeScore - gen1Res.parentCompositeScore, 1);
    const deltaLogS = round(ev.esol.logS - gen1Res.parentLogS, 2);
    const deltaToxRisk = round(ev.tox21.overallRiskScore - gen1Res.parentToxRisk, 3);
    const deltaDockingKcal = round(dock.bestAffinityKcalMol - gen1Res.parentDockingKcal, 2);
    const deltaIpTm = round(complex.ipTm - parentComplex.ipTm, 3);

    let improvedCount = 0;
    if (deltaScore > 0) improvedCount += 1;
    if (deltaLogS > 0.05) improvedCount += 1;
    if (deltaToxRisk < -0.005) improvedCount += 1;
    if (deltaDockingKcal < -0.05) improvedCount += 1;
    if (deltaIpTm > 0.005) improvedCount += 1;

    trajectories.push({
      id: item.id,
      gen1TransformId: item.gen1TransformId,
      gen2TransformId: item.gen2TransformId,
      gen1Name: item.gen1Name,
      gen2Name: `${parentName} · ${item.gen1TransformId} → ${item.gen2TransformId}`,
      gen1Smiles: item.gen1Smiles,
      gen2Smiles: ev.smiles,
      gen1Score: item.gen1Score,
      gen2Score: ev.compositeScore,
      deltaScore,
      deltaLogS,
      deltaToxRisk,
      deltaDockingKcal,
      deltaIpTm,
      gen2Mw: ev.descriptors.molecularWeight,
      gen2LogS: ev.esol.logS,
      gen2Qed: ev.descriptors.qedEstimate,
      gen2ToxRisk: ev.tox21.overallRiskScore,
      gen2DockingKcal: dock.bestAffinityKcalMol,
      gen2IpTm: complex.ipTm,
      lipinskiViolations: ev.descriptors.lipinski.violations,
      improvedCount,
    });
  }

  trajectories.sort(
    (a, b) =>
      b.deltaScore * 2.2 -
      b.deltaDockingKcal * 2.5 +
      b.improvedCount * 1.8 -
      (a.deltaScore * 2.2 - a.deltaDockingKcal * 2.5 + a.improvedCount * 1.8)
  );

  return {
    parentName,
    parentSmiles: gen1Res.parentSmiles,
    parentScore: gen1Res.parentCompositeScore,
    parentLogS: gen1Res.parentLogS,
    parentToxRisk: gen1Res.parentToxRisk,
    parentDockingKcal: gen1Res.parentDockingKcal,
    parentIpTm: parentComplex.ipTm,
    exploredNodes,
    beamWidth,
    trajectories: trajectories.slice(0, 6),
  };
}
