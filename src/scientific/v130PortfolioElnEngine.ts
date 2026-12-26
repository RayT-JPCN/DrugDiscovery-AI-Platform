import { runMolecularDocking, type DockingSimulationResult } from './docking';
import {
  computeDualLigandOverlayMetrics,
  extract3DPharmacophoreFeatures,
  type DualLigandOverlayMetrics,
  type PharmacophoreFeature3D,
} from './v117Engine';
import { computeSynthesisAndPains, type WetLabMeasurement } from './dmtaEngine';
import type { SavedResearchRun } from './historyService';
import type { WetLabExperimentDesignPlan } from './v129ReliabilityEngine';
import type { CandidateEvaluation, ProteinTarget, ResearchProjectRun } from './types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round(v: number, digits = 2): number {
  const f = 10 ** digits;
  return Math.round(v * f) / f;
}

function csvSafeCell(raw: string | number | null | undefined): string {
  const str = String(raw ?? '');
  const guarded = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${guarded.replace(/"/g, '""')}"`;
}

// ============================================================================
// 1. Multi-Ligand 3D Co-Pose & Pharmacophore Alignment Engine
// ============================================================================

export interface LigandPharmacophoreSummary {
  moleculeId: string;
  moleculeName: string;
  role: 'PRIMARY' | 'OVERLAY_1' | 'OVERLAY_2';
  colorHex: string;
  colorInt: number;
  affinityKcalMol: number;
  deltaDeltaGKcal: number; // vs primary (negative = stronger than primary)
  hbdCount: number;
  hbaCount: number;
  aromaticCount: number;
  hydrophobicCount: number;
  featureSpanAngstrom: number;
  features: PharmacophoreFeature3D[];
  docking: DockingSimulationResult;
  overlayMetrics: DualLigandOverlayMetrics | null;
  sharedResidues: string[];
  uniqueResidues: string[];
  stericClashStatus: 'CLEAN' | 'MILD_OVERLAP' | 'CLASH_ALERT';
  minInterLigandDistanceA: number | null;
}

export interface MultiLigandCoPoseReport {
  targetSymbol: string;
  pocketVolumeA3: number;
  ligands: LigandPharmacophoreSummary[];
  consensusResidues: string[];
  divergentResidues: string[];
  meanPharmacophoreOverlapPct: number;
  summaryZh: string;
  summaryEn: string;
}

const COPOSE_PALETTE: Array<{ role: 'PRIMARY' | 'OVERLAY_1' | 'OVERLAY_2'; hex: string; intVal: number }> = [
  { role: 'PRIMARY', hex: '#0284c7', intVal: 0x0284c7 },
  { role: 'OVERLAY_1', hex: '#d97706', intVal: 0xf59e0b },
  { role: 'OVERLAY_2', hex: '#059669', intVal: 0x10b981 },
];

function computeFeatureSpan(features: PharmacophoreFeature3D[]): number {
  if (features.length < 2) return 0;
  let maxDist = 0;
  for (let i = 0; i < features.length; i += 1) {
    for (let j = i + 1; j < features.length; j += 1) {
      const d = Math.hypot(
        features[i].x - features[j].x,
        features[i].y - features[j].y,
        features[i].z - features[j].z
      );
      if (d > maxDist) maxDist = d;
    }
  }
  return round(maxDist, 2);
}

function computeMinAtomDistance(a: DockingSimulationResult, b: DockingSimulationResult): number {
  const oa = a.poses[0]?.offset ?? [0, 0, 0];
  const ob = b.poses[0]?.offset ?? [0, 0, 0];
  let minDist = Number.POSITIVE_INFINITY;
  for (const aa of a.atoms3D) {
    for (const ba of b.atoms3D) {
      const d = Math.hypot(
        aa.x + oa[0] - (ba.x + ob[0]),
        aa.y + oa[1] - (ba.y + ob[1]),
        aa.z + oa[2] - (ba.z + ob[2])
      );
      if (d < minDist) minDist = d;
    }
  }
  return Number.isFinite(minDist) ? round(minDist, 2) : 2.5;
}

export function analyzeMultiLigandCoPose(
  primaryEval: CandidateEvaluation,
  overlayEvals: CandidateEvaluation[],
  target: ProteinTarget
): MultiLigandCoPoseReport {
  const uniqueOverlays = overlayEvals
    .filter((ev) => ev.moleculeId !== primaryEval.moleculeId)
    .slice(0, 2);
  const allEvals = [primaryEval, ...uniqueOverlays];

  const primaryDock = runMolecularDocking(primaryEval, target);
  const primaryResSet = new Set(primaryDock.residues.map((r) => r.label));

  const ligands: LigandPharmacophoreSummary[] = allEvals.map((ev, idx) => {
    const palette = COPOSE_PALETTE[idx] ?? COPOSE_PALETTE[2];
    const dock = idx === 0 ? primaryDock : runMolecularDocking(ev, target);
    const poseOffset = dock.poses[0]?.offset ?? [0, 0, 0];
    const features = extract3DPharmacophoreFeatures(dock, poseOffset);

    const hbdCount = features.filter((f) => f.kind === 'HBD').length;
    const hbaCount = features.filter((f) => f.kind === 'HBA').length;
    const aromaticCount = features.filter((f) => f.kind === 'AROMATIC').length;
    const hydrophobicCount = features.filter((f) => f.kind === 'HYDROPHOBIC').length;
    const featureSpanAngstrom = computeFeatureSpan(features);

    const overlayMetrics =
      idx === 0
        ? null
        : computeDualLigandOverlayMetrics(primaryDock, dock, primaryEval.smiles, ev.smiles);

    // Determine engaged residues (distance <= 4.0 A considered active anchor contact)
    const activeLabels = dock.residues
      .filter((r) => r.distanceAngstrom <= 4.1)
      .map((r) => r.label);
    const primaryActiveLabels = primaryDock.residues
      .filter((r) => r.distanceAngstrom <= 4.1)
      .map((r) => r.label);
    const pActiveSet = new Set(primaryActiveLabels.length > 0 ? primaryActiveLabels : [...primaryResSet]);
    const mySet = new Set(activeLabels.length > 0 ? activeLabels : dock.residues.map((r) => r.label));

    const sharedResidues = [...mySet].filter((r) => pActiveSet.has(r));
    const uniqueResidues = [...mySet].filter((r) => !pActiveSet.has(r));

    let minInterLigandDistanceA: number | null = null;
    let stericClashStatus: 'CLEAN' | 'MILD_OVERLAP' | 'CLASH_ALERT' = 'CLEAN';
    if (idx > 0) {
      minInterLigandDistanceA = computeMinAtomDistance(primaryDock, dock);
      // In co-pose superimposition, very tight overlap means shared core scaffold, while divergent bulky arms >3.5A show sub-pocket exploration
      const rmsd = overlayMetrics?.alignedRmsdAngstrom ?? 1.5;
      stericClashStatus = rmsd > 2.6 ? 'CLASH_ALERT' : rmsd > 1.65 ? 'MILD_OVERLAP' : 'CLEAN';
    }

    return {
      moleculeId: ev.moleculeId,
      moleculeName: ev.name,
      role: palette.role,
      colorHex: palette.hex,
      colorInt: palette.intVal,
      affinityKcalMol: dock.bestAffinityKcalMol,
      deltaDeltaGKcal: idx === 0 ? 0 : round(dock.bestAffinityKcalMol - primaryDock.bestAffinityKcalMol, 2),
      hbdCount,
      hbaCount,
      aromaticCount,
      hydrophobicCount,
      featureSpanAngstrom,
      features,
      docking: dock,
      overlayMetrics,
      sharedResidues,
      uniqueResidues,
      stericClashStatus,
      minInterLigandDistanceA,
    };
  });

  // Compute consensus & divergent pocket residues across all selected ligands
  const residueCounts = new Map<string, number>();
  for (const lig of ligands) {
    const labels = new Set(
      lig.docking.residues.filter((r) => r.distanceAngstrom <= 4.1).map((r) => r.label)
    );
    const effective = labels.size > 0 ? labels : new Set(lig.docking.residues.map((r) => r.label));
    for (const lbl of effective) {
      residueCounts.set(lbl, (residueCounts.get(lbl) ?? 0) + 1);
    }
  }
  const consensusResidues = [...residueCounts.entries()]
    .filter(([, count]) => count === ligands.length)
    .map(([lbl]) => lbl);
  const divergentResidues = [...residueCounts.entries()]
    .filter(([, count]) => count < ligands.length)
    .map(([lbl]) => lbl);

  const overlayOnly = ligands.filter((l) => l.overlayMetrics !== null);
  const meanPharmacophoreOverlapPct =
    overlayOnly.length > 0
      ? Math.round(
          overlayOnly.reduce((acc, l) => acc + (l.overlayMetrics?.pharmacophoreMatchPct ?? 0), 0) /
            overlayOnly.length
        )
      : 100;

  const summaryZh =
    overlayOnly.length === 0
      ? `当前展示单配体 ${primaryEval.name}（${primaryDock.bestAffinityKcalMol.toFixed(2)} kcal/mol）；可再勾选 1–2 个候选分子同口袋 3D 实时叠加比对。`
      : `已同口袋叠加 ${ligands.length} 个配体，共享 ${consensusResidues.length} 个核心锚定残基（${consensusResidues.slice(0, 4).join(' / ') || '无'}），平均 3D 药效团重叠度 ${meanPharmacophoreOverlapPct}%。`;
  const summaryEn =
    overlayOnly.length === 0
      ? `Showing single ligand ${primaryEval.name} (${primaryDock.bestAffinityKcalMol.toFixed(2)} kcal/mol); toggle 1–2 peers for live 3D pocket superimposition.`
      : `Superimposed ${ligands.length} ligands in ${target.symbol} pocket with ${consensusResidues.length} consensus anchor residues and ${meanPharmacophoreOverlapPct}% mean 3D pharmacophore overlap.`;

  return {
    targetSymbol: target.symbol,
    pocketVolumeA3: primaryDock.pocketVolumeA3,
    ligands,
    consensusResidues,
    divergentResidues,
    meanPharmacophoreOverlapPct,
    summaryZh,
    summaryEn,
  };
}

// ============================================================================
// 2. Multi-Target Portfolio Head-to-Head Matrix Engine
// ============================================================================

export interface PortfolioProgramRow {
  programId: string;
  targetId: string;
  targetSymbol: string;
  targetName: string;
  indication: string;
  sourceLabel: 'LIVE' | 'SAVED' | 'BENCHMARK';
  leadName: string;
  leadScore: number;
  candidateCount: number;
  bestDockingKcal: number;
  meanLogS: number;
  meanToxPct: number;
  ftoRiskTier: 'LOW' | 'MODERATE' | 'WATCH';
  estimatedWetLabWeeks: number;
  estimatedBudgetUsd: string;
  governanceDecision: 'GO' | 'HOLD' | 'KILL' | 'PENDING';
  portfolioPriorityScore: number;
  updatedAtIso: string;
  recommendationZh: string;
  recommendationEn: string;
}

const PORTFOLIO_FALLBACK_BENCHMARKS: PortfolioProgramRow[] = [
  {
    programId: 'BENCH-EGFR-L858R',
    targetId: 'TARGET-EGFR',
    targetSymbol: 'EGFR',
    targetName: 'EGFR L858R/T790M Kinase',
    indication: 'NSCLC (Oncology)',
    sourceLabel: 'BENCHMARK',
    leadName: 'Osimertinib (AZD9291)',
    leadScore: 84.6,
    candidateCount: 4,
    bestDockingKcal: -9.8,
    meanLogS: -4.15,
    meanToxPct: 24,
    ftoRiskTier: 'WATCH',
    estimatedWetLabWeeks: 6,
    estimatedBudgetUsd: '$6,500 – $9,500',
    governanceDecision: 'GO',
    portfolioPriorityScore: 83.2,
    updatedAtIso: '2026-12-01T00:00:00.000Z',
    recommendationZh: '参考标杆项目 · 突变选择性明确，适合作为肿瘤共价管线对照基准',
    recommendationEn: 'Reference benchmark · Proven mutant selectivity for covalent oncology comparison',
  },
  {
    programId: 'BENCH-KRAS-G12C',
    targetId: 'TARGET-KRAS',
    targetSymbol: 'KRAS G12C',
    targetName: 'KRAS G12C Switch-II Pocket',
    indication: 'Solid Tumors (Oncology)',
    sourceLabel: 'BENCHMARK',
    leadName: 'Sotorasib (AMG 510)',
    leadScore: 79.4,
    candidateCount: 4,
    bestDockingKcal: -9.1,
    meanLogS: -4.62,
    meanToxPct: 31,
    ftoRiskTier: 'MODERATE',
    estimatedWetLabWeeks: 7,
    estimatedBudgetUsd: '$7,800 – $11,500',
    governanceDecision: 'HOLD',
    portfolioPriorityScore: 76.5,
    updatedAtIso: '2026-12-01T00:00:00.000Z',
    recommendationZh: '参考标杆项目 · 合成复杂度与 FTO 密度中等，需重点核验耐药突变谱',
    recommendationEn: 'Reference benchmark · Moderate synthesis/FTO load; validate resistance mutation coverage',
  },
];

function computePortfolioPriorityScore(input: {
  leadScore: number;
  meanLogS: number;
  meanToxPct: number;
  bestDockingKcal: number;
  ftoRiskTier: 'LOW' | 'MODERATE' | 'WATCH';
}): number {
  const solBonus = clamp((input.meanLogS + 6.5) * 3.5, 0, 14);
  const safetyBonus = clamp((100 - input.meanToxPct) * 0.18, 0, 18);
  const dockBonus = clamp((-input.bestDockingKcal - 6.5) * 3.2, 0, 12);
  const ftoPenalty = input.ftoRiskTier === 'WATCH' ? 5 : input.ftoRiskTier === 'MODERATE' ? 2 : 0;
  return round(clamp(input.leadScore * 0.62 + solBonus + safetyBonus + dockBonus - ftoPenalty, 15, 99), 1);
}

function inferFtoTierFromLead(leadName: string, leadScore: number): 'LOW' | 'MODERATE' | 'WATCH' {
  if (/dorzagliatin|osimertinib|sotorasib|vemurafenib|erlotinib|piragliatin/i.test(leadName)) {
    return 'WATCH';
  }
  return leadScore >= 76 ? 'LOW' : 'MODERATE';
}

export function buildPortfolioHeadToHeadMatrix(
  savedRuns: SavedResearchRun[],
  currentRun?: ResearchProjectRun
): PortfolioProgramRow[] {
  const rows: PortfolioProgramRow[] = [];
  const seenTargets = new Set<string>();

  if (currentRun && currentRun.evaluations.length > 0) {
    const lead = currentRun.evaluations[0];
    const meanLogS = round(
      currentRun.evaluations.reduce((s, e) => s + e.esol.logS, 0) / currentRun.evaluations.length,
      2
    );
    const meanToxPct = Math.round(
      (currentRun.evaluations.reduce((s, e) => s + e.tox21.overallRiskScore, 0) /
        currentRun.evaluations.length) *
        100
    );
    const dock = runMolecularDocking(lead, currentRun.target);
    const ftoRiskTier = inferFtoTierFromLead(lead.name, lead.compositeScore);
    const portfolioPriorityScore = computePortfolioPriorityScore({
      leadScore: lead.compositeScore,
      meanLogS,
      meanToxPct,
      bestDockingKcal: dock.bestAffinityKcalMol,
      ftoRiskTier,
    });
    const decision: 'GO' | 'HOLD' | 'KILL' =
      portfolioPriorityScore >= 78 ? 'GO' : portfolioPriorityScore >= 62 ? 'HOLD' : 'KILL';

    rows.push({
      programId: `LIVE-${currentRun.researchId}`,
      targetId: currentRun.target.targetId,
      targetSymbol: currentRun.target.symbol,
      targetName: currentRun.target.name,
      indication: currentRun.target.diseaseArea,
      sourceLabel: 'LIVE',
      leadName: lead.name,
      leadScore: round(lead.compositeScore, 1),
      candidateCount: currentRun.evaluations.length,
      bestDockingKcal: dock.bestAffinityKcalMol,
      meanLogS,
      meanToxPct,
      ftoRiskTier,
      estimatedWetLabWeeks: lead.descriptors.molecularWeight > 480 ? 7 : 5,
      estimatedBudgetUsd: lead.descriptors.molecularWeight > 480 ? '$7,500 – $11,500' : '$5,200 – $8,000',
      governanceDecision: decision,
      portfolioPriorityScore,
      updatedAtIso: currentRun.createdAt,
      recommendationZh:
        decision === 'GO'
          ? '优先配置湿实验预算 · 先导理化与机制分领先，建议立项 50 mg 首合成'
          : '有条件推进 · 建议补齐水溶性/FTO 规避优化后再立项湿实验',
      recommendationEn:
        decision === 'GO'
          ? 'Priority wet-lab allocation · Strong lead MPO & MoA alignment; authorize 50 mg synthesis'
          : 'Conditional progression · Address LogS/FTO window prior to full synthesis commitment',
    });
    seenTargets.add(currentRun.target.symbol.toUpperCase());
  }

  for (const run of savedRuns) {
    if (rows.some((r) => r.programId === run.id || r.programId === `LIVE-${run.researchId}`)) {
      continue;
    }
    const meanToxPct = Math.round(
      run.meanToxRisk <= 1 ? run.meanToxRisk * 100 : run.meanToxRisk
    );
    const ftoRiskTier = inferFtoTierFromLead(run.topCandidateName, run.topCandidateScore);
    const portfolioPriorityScore = computePortfolioPriorityScore({
      leadScore: run.topCandidateScore,
      meanLogS: run.meanLogS,
      meanToxPct,
      bestDockingKcal: run.bestDockingKcal,
      ftoRiskTier,
    });
    const decision = run.governanceDecision ?? (portfolioPriorityScore >= 78 ? 'GO' : 'PENDING');

    rows.push({
      programId: run.id,
      targetId: run.targetId,
      targetSymbol: run.targetSymbol,
      targetName: run.targetName,
      indication: run.projectFolder || run.researchGoal.slice(0, 28) || 'Archived Program',
      sourceLabel: 'SAVED',
      leadName: run.topCandidateName,
      leadScore: round(run.topCandidateScore, 1),
      candidateCount: run.candidateCount,
      bestDockingKcal: round(run.bestDockingKcal, 2),
      meanLogS: round(run.meanLogS, 2),
      meanToxPct,
      ftoRiskTier,
      estimatedWetLabWeeks: run.candidateCount > 6 ? 7 : 6,
      estimatedBudgetUsd: '$5,500 – $9,200',
      governanceDecision: decision,
      portfolioPriorityScore,
      updatedAtIso: run.updatedAtIso || run.createdAtIso,
      recommendationZh:
        decision === 'GO'
          ? '已通过立项评审 · 建议与当前活跃靶点横向分配合成与检测排期'
          : decision === 'KILL'
            ? '已终止归档 · 仅保留阴性数据用于跨项目模型校准'
            : '待委员会横向比选 · 可勾选与头部靶点并排对比立项 ROI',
      recommendationEn:
        decision === 'GO'
          ? 'Approved for progression · Benchmark budget & timeline against peer leads'
          : decision === 'KILL'
            ? 'Archived/Stopped · Retain negative data for model recalibration'
            : 'Pending portfolio review · Compare head-to-head against top target programs',
    });
    seenTargets.add(run.targetSymbol.toUpperCase());
  }

  // Ensure at least 3 rows so cross-target portfolio head-to-head comparison is immediately useful
  for (const bench of PORTFOLIO_FALLBACK_BENCHMARKS) {
    if (rows.length >= 3) break;
    if (!seenTargets.has(bench.targetSymbol.toUpperCase())) {
      rows.push(bench);
      seenTargets.add(bench.targetSymbol.toUpperCase());
    }
  }

  return rows.sort((a, b) => b.portfolioPriorityScore - a.portfolioPriorityScore);
}

export function buildPortfolioComparisonCsv(rows: PortfolioProgramRow[]): string {
  const headers = [
    'ProgramID',
    'Source',
    'TargetSymbol',
    'TargetName',
    'Indication',
    'LeadCandidate',
    'LeadMPO',
    'PortfolioPriority',
    'BestDockingKcal',
    'MeanLogS',
    'MeanTox21Pct',
    'FTORiskTier',
    'EstWetLabWeeks',
    'EstBudgetUSD',
    'GovernanceDecision',
    'UpdatedAt',
  ];
  const lines = [headers.map(csvSafeCell).join(',')];
  for (const r of rows) {
    lines.push(
      [
        r.programId,
        r.sourceLabel,
        r.targetSymbol,
        r.targetName,
        r.indication,
        r.leadName,
        r.leadScore.toFixed(1),
        r.portfolioPriorityScore.toFixed(1),
        r.bestDockingKcal.toFixed(2),
        r.meanLogS.toFixed(2),
        `${r.meanToxPct}%`,
        r.ftoRiskTier,
        r.estimatedWetLabWeeks,
        r.estimatedBudgetUsd,
        r.governanceDecision,
        r.updatedAtIso,
      ]
        .map(csvSafeCell)
        .join(',')
    );
  }
  return `\uFEFF${lines.join('\n')}`;
}

// ============================================================================
// 3. Custom TPP & Corporate Rule Engine (Persistent MPO + Rule Gates)
// ============================================================================

export interface TppRuleThresholds {
  maxMw: number;
  maxLogP: number;
  minLogS: number;
  maxTpsa: number;
  maxToxPct: number;
  maxSaScore: number;
  maxLipinskiViolations: number;
}

export interface TppMpoWeights {
  solubility: number;
  safety: number;
  qed: number;
  oral: number;
  moa: number;
}

export interface TppRuleProfile {
  id: string;
  nameZh: string;
  nameEn: string;
  version: string;
  descriptionZh: string;
  descriptionEn: string;
  isBuiltin: boolean;
  thresholds: TppRuleThresholds;
  weights: TppMpoWeights;
}

export const BUILTIN_TPP_PROFILES: TppRuleProfile[] = [
  {
    id: 'ORAL_FIC_V1',
    nameZh: '口服小分子 FIC（严格 Ro5）',
    nameEn: 'Oral Small Molecule FIC (Strict Ro5)',
    version: 'TPP-1.0',
    descriptionZh: '慢性病/代谢口服首创标准：MW≤500、cLogP≤5.0、LogS≥-5.0、Tox21≤35%、SA≤4.5',
    descriptionEn: 'Chronic oral FIC gates: MW<=500, cLogP<=5.0, LogS>=-5.0, Tox21<=35%, SA<=4.5',
    isBuiltin: true,
    thresholds: {
      maxMw: 500,
      maxLogP: 5.0,
      minLogS: -5.0,
      maxTpsa: 140,
      maxToxPct: 35,
      maxSaScore: 4.5,
      maxLipinskiViolations: 1,
    },
    weights: { solubility: 25, safety: 25, qed: 15, oral: 15, moa: 20 },
  },
  {
    id: 'CNS_BIC_V1',
    nameZh: 'CNS 透脑优化 BIC（严控 TPSA/MW）',
    nameEn: 'CNS Penetrant BIC (Strict TPSA/MW)',
    version: 'TPP-1.0',
    descriptionZh: '中枢神经透血脑屏障标准：MW≤420、TPSA≤90 Å²、cLogP≤4.2、Lipinski 0 违背',
    descriptionEn: 'BBB-penetrant CNS standard: MW<=420, TPSA<=90 A2, cLogP<=4.2, 0 Lipinski violations',
    isBuiltin: true,
    thresholds: {
      maxMw: 420,
      maxLogP: 4.2,
      minLogS: -4.5,
      maxTpsa: 90,
      maxToxPct: 30,
      maxSaScore: 4.2,
      maxLipinskiViolations: 0,
    },
    weights: { solubility: 20, safety: 25, qed: 25, oral: 15, moa: 15 },
  },
  {
    id: 'COVALENT_ONC_V1',
    nameZh: '肿瘤共价抑制剂（放宽弹头/MW）',
    nameEn: 'Covalent Oncology (Relaxed Warhead/MW)',
    version: 'TPP-1.0',
    descriptionZh: 'EGFR/KRAS 等肿瘤共价标准：MW≤560、Tox21 放宽至 ≤55%（容忍定向丙烯酰胺弹头）',
    descriptionEn: 'Covalent oncology standard: MW<=560, Tox21<=55% (tolerates targeted acrylamide warheads)',
    isBuiltin: true,
    thresholds: {
      maxMw: 560,
      maxLogP: 5.5,
      minLogS: -5.6,
      maxTpsa: 145,
      maxToxPct: 55,
      maxSaScore: 5.0,
      maxLipinskiViolations: 1,
    },
    weights: { solubility: 15, safety: 15, qed: 15, oral: 15, moa: 40 },
  },
  {
    id: 'BRO5_PROTAC_V1',
    nameZh: '超五规则 / PROTAC 降解剂',
    nameEn: 'Beyond-Ro5 / PROTAC Degrader',
    version: 'TPP-1.0',
    descriptionZh: '大环/双功能降解剂 bRo5 标准：MW≤950、TPSA≤210 Å²、LogS≥-6.5、SA≤6.0',
    descriptionEn: 'bRo5 / bifunctional degrader standard: MW<=950, TPSA<=210 A2, LogS>=-6.5, SA<=6.0',
    isBuiltin: true,
    thresholds: {
      maxMw: 950,
      maxLogP: 6.5,
      minLogS: -6.5,
      maxTpsa: 210,
      maxToxPct: 50,
      maxSaScore: 6.0,
      maxLipinskiViolations: 3,
    },
    weights: { solubility: 20, safety: 20, qed: 10, oral: 15, moa: 35 },
  },
];

export interface TppCandidateCompliance {
  moleculeId: string;
  moleculeName: string;
  passedAllRules: boolean;
  rulePassCount: number;
  totalRuleCount: number;
  tppCompliancePct: number;
  customMpoScore: number;
  saScore: number;
  violations: string[];
}

export interface TppBatchComplianceSummary {
  profileId: string;
  profileNameZh: string;
  profileNameEn: string;
  profileVersion: string;
  passCount: number;
  failCount: number;
  passRatePct: number;
  topViolationLabel: string | null;
  byMoleculeId: Record<string, TppCandidateCompliance>;
  orderedCandidates: TppCandidateCompliance[];
}

export function evaluateCandidatesUnderTppProfile(
  evaluations: CandidateEvaluation[],
  profile: TppRuleProfile
): TppBatchComplianceSummary {
  const th = profile.thresholds;
  const w = profile.weights;
  const totalW = Math.max(1, w.solubility + w.safety + w.qed + w.oral + w.moa);
  const violationTally = new Map<string, number>();

  const list: TppCandidateCompliance[] = evaluations.map((ev) => {
    const violations: string[] = [];
    const sa = computeSynthesisAndPains(ev.smiles)?.saScore ?? 3.4;
    const toxPct = Math.round(ev.tox21.overallRiskScore * 100);

    if (ev.descriptors.molecularWeight > th.maxMw) {
      violations.push(`MW ${ev.descriptors.molecularWeight.toFixed(0)} > ${th.maxMw}`);
      violationTally.set('MW', (violationTally.get('MW') ?? 0) + 1);
    }
    if (ev.descriptors.logP > th.maxLogP) {
      violations.push(`cLogP ${ev.descriptors.logP.toFixed(2)} > ${th.maxLogP}`);
      violationTally.set('cLogP', (violationTally.get('cLogP') ?? 0) + 1);
    }
    if (ev.esol.logS < th.minLogS) {
      violations.push(`LogS ${ev.esol.logS.toFixed(2)} < ${th.minLogS}`);
      violationTally.set('LogS', (violationTally.get('LogS') ?? 0) + 1);
    }
    if (ev.descriptors.tpsa > th.maxTpsa) {
      violations.push(`TPSA ${ev.descriptors.tpsa.toFixed(0)} > ${th.maxTpsa}`);
      violationTally.set('TPSA', (violationTally.get('TPSA') ?? 0) + 1);
    }
    if (toxPct > th.maxToxPct) {
      violations.push(`Tox21 ${toxPct}% > ${th.maxToxPct}%`);
      violationTally.set('Tox21', (violationTally.get('Tox21') ?? 0) + 1);
    }
    if (sa > th.maxSaScore) {
      violations.push(`SA ${sa.toFixed(1)} > ${th.maxSaScore}`);
      violationTally.set('SA Score', (violationTally.get('SA Score') ?? 0) + 1);
    }
    if (ev.descriptors.lipinski.violations > th.maxLipinskiViolations) {
      violations.push(`Ro5 ${ev.descriptors.lipinski.violations}v > ${th.maxLipinskiViolations}v`);
      violationTally.set('Lipinski Ro5', (violationTally.get('Lipinski Ro5') ?? 0) + 1);
    }

    const totalRuleCount = 7;
    const rulePassCount = totalRuleCount - violations.length;
    const tppCompliancePct = Math.round((rulePassCount / totalRuleCount) * 100);

    const solSub = clamp(((ev.esol.logS + 7.5) / 6.5) * 100, 5, 100);
    const safSub = clamp((1 - ev.tox21.overallRiskScore) * 100, 5, 100);
    const qedSub = clamp(ev.descriptors.qedEstimate * 100, 5, 100);
    const oralSub = clamp(ev.admet.oralBioavailabilityScore * 100, 5, 100);
    const moaSub = clamp(ev.mechanismProfile?.moaScore ?? ev.compositeScore, 5, 100);

    const rawMpo =
      (solSub * w.solubility +
        safSub * w.safety +
        qedSub * w.qed +
        oralSub * w.oral +
        moaSub * w.moa) /
      totalW;
    // Apply soft violation penalty (-3.5 per violated corporate gate)
    const customMpoScore = round(clamp(rawMpo - violations.length * 3.5, 5, 99), 1);

    return {
      moleculeId: ev.moleculeId,
      moleculeName: ev.name,
      passedAllRules: violations.length === 0,
      rulePassCount,
      totalRuleCount,
      tppCompliancePct,
      customMpoScore,
      saScore: round(sa, 1),
      violations,
    };
  });

  const orderedCandidates = [...list].sort((a, b) => b.customMpoScore - a.customMpoScore);
  const byMoleculeId: Record<string, TppCandidateCompliance> = {};
  for (const item of list) byMoleculeId[item.moleculeId] = item;

  const passCount = list.filter((i) => i.passedAllRules).length;
  const failCount = list.length - passCount;
  const passRatePct = list.length > 0 ? Math.round((passCount / list.length) * 100) : 0;

  let topViolationLabel: string | null = null;
  let maxCount = 0;
  for (const [k, cnt] of violationTally.entries()) {
    if (cnt > maxCount) {
      maxCount = cnt;
      topViolationLabel = `${k} (${cnt}/${list.length})`;
    }
  }

  return {
    profileId: profile.id,
    profileNameZh: profile.nameZh,
    profileNameEn: profile.nameEn,
    profileVersion: profile.version,
    passCount,
    failCount,
    passRatePct,
    topViolationLabel,
    byMoleculeId,
    orderedCandidates,
  };
}

const TPP_CUSTOM_PROFILES_STORAGE_KEY = 'wangcai_v130_custom_tpp_profiles';
const TPP_ACTIVE_PROFILE_STORAGE_KEY = 'wangcai_v130_active_tpp_profile_id';

export function loadCustomTppProfiles(): TppRuleProfile[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(TPP_CUSTOM_PROFILES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomTppProfiles(profiles: TppRuleProfile[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TPP_CUSTOM_PROFILES_STORAGE_KEY, JSON.stringify(profiles));
  } catch {
    // ignore storage quota errors
  }
}

export function loadActiveTppProfileId(): string {
  if (typeof window === 'undefined') return BUILTIN_TPP_PROFILES[0].id;
  try {
    return window.localStorage.getItem(TPP_ACTIVE_PROFILE_STORAGE_KEY) || BUILTIN_TPP_PROFILES[0].id;
  } catch {
    return BUILTIN_TPP_PROFILES[0].id;
  }
}

export function saveActiveTppProfileId(profileId: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TPP_ACTIVE_PROFILE_STORAGE_KEY, profileId);
  } catch {
    // ignore
  }
}

export function resolveActiveTppProfile(
  activeId: string,
  customProfiles: TppRuleProfile[]
): TppRuleProfile {
  const all = [...BUILTIN_TPP_PROFILES, ...customProfiles];
  return all.find((p) => p.id === activeId) ?? BUILTIN_TPP_PROFILES[0];
}

// ============================================================================
// 4. Structured ELN Experiment Ledger & Wet-Lab Closure Loop Engine
// ============================================================================

export type ElnAssayKey = 'ic50_nM' | 'logS' | 'hlm_t12_min' | 'herg_uM';

export interface ElnSynthesisCheckItem {
  id: string;
  label: string;
  done: boolean;
}

export interface ElnAssayEntry {
  id: string;
  key: ElnAssayKey;
  labelZh: string;
  labelEn: string;
  goGate: string;
  unit: string;
  measuredValue: string;
  status: 'PENDING' | 'PASS' | 'FAIL';
}

export interface ElnBatchRecord {
  batchId: string;
  createdAtIso: string;
  targetSymbol: string;
  moleculeId: string;
  moleculeName: string;
  smiles: string;
  verdict: 'GO' | 'CONDITIONAL_GO' | 'NO_GO';
  synthesisSummaryZh: string;
  synthesisSteps: ElnSynthesisCheckItem[];
  assays: ElnAssayEntry[];
  positiveControlName: string;
  negativeControlName: string;
  zPrimeFactor: number | null;
  qcStatus: 'PENDING' | 'QC_PASS' | 'QC_FAIL';
  syncedToQsar: boolean;
  syncedAtIso: string | null;
  notes: string;
}

export function evaluateElnAssayStatus(
  key: ElnAssayKey,
  measuredValueStr: string
): 'PENDING' | 'PASS' | 'FAIL' {
  const trimmed = measuredValueStr.trim();
  if (!trimmed) return 'PENDING';
  const val = Number(trimmed);
  if (!Number.isFinite(val)) return 'PENDING';

  switch (key) {
    case 'ic50_nM':
      return val > 0 && val <= 100 ? 'PASS' : 'FAIL';
    case 'logS':
      return val >= -4.3 ? 'PASS' : 'FAIL';
    case 'hlm_t12_min':
      return val >= 45 ? 'PASS' : 'FAIL';
    case 'herg_uM':
      return val >= 10 ? 'PASS' : 'FAIL';
    default:
      return 'PENDING';
  }
}

export function evaluateElnQcStatus(zPrime: number | null): 'PENDING' | 'QC_PASS' | 'QC_FAIL' {
  if (zPrime === null || !Number.isFinite(zPrime)) return 'PENDING';
  return zPrime >= 0.5 ? 'QC_PASS' : 'QC_FAIL';
}

function generateElnBatchId(targetSymbol: string, existingBatches: ElnBatchRecord[]): string {
  const cleanTarget = targetSymbol
    .trim()
    .split(/\s|\(/)[0]
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase() || 'TGT';
  const year = new Date().getFullYear();
  const prefix = `WC-${year}-${cleanTarget}-B`;
  const matchingCount = existingBatches.filter((b) => b.batchId.startsWith(prefix)).length;
  return `${prefix}${String(matchingCount + 1).padStart(2, '0')}`;
}

function buildDefaultElnAssays(targetSymbol: string): ElnAssayEntry[] {
  return [
    {
      id: 'assay-primary',
      key: 'ic50_nM',
      labelZh: `${targetSymbol} 主靶点酶学 / 结合 IC50/EC50`,
      labelEn: `${targetSymbol} Primary IC50/EC50`,
      goGate: '≤ 100 nM',
      unit: 'nM',
      measuredValue: '',
      status: 'PENDING',
    },
    {
      id: 'assay-logs',
      key: 'logS',
      labelZh: '动力学水溶性实测 (PBS pH 7.4)',
      labelEn: 'Kinetic Solubility (PBS pH 7.4)',
      goGate: '≥ -4.30',
      unit: 'LogS',
      measuredValue: '',
      status: 'PENDING',
    },
    {
      id: 'assay-hlm',
      key: 'hlm_t12_min',
      labelZh: '人肝微粒体半衰期 (HLM t1/2)',
      labelEn: 'Human Liver Microsome t1/2',
      goGate: '≥ 45 min',
      unit: 'min',
      measuredValue: '',
      status: 'PENDING',
    },
    {
      id: 'assay-herg',
      key: 'herg_uM',
      labelZh: 'hERG 膜片钳安全窗 (IC50)',
      labelEn: 'hERG Patch-Clamp IC50',
      goGate: '≥ 10 µM',
      unit: 'µM',
      measuredValue: '',
      status: 'PENDING',
    },
  ];
}

export function createElnBatchFromWetLabPlan(
  plan: WetLabExperimentDesignPlan,
  smiles: string,
  moleculeId: string,
  existingBatches: ElnBatchRecord[] = []
): ElnBatchRecord {
  const steps: ElnSynthesisCheckItem[] = (
    plan.synthesisSteps.length > 0
      ? plan.synthesisSteps
      : [
          'Step 1: 关键母核偶联与中间体纯化',
          'Step 2: 目标终产物 50 mg 制备合成',
          'Step 3: LC-MS (≥98%) & 1H NMR 确证放行',
        ]
  ).map((label, idx) => ({
    id: `syn-${idx + 1}`,
    label,
    done: false,
  }));

  return {
    batchId: generateElnBatchId(plan.targetSymbol, existingBatches),
    createdAtIso: new Date().toISOString(),
    targetSymbol: plan.targetSymbol,
    moleculeId,
    moleculeName: plan.moleculeName,
    smiles,
    verdict: plan.verdict,
    synthesisSummaryZh: plan.synthesisSummaryZh,
    synthesisSteps: steps,
    assays: buildDefaultElnAssays(plan.targetSymbol),
    positiveControlName: plan.positiveControl.name,
    negativeControlName: plan.negativeControl.name,
    zPrimeFactor: null,
    qcStatus: 'PENDING',
    syncedToQsar: false,
    syncedAtIso: null,
    notes: '',
  };
}

export function createElnBatchFromEvaluation(
  ev: CandidateEvaluation,
  target: ProteinTarget,
  existingBatches: ElnBatchRecord[] = []
): ElnBatchRecord {
  const syn = computeSynthesisAndPains(ev.smiles);
  const steps: ElnSynthesisCheckItem[] =
    syn && syn.retrosynthesisSteps.length > 0
      ? syn.retrosynthesisSteps.map((s) => ({
          id: `syn-${s.stepNumber}`,
          label: `Step ${s.stepNumber}: ${s.disconnectionBond} (${s.reagents}, ~${s.estimatedYieldPct}%)`,
          done: false,
        }))
      : [
          { id: 'syn-1', label: 'Step 1: 母核片段偶联合成 (50 mg 级)', done: false },
          { id: 'syn-2', label: 'Step 2: 制备 HPLC 纯化 (纯度 ≥98%)', done: false },
          { id: 'syn-3', label: 'Step 3: LC-MS / 1H NMR 核验入库', done: false },
        ];

  const isGck = target.symbol.toUpperCase().includes('GCK');
  return {
    batchId: generateElnBatchId(target.symbol, existingBatches),
    createdAtIso: new Date().toISOString(),
    targetSymbol: target.symbol,
    moleculeId: ev.moleculeId,
    moleculeName: ev.name,
    smiles: ev.smiles,
    verdict: ev.compositeScore >= 74 ? 'GO' : 'CONDITIONAL_GO',
    synthesisSummaryZh: `首合成 50 mg ${ev.name}（SA ${(syn?.saScore ?? 3.4).toFixed(1)}，预计 ${steps.length} 步路线），交付 ≥98% LC-MS 与 NMR 确证。`,
    synthesisSteps: steps,
    assays: buildDefaultElnAssays(target.symbol),
    positiveControlName: isGck
      ? 'Dorzagliatin (HMS5552, 0.1–10 µM)'
      : `${target.symbol} Clinical Reference Agonist/Inhibitor`,
    negativeControlName: isGck
      ? 'Piragliatin (4 mM 低糖过激反面标杆) + 0.1% DMSO'
      : '0.1% DMSO Vehicle + Inactive Regioisomer',
    zPrimeFactor: null,
    qcStatus: 'PENDING',
    syncedToQsar: false,
    syncedAtIso: null,
    notes: '',
  };
}

export function convertElnBatchToWetLabMeasurement(
  batch: ElnBatchRecord
): WetLabMeasurement | null {
  const ic50Str = batch.assays.find((a) => a.key === 'ic50_nM')?.measuredValue.trim() ?? '';
  const logSStr = batch.assays.find((a) => a.key === 'logS')?.measuredValue.trim() ?? '';
  const hergStr = batch.assays.find((a) => a.key === 'herg_uM')?.measuredValue.trim() ?? '';

  const measuredKiNm = ic50Str && Number.isFinite(Number(ic50Str)) ? Number(ic50Str) : null;
  const measuredLogS = logSStr && Number.isFinite(Number(logSStr)) ? Number(logSStr) : null;
  const hergVal = hergStr && Number.isFinite(Number(hergStr)) ? Number(hergStr) : null;
  // Convert hERG IC50 (µM) to an approximate toxicity % proxy if provided
  const measuredToxPct =
    hergVal !== null
      ? Math.round(clamp(hergVal >= 30 ? 12 : hergVal >= 10 ? 24 : hergVal >= 3 ? 52 : 78, 5, 95))
      : null;

  if (measuredKiNm === null && measuredLogS === null && measuredToxPct === null) {
    return null;
  }

  return {
    moleculeId: batch.moleculeId,
    measuredKiNm,
    measuredLogS,
    measuredToxPct,
    dmtaRound: 1,
    assayNote: `ELN ${batch.batchId}${batch.zPrimeFactor !== null ? ` (Z'=${batch.zPrimeFactor.toFixed(2)} ${batch.qcStatus})` : ''}`,
  };
}

export function buildElnLedgerCsv(batches: ElnBatchRecord[]): string {
  const headers = [
    'BatchID',
    'CreatedAt',
    'Target',
    'MoleculeName',
    'SMILES',
    'Verdict',
    'SynthesisProgress',
    'Primary_IC50_nM',
    'Kinetic_LogS',
    'HLM_t12_min',
    'hERG_IC50_uM',
    'ZPrimeFactor',
    'QCStatus',
    'SyncedToQSAR',
    'Notes',
  ];
  const lines = [headers.map(csvSafeCell).join(',')];
  for (const b of batches) {
    const doneCount = b.synthesisSteps.filter((s) => s.done).length;
    const getVal = (k: ElnAssayKey) => b.assays.find((a) => a.key === k)?.measuredValue ?? '';
    lines.push(
      [
        b.batchId,
        b.createdAtIso,
        b.targetSymbol,
        b.moleculeName,
        b.smiles,
        b.verdict,
        `${doneCount}/${b.synthesisSteps.length}`,
        getVal('ic50_nM'),
        getVal('logS'),
        getVal('hlm_t12_min'),
        getVal('herg_uM'),
        b.zPrimeFactor !== null ? b.zPrimeFactor.toFixed(2) : '',
        b.qcStatus,
        b.syncedToQsar ? 'YES' : 'NO',
        b.notes,
      ]
        .map(csvSafeCell)
        .join(',')
    );
  }
  return `\uFEFF${lines.join('\n')}`;
}

const ELN_LEDGER_STORAGE_KEY = 'wangcai_v130_eln_batches';

export function loadElnBatches(): ElnBatchRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(ELN_LEDGER_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveElnBatches(batches: ElnBatchRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ELN_LEDGER_STORAGE_KEY, JSON.stringify(batches.slice(0, 50)));
  } catch {
    // ignore storage quota errors
  }
}
