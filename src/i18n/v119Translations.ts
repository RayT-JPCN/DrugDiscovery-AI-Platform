import type { Locale } from './types';

export interface V119LocaleCopy {
  ddiLab: {
    title: string;
    subtitle: string;
    verdictClear: string;
    verdictStudy: string;
    verdictRestrict: string;
    cmaxLabel: string;
    ppiRiskLabel: string;
    tdiAlertsTitle: string;
    tdiNone: string;
    cypTableTitle: string;
    colIsoform: string;
    colIc50: string;
    colR1: string;
    colTdi: string;
    colInd: string;
    colFm: string;
    colTrigger: string;
    transporterTitle: string;
    colTransporter: string;
    colSubRisk: string;
    colInhIc50: string;
    colInhRisk: string;
    colNote: string;
    coMedTitle: string;
    colDrug: string;
    colRole: string;
    colPathway: string;
    colAucFold: string;
    colFdaAction: string;
    protocolTitle: string;
    rolePerp: string;
    roleVictim: string;
  };
  saltCmcLab: {
    title: string;
    subtitle: string;
    ionClassLabel: string;
    topSaltLabel: string;
    foodEffectLabel: string;
    shelfLifeLabel: string;
    saltTableTitle: string;
    colCounterion: string;
    colForm: string;
    colDeltaPka: string;
    colSolGain: string;
    colHygro: string;
    colGenotox: string;
    colScore: string;
    dissolutionTitle: string;
    dissolutionHint: string;
    degradationTitle: string;
    colStress: string;
    colLoss7d: string;
    colMotif: string;
    colMitigation: string;
    foodFastOrFed: string;
    foodTakeWithFood: string;
    foodTakeFasted: string;
    shelfRobust: string;
    shelfProtective: string;
    shelfLiability: string;
    recommendedTag: string;
  };
  phase2Enpv: {
    title: string;
    subtitle: string;
    designTwoArm: string;
    designSingleArm: string;
    prevalenceLabel: string;
    cdxSensLabel: string;
    ctrlRateLabel: string;
    trtRateLabel: string;
    powerLabel: string;
    alphaLabel: string;
    dropoutLabel: string;
    peakSalesLabel: string;
    enrolledPerArmLabel: string;
    totalEnrolledLabel: string;
    totalScreenedLabel: string;
    enrollmentMonthsLabel: string;
    trialCostLabel: string;
    posWaterfallTitle: string;
    cumPosLabel: string;
    enpvTitle: string;
    baseEnpvLabel: string;
    expectedRdLabel: string;
    verdictHigh: string;
    verdictViable: string;
    verdictPartner: string;
    enrichmentNote: string;
    sitesUnit: string;
    monthsUnit: string;
  };
  tocNav: {
    title: string;
    searchPlaceholder: string;
    expandLabel: string;
    collapseLabel: string;
    groupCore: string;
    groupDmpk: string;
    groupCmc: string;
    groupClinical: string;
    emptyMatch: string;
  };
  fragmentBuilder: {
    title: string;
    subtitle: string;
    groupSolubility: string;
    groupMetabolic: string;
    groupCns: string;
    groupHinge: string;
    undoBtn: string;
    redoBtn: string;
    resetBtn: string;
    pinBtn: string;
    pinnedBtn: string;
    historySteps: string;
    deltaPreviewTitle: string;
  };
}

export const V119_COPY: Record<Locale, V119LocaleCopy> = {
  zh: {
    ddiLab: {
      title: '临床 DDI（药物-药物相互作用）与转运体风险实验室',
      subtitle: '依据 FDA 临床 DDI 指南模拟五大 CYP 抑制/时间依赖性失活 (TDI)/诱导、P-gp/BCRP/OATP1B1 转运体及 6 类高频合并用药 AUC 变化倍数',
      verdictClear: 'FDA 基本模型通过（免临床 DDI）',
      verdictStudy: '需开展临床 DDI / 鸡尾酒试验',
      verdictRestrict: '高风险（需标签限制或结构去险）',
      cmaxLabel: '预测稳态游离 Cmax',
      ppiRiskLabel: 'PPI 抑酸剂胃 pH 敏感风险',
      tdiAlertsTitle: '时间依赖性抑制 (TDI / MBI) 结构警示',
      tdiNone: '未检出呋喃/噻吩/炔烃/环丙胺等典型 MBI 反应代谢物警示',
      cypTableTitle: '五大 CYP 酶抑制、诱导与受害者代谢占比 (fm%)',
      colIsoform: 'CYP 亚型',
      colIc50: '预测 IC50',
      colR1: 'FDA R1 值',
      colTdi: 'TDI / MBI',
      colInd: '诱导风险',
      colFm: '底物 fm%',
      colTrigger: 'FDA 触发判定',
      transporterTitle: '关键药物转运体（P-gp / BCRP / OATP1B1）相互作用',
      colTransporter: '转运体',
      colSubRisk: '底物外排风险',
      colInhIc50: '抑制 IC50',
      colInhRisk: '抑制风险',
      colNote: '临床与吸收提示',
      coMedTitle: '临床高频合并用药 AUC 变化倍数矩阵',
      colDrug: '合并用药',
      colRole: '候选分子角色',
      colPathway: '作用通路',
      colAucFold: '预测 AUC 倍数',
      colFdaAction: 'FDA 临床方案建议',
      protocolTitle: 'FIH 与注册临床 DDI 方案建议',
      rolePerp: '施害者 (Perpetrator)',
      roleVictim: '受害者 (Victim)',
    },
    saltCmcLab: {
      title: 'CMC 盐型/共晶筛选、FaSSIF 食物效应与强制降解实验室',
      subtitle: '基于分子 pKa 自动筛选 10 种药用反离子，模拟 pH 1.2–6.8 / 空腹餐后溶出曲线，并依据 ICH Q1A 定位酸碱/氧化/光照/高温降解薄弱位点',
      ionClassLabel: '解离性质与主 pKa',
      topSaltLabel: '首选盐型 / 共晶',
      foodEffectLabel: 'FeSSIF / FaSSIF 食物效应',
      shelfLifeLabel: 'ICH Q1A 货架稳定性',
      saltTableTitle: '10 种药用盐型与共晶反离子筛选矩阵（按 ΔpKa 与综合评分排序）',
      colCounterion: '反离子 / 共晶配体',
      colForm: '固态形式',
      colDeltaPka: 'ΔpKa',
      colSolGain: '溶解度增益',
      colHygro: '吸湿性',
      colGenotox: 'ICH M7 / 亚硝胺警示',
      colScore: '综合评分',
      dissolutionTitle: 'pH 溶解度与空腹/餐后 (FaSSIF/FeSSIF) 45 分钟溶出曲线',
      dissolutionHint: '虚线为 85% 速释溶出达标线；FeSSIF 显著高于 FaSSIF 时提示明显正向食物效应',
      degradationTitle: 'ICH Q1A 强制降解敏感性热图与包装防护建议',
      colStress: '强制降解条件',
      colLoss7d: '7 天预测降解率',
      colMotif: '化学薄弱位点',
      colMitigation: '处方与包装防护建议',
      foodFastOrFed: '空腹或随餐均可',
      foodTakeWithFood: '建议随餐服药 (正食物效应)',
      foodTakeFasted: '建议空腹服药',
      shelfRobust: '稳健（支持 24 个月室温）',
      shelfProtective: '需避光/防潮/抗氧防护包装',
      shelfLiability: '存在稳定性隐患（建议处方隔离）',
      recommendedTag: '首选',
    },
    phase2Enpv: {
      title: 'Phase II 概念验证（PoC）样本量计算、生物标志物分层与项目 PoS / eNPV 评估',
      subtitle: '交互式调节生物标志物阳性率、检出灵敏度与检验效能，实时测算入组样本量、筛选人数、Phase I→NDA 成功概率瀑布及风控净现值 (rNPV)',
      designTwoArm: '双臂随机对照 (RCT)',
      designSingleArm: '单臂 Simon/Fleming',
      prevalenceLabel: '生物标志物阳性率',
      cdxSensLabel: 'CDx 伴随诊断灵敏度',
      ctrlRateLabel: '对照组应答率 (ORR/达标)',
      trtRateLabel: '试验组预期应答率',
      powerLabel: '检验效能 (Power)',
      alphaLabel: '单侧显著水平 (α)',
      dropoutLabel: '预计脱落率',
      peakSalesLabel: '商业峰值年销售额 ($M)',
      enrolledPerArmLabel: '单臂入组例数',
      totalEnrolledLabel: '总入组例数',
      totalScreenedLabel: '需筛选患者总数',
      enrollmentMonthsLabel: '预计入组周期',
      trialCostLabel: 'Phase II 预估费用',
      posWaterfallTitle: 'Phase I → NDA 分阶段成功概率 (PoS) 瀑布图',
      cumPosLabel: '累计上市成功概率 (LOA)',
      enpvTitle: '风控后项目净现值 (rNPV / eNPV) 情景敏感性',
      baseEnpvLabel: '基准情景 eNPV',
      expectedRdLabel: '折现期望研发投入',
      verdictHigh: '高商业价值 · 优先立项推进',
      verdictViable: '商业回报可行 · 稳步推进 PoC',
      verdictPartner: '建议 BD 合作或进一步优化成药性',
      enrichmentNote: '生物标志物富集预计额外提升应答率',
      sitesUnit: '家中心',
      monthsUnit: '个月',
    },
    tocNav: {
      title: '科研分析模块快跳目录',
      searchPlaceholder: '搜索模块（如 DDI、盐型、Phase II、安全...）',
      expandLabel: '展开目录',
      collapseLabel: '收起目录',
      groupCore: '理化与成药',
      groupDmpk: '药代与安全',
      groupCmc: 'CMC 与工艺',
      groupClinical: '临床与立项',
      emptyMatch: '未找到匹配的模块',
    },
    fragmentBuilder: {
      title: '可视化药化片段拼装器（Click-to-Attach Builder）',
      subtitle: '无需手写 SMILES，按药化目的点击即可在当前骨架上挂载基团，支持多步撤销/重做与实时理化性质差值预览',
      groupSolubility: '水溶与成盐',
      groupMetabolic: '代谢封堵',
      groupCns: '紧凑透脑',
      groupHinge: '铰链氢键',
      undoBtn: '撤销',
      redoBtn: '重做',
      resetBtn: '恢复母核',
      pinBtn: 'Pin 对比变体',
      pinnedBtn: '已 Pin',
      historySteps: '步修改',
      deltaPreviewTitle: '相对母核实时差值',
    },
  },
  ja: {
    ddiLab: {
      title: '臨床 DDI（薬物相互作用）＆トランスポーターリスク解析ラボ',
      subtitle: 'FDA ガイダンスに基づき主要5種 CYP 阻害・TDI/MBI・誘導、P-gp/BCRP/OATP1B1、および6種の併用薬 AUC 倍率をシミュレーション',
      verdictClear: 'FDA 基本モデル適合（臨床DDI不要見込）',
      verdictStudy: '臨床 DDI 試験の実施を推奨',
      verdictRestrict: '高リスク（添付文書制限・構造改善要）',
      cmaxLabel: '予測非結合型 Cmax',
      ppiRiskLabel: 'PPI 胃内pH上昇による吸収低下リスク',
      tdiAlertsTitle: '時間依存性阻害 (TDI / MBI) 構造アラート',
      tdiNone: 'フラン・チオフェン・アルキン等の典型 MBI 構造アラートなし',
      cypTableTitle: '主要5種 CYP 酵素阻害・誘導および寄与率 (fm%)',
      colIsoform: 'CYP 分子種',
      colIc50: '予測 IC50',
      colR1: 'FDA R1 値',
      colTdi: 'TDI / MBI',
      colInd: '誘導リスク',
      colFm: '基質 fm%',
      colTrigger: 'FDA 判定',
      transporterTitle: '主要トランスポーター（P-gp / BCRP / OATP1B1）相互作用',
      colTransporter: 'トランスポーター',
      colSubRisk: '基質リスク',
      colInhIc50: '阻害 IC50',
      colInhRisk: '阻害リスク',
      colNote: '臨床・吸収所見',
      coMedTitle: '代表的な併用薬 AUC 変化倍率マトリクス',
      colDrug: '併用薬',
      colRole: '候補薬の役割',
      colPathway: '作用経路',
      colAucFold: '予測 AUC 倍率',
      colFdaAction: 'FDA 臨床プロトコル提案',
      protocolTitle: 'FIH・承認申請に向けた臨床 DDI 推奨事項',
      rolePerp: '加害薬 (Perpetrator)',
      roleVictim: '被害薬 (Victim)',
    },
    saltCmcLab: {
      title: 'CMC 塩/共結晶スクリーニング・FaSSIF 食事影響・強制分解ラボ',
      subtitle: 'pKa に基づく10種カウンターイオン選定、pH 1.2–6.8/FaSSIF/FeSSIF 溶出曲線、ICH Q1A 強制分解リスクを統合評価',
      ionClassLabel: '解離特性・主 pKa',
      topSaltLabel: '推奨塩 / 共結晶',
      foodEffectLabel: 'FeSSIF / FaSSIF 食事影響',
      shelfLifeLabel: 'ICH Q1A 安定性見通し',
      saltTableTitle: '10種医薬用塩・共結晶スクリーニング（ΔpKa・総合評価順）',
      colCounterion: 'カウンターイオン / 共結晶',
      colForm: '固体形態',
      colDeltaPka: 'ΔpKa',
      colSolGain: '溶解度向上',
      colHygro: '吸湿性',
      colGenotox: 'ICH M7 / ニトロソアミン',
      colScore: '総合スコア',
      dissolutionTitle: 'pH 別溶解度および FaSSIF/FeSSIF 45分溶出プロファイル',
      dissolutionHint: '破線は速放製剤85%溶出基準；FeSSIF > FaSSIF は正の食事影響を示唆',
      degradationTitle: 'ICH Q1A 強制分解リスクマップおよび包装対策',
      colStress: 'ストレス条件',
      colLoss7d: '7日間予測分解率',
      colMotif: '脆弱部位',
      colMitigation: '製剤・包装対策',
      foodFastOrFed: '空腹・食後いずれも可',
      foodTakeWithFood: '食後投与推奨（正の食事影響）',
      foodTakeFasted: '空腹時投与推奨',
      shelfRobust: '良好（室温24ヶ月見込）',
      shelfProtective: '遮光・防湿・抗酸化包装が必要',
      shelfLiability: '安定性課題あり（処方隔離推奨）',
      recommendedTag: '推奨',
    },
    phase2Enpv: {
      title: 'Phase II PoC 症例数計算・バイオマーカー層別化＆PoS / eNPV 評価',
      subtitle: 'バイオマーカー陽性率・CDx感度・検出力を調整し、必要症例数・スクリーニング数・Phase I→NDA 成功確率と rNPV をリアルタイム算出',
      designTwoArm: '2群ランダム化比較 (RCT)',
      designSingleArm: '単群 Simon/Fleming',
      prevalenceLabel: 'バイオマーカー陽性率',
      cdxSensLabel: 'CDx 検査感度',
      ctrlRateLabel: '対照群奏効率',
      trtRateLabel: '試験群期待奏効率',
      powerLabel: '検出力 (Power)',
      alphaLabel: '片側有意水準 (α)',
      dropoutLabel: '脱落率見込',
      peakSalesLabel: 'ピーク売上予測 ($M)',
      enrolledPerArmLabel: '1群あたり登録数',
      totalEnrolledLabel: '総登録症例数',
      totalScreenedLabel: '総スクリーニング数',
      enrollmentMonthsLabel: '見込登録期間',
      trialCostLabel: 'Phase II 概算費用',
      posWaterfallTitle: 'Phase I → NDA 段階別成功確率 (PoS) ウォーターフォール',
      cumPosLabel: '累積承認確率 (LOA)',
      enpvTitle: 'リスク調整後正味現在価値 (rNPV / eNPV) シナリオ分析',
      baseEnpvLabel: 'ベース eNPV',
      expectedRdLabel: '割引期待 R&D 投資',
      verdictHigh: '高事業価値・最優先推進',
      verdictViable: '事業性成立・PoC 推進可',
      verdictPartner: 'パートナリングまたは最適化推奨',
      enrichmentNote: 'バイオマーカー層別化による奏効率上乗せ',
      sitesUnit: '施設',
      monthsUnit: 'ヶ月',
    },
    tocNav: {
      title: '解析モジュール クイック目次',
      searchPlaceholder: 'モジュール検索（DDI、塩型、Phase II など）',
      expandLabel: '目次を開く',
      collapseLabel: '目次を閉じる',
      groupCore: '物性・創薬性',
      groupDmpk: '薬物動態・安全',
      groupCmc: 'CMC・プロセス',
      groupClinical: '臨床・事業評価',
      emptyMatch: '該当するモジュールがありません',
    },
    fragmentBuilder: {
      title: 'ビジュアル薬化フラグメントビルダー（Click-to-Attach）',
      subtitle: 'SMILES手入力不要で主要置換基をクリック付与。Undo/Redo と母核比の物性Δをリアルタイム表示',
      groupSolubility: '溶解性・製塩',
      groupMetabolic: '代謝ブロック',
      groupCns: 'CNS・小型',
      groupHinge: 'ヒンジ水素結合',
      undoBtn: '元に戻す',
      redoBtn: 'やり直す',
      resetBtn: '母核に戻す',
      pinBtn: '比較に Pin',
      pinnedBtn: 'Pin 済',
      historySteps: 'ステップ変更',
      deltaPreviewTitle: '母核からのリアルタイム差分',
    },
  },
  en: {
    ddiLab: {
      title: 'Clinical DDI (Drug-Drug Interaction) & Transporter Risk Simulator',
      subtitle: 'FDA DDI guidance simulation across 5 major CYPs (reversible, TDI/MBI, induction), P-gp/BCRP/OATP1B1 transporters, and 6 clinical co-medication AUC fold-change scenarios',
      verdictClear: 'FDA Basic Model Clear (No Clinical DDI Needed)',
      verdictStudy: 'Clinical DDI / Cocktail Study Required',
      verdictRestrict: 'High DDI Liability (Label Restriction / Redesign)',
      cmaxLabel: 'Predicted Unbound Cmax',
      ppiRiskLabel: 'PPI Gastric Acid-Reduction Victim Risk',
      tdiAlertsTitle: 'Time-Dependent Inhibition (TDI / MBI) Structural Alerts',
      tdiNone: 'No classic reactive-metabolite MBI alerts (furan, thiophene, alkyne, cyclopropylamine) detected',
      cypTableTitle: 'Five Major CYP Isoforms — Inhibition, TDI, Induction & Victim fm%',
      colIsoform: 'CYP Isoform',
      colIc50: 'Est. IC50',
      colR1: 'FDA R1 Ratio',
      colTdi: 'TDI / MBI',
      colInd: 'Induction',
      colFm: 'Victim fm%',
      colTrigger: 'FDA Trigger',
      transporterTitle: 'Key Drug Transporters (P-gp / BCRP / OATP1B1)',
      colTransporter: 'Transporter',
      colSubRisk: 'Substrate Risk',
      colInhIc50: 'Inh. IC50',
      colInhRisk: 'Inhibitor Risk',
      colNote: 'Clinical & Absorption Note',
      coMedTitle: 'Clinical Co-Medication AUC Fold-Change Matrix',
      colDrug: 'Co-Medication',
      colRole: 'Candidate Role',
      colPathway: 'Pathway',
      colAucFold: 'Est. AUC Fold',
      colFdaAction: 'FDA Protocol Guidance',
      protocolTitle: 'FIH & Registration Clinical DDI Recommendations',
      rolePerp: 'Perpetrator',
      roleVictim: 'Victim',
    },
    saltCmcLab: {
      title: 'CMC Salt/Co-Crystal Screening, FaSSIF Food Effect & Forced Degradation Lab',
      subtitle: 'pKa-driven 10 counter-ion salt/co-crystal screen, pH 1.2–6.8 & FaSSIF/FeSSIF dissolution curve, and ICH Q1A forced degradation stress map',
      ionClassLabel: 'Ionization & Primary pKa',
      topSaltLabel: 'Priority Salt / Co-Crystal',
      foodEffectLabel: 'FeSSIF / FaSSIF Food Effect',
      shelfLifeLabel: 'ICH Q1A Shelf-Life Outlook',
      saltTableTitle: '10 Pharmaceutical Counter-Ion & Co-Crystal Screen (Ranked by ΔpKa & Score)',
      colCounterion: 'Counter-Ion / Co-Former',
      colForm: 'Solid Form',
      colDeltaPka: 'ΔpKa',
      colSolGain: 'Sol. Gain',
      colHygro: 'Hygroscopicity',
      colGenotox: 'ICH M7 / Nitrosamine Watch',
      colScore: 'Score',
      dissolutionTitle: 'pH-Solubility & Biorelevant (FaSSIF/FeSSIF) 45-min Dissolution Curve',
      dissolutionHint: 'Dashed line marks 85% immediate-release target; FeSSIF > FaSSIF flags positive food effect',
      degradationTitle: 'ICH Q1A Forced Degradation Vulnerability Map & Packaging Mitigation',
      colStress: 'Stress Condition',
      colLoss7d: 'Est. 7-Day Loss',
      colMotif: 'Vulnerable Motif',
      colMitigation: 'Formulation / Packaging Mitigation',
      foodFastOrFed: 'Fast or Fed Acceptable',
      foodTakeWithFood: 'Take With Food (Positive Food Effect)',
      foodTakeFasted: 'Take Fasted Recommended',
      shelfRobust: 'Robust (24-Month Room Temp)',
      shelfProtective: 'Protective Packaging Required',
      shelfLiability: 'Stability Liability (Mitigate Early)',
      recommendedTag: 'Top Pick',
    },
    phase2Enpv: {
      title: 'Phase II PoC Sample Size, Biomarker Stratification & PoS / eNPV Calculator',
      subtitle: 'Tune biomarker prevalence, CDx sensitivity, effect size, and power to compute exact trial enrollment, screen-fail load, Phase I→NDA PoS waterfall, and rNPV',
      designTwoArm: 'Two-Arm RCT',
      designSingleArm: 'Single-Arm Simon/Fleming',
      prevalenceLabel: 'Biomarker Prevalence',
      cdxSensLabel: 'CDx Assay Sensitivity',
      ctrlRateLabel: 'Control Response Rate',
      trtRateLabel: 'Treatment Response Rate',
      powerLabel: 'Statistical Power',
      alphaLabel: 'One-Sided Alpha (α)',
      dropoutLabel: 'Expected Dropout Rate',
      peakSalesLabel: 'Peak Annual Sales ($M)',
      enrolledPerArmLabel: 'Enrolled / Arm',
      totalEnrolledLabel: 'Total Enrolled N',
      totalScreenedLabel: 'Total Screened N',
      enrollmentMonthsLabel: 'Est. Enrollment',
      trialCostLabel: 'Est. Phase II Cost',
      posWaterfallTitle: 'Phase I → NDA Probability of Success (PoS) Waterfall',
      cumPosLabel: 'Cumulative LOA',
      enpvTitle: 'Risk-Adjusted Net Present Value (rNPV / eNPV) Scenarios',
      baseEnpvLabel: 'Base Case eNPV',
      expectedRdLabel: 'PV Expected R&D',
      verdictHigh: 'High Commercial Value · Priority Advance',
      verdictViable: 'Viable Commercial Case · Advance PoC',
      verdictPartner: 'Consider Partnering or Lead Optimization',
      enrichmentNote: 'Biomarker enrichment projected response uplift',
      sitesUnit: 'sites',
      monthsUnit: 'mo',
    },
    tocNav: {
      title: 'Scientific Section Navigator',
      searchPlaceholder: 'Filter modules (DDI, Salt, Phase II, Safety...)',
      expandLabel: 'Show outline',
      collapseLabel: 'Hide outline',
      groupCore: 'PhysChem & MPO',
      groupDmpk: 'DMPK & Safety',
      groupCmc: 'CMC & Process',
      groupClinical: 'Clinical & PoS',
      emptyMatch: 'No matching modules found',
    },
    fragmentBuilder: {
      title: 'Visual MedChem Fragment Builder (Click-to-Attach)',
      subtitle: 'Click curated medicinal chemistry fragments to modify the live scaffold without typing SMILES — includes Undo/Redo and instant property deltas',
      groupSolubility: 'Solubility & Salt',
      groupMetabolic: 'Metabolic Shield',
      groupCns: 'CNS & Compact',
      groupHinge: 'Hinge H-Bond',
      undoBtn: 'Undo',
      redoBtn: 'Redo',
      resetBtn: 'Reset Parent',
      pinBtn: 'Pin Variant',
      pinnedBtn: 'Pinned',
      historySteps: 'edits',
      deltaPreviewTitle: 'Live Delta vs Parent Scaffold',
    },
  },
};
