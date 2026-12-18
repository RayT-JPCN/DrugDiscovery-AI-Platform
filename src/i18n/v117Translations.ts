import type { Locale } from './types';

export interface V117Translations {
  stereoLab: {
    title: string;
    subtitle: string;
    kpiCenters: string;
    kpiEudysmic: string;
    kpiRacemization: string;
    kpiAtropisomer: string;
    centersTitle: string;
    noCentersNote: string;
    strategiesTitle: string;
    colStrategy: string;
    colIp: string;
    colCmc: string;
    colCog: string;
    colReg: string;
    recommendedTag: string;
  };
  indGlpGantt: {
    title: string;
    subtitle: string;
    kpiRatNoael: string;
    kpiNonRodentNoael: string;
    kpiSafetyMargin: string;
    kpiTimelineBudget: string;
    hazardsTitle: string;
    colEndpoint: string;
    colRisk: string;
    colDriver: string;
    colMitigation: string;
    ganttTitle: string;
    criticalTag: string;
    monthPrefix: string;
  };
  atomEditor: {
    modeToggleOn: string;
    modeToggleOff: string;
    promptSelectAtom: string;
    selectedAtomLabel: string;
    replaceLabel: string;
    attachLabel: string;
    deleteAtomBtn: string;
    undoBtn: string;
    overlayLabel: string;
    overlayNone: string;
    pharmacophoreToggle: string;
    rmsdLabel: string;
    pharmMatchLabel: string;
    shapeOverlapLabel: string;
  };
  vhtsFunnel: {
    title: string;
    subtitle: string;
    runBuiltinBtn: string;
    runCustomBtn: string;
    customToggleBtn: string;
    customPlaceholder: string;
    funnelTitle: string;
    mapTitle: string;
    mapSubtitle: string;
    hitsTitle: string;
    importHitBtn: string;
    pinHitBtn: string;
    importedToast: string;
    colName: string;
    colCluster: string;
    colMwLogp: string;
    colLogSTox: string;
    colMpo: string;
    colActions: string;
    linkedTargetLabel: string;
    uploadFileBtn: string;
    loadSample300Btn: string;
    parsedCountPrefix: string;
    autoSyncLabel: string;
    syncLimitLabel: string;
    syncModeReplace: string;
    syncModeAppend: string;
    syncNowBtn: string;
    jumpWorkspaceBtn: string;
    restoreDefaultBtn: string;
    syncBannerPrefix: string;
    syncBannerFallbackNote: string;
    vhtsAgentRole: string;
    vhtsBadgePrefix: string;
  };
}

export const V117_COPY: Record<Locale, V117Translations> = {
  zh: {
    stereoLab: {
      title: '手性立体化学审计与对映体（R/S）/ 阻转异构分析器',
      subtitle: '识别手性中心、潜手性位点、E/Z 异构与受阻联芳基阻转异构能垒，预测优映体活性比、体内手性翻转风险与 Chiral Switch 申报策略',
      kpiCenters: '手性中心 (已指定 / 总计)',
      kpiEudysmic: '预测优映体活性比 (ER)',
      kpiRacemization: '体内手性翻转 / 消旋风险',
      kpiAtropisomer: '阻转异构分级 (Atropisomer)',
      centersTitle: '手性位点与体内构型稳定性明细',
      noCentersNote: '当前为非手性骨架（0 个手性中心），无手性拆分与异构体桥接负担，CMC 放大成本最优。',
      strategiesTitle: '开发策略对比：单一对映体 vs 外消旋体 vs 非手性改构（Chiral Switch）',
      colStrategy: '开发策略',
      colIp: '专利壁垒',
      colCmc: '手性 CMC 复杂度',
      colCog: 'CoG 成本变化',
      colReg: 'FDA / NMPA 申报考量',
      recommendedTag: '推荐路线',
    },
    indGlpGantt: {
      title: '临床前 GLP 毒理（28 天重复给药 NOAEL）与 PCC → IND 关键路径甘特图',
      subtitle: '预测大鼠/非啮齿类 28 天重复给药 NOAEL、Ames/光毒/DILI/骨髓抑制器官毒性，自动生成 12–18 个月 IND 关键路径与预算拆分（同步写入 Pre-IND 第 7 节）',
      kpiRatNoael: '大鼠 28 天 NOAEL',
      kpiNonRodentNoael: '非啮齿类 28 天 NOAEL',
      kpiSafetyMargin: 'HED 首剂安全倍数',
      kpiTimelineBudget: 'IND 关键路径 / 预算',
      hazardsTitle: '临床前靶器官毒性与 ICH S2 / S7B / S10 风险矩阵',
      colEndpoint: '毒理与安全药理终点',
      colRisk: '风险等级',
      colDriver: '结构 / 暴露驱动因素',
      colMitigation: 'IND 前缓解与试验方案',
      ganttTitle: 'PCC → IND 关键路径甘特图与分阶段预算（单位：千美元 $K）',
      criticalTag: '关键路径',
      monthPrefix: 'M',
    },
    atomEditor: {
      modeToggleOn: '原子画板编辑模式：开启',
      modeToggleOff: '开启 2D 点击改构画板',
      promptSelectAtom: '点击上方 2D 结构中的任意原子，直接替换元素（C/N/O/F/Cl/S）、嫁接基团或删除端基原子',
      selectedAtomLabel: '已选中原子',
      replaceLabel: '元素替换',
      attachLabel: '连接基团',
      deleteAtomBtn: '删除端基原子',
      undoBtn: '撤销一步',
      overlayLabel: '双配体 3D 叠合参考',
      overlayNone: '无叠合（单配体）',
      pharmacophoreToggle: '3D 药效团球体 (HBD/HBA/芳环)',
      rmsdLabel: '叠合 RMSD',
      pharmMatchLabel: '药效团重合率',
      shapeOverlapLabel: '三维形状重叠度',
    },
    vhtsFunnel: {
      title: '百级分子虚拟高通量筛选漏斗（vHTS Funnel）与化学空间骨架聚类图',
      subtitle: '支持内置 120 分子六大母核库或自定义 ≤500 条 SMILES 列表，逐级过滤、绘制 2D 化学空间聚类图，并可同步至候选分子列表',
      runBuiltinBtn: '运行 120 分子基准库 vHTS 筛选',
      runCustomBtn: '运行自定义库筛选',
      customToggleBtn: '粘贴自定义分子库 (≤300)',
      customPlaceholder: '每行一条：SMILES,分子名称（或仅粘贴 SMILES）',
      funnelTitle: '5 级虚拟筛选漏斗（自动去重 → Ro5/Veber → PAINS/毒理 → 靶点 MPO → 骨架代表）',
      mapTitle: '2D 化学空间分布与母核骨架聚类地图（PC1 疏水/尺寸 vs PC2 极性/类药性）',
      mapSubtitle: '彩色实心点 = 通过全部筛选门槛的命中分子；灰点 = 漏斗淘汰分子；悬停或点击查看详情',
      hitsTitle: '各母核簇代表性 Top 命中分子（一键导入工作台或 Pin 对比）',
      importHitBtn: '导入工作台',
      pinHitBtn: 'Pin 对比',
      importedToast: '已导入工作台候选列表',
      colName: '命中分子',
      colCluster: '母核骨架簇',
      colMwLogp: 'MW / cLogP',
      colLogSTox: 'LogS / Tox21',
      colMpo: 'MPO 评分',
      colActions: '操作',
      linkedTargetLabel: '联动蛋白靶点',
      uploadFileBtn: '上传 CSV / SMI 文件',
      loadSample300Btn: '填充 300 条示例 SMILES',
      parsedCountPrefix: '已识别',
      autoSyncLabel: '筛选后自动联动工作台（更新候选分子、排序与执行追踪）',
      syncLimitLabel: '同步 Top',
      syncModeReplace: '替换候选池',
      syncModeAppend: '追加至候选池',
      syncNowBtn: '一键同步 Top 命中至工作台',
      jumpWorkspaceBtn: '查看上方执行追踪与排序 ↑',
      restoreDefaultBtn: '恢复靶点默认分子',
      syncBannerPrefix: '已与上方工作台全链路联动',
      syncBannerFallbackNote: '（已按最高 MPO 补足代表分子）',
      vhtsAgentRole: '百级分子虚拟筛选漏斗与化学空间聚类',
      vhtsBadgePrefix: 'vHTS 联动',
    },
  },
  ja: {
    stereoLab: {
      title: '立体化学キラル監査・鏡像異性体 (R/S)＆アトロプ異性体解析ラボ',
      subtitle: 'キラル中心・E/Z 異性・軸不斉回転障壁を検出し、Eudysmic Ratio、生体内ラセミ化リスク、単一エナンチオマー vs ラセミ体戦略を比較',
      kpiCenters: 'キラル中心 (指定 / 合計)',
      kpiEudysmic: '予測 Eudysmic Ratio',
      kpiRacemization: '生体内ラセミ化リスク',
      kpiAtropisomer: 'アトロプ異性体クラス',
      centersTitle: '立体中心と生体内立体安定性リスト',
      noCentersNote: 'アキラル骨格（立体中心 0）のためキラル分離や異性体ブリッジング不要で、GMP 原価に優れます。',
      strategiesTitle: '開発戦略比較：単一エナンチオマー vs ラセミ体 vs アキラル設計',
      colStrategy: '開発戦略',
      colIp: '特許保護力',
      colCmc: 'キラル CMC 難易度',
      colCog: 'CoG 増減',
      colReg: 'FDA / PMDA 規制方針',
      recommendedTag: '推奨ルート',
    },
    indGlpGantt: {
      title: '前臨床 GLP 毒性（28 日反復投与 NOAEL）＆ PCC → IND ガントチャート・予算計画',
      subtitle: 'ラット/非げっ歯類 28 日 NOAEL、Ames・光毒性・DILI・骨髄抑制リスクを予測し、12–18 ヶ月 IND クリティカルパスと予算を自動生成（Pre-IND 第 7 節連携）',
      kpiRatNoael: 'ラット 28 日 NOAEL',
      kpiNonRodentNoael: '非げっ歯類 28 日 NOAEL',
      kpiSafetyMargin: 'HED 初回安全マージン',
      kpiTimelineBudget: 'IND 期間 / 総予算',
      hazardsTitle: '前臨床臓器毒性＆ ICH S2 / S7B / S10 リスクマトリクス',
      colEndpoint: '毒性・安全性薬理項目',
      colRisk: 'リスク',
      colDriver: '構造・暴露要因',
      colMitigation: 'IND 前緩和策・試験計画',
      ganttTitle: 'PCC → IND クリティカルパス・ガントチャート＆予算 ($K)',
      criticalTag: 'クリティカル',
      monthPrefix: 'M',
    },
    atomEditor: {
      modeToggleOn: '2D 原子クリック編集：ON',
      modeToggleOff: '2D 原子クリック編集を開く',
      promptSelectAtom: '2D 構造の任意原子をクリックして元素置換 (C/N/O/F/Cl/S)・置換基付加・末端原子削除を実行',
      selectedAtomLabel: '選択原子',
      replaceLabel: '元素置換',
      attachLabel: '置換基付加',
      deleteAtomBtn: '末端原子を削除',
      undoBtn: '元に戻す',
      overlayLabel: '3D 比較リガンド重畳',
      overlayNone: '重畳なし（単一表示）',
      pharmacophoreToggle: '3D ファーマコフォア球体 (HBD/HBA/芳香環)',
      rmsdLabel: '重畳 RMSD',
      pharmMatchLabel: 'ファーマコフォア一致率',
      shapeOverlapLabel: '3D 形状重畳率',
    },
    vhtsFunnel: {
      title: '仮想ハイスループットスクリーニング (vHTS) ファネル＆ケミカルスペース骨格マップ',
      subtitle: '内蔵 120 化合物 6 骨格ライブラリまたは独自 SMILES（最大 500 件）を 5 段階フィルタで選別し、2D ケミカルスペース骨格クラスタ図を描画・同期',
      runBuiltinBtn: '120 化合物基準庫 vHTS 実行',
      runCustomBtn: 'カスタム庫をスクリーニング',
      customToggleBtn: '独自ライブラリ貼付 (≤300)',
      customPlaceholder: '1 行 1 件：SMILES,化合物名',
      funnelTitle: '5 段階 vHTS フィルタリングファネル',
      mapTitle: '2D ケミカルスペース＆骨格クラスタ散布図（PC1 疎水性/サイズ vs PC2 極性/ドラッグライクネス）',
      mapSubtitle: 'カラー点 = 全基準通過ヒット；グレー点 = 脱落化合物',
      hitsTitle: '骨格クラスタ代表 Top ヒット（ワークスペース導入 / Pin 比較）',
      importHitBtn: 'ワークスペース追加',
      pinHitBtn: 'Pin 比較',
      importedToast: 'ワークスペース候補へ追加しました',
      colName: 'ヒット化合物',
      colCluster: '骨格クラスタ',
      colMwLogp: 'MW / cLogP',
      colLogSTox: 'LogS / Tox21',
      colMpo: 'MPO スコア',
      colActions: '操作',
      linkedTargetLabel: '連携ターゲット',
      uploadFileBtn: 'CSV / SMI ファイル読込',
      loadSample300Btn: '300 件サンプル入力',
      parsedCountPrefix: '解析済み',
      autoSyncLabel: 'スクリーニング後にワークスペースへ自動連携（候補・順位・実行トレース）',
      syncLimitLabel: '同期 Top',
      syncModeReplace: '候補を置換',
      syncModeAppend: '候補へ追加',
      syncNowBtn: 'Top ヒットを一括同期',
      jumpWorkspaceBtn: '上の実行トレース・順位を見る ↑',
      restoreDefaultBtn: '既定候補に戻す',
      syncBannerPrefix: 'ワークスペース全体と連携済み',
      syncBannerFallbackNote: '（高 MPO 有効化合物で補完）',
      vhtsAgentRole: '大規模 vHTS ファネル選別＆骨格クラスタリング',
      vhtsBadgePrefix: 'vHTS 連携',
    },
  },
  en: {
    stereoLab: {
      title: 'Stereochemistry Audit, Chiral Switch & Atropisomer Lab',
      subtitle: 'Detects tetrahedral chiral centers, E/Z isomers, and hindered biaryl atropisomer barriers; estimates Eudysmic Ratio, in vivo racemization risk, and single-enantiomer vs racemate strategy',
      kpiCenters: 'Chiral Centers (Spec / Total)',
      kpiEudysmic: 'Predicted Eudysmic Ratio',
      kpiRacemization: 'In Vivo Racemization Risk',
      kpiAtropisomer: 'Atropisomer Class',
      centersTitle: 'Stereocenter & Configurational Stability Audit',
      noCentersNote: 'Achiral scaffold (0 stereocenters) — zero chiral separation overhead and lowest GMP CoG burden.',
      strategiesTitle: 'Development Strategy: Single Enantiomer vs Racemate vs Achiral Redesign',
      colStrategy: 'Strategy',
      colIp: 'IP Strength',
      colCmc: 'Chiral CMC Complexity',
      colCog: 'CoG Delta',
      colReg: 'FDA / EMA Regulatory Posture',
      recommendedTag: 'Recommended',
    },
    indGlpGantt: {
      title: 'IND-Enabling 28-Day GLP Toxicology, Critical-Path Gantt & Budget Planner',
      subtitle: 'Predicts 28-day Rat & Non-Rodent NOAEL, Ames/Phototoxicity/DILI/Myelotoxicity organ hazards, and a 12–18 month PCC → IND Gantt schedule & budget (auto-synced to Pre-IND Section 7)',
      kpiRatNoael: 'Rat 28-Day NOAEL',
      kpiNonRodentNoael: 'Non-Rodent 28-Day NOAEL',
      kpiSafetyMargin: 'HED FIH Safety Margin',
      kpiTimelineBudget: 'IND Timeline / Budget',
      hazardsTitle: 'Preclinical Organ Toxicity & ICH S2 / S7B / S10 Hazard Matrix',
      colEndpoint: 'Toxicology / Safety Endpoint',
      colRisk: 'Risk Tier',
      colDriver: 'Structural / Exposure Driver',
      colMitigation: 'Pre-IND Mitigation Plan',
      ganttTitle: 'PCC → IND Critical-Path Gantt & Itemized Budget ($K USD)',
      criticalTag: 'Critical Path',
      monthPrefix: 'M',
    },
    atomEditor: {
      modeToggleOn: '2D Atom Click-Editor: ON',
      modeToggleOff: 'Enable 2D Atom Click-Editor',
      promptSelectAtom: 'Click any atom on the 2D structure above to swap elements (C/N/O/F/Cl/S), attach substituents, or delete terminal atoms',
      selectedAtomLabel: 'Selected Atom',
      replaceLabel: 'Swap Element',
      attachLabel: 'Attach Group',
      deleteAtomBtn: 'Delete Leaf Atom',
      undoBtn: 'Undo Edit',
      overlayLabel: '3D Dual-Ligand Overlay',
      overlayNone: 'None (Single Ligand)',
      pharmacophoreToggle: '3D Pharmacophore Spheres (HBD/HBA/Arom)',
      rmsdLabel: 'Overlay RMSD',
      pharmMatchLabel: 'Pharmacophore Match',
      shapeOverlapLabel: '3D Shape Overlap',
    },
    vhtsFunnel: {
      title: 'Batch Virtual High-Throughput Screening (vHTS) Funnel & Chemical Space Scaffold Map',
      subtitle: 'Screens 120 curated 6-scaffold library compounds (or up to 500 custom SMILES) through a 5-stage triage funnel, projects 2D chemical-space clusters, and syncs up to 500 hits to Workspace',
      runBuiltinBtn: 'Run 120-Compound Benchmark vHTS',
      runCustomBtn: 'Screen Custom Library',
      customToggleBtn: 'Paste Custom Library (≤300)',
      customPlaceholder: 'One per line: SMILES,Name (or bare SMILES)',
      funnelTitle: '5-Stage Virtual Screening Funnel (Dedup → Ro5/Veber → PAINS/Tox → Target MPO → Scaffold Reps)',
      mapTitle: '2D Chemical Space & Scaffold Cluster Map (PC1 Lipophilicity/Size vs PC2 Polarity/QED)',
      mapSubtitle: 'Colored dots = passing hits by scaffold cluster; gray dots = filtered compounds',
      hitsTitle: 'Scaffold-Diverse Top Representative Hits (Import to Workspace or Pin)',
      importHitBtn: 'Add to Workspace',
      pinHitBtn: 'Pin Compare',
      importedToast: 'Imported into Workspace candidates',
      colName: 'Hit Compound',
      colCluster: 'Scaffold Cluster',
      colMwLogp: 'MW / cLogP',
      colLogSTox: 'LogS / Tox21',
      colMpo: 'MPO Score',
      colActions: 'Actions',
      linkedTargetLabel: 'Linked Target',
      uploadFileBtn: 'Upload CSV / SMI',
      loadSample300Btn: 'Load 300 Sample SMILES',
      parsedCountPrefix: 'Parsed',
      autoSyncLabel: 'Auto-sync to Workspace after run (candidates, ranking & agent trace)',
      syncLimitLabel: 'Sync Top',
      syncModeReplace: 'Replace batch',
      syncModeAppend: 'Append to batch',
      syncNowBtn: 'Sync Top Hits to Workspace',
      jumpWorkspaceBtn: 'View Trace & Ranking ↑',
      restoreDefaultBtn: 'Restore Defaults',
      syncBannerPrefix: 'Synced with Workspace',
      syncBannerFallbackNote: ' (supplemented with highest-MPO valid molecules)',
      vhtsAgentRole: 'Batch vHTS Funnel Triage & Scaffold Clustering',
      vhtsBadgePrefix: 'vHTS Linked',
    },
  },
};
