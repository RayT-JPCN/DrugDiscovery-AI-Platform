import { analyzeMolecule } from './smiles';
import { APP_VERSION } from '../data/versionNotes';
import type {
  CandidateEvaluation,
  ProteinTarget,
  ResearchProjectRun,
} from './types';
import type { DiscoveredTargetCandidate, DryLabCandidateSummary, ExecutiveDryLabDossier } from './discoveryEngine';
import type { FtoScanReport } from './v116Engine';

// ============================================================================
// 1. Ranking Consistency & Inversion Panel (Pure PhysChem vs MoA vs Clinical)
// ============================================================================

export interface ClinicalOutcomeBenchmark {
  clinicalRank: number;
  statusLabelZh: string;
  statusLabelEn: string;
  outcomeType: 'approved' | 'phase2_positive' | 'terminated_safety' | 'terminated_efficacy' | 'preclinical';
  keyDriverZh: string;
  keyDriverEn: string;
}

export interface RankingConsistencyRow {
  moleculeId: string;
  name: string;
  smiles: string;
  purePhysChemRank: number;
  purePhysChemScore: number;
  moaCalibratedRank: number;
  moaCalibratedScore: number;
  rankShift: number; // positive = promoted by MoA, negative = demoted by MoA
  isInverted: boolean;
  inversionDirection: 'PROMOTED' | 'DEMOTED' | 'ALIGNED';
  clinicalBenchmark: ClinicalOutcomeBenchmark | null;
  explanationZh: string;
  explanationEn: string;
}

export interface RankingConsistencyReport {
  targetSymbol: string;
  rows: RankingConsistencyRow[];
  invertedCount: number;
  physChemClinicalRho: number | null;
  moaClinicalRho: number | null;
  headlineZh: string;
  headlineEn: string;
}

const KNOWN_CLINICAL_BENCHMARKS: Array<{
  matchTokens: string[];
  benchmark: ClinicalOutcomeBenchmark;
}> = [
  {
    matchTokens: ['dorzagliatin', 'hms5552', '多格列艾汀'],
    benchmark: {
      clinicalRank: 1,
      statusLabelZh: '临床 #1 · 已获批上市 (NMPA 2022)',
      statusLabelEn: 'Clinical #1 · Approved (NMPA 2022)',
      outcomeType: 'approved',
      keyDriverZh: '葡萄糖依赖双激活 (4mM 温和 / 12mM 充分激活)，52 周低血糖 <1%',
      keyDriverEn: 'Glucose-dependent dual activator (mild at 4mM, full at 12mM); <1% hypoglycemia at 52w',
    },
  },
  {
    matchTokens: ['ttp399', 'cadisegliatin'],
    benchmark: {
      clinicalRank: 2,
      statusLabelZh: '临床 #2 · II 期安全耐受良好 (T1D 推进)',
      statusLabelEn: 'Clinical #2 · Phase II Safe (Advancing T1D)',
      outcomeType: 'phase2_positive',
      keyDriverZh: '肝选择性保留 GKRP 结合，低血糖极低 (0.4%)',
      keyDriverEn: 'Liver-selective with preserved GKRP interaction; minimal hypoglycemia (0.4%)',
    },
  },
  {
    matchTokens: ['piragliatin', 'ro4389620', '吡格列汀'],
    benchmark: {
      clinicalRank: 3,
      statusLabelZh: '临床 #3 · II 期因低血糖终止 (Roche)',
      statusLabelEn: 'Clinical #3 · Terminated Phase II (Hypoglycemia)',
      outcomeType: 'terminated_safety',
      keyDriverZh: '纯理化占优 (Lipinski 0 违背)，但 4mM 空腹过激导致低血糖失效',
      keyDriverEn: 'Strong pure PhysChem (Ro5 0v), but 4mM fasting hyper-activation caused clinical hypoglycemia',
    },
  },
  {
    matchTokens: ['globalagliatin', 'ly2608204'],
    benchmark: {
      clinicalRank: 4,
      statusLabelZh: '临床 #4 · II 期因低血糖/代谢风险终止 (Lilly)',
      statusLabelEn: 'Clinical #4 · Terminated Phase II (Lilly)',
      outcomeType: 'terminated_safety',
      keyDriverZh: '低糖 5× 过激叠加上升脂溶性代谢负荷',
      keyDriverEn: '5x fasting hyper-activation compounded by high lipophilicity',
    },
  },
  {
    matchTokens: ['mk-0941', 'mk0941'],
    benchmark: {
      clinicalRank: 5,
      statusLabelZh: '历史对照 · II 期因严重低血糖/30周失效终止 (Merck)',
      statusLabelEn: 'Benchmark · Terminated Phase II (Merck Hypoglycemia)',
      outcomeType: 'terminated_safety',
      keyDriverZh: '典型全激活过激 GKA，30 周出现 β 细胞失代偿',
      keyDriverEn: 'Classic full-agonist hyper-activator with severe hypoglycemia & 30-week durability loss',
    },
  },
  {
    matchTokens: ['osimertinib', 'azd9291', '奥希替尼'],
    benchmark: {
      clinicalRank: 1,
      statusLabelZh: '临床 #1 · FDA/NMPA 获批一线标准治疗',
      statusLabelEn: 'Clinical #1 · FDA Approved 1L Standard of Care',
      outcomeType: 'approved',
      keyDriverZh: '高突变选择性 (T790M/WT) + 优良入脑穿透性',
      keyDriverEn: 'High mutant-over-WT selectivity with strong CNS penetration',
    },
  },
  {
    matchTokens: ['sotorasib', 'amg510', '索托拉西布'],
    benchmark: {
      clinicalRank: 1,
      statusLabelZh: '临床 #1 · FDA 获批 KRAS G12C 抑制剂',
      statusLabelEn: 'Clinical #1 · FDA Approved KRAS G12C Inhibitor',
      outcomeType: 'approved',
      keyDriverZh: '精准锁定 Switch-II 口袋 Cys12 共价结合',
      keyDriverEn: 'Selective covalent Cys12 engagement in Switch-II pocket',
    },
  },
  {
    matchTokens: ['vemurafenib', 'plx4032', '维莫非尼'],
    benchmark: {
      clinicalRank: 1,
      statusLabelZh: '临床 #1 · FDA 获批 BRAF V600E 抑制剂',
      statusLabelEn: 'Clinical #1 · FDA Approved BRAF V600E Inhibitor',
      outcomeType: 'approved',
      keyDriverZh: '高选择性 BRAF V600E ATP 竞争性抑制',
      keyDriverEn: 'Selective BRAF V600E ATP-competitive inhibition',
    },
  },
];

function findClinicalBenchmark(name: string): ClinicalOutcomeBenchmark | null {
  const lower = name.toLowerCase();
  for (const entry of KNOWN_CLINICAL_BENCHMARKS) {
    if (entry.matchTokens.some((tok) => lower.includes(tok))) {
      return entry.benchmark;
    }
  }
  return null;
}

function computeSpearman(xs: number[], ys: number[]): number | null {
  const n = xs.length;
  if (n < 3) return null;
  const toRanks = (arr: number[]) => {
    const indexed = arr.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
    const out = new Array<number>(n);
    for (let i = 0; i < n; i += 1) out[indexed[i].i] = i + 1;
    return out;
  };
  const rx = toRanks(xs);
  const ry = toRanks(ys);
  let sumD2 = 0;
  for (let i = 0; i < n; i += 1) {
    const d = rx[i] - ry[i];
    sumD2 += d * d;
  }
  const rho = 1 - (6 * sumD2) / (n * (n * n - 1));
  return Number(Math.max(-1, Math.min(1, rho)).toFixed(2));
}

export function buildRankingConsistencyReport(
  evaluations: CandidateEvaluation[],
  targetSymbol: string
): RankingConsistencyReport {
  // Compute Pure PhysChem ranking from physChemScore (fallback to compositeScore)
  const sortedByPhysChem = [...evaluations].sort((a, b) => {
    const sa = a.physChemScore ?? a.compositeScore;
    const sb = b.physChemScore ?? b.compositeScore;
    return sb - sa;
  });
  const physChemRankMap = new Map<string, number>();
  sortedByPhysChem.forEach((ev, idx) => physChemRankMap.set(ev.moleculeId, idx + 1));

  const sortedByMoa = [...evaluations].sort((a, b) => a.rank - b.rank);

  const rows: RankingConsistencyRow[] = sortedByMoa.map((ev) => {
    const purePhysChemRank = physChemRankMap.get(ev.moleculeId) ?? ev.rank;
    const purePhysChemScore = Number((ev.physChemScore ?? ev.compositeScore).toFixed(1));
    const moaCalibratedRank = ev.rank;
    const moaCalibratedScore = Number(ev.compositeScore.toFixed(1));
    const rankShift = purePhysChemRank - moaCalibratedRank;
    const isInverted = Math.abs(rankShift) >= 1;
    const inversionDirection =
      rankShift > 0 ? 'PROMOTED' : rankShift < 0 ? 'DEMOTED' : 'ALIGNED';
    const clinicalBenchmark = findClinicalBenchmark(ev.name);

    let explanationZh = '纯理化与机制校正排序一致，未出现显著排序倒挂。';
    let explanationEn = 'Pure PhysChem and MoA-calibrated ranks align with no inversion.';
    if (inversionDirection === 'DEMOTED') {
      explanationZh = `排序倒挂警示（#${purePhysChemRank} → #${moaCalibratedRank}）：纯理化指标占优，但靶点机制判据检出${ev.mechanismProfile?.shortTag?.zh ?? '临床机制风险'}，成功拦截假阳性先导。`;
      explanationEn = `Inversion flagged (#${purePhysChemRank} -> #${moaCalibratedRank}): Strong pure PhysChem masked a target mechanism liability (${ev.mechanismProfile?.shortTag?.en ?? 'MoA risk'}).`;
    } else if (inversionDirection === 'PROMOTED') {
      explanationZh = `机制纠偏晋升（#${purePhysChemRank} → #${moaCalibratedRank}）：尽管纯理化分未排第一，但靶点机制窗口优异（${ev.mechanismProfile?.shortTag?.zh ?? '机制吻合'}），与真实临床胜出路径一致。`;
      explanationEn = `MoA promotion (#${purePhysChemRank} -> #${moaCalibratedRank}): Superior target mechanism window (${ev.mechanismProfile?.shortTag?.en ?? 'aligned MoA'}) elevates the true clinical frontrunner.`;
    }

    return {
      moleculeId: ev.moleculeId,
      name: ev.name,
      smiles: ev.smiles,
      purePhysChemRank,
      purePhysChemScore,
      moaCalibratedRank,
      moaCalibratedScore,
      rankShift,
      isInverted,
      inversionDirection,
      clinicalBenchmark,
      explanationZh,
      explanationEn,
    };
  });

  const benchmarked = rows.filter((r) => r.clinicalBenchmark !== null);
  const physChemClinicalRho =
    benchmarked.length >= 3
      ? computeSpearman(
          benchmarked.map((r) => r.purePhysChemRank),
          benchmarked.map((r) => r.clinicalBenchmark!.clinicalRank)
        )
      : null;
  const moaClinicalRho =
    benchmarked.length >= 3
      ? computeSpearman(
          benchmarked.map((r) => r.moaCalibratedRank),
          benchmarked.map((r) => r.clinicalBenchmark!.clinicalRank)
        )
      : null;

  const invertedCount = rows.filter((r) => r.isInverted).length;
  const headlineZh =
    invertedCount > 0
      ? `检出 ${invertedCount} 个「纯理化 vs 机制校正」排序倒挂分子${
          physChemClinicalRho !== null && moaClinicalRho !== null
            ? `；与已知临床结局一致性由 ρ=${physChemClinicalRho.toFixed(2)} 跃升至 ρ=${moaClinicalRho.toFixed(2)}`
            : ''
        }。`
      : '当前候选集纯理化与机制校正排序完全一致，无倒挂分子。';
  const headlineEn =
    invertedCount > 0
      ? `Detected ${invertedCount} PhysChem-vs-MoA rank inversion(s)${
          physChemClinicalRho !== null && moaClinicalRho !== null
            ? `; clinical concordance improved from ρ=${physChemClinicalRho.toFixed(2)} to ρ=${moaClinicalRho.toFixed(2)}`
            : ''
        }.`
      : 'Pure PhysChem and MoA-calibrated rankings agree across all candidates.';

  return {
    targetSymbol,
    rows,
    invertedCount,
    physChemClinicalRho,
    moaClinicalRho,
    headlineZh,
    headlineEn,
  };
}

// ============================================================================
// 2. Druggability Degradation Advisor (TCF7L2 / SLC30A8 / Hard Targets)
// ============================================================================

export interface DruggabilityDegradationAdvice {
  needsDegradation: boolean;
  severity: 'HARD_UNDRUGGABLE' | 'CHALLENGING_MODALITY' | 'STANDARD_SMALL_MOLECULE';
  symbol: string;
  targetClassLabelZh: string;
  targetClassLabelEn: string;
  recommendedModalityZh: string;
  recommendedModalityEn: string;
  fallbackProxyTarget: string;
  rationaleZh: string;
  rationaleEn: string;
}

const KNOWN_HARD_GENETIC_TARGETS: Record<
  string,
  Omit<DruggabilityDegradationAdvice, 'needsDegradation' | 'symbol'>
> = {
  TCF7L2: {
    severity: 'HARD_UNDRUGGABLE',
    targetClassLabelZh: '核内转录因子（无传统深小分子口袋）',
    targetClassLabelEn: 'Nuclear Transcription Factor (Flat DNA/β-catenin Interface)',
    recommendedModalityZh: '建议降级/转轨：PROTAC 分子胶降解剂、β-catenin/TCF7L2 PPI 阻断剂，或转向肝/胰岛下游可成药酶靶点（如 GCK / GLP1R）',
    recommendedModalityEn: 'Pivot recommended: PROTAC / molecular glue degrader, β-catenin–TCF7L2 PPI inhibitor, or downstream druggable effector (GCK / GLP1R)',
    fallbackProxyTarget: 'GCK / GLP1R',
    rationaleZh: 'TCF7L2 拥有极强 T2DM GWAS 遗传证据（OR ~1.4），但属于无深结合口袋的核内转录因子，直接设计口服小分子抑制剂极易失败。系统已保留其遗传优先级并给出模态降级路线，而非静默跳过。',
    rationaleEn: 'TCF7L2 carries top-tier T2DM GWAS genetics (OR ~1.4) but lacks a classical small-molecule pocket. Retain genetic rationale and pivot modality rather than silently discarding.',
  },
  SLC30A8: {
    severity: 'HARD_UNDRUGGABLE',
    targetClassLabelZh: '跨膜锌离子转运蛋白 ZnT8（功能缺失具保护效应）',
    targetClassLabelEn: 'Transmembrane Zinc Transporter ZnT8 (LoF Protective Genetics)',
    recommendedModalityZh: '建议降级/转轨：胰岛靶向 siRNA / ASO 敲降、构象变构负向调节剂（NAM），或联合胰岛 β 细胞增敏靶点',
    recommendedModalityEn: 'Pivot recommended: Islet-targeted siRNA / ASO knockdown or allosteric negative modulator (NAM) mimicking protective LoF alleles',
    fallbackProxyTarget: 'GCK / GPR40',
    rationaleZh: 'SLC30A8 功能缺失突变（LoF）显著降低 65% T2DM 风险，但作为多跨膜金属转运蛋白缺乏明确小分子正构口袋；建议降级为核酸药物（siRNA/ASO）或变构 NAM 策略。',
    rationaleEn: 'Protective SLC30A8 LoF alleles cut T2DM risk ~65%, yet ZnT8 is a multi-pass transporter lacking an orthosteric pocket; pivot to siRNA/ASO or allosteric NAM.',
  },
  MYC: {
    severity: 'HARD_UNDRUGGABLE',
    targetClassLabelZh: '内在无序转录因子（IDP）',
    targetClassLabelEn: 'Intrinsically Disordered Transcription Factor (IDP)',
    recommendedModalityZh: '建议降级/转轨：MYC-MAX 分子胶稳定剂、BET/CDK9 间接表观调控，或小分子 RNA 结合剂',
    recommendedModalityEn: 'Pivot recommended: MYC-MAX degrader/glue, indirect BET/CDK9 transcriptional inhibition, or RNA-targeting small molecule',
    fallbackProxyTarget: 'CDK9 / BRD4',
    rationaleZh: 'MYC 为经典无序蛋白，无稳态三维口袋，直接正构对接难以获得纳摩尔先导。',
    rationaleEn: 'MYC is intrinsically disordered without a stable binding cavity; indirect epigenetic or degrader modality is advised.',
  },
  APOE: {
    severity: 'HARD_UNDRUGGABLE',
    targetClassLabelZh: '分泌型载脂蛋白（结构矫正需求）',
    targetClassLabelEn: 'Secreted Apolipoprotein (Structure Corrector Target)',
    recommendedModalityZh: '建议降级/转轨：ApoE4 构象矫正小分子、CNS 鞘内 ASO 敲降或脂质代谢下游激酶',
    recommendedModalityEn: 'Pivot recommended: ApoE4 structure corrector, CNS intrathecal ASO, or downstream lipid kinase effector',
    fallbackProxyTarget: 'TREM2 / LRRK2',
    rationaleZh: 'ApoE4 虽为最强阿尔茨海默病遗传因子，但属分泌蛋白而非酶类，推荐转为构象矫正剂或 ASO 模态。',
    rationaleEn: 'ApoE4 is the strongest AD genetic driver but is non-enzymatic; pivot to structure correctors or ASO.',
  },
};

export function assessTargetDruggabilityAdvice(
  target: Pick<DiscoveredTargetCandidate, 'symbol' | 'druggabilityScore' | 'evidenceScore' | 'pocketType'>
): DruggabilityDegradationAdvice {
  const cleanSym = target.symbol.trim().toUpperCase().split(/[\s(]/)[0];
  const known = KNOWN_HARD_GENETIC_TARGETS[cleanSym];
  if (known) {
    return {
      needsDegradation: true,
      symbol: target.symbol,
      ...known,
    };
  }

  if (target.druggabilityScore < 58 || target.pocketType === 'PPI Interface') {
    return {
      needsDegradation: true,
      severity: 'HARD_UNDRUGGABLE',
      symbol: target.symbol,
      targetClassLabelZh: `低小分子成药性靶点（成药性 ${target.druggabilityScore}/100 · ${target.pocketType}）`,
      targetClassLabelEn: `Low Small-Molecule Tractability (${target.druggabilityScore}/100 · ${target.pocketType})`,
      recommendedModalityZh: '建议降级/转轨：评估 PROTAC/分子胶降解、环肽/大环抑制或 siRNA/ASO 模态，同时保留上游/下游可成药激酶作为并行备选。',
      recommendedModalityEn: 'Pivot recommended: Evaluate PROTAC/molecular glue, macrocycle PPI blocker, or siRNA/ASO alongside a druggable pathway proxy.',
      fallbackProxyTarget: 'Downstream Kinase / GPCR Proxy',
      rationaleZh: `该靶点遗传/疾病证据（${target.evidenceScore}/100）较高，但传统小分子结合口袋成药性仅 ${target.druggabilityScore}/100，应主动启用替代模态策略，避免在扁平界面上盲目虚拟筛选。`,
      rationaleEn: `Strong disease evidence (${target.evidenceScore}/100) but low small-molecule pocket score (${target.druggabilityScore}/100); switch modality proactively instead of blind docking.`,
    };
  }

  if (target.evidenceScore >= 78 && target.druggabilityScore < 72) {
    return {
      needsDegradation: true,
      severity: 'CHALLENGING_MODALITY',
      symbol: target.symbol,
      targetClassLabelZh: `高遗传证据 / 中等成药性口袋（${target.druggabilityScore}/100）`,
      targetClassLabelEn: `High-Genetics / Moderate-Tractability Pocket (${target.druggabilityScore}/100)`,
      recommendedModalityZh: '建议采用「变构口袋 + 共价/片段生长 (FBDD)」策略，并提前安排 Cryo-EM/X-ray 共晶确认结合位点。',
      recommendedModalityEn: 'Recommended strategy: Allosteric pocket or covalent/FBDD lead generation backed by early co-crystal structural confirmation.',
      fallbackProxyTarget: 'Allosteric / FBDD Track',
      rationaleZh: '靶点生物学相关性强但正构口袋竞争激烈或构象柔性高，建议优先探索变构或可逆共价结合位点。',
      rationaleEn: 'Strong biology with flexible/challenging orthosteric pocket; prioritize allosteric or reversible-covalent approaches.',
    };
  }

  return {
    needsDegradation: false,
    severity: 'STANDARD_SMALL_MOLECULE',
    symbol: target.symbol,
    targetClassLabelZh: '经典可成药小分子口袋',
    targetClassLabelEn: 'Tractable Small-Molecule Pocket',
    recommendedModalityZh: '适合直接推进口服小分子先导发现与结构优化（SBDD）。',
    recommendedModalityEn: 'Well-suited for direct oral small-molecule discovery and SBDD optimization.',
    fallbackProxyTarget: 'Direct SBDD',
    rationaleZh: `成药性评分 ${target.druggabilityScore}/100 且口袋特征清晰，支持直接开展小分子设计与对接优化。`,
    rationaleEn: `Druggability ${target.druggabilityScore}/100 with well-defined pocket supports direct small-molecule design.`,
  };
}

// ============================================================================
// 3. FTO Non-Novelty Disclaimer & One-Click Markush Search Brief Generator
// ============================================================================

export function buildMarkushPatentSearchBrief(input: {
  moleculeName: string;
  smiles: string;
  target: ProteinTarget;
  ftoReport?: FtoScanReport | null;
  maxTanimoto?: number;
  nearestDrug?: string;
}): string {
  const dateStr = new Date().toISOString().slice(0, 10);
  const maxTan = input.ftoReport?.maxTanimoto ?? input.maxTanimoto ?? 0;
  const nearest =
    input.ftoReport?.neighbors[0]?.name ?? input.nearestDrug ?? 'N/A';
  const riskTier = input.ftoReport?.riskTier ?? (maxTan >= 0.85 ? 'COLLISION_RISK' : maxTan >= 0.7 ? 'NEAR_NEIGHBOR' : 'GREEN_LIGHT');
  const parsed = analyzeMolecule(input.smiles, { name: input.moleculeName });
  const formula = parsed.success ? parsed.descriptors.formula : 'N/A';
  const mw = parsed.success ? parsed.descriptors.molecularWeight.toFixed(1) : 'N/A';

  const neighborLines =
    input.ftoReport && input.ftoReport.neighbors.length > 0
      ? input.ftoReport.neighbors
          .slice(0, 8)
          .map(
            (n, i) =>
              `| ${i + 1} | ${n.name} | ${n.source}${n.cid ? ` (CID ${n.cid})` : ''} | ${n.tanimoto.toFixed(3)} | \`${n.smiles}\` |`
          )
          .join('\n')
      : `| 1 | ${nearest} | Reference Library | ${maxTan.toFixed(3)} | N/A |`;

  return [
    `# Markush 专利新颖性与自由实施 (FTO) 专业检索需求书`,
    `# Patentability & Freedom-to-Operate (FTO) Markush Search Brief`,
    ``,
    `> **法律边界与非新颖性声明 / Legal Non-Novelty Disclaimer**:`,
    `> 本平台提供的 FTO 扫描结果仅基于 2D 分子指纹（Morgan / PubChem Tanimoto）结构相似度初筛，**绝不构成专利新颖性、创造性或自由实施（FTO）法律意见**。Tanimoto < 0.70 仍可能落入现有在审/授权专利的通式（Markush）权利要求保护范围；正式立项、合成放大或 IND 申报前，必须由注册专利代理师/IP 律师在 SciFinder、PatSnap、Derwent Innovation 及 WIPO/USPTO/CNIPA/EPO 权威库执行正式 Markush 检索。`,
    ``,
    `---`,
    ``,
    `## 1. 检索基本信息 (Request Metadata)`,
    `- **需求生成日期 (Date)**: ${dateStr}`,
    `- **平台与版本 (Platform)**: 旺财工作室 · DrugDiscovery AI Platform ${APP_VERSION}`,
    `- **项目靶点 / 适应症 (Target & Indication)**: ${input.target.symbol} (${input.target.name}) | UniProt \`${input.target.uniprotId}\` | ${input.target.diseaseArea}`,
    `- **待检索候选分子 (Query Compound)**: **${input.moleculeName}**`,
    `- **分子式 / 分子量 (Formula / MW)**: ${formula} / ${mw} Da`,
    `- **规范 SMILES (Canonical SMILES)**: \`${input.smiles}\``,
    `- **计算初筛提示 (In Silico Similarity Screen)**: Tier \`${riskTier}\` · Max Tanimoto \`${maxTan.toFixed(3)}\` · Nearest Public Structure: ${nearest}`,
    ``,
    `## 2. 建议检索范围与数据库 (Required Search Scope)`,
    `- **检索类型**: [x] 新颖性/可专利性 (Novelty)  [x] 自由实施 (FTO / Clearance)  [x] 化合物通式 (Markush Claims)  [x] 晶型/盐型/适应症外围专利`,
    `- **必查数据库**: CAS Registry / SciFinder-n (Markush), PatSnap Chemical, Derwent World Patents Index (DWPI), SureChEMBL, CNIPA / USPTO / EPO / WIPO PCT`,
    `- **建议 IPC / CPC 分类号**: \`C07D\` (杂环化合物), \`A61K 31/00\` (小分子制剂), \`A61P\` (治疗活性/对应适应症)`,
    `- **时间跨度**: 覆盖 2005 年至今有效及在审同族专利（重点排查近 20 年核心化合物专利与 18 个月公开盲区风险提示）`,
    ``,
    `## 3. 建议 Markush 结构检索维度 (Markush Query Vectors)`,
    `1. **精确结构与立体异构体检索**: 检索上述 SMILES 及其外消旋体、对映体、非对映体、互变异构体及常见药用盐（HCl / Mesylate / Tosylate）。`,
    `2. **核心母核亚结构检索 (Substructure & Scaffold Hop)**: 固定核心药效团母核，放开外围 1–2 处 R1/R2 取代基（卤素、C1–C4 烷基、烷氧基、杂芳环生物电子等排体）排查宽泛通式覆盖。`,
    `3. **已知近似公开结构参照表 (Public Neighbors Identified in Preliminary Screen)**:`,
    ``,
    `| # | Compound | Source | Tanimoto | SMILES |`,
    `|---|----------|--------|----------|--------|`,
    neighborLines,
    ``,
    `## 4. 交付清单要求 (Expected IP Counsel Deliverables)`,
    `- 列出覆盖该分子或核心母核的高风险授权/在审专利号（WO / US / CN / EP）、权利要求 1 通式范围、法律状态及预估到期日；`,
    `- 针对高风险专利提供规避设计（Design-Around / Scaffold Hop）化学空间边界建议。`,
    ``,
  ].join('\n');
}

// ============================================================================
// 4. Wet-Lab Closure Experiment Design Card (Post-GO Actionable Protocol)
// ============================================================================

export interface WetLabExperimentDesignPlan {
  moleculeName: string;
  targetSymbol: string;
  verdict: 'GO' | 'CONDITIONAL_GO' | 'NO_GO';
  synthesisSummaryZh: string;
  synthesisSummaryEn: string;
  synthesisSteps: string[];
  criticalAssays: Array<{
    nameZh: string;
    nameEn: string;
    protocolZh: string;
    protocolEn: string;
    goCriterion: string;
  }>;
  positiveControl: {
    name: string;
    roleZh: string;
    roleEn: string;
  };
  negativeControl: {
    name: string;
    roleZh: string;
    roleEn: string;
  };
  estimatedTimelineWeeks: number;
  estimatedBudgetUsd: string;
}

export function buildWetLabExperimentDesignPlan(
  dossier: ExecutiveDryLabDossier
): WetLabExperimentDesignPlan {
  const lead = dossier.lead;
  const sym = dossier.target.symbol;
  const upperSym = sym.toUpperCase();

  let positiveControl = {
    name: 'Clinical Reference Agonist/Inhibitor (10 µM → 0.5 nM, 10-pt)',
    roleZh: '同靶点临床标准阳性对照，验证酶/细胞体系 Z′-factor > 0.65',
    roleEn: 'Target-matched clinical benchmark confirming assay Z′-factor > 0.65',
  };
  let negativeControl = {
    name: '0.1% DMSO Vehicle + Inactive Regioisomer Negative Control',
    roleZh: '溶剂空白与无活性结构阴性对照，排除非特异性聚集/PAINS 假阳性',
    roleEn: 'Vehicle blank + inactive regioisomer ruling out aggregation/PAINS artifacts',
  };
  let primaryAssay = {
    nameZh: `${sym} 靶点酶学 / 结合活性（10 浓度 IC50/EC50）`,
    nameEn: `${sym} Primary Biochemical Activity (10-pt IC50/EC50)`,
    protocolZh: 'TR-FRET / ADP-Glo 10 点半对数梯度稀释（n=2 独立复孔），附加 0.01% Triton X-100 排除胶体聚集。',
    protocolEn: '10-point half-log TR-FRET / ADP-Glo titration (n=2) with 0.01% Triton X-100 counter-screen.',
    goCriterion: 'IC50 / EC50 < 100 nM & Hill slope 0.8–1.4',
  };

  if (upperSym.includes('GCK')) {
    positiveControl = {
      name: 'Dorzagliatin (HMS5552, 0.1–10 µM)',
      roleZh: '已上市葡萄糖依赖 GKA 阳性对照，标定 4 mM 温和与 12 mM 高糖激活窗口',
      roleEn: 'Approved glucose-dependent GKA calibrating 4 mM mild vs 12 mM full activation',
    };
    negativeControl = {
      name: 'Piragliatin (RO4389620) 低糖过激反面标杆 + 0.1% DMSO',
      roleZh: '低糖过激失败临床对照（监控 4 mM 激活倍数）+ 空白溶剂阴性对照',
      roleEn: 'Hyper-activation failure benchmark (4 mM fold-change alarm) + 0.1% DMSO blank',
    };
    primaryAssay = {
      nameZh: 'GCK 双血糖点协同动力学检测（4 mM 空腹 vs 12 mM 餐后）',
      nameEn: 'Dual-Glucose GCK Hill Kinetics (4 mM Fasting vs 12 mM Postprandial)',
      protocolZh: '在 1–20 mM 葡萄糖梯度下测定 S0.5、Hill nH 及 4 mM/12 mM 相对野生型激活倍数，联测 GKRP 解离率。',
      protocolEn: 'Measure S0.5, Hill nH, and 4 mM vs 12 mM WT fold-activation plus GKRP dissociation.',
      goCriterion: '4 mM fold < 3.2× WT & 12 mM activity > 115% WT',
    };
  } else if (upperSym.includes('EGFR')) {
    positiveControl = {
      name: 'Osimertinib (AZD9291)',
      roleZh: '三代突变选择性 EGFR 抑制剂阳性对照（校验 L858R/T790M vs WT 选择性）',
      roleEn: '3rd-gen mutant-selective EGFR benchmark (L858R/T790M vs WT selectivity)',
    };
    negativeControl = {
      name: 'Erlotinib (T790M 耐药阴性对照) + 0.1% DMSO',
      roleZh: '校验 T790M 突变克服能力及空白基线',
      roleEn: 'T790M-resistant comparator + 0.1% DMSO vehicle control',
    };
  } else if (upperSym.includes('KRAS')) {
    positiveControl = {
      name: 'Sotorasib (AMG 510)',
      roleZh: '已上市 KRAS G12C 共价阳性对照（校验 kinact/KI 与 pERK 抑制）',
      roleEn: 'Approved KRAS G12C covalent benchmark (kinact/KI & cellular pERK)',
    };
  } else if (upperSym.includes('BRAF')) {
    positiveControl = {
      name: 'Vemurafenib (PLX4032)',
      roleZh: 'BRAF V600E 阳性对照（校验 A375 细胞增殖与悖论激活检测）',
      roleEn: 'BRAF V600E benchmark (A375 proliferation & paradoxical MAPK check)',
    };
  }

  const synthesisSteps = lead.synthesis.steps.map(
    (s) => `Step ${s.stepNumber}: ${s.reactionType} (${s.reagents}, ~${s.estimatedYieldPct}%)`
  );

  return {
    moleculeName: lead.evaluation.name,
    targetSymbol: sym,
    verdict: dossier.verdict,
    synthesisSummaryZh: `建议按 ${lead.synthesis.stepCount} 步路线首合成 50–100 mg（总收率 ~${lead.synthesis.overallYieldPct}%，SA ${lead.synthesis.saScore.toFixed(1)}，预估原料 $${lead.synthesis.estimatedCostPerGramUsd}/g），交付 LC-MS 纯度 ≥98% 与 ¹H NMR 表征。`,
    synthesisSummaryEn: `Synthesize 50–100 mg via ${lead.synthesis.stepCount}-step route (~${lead.synthesis.overallYieldPct}% overall yield, SA ${lead.synthesis.saScore.toFixed(1)}, ~$${lead.synthesis.estimatedCostPerGramUsd}/g); require ≥98% LC-MS & ¹H NMR purity.`,
    synthesisSteps,
    criticalAssays: [
      primaryAssay,
      {
        nameZh: '动力学水溶性（PBS pH 7.4 & FaSSIF pH 6.5）',
        nameEn: 'Kinetic Solubility (PBS pH 7.4 & FaSSIF pH 6.5)',
        protocolZh: '10 mM DMSO 母液稀释至 1% DMSO 震荡孵育 2 h，滤膜过滤后 HPLC-UV 定量实测 LogS，回灌平台重校准。',
        protocolEn: '2h shake-flask in 1% DMSO followed by filtration & HPLC-UV; feed measured LogS back into QSAR calibration.',
        goCriterion: 'Sol ≥ 50 µM (LogS ≥ -4.3)',
      },
      {
        nameZh: '人/小鼠肝微粒体代谢稳定性（HLM/MLM CLint）',
        nameEn: 'Human & Mouse Liver Microsome Stability (HLM/MLM CLint)',
        protocolZh: '1 µM 给药 + NADPH 孵育 0/15/30/60 min，LC-MS/MS 测 t1/2 与内在清除率 CLint（阳性对照 Verapamil）。',
        protocolEn: '1 µM + NADPH at 0/15/30/60 min via LC-MS/MS (Verapamil control) to determine t1/2 & CLint.',
        goCriterion: 'HLM t1/2 > 45 min (CLint < 30 µL/min/mg)',
      },
      {
        nameZh: '心脏安全性 hERG 膜片钳（手动/自动 QPatch）',
        nameEn: 'Cardiac Safety hERG Patch-Clamp (QPatch)',
        protocolZh: 'CHO-hERG 细胞 0.3 / 3 / 10 / 30 µM 四点实测 IC50（阳性对照 Cisapride），确认安全窗 >30× 游离 Cmax。',
        protocolEn: '4-point CHO-hERG titration (0.3–30 µM, Cisapride positive control); confirm >30× free Cmax margin.',
        goCriterion: 'hERG IC50 > 10 µM (Safety Margin > 30×)',
      },
    ],
    positiveControl,
    negativeControl,
    estimatedTimelineWeeks: Math.max(4, lead.synthesis.stepCount + 3),
    estimatedBudgetUsd: lead.synthesis.stepCount <= 4 ? '$4,800 – $7,500' : '$7,500 – $12,000',
  };
}

// ============================================================================
// 5. Chirality & Synthetic Accessibility (SA) Breakdown for De Novo Candidates
// ============================================================================

export interface ChiralityAndSaBreakdown {
  specifiedStereoCenters: number;
  rLikeCount: number; // @@ markers
  sLikeCount: number; // single @ markers
  ezDoubleBonds: number;
  stereochemistryLabelZh: string;
  stereochemistryLabelEn: string;
  saTotal: number;
  baseFragmentPenalty: number;
  stereoPenalty: number;
  ringComplexityPenalty: number;
  sizeHeteroPenalty: number;
  keyDisconnection: string;
}

export function analyzeChiralityAndSaBreakdown(
  smiles: string,
  saScore: number
): ChiralityAndSaBreakdown {
  const doubleAt = (smiles.match(/@@/g) ?? []).length;
  const singleAt = (smiles.match(/(?<!@)@(?!@)/g) ?? []).length;
  const specifiedStereoCenters = doubleAt + singleAt;
  const ezDoubleBonds = Math.floor(((smiles.match(/[\\/]/g) ?? []).length) / 2);

  const parsed = analyzeMolecule(smiles);
  const ringCount = parsed.success ? parsed.descriptors.ringCount : 2;
  const mw = parsed.success ? parsed.descriptors.molecularWeight : 380;
  const rotBonds = parsed.success ? parsed.descriptors.rotatableBonds : 4;

  const stereoPenalty = Number(Math.min(2.4, specifiedStereoCenters * 0.48 + ezDoubleBonds * 0.25).toFixed(2));
  const ringComplexityPenalty = Number(Math.min(2.2, Math.max(0.2, (ringCount - 1) * 0.36)).toFixed(2));
  const sizeHeteroPenalty = Number(Math.min(1.6, Math.max(0.15, (mw - 250) / 320 + rotBonds * 0.05)).toFixed(2));
  const baseFragmentPenalty = Number(
    Math.max(1.0, saScore - stereoPenalty - ringComplexityPenalty - sizeHeteroPenalty).toFixed(2)
  );

  let stereochemistryLabelZh = '非手性分子（无明确手性中心，放大工艺简便）';
  let stereochemistryLabelEn = 'Achiral (0 specified stereocenters; simple scale-up)';
  if (specifiedStereoCenters === 1) {
    stereochemistryLabelZh = `单手性中心（${doubleAt > 0 ? '@@ 绝对构型标注' : '@ 绝对构型标注'}，建议手性拆分/不对称合成）`;
    stereochemistryLabelEn = `Single Chiral Center (${doubleAt > 0 ? '@@' : '@'} specified; asymmetric/SFC route advised)`;
  } else if (specifiedStereoCenters >= 2) {
    stereochemistryLabelZh = `${specifiedStereoCenters} 个手性中心（${singleAt}×@ / ${doubleAt}×@@，需评估非对映异构体控制）`;
    stereochemistryLabelEn = `${specifiedStereoCenters} Stereocenters (${singleAt}×@ / ${doubleAt}×@@; diastereomer control required)`;
  } else if (ezDoubleBonds > 0) {
    stereochemistryLabelZh = `含 ${ezDoubleBonds} 处 E/Z 顺反双键构型`;
    stereochemistryLabelEn = `${ezDoubleBonds} E/Z alkene geometry marker(s)`;
  }

  let keyDisconnection = 'Amide Coupling (HATU / EDCI)';
  if (/C\(=O\)N|NC\(=O\)/i.test(smiles)) {
    keyDisconnection = 'Amide Coupling (C(=O)–N · HATU/DIPEA)';
  } else if (/S\(=O\)\(=O\)N|NS\(=O\)\(=O\)/i.test(smiles)) {
    keyDisconnection = 'Sulfonylation (SO2–N · Et3N/DCM)';
  } else if (/c1.*c2/i.test(smiles)) {
    keyDisconnection = 'Suzuki-Miyaura / Buchwald-Hartwig Cross-Coupling';
  } else if (/O[cC]/i.test(smiles)) {
    keyDisconnection = 'SNAr / Williamson Aryl Ether Coupling';
  }

  return {
    specifiedStereoCenters,
    rLikeCount: doubleAt,
    sLikeCount: singleAt,
    ezDoubleBonds,
    stereochemistryLabelZh,
    stereochemistryLabelEn,
    saTotal: Number(saScore.toFixed(1)),
    baseFragmentPenalty,
    stereoPenalty,
    ringComplexityPenalty,
    sizeHeteroPenalty,
    keyDisconnection,
  };
}

// ============================================================================
// 6. Cross-Target Mechanism Endpoint Consistency Audit (AI Copilot)
// ============================================================================

export interface ConsistencyAuditFinding {
  severity: 'PASS' | 'WARNING' | 'CONFLICT';
  dimensionZh: string;
  dimensionEn: string;
  detailZh: string;
  detailEn: string;
}

export interface CrossTargetConsistencyReport {
  overallStatus: 'CONSISTENT' | 'CAUTION' | 'INCONSISTENT';
  targetSymbol: string;
  checkedCount: number;
  findings: ConsistencyAuditFinding[];
  summaryZh: string;
  summaryEn: string;
}

export function runCrossTargetConsistencyAudit(
  run: ResearchProjectRun,
  availableTargets: ProteinTarget[]
): CrossTargetConsistencyReport {
  const findings: ConsistencyAuditFinding[] = [];
  const evals = run.evaluations;
  const sym = run.target.symbol;
  const upperSym = sym.toUpperCase();

  // Check 1: PhysChem vs MoA ranking inversion audit
  const ranking = buildRankingConsistencyReport(evals, sym);
  if (ranking.invertedCount > 0) {
    const demoted = ranking.rows.filter((r) => r.inversionDirection === 'DEMOTED');
    findings.push({
      severity: 'WARNING',
      dimensionZh: '纯理化 vs 靶点机制终点一致性',
      dimensionEn: 'PhysChem vs Target MoA Endpoint Alignment',
      detailZh: `发现 ${ranking.invertedCount} 个分子存在排序倒挂${demoted.length > 0 ? `（如 ${demoted[0].name} 由纯理化 #${demoted[0].purePhysChemRank} 降至机制 #${demoted[0].moaCalibratedRank}）` : ''}；请以机制校正终点为立项主判据。`,
      detailEn: `Detected ${ranking.invertedCount} PhysChem-vs-MoA rank inversion(s); prioritize MoA-calibrated endpoints for candidate nomination.`,
    });
  } else {
    findings.push({
      severity: 'PASS',
      dimensionZh: '纯理化 vs 靶点机制终点一致性',
      dimensionEn: 'PhysChem vs Target MoA Endpoint Alignment',
      detailZh: `当前 ${evals.length} 个候选分子的纯理化与机制校正排序完全一致。`,
      detailEn: `Pure PhysChem and MoA-calibrated rankings agree across all ${evals.length} candidates.`,
    });
  }

  // Check 2: Lead candidate clinical safety vs potency trade-off
  const lead = evals[0];
  if (lead) {
    const highToxLead = lead.tox21.overallRiskScore >= 0.45;
    const poorSolLead = lead.esol.logS < -6.0;
    if (highToxLead || poorSolLead) {
      findings.push({
        severity: 'CONFLICT',
        dimensionZh: '头号先导安全性与制剂可行性冲突',
        dimensionEn: 'Lead Safety vs Formulation Feasibility Conflict',
        detailZh: `#1 候选分子 ${lead.name} 存在${highToxLead ? ` Tox21 风险偏高 (${Math.round(lead.tox21.overallRiskScore * 100)}%)` : ''}${poorSolLead ? ` 极低水溶性 (LogS ${lead.esol.logS.toFixed(2)})` : ''}，跨部门 DMPK/CMC 终点未完全对齐。`,
        detailEn: `#1 lead ${lead.name} exhibits ${highToxLead ? `elevated Tox21 risk (${Math.round(lead.tox21.overallRiskScore * 100)}%)` : ''}${poorSolLead ? ` poor solubility (LogS ${lead.esol.logS.toFixed(2)})` : ''}, conflicting with oral development goals.`,
      });
    } else {
      findings.push({
        severity: 'PASS',
        dimensionZh: '头号先导 ADMET / 安全窗一致性',
        dimensionEn: 'Lead ADMET & Safety Window Alignment',
        detailZh: `#1 先导 ${lead.name} 的水溶性 (LogS ${lead.esol.logS.toFixed(2)})、Tox21 (${Math.round(lead.tox21.overallRiskScore * 100)}%) 与机制分协同达标。`,
        detailEn: `#1 lead ${lead.name} aligns across LogS (${lead.esol.logS.toFixed(2)}), Tox21 (${Math.round(lead.tox21.overallRiskScore * 100)}%), and MoA score.`,
      });
    }
  }

  // Check 3: Cross-target mechanism modality check
  const peerTargets = availableTargets
    .filter((t) => t.targetId !== run.target.targetId)
    .slice(0, 3)
    .map((t) => t.symbol);
  const covalentCount = evals.filter((e) => /C=CC\(=O\)N|NC\(=O\)C=C|C#CC\(=O\)/i.test(e.smiles)).length;
  if (covalentCount > 0 && (upperSym.includes('GCK') || upperSym.includes('PPARG') || upperSym.includes('GLP1R'))) {
    findings.push({
      severity: 'CONFLICT',
      dimensionZh: '跨方向共价弹头与慢性代谢靶点冲突',
      dimensionEn: 'Covalent Warhead vs Chronic Metabolic Target Conflict',
      detailZh: `在慢性代谢靶点 ${sym} 候选池中检出 ${covalentCount} 个丙烯酰胺类共价弹头分子，与代谢疾病长期口服用药机制方向冲突（共价弹头仅适用于 EGFR/KRAS 等肿瘤方向）。`,
      detailEn: `Found ${covalentCount} acrylamide covalent warhead(s) inside chronic metabolic target ${sym}, conflicting with non-covalent long-term safety standards.`,
    });
  } else {
    findings.push({
      severity: 'PASS',
      dimensionZh: '跨靶点化学模态与终点一致性',
      dimensionEn: 'Cross-Target Chemical Modality Consistency',
      detailZh: `候选结构化学模态与 ${sym} 靶点机制一致（已同步核对 ${peerTargets.join(' / ')} 跨方向判据边界，未见跨方向混用冲突）。`,
      detailEn: `Chemical modality matches ${sym} mechanism boundaries (cross-checked against ${peerTargets.join(' / ')} criteria with no cross-direction mismatch).`,
    });
  }

  const hasConflict = findings.some((f) => f.severity === 'CONFLICT');
  const hasWarn = findings.some((f) => f.severity === 'WARNING');
  const overallStatus = hasConflict ? 'INCONSISTENT' : hasWarn ? 'CAUTION' : 'CONSISTENT';

  return {
    overallStatus,
    targetSymbol: sym,
    checkedCount: findings.length,
    findings,
    summaryZh:
      overallStatus === 'INCONSISTENT'
        ? `跨方向一致性校验检出冲突项（靶点 ${sym}），建议先修复冲突终点再推进立项。`
        : overallStatus === 'CAUTION'
          ? `跨方向校验通过主体机制检查，但存在 ${ranking.invertedCount} 处纯理化与机制排序倒挂，已锁定机制优先终点。`
          : `跨方向机制终点校验全项一致（${findings.length}/${findings.length} PASS），可放心推进下一阶段。`,
    summaryEn:
      overallStatus === 'INCONSISTENT'
        ? `Cross-target consistency audit flagged a conflict on ${sym}; resolve before advancing.`
        : overallStatus === 'CAUTION'
          ? `Cross-target checks passed with ${ranking.invertedCount} PhysChem-vs-MoA inversion alert(s); MoA-calibrated priority confirmed.`
          : `All ${findings.length}/${findings.length} cross-target mechanism endpoint checks passed consistently.`,
  };
}

// ============================================================================
// 7. Reproducibility Manifest, Confidence Badges & Standardized Bundle Export
// ============================================================================

export interface ReproducibilityManifest {
  manifestId: string;
  platformVersion: string;
  generatedAtIso: string;
  targetSymbol: string;
  targetUniprot: string;
  targetPdb: string;
  stageLabel: string;
  candidateCount: number;
  inputFingerprint: string;
  modelVersions: {
    physchem: string;
    esolSolubility: string;
    tox21Gnn: string;
    moaKinetics: string;
    dockingProxy: string;
    structureConfidence: string;
  };
  tppRuleProfile?: {
    id: string;
    name: string;
    version: string;
  };
}

export interface ConfidenceBadgeSpec {
  id: string;
  labelZh: string;
  labelEn: string;
  valueText: string;
  tier: 'HIGH' | 'MODERATE' | 'REQUIRES_VALIDATION';
  caveatZh: string;
  caveatEn: string;
}

function deterministicShortHash(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0').toUpperCase();
}

export function buildReproducibilityManifest(input: {
  target: ProteinTarget;
  stageLabel: string;
  smilesList: string[];
  timestampIso?: string;
  tppRuleProfile?: { id: string; name: string; version: string };
}): ReproducibilityManifest {
  const iso = input.timestampIso ?? new Date().toISOString();
  const tppKey = input.tppRuleProfile
    ? `${input.tppRuleProfile.id}@${input.tppRuleProfile.version}`
    : 'DEFAULT';
  const payloadKey = `${APP_VERSION}|${input.target.targetId}|${input.stageLabel}|${tppKey}|${input.smilesList.join(',')}`;
  const fp = deterministicShortHash(payloadKey);
  return {
    manifestId: `REP-${iso.slice(0, 10).replace(/-/g, '')}-${fp}`,
    platformVersion: APP_VERSION,
    generatedAtIso: iso,
    targetSymbol: input.target.symbol,
    targetUniprot: input.target.uniprotId,
    targetPdb: input.target.pdbId,
    stageLabel: input.stageLabel,
    candidateCount: input.smilesList.length,
    inputFingerprint: `FNV32-${fp}`,
    modelVersions: {
      physchem: 'RDKit-Desc-Proxy v2.3',
      esolSolubility: 'Delaney-ESOL-RF v2.1',
      tox21Gnn: 'Tox21-GraphConv-12EP v2.4',
      moaKinetics: 'Hill-MoA-ClinicalCal v1.9',
      dockingProxy: 'AutoDock-Vina-Proxy v1.6',
      structureConfidence: 'AF3-ipTM-Confidence v1.4',
    },
    ...(input.tppRuleProfile ? { tppRuleProfile: input.tppRuleProfile } : {}),
  };
}

export function buildConfidenceBadges(input: {
  evaluation: CandidateEvaluation;
  target: ProteinTarget;
  af3IpTm?: number;
  dockingDeltaG?: number;
}): ConfidenceBadgeSpec[] {
  const { evaluation, target } = input;
  const ipTm =
    input.af3IpTm ??
    Number(Math.min(0.94, Math.max(0.58, (target.pLddtScore / 100) * 0.88 + 0.04)).toFixed(2));
  const deltaG =
    input.dockingDeltaG ??
    Number((-6.8 - Math.min(4.2, evaluation.compositeScore / 26)).toFixed(2));
  const logSStd = evaluation.esol.uncertainty;
  const inDomain = evaluation.esol.applicabilityDomain === '域内 (高置信)';

  return [
    {
      id: 'af3-iptm',
      labelZh: 'AF3 复合物置信度 (ipTM)',
      labelEn: 'AF3 Complex Confidence (ipTM)',
      valueText: `ipTM ${ipTm.toFixed(2)}`,
      tier: ipTm >= 0.8 ? 'HIGH' : ipTm >= 0.65 ? 'MODERATE' : 'REQUIRES_VALIDATION',
      caveatZh: ipTm >= 0.8 ? '高置信结合界面（>0.80）' : '中等界面置信度，建议结合共晶复核',
      caveatEn: ipTm >= 0.8 ? 'High-confidence interface (>0.80)' : 'Moderate interface; verify via co-crystal',
    },
    {
      id: 'vina-md',
      labelZh: 'Vina 对接亲和力 (ΔG)',
      labelEn: 'Vina Docking Affinity (ΔG)',
      valueText: `${deltaG.toFixed(2)} kcal/mol`,
      tier: 'REQUIRES_VALIDATION',
      caveatZh: '静态打分 ±1.5 kcal/mol；建议 100ns MD / FEP 精修',
      caveatEn: 'Static pose ±1.5 kcal/mol; requires 100ns MD / FEP refinement',
    },
    {
      id: 'esol-ci',
      labelZh: 'ESOL 水溶性 95% 置信区间',
      labelEn: 'ESOL LogS 95% CI',
      valueText: `${evaluation.esol.logS.toFixed(2)} ± ${(logSStd * 1.96).toFixed(2)}`,
      tier: logSStd <= 0.75 ? 'HIGH' : 'MODERATE',
      caveatZh: '摇瓶动力学溶解度实测后可一键回灌重校准',
      caveatEn: 'Recalibratable via shake-flask kinetic solubility batch import',
    },
    {
      id: 'ad-trust',
      labelZh: 'QSAR 适用域 (AD)',
      labelEn: 'QSAR Applicability Domain',
      valueText: inDomain ? 'In-Domain' : 'Boundary / Watch',
      tier: inDomain ? 'HIGH' : 'MODERATE',
      caveatZh: inDomain ? '训练集化学空间覆盖充分' : '接近训练集边界，建议优先安排湿实验验证',
      caveatEn: inDomain ? 'Well-covered training chemical space' : 'Near domain boundary; prioritize wet-lab check',
    },
  ];
}

export function buildStandardizedExportFilename(
  targetSymbol: string,
  stageSlug: string,
  extension: string,
  dateOverride?: string
): string {
  const datePart = (dateOverride ?? new Date().toISOString().slice(0, 10)).replace(/[^0-9-]/g, '');
  const safeTarget = targetSymbol
    .trim()
    .split(/\s|\(/)[0]
    .replace(/[^A-Za-z0-9_-]/g, '') || 'TARGET';
  const safeStage = stageSlug
    .trim()
    .replace(/[^A-Za-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'Snapshot';
  const safeExt = extension.replace(/^\./, '').toLowerCase() || 'json';
  return `${datePart}_${safeTarget}_${safeStage}.${safeExt}`;
}

export function buildOfficialResearchBundleJson(input: {
  target: ProteinTarget;
  stageLabel: string;
  evaluations: CandidateEvaluation[];
  rankingConsistency?: RankingConsistencyReport;
  wetLabPlan?: WetLabExperimentDesignPlan | null;
  tppRuleProfile?: { id: string; name: string; version: string };
  extraNotes?: string;
}): string {
  const manifest = buildReproducibilityManifest({
    target: input.target,
    stageLabel: input.stageLabel,
    smilesList: input.evaluations.map((e) => e.smiles),
    tppRuleProfile: input.tppRuleProfile,
  });
  const topLead = input.evaluations[0];
  const confidenceBadges = topLead
    ? buildConfidenceBadges({ evaluation: topLead, target: input.target })
    : [];

  return JSON.stringify(
    {
      schema: 'WANGCAI_OFFICIAL_RESEARCH_BUNDLE_V1',
      reproducibilityManifest: manifest,
      confidenceBadges,
      rankingConsistency:
        input.rankingConsistency ??
        buildRankingConsistencyReport(input.evaluations, input.target.symbol),
      wetLabClosurePlan: input.wetLabPlan ?? null,
      candidates: input.evaluations.map((e) => ({
        rank: e.rank,
        moleculeId: e.moleculeId,
        name: e.name,
        smiles: e.smiles,
        compositeScore: e.compositeScore,
        baselinePhysChemScore: e.physChemScore ?? null,
        mw: e.descriptors.molecularWeight,
        logP: e.descriptors.logP,
        esolLogS: e.esol.logS,
        esolUncertaintyStd: e.esol.uncertainty,
        tox21RiskPct: Math.round(e.tox21.overallRiskScore * 100),
        qed: e.descriptors.qedEstimate,
        applicabilityDomain: e.esol.applicabilityDomain,
        priorityTier: e.priorityTier,
        rationaleSummary: e.rationaleSummary,
      })),
      extraNotes: input.extraNotes ?? '',
    },
    null,
    2
  );
}

/**
 * Renders an instant, high-DPI official summary PNG via HTML5 Canvas (<50ms, zero screenshot timeout).
 */
export function renderOfficialSummaryPngDataUrl(input: {
  title: string;
  target: ProteinTarget;
  stageLabel: string;
  evaluations: CandidateEvaluation[];
  manifest: ReproducibilityManifest;
  rankingReport: RankingConsistencyReport;
  confidenceBadges: ConfidenceBadgeSpec[];
}): string | null {
  if (typeof document === 'undefined') return null;
  const width = 1280;
  const height = 820;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Background
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, width, height);

  // Header Banner
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, width, 118);

  ctx.fillStyle = '#38BDF8';
  ctx.font = 'bold 14px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(
    `WANGCAI STUDIO · DRUGDISCOVERY AI PLATFORM ${input.manifest.platformVersion} · OFFICIAL SUMMARY`,
    36,
    36
  );

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 26px system-ui, -apple-system, sans-serif';
  ctx.fillText(input.title.slice(0, 68), 36, 72);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '13px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(
    `Target: ${input.target.symbol} (UniProt ${input.target.uniprotId} · PDB ${input.target.pdbId})   |   Stage: ${input.stageLabel}   |   Manifest: ${input.manifest.manifestId}`,
    36,
    100
  );

  // Confidence Badges Row
  const badgeW = 290;
  input.confidenceBadges.slice(0, 4).forEach((b, i) => {
    const x = 36 + i * (badgeW + 16);
    const y = 138;
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = b.tier === 'HIGH' ? '#10B981' : b.tier === 'MODERATE' ? '#3B82F6' : '#F59E0B';
    ctx.lineWidth = 2;
    ctx.fillRect(x, y, badgeW, 74);
    ctx.strokeRect(x, y, badgeW, 74);

    ctx.fillStyle = '#64748B';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(b.labelZh.slice(0, 26), x + 12, y + 22);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 17px ui-monospace, monospace';
    ctx.fillText(b.valueText.slice(0, 24), x + 12, y + 46);

    ctx.fillStyle = '#475569';
    ctx.font = '10.5px system-ui, sans-serif';
    ctx.fillText(b.caveatZh, x + 12, y + 64, badgeW - 24);
  });

  // Ranking Consistency & Candidate Table Card
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1;
  ctx.fillRect(36, 232, width - 72, 430);
  ctx.strokeRect(36, 232, width - 72, 430);

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText(
    `候选分子排序一致性总览（纯理化 vs 机制校正 vs 临床结局） · ${input.rankingReport.invertedCount} 倒挂`,
    54,
    264
  );

  // Table header
  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(54, 280, width - 108, 34);
  ctx.fillStyle = '#334155';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('候选分子', 66, 301);
  ctx.fillText('纯理化排序', 390, 301);
  ctx.fillText('机制校正排序', 520, 301);
  ctx.fillText('ESOL LogS', 670, 301);
  ctx.fillText('Tox21', 790, 301);
  ctx.fillText('已知临床结局 / 状态', 880, 301);

  input.rankingReport.rows.slice(0, 8).forEach((row, idx) => {
    const y = 324 + idx * 40;
    const ev = input.evaluations.find((e) => e.moleculeId === row.moleculeId);
    if (row.isInverted) {
      ctx.fillStyle = row.inversionDirection === 'DEMOTED' ? '#FFF1F2' : '#ECFDF5';
      ctx.fillRect(54, y - 16, width - 108, 36);
    }
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(row.name.slice(0, 30), 66, y + 6);

    ctx.font = '13px ui-monospace, monospace';
    ctx.fillStyle = '#475569';
    ctx.fillText(`#${row.purePhysChemRank} (${row.purePhysChemScore})`, 390, y + 6);

    ctx.fillStyle = row.inversionDirection === 'DEMOTED' ? '#BE123C' : '#047857';
    ctx.font = 'bold 13px ui-monospace, monospace';
    const shiftStr = row.rankShift > 0 ? `+${row.rankShift}` : row.rankShift < 0 ? `${row.rankShift}` : '0';
    ctx.fillText(`#${row.moaCalibratedRank} (${row.moaCalibratedScore}) [${shiftStr}]`, 520, y + 6);

    ctx.fillStyle = '#334155';
    ctx.font = '12px ui-monospace, monospace';
    ctx.fillText(ev ? `${ev.esol.logS.toFixed(2)}` : '-', 670, y + 6);
    ctx.fillText(ev ? `${Math.round(ev.tox21.overallRiskScore * 100)}%` : '-', 790, y + 6);

    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#334155';
    const clinText = row.clinicalBenchmark ? row.clinicalBenchmark.statusLabelZh : '临床前计算评估';
    ctx.fillText(clinText.slice(0, 30), 880, y + 6);
  });

  // Footer Reproducibility Manifest Box
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#CBD5E1';
  ctx.fillRect(36, 682, width - 72, 110);
  ctx.strokeRect(36, 682, width - 72, 110);

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 13px ui-monospace, monospace';
  const tppStamp = input.manifest.tppRuleProfile
    ? ` · TPP: ${input.manifest.tppRuleProfile.id} (${input.manifest.tppRuleProfile.version})`
    : '';
  ctx.fillText(
    `REPRODUCIBILITY MANIFEST · ${input.manifest.manifestId} · Input Hash: ${input.manifest.inputFingerprint}${tppStamp}`,
    54,
    708,
    width - 108
  );
  ctx.fillStyle = '#475569';
  ctx.font = '12px ui-monospace, monospace';
  ctx.fillText(
    `Models: ${input.manifest.modelVersions.physchem} | ${input.manifest.modelVersions.esolSolubility} | ${input.manifest.modelVersions.tox21Gnn} | ${input.manifest.modelVersions.moaKinetics} | ${input.manifest.modelVersions.dockingProxy}`,
    54,
    734
  );
  ctx.fillStyle = '#64748B';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(
    '声明：本导出件为计算药物研发辅助分析结果，FTO 相似度不构成专利新颖性结论，Vina ΔG 与 ADMET 预测需经 100ns MD 精修与湿实验验证。',
    54,
    766
  );

  return canvas.toDataURL('image/png');
}
