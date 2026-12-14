import type { Locale } from './types';

export interface V114Copy {
  evolution: {
    title: string;
    subtitle: string;
    runBtn: string;
    runningBtn: string;
    bottlenecksTitle: string;
    trajectoryTitle: string;
    adoptBestBtn: string;
    adoptedToast: string;
    roundLabel: string;
    baselineLabel: string;
    mpoGainLabel: string;
    fihReductionLabel: string;
    safetyGainLabel: string;
    sourceLive: string;
    sourceFallback: string;
  };
  trialsPreInd: {
    title: string;
    subtitle: string;
    queryPlaceholder: string;
    fetchBtn: string;
    fetchingBtn: string;
    exportMdBtn: string;
    printPdfBtn: string;
    totalTrialsLabel: string;
    phaseDistLabel: string;
    emptyState: string;
    colNct: string;
    colStudy: string;
    colPhase: string;
    colStatus: string;
    colSponsor: string;
    preIndPreviewTitle: string;
  };
  modalityLab: {
    title: string;
    subtitle: string;
    tabProtac: string;
    tabAdc: string;
    candidateLabel: string;
    e3Label: string;
    linkerLabel: string;
    darLabel: string;
    adcLinkerLabel: string;
    hookChartTitle: string;
    abbvieLabel: string;
    alphaLabel: string;
    dc50Label: string;
    dmaxLabel: string;
    bystanderLabel: string;
    plasmaT12Label: string;
    releaseLabel: string;
    adcTiLabel: string;
    assembledSmilesLabel: string;
  };
  comboBenchmark: {
    comboTitle: string;
    comboSubtitle: string;
    leadLabel: string;
    partnerLabel: string;
    synergyScoreLabel: string;
    cypOverlapLabel: string;
    qtcRiskLabel: string;
    verdictClean: string;
    verdictMonitor: string;
    verdictAvoid: string;
    benchTitle: string;
    benchSubtitle: string;
    loadSampleBtn: string;
    metricLabel: string;
    csvLabel: string;
    parityChartTitle: string;
    withinHalfLogLabel: string;
  };
}

export const V114_COPY: Record<Locale, V114Copy> = {
  zh: {
    evolution: {
      title: '缺陷驱动多轮自主先导进化（R0 → R3）',
      subtitle: '自动诊断头号候选分子的脱靶、FIH 剂量与 TPP 瓶颈，驱动 AI 药物化学家执行 3 轮定向结构进化并实时重算干实验指标',
      runBtn: '启动 3 轮定向进化',
      runningBtn: 'AI 正在执行 R1→R3 定向进化...',
      bottlenecksTitle: '自动识别的核心成药瓶颈',
      trajectoryTitle: '进化谱系与多轮关键指标收敛曲线',
      adoptBestBtn: '采纳最优进化分子并刷新方案',
      adoptedToast: '已将最优进化分子设为当前主候选！',
      roundLabel: '轮次',
      baselineLabel: 'R0 初始头号分子',
      mpoGainLabel: 'MPO 综合提升',
      fihReductionLabel: 'FIH 日剂量降幅',
      safetyGainLabel: 'SafetyScreen-8 净增洁净靶点',
      sourceLive: 'Gemini AI 实时定向改构 + 服务端化学校验',
      sourceFallback: '确定性药化规则引擎（AI 降级回退）',
    },
    trialsPreInd: {
      title: '全球临床试验竞品情报（ClinicalTrials.gov v2）与 Pre-IND 申报包',
      subtitle: '直连美国国立医学图书馆 ClinicalTrials.gov v2 检索同靶点/同适应症在研管线，一键导出 Pre-IND 立项汇报与 Markush 专利摘要',
      queryPlaceholder: '输入靶点基因或适应症英文关键词（如 WEE1、NLRP3、Triple Negative Breast Cancer）',
      fetchBtn: '检索实时临床管线',
      fetchingBtn: '正在连接 ClinicalTrials.gov v2...',
      exportMdBtn: '导出 Pre-IND / Markush (.md)',
      printPdfBtn: '打印 / 保存 PDF',
      totalTrialsLabel: '匹配临床试验',
      phaseDistLabel: '临床分期分布',
      emptyState: '点击「检索实时临床管线」获取当前靶点或适应症的全球 Phase I/II/III 竞品进展。',
      colNct: 'NCT 编号',
      colStudy: '试验名称与适应症',
      colPhase: '分期',
      colStatus: '状态',
      colSponsor: '申办方',
      preIndPreviewTitle: 'Pre-IND 立项申报书与核心骨架 Markush 专利摘要预览',
    },
    modalityLab: {
      title: '前沿新模态干实验工坊（PROTAC 蛋白降解剂 & ADC 载荷-连接子）',
      subtitle: '突破传统小分子五规则边界，评估靶向蛋白降解三元复合物协同性/Hook 效应与抗体偶联药物旁观者/载药比窗口',
      tabProtac: 'PROTAC 降解剂 (bRo5)',
      tabAdc: 'ADC 载荷-连接子',
      candidateLabel: '基础弹头 / 载荷分子',
      e3Label: 'E3 泛素连接酶配体',
      linkerLabel: '连接链（Linker）类型',
      darLabel: '抗体载药比 (DAR)',
      adcLinkerLabel: 'ADC 连接子化学类型',
      hookChartTitle: 'PROTAC 钟形 Hook 效应降解动力学曲线（0.1 nM → 10 µM）',
      abbvieLabel: 'AbbVie MPS (bRo5)',
      alphaLabel: '三元协同因子 α',
      dc50Label: '预测 DC50',
      dmaxLabel: '最大降解率 Dmax',
      bystanderLabel: '旁观者效应评分',
      plasmaT12Label: '血浆半衰期 t½',
      releaseLabel: '溶酶体释放效率',
      adcTiLabel: 'ADC 治疗指数 TI',
      assembledSmilesLabel: '组装 PROTAC 模块化 SMILES（Warhead · Linker · E3）',
    },
    comboBenchmark: {
      comboTitle: '联合用药协同效应与毒理冲突评估器',
      comboSubtitle: '将当前先导候选分子与临床标准治疗药物（SOC）配对，量化通路合成致死协同度及 CYP3A4 DDI / QTc 叠加毒性风险',
      leadLabel: '当前评估先导分子',
      partnerLabel: '临床标准联合用药（SOC）',
      synergyScoreLabel: 'Bliss 协同评分',
      cypOverlapLabel: 'CYP3A4 联合 DDI 风险',
      qtcRiskLabel: 'QTc / hERG 叠加风险',
      verdictClean: '推荐联用 · 高协同低冲突',
      verdictMonitor: '谨慎联用 · 需监测 DDI/QTc',
      verdictAvoid: '高冲突警示 · 建议调整结构',
      benchTitle: '批量湿实验 CSV 预测拟合回测看板（Parity Benchmark）',
      benchSubtitle: '粘贴或载入真实湿实验 IC50/LogS/hERG 数据 CSV，自动生成预测值 vs 实测值散点图与 R² / RMSE / Spearman ρ 精度指标',
      loadSampleBtn: '载入示例湿实验 CSV',
      metricLabel: '回测指标维度',
      csvLabel: '湿实验 CSV 数据（name, measured_ic50_nm, measured_logs, measured_herg_um）',
      parityChartTitle: '干实验预测值 vs 湿实验实测值拟合散点图（阴影带 ±0.5 log）',
      withinHalfLogLabel: '±0.5 log 命中率',
    },
  },
  ja: {
    evolution: {
      title: '欠陥駆動型マルチラウンド自律リード進化（R0 → R3）',
      subtitle: '先導候補のオフターゲット・FIH 用量・TPP ボトルネックを自動診断し、AI 創薬化学者が 3 ラウンドの標的改変と再評価を実行',
      runBtn: '3 ラウンド自律進化を実行',
      runningBtn: 'AI が R1→R3 構造進化を実行中...',
      bottlenecksTitle: '自動検出された主要ボトルネック',
      trajectoryTitle: '進化系統＆マルチラウンド収束曲線',
      adoptBestBtn: '最優秀進化分子を採用して反映',
      adoptedToast: '最優秀進化分子を現在のリード候補へ反映しました！',
      roundLabel: 'ラウンド',
      baselineLabel: 'R0 初期リード',
      mpoGainLabel: 'MPO スコア改善',
      fihReductionLabel: 'FIH 予測用量削減',
      safetyGainLabel: 'SafetyScreen-8 クリーン増分',
      sourceLive: 'Gemini AI リアルタイム改変＋サーバー化学検証',
      sourceFallback: '決定論的メディシナルケミストリー補完',
    },
    trialsPreInd: {
      title: 'グローバル臨床試験競合（ClinicalTrials.gov v2）＆ Pre-IND 提案パッケージ',
      subtitle: 'ClinicalTrials.gov API v2 に接続し競合パイプラインを取得、Pre-IND 要約と Markush 特許新規性ドラフトを一括出力',
      queryPlaceholder: '標的遺伝子または疾患キーワード（例: WEE1, NLRP3, Breast Cancer）',
      fetchBtn: '最新臨床試験を検索',
      fetchingBtn: 'ClinicalTrials.gov v2 へ接続中...',
      exportMdBtn: 'Pre-IND / Markush 出力 (.md)',
      printPdfBtn: '印刷 / PDF 保存',
      totalTrialsLabel: '該当試験数',
      phaseDistLabel: 'フェーズ分布',
      emptyState: '「最新臨床試験を検索」を押すと Phase I/II/III 競合パイプラインを取得します。',
      colNct: 'NCT 番号',
      colStudy: '試験名・適応症',
      colPhase: 'フェーズ',
      colStatus: '状態',
      colSponsor: 'スポンサー',
      preIndPreviewTitle: 'Pre-IND 候補提案書＆Markush 特許サマリー プレビュー',
    },
    modalityLab: {
      title: '次世代モダリティ・ドライラボ（PROTAC 分解薬 & ADC ペイロード-リンカー）',
      subtitle: 'bRo5 領域の PROTAC 三者複合体協調性/Hook 効果と、ADC バイスタンダー効果・DAR・血漿安定性を定量予測',
      tabProtac: 'PROTAC 分解薬 (bRo5)',
      tabAdc: 'ADC ペイロード-リンカー',
      candidateLabel: 'ベース弾頭 / ペイロード分子',
      e3Label: 'E3 リガーゼリガンド',
      linkerLabel: 'リンカー種別',
      darLabel: '薬物抗体比 (DAR)',
      adcLinkerLabel: 'ADC リンカー化学',
      hookChartTitle: 'PROTAC ベル型 Hook 効果分解曲線（0.1 nM → 10 µM）',
      abbvieLabel: 'AbbVie MPS (bRo5)',
      alphaLabel: '協調係数 α',
      dc50Label: '予測 DC50',
      dmaxLabel: '最大分解率 Dmax',
      bystanderLabel: 'バイスタンダー効果',
      plasmaT12Label: '血漿半減期 t½',
      releaseLabel: 'リソソーム放出率',
      adcTiLabel: 'ADC 治療指数 TI',
      assembledSmilesLabel: 'モジュール結合 PROTAC SMILES（Warhead · Linker · E3）',
    },
    comboBenchmark: {
      comboTitle: '併用療法シナジー＆DDI/毒性競合チェッカー',
      comboSubtitle: '先導候補を標準治療薬（SOC）とペア評価し、経路シナジーと CYP3A4 DDI / QTc 相加毒性リスクを定量化',
      leadLabel: '評価リード分子',
      partnerLabel: '標準治療併用薬（SOC）',
      synergyScoreLabel: 'Bliss シナジー指数',
      cypOverlapLabel: 'CYP3A4 併用 DDI リスク',
      qtcRiskLabel: 'QTc / hERG 相加リスク',
      verdictClean: '併用推奨 · 高シナジー・低競合',
      verdictMonitor: '注意併用 · DDI/QTc モニタ推奨',
      verdictAvoid: '高リスク警告 · 構造調整推奨',
      benchTitle: '一括ウェットラボ CSV 予測精度ベンチマーク（Parity Plot）',
      benchSubtitle: '実測 IC50/LogS/hERG の CSV を読み込み、予測 vs 実測散布図と R² / RMSE / Spearman ρ を自動算出',
      loadSampleBtn: 'サンプル実測 CSV を読込',
      metricLabel: '検証メトリクス',
      csvLabel: 'ウェットラボ CSV（name, measured_ic50_nm, measured_logs, measured_herg_um）',
      parityChartTitle: '予測値 vs 実測値 パリティ散布図（±0.5 log 許容帯）',
      withinHalfLogLabel: '±0.5 log 適合率',
    },
  },
  en: {
    evolution: {
      title: 'Defect-Driven Multi-Round Autonomous Lead Evolution (R0 → R3)',
      subtitle: 'Diagnoses exact off-target, FIH dose, and TPP bottlenecks on the lead candidate and drives 3 targeted AI medicinal chemistry rounds with live dry-lab re-scoring',
      runBtn: 'Run 3-Round Targeted Evolution',
      runningBtn: 'Evolving R1 → R3 Analogs...',
      bottlenecksTitle: 'Diagnosed Liability Bottlenecks',
      trajectoryTitle: 'Evolutionary Lineage & Multi-Round Convergence Trajectory',
      adoptBestBtn: 'Adopt Best Evolved Analog',
      adoptedToast: 'Adopted top evolved analog into active dossier!',
      roundLabel: 'Round',
      baselineLabel: 'R0 Initial Lead',
      mpoGainLabel: 'MPO Composite Gain',
      fihReductionLabel: 'FIH Dose Reduction',
      safetyGainLabel: 'SafetyScreen-8 Clean Delta',
      sourceLive: 'Live Gemini MedChem Evolution + Server Verification',
      sourceFallback: 'Deterministic MedChem Evolution Fallback',
    },
    trialsPreInd: {
      title: 'Live ClinicalTrials.gov v2 Pipeline Intelligence & Pre-IND Dossier',
      subtitle: 'Queries live global Phase I/II/III clinical studies via ClinicalTrials.gov API v2 and compiles a printable Pre-IND & Markush IP Summary',
      queryPlaceholder: 'Enter target gene or indication (e.g., WEE1, NLRP3, Triple Negative Breast Cancer)',
      fetchBtn: 'Fetch Live Trials',
      fetchingBtn: 'Querying ClinicalTrials.gov v2...',
      exportMdBtn: 'Export Pre-IND / Markush (.md)',
      printPdfBtn: 'Print / Save PDF',
      totalTrialsLabel: 'Matched Studies',
      phaseDistLabel: 'Phase Distribution',
      emptyState: 'Click "Fetch Live Trials" to retrieve active Phase I/II/III competitors for this target or indication.',
      colNct: 'NCT ID',
      colStudy: 'Study Title & Conditions',
      colPhase: 'Phase',
      colStatus: 'Status',
      colSponsor: 'Sponsor',
      preIndPreviewTitle: 'Pre-IND Nomination & Markush Claim Summary Preview',
    },
    modalityLab: {
      title: 'Next-Gen Modality Dry-Lab (PROTAC Degrader & ADC Payload-Linker)',
      subtitle: 'Extends dry-lab evaluation into bRo5 PROTAC ternary cooperativity / Hook-Effect dynamics and ADC DAR / bystander / plasma stability',
      tabProtac: 'PROTAC Degrader (bRo5)',
      tabAdc: 'ADC Payload-Linker',
      candidateLabel: 'Base Warhead / Payload',
      e3Label: 'E3 Ligase Recruiter',
      linkerLabel: 'PROTAC Linker Chemistry',
      darLabel: 'Drug-to-Antibody Ratio (DAR)',
      adcLinkerLabel: 'ADC Linker Chemistry',
      hookChartTitle: 'PROTAC Bell-Shaped Hook-Effect Degradation Curve (0.1 nM → 10 µM)',
      abbvieLabel: 'AbbVie MPS (bRo5)',
      alphaLabel: 'Cooperativity α',
      dc50Label: 'Predicted DC50',
      dmaxLabel: 'Max Degradation Dmax',
      bystanderLabel: 'Bystander Effect Score',
      plasmaT12Label: 'Plasma Half-Life t½',
      releaseLabel: 'Lysosomal Release',
      adcTiLabel: 'ADC Therapeutic Index',
      assembledSmilesLabel: 'Modular PROTAC Assembly SMILES (Warhead · Linker · E3)',
    },
    comboBenchmark: {
      comboTitle: 'Combination Therapy Synergy & DDI / QTc Clash Checker',
      comboSubtitle: 'Pairs the lead candidate with clinical Standard-of-Care (SOC) partners to score pathway synergy alongside overlapping CYP3A4 DDI and QTc cardiac liability',
      leadLabel: 'Active Lead Candidate',
      partnerLabel: 'Clinical SOC Partner',
      synergyScoreLabel: 'Bliss Synergy Score',
      cypOverlapLabel: 'Combined CYP3A4 DDI',
      qtcRiskLabel: 'Additive QTc / hERG Risk',
      verdictClean: 'Synergistic & Clean Combo',
      verdictMonitor: 'Monitor DDI / QTc in Combo',
      verdictAvoid: 'Overlapping Toxicity Warning',
      benchTitle: 'Batch Wet-Lab CSV Parity & Calibration Benchmark',
      benchSubtitle: 'Load or paste experimental IC50/LogS/hERG CSV measurements to compute R², RMSE, MAE, Spearman ρ, and a live Predicted vs Measured parity scatter plot',
      loadSampleBtn: 'Load Sample Wet-Lab CSV',
      metricLabel: 'Benchmark Metric',
      csvLabel: 'Wet-Lab CSV (name, measured_ic50_nm, measured_logs, measured_herg_um)',
      parityChartTitle: 'Predicted vs Measured Parity Scatter Plot (±0.5 log shaded band)',
      withinHalfLogLabel: 'Within ±0.5 log',
    },
  },
};
