import type { Locale } from './types';
import type { RGroupTransformId, SelectivityStatus } from '../scientific/leadOptimization';

export interface V14TranslationSet {
  liveLookup: {
    toggleLabel: string;
    panelTitle: string;
    panelSubtitle: string;
    tabPubchem: string;
    tabUniprot: string;
    pubchemPlaceholder: string;
    uniprotPlaceholder: string;
    searchBtn: string;
    searchingBtn: string;
    addCandidateBtn: string;
    inspectBtn: string;
    loadTargetBtn: string;
    loadedTargetToast: string;
    addedCandidateToast: string;
    emptyHintPubchem: string;
    emptyHintUniprot: string;
    quickExamples: string;
    pubchemQuickLabel: string;
    livePubmedTitle: string;
    livePubmedBtn: string;
    livePubmedLoading: string;
    livePubmedCountSuffix: string;
    liveBadge: string;
  };
  leadOpt: {
    sectionTitle: string;
    sectionSubtitle: string;
    parentLabel: string;
    activeTargetLabel: string;
    colTransform: string;
    colDeltaMw: string;
    colDeltaLogP: string;
    colDeltaLogS: string;
    colDeltaQed: string;
    colDeltaTox: string;
    colDeltaDock: string;
    colScore: string;
    colAction: string;
    inspectBtn: string;
    addBtn: string;
    addedLabel: string;
    noAnalogs: string;
    disclaimer: string;
    transforms: Record<RGroupTransformId, { label: string; rationale: string }>;
  };
  selectivity: {
    sectionTitle: string;
    sectionSubtitle: string;
    targetSelectorLabel: string;
    colCandidate: string;
    colDeltaDeltaG: string;
    colBestOffTarget: string;
    colStatus: string;
    primaryBadge: string;
    legendStrong: string;
    legendModerate: string;
    legendWeak: string;
    formulaNote: string;
    statuses: Record<SelectivityStatus, string>;
  };
  exportPrint: {
    printPdfBtn: string;
    exportBundleBtn: string;
    importBundleBtn: string;
    importSuccessPrefix: string;
    importErrorPrefix: string;
    bundleTitle: string;
    bundleSubtitle: string;
  };
}

export const V14_TRANSLATIONS: Record<Locale, V14TranslationSet> = {
  zh: {
    liveLookup: {
      toggleLabel: '实时检索 PubChem / UniProt',
      panelTitle: '公共生物医药数据库实时检索（PubChem / UniProtKB）',
      panelSubtitle:
        '通过服务端受控代理直连 PubChem PUG REST 与 UniProtKB，实时拉取真实药物 SMILES 或任意人类评审蛋白靶点并载入当前工作台。',
      tabPubchem: 'PubChem 化合物',
      tabUniprot: 'UniProt 蛋白靶点',
      pubchemPlaceholder: '输入英文药名/化合物名，如 Metformin、Sitagliptin、Erlotinib',
      uniprotPlaceholder: '输入人类基因符号或 UniProt ID，如 KCNJ11、DPP4、P27487',
      searchBtn: '实时检索',
      searchingBtn: '检索中...',
      addCandidateBtn: '加入候选列表',
      inspectBtn: '结构探索',
      loadTargetBtn: '载入为当前靶点',
      loadedTargetToast: '已将实时 UniProt 靶点载入工作台',
      addedCandidateToast: '已将 PubChem 真实化合物加入候选队列',
      emptyHintPubchem: '可输入任意常见药物英文名实时拉取 CID、标准 SMILES 与分子式。',
      emptyHintUniprot: '可检索任意人类已审阅蛋白（Homo sapiens reviewed），获取序列、PDB 与 AlphaFold 关联并立即进行多智能体分析。',
      quickExamples: '快捷示例：',
      pubchemQuickLabel: 'PubChem 实时拉取',
      livePubmedTitle: '实时 NCBI PubMed 文献增补检索',
      livePubmedBtn: '实时拉取 PubMed',
      livePubmedLoading: '检索 PubMed 中...',
      livePubmedCountSuffix: '篇实时 PMID 文献',
      liveBadge: '实时 API',
    },
    leadOpt: {
      sectionTitle: '先导化合物优化 · R-基团修饰模拟器（Lead Optimization）',
      sectionSubtitle:
        '基于当前分子骨架执行确定性药物化学修饰（氟代、羟基化、甲基化、生物电子等排替换等），实时对比 ΔMW、ΔcLogP、ΔESOL LogS、ΔQED、ΔTox21 风险与靶点对接亲和力 ΔΔG。',
      parentLabel: '母核基准',
      activeTargetLabel: '对接评估靶点',
      colTransform: 'R-基团修饰策略',
      colDeltaMw: 'ΔMW',
      colDeltaLogP: 'ΔcLogP',
      colDeltaLogS: 'ΔLogS',
      colDeltaQed: 'ΔQED',
      colDeltaTox: 'ΔTox21',
      colDeltaDock: 'Δ对接 ΔG',
      colScore: '综合评分',
      colAction: '操作',
      inspectBtn: '载入对比',
      addBtn: '加入候选',
      addedLabel: '已加入',
      noAnalogs: '当前分子骨架暂未匹配到可用的自动化 R-基团替换位点，请尝试包含芳香环或脂肪链的化合物。',
      disclaimer:
        '说明：R-基团类似物性质与 Δ对接亲和力为计算药物化学辅助建议，实际合成可行性与构效关系需通过湿实验验证。',
      transforms: {
        fluorination: { label: '芳香/端位氟代 (-F)', rationale: '阻断代谢软点，微调亲脂性与结合口袋疏水填充' },
        hydroxylation: { label: '极性羟基化 (-OH)', rationale: '引入氢键供/受体，提升 ESOL 水溶性与极性表面积' },
        methylation: { label: '魔法甲基效应 (-CH3)', rationale: '增强疏水口袋互补性并微调构象熵' },
        methoxylation: { label: '甲氧基修饰 (-OCH3)', rationale: '调节芳香环电子云密度与氢键受体能力' },
        trifluoromethyl: { label: '三氟甲基化 (-CF3)', rationale: '强吸电子疏水基团，改善膜通透性与代谢稳定性' },
        'solubilizing-amide': { label: '增溶甲酰胺 (-CONH2)', rationale: '引入极性酰胺基团以显著改善水溶性并形成新氢键' },
        'cl-to-f-bioisostere': { label: '氯→氟生物电子等排 (Cl→F)', rationale: '降低分子量与过高的 cLogP，减轻疏水脱靶毒性' },
        'acid-to-amide': { label: '羧酸→酰胺替换 (-CONH2)', rationale: '降低极性解离障碍，改善口服渗透性与 BBB 潜力' },
      },
    },
    selectivity: {
      sectionTitle: '多靶点交叉选择性矩阵（Cross-Target Selectivity Heatmap）',
      sectionSubtitle:
        '将当前批次候选分子同时对接至多个蛋白靶点，量化主靶点结合能与最强脱靶结合能之差 ΔΔG，直观识别高选择性先导物与潜在脱靶风险。',
      targetSelectorLabel: '对比靶点面板（点击增减）',
      colCandidate: '候选分子',
      colDeltaDeltaG: '选择性 ΔΔG',
      colBestOffTarget: '最强脱靶',
      colStatus: '选择性评估',
      primaryBadge: '主靶点',
      legendStrong: '强结合 (≤ -8.5 kcal/mol)',
      legendModerate: '中等结合 (-7.0 ~ -8.5)',
      legendWeak: '弱结合 (> -7.0)',
      formulaNote: 'ΔΔG = 主靶点 ΔG − 最强脱靶 ΔG（负值越大代表主靶点选择性越高；正值提示潜在脱靶警示）',
      statuses: {
        高选择性: '高选择性',
        选择性均衡: '选择性均衡',
        脱靶警示: '脱靶警示',
      },
    },
    exportPrint: {
      printPdfBtn: '打印 / 导出 PDF',
      exportBundleBtn: '导出项目包 (.json)',
      importBundleBtn: '导入项目包 (.json)',
      importSuccessPrefix: '已成功恢复研究项目包：',
      importErrorPrefix: '项目包校验失败：',
      bundleTitle: '标准化科研项目包（导出 / 恢复）',
      bundleSubtitle: '一键打包当前靶点、候选分子 SMILES、研究目标、AI 科研报告与多轮对话为标准 JSON 档案，或从本地导入复现完整实验状态。',
    },
  },
  ja: {
    liveLookup: {
      toggleLabel: 'PubChem / UniProt ライブ検索',
      panelTitle: '公共バイオ医薬データベース ライブ検索（PubChem / UniProtKB）',
      panelSubtitle:
        'サーバー側セキュアプロキシ経由で PubChem PUG REST と UniProtKB に直接接続し、実在化合物の SMILES や任意のヒト標的タンパク質を即座に読み込みます。',
      tabPubchem: 'PubChem 化合物',
      tabUniprot: 'UniProt 標的タンパク質',
      pubchemPlaceholder: '化合物名を入力（例: Metformin, Sitagliptin, Erlotinib）',
      uniprotPlaceholder: 'ヒト遺伝子名または UniProt ID（例: KCNJ11, DPP4, P27487）',
      searchBtn: 'ライブ検索',
      searchingBtn: '検索中...',
      addCandidateBtn: '候補に追加',
      inspectBtn: '構造探索',
      loadTargetBtn: '標的として読込',
      loadedTargetToast: 'UniProt ライブ標的をワークスペースに読み込みました',
      addedCandidateToast: 'PubChem 化合物を候補リストに追加しました',
      emptyHintPubchem: '一般的な医薬品の英語名を入力すると CID・正規 SMILES・分子式を取得します。',
      emptyHintUniprot: 'Homo sapiens レビュー済みタンパク質を検索し、配列・PDB・AlphaFold 情報を読み込めます。',
      quickExamples: 'クイック例：',
      pubchemQuickLabel: 'PubChem 取得',
      livePubmedTitle: 'NCBI PubMed ライブ文献補完検索',
      livePubmedBtn: 'PubMed ライブ取得',
      livePubmedLoading: 'PubMed 検索中...',
      livePubmedCountSuffix: '件の最新 PMID 文献',
      liveBadge: 'Live API',
    },
    leadOpt: {
      sectionTitle: 'リード最適化 · R-グループ構造修飾シミュレーター',
      sectionSubtitle:
        '現在の母核構造にフッ素化・ヒドロキシ化・メチル化・生物学的等価体置換を適用し、ΔMW・ΔcLogP・ΔESOL LogS・ΔQED・ΔTox21・Δドッキング親和力を即時比較します。',
      parentLabel: '母核ベースライン',
      activeTargetLabel: 'ドッキング評価標的',
      colTransform: 'R-グループ修飾戦略',
      colDeltaMw: 'ΔMW',
      colDeltaLogP: 'ΔcLogP',
      colDeltaLogS: 'ΔLogS',
      colDeltaQed: 'ΔQED',
      colDeltaTox: 'ΔTox21',
      colDeltaDock: 'Δ結合 ΔG',
      colScore: '総合スコア',
      colAction: '操作',
      inspectBtn: '詳細比較',
      addBtn: '候補へ追加',
      addedLabel: '追加済',
      noAnalogs: '現在の骨格では自動 R-グループ修飾部位が検出されませんでした。芳香環または脂肪鎖を含む分子でお試しください。',
      disclaimer:
        '注記：類縁体の物性変化とドッキング ΔΔG は計算化学的スクリーニング補助値であり、合成適性と活性は実験的検証が必要です。',
      transforms: {
        fluorination: { label: 'フッ素化 (-F)', rationale: '代謝ホットスポットを遮断し脂溶性・ポケット充填を最適化' },
        hydroxylation: { label: 'ヒドロキシ化 (-OH)', rationale: '水素結合能を導入し ESOL 水溶性を向上' },
        methylation: { label: 'マジックメチル (-CH3)', rationale: '疎水性ポケット相補性と配座エントロピーを改善' },
        methoxylation: { label: 'メトキシ化 (-OCH3)', rationale: '芳香環電子密度と水素結合受容体バランスを調整' },
        trifluoromethyl: { label: 'トリフルオロメチル (-CF3)', rationale: '電子吸引性疎水基により膜透過性と代謝安定性を強化' },
        'solubilizing-amide': { label: '可溶化アミド (-CONH2)', rationale: '極性アミド導入で水溶性と水素結合相互作用を強化' },
        'cl-to-f-bioisostere': { label: 'Cl→F 等価体置換', rationale: '分子量と過剰な cLogP を下げてオフターゲット毒性を軽減' },
        'acid-to-amide': { label: 'カルボン酸→アミド置換', rationale: 'イオン化障壁を下げ経口吸収・膜透過性を改善' },
      },
    },
    selectivity: {
      sectionTitle: 'マルチターゲット交差選択性マトリクス（Selectivity Heatmap）',
      sectionSubtitle:
        '候補分子バッチを複数の標的タンパク質に対して一括ドッキングし、主標的と最強オフターゲットの結合エネルギー差 ΔΔG から選択性とオフターゲットリスクを可視化します。',
      targetSelectorLabel: '比較標的パネル（クリックで切替）',
      colCandidate: '候補分子',
      colDeltaDeltaG: '選択性 ΔΔG',
      colBestOffTarget: '最強オフ標的',
      colStatus: '選択性判定',
      primaryBadge: '主標的',
      legendStrong: '強結合 (≤ -8.5 kcal/mol)',
      legendModerate: '中結合 (-7.0 ~ -8.5)',
      legendWeak: '弱結合 (> -7.0)',
      formulaNote: 'ΔΔG = 主標的 ΔG − 最強オフ標的 ΔG（負の値が大きいほど高選択性、正の値はオフターゲット注意）',
      statuses: {
        高选择性: '高選択性',
        选择性均衡: '選択性均衡',
        脱靶警示: 'オフ標的注意',
      },
    },
    exportPrint: {
      printPdfBtn: '印刷 / PDF 出力',
      exportBundleBtn: 'プロジェクト出力 (.json)',
      importBundleBtn: 'プロジェクト読込 (.json)',
      importSuccessPrefix: '研究プロジェクトバンドルを復元しました：',
      importErrorPrefix: 'バンドル検証エラー：',
      bundleTitle: '標準化研究プロジェクトバンドル（出力 / 復元）',
      bundleSubtitle: '現在の標的・候補 SMILES・研究目標・AI レポート・対話履歴を JSON 形式で一括保存または再読込して再現できます。',
    },
  },
  en: {
    liveLookup: {
      toggleLabel: 'Live PubChem / UniProt Lookup',
      panelTitle: 'Live Public Biomedical Database Lookup (PubChem / UniProtKB)',
      panelSubtitle:
        'Query PubChem PUG REST and UniProtKB live through hardened server-side proxies to import verified SMILES or any human reviewed protein target directly into the workspace.',
      tabPubchem: 'PubChem Compounds',
      tabUniprot: 'UniProt Protein Targets',
      pubchemPlaceholder: 'Enter compound name, e.g. Metformin, Sitagliptin, Erlotinib',
      uniprotPlaceholder: 'Enter human gene symbol or UniProt ID, e.g. KCNJ11, DPP4, P27487',
      searchBtn: 'Search Live',
      searchingBtn: 'Searching...',
      addCandidateBtn: 'Add to Workspace',
      inspectBtn: 'Inspect 2D',
      loadTargetBtn: 'Load as Active Target',
      loadedTargetToast: 'Loaded live UniProt target into workspace',
      addedCandidateToast: 'Added live PubChem compound to candidate batch',
      emptyHintPubchem: 'Search any known drug or small molecule name to fetch CID, canonical SMILES, and formula.',
      emptyHintUniprot: 'Search any human reviewed protein (Homo sapiens) to load sequence, PDB/AlphaFold metadata, and run multi-agent analysis.',
      quickExamples: 'Quick examples:',
      pubchemQuickLabel: 'Fetch from PubChem',
      livePubmedTitle: 'Live NCBI PubMed Literature Supplement',
      livePubmedBtn: 'Fetch Live PubMed',
      livePubmedLoading: 'Querying PubMed...',
      livePubmedCountSuffix: 'live PMID records',
      liveBadge: 'Live API',
    },
    leadOpt: {
      sectionTitle: 'Lead Optimization · R-Group Modification Simulator',
      sectionSubtitle:
        'Apply deterministic medicinal chemistry R-group modifications (fluorination, hydroxylation, methylation, bioisostere swaps) to inspect ΔMW, ΔcLogP, ΔESOL LogS, ΔQED, ΔTox21, and ΔDocking ΔG.',
      parentLabel: 'Parent Baseline',
      activeTargetLabel: 'Docking Target',
      colTransform: 'R-Group Modification',
      colDeltaMw: 'ΔMW',
      colDeltaLogP: 'ΔcLogP',
      colDeltaLogS: 'ΔLogS',
      colDeltaQed: 'ΔQED',
      colDeltaTox: 'ΔTox21',
      colDeltaDock: 'ΔDocking ΔG',
      colScore: 'Score',
      colAction: 'Action',
      inspectBtn: 'Inspect',
      addBtn: 'Add',
      addedLabel: 'Added',
      noAnalogs: 'No automated R-group attachment sites were detected on this scaffold. Try a compound containing an aromatic ring or aliphatic chain.',
      disclaimer:
        'Note: Analog descriptors and docking ΔΔG deltas are computational medicinal chemistry aids; synthetic tractability and potency require experimental confirmation.',
      transforms: {
        fluorination: { label: 'Fluorination (-F)', rationale: 'Blocks metabolic soft spots and tunes lipophilic pocket packing' },
        hydroxylation: { label: 'Hydroxylation (-OH)', rationale: 'Adds H-bond donor/acceptor capacity to boost ESOL solubility' },
        methylation: { label: 'Magic Methyl (-CH3)', rationale: 'Enhances hydrophobic complementarity and conformational bias' },
        methoxylation: { label: 'Methoxylation (-OCH3)', rationale: 'Modulates aromatic electronics and H-bond acceptor strength' },
        trifluoromethyl: { label: 'Trifluoromethyl (-CF3)', rationale: 'Electron-withdrawing lipophilic group improving metabolic stability' },
        'solubilizing-amide': { label: 'Carboxamide (-CONH2)', rationale: 'Introduces polar amide handle to improve solubility and H-bonding' },
        'cl-to-f-bioisostere': { label: 'Cl→F Bioisostere', rationale: 'Reduces MW and excess cLogP to mitigate hydrophobic off-target risk' },
        'acid-to-amide': { label: 'Acid→Amide Swap', rationale: 'Removes ionization penalty to improve oral permeability' },
      },
    },
    selectivity: {
      sectionTitle: 'Multi-Target Cross-Selectivity Matrix (Selectivity Heatmap)',
      sectionSubtitle:
        'Dock the current candidate batch across multiple protein targets simultaneously to compute on-target vs. strongest off-target ΔΔG and flag selectivity advantages or off-target risks.',
      targetSelectorLabel: 'Comparison Targets (click to toggle)',
      colCandidate: 'Candidate',
      colDeltaDeltaG: 'Selectivity ΔΔG',
      colBestOffTarget: 'Top Off-Target',
      colStatus: 'Selectivity',
      primaryBadge: 'Primary',
      legendStrong: 'Strong (≤ -8.5 kcal/mol)',
      legendModerate: 'Moderate (-7.0 to -8.5)',
      legendWeak: 'Weak (> -7.0)',
      formulaNote: 'ΔΔG = Primary ΔG − Best Off-Target ΔG (more negative = higher on-target selectivity; positive = potential off-target alert)',
      statuses: {
        高选择性: 'Selective',
        选择性均衡: 'Balanced',
        脱靶警示: 'Off-Target Alert',
      },
    },
    exportPrint: {
      printPdfBtn: 'Print / Save PDF',
      exportBundleBtn: 'Export Bundle (.json)',
      importBundleBtn: 'Import Bundle (.json)',
      importSuccessPrefix: 'Restored research project bundle: ',
      importErrorPrefix: 'Bundle validation failed: ',
      bundleTitle: 'Standardized Research Project Bundle (Export / Import)',
      bundleSubtitle: 'Package the active target, candidate SMILES, research goal, AI report, and chat turns into a versioned JSON archive, or import one to reproduce a session.',
    },
  },
};
