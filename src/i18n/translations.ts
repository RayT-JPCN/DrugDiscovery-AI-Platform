import type { Locale } from './types';

export interface TranslationDictionary {
  brandName: string;
  switchLangTitle: string;
  nav: {
    workspace: string;
    explorer: string;
    predictions: string;
    report: string;
    platform: string;
    mainNavLabel: string;
    mobileNavLabel: string;
  };
  topAction: {
    runAgents: string;
    running: string;
  };
  footer: {
    subtitle: string;
    disclaimer: string;
  };
  workspace: {
    kickerPrefix: string;
    kickerSuffix: string;
    title: string;
    subtitle: string;
    currentTarget: string;
    candidateCount: string;
    candidateUnit: string;
    paperCount: string;
    paperUnit: string;
    configAria: string;
    sec01Title: string;
    selectTargetLabel: string;
    researchGoalLabel: string;
    researchGoalPlaceholder: string;
    sec02Title: string;
    inspectTooltip: string;
    removeCandidatePrefix: string;
    molNameSr: string;
    molNamePlaceholder: string;
    smilesSr: string;
    smilesPlaceholder: string;
    addCandidateBtn: string;
    sec03Title: string;
    runWorkflowBtn: string;
    runningWorkflowBtn: string;
    scopeNotice: string;
    targetCardAria: string;
    resolutionLabel: string;
    predictedModel: string;
    seqLengthLabel: string;
    bindingPocketLabel: string;
    fastaLabel: string;
    expandSeq: string;
    collapseSeq: string;
    agentTraceAria: string;
    agentTraceTitle: string;
    agentTraceSubtitle: string;
    totalDuration: string;
    colAgentRole: string;
    colMode: string;
    colTool: string;
    colOutput: string;
    colStatusDuration: string;
    rankingAria: string;
    rankingTitle: string;
    rankingSubtitle: string;
    goPredictions: string;
    goReport: string;
    colRank: string;
    colCandidate: string;
    colMw: string;
    colEsol: string;
    colTox21: string;
    colPriority: string;
    violationsText: string;
    tasks: {
      molecularProperties: string;
      esolSolubility: string;
      tox21Screening: string;
      admetPrediction: string;
      literatureReview: string;
      candidatePrioritization: string;
    };
    errors: {
      emptySmiles: string;
      maxCandidates: string;
      duplicateSmiles: string;
    };
  };
  explorer: {
    kicker: string;
    title: string;
    subtitle: string;
    addToBatchBtn: string;
    copyJsonBtn: string;
    copiedJsonBtn: string;
    inputAria: string;
    molNameLabel: string;
    molNamePlaceholder: string;
    smilesLabel: string;
    smilesPlaceholder: string;
    parseBtn: string;
    parsingBtn: string;
    parseFailedPrefix: string;
    addedSuccess: string;
    presetsLabel: string;
    topologySuffix: string;
    similarityTitle: string;
    similaritySubtitle: string;
    colRefMol: string;
    colCategory: string;
    colTanimoto: string;
    descriptorsTitle: string;
    mwLabel: string;
    logpLabel: string;
    tpsaLabel: string;
    qedLabel: string;
    hbdLabel: string;
    hbaLabel: string;
    rbLabel: string;
    heavyAtomsLabel: string;
    aromaticRingsLabel: string;
    lipinskiTitle: string;
    lipinskiPass: string;
    lipinskiFail: string;
    ruleMw: string;
    ruleLogp: string;
    ruleHbd: string;
    ruleHba: string;
    rulePass: string;
    ruleFail: string;
    quickPredTitle: string;
    quickEsol: string;
    quickAd: string;
    quickTox21: string;
    firstBitsLabel: string;
    morganBarTitle: string;
  };
  viewer: {
    ariaSuffix: string;
    heavyAtoms: string;
    rings: string;
    aromaticRings: string;
    toggleCarbonAria: string;
    zoomInAria: string;
    zoomOutAria: string;
    resetZoomAria: string;
    hoverPrompt: string;
    aromaticLabel: string;
    aliphaticRingLabel: string;
    chainLabel: string;
  };
  predictions: {
    emptyState: string;
    kickerPrefix: string;
    kickerTarget: string;
    kickerSuffix: string;
    title: string;
    subtitle: string;
    exportCsvBtn: string;
    registryAria: string;
    esolAria: string;
    esolTitle: string;
    esolSubtitle: string;
    esolScaleInsoluble: string;
    esolScaleLow: string;
    esolScaleMod: string;
    esolScaleHigh: string;
    solubilityConverted: string;
    nearestTanimotoLabel: string;
    detailAria: string;
    detailSuffix: string;
    giLabel: string;
    bbbLabel: string;
    bbbYes: string;
    bbbNo: string;
    cypLabel: string;
    veberLabel: string;
    veberOk: string;
    veberOver: string;
    inspectInExplorer: string;
    alertsDetected: string;
    noAlerts: string;
    toxTableTitlePrefix: string;
    colEndpoint: string;
    colProb: string;
    colLevel: string;
    colMechanism: string;
    batchAria: string;
    batchTitle: string;
    batchSubtitle: string;
    sortAria: string;
    sortRank: string;
    sortLogS: string;
    sortTox: string;
    sortQed: string;
    sortMw: string;
    colAd: string;
    colScore: string;
    radarAxes: {
      solubility: string;
      absorption: string;
      bbbBalance: string;
      drugLikeness: string;
      safety: string;
      lipinskiFit: string;
    };
    radarSelected: string;
    radarTopRef: string;
    radarAriaSuffix: string;
  };
  report: {
    kickerPrefix: string;
    kickerTask: string;
    titleSuffix: string;
    subtitle: string;
    exportMdBtn: string;
    generateAiBtn: string;
    generatingAiBtn: string;
    sec01Title: string;
    sec01Subtitle: string;
    modelLabel: string;
    loadingTextPrefix: string;
    loadingTextMid: string;
    loadingTextSuffix: string;
    execSummary: string;
    keyFindings: string;
    nextExperiments: string;
    perCandidateTitle: string;
    cautionPrefix: string;
    uncertaintyTitle: string;
    citationsTitle: string;
    citedPrefix: string;
    citedFallback: string;
    readyPromptTitle: string;
    readyPromptDescPrefix: string;
    readyPromptDescMid: string;
    readyPromptDescSuffix: string;
    sec02Title: string;
    weightsNote: string;
    colTier: string;
    colEvidence: string;
    colRationale: string;
    boundaryNotePrefix: string;
    boundaryNoteSuffix: string;
    sec03TitlePrefix: string;
    sec03Unit: string;
    sec03Subtitle: string;
    searchSr: string;
    searchPlaceholder: string;
    sourceFilterAria: string;
    allSources: string;
    evidenceFilterAria: string;
    allEvidence: string;
    emptyDocs: string;
    relevanceLabel: string;
    sourceLink: string;
    mdHeading: string;
    mdDisclaimer: string;
  };
  platform: {
    kicker: string;
    title: string;
    subtitle: string;
    sec01Title: string;
    servicesCountUnit: string;
    colGcpService: string;
    colResponsibility: string;
    colStage: string;
    cliTitle: string;
    sec02TitlePrefix: string;
    sec02Subtitle: string;
    bqTabsAria: string;
    sec03Title: string;
    completedPrefix: string;
    completedSuffix: string;
    copyChecklist: string;
    copied: string;
    sec04Title: string;
    sec04Subtitle: string;
    stackLabel: string;
    practiceLabel: string;
  };
  agentLogs: {
    supervisorRole: string;
    supervisorOut: string;
    targetRole: string;
    targetOutPrefix: string;
    targetOutSuffix: string;
    researchRole: string;
    researchInSuffix: string;
    researchOutPrefix: string;
    researchOutSuffix: string;
    moleculeRole: string;
    moleculeInSuffix: string;
    moleculeOut: string;
    evalRole: string;
    evalInPrefix: string;
    evalInSuffix: string;
    evalOut: string;
    reportRole: string;
    reportInPrefix: string;
    reportInSuffix: string;
    reportOutDone: string;
    reportOutPending: string;
    targetInLabel: string;
    candidatesSuffix: string;
  };
}

export const TRANSLATIONS: Record<Locale, TranslationDictionary> = {
  zh: {
    brandName: '旺财工作室',
    switchLangTitle: '切换界面语言 (中文 / 日本語 / English)',
    nav: {
      workspace: '研究工作台',
      explorer: '分子探索器',
      predictions: '性质预测',
      report: 'AI 科研报告',
      platform: '平台与路线',
      mainNavLabel: '主导航',
      mobileNavLabel: '移动端主导航',
    },
    topAction: {
      runAgents: '运行多 Agent 分析',
      running: '执行分析中...',
    },
    footer: {
      subtitle: 'DrugDiscovery AI Platform — 计算药物研发与科研辅助工作台',
      disclaimer: '免责声明：平台所有分子预测与排序仅用于科研辅助与教学实践，不构成临床或药物疗效结论。',
    },
    workspace: {
      kickerPrefix: '研究工作台 · 任务编号',
      kickerSuffix: '· 计算研究与科研辅助',
      title: '靶点候选分子筛选与多 Agent 科研编排',
      subtitle: '选择疾病蛋白靶点与候选 SMILES 集合，系统通过 Supervisor Agent 解耦调度确定性分子计算引擎、ESOL/Tox21 预测模型与 Scientific RAG 证据库。',
      currentTarget: '当前靶点',
      candidateCount: '候选分子',
      candidateUnit: '个',
      paperCount: '关联文献',
      paperUnit: '篇',
      configAria: '研究任务参数配置',
      sec01Title: '01. 蛋白靶点与研究问题',
      selectTargetLabel: '选择研究靶点',
      researchGoalLabel: '科研问题描述 (传递至 Supervisor Agent)',
      researchGoalPlaceholder: '输入研究目标，例如：评估 EGFR 候选小分子水溶性与共价毒性风险...',
      sec02Title: '02. 候选分子列表 (SMILES)',
      inspectTooltip: '在分子探索器中查看二维结构',
      removeCandidatePrefix: '移除候选分子',
      molNameSr: '分子名称',
      molNamePlaceholder: '名称 (如 Aspirin)',
      smilesSr: 'SMILES 结构式',
      smilesPlaceholder: 'SMILES (如 CC(=O)OC1=CC=CC=C1C(=O)O)',
      addCandidateBtn: '校验并添加候选分子',
      sec03Title: '03. 研究子任务配置',
      runWorkflowBtn: '运行多 Agent 研究工作流',
      runningWorkflowBtn: '正在调度多 Agent 计算引擎...',
      scopeNotice: '科研边界声明：分子描述符、ESOL 水溶性与 Tox21 毒性预测均属于计算辅助评估，不构成真实生物活性或临床疗效结论。',
      targetCardAria: '蛋白靶点结构信息',
      resolutionLabel: '晶体分辨率',
      predictedModel: '预测模型',
      seqLengthLabel: '氨基酸长度',
      bindingPocketLabel: '结合口袋注释：',
      fastaLabel: '氨基酸序列片段 (FASTA Preview)：',
      expandSeq: '展开完整预览',
      collapseSeq: '收起序列',
      agentTraceAria: '多 Agent 科研工作流追踪',
      agentTraceTitle: '多 Agent 科研编排执行追踪',
      agentTraceSubtitle: 'Supervisor 编排 · 并行层 (Research / Target / Molecule) · 依赖层 (Evaluation → Report)',
      totalDuration: '总耗时',
      colAgentRole: 'Agent 角色',
      colMode: '调度模式',
      colTool: '调用工具',
      colOutput: '执行产出',
      colStatusDuration: '状态 / 耗时',
      rankingAria: '当前批次候选排序概览',
      rankingTitle: '当前批次候选分子初步排序',
      rankingSubtitle: '按 ESOL 水溶性、Tox21 安全性、QED 类药性、口服利用度与适用域综合加权',
      goPredictions: '进入性质预测仪表盘',
      goReport: '生成 AI 科研报告',
      colRank: '排名',
      colCandidate: '候选分子',
      colMw: 'MW (Da)',
      colEsol: 'ESOL LogS',
      colTox21: 'Tox21 风险',
      colPriority: '优先级评分',
      violationsText: '违背',
      tasks: {
        molecularProperties: '分子理化描述符与 Lipinski 规则',
        esolSolubility: 'ESOL 水溶性回归预测 (Scaffold)',
        tox21Screening: 'Tox21 多端点毒性与结构警示',
        admetPrediction: 'ADMET 吸收、入脑与口服特征',
        literatureReview: 'Scientific RAG 生物医学文献检索',
        candidatePrioritization: '候选分子综合优先级排序',
      },
      errors: {
        emptySmiles: '请输入 SMILES 字符串',
        maxCandidates: '单次批次最多支持 500 个候选分子',
        duplicateSmiles: '该 SMILES 已存在于当前候选列表中',
      },
    },
    explorer: {
      kicker: '分子结构探索器 · Molecular Analysis Service · REST API',
      title: 'SMILES 分子解析、描述符计算与二维拓扑结构',
      subtitle: '输入任意合法 SMILES 字符串，引擎实时解析原子价态、芳香环拓扑、Lipinski 五规则、Wildman-Crippen LogP、Ertl TPSA 与 2048 位 Morgan 圆形指纹。',
      addToBatchBtn: '加入当前研究批次',
      copyJsonBtn: '复制 JSON 特征',
      copiedJsonBtn: '已复制描述符 JSON',
      inputAria: 'SMILES 输入与预设选择',
      molNameLabel: '分子名称 (可选)',
      molNamePlaceholder: '例如 Aspirin',
      smilesLabel: 'SMILES 结构字符串',
      smilesPlaceholder: '输入 SMILES，例如 CC(=O)OC1=CC=CC=C1C(=O)O',
      parseBtn: '解析分子',
      parsingBtn: '解析中...',
      parseFailedPrefix: 'SMILES 语法校验失败：',
      addedSuccess: '● 已加入当前研究工作台候选批次',
      presetsLabel: '快速载入基准分子：',
      topologySuffix: '二维拓扑结构',
      similarityTitle: '化学空间相似度对照 (Morgan R=2 Tanimoto)',
      similaritySubtitle: '适用域参考基准',
      colRefMol: '参照分子',
      colCategory: '分类',
      colTanimoto: 'Tanimoto 系数',
      descriptorsTitle: '分子理化描述符 (RDKit 特征集)',
      mwLabel: '分子量 (MW)',
      logpLabel: '脂水分配系数 (cLogP)',
      tpsaLabel: '极性表面积 (TPSA)',
      qedLabel: '定量类药性 (QED)',
      hbdLabel: '氢键供体 HBD',
      hbaLabel: '氢键受体 HBA',
      rbLabel: '可旋转键 RB',
      heavyAtomsLabel: '重原子数',
      aromaticRingsLabel: '芳香环数',
      lipinskiTitle: 'Lipinski 五规则合规检查',
      lipinskiPass: '● 通过',
      lipinskiFail: '✖ 未通过',
      ruleMw: '分子量 ≤ 500 Da',
      ruleLogp: '脂水分配系数 cLogP ≤ 5',
      ruleHbd: '氢键供体 HBD ≤ 5',
      ruleHba: '氢键受体 HBA ≤ 10',
      rulePass: '● 达标',
      ruleFail: '✖ 超限',
      quickPredTitle: '即时预测模型快照',
      quickEsol: 'ESOL 水溶性预测 (LogS)',
      quickAd: '模型适用域 (AD)',
      quickTox21: 'Tox21 综合风险概率',
      firstBitsLabel: '前 20 个激活 Bit 索引：',
      morganBarTitle: 'Morgan Fingerprint 2048-bit (Radius = 2) 激活位分布',
    },
    viewer: {
      ariaSuffix: '二维分子结构图',
      heavyAtoms: '重原子',
      rings: '环',
      aromaticRings: '芳环',
      toggleCarbonAria: '切换碳原子标注',
      zoomInAria: '放大分子图',
      zoomOutAria: '缩小分子图',
      resetZoomAria: '重置视图缩放',
      hoverPrompt: '悬停原子节点查看局部价态与拓扑属性',
      aromaticLabel: '芳香',
      aliphaticRingLabel: '脂肪环',
      chainLabel: '链状',
    },
    predictions: {
      emptyState: '当前批次暂无有效预测结果，请在研究工作台添加合法 SMILES 并运行分析。',
      kickerPrefix: '性质预测仪表盘 · 靶点',
      kickerTarget: '靶点',
      kickerSuffix: '· Scaffold Split 严格划分防数据泄漏',
      title: 'ESOL 水溶性、Tox21 毒性分类与 ADMET 多维评估',
      subtitle: '所有预测值均附带模型版本、特征版本、不确定性区间 (±) 与化学空间适用域 (Applicability Domain) 校验。',
      exportCsvBtn: '导出预测 CSV',
      registryAria: '预测模型注册表与基准',
      esolAria: 'ESOL 水溶性预测分布',
      esolTitle: 'ESOL 水溶性回归 (LogS ± 不确定性)',
      esolSubtitle: '点击任意候选分子切换右侧 Tox21 端点与 ADMET 雷达图详情',
      esolScaleInsoluble: '-8.0 (难溶)',
      esolScaleLow: '-6.0 (低溶)',
      esolScaleMod: '-4.0 (中等)',
      esolScaleHigh: '-2.0 (高溶)',
      solubilityConverted: '选中分子溶解度换算',
      nearestTanimotoLabel: '适用域最近 Tanimoto',
      detailAria: '单分子 ADMET 与 Tox21 深度分析',
      detailSuffix: 'ADMET 与 Tox21 细项',
      giLabel: 'GI 吸收：',
      bbbLabel: 'BBB 穿透：',
      bbbYes: '可穿透',
      bbbNo: '低穿透',
      cypLabel: 'CYP3A4 抑制风险：',
      veberLabel: 'Veber：',
      veberOk: '合规',
      veberOver: '超限',
      inspectInExplorer: '在探索器查看结构',
      alertsDetected: '结构警示检出',
      noAlerts: '● 未检出 PAINS / 强反应性毒团警示',
      toxTableTitlePrefix: 'Tox21 多通路毒性风险概率 (不确定性',
      colEndpoint: '毒性端点',
      colProb: '预测概率',
      colLevel: '分级',
      colMechanism: '结构机制解释',
      batchAria: '候选批次综合对比表',
      batchTitle: '批次候选分子全量参数对比表',
      batchSubtitle: '可按综合排序、分子量、水溶性、毒性风险或类药性实时重排',
      sortAria: '表格排序方式',
      sortRank: '综合排序',
      sortLogS: '水溶性优先',
      sortTox: '低毒优先',
      sortQed: 'QED 优先',
      sortMw: '分子量',
      colAd: '适用域',
      colScore: '综合评分',
      radarAxes: {
        solubility: '水溶性 (ESOL)',
        absorption: '肠道吸收 (GI)',
        bbbBalance: '入脑平衡 (BBB)',
        drugLikeness: '类药性 (QED)',
        safety: '低毒安全 (Tox21)',
        lipinskiFit: 'Lipinski 合规',
      },
      radarSelected: '当前选中：',
      radarTopRef: '榜首对照：',
      radarAriaSuffix: 'ADMET 雷达校准图',
    },
    report: {
      kickerPrefix: 'AI 科研报告 · Scientific RAG + Gemini Evaluation Agent · 任务',
      kickerTask: '任务',
      titleSuffix: '候选分子优先级排序与可溯源科研报告',
      subtitle: '融合确定性分子计算结果、PubMed/ChEMBL 结构化证据块与 Gemini Scientific Agent 推理，输出可复现、可引用的候选优化建议。',
      exportMdBtn: '导出 Markdown 报告',
      generateAiBtn: '调用 Gemini 生成科研报告',
      generatingAiBtn: 'Gemini Agent 撰写中...',
      sec01Title: '01. Gemini Scientific Evaluation & Report Agent 综合分析',
      sec01Subtitle: '严格限定于已计算的分子描述符、ESOL/Tox21 预测值与 RAG 文献块，禁止编造实验结论',
      modelLabel: '模型：',
      loadingTextPrefix: '正在向服务端 /api/agent/report 提交确定性分子特征与',
      loadingTextMid: '篇检索证据...',
      loadingTextSuffix: '',
      execSummary: '执行摘要',
      keyFindings: '核心科学发现',
      nextExperiments: '推荐下一步湿实验验证',
      perCandidateTitle: '逐候选分子评估与风险提示',
      cautionPrefix: '▲ 注意事项：',
      uncertaintyTitle: '不确定性与适用域评述：',
      citationsTitle: '证据引用编号与科研边界声明：',
      citedPrefix: '引用：',
      citedFallback: '已基于当前 RAG 语料',
      readyPromptTitle: '确定性候选排序与 RAG 证据检索已就绪，点击右上角按钮即可调用 Gemini Scientific Agent 生成结构化科研报告',
      readyPromptDescPrefix: '报告将整合',
      readyPromptDescMid: '个候选分子的 ESOL/Tox21/ADMET 指标及',
      readyPromptDescSuffix: '条可溯源文献片段，自动标注模型适用域风险与湿实验建议。',
      sec02Title: '02. 确定性候选分子排序与证据依据',
      weightsNote: '权重：ESOL 25% · Tox21 安全 25% · QED 25% · 口服利用度 15% · 适用域 10%',
      colTier: '建议层级',
      colEvidence: '关联文献',
      colRationale: '关键理化与风险依据',
      boundaryNotePrefix: '结论边界：当前候选分子排序属于计算初筛结果，尚未经过针对',
      boundaryNoteSuffix: '的体外生化活性与细胞毒理实验验证。',
      sec03TitlePrefix: '03. Scientific RAG 可溯源文献证据',
      sec03Unit: '条',
      sec03Subtitle: '保留原始文献 ID、来源数据库、年份、chunk_id 与“实验验证 / 计算研究”证据属性',
      searchSr: '搜索科研文献证据',
      searchPlaceholder: '检索靶点、分子或关键词...',
      sourceFilterAria: '按数据源筛选',
      allSources: '全部数据源',
      evidenceFilterAria: '按证据类型筛选',
      allEvidence: '全部证据类型',
      emptyDocs: '当前筛选条件下无匹配文献，请清空关键词或放宽数据源筛选。',
      relevanceLabel: '相关性',
      sourceLink: '原文',
      mdHeading: 'DrugDiscovery AI Platform — 科研分析报告',
      mdDisclaimer: '以上分子性质预测、水溶性与毒性评估均为计算研究辅助输出，候选分子排序属于初步结果，需通过体外酶活测定、ADMET 湿实验及毒理研究加以验证。',
    },
    platform: {
      kicker: '平台架构与实战路线 · 方向 BC (平台架构 + AI Agent) · GCP 生产化演进方案',
      title: 'GCP 五层架构、BigQuery 实时表结构与 8 周实战清单',
      subtitle: '点击任意架构层查看 GCP 服务映射与部署命令；下方的 BigQuery Schema 检查器同步展示当前研究批次写入的分子、蛋白、预测与 Agent 审计记录。',
      sec01Title: '01. GCP 生产化系统分层架构 (点击查看详情)',
      servicesCountUnit: '项服务',
      colGcpService: 'GCP 服务 / 模块',
      colResponsibility: '职责说明',
      colStage: '引入阶段',
      cliTitle: '参考部署与配置命令 (asia-northeast1)',
      sec02TitlePrefix: '02. BigQuery 数据仓库实时记录预览',
      sec02Subtitle: '严格遵循可复现原则：每条预测与 Agent 执行均关联 research_id、model_version 与特征版本',
      bqTabsAria: 'BigQuery 表切换',
      sec03Title: '03. Week 1 启动任务清单',
      completedPrefix: '已完成',
      completedSuffix: '项 (进度自动保存)',
      copyChecklist: '复制清单',
      copied: '已复制',
      sec04Title: '04. 8 周 AI4S 实战开发里程碑',
      sec04Subtitle: '建议每周投入 10–15 小时，按 Molecular API → Scientific ML → Gemini ADK → RAG → GCP 顺序递进',
      stackLabel: '核心栈：',
      practiceLabel: '实战：',
    },
    agentLogs: {
      supervisorRole: '任务拆解与编排',
      supervisorOut: '拆分为 3 个并行子任务与 2 个依赖评估阶段',
      targetRole: '靶点蛋白结构查询',
      targetOutPrefix: '加载',
      targetOutSuffix: 'aa 序列与结合口袋注释',
      researchRole: 'Scientific RAG 文献检索',
      researchInSuffix: '+ 候选分子名称混合查询',
      researchOutPrefix: '召回',
      researchOutSuffix: '条带 PMID 与证据类型的文献片段',
      moleculeRole: '分子特征与性质预测',
      moleculeInSuffix: '条 SMILES 批量特征化与模型推理',
      moleculeOut: '完成描述符、Morgan 指纹、ESOL、Tox21 与 ADMET 计算',
      evalRole: '适用域与不确定性校验',
      evalInPrefix: '聚合',
      evalInSuffix: '组预测值与最近 Tanimoto 相似度',
      evalOut: '完成不确定性标注、毒性警戒检查与候选优先级排序',
      reportRole: '可溯源科研报告撰写',
      reportInPrefix: '候选排序表 +',
      reportInSuffix: '条引用文献',
      reportOutDone: '已由 Gemini Scientific Agent 生成结构化科研报告',
      reportOutPending: '结构化摘要就绪（可在 AI 科研报告页调用 Gemini 深度撰写）',
      targetInLabel: '靶点',
      candidatesSuffix: '个候选分子',
    },
  },

  ja: {
    brandName: '旺財スタジオ',
    switchLangTitle: '表示言語を切り替え (中文 / 日本語 / English)',
    nav: {
      workspace: '研究ワークスペース',
      explorer: '分子エクスプローラー',
      predictions: '物性予測',
      report: 'AI 研究レポート',
      platform: '基盤とロードマップ',
      mainNavLabel: 'メインナビゲーション',
      mobileNavLabel: 'モバイルナビゲーション',
    },
    topAction: {
      runAgents: 'マルチ Agent 実行',
      running: '解析実行中...',
    },
    footer: {
      subtitle: 'DrugDiscovery AI Platform — 計算創薬・研究支援ワークベンチ',
      disclaimer: '免責事項：本プラットフォームの分子物性予測および順位付けは研究支援・学習用途であり、臨床的有効性を保証するものではありません。',
    },
    workspace: {
      kickerPrefix: '研究ワークスペース · タスク ID',
      kickerSuffix: '· 計算創薬・研究支援',
      title: '標的候補分子スクリーニングとマルチ Agent 研究オーケストレーション',
      subtitle: '疾患標的タンパク質と候補 SMILES 群を選択すると、Supervisor Agent が決定論的分子計算エンジン、ESOL/Tox21 予測モデル、Scientific RAG 文献基盤を疎結合に連携実行します。',
      currentTarget: '選択標的',
      candidateCount: '候補分子',
      candidateUnit: '件',
      paperCount: '関連文献',
      paperUnit: '件',
      configAria: '研究タスクパラメータ設定',
      sec01Title: '01. 標的タンパク質と研究課題',
      selectTargetLabel: '研究標的を選択',
      researchGoalLabel: '研究課題の記述 (Supervisor Agent へ伝達)',
      researchGoalPlaceholder: '例：EGFR 候補低分子の水溶性 (ESOL) と共有結合性毒性リスクを評価する...',
      sec02Title: '02. 候補分子リスト (SMILES)',
      inspectTooltip: '分子エクスプローラーで二次元構造を表示',
      removeCandidatePrefix: '候補分子を削除',
      molNameSr: '分子名',
      molNamePlaceholder: '名称 (例: Aspirin)',
      smilesSr: 'SMILES 構造式',
      smilesPlaceholder: 'SMILES (例: CC(=O)OC1=CC=CC=C1C(=O)O)',
      addCandidateBtn: '検証して候補分子を追加',
      sec03Title: '03. 研究サブタスク設定',
      runWorkflowBtn: 'マルチ Agent 研究ワークフローを実行',
      runningWorkflowBtn: 'マルチ Agent 計算エンジンを実行中...',
      scopeNotice: '研究上の境界：分子記述子、ESOL 水溶性および Tox21 毒性予測は計算支援評価であり、実際の生物活性や臨床効果を示すものではありません。',
      targetCardAria: '標的タンパク質構造情報',
      resolutionLabel: '結晶分解能',
      predictedModel: '予測モデル',
      seqLengthLabel: 'アミノ酸長',
      bindingPocketLabel: '結合ポケット注釈：',
      fastaLabel: 'アミノ酸配列プレビュー (FASTA)：',
      expandSeq: '全文を展開',
      collapseSeq: '折りたたむ',
      agentTraceAria: 'マルチ Agent 実行トレース',
      agentTraceTitle: 'マルチ Agent オーケストレーション実行履歴',
      agentTraceSubtitle: 'Supervisor 統括 · 並列層 (Research / Target / Molecule) · 依存層 (Evaluation → Report)',
      totalDuration: '総処理時間',
      colAgentRole: 'Agent 役割',
      colMode: '実行方式',
      colTool: '呼び出しツール',
      colOutput: '出力サマリー',
      colStatusDuration: '状態 / 時間',
      rankingAria: '候補分子の暫定順位',
      rankingTitle: '現在バッチの候補分子・暫定優先順位',
      rankingSubtitle: 'ESOL 水溶性・Tox21 安全性・QED ドラッグライクネス・経口吸収性・適用領域による加重評価',
      goPredictions: '物性予測ダッシュボードへ',
      goReport: 'AI 研究レポートを作成',
      colRank: '順位',
      colCandidate: '候補分子',
      colMw: 'MW (Da)',
      colEsol: 'ESOL LogS',
      colTox21: 'Tox21 リスク',
      colPriority: '優先スコア',
      violationsText: '違反',
      tasks: {
        molecularProperties: '分子記述子計算と Lipinski 則チェック',
        esolSolubility: 'ESOL 水溶性回帰予測 (Scaffold)',
        tox21Screening: 'Tox21 多経路毒性および構造アラート',
        admetPrediction: 'ADMET 消化管吸収・BBB 透過・経口性',
        literatureReview: 'Scientific RAG 医科学文献検索',
        candidatePrioritization: '候補分子の総合優先順位付け',
      },
      errors: {
        emptySmiles: 'SMILES 文字列を入力してください',
        maxCandidates: '1 バッチあたり最大 500 件まで登録可能です',
        duplicateSmiles: 'この SMILES はすでに候補リストに存在します',
      },
    },
    explorer: {
      kicker: '分子構造エクスプローラー · Molecular Analysis Service · REST API',
      title: 'SMILES 構造解析・記述子算出と二次元トポロジー描画',
      subtitle: '任意の有効な SMILES を入力すると、原子価・芳香環トポロジー・Lipinski 5則・Wildman-Crippen LogP・Ertl TPSA・2048bit Morgan フィンガープリントをリアルタイム算出します。',
      addToBatchBtn: '現在の研究バッチに追加',
      copyJsonBtn: 'JSON 特徴量をコピー',
      copiedJsonBtn: 'JSON をコピーしました',
      inputAria: 'SMILES 入力とプリセット選択',
      molNameLabel: '分子名 (任意)',
      molNamePlaceholder: '例: Aspirin',
      smilesLabel: 'SMILES 文字列',
      smilesPlaceholder: 'SMILES を入力 (例: CC(=O)OC1=CC=CC=C1C(=O)O)',
      parseBtn: '分子を解析',
      parsingBtn: '解析中...',
      parseFailedPrefix: 'SMILES 構文検証エラー：',
      addedSuccess: '● 研究ワークスペースの候補バッチに追加しました',
      presetsLabel: '基準分子プリセット：',
      topologySuffix: '二次元トポロジー構造',
      similarityTitle: '化学空間類似度比較 (Morgan R=2 Tanimoto)',
      similaritySubtitle: '適用領域リファレンス',
      colRefMol: '参照分子',
      colCategory: '区分',
      colTanimoto: 'Tanimoto 係数',
      descriptorsTitle: '物理化学記述子 (RDKit 互換特徴量)',
      mwLabel: '分子量 (MW)',
      logpLabel: '分配係数 (cLogP)',
      tpsaLabel: '極性表面積 (TPSA)',
      qedLabel: 'ドラッグライクネス (QED)',
      hbdLabel: '水素結合供与体 HBD',
      hbaLabel: '水素結合受容体 HBA',
      rbLabel: '回転可能結合 RB',
      heavyAtomsLabel: '重原子数',
      aromaticRingsLabel: '芳香環数',
      lipinskiTitle: 'Lipinski の 5 原則チェック',
      lipinskiPass: '● 適合',
      lipinskiFail: '✖ 不適合',
      ruleMw: '分子量 ≤ 500 Da',
      ruleLogp: '脂溶性 cLogP ≤ 5',
      ruleHbd: '水素結合供与体 HBD ≤ 5',
      ruleHba: '水素結合受容体 HBA ≤ 10',
      rulePass: '● 適合',
      ruleFail: '✖ 基準超過',
      quickPredTitle: '即時予測スナップショット',
      quickEsol: 'ESOL 水溶性予測 (LogS)',
      quickAd: 'モデル適用領域 (AD)',
      quickTox21: 'Tox21 総合リスク確率',
      firstBitsLabel: '先頭 20 個の活性化 Bit インデックス：',
      morganBarTitle: 'Morgan Fingerprint 2048-bit (Radius = 2) 活性化ビット分布',
    },
    viewer: {
      ariaSuffix: '二次元分子構造図',
      heavyAtoms: '重原子',
      rings: '環',
      aromaticRings: '芳香環',
      toggleCarbonAria: '炭素ラベル表示を切替',
      zoomInAria: '構造図を拡大',
      zoomOutAria: '構造図を縮小',
      resetZoomAria: 'ズームをリセット',
      hoverPrompt: '原子ノードにカーソルを合わせると価数とトポロジー属性を表示します',
      aromaticLabel: '芳香族',
      aliphaticRingLabel: '脂肪族環',
      chainLabel: '鎖状',
    },
    predictions: {
      emptyState: '有効な予測結果がありません。研究ワークスペースで SMILES を追加して実行してください。',
      kickerPrefix: '物性予測ダッシュボード · 標的',
      kickerTarget: '標的',
      kickerSuffix: '· Scaffold Split による厳密なデータリーク防止',
      title: 'ESOL 水溶性・Tox21 毒性分類・ADMET 多軸評価',
      subtitle: 'すべての予測値にモデルバージョン・特徴量バージョン・不確実性区間 (±)・適用領域 (Applicability Domain) 判定を付与しています。',
      exportCsvBtn: '予測結果 CSV 出力',
      registryAria: '予測モデルレジストリとベンチマーク',
      esolAria: 'ESOL 水溶性予測分布',
      esolTitle: 'ESOL 水溶性回帰 (LogS ± 不確実性)',
      esolSubtitle: '候補分子をクリックすると右側の Tox21 経路別詳細と ADMET レーダー図が切り替わります',
      esolScaleInsoluble: '-8.0 (難溶)',
      esolScaleLow: '-6.0 (低溶)',
      esolScaleMod: '-4.0 (中程度)',
      esolScaleHigh: '-2.0 (高溶)',
      solubilityConverted: '選択分子の溶解度換算',
      nearestTanimotoLabel: '適用領域・最近傍 Tanimoto',
      detailAria: '単一分子 ADMET・Tox21 詳細分析',
      detailSuffix: 'ADMET・Tox21 詳細',
      giLabel: '消化管吸収：',
      bbbLabel: 'BBB 透過：',
      bbbYes: '透過性あり',
      bbbNo: '低透過',
      cypLabel: 'CYP3A4 阻害リスク：',
      veberLabel: 'Veber 則：',
      veberOk: '適合',
      veberOver: '超過',
      inspectInExplorer: 'エクスプローラーで構造を見る',
      alertsDetected: '構造アラート検出',
      noAlerts: '● PAINS・高反応性部分構造アラート未検出',
      toxTableTitlePrefix: 'Tox21 多経路毒性リスク確率 (不確実性',
      colEndpoint: '毒性エンドポイント',
      colProb: '予測確率',
      colLevel: 'リスク区分',
      colMechanism: '構造的メカニズム解説',
      batchAria: '候補バッチ全量比較表',
      batchTitle: '候補分子・全指標比較マトリクス',
      batchSubtitle: '総合順位・分子量・水溶性・毒性リスク・QED でリアルタイムに並び替え可能',
      sortAria: 'ソート基準',
      sortRank: '総合順位',
      sortLogS: '水溶性順',
      sortTox: '低毒性順',
      sortQed: 'QED 順',
      sortMw: '分子量順',
      colAd: '適用領域',
      colScore: '総合スコア',
      radarAxes: {
        solubility: '水溶性 (ESOL)',
        absorption: '消化管吸収 (GI)',
        bbbBalance: 'BBB バランス',
        drugLikeness: '類薬性 (QED)',
        safety: '安全性 (Tox21)',
        lipinskiFit: 'Lipinski 適合',
      },
      radarSelected: '選択中：',
      radarTopRef: '1位参照：',
      radarAriaSuffix: 'ADMET レーダーチャート',
    },
    report: {
      kickerPrefix: 'AI 研究レポート · Scientific RAG + Gemini Evaluation Agent · タスク',
      kickerTask: 'タスク',
      titleSuffix: '候補分子優先順位付け・根拠付き研究レポート',
      subtitle: '決定論的分子計算結果、PubMed/ChEMBL の構造化文献チャンク、Gemini Scientific Agent の推論を統合し、再現可能な候補最適化提案を生成します。',
      exportMdBtn: 'Markdown 出力',
      generateAiBtn: 'Gemini で研究レポート生成',
      generatingAiBtn: 'Gemini Agent 執筆中...',
      sec01Title: '01. Gemini Scientific Evaluation & Report Agent 総合考察',
      sec01Subtitle: '算出済みの記述子・ESOL/Tox21 予測値・RAG 文献のみに基づき記述し、未検証の実験結果を捏造しません',
      modelLabel: 'モデル：',
      loadingTextPrefix: 'サーバー側 /api/agent/report へ分子特徴量と',
      loadingTextMid: '件の検索文献を送信しています...',
      loadingTextSuffix: '',
      execSummary: 'エグゼクティブサマリー',
      keyFindings: '主要な科学的知見',
      nextExperiments: '推奨される次段階ウェット実験',
      perCandidateTitle: '候補分子ごとの評価と留意点',
      cautionPrefix: '▲ 留意事項：',
      uncertaintyTitle: '不確実性と適用領域に関する考察：',
      citationsTitle: '引用文献 ID および研究上の境界：',
      citedPrefix: '引用：',
      citedFallback: '現在の RAG コーパスに基づく',
      readyPromptTitle: '決定論的ランキングと RAG 文献検索が完了しました。右上のボタンから Gemini Scientific Agent による構造化日本語レポートを生成できます',
      readyPromptDescPrefix: '本レポートは',
      readyPromptDescMid: '件の候補分子の ESOL/Tox21/ADMET 指標と',
      readyPromptDescSuffix: '件の根拠文献を統合し、適用領域リスクと実験計画を自動整理します。',
      sec02Title: '02. 決定論的候補分子ランキングと算出根拠',
      weightsNote: '重み：ESOL 25% · Tox21 安全性 25% · QED 25% · 経口吸収 15% · 適用領域 10%',
      colTier: '推奨区分',
      colEvidence: '関連文献',
      colRationale: '主要物性・リスク根拠',
      boundaryNotePrefix: '結論の境界：現在の順位付けは計算による一次スクリーニングであり、',
      boundaryNoteSuffix: 'に対する in vitro 活性・毒性実験による検証が必要です。',
      sec03TitlePrefix: '03. Scientific RAG 根拠文献アーカイブ',
      sec03Unit: '件',
      sec03Subtitle: '文献 ID・データベース出典・発行年・chunk_id・「実験検証 / 計算研究」区分を保持',
      searchSr: '文献エビデンスを検索',
      searchPlaceholder: '標的・分子名・キーワードで検索...',
      sourceFilterAria: 'データソースで絞り込み',
      allSources: 'すべての出典',
      evidenceFilterAria: 'エビデンス種別で絞り込み',
      allEvidence: 'すべての種別',
      emptyDocs: '条件に一致する文献がありません。検索語またはフィルタを緩めてください。',
      relevanceLabel: '関連度',
      sourceLink: '原典',
      mdHeading: 'DrugDiscovery AI Platform — 創薬研究解析レポート',
      mdDisclaimer: '本レポートの分子物性・水溶性・毒性予測は計算研究支援出力であり、候補順位は暫定的なものです。in vitro 酵素阻害試験・ADMET 評価・毒性試験による検証が必須です。',
    },
    platform: {
      kicker: 'プラットフォーム設計と実践ロードマップ · BC 路線 (基盤 + AI Agent) · GCP 本番構成',
      title: 'GCP 5層アーキテクチャ・BigQuery 実テーブルと 8 週間実践チェックリスト',
      subtitle: '各レイヤーを選択すると GCP サービス構成とデプロイコマンドを確認できます。下部の BigQuery スキーマビューアは現在の研究バッチ記録をリアルタイム反映します。',
      sec01Title: '01. GCP 本番レイヤー構成 (クリックで詳細表示)',
      servicesCountUnit: 'サービス',
      colGcpService: 'GCP サービス / モジュール',
      colResponsibility: '主な責務',
      colStage: '導入フェーズ',
      cliTitle: 'デプロイ・設定コマンド例 (asia-northeast1)',
      sec02TitlePrefix: '02. BigQuery データウェアハウス実レコードプレビュー',
      sec02Subtitle: '再現性原則：すべての予測と Agent 実行に research_id・model_version・特徴量バージョンを紐付け',
      bqTabsAria: 'BigQuery テーブル切替',
      sec03Title: '03. Week 1 開発チェックリスト',
      completedPrefix: '完了',
      completedSuffix: '項目 (自動保存)',
      copyChecklist: 'リストをコピー',
      copied: 'コピー済み',
      sec04Title: '04. 8 週間 AI4S 開発マイルストーン',
      sec04Subtitle: '週 10〜15 時間を目安に Molecular API → Scientific ML → Gemini ADK → RAG → GCP の順で構築',
      stackLabel: '技術スタック：',
      practiceLabel: 'ハンズオン：',
    },
    agentLogs: {
      supervisorRole: 'タスク分解と統括',
      supervisorOut: '並列 3 サブタスクと依存 2 評価フェーズへ分割',
      targetRole: '標的タンパク質構造取得',
      targetOutPrefix: '',
      targetOutSuffix: 'aa 配列と結合ポケット注釈を取得',
      researchRole: 'Scientific RAG 文献検索',
      researchInSuffix: '+ 候補分子名ハイブリッド検索',
      researchOutPrefix: 'PMID・種別付き文献チャンク',
      researchOutSuffix: '件を抽出',
      moleculeRole: '分子記述子・物性予測',
      moleculeInSuffix: '件の SMILES を一括特徴量化・推論',
      moleculeOut: '記述子・Morgan 指紋・ESOL・Tox21・ADMET 算出完了',
      evalRole: '適用領域と不確実性検証',
      evalInPrefix: '',
      evalInSuffix: '件の予測値と最近傍 Tanimoto 類似度を集約',
      evalOut: '不確実性付与・構造アラート検査・候補順位確定',
      reportRole: '根拠付き研究レポート生成',
      reportInPrefix: '候補順位表 + 引用文献',
      reportInSuffix: '件',
      reportOutDone: 'Gemini Scientific Agent による構造化レポート生成完了',
      reportOutPending: '構造化サマリー準備完了（AI 研究レポート画面で Gemini 執筆可能）',
      targetInLabel: '標的',
      candidatesSuffix: '件の候補分子',
    },
  },

  en: {
    brandName: 'Wangcai Studio',
    switchLangTitle: 'Switch Language (中文 / 日本語 / English)',
    nav: {
      workspace: 'Workspace',
      explorer: 'Molecule Explorer',
      predictions: 'Predictions',
      report: 'AI Report',
      platform: 'Platform & Roadmap',
      mainNavLabel: 'Primary navigation',
      mobileNavLabel: 'Mobile navigation',
    },
    topAction: {
      runAgents: 'Run Multi-Agent',
      running: 'Running...',
    },
    footer: {
      subtitle: 'DrugDiscovery AI Platform — Computational Drug Discovery Workbench',
      disclaimer: 'Disclaimer: All molecular predictions and rankings are computational research aids and do not establish biological or clinical efficacy.',
    },
    workspace: {
      kickerPrefix: 'Research Workspace · Run ID',
      kickerSuffix: '· Computational Research Aid',
      title: 'Target Candidate Screening & Multi-Agent Research Orchestration',
      subtitle: 'Select a disease protein target and candidate SMILES batch. Supervisor Agent orchestrates deterministic cheminformatics, ESOL/Tox21 models, and Scientific RAG evidence.',
      currentTarget: 'Active Target',
      candidateCount: 'Candidates',
      candidateUnit: 'mols',
      paperCount: 'Evidence',
      paperUnit: 'docs',
      configAria: 'Research task parameters',
      sec01Title: '01. Protein Target & Research Objective',
      selectTargetLabel: 'Select Protein Target',
      researchGoalLabel: 'Research Question (passed to Supervisor Agent)',
      researchGoalPlaceholder: 'Describe your research goal, e.g. evaluate solubility and covalent toxicity risks...',
      sec02Title: '02. Candidate Molecules (SMILES)',
      inspectTooltip: 'Inspect 2D structure in Molecule Explorer',
      removeCandidatePrefix: 'Remove candidate',
      molNameSr: 'Molecule name',
      molNamePlaceholder: 'Name (e.g. Aspirin)',
      smilesSr: 'SMILES string',
      smilesPlaceholder: 'SMILES (e.g. CC(=O)OC1=CC=CC=C1C(=O)O)',
      addCandidateBtn: 'Validate & Add Candidate',
      sec03Title: '03. Research Sub-Tasks',
      runWorkflowBtn: 'Run Multi-Agent Research Workflow',
      runningWorkflowBtn: 'Orchestrating Scientific Engines...',
      scopeNotice: 'Scientific Boundary: Molecular descriptors, ESOL solubility, and Tox21 screening are computational estimates and require wet-lab experimental validation.',
      targetCardAria: 'Protein target structural dossier',
      resolutionLabel: 'Resolution',
      predictedModel: 'Predicted',
      seqLengthLabel: 'Sequence Length',
      bindingPocketLabel: 'Binding Pocket: ',
      fastaLabel: 'Amino Acid Sequence (FASTA Preview):',
      expandSeq: 'Expand full sequence',
      collapseSeq: 'Collapse sequence',
      agentTraceAria: 'Multi-Agent execution trace',
      agentTraceTitle: 'Multi-Agent Orchestration Execution Trace',
      agentTraceSubtitle: 'Supervisor · Parallel Layer (Research / Target / Molecule) · Dependent Layer (Evaluation → Report)',
      totalDuration: 'Total latency',
      colAgentRole: 'Agent Role',
      colMode: 'Mode',
      colTool: 'Tool Invoked',
      colOutput: 'Execution Output',
      colStatusDuration: 'Status / Latency',
      rankingAria: 'Batch candidate prioritization summary',
      rankingTitle: 'Preliminary Candidate Prioritization',
      rankingSubtitle: 'Weighted across ESOL solubility, Tox21 safety, QED drug-likeness, oral bioavailability, and Applicability Domain',
      goPredictions: 'Open Predictions',
      goReport: 'Generate AI Report',
      colRank: 'Rank',
      colCandidate: 'Candidate Molecule',
      colMw: 'MW (Da)',
      colEsol: 'ESOL LogS',
      colTox21: 'Tox21 Risk',
      colPriority: 'Priority Score',
      violationsText: 'violations',
      tasks: {
        molecularProperties: 'Molecular Descriptors & Lipinski Ro5',
        esolSolubility: 'ESOL Aqueous Solubility (Scaffold)',
        tox21Screening: 'Tox21 Toxicity & Structural Alerts',
        admetPrediction: 'ADMET Absorption, BBB & Oral Profile',
        literatureReview: 'Scientific RAG Literature Retrieval',
        candidatePrioritization: 'Candidate Prioritization & Ranking',
      },
      errors: {
        emptySmiles: 'Please enter a SMILES string',
        maxCandidates: 'Maximum 500 candidate molecules per batch',
        duplicateSmiles: 'This SMILES is already in the candidate list',
      },
    },
    explorer: {
      kicker: 'Molecular Structure Explorer · Molecular Analysis Service · REST API',
      title: 'SMILES Parsing, Descriptors & 2D Molecular Topology',
      subtitle: 'Enter any valid SMILES to compute atomic valence, aromatic ring topology, Lipinski Rule of Five, Wildman-Crippen LogP, Ertl TPSA, and 2048-bit Morgan fingerprints.',
      addToBatchBtn: 'Add to Research Batch',
      copyJsonBtn: 'Copy Descriptors JSON',
      copiedJsonBtn: 'Descriptors JSON Copied',
      inputAria: 'SMILES input and molecule presets',
      molNameLabel: 'Molecule Name (optional)',
      molNamePlaceholder: 'e.g. Aspirin',
      smilesLabel: 'SMILES Structure String',
      smilesPlaceholder: 'Enter SMILES, e.g. CC(=O)OC1=CC=CC=C1C(=O)O',
      parseBtn: 'Analyze',
      parsingBtn: 'Parsing...',
      parseFailedPrefix: 'SMILES validation error: ',
      addedSuccess: '● Added to active Research Workspace batch',
      presetsLabel: 'Load Benchmark Presets:',
      topologySuffix: '2D Topology',
      similarityTitle: 'Chemical Space Similarity (Morgan R=2 Tanimoto)',
      similaritySubtitle: 'Applicability Domain Reference',
      colRefMol: 'Reference Molecule',
      colCategory: 'Category',
      colTanimoto: 'Tanimoto',
      descriptorsTitle: 'Physicochemical Descriptors (RDKit Feature Set)',
      mwLabel: 'Molecular Weight (MW)',
      logpLabel: 'Lipophilicity (cLogP)',
      tpsaLabel: 'Polar Surface Area (TPSA)',
      qedLabel: 'Drug-likeness (QED)',
      hbdLabel: 'H-Bond Donors (HBD)',
      hbaLabel: 'H-Bond Acceptors (HBA)',
      rbLabel: 'Rotatable Bonds (RB)',
      heavyAtomsLabel: 'Heavy Atoms',
      aromaticRingsLabel: 'Aromatic Rings',
      lipinskiTitle: 'Lipinski Rule of Five Compliance',
      lipinskiPass: '● Passed',
      lipinskiFail: '✖ Failed',
      ruleMw: 'Molecular Weight ≤ 500 Da',
      ruleLogp: 'Lipophilicity cLogP ≤ 5',
      ruleHbd: 'H-Bond Donors HBD ≤ 5',
      ruleHba: 'H-Bond Acceptors HBA ≤ 10',
      rulePass: '● Pass',
      ruleFail: '✖ Exceeds',
      quickPredTitle: 'Instant Model Prediction Snapshot',
      quickEsol: 'ESOL Solubility (LogS)',
      quickAd: 'Applicability Domain (AD)',
      quickTox21: 'Tox21 Overall Risk',
      firstBitsLabel: 'First 20 Active Bit Indices: ',
      morganBarTitle: 'Morgan Fingerprint 2048-bit (Radius = 2) Active Bit Distribution',
    },
    viewer: {
      ariaSuffix: '2D molecular structure',
      heavyAtoms: 'heavy atoms',
      rings: 'rings',
      aromaticRings: 'aromatic',
      toggleCarbonAria: 'Toggle carbon labels',
      zoomInAria: 'Zoom in molecule',
      zoomOutAria: 'Zoom out molecule',
      resetZoomAria: 'Reset zoom',
      hoverPrompt: 'Hover over any atom node to inspect local valence and topology',
      aromaticLabel: 'Aromatic',
      aliphaticRingLabel: 'Aliphatic ring',
      chainLabel: 'Acyclic',
    },
    predictions: {
      emptyState: 'No valid predictions in the current batch. Add valid SMILES in the Research Workspace and run analysis.',
      kickerPrefix: 'Prediction Dashboard · Target',
      kickerTarget: 'Target',
      kickerSuffix: '· Strict Scaffold Split Evaluation',
      title: 'ESOL Solubility, Tox21 Toxicity & ADMET Multi-Axis Profiling',
      subtitle: 'Every prediction includes model version, featurizer version, uncertainty interval (±), and chemical Applicability Domain verification.',
      exportCsvBtn: 'Export Predictions CSV',
      registryAria: 'Model registry benchmarks',
      esolAria: 'ESOL solubility prediction distribution',
      esolTitle: 'ESOL Aqueous Solubility (LogS ± Uncertainty)',
      esolSubtitle: 'Select any candidate to inspect its Tox21 pathway matrix and ADMET radar chart',
      esolScaleInsoluble: '-8.0 (Insol.)',
      esolScaleLow: '-6.0 (Low)',
      esolScaleMod: '-4.0 (Mod.)',
      esolScaleHigh: '-2.0 (High)',
      solubilityConverted: 'Converted Solubility',
      nearestTanimotoLabel: 'Nearest Reference Tanimoto',
      detailAria: 'Single molecule ADMET and Tox21 profile',
      detailSuffix: 'ADMET & Tox21 Profile',
      giLabel: 'GI Absorption: ',
      bbbLabel: 'BBB Permeant: ',
      bbbYes: 'Permeant',
      bbbNo: 'Low',
      cypLabel: 'CYP3A4 Risk: ',
      veberLabel: 'Veber: ',
      veberOk: 'Pass',
      veberOver: 'Exceeds',
      inspectInExplorer: 'Inspect in Explorer',
      alertsDetected: 'Structural Alerts',
      noAlerts: '● No PAINS or reactive toxicophore alerts detected',
      toxTableTitlePrefix: 'Tox21 Multi-Pathway Risk Probability (Uncertainty',
      colEndpoint: 'Toxicity Endpoint',
      colProb: 'Probability',
      colLevel: 'Risk Tier',
      colMechanism: 'Structural Rationale',
      batchAria: 'Batch candidate comparison matrix',
      batchTitle: 'Full Batch Candidate Comparison Matrix',
      batchSubtitle: 'Sort dynamically by composite rank, molecular weight, solubility, toxicity, or QED',
      sortAria: 'Table sort order',
      sortRank: 'Composite Rank',
      sortLogS: 'Best Solubility',
      sortTox: 'Lowest Toxicity',
      sortQed: 'Highest QED',
      sortMw: 'Molecular Weight',
      colAd: 'Domain (AD)',
      colScore: 'Composite',
      radarAxes: {
        solubility: 'Solubility (ESOL)',
        absorption: 'GI Absorption',
        bbbBalance: 'BBB Balance',
        drugLikeness: 'Drug-likeness (QED)',
        safety: 'Safety (Tox21)',
        lipinskiFit: 'Lipinski Fit',
      },
      radarSelected: 'Selected: ',
      radarTopRef: 'Top Ranked: ',
      radarAriaSuffix: 'ADMET radar chart',
    },
    report: {
      kickerPrefix: 'AI Research Report · Scientific RAG + Gemini Evaluation Agent · Run',
      kickerTask: 'Run',
      titleSuffix: 'Candidate Prioritization & Grounded Research Report',
      subtitle: 'Synthesizes deterministic cheminformatics, structured PubMed/ChEMBL evidence chunks, and Gemini Scientific Agent reasoning into reproducible guidance.',
      exportMdBtn: 'Export Markdown',
      generateAiBtn: 'Generate AI Report (Gemini)',
      generatingAiBtn: 'Gemini Agent Writing...',
      sec01Title: '01. Gemini Scientific Evaluation & Report Agent Synthesis',
      sec01Subtitle: 'Strictly grounded in computed descriptors, ESOL/Tox21 predictions, and retrieved RAG documents—zero fabricated citations',
      modelLabel: 'Model: ',
      loadingTextPrefix: 'Sending deterministic molecular features and',
      loadingTextMid: 'retrieved evidence documents to /api/agent/report...',
      loadingTextSuffix: '',
      execSummary: 'Executive Summary',
      keyFindings: 'Key Scientific Findings',
      nextExperiments: 'Recommended Wet-Lab Experiments',
      perCandidateTitle: 'Per-Candidate Assessment & Cautions',
      cautionPrefix: '▲ Caution: ',
      uncertaintyTitle: 'Uncertainty & Applicability Domain Assessment:',
      citationsTitle: 'Evidence Citations & Scientific Boundary:',
      citedPrefix: 'Cited: ',
      citedFallback: 'Grounded in active RAG corpus',
      readyPromptTitle: 'Deterministic prioritization and RAG evidence retrieval are ready. Click the button above to synthesize a structured report via Gemini Scientific Agent.',
      readyPromptDescPrefix: 'The report integrates ESOL/Tox21/ADMET metrics for',
      readyPromptDescMid: 'candidates alongside',
      readyPromptDescSuffix: 'traceable literature chunks, highlighting domain risks and wet-lab next steps.',
      sec02Title: '02. Deterministic Candidate Ranking & Evidence Rationale',
      weightsNote: 'Weights: ESOL 25% · Tox21 Safety 25% · QED 25% · Oral Bioavail. 15% · Domain 10%',
      colTier: 'Priority Tier',
      colEvidence: 'Evidence',
      colRationale: 'Key Physicochemical & Risk Rationale',
      boundaryNotePrefix: 'Boundary Note: Current candidate rankings represent preliminary computational triage and have not been experimentally validated against',
      boundaryNoteSuffix: 'in vitro.',
      sec03TitlePrefix: '03. Scientific RAG Traceable Literature Corpus',
      sec03Unit: 'docs',
      sec03Subtitle: 'Preserves original document IDs, databases, publication years, chunk_id, and Experimental vs. Computational evidence tags',
      searchSr: 'Search literature evidence',
      searchPlaceholder: 'Search target, molecule, or keyword...',
      sourceFilterAria: 'Filter by data source',
      allSources: 'All Sources',
      evidenceFilterAria: 'Filter by evidence type',
      allEvidence: 'All Evidence Types',
      emptyDocs: 'No literature matches the current filter. Clear search terms or broaden source filters.',
      relevanceLabel: 'Relevance',
      sourceLink: 'Source',
      mdHeading: 'DrugDiscovery AI Platform — Scientific Research Report',
      mdDisclaimer: 'All solubility, toxicity, and ADMET metrics are computational estimates. Candidate rankings are preliminary and require in vitro enzymatic, cellular, and ADMET validation.',
    },
    platform: {
      kicker: 'Platform Architecture & Execution Plan · Track BC (Platform + AI Agent) · GCP Production Blueprint',
      title: '5-Layer GCP Architecture, Live BigQuery Schema & 8-Week Roadmap',
      subtitle: 'Select any architecture layer to inspect GCP services and deployment commands. The BigQuery Schema Inspector reflects records from your active research run.',
      sec01Title: '01. GCP Production Architecture Layers (Click to inspect)',
      servicesCountUnit: 'services',
      colGcpService: 'GCP Service / Module',
      colResponsibility: 'Responsibility',
      colStage: 'Phase',
      cliTitle: 'Reference Deployment Commands (asia-northeast1)',
      sec02TitlePrefix: '02. Live BigQuery Warehouse Preview',
      sec02Subtitle: 'Reproducibility contract: every prediction and agent execution binds research_id, model_version, and feature_version',
      bqTabsAria: 'BigQuery table selector',
      sec03Title: '03. Week 1 Kickoff Checklist',
      completedPrefix: 'Completed',
      completedSuffix: 'items (auto-saved)',
      copyChecklist: 'Copy Checklist',
      copied: 'Copied',
      sec04Title: '04. 8-Week AI4S Engineering Milestones',
      sec04Subtitle: '10–15 hrs/week progression: Molecular API → Scientific ML → Gemini ADK → RAG → GCP Deployment',
      stackLabel: 'Stack: ',
      practiceLabel: 'Hands-on: ',
    },
    agentLogs: {
      supervisorRole: 'Task Planning & Orchestration',
      supervisorOut: 'Decomposed into 3 parallel workers and 2 dependent evaluation stages',
      targetRole: 'Protein Target Structure Lookup',
      targetOutPrefix: 'Loaded',
      targetOutSuffix: 'aa sequence & binding pocket annotations',
      researchRole: 'Scientific RAG Literature Search',
      researchInSuffix: '+ candidate hybrid retrieval',
      researchOutPrefix: 'Retrieved',
      researchOutSuffix: 'grounded chunks with PMID & evidence tags',
      moleculeRole: 'Descriptor & Property Inference',
      moleculeInSuffix: 'SMILES batch featurization & ML inference',
      moleculeOut: 'Completed descriptors, Morgan FP, ESOL, Tox21 & ADMET',
      evalRole: 'Domain & Uncertainty Verification',
      evalInPrefix: 'Aggregated',
      evalInSuffix: 'predictions with nearest Tanimoto similarity',
      evalOut: 'Verified applicability domain, structural alerts & final rank',
      reportRole: 'Grounded Research Synthesis',
      reportInPrefix: 'Candidate ranking +',
      reportInSuffix: 'evidence chunks',
      reportOutDone: 'Structured research report synthesized by Gemini Scientific Agent',
      reportOutPending: 'Structured summary ready (trigger Gemini synthesis on AI Report tab)',
      targetInLabel: 'Target',
      candidatesSuffix: 'candidates',
    },
  },
};

// Domain value translators for deterministic scientific engine outputs
export function translateSolubilityClass(val: string, locale: Locale): string {
  if (locale === 'zh') return val;
  const map: Record<string, { ja: string; en: string }> = {
    '高水溶性': { ja: '高水溶性', en: 'High Solubility' },
    '中等水溶性': { ja: '中程度水溶性', en: 'Moderate Solubility' },
    '低水溶性': { ja: '低水溶性', en: 'Low Solubility' },
    '难溶': { ja: '難溶', en: 'Poorly Soluble' },
  };
  return map[val]?.[locale] ?? val;
}

export function translateApplicabilityDomain(val: string, locale: Locale): string {
  if (locale === 'zh') return val;
  const map: Record<string, { ja: string; en: string }> = {
    '域内 (高置信)': { ja: '適用領域内 (高信頼)', en: 'In-Domain (High)' },
    '边界 (中置信)': { ja: '境界領域 (中信頼)', en: 'Borderline (Medium)' },
    '域外 (需谨慎)': { ja: '領域外 (要注意)', en: 'Out-of-Domain (Caution)' },
  };
  return map[val]?.[locale] ?? val;
}

export function translateRiskLevel(val: string, locale: Locale): string {
  if (locale === 'zh') return val;
  const map: Record<string, { ja: string; en: string }> = {
    '低风险': { ja: '低リスク', en: 'Low Risk' },
    '中等关注': { ja: '中程度注意', en: 'Moderate Watch' },
    '高风险警戒': { ja: '高リスク警戒', en: 'High Risk Alert' },
  };
  return map[val]?.[locale] ?? val;
}

export function translatePriorityTier(val: string, locale: Locale): string {
  if (locale === 'zh') return val;
  const map: Record<string, { ja: string; en: string }> = {
    '优先推进': { ja: '優先推進', en: 'Priority Advance' },
    '备选优化': { ja: '候補最適化', en: 'Lead Optimization' },
    '风险复核': { ja: 'リスク再確認', en: 'Risk Review' },
  };
  return map[val]?.[locale] ?? val;
}

export function translateGiAbsorption(val: string, locale: Locale): string {
  if (locale === 'zh') return val;
  const map: Record<string, { ja: string; en: string }> = {
    '高吸收': { ja: '高吸収', en: 'High' },
    '低吸收': { ja: '低吸収', en: 'Low' },
  };
  return map[val]?.[locale] ?? val;
}

export function translateCypRisk(val: string, locale: Locale): string {
  if (locale === 'zh') return val;
  const map: Record<string, { ja: string; en: string }> = {
    '低': { ja: '低', en: 'Low' },
    '中': { ja: '中', en: 'Moderate' },
    '高': { ja: '高', en: 'High' },
  };
  return map[val]?.[locale] ?? val;
}

export function translateEvidenceType(val: string, locale: Locale): string {
  if (locale === 'zh') return val;
  const map: Record<string, { ja: string; en: string }> = {
    '实验验证': { ja: '実験検証', en: 'Experimental' },
    '临床前数据': { ja: '前臨床データ', en: 'Preclinical' },
    '计算研究': { ja: '計算研究', en: 'Computational' },
  };
  return map[val]?.[locale] ?? val;
}

export function translateAgentStatus(val: string, locale: Locale): string {
  if (locale === 'zh') return val;
  const map: Record<string, { ja: string; en: string }> = {
    '已完成': { ja: '完了', en: 'Done' },
    '运行中': { ja: '実行中', en: 'Running' },
    '待执行': { ja: '待機中', en: 'Pending' },
    '告警': { ja: '警告', en: 'Alert' },
  };
  return map[val]?.[locale] ?? val;
}

export function translateExecutionMode(val: string, locale: Locale): string {
  if (locale === 'zh') return val;
  const map: Record<string, { ja: string; en: string }> = {
    '编排': { ja: '統括', en: 'Orchestrate' },
    '并行执行': { ja: '並列実行', en: 'Parallel' },
    '依赖执行': { ja: '依存実行', en: 'Dependent' },
  };
  return map[val]?.[locale] ?? val;
}

export function translateStructuralAlert(val: string, locale: Locale): string {
  if (locale === 'zh') return val;
  const map: Record<string, { ja: string; en: string }> = {
    '共价反应活性基团 (Michael 受体 / 炔基)': {
      ja: '共有結合反応性部分構造 (マイケル受容体 / アルキン)',
      en: 'Covalent reactive motif (Michael acceptor / alkyne)',
    },
    '硝基芳香结构 (致突变警戒)': {
      ja: 'ニトロ芳香族構造 (変異原性警戒)',
      en: 'Nitroaromatic motif (mutagenicity alert)',
    },
    '多卤代芳环 (代谢蓄积关注)': {
      ja: 'ポリハロゲン化芳香環 (代謝蓄積懸念)',
      en: 'Polyhalogenated aryl ring (metabolic accumulation watch)',
    },
    '高脂溶性 LogP > 4.2 (非特异性结合风险)': {
      ja: '高脂溶性 LogP > 4.2 (非特異結合リスク)',
      en: 'High lipophilicity LogP > 4.2 (promiscuity risk)',
    },
    '多芳环平面结构 (AhR / 嵌入风险)': {
      ja: '多芳香環平面構造 (AhR 活性化リスク)',
      en: 'Polyaromatic planar scaffold (AhR / intercalation risk)',
    },
  };
  return map[val]?.[locale] ?? val;
}

export function translateToxEndpointLabel(code: string, zhLabel: string, locale: Locale): string {
  if (locale === 'zh') return zhLabel;
  const map: Record<string, { ja: string; en: string }> = {
    'NR-AR': { ja: 'アンドロゲン受容体経路', en: 'Androgen Receptor' },
    'NR-AhR': { ja: '芳香族炭化水素受容体', en: 'Aryl Hydrocarbon Receptor' },
    'SR-ARE': { ja: '酸化ストレス応答経路', en: 'Oxidative Stress (ARE)' },
    'SR-MMP': { ja: 'ミトコンドリア膜電位障害', en: 'Mitochondrial Membrane Potential' },
    hERG: { ja: 'hERG 心臓チャネル阻害', en: 'hERG Cardiac Channel Blockade' },
    DILI: { ja: '薬物性肝障害リスク', en: 'Drug-Induced Liver Injury' },
  };
  return map[code]?.[locale] ?? zhLabel;
}

export function translateToxAlertReason(zhReason: string, locale: Locale): string {
  if (locale === 'zh') return zhReason;
  const map: Record<string, { ja: string; en: string }> = {
    '高脂溶性多环骨架可能产生核受体交叉作用': {
      ja: '高脂溶性の多環骨格は核内受容体との交差反応を生じる可能性があります',
      en: 'High-lipophilicity polycyclic scaffold may cross-react with nuclear receptors',
    },
    '未检出明显核受体警示结构': {
      ja: '顕著な核内受容体アラート構造は検出されませんでした',
      en: 'No significant nuclear receptor structural alerts detected',
    },
    '含 >=3 个芳香环，建议验证 CYP1A 诱导效应': {
      ja: '芳香環を 3 つ以上含むため、CYP1A 誘導作用の検証を推奨します',
      en: 'Contains >=3 aromatic rings; verify CYP1A induction in vitro',
    },
    '芳环平面性处于常规安全区间': {
      ja: '芳香環の平面性は通常の安全範囲内です',
      en: 'Aromatic ring planarity falls within standard safety bounds',
    },
    '存在亲电 Michael 受体/共价弹头，需评估脱靶反应性': {
      ja: '求電子マイケル受容体／共有結合弾頭を含み、オフターゲット反応性の評価が必要です',
      en: 'Electrophilic Michael acceptor / covalent warhead requires off-target profiling',
    },
    '无强亲电反应警示基团': {
      ja: '強い求電子反応性アラートは検出されませんでした',
      en: 'No strong electrophilic reactive alerts detected',
    },
    'LogP 偏高增加线粒体膜解偶联风险': {
      ja: 'LogP が高く、ミトコンドリア膜脱共役リスクが高まります',
      en: 'Elevated LogP increases mitochondrial membrane uncoupling risk',
    },
    '极性与脂溶性平衡良好': {
      ja: '極性と脂溶性のバランスが良好です',
      en: 'Well-balanced polarity and lipophilicity profile',
    },
    '碱性氮与疏水芳环组合需进行膜片钳复核': {
      ja: '塩基性窒素と疎水芳香環の組み合わせはパッチクランプ確認が必要です',
      en: 'Basic nitrogen + hydrophobic aryl motif warrants patch-clamp confirmation',
    },
    'hERG 阻滞预测概率较低': {
      ja: 'hERG チャネル阻害の予測確率は低水準です',
      en: 'Low predicted probability of hERG channel blockade',
    },
    '分子量偏大且含潜在反应性代谢位点': {
      ja: '分子量がやや大きく、反応性代謝部位を含む可能性があります',
      en: 'Higher molecular weight with potential reactive metabolic liabilities',
    },
    '常规剂量下肝毒警示较低': {
      ja: '通常用量域での肝毒性アラートは低水準です',
      en: 'Low hepatotoxicity alert under typical exposure ranges',
    },
  };
  return map[zhReason]?.[locale] ?? zhReason;
}

export function formatLocalizedRationale(
  ev: {
    esol: { logS: number; solubilityClass: string };
    tox21: { overallRiskScore: number; overallRiskLevel: string; structuralAlerts: string[] };
    descriptors: { lipinski: { violations: number } };
  },
  locale: Locale
): string {
  const sol = translateSolubilityClass(ev.esol.solubilityClass, locale);
  const risk = translateRiskLevel(ev.tox21.overallRiskLevel, locale);
  const pct = (ev.tox21.overallRiskScore * 100).toFixed(0);
  const parts: string[] = [];

  if (locale === 'ja') {
    parts.push(`ESOL LogS ${ev.esol.logS} (${sol})`);
    parts.push(`Tox21 総合リスク ${pct}% (${risk})`);
    parts.push(`Lipinski ${ev.descriptors.lipinski.violations} 件違反`);
    if (ev.tox21.structuralAlerts.length > 0) {
      parts.push(`警告: ${translateStructuralAlert(ev.tox21.structuralAlerts[0], locale)}`);
    }
  } else if (locale === 'en') {
    parts.push(`ESOL LogS ${ev.esol.logS} (${sol})`);
    parts.push(`Tox21 Risk ${pct}% (${risk})`);
    parts.push(`Lipinski ${ev.descriptors.lipinski.violations} violations`);
    if (ev.tox21.structuralAlerts.length > 0) {
      parts.push(`Alert: ${translateStructuralAlert(ev.tox21.structuralAlerts[0], locale)}`);
    }
  } else {
    parts.push(`ESOL LogS ${ev.esol.logS} (${sol})`);
    parts.push(`Tox21 综合风险 ${pct}% (${risk})`);
    parts.push(`Lipinski ${ev.descriptors.lipinski.violations} 项违背`);
    if (ev.tox21.structuralAlerts.length > 0) {
      parts.push(`警示: ${ev.tox21.structuralAlerts[0]}`);
    }
  }
  return parts.join(' · ');
}
