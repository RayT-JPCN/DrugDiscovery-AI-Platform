import type { Locale } from './types';
import type {
  AttributionFactorId,
  CounterfactualLeverId,
  InferenceGuardrailId,
} from '../scientific/inferenceEngine';

export interface V15TranslationSet {
  complexInference: {
    sectionTitle: string;
    sectionSubtitle: string;
    ipTmLabel: string;
    rankingScoreLabel: string;
    topPoseProbLabel: string;
    strainLabel: string;
    effectiveAffinityLabel: string;
    pocketFillLabel: string;
    conformalAffinityLabel: string;
    boltzmannCol: string;
    guardrailsTitle: string;
  };
  xaiDiagnostics: {
    sectionTitle: string;
    sectionSubtitle: string;
    calibratedConfLabel: string;
    conformalLogSLabel: string;
    conformalAffinityLabel: string;
    pillars: {
      structural: string;
      chemicalDomain: string;
      thermodynamic: string;
      safetyCertainty: string;
    };
    attributionTitle: string;
    attributionSubtitle: string;
    baselineLabel: string;
    counterfactualTitle: string;
    counterfactualSubtitle: string;
    topBottleneckBadge: string;
    projectedScorePrefix: string;
    factors: Record<AttributionFactorId, string>;
    levers: Record<CounterfactualLeverId, { label: string; action: string }>;
    guardrails: Record<InferenceGuardrailId, { label: string; tone: 'good' | 'warn' | 'alert' }>;
  };
  deepReasoning: {
    modeLabel: string;
    standardBtn: string;
    deepBtn: string;
    deepBadge: string;
    standardBadge: string;
    traceTitle: string;
    traceSubtitle: string;
    confidenceLabel: string;
  };
}

export const V15_TRANSLATIONS: Record<Locale, V15TranslationSet> = {
  zh: {
    complexInference: {
      sectionTitle: 'AlphaFold 3 复合物界面推理与玻尔兹曼构象分布',
      sectionSubtitle:
        '联合蛋白口袋 pLDDT、氢键/芳香堆叠几何接触、体积占据率与可旋转键熵损，量化复合物界面 ipTM、Ranking Confidence（0.8·ipTM + 0.2·pTM）及 298 K 玻尔兹曼构象占比。',
      ipTmLabel: '界面 ipTM',
      rankingScoreLabel: 'AF3 综合置信度',
      topPoseProbLabel: 'Pose 1 玻尔兹曼占比',
      strainLabel: '诱导契合张力',
      effectiveAffinityLabel: '张力校正 ΔG',
      pocketFillLabel: '口袋体积填充率',
      conformalAffinityLabel: '90% 保形置信区间 (ΔG)',
      boltzmannCol: '玻尔兹曼概率',
      guardrailsTitle: '推理护栏与不确定性诊断',
    },
    xaiDiagnostics: {
      sectionTitle: '多模型校准置信度、可解释归因（XAI）与反事实优化瓶颈',
      sectionSubtitle:
        '融合结构置信度、化学空间适用域、热力学构象收敛性与毒理方差输出校准置信度，并通过 SHAP 风格贡献分解与反事实敏感性定位最高杠杆优化点。',
      calibratedConfLabel: '多模型校准置信度',
      conformalLogSLabel: '90% 保形区间 (ESOL LogS)',
      conformalAffinityLabel: '90% 保形区间 (对接 ΔG)',
      pillars: {
        structural: '结构界面 (AF3 ipTM)',
        chemicalDomain: '化学适用域 (Tanimoto AD)',
        thermodynamic: '热力学收敛 (Boltzmann)',
        safetyCertainty: '毒理共识确定性',
      },
      attributionTitle: '综合评分可解释归因分解（基准 50.0）',
      attributionSubtitle: '各物理化学与结构因子对当前分子综合得分的正向/负向边际贡献',
      baselineLabel: '中性基准 50.0',
      counterfactualTitle: '反事实「What-If」优化敏感性推理',
      counterfactualSubtitle: '单变量药物化学干预预计可带来的最高综合评分增益排序',
      topBottleneckBadge: '首要优化瓶颈',
      projectedScorePrefix: '预计升至',
      factors: {
        solubility: 'ESOL 水溶性',
        safety: 'Tox21 安全性',
        drug_likeness: 'QED 类药性',
        oral_admet: '口服 ADMET / Veber',
        applicability_domain: '化学空间适用域',
        complex_iptm: 'AF3 界面 ipTM',
        target_moa: '靶点机制药效 (MoA / 葡萄糖依赖性)',
      },
      levers: {
        improve_solubility: {
          label: '提升水溶性 (+1.0 LogS)',
          action: '引入极性羟基/酰胺基团或降低芳香环平面堆积以改善溶解度',
        },
        reduce_tox_risk: {
          label: '降低毒理警示 (-15% Tox21)',
          action: '替换反应性/高脂溶警示片段（如 Cl→F 等排替换）以拓宽治疗窗',
        },
        boost_qed: {
          label: '优化类药平衡 (+0.15 QED)',
          action: '精简分子量与多余可旋转键，收敛至 Lipinski / Veber 核心区间',
        },
        stabilize_pocket: {
          label: '强化口袋界面 (-1.0 kcal/mol)',
          action: '优化铰链区氢键网络并减少诱导契合张力以提升 ipTM 与 Pose 1 占比',
        },
      },
      guardrails: {
        low_pocket_plddt: { label: '结合口袋柔性较高（pLDDT / ipTM 偏低）', tone: 'warn' },
        ood_scaffold: { label: '骨架接近模型适用域边界（建议湿实验复核）', tone: 'warn' },
        competing_poses: { label: '存在多构象竞争（Pose 1 占比 < 65%）', tone: 'warn' },
        high_strain: { label: '配体诱导契合张力或口袋拥挤度偏高', tone: 'alert' },
        covalent_override: { label: '检测到潜在共价弹头（需单独评估反应动力学）', tone: 'alert' },
        high_confidence: { label: '多模型推理一致性高 · 位于高置信适用域', tone: 'good' },
      },
    },
    deepReasoning: {
      modeLabel: 'AI 推理深度',
      standardBtn: '标准推理',
      deepBtn: '深度思考推理',
      deepBadge: '深度推理 (Thinking HIGH)',
      standardBadge: '标准推理 (Thinking MEDIUM)',
      traceTitle: '可审计多步科研推理链（Chain-of-Evidence）',
      traceSubtitle: '按「口袋界面审计 → 构效权衡 → 文献交叉验证 → 决策结论」分步展示推理依据与置信度',
      confidenceLabel: '推理置信度',
    },
  },
  ja: {
    complexInference: {
      sectionTitle: 'AlphaFold 3 複合体界面推論・ボルツマン配座分布',
      sectionSubtitle:
        'ポケット pLDDT・水素結合/芳香族スタッキング接触・体積占有率・回転可能結合エントロピー損失を統合し、界面 ipTM・Ranking Confidence（0.8·ipTM + 0.2·pTM）・298 K ボルツマン存在確率を算出します。',
      ipTmLabel: '界面 ipTM',
      rankingScoreLabel: 'AF3 複合体信頼度',
      topPoseProbLabel: 'Pose 1 ボルツマン確率',
      strainLabel: '誘起適合ひずみ',
      effectiveAffinityLabel: 'ひずみ補正 ΔG',
      pocketFillLabel: 'ポケット占有率',
      conformalAffinityLabel: '90% コンフォーマル区間 (ΔG)',
      boltzmannCol: 'ボルツマン確率',
      guardrailsTitle: '推論ガードレールと不確実性診断',
    },
    xaiDiagnostics: {
      sectionTitle: 'マルチモデル較正信頼度・説明可能帰属（XAI）・反事実最適化ボトルネック',
      sectionSubtitle:
        '構造信頼度・化学空間適用領域・熱力学的収束性・毒性分散を統合して較正信頼度を算出し、SHAP 型寄与分解と反事実感度分析で最優先の最適化レバーを特定します。',
      calibratedConfLabel: '較正済み総合信頼度',
      conformalLogSLabel: '90% コンフォーマル区間 (LogS)',
      conformalAffinityLabel: '90% コンフォーマル区間 (ΔG)',
      pillars: {
        structural: '構造界面 (AF3 ipTM)',
        chemicalDomain: '化学空間適用域 (AD)',
        thermodynamic: '熱力学収束 (Boltzmann)',
        safetyCertainty: '毒性合意確実性',
      },
      attributionTitle: '総合スコア寄与分解（基準 50.0）',
      attributionSubtitle: '各物理化学・構造因子が現在のスコアに与える正負の寄与度',
      baselineLabel: '中立基準 50.0',
      counterfactualTitle: '反事実「What-If」最適化感度推論',
      counterfactualSubtitle: '単一変数介入によって見込まれる最大スコア改善幅ランキング',
      topBottleneckBadge: '最優先ボトルネック',
      projectedScorePrefix: '予測スコア',
      factors: {
        solubility: 'ESOL 水溶性',
        safety: 'Tox21 安全性',
        drug_likeness: 'QED 医薬品らしさ',
        oral_admet: '経口 ADMET / Veber',
        applicability_domain: '適用領域 (AD)',
        complex_iptm: 'AF3 界面 ipTM',
        target_moa: '標的メカニズム薬効 (MoA / グルコース依存性)',
      },
      levers: {
        improve_solubility: {
          label: '水溶性向上 (+1.0 LogS)',
          action: '極性ヒドロキシ/アミド基の導入や芳香環スタッキング緩和を検討',
        },
        reduce_tox_risk: {
          label: '毒性リスク低減 (-15% Tox21)',
          action: '反応性・高脂溶性アラート部位の等価体置換（Cl→F 等）を実施',
        },
        boost_qed: {
          label: 'QED バランス改善 (+0.15 QED)',
          action: '分子量と過剰な回転結合を削減し Lipinski/Veber 領域へ収束',
        },
        stabilize_pocket: {
          label: 'ポケット界面安定化 (-1.0 kcal/mol)',
          action: 'ヒンジ水素結合網の最適化と誘起適合ひずみの低減により ipTM 向上',
        },
      },
      guardrails: {
        low_pocket_plddt: { label: 'ポケット柔軟性が高い（pLDDT / ipTM 低め）', tone: 'warn' },
        ood_scaffold: { label: '適用領域境界付近の骨格（実験検証推奨）', tone: 'warn' },
        competing_poses: { label: '競合結合ポーズが存在（Pose 1 < 65%）', tone: 'warn' },
        high_strain: { label: '配座ひずみまたはポケット過密リスク高', tone: 'alert' },
        covalent_override: { label: '共有結合弾頭を検出（反応速度論の個別評価要）', tone: 'alert' },
        high_confidence: { label: 'マルチモデル高合意・高信頼適用領域内', tone: 'good' },
      },
    },
    deepReasoning: {
      modeLabel: 'AI 推論深度',
      standardBtn: '標準推論',
      deepBtn: 'ディープ推論',
      deepBadge: 'ディープ推論 (Thinking HIGH)',
      standardBadge: '標準推論 (Thinking MEDIUM)',
      traceTitle: '監査可能な多段階推論チェーン（Chain-of-Evidence）',
      traceSubtitle: '界面構造監査 → 物性・毒性トレードオフ → 文献交差検証 → 最終優先度決定の順に根拠を表示',
      confidenceLabel: '推論信頼度',
    },
  },
  en: {
    complexInference: {
      sectionTitle: 'AlphaFold 3 Complex Interface Inference & Boltzmann Pose Distribution',
      sectionSubtitle:
        'Combines pocket pLDDT, H-bond/pi-stacking contact geometry, cavity occupancy, and rotatable-bond entropy to quantify interface ipTM, AF3 Ranking Confidence (0.8·ipTM + 0.2·pTM), and 298 K Boltzmann pose weights.',
      ipTmLabel: 'Interface ipTM',
      rankingScoreLabel: 'AF3 Ranking Score',
      topPoseProbLabel: 'Pose 1 Boltzmann Weight',
      strainLabel: 'Induced-Fit Strain',
      effectiveAffinityLabel: 'Strain-Adjusted ΔG',
      pocketFillLabel: 'Pocket Volume Fill',
      conformalAffinityLabel: '90% Conformal Interval (ΔG)',
      boltzmannCol: 'Boltzmann P(298K)',
      guardrailsTitle: 'Inference Guardrails & Uncertainty Diagnostics',
    },
    xaiDiagnostics: {
      sectionTitle: 'Calibrated Multi-Model Confidence, XAI Score Attribution & Counterfactual Sensitivity',
      sectionSubtitle:
        'Fuses structural confidence, chemical applicability domain, thermodynamic pose dominance, and toxicity certainty into calibrated intervals, SHAP-like factor attribution, and highest-leverage optimization bottlenecks.',
      calibratedConfLabel: 'Calibrated Confidence',
      conformalLogSLabel: '90% Conformal (ESOL LogS)',
      conformalAffinityLabel: '90% Conformal (Docking ΔG)',
      pillars: {
        structural: 'Structural Interface (ipTM)',
        chemicalDomain: 'Chemical Domain (AD)',
        thermodynamic: 'Thermodynamic Dominance',
        safetyCertainty: 'Safety Consensus',
      },
      attributionTitle: 'Explainable Score Attribution (Baseline 50.0)',
      attributionSubtitle: 'Signed marginal contribution of each biophysical and ML signal to the composite score',
      baselineLabel: 'Neutral Baseline 50.0',
      counterfactualTitle: 'Counterfactual "What-If" Sensitivity Inference',
      counterfactualSubtitle: 'Single-lever medicinal chemistry interventions ranked by projected composite score gain',
      topBottleneckBadge: '#1 Bottleneck',
      projectedScorePrefix: 'Projected',
      factors: {
        solubility: 'ESOL Solubility',
        safety: 'Tox21 Safety',
        drug_likeness: 'QED Drug-Likeness',
        oral_admet: 'Oral ADMET / Veber',
        applicability_domain: 'Applicability Domain',
        complex_iptm: 'AF3 Interface ipTM',
        target_moa: 'Target Mechanism (MoA / Glucose-Dependence)',
      },
      levers: {
        improve_solubility: {
          label: 'Boost Solubility (+1.0 LogS)',
          action: 'Introduce polar -OH/-CONH2 handle or disrupt aromatic planarity to raise aqueous LogS',
        },
        reduce_tox_risk: {
          label: 'Lower Tox21 Risk (-15%)',
          action: 'Replace lipophilic or reactive alert motifs (e.g., Cl→F bioisostere) to widen safety margin',
        },
        boost_qed: {
          label: 'Tune Drug-Likeness (+0.15 QED)',
          action: 'Trim excess MW and rotatable bonds to converge inside core Lipinski/Veber space',
        },
        stabilize_pocket: {
          label: 'Stabilize Interface (-1.0 kcal/mol)',
          action: 'Reinforce hinge H-bonds and reduce induced-fit strain to improve ipTM and Pose 1 dominance',
        },
      },
      guardrails: {
        low_pocket_plddt: { label: 'Flexible pocket region (lower pLDDT / ipTM)', tone: 'warn' },
        ood_scaffold: { label: 'Near applicability domain boundary (confirm experimentally)', tone: 'warn' },
        competing_poses: { label: 'Competing binding poses (Pose 1 weight < 65%)', tone: 'warn' },
        high_strain: { label: 'Elevated induced-fit strain or pocket overcrowding', tone: 'alert' },
        covalent_override: { label: 'Potential covalent warhead (evaluate kinetics separately)', tone: 'alert' },
        high_confidence: { label: 'High multi-model consensus inside trusted applicability domain', tone: 'good' },
      },
    },
    deepReasoning: {
      modeLabel: 'AI Reasoning Depth',
      standardBtn: 'Standard',
      deepBtn: 'Deep Thinking',
      deepBadge: 'Deep Reasoning (Thinking HIGH)',
      standardBadge: 'Standard Reasoning (Thinking MEDIUM)',
      traceTitle: 'Auditable Chain-of-Evidence Reasoning Trace',
      traceSubtitle: 'Stepwise synthesis: Pocket/ipTM audit → ADMET/Tox21 trade-offs → Literature verification → Prioritization decision',
      confidenceLabel: 'Confidence',
    },
  },
};
