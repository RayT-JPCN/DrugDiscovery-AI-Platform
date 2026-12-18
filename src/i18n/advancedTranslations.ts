import type { Locale } from './types';

export interface AdvancedTranslations {
  nav: {
    docking: string;
    history: string;
  };
  auth: {
    signInGoogle: string;
    signOut: string;
    cloudConnected: string;
    localOnly: string;
    saveRunBtn: string;
    savingRunBtn: string;
    savedCloudToast: string;
    savedLocalToast: string;
  };
  batchImport: {
    openBtn: string;
    closeBtn: string;
    title: string;
    subtitle: string;
    uploadFileBtn: string;
    loadSampleBtn: string;
    textareaPlaceholder: string;
    validLabel: string;
    invalidLabel: string;
    duplicateLabel: string;
    truncatedLabel: string;
    importBtnPrefix: string;
    importBtnSuffix: string;
    emptyNotice: string;
    linePrefix: string;
  };
  history: {
    kicker: string;
    title: string;
    subtitle: string;
    saveCurrentBtn: string;
    syncNoticeTitle: string;
    syncNoticeDesc: string;
    signedInAs: string;
    savedRunsTitle: string;
    emptyRuns: string;
    sourceCloud: string;
    sourceLocal: string;
    restoreBtn: string;
    compareABtn: string;
    compareBBtn: string;
    deleteBtn: string;
    aiReportBadge: string;
    noAiReportBadge: string;
    compareTitle: string;
    compareSubtitle: string;
    selectTwoPrompt: string;
    metricLabel: string;
    runALabel: string;
    runBLabel: string;
    deltaLabel: string;
    topCandidateRow: string;
    topScoreRow: string;
    meanLogSRow: string;
    meanToxRow: string;
    bestDockingRow: string;
    candidateCountRow: string;
    overlapTitle: string;
    sharedMols: string;
    onlyInA: string;
    onlyInB: string;
    colRunTarget: string;
    colTopCand: string;
    colScore: string;
    colMeanLogS: string;
    colBestDg: string;
    colStorage: string;
    colActions: string;
  };
  chat: {
    title: string;
    subtitle: string;
    modelBadge: string;
    inputPlaceholder: string;
    sendBtn: string;
    sendingBtn: string;
    clearBtn: string;
    suggestedLabel: string;
    suggestions: string[];
    citedLabel: string;
    emptyState: string;
    disclaimer: string;
    userRole: string;
    agentRole: string;
  };
  docking: {
    kickerPrefix: string;
    kickerSuffix: string;
    title: string;
    subtitle: string;
    selectCandidate: string;
    selectPose: string;
    affinityLabel: string;
    estimatedKiLabel: string;
    ligandEffLabel: string;
    pocketVolLabel: string;
    covalentBadge: string;
    nonCovalentBadge: string;
    controlsHide: string;
    controlsShow: string;
    togglePocket: string;
    toggleHBonds: string;
    toggleLabels: string;
    explodeLabel: string;
    resetCamera: string;
    posesTitle: string;
    colPose: string;
    colAffinity: string;
    colRmsd: string;
    colHBonds: string;
    colHydrophobic: string;
    contactsTitle: string;
    colResidue: string;
    colInteraction: string;
    colDistance: string;
    colRole: string;
    boundaryNote: string;
    webglFallback: string;
  };
  repoFiles: {
    title: string;
    subtitle: string;
    copyPathHint: string;
  };
}

export const ADVANCED_TRANSLATIONS: Record<Locale, AdvancedTranslations> = {
  zh: {
    nav: {
      docking: '3D 对接',
      history: '历史对比',
    },
    auth: {
      signInGoogle: 'Google 云端同步',
      signOut: '退出登录',
      cloudConnected: 'Firestore 云端已同步',
      localOnly: '本地模式（登录可同步云端）',
      saveRunBtn: '保存研究记录',
      savingRunBtn: '保存中...',
      savedCloudToast: '已保存到 Cloud Firestore 数据库',
      savedLocalToast: '已保存到本地研究档案（登录 Google 后可同步至云端）',
    },
    batchImport: {
      openBtn: '批量导入 CSV / SMILES',
      closeBtn: '收起导入面板',
      title: '批量导入候选分子 (CSV / TSV / SMILES)',
      subtitle: '上传 .csv / .smi 文件或直接粘贴多行 Name,SMILES，系统实时执行确定性语法校验与去重。',
      uploadFileBtn: '选择本地文件 (.csv / .smi / .txt)',
      loadSampleBtn: '载入示例 CSV',
      textareaPlaceholder: 'Name,SMILES\nAspirin,CC(=O)OC1=CC=CC=C1C(=O)O\nCaffeine,CN1C=NC2=C1C(=O)N(C(=O)N2C)C',
      validLabel: '合法可导入',
      invalidLabel: '语法错误',
      duplicateLabel: '重复已跳过',
      truncatedLabel: '超出500个上限',
      importBtnPrefix: '导入',
      importBtnSuffix: '个候选分子并运行分析',
      emptyNotice: '请上传文件、粘贴 SMILES 或点击「载入示例 CSV」预览校验结果。',
      linePrefix: '第',
    },
    history: {
      kicker: '研究历史持久化 · Cloud Firestore + 本地档案 · 可复现对比',
      title: '靶点研究历史存档与跨批次对比分析',
      subtitle: '保存每次靶点筛选、ESOL/Tox21/Docking 预测与 Gemini AI 科研报告；支持一键回溯至工作台或双批次并排指标对比。',
      saveCurrentBtn: '保存当前批次到历史',
      syncNoticeTitle: 'Cloud Firestore 持久化存储',
      syncNoticeDesc: '使用 Google 账号登录后，研究记录与 Scientific Agent 对话自动安全存储至您的私有 Firestore 集合（严格按 ownerId 隔离）。未登录时自动保存至浏览器本地。',
      signedInAs: '已登录云端账户：',
      savedRunsTitle: '已保存的研究批次',
      emptyRuns: '暂无已保存的研究批次。点击右上角「保存当前批次到历史」即可创建第一条可回溯记录。',
      sourceCloud: 'Cloud Firestore',
      sourceLocal: '本地存档',
      restoreBtn: '回溯载入',
      compareABtn: '设为对比 A',
      compareBBtn: '设为对比 B',
      deleteBtn: '删除',
      aiReportBadge: '含 AI 报告',
      noAiReportBadge: '确定性计算',
      compareTitle: '双批次科研指标并排对比 (A vs B)',
      compareSubtitle: '直观比较不同靶点或候选集改造前后的综合评分、水溶性、毒性风险与分子对接亲和力变化',
      selectTwoPrompt: '请在上方列表中分别选择「对比 A」和「对比 B」（需保存至少 2 条研究记录）即可展开差异分析。',
      metricLabel: '评估指标',
      runALabel: '基准批次 A',
      runBLabel: '对照批次 B',
      deltaLabel: '变化 (B − A)',
      topCandidateRow: '榜首候选分子',
      topScoreRow: '最高综合评分 (0–100)',
      meanLogSRow: '批次平均 ESOL LogS',
      meanToxRow: '批次平均 Tox21 风险',
      bestDockingRow: '最优对接亲和力 ΔG (kcal/mol)',
      candidateCountRow: '候选分子总数',
      overlapTitle: '化学空间 SMILES 重叠情况',
      sharedMols: '共有分子',
      onlyInA: '仅在 A 中',
      onlyInB: '仅在 B 中',
      colRunTarget: '任务编号 / 靶点',
      colTopCand: '榜首候选分子',
      colScore: '评分',
      colMeanLogS: '平均 LogS',
      colBestDg: '最优 ΔG',
      colStorage: '存储位置',
      colActions: '操作',
    },
    chat: {
      title: '02. 交互式 Scientific Agent 科研对话',
      subtitle: '基于当前靶点结构、候选分子 ESOL/Tox21/Docking 计算数据与 RAG 文献片段进行多轮深度追问',
      modelBadge: 'Gemini Scientific Agent · 上下文锁定',
      inputPlaceholder: '向 Scientific Agent 提问，例如：对比榜首分子与 Osimertinib 的水溶性、共价风险和对接相互作用...',
      sendBtn: '发送提问',
      sendingBtn: 'Agent 推理中...',
      clearBtn: '清空对话',
      suggestedLabel: '快速科研追问：',
      suggestions: [
        '对比当前批次前两名候选分子的水溶性、对接亲和力与 Tox21 毒性权衡',
        '针对结合口袋关键残基，应如何改造排位靠后分子的基团以降低脂溶性？',
        '列出本批次最优先安排的 3 项体外湿实验验证方案及关键判定阈值',
      ],
      citedLabel: '引用文献：',
      emptyState: '您可以针对当前靶点、候选分子理化性质、3D 对接结合能或文献证据发起多轮追问。所有回答严格基于当前批次的确定性计算数据。',
      disclaimer: 'Agent 对话严格基于当前计算引擎与 RAG 证据输出，不替代真实生化及毒理实验。',
      userRole: '研究员',
      agentRole: 'Scientific Agent',
    },
    docking: {
      kickerPrefix: '3D 分子对接与结构可视化 · Three.js WebGL · 靶点',
      kickerSuffix: '· 结合口袋构象与相互作用分析',
      title: '蛋白结合口袋 3D 构象与小分子对接仿真工作台',
      subtitle: '交互式旋转、缩放并拆解小分子在目标蛋白结合口袋中的 3D 结合构象，实时检查氢键、疏水与共价接触距离及多构象结合能 (ΔG)。',
      selectCandidate: '选择对接候选分子',
      selectPose: '对接构象 (Pose)',
      affinityLabel: '估算结合能 (ΔG)',
      estimatedKiLabel: '估算解离常数 (Ki)',
      ligandEffLabel: '配体效率 (LE)',
      pocketVolLabel: '结合口袋体积',
      covalentBadge: '含潜在共价弹头',
      nonCovalentBadge: '非共价结合模式',
      controlsHide: '收起 3D 控制栏',
      controlsShow: '展开 3D 控制栏',
      togglePocket: '蛋白口袋',
      toggleHBonds: '相互作用虚线',
      toggleLabels: '残基节点',
      explodeLabel: '口袋分离',
      resetCamera: '重置视角',
      posesTitle: '多构象对接打分排序 (Vina 经验力场)',
      colPose: '构象模式',
      colAffinity: 'ΔG (kcal/mol)',
      colRmsd: 'RMSD (Å)',
      colHBonds: '氢键',
      colHydrophobic: '疏水/π 接触',
      contactsTitle: '关键结合口袋残基相互作用明细',
      colResidue: '蛋白残基',
      colInteraction: '作用类型',
      colDistance: '接触距离 (Å)',
      colRole: '口袋功能位点',
      boundaryNote: '计算声明：本模块采用确定性 3D 构象提升与 Vina 经验打分公式生成教学与科研辅助可视化，正式立项请配合 AutoDock Vina / Glide 与分子动力学 (MD) 精修。',
      webglFallback: '当前浏览器环境不支持 WebGL，已展示定量对接参数表。',
    },
    repoFiles: {
      title: '05. 仓库工程文件与 Python AI4S 实战代码树 (可直接推送 GitHub / GCP)',
      subtitle: '已在项目根目录生成完整的 README.md、Dockerfile、Cloud Run 部署脚本、BigQuery DDL 与 Python (Google ADK + RDKit + DeepChem) 参考实现',
      copyPathHint: '可直接 git push 同步至 GitHub',
    },
  },

  ja: {
    nav: {
      docking: '3D ドッキング',
      history: '履歴比較',
    },
    auth: {
      signInGoogle: 'Google クラウド同期',
      signOut: 'ログアウト',
      cloudConnected: 'Firestore 同期中',
      localOnly: 'ローカル保存 (ログインで同期)',
      saveRunBtn: '研究履歴を保存',
      savingRunBtn: '保存中...',
      savedCloudToast: 'Cloud Firestore に保存しました',
      savedLocalToast: 'ローカル履歴に保存しました（Google ログインでクラウド同期可能）',
    },
    batchImport: {
      openBtn: 'CSV / SMILES 一括取込',
      closeBtn: '取込パネルを閉じる',
      title: '候補分子の一括インポート (CSV / TSV / SMILES)',
      subtitle: '.csv / .smi ファイルをアップロードするか Name,SMILES 形式で貼り付けると、構文検証と重複排除をリアルタイム実行します。',
      uploadFileBtn: 'ファイルを選択 (.csv / .smi / .txt)',
      loadSampleBtn: 'サンプル CSV を読込',
      textareaPlaceholder: 'Name,SMILES\nAspirin,CC(=O)OC1=CC=CC=C1C(=O)O\nCaffeine,CN1C=NC2=C1C(=O)N(C(=O)N2C)C',
      validLabel: '取込可能',
      invalidLabel: '構文エラー',
      duplicateLabel: '重複スキップ',
      truncatedLabel: '上限500件超過',
      importBtnPrefix: '',
      importBtnSuffix: '件の候補分子を取込んで解析',
      emptyNotice: 'ファイル選択、テキスト貼り付け、または「サンプル CSV を読込」で検証プレビューを表示します。',
      linePrefix: '行',
    },
    history: {
      kicker: '研究履歴永続化 · Cloud Firestore + ローカルアーカイブ · 再現性比較',
      title: '標的スクリーニング履歴とバッチ間比較分析',
      subtitle: '各標的解析・ESOL/Tox21/ドッキング予測・Gemini AI レポートを保存し、ワークスペースへの復元や 2 バッチ間の指標比較を行えます。',
      saveCurrentBtn: '現在のバッチを履歴保存',
      syncNoticeTitle: 'Cloud Firestore 永続化ストレージ',
      syncNoticeDesc: 'Google アカウントでサインインすると、研究バッチと Scientific Agent 対話履歴が専用の Firestore コレクションへ安全に同期されます。未ログイン時はブラウザローカルに保存されます。',
      signedInAs: 'クラウド同期アカウント：',
      savedRunsTitle: '保存済みの研究バッチ',
      emptyRuns: '保存された研究履歴はまだありません。「現在のバッチを履歴保存」から最初のスナップショットを作成できます。',
      sourceCloud: 'Cloud Firestore',
      sourceLocal: 'ローカル保存',
      restoreBtn: '復元',
      compareABtn: '比較 A に設定',
      compareBBtn: '比較 B に設定',
      deleteBtn: '削除',
      aiReportBadge: 'AI レポート付',
      noAiReportBadge: '決定論的計算',
      compareTitle: '2 バッチ並列指標比較 (A vs B)',
      compareSubtitle: '標的変更や構造最適化前後における総合スコア・水溶性・毒性リスク・ドッキング親和性の差分を確認',
      selectTwoPrompt: '上のリストから「比較 A」と「比較 B」をそれぞれ選択すると差分分析が表示されます（2 件以上の保存が必要）。',
      metricLabel: '評価指標',
      runALabel: '基準バッチ A',
      runBLabel: '比較バッチ B',
      deltaLabel: '差分 (B − A)',
      topCandidateRow: '1 位候補分子',
      topScoreRow: '最高総合スコア (0–100)',
      meanLogSRow: '平均 ESOL LogS',
      meanToxRow: '平均 Tox21 リスク',
      bestDockingRow: '最良ドッキング ΔG (kcal/mol)',
      candidateCountRow: '候補分子数',
      overlapTitle: '化学空間 SMILES 重複状況',
      sharedMols: '共通分子',
      onlyInA: 'A のみ',
      onlyInB: 'B のみ',
      colRunTarget: 'タスク ID / 標的',
      colTopCand: '1位候補分子',
      colScore: 'スコア',
      colMeanLogS: '平均 LogS',
      colBestDg: '最良 ΔG',
      colStorage: '保存先',
      colActions: '操作',
    },
    chat: {
      title: '02. インタラクティブ Scientific Agent 研究対話',
      subtitle: '現在の標的構造、ESOL/Tox21/ドッキング算出値および RAG 文献根拠に基づき多段階の科学的質問が可能',
      modelBadge: 'Gemini Scientific Agent · コンテキスト固定',
      inputPlaceholder: '例：1位候補とオシメルチニブの水溶性・共有結合リスク・ドッキング相互作用を比較して...',
      sendBtn: '質問を送信',
      sendingBtn: 'Agent 推論中...',
      clearBtn: '履歴クリア',
      suggestedLabel: 'よく使われる質問：',
      suggestions: [
        '上位 2 候補分子の ESOL 水溶性・ドッキング親和性・Tox21 安全性のトレードオフを比較してください',
        '結合ポケットの重要残基を踏まえ、下位候補の脂溶性を改善する構造修飾案を提案してください',
        'このバッチで最優先に実施すべき 3 つの in vitro ウェット実験計画と判断基準を提示してください',
      ],
      citedLabel: '引用文献：',
      emptyState: '現在の標的タンパク質、候補分子の物性、3D ドッキング結合エネルギー、文献根拠について自由に質問できます。',
      disclaimer: '対話回答は現在の計算出力と RAG 文献に基づいており、実験的検証を代替するものではありません。',
      userRole: '研究者',
      agentRole: 'Scientific Agent',
    },
    docking: {
      kickerPrefix: '3D 分子ドッキング・構造可視化 · Three.js WebGL · 標的',
      kickerSuffix: '· 結合ポケット配座・相互作用解析',
      title: '標的結合ポケット 3D 配座および分子ドッキングスタジオ',
      subtitle: '標的タンパク質ポケット内のリガンド 3D 結合配座を回転・拡大・展開表示し、水素結合・疎水性・共有結合距離および結合エネルギー (ΔG) を検証します。',
      selectCandidate: 'ドッキング対象分子',
      selectPose: '結合配座 (Pose)',
      affinityLabel: '予測結合エネルギー (ΔG)',
      estimatedKiLabel: '推定解離定数 (Ki)',
      ligandEffLabel: 'リガンド効率 (LE)',
      pocketVolLabel: 'ポケット体積',
      covalentBadge: '共有結合弾頭あり',
      nonCovalentBadge: '非共有結合モード',
      controlsHide: '3D 操作バーを隠す',
      controlsShow: '3D 操作バーを表示',
      togglePocket: 'ポケット構造',
      toggleHBonds: '相互作用ライン',
      toggleLabels: '残基ノード',
      explodeLabel: 'ポケット展開',
      resetCamera: '視点リセット',
      posesTitle: 'ドッキング配座スコア順位 (Vina 経験力場)',
      colPose: '配座モード',
      colAffinity: 'ΔG (kcal/mol)',
      colRmsd: 'RMSD (Å)',
      colHBonds: '水素結合',
      colHydrophobic: '疎水/π 接触',
      contactsTitle: '主要結合ポケット残基との相互作用一覧',
      colResidue: 'タンパク質残基',
      colInteraction: '相互作用種別',
      colDistance: '接触距離 (Å)',
      colRole: 'ポケット部位',
      boundaryNote: '計算上の注意：本ビューアは決定論的 3D 配座生成と経験的 Vina スコアによる研究支援可視化です。本評価には AutoDock Vina / Glide および MD シミュレーションを併用してください。',
      webglFallback: 'WebGL が利用できない環境のため、定量ドッキング表のみ表示しています。',
    },
    repoFiles: {
      title: '05. リポジトリ構成・GCP 配備スクリプト・Python AI4S 実装コード',
      subtitle: 'ルート直下に README.md、Dockerfile、Cloud Run 配備スクリプト、BigQuery DDL および Python (Google ADK + RDKit + DeepChem) 実装を整備済み',
      copyPathHint: 'そのまま GitHub へ push 可能',
    },
  },

  en: {
    nav: {
      docking: '3D Docking',
      history: 'History',
    },
    auth: {
      signInGoogle: 'Google Sync',
      signOut: 'Sign Out',
      cloudConnected: 'Cloud Firestore Synced',
      localOnly: 'Local Archive (Sign in to sync)',
      saveRunBtn: 'Save Run',
      savingRunBtn: 'Saving...',
      savedCloudToast: 'Saved to Cloud Firestore database',
      savedLocalToast: 'Saved to local archive (sign in with Google for Cloud Firestore sync)',
    },
    batchImport: {
      openBtn: 'Batch CSV / SMILES',
      closeBtn: 'Close Import',
      title: 'Batch Import Candidate Molecules (CSV / TSV / SMILES)',
      subtitle: 'Upload a .csv / .smi file or paste multi-line Name,SMILES entries for instant deterministic validation and deduplication.',
      uploadFileBtn: 'Upload File (.csv / .smi / .txt)',
      loadSampleBtn: 'Load Sample CSV',
      textareaPlaceholder: 'Name,SMILES\nAspirin,CC(=O)OC1=CC=CC=C1C(=O)O\nCaffeine,CN1C=NC2=C1C(=O)N(C(=O)N2C)C',
      validLabel: 'Valid ready',
      invalidLabel: 'Syntax errors',
      duplicateLabel: 'Duplicates',
      truncatedLabel: 'Over 500 cap',
      importBtnPrefix: 'Import',
      importBtnSuffix: 'Candidates & Run',
      emptyNotice: 'Upload a file, paste SMILES rows, or click "Load Sample CSV" to preview validation.',
      linePrefix: 'Line',
    },
    history: {
      kicker: 'Persistent Research History · Cloud Firestore + Local Archive · Reproducible Comparison',
      title: 'Saved Research Runs & Cross-Batch Comparison',
      subtitle: 'Persist every target screen, ESOL/Tox21/Docking run, and Gemini AI report. Restore any run into the workspace or compare two runs side by side.',
      saveCurrentBtn: 'Save Active Run to History',
      syncNoticeTitle: 'Cloud Firestore Persistence',
      syncNoticeDesc: 'Sign in with Google to securely store research runs and Scientific Agent chats in your owner-scoped Firestore database. Unauthenticated sessions automatically save locally.',
      signedInAs: 'Signed in for cloud sync:',
      savedRunsTitle: 'Saved Research Batches',
      emptyRuns: 'No saved runs yet. Click "Save Active Run to History" to archive your first reproducible snapshot.',
      sourceCloud: 'Cloud Firestore',
      sourceLocal: 'Local Archive',
      restoreBtn: 'Restore',
      compareABtn: 'Set Compare A',
      compareBBtn: 'Set Compare B',
      deleteBtn: 'Delete',
      aiReportBadge: 'AI Report',
      noAiReportBadge: 'Deterministic',
      compareTitle: 'Side-by-Side Batch Comparison (Run A vs Run B)',
      compareSubtitle: 'Compare composite score, aqueous solubility, toxicity profile, and docking affinity across iterations',
      selectTwoPrompt: 'Select both Compare A and Compare B from your saved runs above (at least 2 saved runs) to view deltas.',
      metricLabel: 'Metric',
      runALabel: 'Baseline Run A',
      runBLabel: 'Comparison Run B',
      deltaLabel: 'Delta (B − A)',
      topCandidateRow: 'Top Ranked Candidate',
      topScoreRow: 'Top Composite Score (0–100)',
      meanLogSRow: 'Batch Mean ESOL LogS',
      meanToxRow: 'Batch Mean Tox21 Risk',
      bestDockingRow: 'Best Docking ΔG (kcal/mol)',
      candidateCountRow: 'Total Candidates',
      overlapTitle: 'Chemical Space SMILES Overlap',
      sharedMols: 'Shared Molecules',
      onlyInA: 'Only in A',
      onlyInB: 'Only in B',
      colRunTarget: 'Run ID / Target',
      colTopCand: 'Top Candidate',
      colScore: 'Score',
      colMeanLogS: 'Mean LogS',
      colBestDg: 'Best ΔG',
      colStorage: 'Storage',
      colActions: 'Actions',
    },
    chat: {
      title: '02. Interactive Scientific Agent Dialogue',
      subtitle: 'Ask multi-turn scientific questions grounded strictly in computed descriptors, docking ΔG, and RAG literature chunks',
      modelBadge: 'Gemini Scientific Agent · Context Locked',
      inputPlaceholder: 'Ask Scientific Agent, e.g. compare top candidate vs Osimertinib solubility, covalent risk, and pocket contacts...',
      sendBtn: 'Ask Agent',
      sendingBtn: 'Reasoning...',
      clearBtn: 'Clear Chat',
      suggestedLabel: 'Suggested scientific prompts:',
      suggestions: [
        'Compare the top two candidates across ESOL solubility, docking affinity, and Tox21 safety trade-offs',
        'Based on the binding pocket residues, what functional group modifications could lower cLogP on lower-ranked hits?',
        'Propose 3 prioritized in vitro wet-lab validation assays with clear go/no-go thresholds for this batch',
      ],
      citedLabel: 'Cited:',
      emptyState: 'Start a multi-turn scientific conversation about the active target, candidate metrics, 3D docking poses, or RAG evidence.',
      disclaimer: 'Agent dialogue is strictly grounded in computed metrics and RAG citations; it does not substitute for wet-lab validation.',
      userRole: 'Researcher',
      agentRole: 'Scientific Agent',
    },
    docking: {
      kickerPrefix: '3D Molecular Docking & Structure Viewer · Three.js WebGL · Target',
      kickerSuffix: '· Binding Pocket Conformation & Contacts',
      title: 'Interactive 3D Protein-Ligand Docking Studio',
      subtitle: 'Orbit, zoom, and explode the 3D ligand conformation inside the target binding pocket to inspect H-bonds, hydrophobic/covalent contacts, and Vina-style binding ΔG.',
      selectCandidate: 'Candidate Ligand',
      selectPose: 'Docked Pose',
      affinityLabel: 'Est. Binding Affinity (ΔG)',
      estimatedKiLabel: 'Estimated Ki',
      ligandEffLabel: 'Ligand Efficiency (LE)',
      pocketVolLabel: 'Pocket Volume',
      covalentBadge: 'Reactive / Covalent Warhead',
      nonCovalentBadge: 'Non-Covalent Binding Mode',
      controlsHide: 'Hide 3D Controls',
      controlsShow: 'Show 3D Controls',
      togglePocket: 'Protein Pocket',
      toggleHBonds: 'Contact Lines',
      toggleLabels: 'Residue Nodes',
      explodeLabel: 'Pocket Explode',
      resetCamera: 'Reset View',
      posesTitle: 'Docked Conformation Ranking (Empirical Vina Forcefield)',
      colPose: 'Pose Mode',
      colAffinity: 'ΔG (kcal/mol)',
      colRmsd: 'RMSD (Å)',
      colHBonds: 'H-Bonds',
      colHydrophobic: 'Hydrophobic / π',
      contactsTitle: 'Key Binding Pocket Residue Interactions',
      colResidue: 'Protein Residue',
      colInteraction: 'Interaction',
      colDistance: 'Distance (Å)',
      colRole: 'Pocket Subsite',
      boundaryNote: 'Scientific Boundary: This studio uses deterministic 3D conformer lifting and an empirical Vina-like score for interactive research visualization. Perform AutoDock Vina / Glide + MD for lead nomination.',
      webglFallback: 'WebGL is unavailable in this browser; displaying quantitative docking tables.',
    },
    repoFiles: {
      title: '05. Repository Engineering Assets & Python AI4S Codebase (GitHub / GCP Ready)',
      subtitle: 'Generated production README.md, Dockerfile, Cloud Run deployment script, BigQuery DDL, and Python (Google ADK + RDKit + DeepChem) reference modules in this workspace',
      copyPathHint: 'Ready to git push to GitHub',
    },
  },
};
