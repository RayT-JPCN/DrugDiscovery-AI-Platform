import type { Locale } from './types';
import type { PlddtBand } from '../scientific/analytics';

export interface AnalyticsTranslations {
  alphafold: {
    colorModeLabel: string;
    modeDomain: string;
    modePlddt: string;
    sectionTitle: string;
    sectionSubtitle: string;
    meanPlddtLabel: string;
    pocketPlddtLabel: string;
    ptmLabel: string;
    paeTitle: string;
    paeSubtitle: string;
    paeHoverHint: string;
    paeTooltipPrefix: string;
    paeErrorUnit: string;
    domainsTitle: string;
    colDomain: string;
    colRange: string;
    colMeanPlddt: string;
    colBand: string;
    extLinksLabel: string;
    linkAlphaFold: string;
    linkUniProt: string;
    linkPdb: string;
    bands: Record<PlddtBand, string>;
    disclaimer: string;
  };
  pareto: {
    title: string;
    subtitle: string;
    axisModeLabel: string;
    modeLogSQed: string;
    modeLogSSafety: string;
    modeQedSafety: string;
    xLogS: string;
    yQed: string;
    safetyAxis: string;
    frontBadge: string;
    dominatedBadge: string;
    frontCountPrefix: string;
    frontCountSuffix: string;
    legendOptimal: string;
    legendDominated: string;
    legendFrontier: string;
    clickHint: string;
  };
  sar: {
    title: string;
    subtitle: string;
    thresholdLabel: string;
    clustersTitle: string;
    clusterLabelPrefix: string;
    meanScoreLabel: string;
    intraSimLabel: string;
    heatmapTitle: string;
    heatmapHint: string;
    pairDetailTitle: string;
    tanimotoLabel: string;
    cliffBadge: string;
    smoothBadge: string;
    deltaMw: string;
    deltaLogP: string;
    deltaLogS: string;
    deltaQed: string;
    deltaTox: string;
    deltaScore: string;
    needTwoNotice: string;
  };
  historyDiff: {
    compareAgainstCurrent: string;
    currentRunTag: string;
    selectRunALabel: string;
    selectRunBLabel: string;
    exportDiffBtn: string;
    rankShiftTitle: string;
    rankShiftSubtitle: string;
    colMolecule: string;
    colRankA: string;
    colRankB: string;
    colRankShift: string;
    colScoreDelta: string;
    colLogSDelta: string;
    colDockDelta: string;
    crossTargetTitle: string;
    crossTargetSubtitle: string;
    reportDiffTitle: string;
    reportAvailable: string;
    reportMissing: string;
    sharedDocsLabel: string;
    onlyADocsLabel: string;
    onlyBDocsLabel: string;
  };
}

export const ANALYTICS_TRANSLATIONS: Record<Locale, AnalyticsTranslations> = {
  zh: {
    alphafold: {
      colorModeLabel: '3D 着色模式',
      modeDomain: '结合口袋功能着色',
      modePlddt: 'AlphaFold pLDDT 置信度',
      sectionTitle: 'AlphaFold DB v4 结构置信度与 PAE 对齐误差矩阵',
      sectionSubtitle: '结合公开 UniProt / AlphaFold DB 条目元数据展示残基 pLDDT 置信度分段、结构域稳定性与预测对齐误差 (PAE)',
      meanPlddtLabel: '全链均值 pLDDT',
      pocketPlddtLabel: '结合口袋均值 pLDDT',
      ptmLabel: '估算 pTM 分数',
      paeTitle: '预测对齐误差热力图 (PAE, Å)',
      paeSubtitle: '深绿表示残基对相对位置高度可信（<5 Å），浅色表示结构域间柔性较高（>15 Å）',
      paeHoverHint: '悬停矩阵格查看残基对预期位置误差',
      paeTooltipPrefix: '残基位点',
      paeErrorUnit: 'Å 预期误差',
      domainsTitle: '功能结构域置信度分段',
      colDomain: '结构域区段',
      colRange: '残基范围',
      colMeanPlddt: '均值 pLDDT',
      colBand: '置信等级',
      extLinksLabel: '官方结构数据库条目',
      linkAlphaFold: 'AlphaFold DB',
      linkUniProt: 'UniProt',
      linkPdb: 'RCSB PDB',
      bands: {
        very_high: '极高 (>90)',
        confident: '可信 (70–90)',
        low: '偏低 (50–70)',
        very_low: '极低 (<50)',
      },
      disclaimer: '说明：pLDDT 分段与 PAE 矩阵用于结合口袋稳定性可视化参考，真实坐标请通过上方官方 AlphaFold DB / RCSB PDB 链接核验。',
    },
    pareto: {
      title: '多目标帕累托前沿优化分析 (Pareto Front)',
      subtitle: '在 ESOL 水溶性、QED 类药性与安全性 (1 − Tox21) 三个维度上自动识别非支配最优候选分子',
      axisModeLabel: '投影视图',
      modeLogSQed: '水溶性 × 类药性',
      modeLogSSafety: '水溶性 × 安全性',
      modeQedSafety: '类药性 × 安全性',
      xLogS: 'ESOL 水溶性 LogS (mol/L)',
      yQed: '类药性评分 QED (0–1)',
      safetyAxis: '安全性 1 − Tox21 (0–1)',
      frontBadge: '帕累托最优 (Front 1)',
      dominatedBadge: '被支配候选',
      frontCountPrefix: '识别出',
      frontCountSuffix: '个帕累托前沿候选',
      legendOptimal: 'Front 1 非支配最优',
      legendDominated: '非前沿候选',
      legendFrontier: '帕累托前沿包络线',
      clickHint: '点击任意分子散点可同步联动上方 ADMET 雷达图与 Tox21 详情',
    },
    sar: {
      title: 'Morgan 指纹 Tanimoto 相似度矩阵与骨架聚类 (SAR)',
      subtitle: '基于 2048-bit Morgan 圆形指纹计算两两结构相似度，自动聚类骨架并标出构效/构性悬崖 (Property Cliff)',
      thresholdLabel: '聚类阈值 Tanimoto ≥',
      clustersTitle: '骨架聚类簇',
      clusterLabelPrefix: '骨架簇',
      meanScoreLabel: '均分',
      intraSimLabel: '簇内相似度',
      heatmapTitle: '两两 Tanimoto 相似度热力图',
      heatmapHint: '点击任意矩阵格对比该对分子的构性变化 (ΔSAR)',
      pairDetailTitle: '选定分子对 SAR 性质差值对比 (B − A)',
      tanimotoLabel: 'Morgan Tanimoto',
      cliffBadge: '构性悬崖提醒',
      smoothBadge: '平滑 SAR 过渡',
      deltaMw: 'Δ分子量 (Da)',
      deltaLogP: 'ΔcLogP',
      deltaLogS: 'ΔESOL LogS',
      deltaQed: 'ΔQED',
      deltaTox: 'ΔTox21 风险',
      deltaScore: 'Δ综合评分',
      needTwoNotice: '至少需要 2 个候选分子才能构建 Tanimoto 相似度矩阵。',
    },
    historyDiff: {
      compareAgainstCurrent: '当前工作台实时快照',
      currentRunTag: '当前实时',
      selectRunALabel: '基准快照 A',
      selectRunBLabel: '对照快照 B',
      exportDiffBtn: '导出对比报告 (MD)',
      rankShiftTitle: '共有候选分子排名与指标变动明细',
      rankShiftSubtitle: '逐一追踪共有分子在两次研究迭代中的排名跃升与 ESOL / 评分 / 对接 ΔG 变化',
      colMolecule: '候选分子',
      colRankA: 'A 排名',
      colRankB: 'B 排名',
      colRankShift: '排名变化',
      colScoreDelta: 'Δ综合评分',
      colLogSDelta: 'ΔESOL LogS',
      colDockDelta: 'Δ对接 ΔG',
      crossTargetTitle: '跨靶点榜首候选梯队并排对比',
      crossTargetSubtitle: '检测到对比双方属于不同蛋白靶点，自动并排展示两个靶点的前三候选梯队',
      reportDiffTitle: 'Gemini AI 科研报告与文献证据覆盖对比',
      reportAvailable: '已生成 AI 科研报告',
      reportMissing: '尚未生成 AI 报告（仅确定性数据）',
      sharedDocsLabel: '共有 RAG 文献',
      onlyADocsLabel: '仅 A 引用文献',
      onlyBDocsLabel: '仅 B 引用文献',
    },
  },
  ja: {
    alphafold: {
      colorModeLabel: '3D 着色モード',
      modeDomain: 'ポケット機能別着色',
      modePlddt: 'AlphaFold pLDDT 信頼度',
      sectionTitle: 'AlphaFold DB v4 構造信頼度・PAE アライメント誤差行列',
      sectionSubtitle: '公開 UniProt / AlphaFold DB メタデータに基づき、残基 pLDDT 帯域・ドメイン安定性・予測アライメント誤差 (PAE) を可視化します',
      meanPlddtLabel: '全長平均 pLDDT',
      pocketPlddtLabel: '結合ポケット平均 pLDDT',
      ptmLabel: '推定 pTM スコア',
      paeTitle: '予測アライメント誤差ヒートマップ (PAE, Å)',
      paeSubtitle: '濃緑は残基対の相対配置が高信頼（<5 Å）、淡色はドメイン間の柔軟性が高い（>15 Å）ことを示します',
      paeHoverHint: 'セルにカーソルを合わせると残基対の予測誤差を表示します',
      paeTooltipPrefix: '残基位置',
      paeErrorUnit: 'Å 予測誤差',
      domainsTitle: '構造ドメイン別信頼度セグメント',
      colDomain: 'ドメイン区間',
      colRange: '残基範囲',
      colMeanPlddt: '平均 pLDDT',
      colBand: '信頼度帯域',
      extLinksLabel: '公式構造データベース',
      linkAlphaFold: 'AlphaFold DB',
      linkUniProt: 'UniProt',
      linkPdb: 'RCSB PDB',
      bands: {
        very_high: '非常に高い (>90)',
        confident: '高信頼 (70–90)',
        low: 'やや低い (50–70)',
        very_low: '低い (<50)',
      },
      disclaimer: '注記：pLDDT 帯域と PAE 行列はポケット安定性の視覚的参照用です。厳密な原子座標は公式 AlphaFold DB / RCSB PDB リンクをご参照ください。',
    },
    pareto: {
      title: '多目的パレート最適フロンティア分析 (Pareto Front)',
      subtitle: 'ESOL 水溶性・QED 医薬品らしさ・安全性 (1 − Tox21) の3目的から非劣解（パレート最適候補）を自動抽出します',
      axisModeLabel: '投影軸',
      modeLogSQed: '水溶性 × QED',
      modeLogSSafety: '水溶性 × 安全性',
      modeQedSafety: 'QED × 安全性',
      xLogS: 'ESOL 水溶性 LogS (mol/L)',
      yQed: '医薬品らしさ QED (0–1)',
      safetyAxis: '安全性 1 − Tox21 (0–1)',
      frontBadge: 'パレート最適 (Front 1)',
      dominatedBadge: '劣解候補',
      frontCountPrefix: '非劣最適候補',
      frontCountSuffix: '件を抽出',
      legendOptimal: 'Front 1 非劣最適解',
      legendDominated: '非フロンティア候補',
      legendFrontier: 'パレート最適包絡線',
      clickHint: '任意のプロット点をクリックすると上部の ADMET レーダーと Tox21 詳細に連動します',
    },
    sar: {
      title: 'Morgan 指紋 Tanimoto 類似度行列・スキャフォールドクラスタリング (SAR)',
      subtitle: '2048-bit Morgan フィンガープリントで全対類似度を算出し、骨格クラスタと物性クリフ (Property Cliff) を検出します',
      thresholdLabel: 'クラスタ閾値 Tanimoto ≥',
      clustersTitle: '骨格クラスタ',
      clusterLabelPrefix: 'クラスタ',
      meanScoreLabel: '平均スコア',
      intraSimLabel: 'クラスタ内類似度',
      heatmapTitle: '全対 Tanimoto 類似度ヒートマップ',
      heatmapHint: 'セルをクリックすると該当分子ペアの SAR 物性差分 (ΔSAR) を表示します',
      pairDetailTitle: '選択分子ペア SAR 物性差分比較 (B − A)',
      tanimotoLabel: 'Morgan Tanimoto',
      cliffBadge: '物性クリフ注意',
      smoothBadge: '滑らかな SAR 推移',
      deltaMw: 'Δ分子量 (Da)',
      deltaLogP: 'ΔcLogP',
      deltaLogS: 'ΔESOL LogS',
      deltaQed: 'ΔQED',
      deltaTox: 'ΔTox21 リスク',
      deltaScore: 'Δ総合スコア',
      needTwoNotice: 'Tanimoto 類似度行列を生成するには 2 つ以上の候補分子が必要です。',
    },
    historyDiff: {
      compareAgainstCurrent: '現在のワークスペース実行中スナップショット',
      currentRunTag: '現在の実行',
      selectRunALabel: '基準スナップショット A',
      selectRunBLabel: '比較スナップショット B',
      exportDiffBtn: '比較レポート出力 (MD)',
      rankShiftTitle: '共通候補分子の順位変動・指標差分',
      rankShiftSubtitle: '2つの研究スナップショット間で共通分子の順位推移と ESOL / スコア / ΔG 変化を追跡します',
      colMolecule: '候補分子',
      colRankA: 'A 順位',
      colRankB: 'B 順位',
      colRankShift: '順位変動',
      colScoreDelta: 'Δ総合スコア',
      colLogSDelta: 'ΔESOL LogS',
      colDockDelta: 'Δドッキング ΔG',
      crossTargetTitle: '異標的トップ候補の並列比較',
      crossTargetSubtitle: '異なる標的タンパク質間の比較を検出したため、各標的の上位候補を並べて表示します',
      reportDiffTitle: 'Gemini AI 科研レポート・RAG 文献カバレッジ比較',
      reportAvailable: 'AI 科研レポート生成済み',
      reportMissing: 'AI レポート未生成（決定論的計算のみ）',
      sharedDocsLabel: '共通 RAG 文献',
      onlyADocsLabel: 'A のみ引用文献',
      onlyBDocsLabel: 'B のみ引用文献',
    },
  },
  en: {
    alphafold: {
      colorModeLabel: '3D Color Mode',
      modeDomain: 'Pocket Role Coloring',
      modePlddt: 'AlphaFold pLDDT Confidence',
      sectionTitle: 'AlphaFold DB v4 Structural Confidence & PAE Matrix',
      sectionSubtitle: 'Visualizes residue pLDDT confidence bands, structural domain stability, and Predicted Aligned Error (PAE) from public UniProt / AlphaFold DB metadata',
      meanPlddtLabel: 'Full-Chain Mean pLDDT',
      pocketPlddtLabel: 'Pocket Mean pLDDT',
      ptmLabel: 'Estimated pTM',
      paeTitle: 'Predicted Aligned Error Heatmap (PAE, Å)',
      paeSubtitle: 'Deep green indicates high relative positioning confidence (<5 Å); pale cells reflect inter-domain flexibility (>15 Å)',
      paeHoverHint: 'Hover any matrix cell to inspect expected residue-pair position error',
      paeTooltipPrefix: 'Residues',
      paeErrorUnit: 'Å expected error',
      domainsTitle: 'Structural Domain Confidence Segments',
      colDomain: 'Domain Segment',
      colRange: 'Residue Range',
      colMeanPlddt: 'Mean pLDDT',
      colBand: 'Confidence Band',
      extLinksLabel: 'Official Structure Entries',
      linkAlphaFold: 'AlphaFold DB',
      linkUniProt: 'UniProt',
      linkPdb: 'RCSB PDB',
      bands: {
        very_high: 'Very High (>90)',
        confident: 'Confident (70–90)',
        low: 'Low (50–70)',
        very_low: 'Very Low (<50)',
      },
      disclaimer: 'Note: pLDDT bands and PAE matrices provide structural stability context alongside the docked pocket. Verify full coordinates via the official AlphaFold DB / RCSB PDB entries above.',
    },
    pareto: {
      title: 'Multi-Objective Pareto Front Optimization',
      subtitle: 'Identifies non-dominated candidates optimizing ESOL solubility, QED drug-likeness, and safety (1 − Tox21) simultaneously',
      axisModeLabel: 'Projection',
      modeLogSQed: 'Solubility × QED',
      modeLogSSafety: 'Solubility × Safety',
      modeQedSafety: 'QED × Safety',
      xLogS: 'ESOL Solubility LogS (mol/L)',
      yQed: 'Drug-Likeness QED (0–1)',
      safetyAxis: 'Safety 1 − Tox21 (0–1)',
      frontBadge: 'Pareto Optimal (Front 1)',
      dominatedBadge: 'Dominated',
      frontCountPrefix: 'Identified',
      frontCountSuffix: 'Pareto-optimal candidates',
      legendOptimal: 'Front 1 Non-Dominated',
      legendDominated: 'Dominated Candidate',
      legendFrontier: 'Pareto Front Envelope',
      clickHint: 'Click any scatter point to sync the ADMET radar and Tox21 panel above',
    },
    sar: {
      title: 'Morgan Fingerprint Tanimoto Matrix & Scaffold Clustering (SAR)',
      subtitle: 'Computes pairwise 2048-bit Morgan circular fingerprint similarity, scaffold clusters, and matched-pair property cliffs',
      thresholdLabel: 'Cluster Threshold Tanimoto ≥',
      clustersTitle: 'Scaffold Clusters',
      clusterLabelPrefix: 'Cluster',
      meanScoreLabel: 'Mean Score',
      intraSimLabel: 'Intra-Sim',
      heatmapTitle: 'Pairwise Tanimoto Similarity Heatmap',
      heatmapHint: 'Click any matrix cell to compare pairwise SAR property deltas (ΔSAR)',
      pairDetailTitle: 'Selected Pair SAR Property Delta (B − A)',
      tanimotoLabel: 'Morgan Tanimoto',
      cliffBadge: 'Property Cliff Alert',
      smoothBadge: 'Smooth SAR Transition',
      deltaMw: 'ΔMW (Da)',
      deltaLogP: 'ΔcLogP',
      deltaLogS: 'ΔESOL LogS',
      deltaQed: 'ΔQED',
      deltaTox: 'ΔTox21 Risk',
      deltaScore: 'ΔComposite Score',
      needTwoNotice: 'At least 2 candidates are required to compute a Tanimoto similarity matrix.',
    },
    historyDiff: {
      compareAgainstCurrent: 'Current Active Workspace Snapshot',
      currentRunTag: 'Live Active',
      selectRunALabel: 'Baseline Snapshot A',
      selectRunBLabel: 'Comparison Snapshot B',
      exportDiffBtn: 'Export Diff (MD)',
      rankShiftTitle: 'Shared Candidate Rank Shift & Metric Deltas',
      rankShiftSubtitle: 'Tracks exact rank movement and ESOL / composite / docking ΔG shifts for overlapping molecules',
      colMolecule: 'Candidate',
      colRankA: 'Rank A',
      colRankB: 'Rank B',
      colRankShift: 'Rank Shift',
      colScoreDelta: 'ΔScore',
      colLogSDelta: 'ΔLogS',
      colDockDelta: 'ΔDocking ΔG',
      crossTargetTitle: 'Cross-Target Top Candidate Side-by-Side Comparison',
      crossTargetSubtitle: 'Comparing two different protein targets — displaying top ranked leads side by side',
      reportDiffTitle: 'Gemini AI Report & RAG Evidence Coverage Diff',
      reportAvailable: 'AI Report Generated',
      reportMissing: 'No AI Report (Deterministic Only)',
      sharedDocsLabel: 'Shared RAG Docs',
      onlyADocsLabel: 'Only in Run A',
      onlyBDocsLabel: 'Only in Run B',
    },
  },
};
