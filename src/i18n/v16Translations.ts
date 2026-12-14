import type { Locale } from './types';
import type {
  ActiveLearningAction,
  ConEvidenceCode,
  ContradictionCode,
  DecisionGateLevel,
  ProEvidenceCode,
  ResistanceStatus,
  VerificationGateCode,
} from '../scientific/advancedInference';
import type { RGroupTransformId } from '../scientific/leadOptimization';

export interface V16TranslationBundle {
  redTeam: {
    title: string;
    subtitle: string;
    gateLabel: string;
    gateScore: string;
    proTitle: string;
    conTitle: string;
    contradictionsTitle: string;
    noContradictions: string;
    checklistTitle: string;
    aiCritiqueTitle: string;
    aiCounterArgs: string;
    aiUnresolvedRisks: string;
    aiCriticalGate: string;
    gates: Record<DecisionGateLevel, string>;
    proLabels: Record<ProEvidenceCode, string>;
    conLabels: Record<ConEvidenceCode, string>;
    contradictionLabels: Record<ContradictionCode, string>;
    checklistLabels: Record<VerificationGateCode, string>;
  };
  activeLearning: {
    title: string;
    subtitle: string;
    incumbentLabel: string;
    waveTitle: string;
    uncertaintyDropLabel: string;
    colMolecule: string;
    colScoreSigma: string;
    colEi: string;
    colUcb: string;
    colNovelty: string;
    colInfoGain: string;
    colStrategy: string;
    actions: Record<ActiveLearningAction, string>;
    actionHints: Record<ActiveLearningAction, string>;
  };
  mutational: {
    title: string;
    subtitle: string;
    mostResilient: string;
    selectMutation: string;
    colCandidate: string;
    colWt: string;
    colRobustness: string;
    foldSuffix: string;
    statuses: Record<ResistanceStatus, string>;
  };
  beamSearch: {
    title: string;
    subtitle: string;
    exploredLabel: string;
    beamWidthLabel: string;
    pathLabel: string;
    deltaScore: string;
    deltaLogS: string;
    deltaTox: string;
    deltaDock: string;
    deltaIpTm: string;
    inspectBtn: string;
    addBtn: string;
    emptyNote: string;
    transforms: Record<RGroupTransformId, string>;
  };
}

export const V16_TRANSLATIONS: Record<Locale, V16TranslationBundle> = {
  zh: {
    redTeam: {
      title: '对抗式科学审校（Red-Team Critic）与正反证据矩阵',
      subtitle: '独立交叉核查结构置信、化学适用域、构象熵与毒理警示之间的潜在矛盾，输出可审计的 Go / No-Go 决策门控',
      gateLabel: '推进门控判定',
      gateScore: '审校就绪分',
      proTitle: '支持推进证据 (Pro)',
      conTitle: '反方质疑与风险 (Con)',
      contradictionsTitle: '跨模型矛盾冲突检测',
      noContradictions: '当前未检出跨模型显著矛盾，各维度信号方向一致。',
      checklistTitle: '必做湿实验证伪门控 (Falsification Gates)',
      aiCritiqueTitle: 'Gemini 审校 Agent 反方质询摘要',
      aiCounterArgs: '反方核心论点',
      aiUnresolvedRisks: '未决风险',
      aiCriticalGate: '最关键一票否决实验',
      gates: {
        GO: 'GO · 建议推进',
        CONDITIONAL_GO: 'CONDITIONAL GO · 附条件推进',
        NO_GO: 'NO-GO · 建议重构优化',
      },
      proLabels: {
        strong_af3_interface: 'AF3 复合物界面置信度高',
        dominant_boltzmann_pose: '298K 玻尔兹曼主构象收敛明确',
        clean_tox_profile: 'Tox21 低风险且无结构警示片段',
        favorable_solubility: 'ESOL 水溶性处于理想口服区间',
        lipinski_veber_compliant: '严格满足 Lipinski / Veber 类药规则',
        high_calibrated_confidence: '多模型校准综合置信度高',
      },
      conLabels: {
        ood_chemical_space: '骨架偏离训练集适用域（外推风险）',
        elevated_tox_or_alerts: 'Tox21 风险偏高或检出反应性/毒性警示',
        poor_aqueous_solubility: '水溶性偏低，存在溶出受限风险',
        wide_conformal_uncertainty: '90% 保形不确定度区间较宽',
        high_induced_fit_strain: '口袋诱导契合张力偏高（存在位阻风险）',
        competing_docking_poses: '多个构象自由能接近，结合模式存在竞争',
      },
      contradictionLabels: {
        high_iptm_low_ad: '结构界面 ipTM 较高，但化学空间处于适用域外（需警惕假阳性）',
        strong_affinity_high_tox: '预测结合亲和力强，但伴随 Tox21 毒理/结构警示冲突',
        good_score_competing_poses: '综合评分较高，但热力学主构象占比不足 65%',
        covalent_selectivity_risk: '含共价弹头片段，需在亲和力之外严格审查脱靶选择性',
        high_qed_poor_solubility: 'QED 类药性高但 ESOL 预测溶解度偏低',
        high_strain_override: '原始对接亲和力乐观，但扣除构象应变能后有效结合能明显回落',
      },
      checklistLabels: {
        gate_spr_itc_binding: 'SPR / ITC 直接结合亲和力与动力学解离测定',
        gate_kinetic_solubility: 'pH 7.4 动力学溶解度与 LogD 实测校验',
        gate_cyp_herg_tox: 'hERG 通道抑制、CYP 抑制与肝细胞毒性初筛',
        gate_offtarget_kinome: '关键脱靶面板（激酶组 / 同源亚型）选择性谱测定',
        gate_covalent_ms_audit: '完整蛋白液质联用（Intact-MS）共价修饰位点与 GSH 反应性审计',
      },
    },
    activeLearning: {
      title: '贝叶斯主动学习与湿实验信息增益推理 (EI / UCB)',
      subtitle: '结合综合得分、90% 共形不确定度 σ 与骨架新颖度，识别最值得优先验证的「利用型」与「高信息增益探索型」候选',
      incumbentLabel: '当前基线最高分',
      waveTitle: '推荐首轮最小湿实验验证组合 (Next-Wave Panel)',
      uncertaintyDropLabel: '预计模型不确定度收窄',
      colMolecule: '候选分子',
      colScoreSigma: '预测均值 ± σ',
      colEi: '预期增益 (EI)',
      colUcb: 'UCB 采集分',
      colNovelty: '骨架新颖度',
      colInfoGain: '信息价值',
      colStrategy: '主动学习策略',
      actions: {
        EXPLOIT: '直接推进 (Exploit)',
        EXPLORE: '优先探索 (Explore)',
        DEFER: '暂缓观察 (Defer)',
      },
      actionHints: {
        EXPLOIT: '高得分且置信稳健，适合作为首轮活性验证主力',
        EXPLORE: '不确定度与骨架新颖度高，实测可最大幅校准模型',
        DEFER: '本轮边际信息增益较低，待首轮反馈后复评',
      },
    },
    mutational: {
      title: '靶点口袋突变耐药推理（ΔΔG_mut · Ki 倍率 · ΔipTM）',
      subtitle: '基于结合口袋残基位阻、氢键依赖与共价锚点，推理临床/遗传热点突变对候选分子亲和力与界面置信度的冲击',
      mostResilient: '最佳抗耐药候选',
      selectMutation: '当前解析突变位点',
      colCandidate: '候选分子',
      colWt: '野生型 ΔG',
      colRobustness: '抗突变鲁棒分',
      foldSuffix: '× Ki',
      statuses: {
        RESILIENT: '保持敏感',
        MODERATE_SHIFT: '轻中度漂移',
        RESISTANT_LOSS: '高耐药失活风险',
      },
    },
    beamSearch: {
      title: '多步组合式先导优化束搜索（Parent → Gen 1 → Gen 2）',
      subtitle: '基于 Beam Search 自动串联两步互补药物化学修饰，过滤 Lipinski 退化分支并输出帕累托演进轨迹',
      exploredLabel: '已搜索化学节点',
      beamWidthLabel: '束宽 (Beam)',
      pathLabel: '两步演进路径',
      deltaScore: 'Δ评分',
      deltaLogS: 'ΔLogS',
      deltaTox: 'ΔTox21',
      deltaDock: 'Δ对接 ΔG',
      deltaIpTm: 'ΔipTM',
      inspectBtn: '检视 Gen 2',
      addBtn: '加入工作台',
      emptyNote: '当前母核暂未发现满足类药约束的两步增益路径。',
      transforms: {
        fluorination: '氟代 (-F)',
        hydroxylation: '羟基化 (-OH)',
        methylation: '魔法甲基 (-CH3)',
        methoxylation: '甲氧基 (-OCH3)',
        trifluoromethyl: '三氟甲基 (-CF3)',
        'solubilizing-amide': '增溶酰胺 (-CONH2)',
        'cl-to-f-bioisostere': 'Cl→F 等排替换',
        'acid-to-amide': '羧酸→酰胺',
      },
    },
  },
  ja: {
    redTeam: {
      title: '敵対的科学レビュー（Red-Team Critic）＆賛否エビデンス行列',
      subtitle: '構造信頼度・化学適用領域・配座エントロピー・毒性警告間の矛盾を自動監査し、Go / No-Go ゲートを判定します',
      gateLabel: '進行ゲート判定',
      gateScore: '監査スコア',
      proTitle: '推進根拠 (Pro)',
      conTitle: '反証・リスク指摘 (Con)',
      contradictionsTitle: 'モデル間矛盾の検出',
      noContradictions: 'モデル間の顕著な矛盾は検出されませんでした。',
      checklistTitle: '必須ウェット実験検証ゲート',
      aiCritiqueTitle: 'Gemini 監査 Agent 反証サマリー',
      aiCounterArgs: '主要な反論ポイント',
      aiUnresolvedRisks: '未解決リスク',
      aiCriticalGate: '最重要 Go/No-Go 実験',
      gates: {
        GO: 'GO · 推進推奨',
        CONDITIONAL_GO: 'CONDITIONAL GO · 条件付き推進',
        NO_GO: 'NO-GO · 構造再設計推奨',
      },
      proLabels: {
        strong_af3_interface: 'AF3 複合体界面 ipTM が高水準',
        dominant_boltzmann_pose: '298K Boltzmann 主ポーズが明確に収束',
        clean_tox_profile: 'Tox21 低リスクかつ構造警告なし',
        favorable_solubility: 'ESOL 溶解度が経口好適域',
        lipinski_veber_compliant: 'Lipinski / Veber 基準を完全充足',
        high_calibrated_confidence: 'マルチモデル較正信頼度が高い',
      },
      conLabels: {
        ood_chemical_space: '化学空間が学習適用領域外（外挿リスク）',
        elevated_tox_or_alerts: 'Tox21 毒性リスク高または構造警告検出',
        poor_aqueous_solubility: '水溶性が低く溶出律速リスクあり',
        wide_conformal_uncertainty: '90% 共形予測区間が広い',
        high_induced_fit_strain: 'ポケット誘導適合歪みが高い',
        competing_docking_poses: '複数ポーズの自由エネルギーが競合',
      },
      contradictionLabels: {
        high_iptm_low_ad: '界面 ipTM は高いが化学適用領域外（偽陽性に注意）',
        strong_affinity_high_tox: '結合親和性は強いが Tox21 毒性警告と相反',
        good_score_competing_poses: '総合点は高いが Pose 1 占有率が 65% 未満',
        covalent_selectivity_risk: '共有結合弾頭を含みオフターゲット選択性監査が必須',
        high_qed_poor_solubility: 'QED 良好だが ESOL 予測溶解度が低い',
        high_strain_override: '見かけの ΔG は良好だが歪み補正後の実効親和力が低下',
      },
      checklistLabels: {
        gate_spr_itc_binding: 'SPR / ITC による直接結合親和性・解離速度測定',
        gate_kinetic_solubility: 'pH 7.4 動的溶解度および LogD 実測検証',
        gate_cyp_herg_tox: 'hERG 阻害・CYP 阻害・肝細胞毒性スクリーニング',
        gate_offtarget_kinome: '主要オフターゲット（キノーム・相同体）選択性評価',
        gate_covalent_ms_audit: 'Intact-MS 共有結合部位同定および GSH 反応性試験',
      },
    },
    activeLearning: {
      title: 'ベイズ能動学習・実験情報利得推論 (EI / UCB)',
      subtitle: '総合スコア・90% 共形不確実性 σ・骨格新規性を統合し、「活用型 (Exploit)」と「探索型 (Explore)」候補を選別します',
      incumbentLabel: '現バッチ最高スコア',
      waveTitle: '推奨第 1 波ウェット実験パネル (Next-Wave)',
      uncertaintyDropLabel: '予測不確実性低減見込み',
      colMolecule: '候補分子',
      colScoreSigma: '予測平均 ± σ',
      colEi: '期待改善量 (EI)',
      colUcb: 'UCB 獲得値',
      colNovelty: '骨格新規性',
      colInfoGain: '情報価値',
      colStrategy: '能動学習戦略',
      actions: {
        EXPLOIT: '即時検証 (Exploit)',
        EXPLORE: '優先探索 (Explore)',
        DEFER: '保留 (Defer)',
      },
      actionHints: {
        EXPLOIT: '高スコア・高信頼のため主力検証候補として推奨',
        EXPLORE: '不確実性と新規性が高くモデル較正効果が最大',
        DEFER: '今波の限界情報利得が低いため次波で再評価',
      },
    },
    mutational: {
      title: '標的ポケット変異耐性推論（ΔΔG_mut · Ki 倍率 · ΔipTM）',
      subtitle: 'ポケット残基の立体障害・水素結合依存・共有結合点を基に、臨床・遺伝変異による親和力変化を推論します',
      mostResilient: '最優秀耐性ロバスト候補',
      selectMutation: '選択中の変異部位',
      colCandidate: '候補分子',
      colWt: '野生型 ΔG',
      colRobustness: '耐変異ロバスト度',
      foldSuffix: '× Ki',
      statuses: {
        RESILIENT: '感受性維持',
        MODERATE_SHIFT: '中程度シフト',
        RESISTANT_LOSS: '高度耐性リスク',
      },
    },
    beamSearch: {
      title: '多段階リード最適化ビーム探索（Parent → Gen 1 → Gen 2）',
      subtitle: 'Beam Search で相補的な 2 段階修飾を自動探索し、Lipinski 悪化枝を枝刈りしてパレート進化経路を提示します',
      exploredLabel: '探索ノード数',
      beamWidthLabel: 'ビーム幅',
      pathLabel: '2 段階修飾パス',
      deltaScore: 'Δスコア',
      deltaLogS: 'ΔLogS',
      deltaTox: 'ΔTox21',
      deltaDock: 'Δ結合 ΔG',
      deltaIpTm: 'ΔipTM',
      inspectBtn: 'Gen 2 を解析',
      addBtn: 'ワークスペースへ追加',
      emptyNote: '現在の母核ではドラッガビリティ制約を満たす 2 段階改善経路が見つかりませんでした。',
      transforms: {
        fluorination: 'フッ素化 (-F)',
        hydroxylation: '水酸化 (-OH)',
        methylation: 'マジックメチル (-CH3)',
        methoxylation: 'メトキシ化 (-OCH3)',
        trifluoromethyl: 'トリフルオロメチル (-CF3)',
        'solubilizing-amide': '可溶化アミド (-CONH2)',
        'cl-to-f-bioisostere': 'Cl→F 等価体置換',
        'acid-to-amide': 'カルボン酸→アミド',
      },
    },
  },
  en: {
    redTeam: {
      title: 'Adversarial Red-Team Critic & Pro/Con Evidence Matrix',
      subtitle: 'Cross-audits structural ipTM, chemical applicability domain, pose entropy, and toxicity signals to detect contradictions and issue a Go / No-Go gate',
      gateLabel: 'Decision Gate',
      gateScore: 'Readiness Score',
      proTitle: 'Supporting Evidence (Pro)',
      conTitle: 'Red-Team Challenges (Con)',
      contradictionsTitle: 'Cross-Model Contradiction Detection',
      noContradictions: 'No severe cross-model contradictions detected; all signals align coherently.',
      checklistTitle: 'Mandatory Wet-Lab Falsification Gates',
      aiCritiqueTitle: 'Gemini Critic Agent Red-Team Synthesis',
      aiCounterArgs: 'Core Counter-Arguments',
      aiUnresolvedRisks: 'Unresolved Risks',
      aiCriticalGate: 'Decisive Go/No-Go Assay',
      gates: {
        GO: 'GO · Advance Lead',
        CONDITIONAL_GO: 'CONDITIONAL GO · Gate Required',
        NO_GO: 'NO-GO · Redesign Recommended',
      },
      proLabels: {
        strong_af3_interface: 'High AF3 protein-ligand interface ipTM',
        dominant_boltzmann_pose: 'Converged 298K Boltzmann top binding pose',
        clean_tox_profile: 'Low Tox21 risk with zero structural alerts',
        favorable_solubility: 'ESOL solubility within favorable oral window',
        lipinski_veber_compliant: 'Fully Lipinski & Veber compliant',
        high_calibrated_confidence: 'High multi-model calibrated confidence',
      },
      conLabels: {
        ood_chemical_space: 'Scaffold lies outside training applicability domain',
        elevated_tox_or_alerts: 'Elevated Tox21 risk or reactive structural alert',
        poor_aqueous_solubility: 'Low aqueous solubility risks dissolution-limited exposure',
        wide_conformal_uncertainty: 'Wide 90% conformal uncertainty interval',
        high_induced_fit_strain: 'Elevated induced-fit conformational strain in pocket',
        competing_docking_poses: 'Competing docking poses within narrow energy window',
      },
      contradictionLabels: {
        high_iptm_low_ad: 'High structural ipTM conflicts with out-of-domain scaffold (false-positive risk)',
        strong_affinity_high_tox: 'Strong predicted binding affinity conflicts with Tox21 safety alert',
        good_score_competing_poses: 'High composite score despite <65% Boltzmann top-pose dominance',
        covalent_selectivity_risk: 'Covalent warhead requires stringent off-target selectivity audit',
        high_qed_poor_solubility: 'Favorable QED drug-likeness conflicts with low predicted ESOL LogS',
        high_strain_override: 'Optimistic raw docking ΔG drops notably after induced-fit strain correction',
      },
      checklistLabels: {
        gate_spr_itc_binding: 'Direct SPR / ITC binding affinity & dissociation kinetics',
        gate_kinetic_solubility: 'pH 7.4 kinetic solubility & LogD experimental measurement',
        gate_cyp_herg_tox: 'hERG channel, CYP inhibition & hepatocyte cytotoxicity panel',
        gate_offtarget_kinome: 'Off-target selectivity profiling (kinome / paralog isoforms)',
        gate_covalent_ms_audit: 'Intact-protein LC-MS covalent adduct site & GSH reactivity audit',
      },
    },
    activeLearning: {
      title: 'Bayesian Active Learning & Expected Information Gain (EI / UCB)',
      subtitle: 'Combines composite score, 90% conformal uncertainty σ, and scaffold novelty to separate Exploit leads from high-information-gain Explore candidates',
      incumbentLabel: 'Current Best Score',
      waveTitle: 'Recommended Minimal Next-Wave Assay Panel',
      uncertaintyDropLabel: 'Projected Uncertainty Drop',
      colMolecule: 'Candidate',
      colScoreSigma: 'Mean ± σ',
      colEi: 'Expected Imp. (EI)',
      colUcb: 'UCB Score',
      colNovelty: 'Novelty',
      colInfoGain: 'Info Gain',
      colStrategy: 'Acquisition Strategy',
      actions: {
        EXPLOIT: 'Advance (Exploit)',
        EXPLORE: 'Assay First (Explore)',
        DEFER: 'Defer Wave',
      },
      actionHints: {
        EXPLOIT: 'High score with solid confidence — primary validation candidate',
        EXPLORE: 'High uncertainty & novelty — assaying yields maximum model calibration gain',
        DEFER: 'Lower marginal utility in Wave 1; revisit after experimental update',
      },
    },
    mutational: {
      title: 'Target Pocket Mutational Resistance Inference (ΔΔG_mut · Ki Fold · ΔipTM)',
      subtitle: 'Simulates clinical & hereditary pocket mutations across steric clash, H-bond loss, and covalent anchor disruption to score candidate robustness',
      mostResilient: 'Most Resilient Lead',
      selectMutation: 'Active Hotspot Mutation',
      colCandidate: 'Candidate',
      colWt: 'Wild-Type ΔG',
      colRobustness: 'Robustness',
      foldSuffix: '× Ki',
      statuses: {
        RESILIENT: 'Resilient',
        MODERATE_SHIFT: 'Moderate Shift',
        RESISTANT_LOSS: 'Resistance Risk',
      },
    },
    beamSearch: {
      title: 'Multi-Step Beam-Search Lead Optimization (Parent → Gen 1 → Gen 2)',
      subtitle: 'Chains two complementary medicinal chemistry edits via beam search, pruning Lipinski regressions to surface top Pareto optimization trajectories',
      exploredLabel: 'Nodes Explored',
      beamWidthLabel: 'Beam Width',
      pathLabel: 'Two-Step Trajectory',
      deltaScore: 'ΔScore',
      deltaLogS: 'ΔLogS',
      deltaTox: 'ΔTox21',
      deltaDock: 'ΔDock ΔG',
      deltaIpTm: 'ΔipTM',
      inspectBtn: 'Inspect Gen 2',
      addBtn: 'Add to Workspace',
      emptyNote: 'No two-step druglike trajectory improved upon the current scaffold.',
      transforms: {
        fluorination: 'Fluoro (-F)',
        hydroxylation: 'Hydroxy (-OH)',
        methylation: 'Magic Methyl (-CH3)',
        methoxylation: 'Methoxy (-OCH3)',
        trifluoromethyl: 'Trifluoromethyl (-CF3)',
        'solubilizing-amide': 'Carboxamide (-CONH2)',
        'cl-to-f-bioisostere': 'Cl→F Bioisostere',
        'acid-to-amide': 'Acid→Amide',
      },
    },
  },
};
