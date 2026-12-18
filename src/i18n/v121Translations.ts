import type { Locale } from './types';

export interface V121CopyBundle {
  foodPop: {
    title: string;
    subtitle: string;
    kpiFoodRatio: string;
    kpiDirective: string;
    kpiClearanceSplit: string;
    kpiHalfLife: string;
    curveTitle: string;
    curveFastedLegend: string;
    curveFedLegend: string;
    curveHint: string;
    tableTitle: string;
    colCohort: string;
    colCriteria: string;
    colAucFold: string;
    colCmaxFold: string;
    colRecDose: string;
    colAction: string;
    labelDraftTitle: string;
    directiveWithFood: string;
    directiveFasted: string;
    directiveNoRegard: string;
  };
  s10s5: {
    title: string;
    subtitle: string;
    kpiMec: string;
    kpiPhototox: string;
    kpiPlacental: string;
    kpiWashout: string;
    spectrumTitle: string;
    spectrumThresholdLabel: string;
    spectrumHint: string;
    alertsTitle: string;
    noAlertsMsg: string;
    planTitle: string;
    maleWashoutPrefix: string;
  };
  cdxFunnel: {
    title: string;
    subtitle: string;
    assayLabel: string;
    assayTissueNgs: string;
    assayLiquidCtdna: string;
    assayIhcPcr: string;
    enrolledLabel: string;
    sitesLabel: string;
    kpiScreened: string;
    kpiScreenFail: string;
    kpiDiagBudget: string;
    kpiEnrollMonths: string;
    funnelTitle: string;
    regPathLabel: string;
    checklistTitle: string;
  };
  dossierAndPortfolio: {
    openDossierBtn: string;
    modalTitle: string;
    modalSubtitle: string;
    printPdfBtn: string;
    downloadHtmlBtn: string;
    closeBtn: string;
    secCore: string;
    secClinPharm: string;
    secToxCompliance: string;
    secCdxCommercial: string;
    portfolioTitle: string;
    portfolioSubtitle: string;
    toggleBenchmarksLabel: string;
    quadrantStar: string;
    quadrantDerisk: string;
    quadrantSafe: string;
    quadrantReassess: string;
    selectedAssetTitle: string;
    xAxisLabel: string;
    yAxisLabel: string;
    bubbleLegend: string;
  };
}

export const V121_COPY: Record<Locale, V121CopyBundle> = {
  zh: {
    foodPop: {
      title: '临床药理食物效应与肝/肾功能不全剂量调整实验室',
      subtitle: '联动 BCS 分类、FaSSIF/FeSSIF 溶解度比与肝肾清除占比，模拟空腹 vs 高脂餐 PK 及 Child-Pugh / eGFR 减量方案',
      kpiFoodRatio: '高脂餐 AUC 偏移比',
      kpiDirective: '推荐服药饮食策略',
      kpiClearanceSplit: '肝代谢 (fm) / 肾排泄 (fe)',
      kpiHalfLife: '预测人体终末半衰期',
      curveTitle: '24h 空腹 (Fasted) vs 高脂餐 (Fed) 血浆浓度曲线 (nM)',
      curveFastedLegend: '空腹给药 (Fasted)',
      curveFedLegend: '高脂餐后 (High-Fat Fed)',
      curveHint: '虚线为空腹血药浓度，实线为高脂餐后吸收延迟与溶解增效曲线；用于指导 FIH 食物效应试验设计。',
      tableTitle: '6 类特殊人群（肝损 Child-Pugh A/B/C · 肾损 CKD 3–5 期）暴露与推荐剂量矩阵',
      colCohort: '临床人群分组',
      colCriteria: '肝/肾功能分级标准',
      colAucFold: 'AUC 倍数',
      colCmaxFold: 'Cmax 倍数',
      colRecDose: '推荐日剂量',
      colAction: '说明书剂量调整策略',
      labelDraftTitle: 'FDA / NMPA 说明书「用法用量与特殊人群」草案',
      directiveWithFood: '随餐服用 (With Food)',
      directiveFasted: '空腹服用 (Fasted)',
      directiveNoRegard: '餐前餐后均可',
    },
    s10s5: {
      title: 'ICH S10 光毒性（UV-Vis / 3T3 NRU）与 ICH S5 生殖发育毒理（EFD）实验室',
      subtitle: '自动扫描 290–700 nm 发色团摩尔消光系数（MEC）、眼部黑色素结合与胎盘通透率，推算临床避孕洗脱期',
      kpiMec: '290–700 nm 峰值 MEC',
      kpiPhototox: 'ICH S10 光毒合规判定',
      kpiPlacental: '预测胎盘通透比 (F/M)',
      kpiWashout: '育龄女性避孕洗脱期',
      spectrumTitle: '模拟 UV-Vis 吸收光谱 (260–500 nm) 与 ICH S10 法定豁免红线',
      spectrumThresholdLabel: 'ICH S10 阈值 1,000 L/mol·cm',
      spectrumHint: '阴影区为太阳光 UVA/UVB 波段 (≥290 nm)；若该波段 MEC < 1,000 L·mol⁻¹·cm⁻¹，可依法申请免做光毒动物实验。',
      alertsTitle: '光毒性发色团与胚胎-胎儿发育（EFD）结构/机理警示',
      noAlertsMsg: '未检出高危光毒性多环发色团或经典致畸警示结构。',
      planTitle: 'IND 临床前安评与临床受试者保护执行建议',
      maleWashoutPrefix: '男性伴侣避孕期',
    },
    cdxFunnel: {
      title: '患者分层伴随诊断（CDx）与临床入组筛查漏斗实验室',
      subtitle: '结合靶点生物标志物人群阳性率与检测方法（组织 NGS / 液体活检 ctDNA / PCR），实时测算筛败率、检测预算与入组周期',
      assayLabel: '伴随诊断检测技术路径',
      assayTissueNgs: '组织 NGS 大 Panel',
      assayLiquidCtdna: '液体活检 ctDNA',
      assayIhcPcr: '靶向 RT-PCR / IHC',
      enrolledLabel: '目标入组样本量 (N)',
      sitesLabel: '计划临床中心数 (Sites)',
      kpiScreened: '需预筛查总患者数',
      kpiScreenFail: '预计筛查失败率',
      kpiDiagBudget: '伴随诊断检测总预算',
      kpiEnrollMonths: '预计入组完成周期',
      funnelTitle: '五阶段临床入组转化漏斗（预筛 → 样本质控 → 标志物阳性 → 临床入排 → 随机入组）',
      regPathLabel: 'FDA CDRH / NMPA 伴随诊断申报路径',
      checklistTitle: '临床运营与 CDx 协同开发要点',
    },
    dossierAndPortfolio: {
      openDossierBtn: '打印级 PDF 立项报告',
      modalTitle: '候选分子研发立项与 Pre-IND 综合评审简报（可打印 / 另存 PDF）',
      modalSubtitle: '一站式汇总 2D 结构、核心成药性、PBPK/DDI/食物效应、DILI/ICH M7/S10/S5 及 CDx 与商业 eNPV',
      printPdfBtn: '打印 / 另存为 PDF',
      downloadHtmlBtn: '下载独立 HTML 简报',
      closeBtn: '关闭预览',
      secCore: '01. 核心成药性、人体剂量与商业估值',
      secClinPharm: '02. PBPK 组织分布、临床 DDI 与食物/特殊人群药理',
      secToxCompliance: '03. 转化毒理与监管合规（iDILI / ICH M7 / S10 / S5）',
      secCdxCommercial: '04. 伴随诊断入组漏斗与说明书用药草案',
      portfolioTitle: '跨项目管线资产组合决策矩阵（TPP 达标度 vs 临床风险 vs eNPV 泡泡图）',
      portfolioSubtitle: '将当前工作台、云端管线与历史保存项目置于同一决策坐标系，泡泡面积对应 eNPV 估值，点击气泡查看资产详情',
      toggleBenchmarksLabel: '叠加行业临床标杆参照',
      quadrantStar: '核心优选推进区 (高TPP/低风险)',
      quadrantDerisk: '高价值待脱险区 (高TPP/中高风险)',
      quadrantSafe: '稳健改良区 (中TPP/低风险)',
      quadrantReassess: '重构或止损区',
      selectedAssetTitle: '当前选中管线资产快照',
      xAxisLabel: 'TPP 成药就绪度评分 (0–100 →)',
      yAxisLabel: '综合临床/毒理风险 (0–100 ↑)',
      bubbleLegend: '泡泡面积 = eNPV ($M) · 蓝=当前工作台 · 绿=管线项目 · 紫=历史记录 · 灰=行业标杆',
    },
  },
  ja: {
    foodPop: {
      title: '臨床薬理 食事効果・肝腎機能障害 用量調整ラボ',
      subtitle: 'BCS 分類・FaSSIF/FeSSIF 比・肝腎クリアランス比を連動し、空腹 vs 高脂肪食 PK と Child-Pugh / eGFR 減量基準を算出',
      kpiFoodRatio: '高脂肪食 AUC 変動比',
      kpiDirective: '推奨食事タイミング',
      kpiClearanceSplit: '肝代謝 (fm) / 腎排泄 (fe)',
      kpiHalfLife: '予測ヒト終末半減期',
      curveTitle: '24h 空腹時 (Fasted) vs 高脂肪食後 (Fed) 血漿濃度推移 (nM)',
      curveFastedLegend: '空腹時投与 (Fasted)',
      curveFedLegend: '高脂肪食後 (High-Fat Fed)',
      curveHint: '破線が空腹時、実線が高脂肪食後の吸収遅延・溶解促進プロファイル。FIH 食事効果試験の設計に活用できます。',
      tableTitle: '特殊集団 6 コホート（肝機能 Child-Pugh A/B/C・腎機能 CKD 3–5）曝露・推奨用量マトリクス',
      colCohort: '特殊集団コホート',
      colCriteria: '機能障害基準',
      colAucFold: 'AUC 比',
      colCmaxFold: 'Cmax 比',
      colRecDose: '推奨1日用量',
      colAction: '添付文書 用量調整方針',
      labelDraftTitle: 'FDA / PMDA 添付文書「用法用量・特定背景患者」ドラフト',
      directiveWithFood: '食後投与推奨 (With Food)',
      directiveFasted: '空腹時投与推奨 (Fasted)',
      directiveNoRegard: '食事の影響なし',
    },
    s10s5: {
      title: 'ICH S10 光毒性（UV-Vis / 3T3 NRU）& ICH S5 生殖発生毒性（EFD）ラボ',
      subtitle: '290–700 nm 発色団のモル吸光係数（MEC）・メラニン親和性・胎盤移行率を解析し、臨床避妊ウォッシュアウト期間を算出',
      kpiMec: '290–700 nm 最大 MEC',
      kpiPhototox: 'ICH S10 光毒性判定',
      kpiPlacental: '予測胎盤移行比 (F/M)',
      kpiWashout: '妊娠可能女性 避妊期間',
      spectrumTitle: '模擬 UV-Vis 吸収スペクトル (260–500 nm) と ICH S10 免除基準線',
      spectrumThresholdLabel: 'ICH S10 閾値 1,000 L/mol·cm',
      spectrumHint: '網掛け部は太陽光 UVA/UVB 帯 (≥290 nm)。MEC < 1,000 L·mol⁻¹·cm⁻¹ の場合、光毒性試験の免除根拠となります。',
      alertsTitle: '光毒性発色団・胚胎児発生（EFD）構造／機序アラート',
      noAlertsMsg: '高リスクな光毒性多環発色団や典型的な催奇形性アラートは検出されませんでした。',
      planTitle: 'IND 安全性評価・臨床被験者保護アクションプラン',
      maleWashoutPrefix: '男性パートナー避妊期間',
    },
    cdxFunnel: {
      title: '患者層別化 コンパニオン診断（CDx）＆臨床組入れスクリーニング・ファネル',
      subtitle: '標的バイオマーカー陽性率とアッセイ手法（組織 NGS / リキッド ctDNA / PCR）から総スクリーニング数・診断費・組入れ期間を算出',
      assayLabel: 'コンパニオン診断アッセイ方式',
      assayTissueNgs: '組織 NGS パネル',
      assayLiquidCtdna: 'リキッド生検 ctDNA',
      assayIhcPcr: '標的 RT-PCR / IHC',
      enrolledLabel: '目標組入れ症例数 (N)',
      sitesLabel: '予定実施施設数 (Sites)',
      kpiScreened: '必要総スクリーニング数',
      kpiScreenFail: '予測スクリーニング脱落率',
      kpiDiagBudget: '診断検査 総予算',
      kpiEnrollMonths: '予測組入れ完了期間',
      funnelTitle: '5 段階 臨床組入れファネル（事前選抜 → 検体 QC → 陽性判定 → 適格基準 → 割付完了）',
      regPathLabel: 'FDA CDRH / PMDA コンパニオン診断薬事パス',
      checklistTitle: '臨床オペレーション＆CDx 同時開発チェックリスト',
    },
    dossierAndPortfolio: {
      openDossierBtn: '印刷用 PDF レポート',
      modalTitle: '候補化合物 開発起案＆Pre-IND 総合ドシエ（印刷 / PDF 保存対応）',
      modalSubtitle: '2D 構造・主要 ADMET・PBPK/DDI/食事効果・DILI/ICH M7/S10/S5・CDx 及び eNPV を 1 枚に集約',
      printPdfBtn: '印刷 / PDF として保存',
      downloadHtmlBtn: 'HTML ドシエをダウンロード',
      closeBtn: '閉じる',
      secCore: '01. リードプロファイル・ヒト予測用量・商業 eNPV',
      secClinPharm: '02. PBPK 組織分布・臨床 DDI・食事／特殊集団薬理',
      secToxCompliance: '03. 橋渡し毒性・規制適合（iDILI / ICH M7 / S10 / S5）',
      secCdxCommercial: '04. コンパニオン診断ファネル＆添付文書ドラフト',
      portfolioTitle: 'クロスプロジェクト ポートフォリオ意思決定マトリクス（TPP 達成度 vs 臨床リスク vs eNPV）',
      portfolioSubtitle: '現在のワークスペース・パイプライン・保存履歴を同一軸で比較。バブル面積は eNPV を表し、クリックで詳細を表示します',
      toggleBenchmarksLabel: '臨床ベンチマーク参照を表示',
      quadrantStar: '最優先推進 (高TPP/低リスク)',
      quadrantDerisk: '高価値リスク低減対象',
      quadrantSafe: '堅実改良ゾーン',
      quadrantReassess: '再設計／見直し対象',
      selectedAssetTitle: '選択中パイプライン資産スナップショット',
      xAxisLabel: 'TPP 創薬レディネススコア (0–100 →)',
      yAxisLabel: '総合臨床・毒性リスク (0–100 ↑)',
      bubbleLegend: 'バブル面積 = eNPV ($M) · 青=現在 · 緑=パイプライン · 紫=履歴 · 灰=ベンチマーク',
    },
  },
  en: {
    foodPop: {
      title: 'Clinical Pharmacology: Food Effect & Renal/Hepatic Dosing Lab',
      subtitle: 'Couples BCS class, FeSSIF/FaSSIF solubility, and fm/fe clearance splits to model Fed vs Fasted PK and Child-Pugh / eGFR dose adjustments',
      kpiFoodRatio: 'High-Fat Fed AUC Ratio',
      kpiDirective: 'Recommended Dosing Prandial State',
      kpiClearanceSplit: 'Hepatic (fm) / Renal (fe) Split',
      kpiHalfLife: 'Predicted Human Terminal t1/2',
      curveTitle: '24h Fasted vs High-Fat Fed Plasma Exposure Profile (nM)',
      curveFastedLegend: 'Fasted State',
      curveFedLegend: 'High-Fat Fed State',
      curveHint: 'Dashed curve shows fasted plasma PK; solid curve shows high-fat fed absorption delay & dissolution shift for FIH food-effect study planning.',
      tableTitle: 'Special Populations Matrix (Child-Pugh A/B/C Hepatic & CKD Stage 3–5 Renal Impairment)',
      colCohort: 'Patient Cohort',
      colCriteria: 'Impairment Criteria',
      colAucFold: 'AUC Ratio',
      colCmaxFold: 'Cmax Ratio',
      colRecDose: 'Rec. QD Dose',
      colAction: 'Label Dosing Strategy',
      labelDraftTitle: 'Draft FDA / EMA Section 2 & 8 Dosing Label Guidance',
      directiveWithFood: 'Take With Food',
      directiveFasted: 'Take Fasted',
      directiveNoRegard: 'With or Without Food',
    },
    s10s5: {
      title: 'ICH S10 Phototoxicity (UV-Vis / 3T3 NRU) & ICH S5 Reproductive/EFD Lab',
      subtitle: 'Screens 290–700 nm UV chromophore MEC, melanin binding, and placental transfer to derive 3T3 NRU waivers and WOCBP contraception washout',
      kpiMec: 'Peak MEC (290–700 nm)',
      kpiPhototox: 'ICH S10 Phototox Verdict',
      kpiPlacental: 'Predicted Placental Ratio (F/M)',
      kpiWashout: 'WOCBP Contraception Washout',
      spectrumTitle: 'Simulated UV-Vis Spectrum (260–500 nm) vs ICH S10 Statutory Cutoff',
      spectrumThresholdLabel: 'ICH S10 Cutoff 1,000 L/mol·cm',
      spectrumHint: 'Shaded band highlights solar UVA/UVB window (≥290 nm); MEC < 1,000 L·mol⁻¹·cm⁻¹ qualifies for statutory ICH S10 phototoxicity waiver.',
      alertsTitle: 'Phototoxicity Chromophore & Embryo-Fetal Development (EFD) Alerts',
      noAlertsMsg: 'No high-risk polycyclic UV chromophores or classic teratogenic structural alerts detected.',
      planTitle: 'Pre-IND Safety & Clinical Subject Protection Plan',
      maleWashoutPrefix: 'Male Partner Contraception',
    },
    cdxFunnel: {
      title: 'Companion Diagnostics (CDx) & Patient Stratification Screening Funnel',
      subtitle: 'Combines target biomarker prevalence with assay modality (Tissue NGS / Liquid ctDNA / PCR) to compute screen-failure rate, diagnostic budget, and enrollment timeline',
      assayLabel: 'CDx Assay Modality',
      assayTissueNgs: 'Tissue NGS Panel',
      assayLiquidCtdna: 'Liquid Biopsy ctDNA',
      assayIhcPcr: 'Targeted RT-PCR / IHC',
      enrolledLabel: 'Target Enrolled N',
      sitesLabel: 'Clinical Sites',
      kpiScreened: 'Total Patients to Screen',
      kpiScreenFail: 'Screen-Failure Rate',
      kpiDiagBudget: 'Diagnostic Testing Budget',
      kpiEnrollMonths: 'Est. Enrollment Duration',
      funnelTitle: '5-Stage Clinical Enrollment Funnel (Pre-Screen → Sample QC → Biomarker+ → Eligible → Enrolled)',
      regPathLabel: 'FDA CDRH / Regulatory CDx Pathway',
      checklistTitle: 'Clinical Operations & CDx Co-Development Checklist',
    },
    dossierAndPortfolio: {
      openDossierBtn: 'Print / PDF Dossier',
      modalTitle: 'Executive Candidate Nomination & Pre-IND Printable Dossier',
      modalSubtitle: 'Consolidates 2D structure, ADMET, PBPK/DDI/Food Effect, iDILI/ICH M7/S10/S5 safety, CDx funnel, and eNPV into a print-ready dossier',
      printPdfBtn: 'Print / Save as PDF',
      downloadHtmlBtn: 'Download Standalone HTML',
      closeBtn: 'Close Preview',
      secCore: '01. Core Lead Profile, FIH Dose & Commercial eNPV',
      secClinPharm: '02. PBPK Tissue Distribution, Clinical DDI & Food/Special Populations',
      secToxCompliance: '03. Translational Toxicology & Compliance (iDILI / ICH M7 / S10 / S5)',
      secCdxCommercial: '04. Companion Diagnostics Funnel & Draft Label Guidance',
      portfolioTitle: 'Cross-Project Portfolio Decision Matrix (TPP Readiness vs Clinical Risk vs eNPV)',
      portfolioSubtitle: 'Plots active workspace, pipeline programs, and saved runs on one strategic plane; bubble size reflects eNPV ($M). Click any bubble to inspect.',
      toggleBenchmarksLabel: 'Overlay Clinical Benchmarks',
      quadrantStar: 'Star Priority (High TPP / Low Risk)',
      quadrantDerisk: 'High-Value De-Risk Zone',
      quadrantSafe: 'Incremental / Safe Zone',
      quadrantReassess: 'Re-Design / Hold Zone',
      selectedAssetTitle: 'Selected Portfolio Asset Snapshot',
      xAxisLabel: 'TPP Readiness Score (0–100 →)',
      yAxisLabel: 'Composite Clinical Risk (0–100 ↑)',
      bubbleLegend: 'Bubble Area = eNPV ($M) · Blue=Active · Green=Pipeline · Violet=Saved Run · Slate=Benchmark',
    },
  },
};
