import type { Locale } from './types';

export interface V113Copy {
  navLabel: string;
  autopilot: {
    badge: string;
    title: string;
    subtitle: string;
    diseaseInputLabel: string;
    diseasePlaceholder: string;
    modalityLabel: string;
    modalityOral: string;
    modalityCns: string;
    modalityKinase: string;
    presetsLabel: string;
    discoverTargetsBtn: string;
    discoveringTargets: string;
    runFullAutopilotBtn: string;
    runningAutopilot: string;
    stage1Title: string;
    stage2Title: string;
    stage3Title: string;
    stage4Title: string;
    stage5Title: string;
    statusIdle: string;
    statusRunning: string;
    statusDone: string;
    targetsSectionTitle: string;
    druggabilityLabel: string;
    evidenceLabel: string;
    selectTargetBtn: string;
    selectedTargetBadge: string;
    generateDeNovoBtn: string;
    generatingDeNovo: string;
    deNovoSectionTitle: string;
    noveltyLabel: string;
    nearestDrugLabel: string;
    saScoreLabel: string;
    ftoNovel: string;
    ftoAnalog: string;
    ftoCrowded: string;
    runDryLabBtn: string;
    dossierTitle: string;
    verdictGo: string;
    verdictConditional: string;
    verdictNoGo: string;
    loadWorkspaceBtn: string;
    loadedWorkspaceToast: string;
    saveHistoryBtn: string;
    savedHistoryToast: string;
    autoOptTitle: string;
    autoOptImproved: string;
    autoOptMaintained: string;
    strengthsTitle: string;
    risksTitle: string;
    wetLabPlanTitle: string;
    sourceAiBadge: string;
    sourceLiveDbBadge: string;
    errorEmptyQuery: string;
  };
  safetyAndSynth: {
    title: string;
    subtitle: string;
    panelTitle: string;
    panelPass: string;
    panelWatch: string;
    panelAlert: string;
    cleanRatioSuffix: string;
    colTarget: string;
    colOrgan: string;
    colIc50: string;
    colRisk: string;
    colDriver: string;
    synthTitle: string;
    stepsLabel: string;
    yieldLabel: string;
    costLabel: string;
    saLabel: string;
    blocksTitle: string;
    routeTitle: string;
    inStockBadge: string;
    customBadge: string;
  };
}

export const V113_COPY: Record<Locale, V113Copy> = {
  zh: {
    navLabel: 'AI 新药发现',
    autopilot: {
      badge: 'v1.13 端到端全自动新药发现与干实验驾驶舱',
      title: '疾病靶点自动挖掘 · 全新靶向药设计 · 一键干实验闭环',
      subtitle:
        '输入疾病或耐药机制，系统联动 Open Targets / UniProt 与 AI 推理自动筛选高潜力靶点，从头设计全新小分子并完成全维度干实验、自动优化、脱靶安全谱与可合成性结题评估。',
      diseaseInputLabel: '疾病、适应症或通路科研需求',
      diseasePlaceholder: '例如：三阴性乳腺癌 DNA 损伤修复合成致死靶点、阿尔茨海默病神经炎症透脑抑制剂...',
      modalityLabel: '成药策略 (TPP)',
      modalityOral: '口服 First-in-Class',
      modalityCns: '中枢透脑 CNS BIC',
      modalityKinase: '高选择性激酶/抗肿瘤',
      presetsLabel: '典型前沿场景一键填入',
      discoverTargetsBtn: '1. 挖掘潜在靶点',
      discoveringTargets: '正在联动 UniProt / Open Targets 与 AI 挖掘靶点...',
      runFullAutopilotBtn: '一键全流程自动干实验',
      runningAutopilot: '正在执行全自动干实验流水线...',
      stage1Title: '潜在靶点挖掘',
      stage2Title: '全新分子生成与 FTO 查重',
      stage3Title: '全维度干实验计算',
      stage4Title: '头号新药自动优化',
      stage5Title: '脱靶安全与结题报告',
      statusIdle: '待执行',
      statusRunning: '运行中',
      statusDone: '已完成',
      targetsSectionTitle: '候选潜在靶点成药性排序',
      druggabilityLabel: '成药性',
      evidenceLabel: '证据强度',
      selectTargetBtn: '设为立项靶点',
      selectedTargetBadge: '当前立项靶点',
      generateDeNovoBtn: '2. 为该靶点从头设计全新靶向药',
      generatingDeNovo: '正在从头设计全新候选分子并核验 SMILES 与专利新颖度...',
      deNovoSectionTitle: '全新靶向药候选设计（De Novo + FTO 专利新颖度核验）',
      noveltyLabel: 'FTO 新颖度',
      nearestDrugLabel: '最近已知上市药',
      saScoreLabel: '合成难度 SA',
      ftoNovel: '高新颖化学空间',
      ftoAnalog: '衍生物空间',
      ftoCrowded: '专利拥挤区',
      runDryLabBtn: '3. 启动全维度干实验与自动优化',
      dossierTitle: '全新靶向药干实验结题申报摘要（Executive Dry-Lab Dossier）',
      verdictGo: 'GO · 建议推进湿实验合成与体外验证',
      verdictConditional: 'CONDITIONAL GO · 建议先按优化方案微调后合成',
      verdictNoGo: 'NO-GO · 建议更换母核重新设计',
      loadWorkspaceBtn: '一键载入完整工作台（3D 对接 / 报告 / 探索）',
      loadedWorkspaceToast: '已将立项靶点与全新候选队列同步载入全功能工作台！',
      saveHistoryBtn: '归档至研究历史',
      savedHistoryToast: '已归档至研究历史，可随时跨版本对比。',
      autoOptTitle: '自动优胜劣汰改构对比（Stage 4 闭环）',
      autoOptImproved: '自动发现更优改构分子',
      autoOptMaintained: '初版头号分子在 1 步药化邻域已达局部最优',
      strengthsTitle: '核心干实验优势',
      risksTitle: '主要待解风险点',
      wetLabPlanTitle: '下一步湿实验验证路线图',
      sourceAiBadge: 'Gemini AI + Open Targets / UniProt 实时协同',
      sourceLiveDbBadge: 'UniProt / Open Targets 确定性化学引擎',
      errorEmptyQuery: '请先输入疾病名称、通路或耐药机制。',
    },
    safetyAndSynth: {
      title: '虚拟脱靶安全面板（SafetyScreen-8）与逆合成落地评估',
      subtitle: '针对全新设计分子评估 8 大临床前高危脱靶受体风险，并拆解分步合成路线、砌块可得性与克级成本',
      panelTitle: '8 靶点早期脱靶安全雷达（SafetyScreen-8）',
      panelPass: '脱靶洁净 (PASS)',
      panelWatch: '需重点监控 (WATCH)',
      panelAlert: '高危脱靶警示 (ALERT)',
      cleanRatioSuffix: '个低风险靶点',
      colTarget: '脱靶受体 / 通道',
      colOrgan: '关联器官风险',
      colIc50: '预测 IC50 (µM)',
      colRisk: '风险等级',
      colDriver: '结构诱因解析',
      synthTitle: '分步合成路线与关键砌块成本评估',
      stepsLabel: '预估步数',
      yieldLabel: '总收率估算',
      costLabel: '克级成本',
      saLabel: 'SA 复杂度',
      blocksTitle: '关键商业砌块可得性',
      routeTitle: '推荐逆合成拆解路线',
      inStockBadge: '现货商业砌块',
      customBadge: '需定制砌块',
    },
  },
  ja: {
    navLabel: 'AI 新薬発見',
    autopilot: {
      badge: 'v1.13 エンドツーエンド自動創薬＆ドライラボ操縦室',
      title: '潜在標的自動探索・新規標的薬 De Novo 設計・自動ドライラボ完結',
      subtitle:
        '疾患や耐性機序を入力すると、Open Targets / UniProt と AI 推論を連携して高ポテンシャル標的を抽出し、新規低分子の設計・全項目ドライラボ検証・自動最適化・オフターゲット安全性＆合成評価まで一気通貫で完了します。',
      diseaseInputLabel: '疾患・適応症・パスウェイ要件',
      diseasePlaceholder: '例：トリプルネガティブ乳がん合成致死標的、アルツハイマー病神経炎症中枢阻害薬...',
      modalityLabel: '創薬モダリティ (TPP)',
      modalityOral: '経口 First-in-Class',
      modalityCns: '中枢移行 CNS BIC',
      modalityKinase: '高選択的キナーゼ/抗腫瘍',
      presetsLabel: '代表シナリオをワンクリック入力',
      discoverTargetsBtn: '1. 潜在標的を探索',
      discoveringTargets: 'UniProt / Open Targets・AI で標的を探索中...',
      runFullAutopilotBtn: 'ワンクリック全自動ドライラボ実行',
      runningAutopilot: '全自動ドライラボパイプライン実行中...',
      stage1Title: '潜在標的探索',
      stage2Title: 'De Novo 分子生成＆FTO照合',
      stage3Title: '全項目ドライラボ計算',
      stage4Title: '自動リード最適化',
      stage5Title: 'オフターゲット＆最終結論',
      statusIdle: '待機中',
      statusRunning: '実行中',
      statusDone: '完了',
      targetsSectionTitle: '候補標的ドラッガビリティ順位',
      druggabilityLabel: '創薬適性',
      evidenceLabel: '根拠強度',
      selectTargetBtn: 'この標的を採用',
      selectedTargetBadge: '選択中の標的',
      generateDeNovoBtn: '2. 標的向け新規候補薬を De Novo 生成',
      generatingDeNovo: '新規 SMILES 設計と FTO 新規性検証を実行中...',
      deNovoSectionTitle: '新規設計候補分子（De Novo + FTO 特許新規性検証）',
      noveltyLabel: 'FTO 新規性',
      nearestDrugLabel: '最類似承認薬',
      saScoreLabel: '合成難度 SA',
      ftoNovel: '高新規性空間',
      ftoAnalog: '誘導体空間',
      ftoCrowded: '特許密集域',
      runDryLabBtn: '3. 全項目ドライラボ＆自動最適化を実行',
      dossierTitle: '新規標的薬ドライラボ最終サマリー（Executive Dossier）',
      verdictGo: 'GO · ウェット合成および生化学評価への移行を推奨',
      verdictConditional: 'CONDITIONAL GO · 最適化案を反映後に合成検証を推奨',
      verdictNoGo: 'NO-GO · 骨格ホッピングによる再設計を推奨',
      loadWorkspaceBtn: '全機能ワークスペースへ展開（3Dドッキング / 報告）',
      loadedWorkspaceToast: '標的と新規候補分子をメインワークスペースへ読み込みました。',
      saveHistoryBtn: '研究履歴へアーカイブ',
      savedHistoryToast: '研究履歴に保存しました。',
      autoOptTitle: '自動リード最適化ビフォー・アフター（Stage 4）',
      autoOptImproved: 'より高スコアの改変体を自動発見',
      autoOptMaintained: '初期リードは 1 ステップ近傍で局所最適に到達',
      strengthsTitle: 'ドライラボ主要強み',
      risksTitle: '残存リスク要因',
      wetLabPlanTitle: '次段階ウェット実験検証プラン',
      sourceAiBadge: 'Gemini AI + Open Targets / UniProt 連携',
      sourceLiveDbBadge: 'UniProt / Open Targets 決定論的計算エンジン',
      errorEmptyQuery: '疾患名・パスウェイ・耐性機序を入力してください。',
    },
    safetyAndSynth: {
      title: 'オフターゲット安全パネル（SafetyScreen-8）＆ 逆合成ルート評価',
      subtitle: '新規分子の主要 8 種オフターゲット受容体リスクと、ステップ数・収率・ビルディングブロック入手性を評価',
      panelTitle: '8 標的オフターゲット安全スクリーニング',
      panelPass: 'クリーン (PASS)',
      panelWatch: '要注意 (WATCH)',
      panelAlert: '高リスク警告 (ALERT)',
      cleanRatioSuffix: '標的が低リスク',
      colTarget: 'オフターゲット受容体',
      colOrgan: '関連臓器リスク',
      colIc50: '予測 IC50 (µM)',
      colRisk: 'リスク判定',
      colDriver: '構造要因',
      synthTitle: '合成ルート・ビルディングブロック原価見積',
      stepsLabel: '推定工程数',
      yieldLabel: '総収率目安',
      costLabel: 'グラム単価目安',
      saLabel: 'SA 難度',
      blocksTitle: '主要ビルディングブロック供給性',
      routeTitle: '推奨合成ステップ',
      inStockBadge: '市販在庫あり',
      customBadge: 'カスタム合成',
    },
  },
  en: {
    navLabel: 'AI Discovery',
    autopilot: {
      badge: 'v1.13 End-to-End Autonomous Drug Discovery & Dry-Lab Autopilot',
      title: 'Automated Target Discovery · De Novo Drug Design · Full Dry-Lab Loop',
      subtitle:
        'Enter any disease, resistance mechanism, or pathway. The platform combines Open Targets / UniProt data with AI synthesis to rank druggable targets, design novel SMILES with FTO patent novelty checks, and execute the complete in silico dry-lab, auto-optimization, SafetyScreen-8, and synthesis dossier.',
      diseaseInputLabel: 'Disease, Indication, or Pathway Brief',
      diseasePlaceholder: 'e.g., Triple-negative breast cancer synthetic lethality, CNS-penetrant Alzheimer neuroinflammation...',
      modalityLabel: 'Target Product Profile (TPP)',
      modalityOral: 'Oral First-in-Class',
      modalityCns: 'CNS Penetrant BIC',
      modalityKinase: 'Selective Kinase / Oncology',
      presetsLabel: 'Curated Disease Presets',
      discoverTargetsBtn: '1. Discover Targets',
      discoveringTargets: 'Querying UniProt / Open Targets & AI triage...',
      runFullAutopilotBtn: 'Run 1-Click Full Dry-Lab Autopilot',
      runningAutopilot: 'Executing end-to-end automated dry-lab...',
      stage1Title: 'Target Discovery',
      stage2Title: 'De Novo Design & FTO',
      stage3Title: 'Full Dry-Lab Battery',
      stage4Title: 'Auto Lead Optimization',
      stage5Title: 'SafetyScreen & Dossier',
      statusIdle: 'Pending',
      statusRunning: 'Running',
      statusDone: 'Completed',
      targetsSectionTitle: 'Ranked Potential Protein Targets',
      druggabilityLabel: 'Druggability',
      evidenceLabel: 'Evidence',
      selectTargetBtn: 'Select Target',
      selectedTargetBadge: 'Active Discovery Target',
      generateDeNovoBtn: '2. Design Novel Targeted Drugs (De Novo)',
      generatingDeNovo: 'Generating novel SMILES & verifying chemistry / FTO novelty...',
      deNovoSectionTitle: 'De Novo Targeted Candidates (Validated + FTO Patent Novelty)',
      noveltyLabel: 'FTO Novelty',
      nearestDrugLabel: 'Nearest Approved Drug',
      saScoreLabel: 'SA Score',
      ftoNovel: 'Novel IP Space',
      ftoAnalog: 'Analog Space',
      ftoCrowded: 'Crowded IP',
      runDryLabBtn: '3. Execute Full Dry-Lab & Auto-Optimization',
      dossierTitle: 'Executive Dry-Lab Go/No-Go Dossier',
      verdictGo: 'GO · Advance to Wet-Lab Synthesis & Biochemical Assay',
      verdictConditional: 'CONDITIONAL GO · Apply Auto-Opt Refinements Before Synthesis',
      verdictNoGo: 'NO-GO · Pivot Core Scaffold & Re-Design',
      loadWorkspaceBtn: 'Load Target & Novel Leads into Full Workspace',
      loadedWorkspaceToast: 'Loaded discovered target & novel candidates into main workspace!',
      saveHistoryBtn: 'Archive to History',
      savedHistoryToast: 'Archived dry-lab study to Research History.',
      autoOptTitle: 'Automated Lead Optimization Delta (Stage 4)',
      autoOptImproved: 'Superior Optimized Analog Identified',
      autoOptMaintained: 'Initial Lead Optimal Within 1-Step Neighborhood',
      strengthsTitle: 'Key Dry-Lab Strengths',
      risksTitle: 'Key Liabilities to Watch',
      wetLabPlanTitle: 'Recommended Wet-Lab Validation Roadmap',
      sourceAiBadge: 'Gemini AI + Open Targets / UniProt Live Synergy',
      sourceLiveDbBadge: 'UniProt / Open Targets + Deterministic Cheminformatics',
      errorEmptyQuery: 'Please enter a disease, pathway, or resistance mechanism first.',
    },
    safetyAndSynth: {
      title: 'Virtual Off-Target SafetyScreen-8 & Retrosynthetic Feasibility',
      subtitle: 'Evaluates 8 high-priority preclinical safety receptors alongside step count, yield, and building-block availability',
      panelTitle: 'SafetyScreen-8 Off-Target Panel',
      panelPass: 'Clean Panel (PASS)',
      panelWatch: 'Watch Flags (WATCH)',
      panelAlert: 'High-Risk Alert (ALERT)',
      cleanRatioSuffix: 'low-risk targets',
      colTarget: 'Off-Target Receptor / Channel',
      colOrgan: 'Organ Risk',
      colIc50: 'Pred. IC50 (µM)',
      colRisk: 'Risk Band',
      colDriver: 'Structural Driver',
      synthTitle: 'Retrosynthetic Route & Building-Block Cost',
      stepsLabel: 'Est. Steps',
      yieldLabel: 'Overall Yield',
      costLabel: 'Est. $/g',
      saLabel: 'SA Score',
      blocksTitle: 'Key Commercial Building Blocks',
      routeTitle: 'Proposed Synthetic Route',
      inStockBadge: 'In-Stock',
      customBadge: 'Custom Synthon',
    },
  },
};
