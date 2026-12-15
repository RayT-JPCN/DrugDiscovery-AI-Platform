import type { Locale } from './types';

export interface V116Translations {
  ftoScanner: {
    title: string;
    subtitle: string;
    scanBtn: string;
    scanningBtn: string;
    thresholdLabel: string;
    sourceLive: string;
    sourceFallback: string;
    tierGreen: string;
    tierNeighbor: string;
    tierCollision: string;
    neighborsTitle: string;
    noNeighbors: string;
    deCollisionTitle: string;
    applyHopBtn: string;
    pinHopBtn: string;
    colCompound: string;
    colSource: string;
    colFormulaMw: string;
    colTanimoto: string;
    colLink: string;
  };
  popPkPhase1: {
    title: string;
    subtitle: string;
    designLabel: string;
    cypPmToggle: string;
    kpiMabel: string;
    kpiRp2d: string;
    kpiWindow: string;
    kpiCypShift: string;
    curveTitle: string;
    legendP50: string;
    legendBand: string;
    legendPm: string;
    legendIc90: string;
    cohortsTitle: string;
    colCohort: string;
    colDose: string;
    colCmax: string;
    colIc90: string;
    colDlt: string;
    colDecision: string;
    cdxTitle: string;
    cdxAssay: string;
    cdxPd: string;
    cdxStrat: string;
    cdxCyp: string;
  };
  processChemRfq: {
    title: string;
    subtitle: string;
    exportMdBtn: string;
    exportJsonBtn: string;
    previewRfqBtn: string;
    kpiStepsYield: string;
    kpiPmi: string;
    kpiCroQuote: string;
    kpiGmpCog: string;
    tableTitle: string;
    colStep: string;
    colReaction: string;
    colConditions: string;
    colYield: string;
    colPmi: string;
    colSource: string;
    colHazard: string;
    greenOptimal: string;
    greenModerate: string;
    greenHighWaste: string;
  };
  compareAndFocus: {
    pinBtn: string;
    pinnedBtn: string;
    drawerTitle: string;
    drawerSubtitle: string;
    openDrawerBtn: string;
    clearAllBtn: string;
    closeBtn: string;
    pushPipelineBtn: string;
    pushedToast: string;
    emptyDrawer: string;
    bestTag: string;
    stagePresetLabel: string;
    presetAll: string;
    presetHit: string;
    presetLead: string;
    presetPcc: string;
    jumpTocLabel: string;
    tocCore: string;
    tocPkClinical: string;
    tocPopPk: string;
    tocResistance: string;
    tocBcs: string;
    tocProcessRfq: string;
    tocSar: string;
    tocWetLab: string;
    tocBatch: string;
  };
}

export const V116_COPY: Record<Locale, V116Translations> = {
  zh: {
    ftoScanner: {
      title: '实时专利新颖性与 FTO 撞库扫描器（PubChem 2D 相似检索）',
      subtitle: '直连 PubChem 公开化合物库与已上市药物基准库扫描最近邻结构，识别专利碰撞风险并一键生成去撞库骨架跃迁结构',
      scanBtn: '执行实时 PubChem FTO 扫描',
      scanningBtn: '正在检索 PubChem 相似结构...',
      thresholdLabel: '相似阈值',
      sourceLive: 'PubChem 实时检索',
      sourceFallback: '内置基准库回退',
      tierGreen: 'FTO 绿灯 · 新专利空间',
      tierNeighbor: '近邻需规避 · 核查 Markush',
      tierCollision: '高撞库预警 · 建议骨架跃迁',
      neighborsTitle: '检出最近邻已知结构（按 Morgan Tanimoto 降序）',
      noNeighbors: '当前阈值下未检出高相似度公开撞库化合物，专利空间较为洁净。',
      deCollisionTitle: '一键「去撞库骨架跃迁」替代方案（保持成药性同时拉开专利距离）',
      applyHopBtn: '采纳并改构',
      pinHopBtn: 'Pin 对比',
      colCompound: '已知化合物 / CID',
      colSource: '来源',
      colFormulaMw: '分子式 / MW',
      colTanimoto: 'Tanimoto',
      colLink: '公开库链接',
    },
    popPkPhase1: {
      title: 'Phase I 临床剂量爬坡与群体 PK（PopPK）蒙特卡洛仿真器',
      subtitle: '基于 N=100 虚拟受试者（含 CYP3A4/2D6 慢代谢基因型亚群）模拟 5%–95% 血药暴露带，自动推演 MABEL → RP2D 爬坡阶梯与伴随诊断策略',
      designLabel: '爬坡试验设计',
      cypPmToggle: '纳入 CYP 慢代谢基因型亚群 (15%)',
      kpiMabel: 'MABEL 起始剂量',
      kpiRp2d: '推荐 RP2D (QD)',
      kpiWindow: '临床安全窗倍数',
      kpiCypShift: '慢代谢暴露增幅',
      curveTitle: 'RP2D 稳态群体血药浓度曲线（第 5 / 50 / 95 百分位 vs 慢代谢亚群）',
      legendP50: '群体中位 (P50)',
      legendBand: 'P5–P95 暴露带',
      legendPm: 'CYP 慢代谢中位',
      legendIc90: '目标 IC90 阈值',
      cohortsTitle: 'Phase I 剂量爬坡队列仿真（IC90 ≥12h 达标率 vs DLT 风险）',
      colCohort: '队列阶段',
      colDose: '给药剂量 (QD)',
      colCmax: 'Cmax 中位 / P95 (nM)',
      colIc90: 'IC90 达标受试者',
      colDlt: '预测 DLT 概率',
      colDecision: '爬坡决策',
      cdxTitle: '伴随诊断（CDx）与临床生物标志物入组策略',
      cdxAssay: '伴随诊断检测 (CDx)',
      cdxPd: '药效标志物 (PD Biomarker)',
      cdxStrat: '患者分层入组策略',
      cdxCyp: 'CYP 基因型与 DDI 管控',
    },
    processChemRfq: {
      title: '工艺化学路线、成本（CoG / PMI）与 CRO 外包合成工单（RFQ）',
      subtitle: '自动拆解 3–5 步工艺放大路线、绿色化学 PMI 指标与公斤级 GMP 成本区间，一键导出标准 CRO 定制合成询价单',
      exportMdBtn: '导出 CRO RFQ (.md)',
      exportJsonBtn: '导出 JSON',
      previewRfqBtn: '预览标准 CRO 询价工单',
      kpiStepsYield: '路线步数 / 总收率',
      kpiPmi: '过程质量强度 (PMI)',
      kpiCroQuote: '1g CRO 合成报价 / 周期',
      kpiGmpCog: '10kg GMP 预估成本',
      tableTitle: '建议工艺放大合成路线与关键工艺安全控制点',
      colStep: '步骤',
      colReaction: '反应类型',
      colConditions: '试剂与工艺条件',
      colYield: '单步收率',
      colPmi: '单步 PMI',
      colSource: '砌块可得性',
      colHazard: '工艺风险与质控',
      greenOptimal: '绿色工艺优良',
      greenModerate: '溶剂负荷中等',
      greenHighWaste: '高废液需工艺优化',
    },
    compareAndFocus: {
      pinBtn: 'Pin 对比',
      pinnedBtn: '已 Pin',
      drawerTitle: '多分子跨页面横向对比抽屉（Pin-to-Compare）',
      drawerSubtitle: '并排对比来自探索器、SAR 改构台、性质预测与 AI 新药发现的候选分子 2D 结构与全维成药指标',
      openDrawerBtn: '展开对比抽屉',
      clearAllBtn: '清空对比栏',
      closeBtn: '收起抽屉',
      pushPipelineBtn: '推入云端管线',
      pushedToast: '已推入云端研发管线',
      emptyDrawer: '在任意页面点击「Pin 对比」即可固定最多 4 个分子进行横向对比。',
      bestTag: '最优',
      stagePresetLabel: '研发阶段视图预设',
      presetAll: '全量全景',
      presetHit: '苗头筛选 (Hit ID)',
      presetLead: '先导优化 (Lead Opt)',
      presetPcc: 'PCC 临床前申报',
      jumpTocLabel: '快速跳转',
      tocCore: '核心预测',
      tocPkClinical: 'PK/安全药理',
      tocPopPk: 'Phase I PopPK',
      tocResistance: '耐药/亚型',
      tocBcs: 'BCS/制剂',
      tocProcessRfq: '工艺/CRO RFQ',
      tocSar: 'SAR/MMP',
      tocWetLab: '湿实验/TPP',
      tocBatch: '批次总表',
    },
  },
  ja: {
    ftoScanner: {
      title: 'リアルタイム特許新規性・FTO スキャナー（PubChem 2D 類似検索）',
      subtitle: 'PubChem 公開データベースと承認薬基準ライブラリから最近傍構造を即時検索し、衝突リスクと骨格ホップ回避案を提示します',
      scanBtn: 'PubChem FTO リアルタイム検索',
      scanningBtn: 'PubChem 類似化合物を検索中...',
      thresholdLabel: '類似度閾値',
      sourceLive: 'PubChem ライブ検索',
      sourceFallback: '内蔵基準ライブラリ',
      tierGreen: 'FTO クリア・新規特許空間',
      tierNeighbor: '近傍注意・Markush 要確認',
      tierCollision: '高衝突リスク・骨格ホップ推奨',
      neighborsTitle: '検出された最近傍既知化合物（Morgan Tanimoto 順）',
      noNeighbors: '指定閾値以上の高類似公開化合物は検出されませんでした。',
      deCollisionTitle: 'ワンクリック「特許回避スキャフォールドホップ」提案',
      applyHopBtn: '構造へ反映',
      pinHopBtn: 'Pin 比較',
      colCompound: '既知化合物 / CID',
      colSource: 'データ源',
      colFormulaMw: '分子式 / MW',
      colTanimoto: 'Tanimoto',
      colLink: '公開リンク',
    },
    popPkPhase1: {
      title: 'Phase I 用量漸増・母集団 PK（PopPK）モンテカルロシミュレーター',
      subtitle: '仮想被験者 N=100（CYP3A4/2D6 低代謝型含む）の 5%–95% 曝露帯を予測し、MABEL → RP2D 漸増コホートと CDx 戦略を自動立案します',
      designLabel: '漸増試験デザイン',
      cypPmToggle: 'CYP 低代謝遺伝子型サブ群を含める (15%)',
      kpiMabel: 'MABEL 開始用量',
      kpiRp2d: '推奨 RP2D (QD)',
      kpiWindow: '安全域倍率',
      kpiCypShift: '低代謝型曝露比',
      curveTitle: 'RP2D 定常状態血中濃度推移（P5 / P50 / P95 vs 低代謝サブ群）',
      legendP50: '母集団中央値 (P50)',
      legendBand: 'P5–P95 予測帯',
      legendPm: 'CYP 低代謝中央値',
      legendIc90: '標的 IC90 閾値',
      cohortsTitle: 'Phase I コホート漸増予測（IC90 ≥12h 達成率 vs DLT 確率）',
      colCohort: 'コホート',
      colDose: '投与量 (QD)',
      colCmax: 'Cmax 中央 / P95 (nM)',
      colIc90: 'IC90 達成率',
      colDlt: '予測 DLT 率',
      colDecision: '判定',
      cdxTitle: 'コンパニオン診断（CDx）・薬力学バイオマーカー戦略',
      cdxAssay: 'コンパニオン診断 (CDx)',
      cdxPd: 'PD バイオマーカー',
      cdxStrat: '患者層別化方針',
      cdxCyp: 'CYP 遺伝子型・DDI 管理',
    },
    processChemRfq: {
      title: 'プロセス化学合成ルート・CoG / PMI 推算 & CRO 見積依頼書（RFQ）',
      subtitle: '3〜5 工程のスケールアップ合成ルート、グリーンケミストリー PMI、kg 単価 GMP 製造原価を算出し CRO 向け RFQ をワンクリック出力します',
      exportMdBtn: 'CRO RFQ 出力 (.md)',
      exportJsonBtn: 'JSON 出力',
      previewRfqBtn: 'CRO RFQ 仕様書プレビュー',
      kpiStepsYield: '工程数 / 総収率',
      kpiPmi: 'プロセス質量強度 (PMI)',
      kpiCroQuote: '1g CRO 見積 / 納期',
      kpiGmpCog: '10kg GMP 推定原価',
      tableTitle: '推奨スケールアップ合成工程と安全管理ポイント',
      colStep: '工程',
      colReaction: '反応種別',
      colConditions: '試薬・反応条件',
      colYield: '収率',
      colPmi: 'PMI',
      colSource: '原料調達性',
      colHazard: 'プロセス安全・品質管理',
      greenOptimal: 'グリーンプロセス優良',
      greenModerate: '溶媒負荷中程度',
      greenHighWaste: '廃棄物削減要検討',
    },
    compareAndFocus: {
      pinBtn: 'Pin 比較',
      pinnedBtn: 'Pin 済',
      drawerTitle: 'マルチ分子横断比較ドロワー（Pin-to-Compare）',
      drawerSubtitle: '探索器・SAR 改構・性質予測・AI 創薬から Pin した最大 4 分子の 2D 構造と主要創薬指標を並列比較します',
      openDrawerBtn: '比較ドロワーを開く',
      clearAllBtn: 'すべてクリア',
      closeBtn: '閉じる',
      pushPipelineBtn: 'パイプラインへ登録',
      pushedToast: 'クラウドパイプラインに登録しました',
      emptyDrawer: '任意の画面で「Pin 比較」をクリックすると最大 4 分子を横断比較できます。',
      bestTag: '最良',
      stagePresetLabel: '創薬フェーズ表示プリセット',
      presetAll: '全モジュール表示',
      presetHit: 'ヒット探索 (Hit ID)',
      presetLead: 'リード最適化 (Lead Opt)',
      presetPcc: 'PCC 前臨床申請',
      jumpTocLabel: 'クイック移動',
      tocCore: '基本予測',
      tocPkClinical: 'PK・安全性',
      tocPopPk: 'Phase I PopPK',
      tocResistance: '耐性・選択性',
      tocBcs: 'BCS・製剤',
      tocProcessRfq: 'プロセス・RFQ',
      tocSar: 'SAR・MMP',
      tocWetLab: '実験校正・TPP',
      tocBatch: '一覧マトリクス',
    },
  },
  en: {
    ftoScanner: {
      title: 'Live Patent Novelty & FTO Collision Scanner (PubChem 2D Similarity)',
      subtitle: 'Queries live PubChem 2D neighbors and approved-drug benchmarks to quantify IP collision risk and propose 1-click de-collision scaffold hops',
      scanBtn: 'Run Live PubChem FTO Scan',
      scanningBtn: 'Scanning PubChem 2D neighbors...',
      thresholdLabel: 'Similarity Threshold',
      sourceLive: 'PubChem Live API',
      sourceFallback: 'Local Benchmark Fallback',
      tierGreen: 'FTO Green Light · Novel Space',
      tierNeighbor: 'Near Neighbor · Audit Markush',
      tierCollision: 'High Collision · Scaffold Hop Advised',
      neighborsTitle: 'Nearest Prior-Art Structures (Ranked by Morgan Tanimoto)',
      noNeighbors: 'No high-similarity public compounds found above threshold; novelty space appears open.',
      deCollisionTitle: '1-Click De-Collision Scaffold Hop Alternatives (Lower Prior-Art Similarity + Preserve MPO)',
      applyHopBtn: 'Apply Hop',
      pinHopBtn: 'Pin Compare',
      colCompound: 'Known Compound / CID',
      colSource: 'Source',
      colFormulaMw: 'Formula / MW',
      colTanimoto: 'Tanimoto',
      colLink: 'Public Record',
    },
    popPkPhase1: {
      title: 'Phase I Dose Escalation & Population PK (PopPK) Monte Carlo Simulator',
      subtitle: 'Simulates N=100 virtual patients (including CYP3A4/2D6 poor metabolizers) to chart 5th–95th exposure bands, MABEL → RP2D cohorts, and CDx strategy',
      designLabel: 'Escalation Design',
      cypPmToggle: 'Include CYP Poor Metabolizers (15%)',
      kpiMabel: 'MABEL Start Dose',
      kpiRp2d: 'Recommended RP2D (QD)',
      kpiWindow: 'Therapeutic Window',
      kpiCypShift: 'CYP PM Exposure Fold',
      curveTitle: 'Steady-State RP2D Plasma Concentration Band (P5 / P50 / P95 vs CYP PM)',
      legendP50: 'Pop Median (P50)',
      legendBand: 'P5–P95 Band',
      legendPm: 'CYP PM Median',
      legendIc90: 'Target IC90',
      cohortsTitle: 'Phase I Dose-Escalation Cohorts (IC90 ≥12h Attainment vs DLT Risk)',
      colCohort: 'Cohort',
      colDose: 'Dose (QD)',
      colCmax: 'Cmax P50 / P95 (nM)',
      colIc90: 'IC90 Target Attainment',
      colDlt: 'Predicted DLT Risk',
      colDecision: 'Gate Decision',
      cdxTitle: 'Companion Diagnostic (CDx) & Clinical Biomarker Enrollment Plan',
      cdxAssay: 'Companion Diagnostic (CDx)',
      cdxPd: 'Pharmacodynamic Biomarker',
      cdxStrat: 'Patient Stratification',
      cdxCyp: 'CYP Genotype & DDI Plan',
    },
    processChemRfq: {
      title: 'Process Chemistry Route, CoG / PMI Green Metrics & CRO Synthesis RFQ',
      subtitle: 'Generates a 3–5 step scale-up route, Process Mass Intensity (PMI), kg-scale GMP CoG estimate, and exportable CRO Synthesis RFQ',
      exportMdBtn: 'Export CRO RFQ (.md)',
      exportJsonBtn: 'Export JSON',
      previewRfqBtn: 'Preview Standard CRO RFQ',
      kpiStepsYield: 'Steps / Overall Yield',
      kpiPmi: 'Process Mass Intensity (PMI)',
      kpiCroQuote: '1g CRO Quote / Lead Time',
      kpiGmpCog: '10kg GMP Est. CoG',
      tableTitle: 'Proposed Process Scale-Up Sequence & Hazard / ICH Control Points',
      colStep: 'Step',
      colReaction: 'Reaction Class',
      colConditions: 'Reagents & Conditions',
      colYield: 'Yield',
      colPmi: 'PMI',
      colSource: 'Building Block',
      colHazard: 'Process Safety & QC',
      greenOptimal: 'Green Optimal',
      greenModerate: 'Moderate Solvent Load',
      greenHighWaste: 'High Waste — Optimize',
    },
    compareAndFocus: {
      pinBtn: 'Pin Compare',
      pinnedBtn: 'Pinned',
      drawerTitle: 'Cross-View Multi-Molecule Comparison Drawer (Pin-to-Compare)',
      drawerSubtitle: 'Compare up to 4 pinned molecules side by side across Explorer, SAR Workbench, Predictions, and AI Discovery with 2D structures and metric winners',
      openDrawerBtn: 'Open Compare Drawer',
      clearAllBtn: 'Clear All',
      closeBtn: 'Close',
      pushPipelineBtn: 'Push to Pipeline',
      pushedToast: 'Pushed to Cloud Pipeline',
      emptyDrawer: 'Click "Pin Compare" on any view to pin up to 4 molecules for side-by-side comparison.',
      bestTag: 'Best',
      stagePresetLabel: 'Discovery Stage Preset',
      presetAll: 'Full Overview',
      presetHit: 'Hit ID',
      presetLead: 'Lead Optimization',
      presetPcc: 'PCC / Pre-IND',
      jumpTocLabel: 'Jump To',
      tocCore: 'Core ML',
      tocPkClinical: 'PK & Safety',
      tocPopPk: 'Phase I PopPK',
      tocResistance: 'Resistance',
      tocBcs: 'BCS / CMC',
      tocProcessRfq: 'Process / RFQ',
      tocSar: 'SAR / MMP',
      tocWetLab: 'Wet-Lab / TPP',
      tocBatch: 'Batch Table',
    },
  },
};
