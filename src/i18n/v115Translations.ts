import type { Locale } from './types';

export interface V115Copy {
  sarWorkbench: {
    title: string;
    subtitle: string;
    selectTransformHint: string;
    parentLabel: string;
    modifiedLabel: string;
    applyToEditorBtn: string;
    addToPoolBtn: string;
    addedToast: string;
    verdictImproved: string;
    verdictTradeoff: string;
    verdictWorse: string;
    adoptRoundBtn: string;
    adoptedRoundToast: string;
  };
  resistanceLab: {
    title: string;
    subtitle: string;
    resilienceScore: string;
    paralogScore: string;
    mutationsTitle: string;
    paralogsTitle: string;
    colMutant: string;
    colDomain: string;
    colPrevalence: string;
    colDdg: string;
    colFold: string;
    colStatus: string;
    colParalog: string;
    colHomology: string;
    colToxRisk: string;
    colSelectivity: string;
    rescueDirectiveLabel: string;
  };
  bcsFormulation: {
    title: string;
    subtitle: string;
    bcsClassLabel: string;
    doseNumberLabel: string;
    foodEffectLabel: string;
    oralUpliftLabel: string;
    dissolutionTitle: string;
    saltTableTitle: string;
    strategyTitle: string;
    cmcChecklistTitle: string;
    colCounterIon: string;
    colDeltaPka: string;
    colSolGain: string;
    colHygro: string;
    recommendedTag: string;
  };
  programPipeline: {
    title: string;
    subtitle: string;
    cloudBadge: string;
    localBadge: string;
    signInHint: string;
    promoteActiveBtn: string;
    promotedToast: string;
    filterAll: string;
    stageLabel: string;
    decisionLabel: string;
    reviewNotePlaceholder: string;
    saveNoteBtn: string;
    savedNoteToast: string;
    archiveBtn: string;
    emptyState: string;
    matrixTitle: string;
  };
}

export const V115_COPY: Record<Locale, V115Copy> = {
  zh: {
    sarWorkbench: {
      title: '交互式 SAR 基团即时改构工作台',
      subtitle: '点击常用药物化学基团替换，实时并排对比 2D 结构与 ΔMPO / ΔhERG / ΔLogD7.4 / ΔFIH 剂量变化',
      selectTransformHint: '选择药物化学改构策略',
      parentLabel: '母核结构 (Baseline)',
      modifiedLabel: '改构衍生物 (Live Preview)',
      applyToEditorBtn: '同步至编辑器继续改构',
      addToPoolBtn: '加入研究候选池',
      addedToast: '已加入候选池',
      verdictImproved: '综合成药性提升',
      verdictTradeoff: '多维指标权衡',
      verdictWorse: '成药性回落',
      adoptRoundBtn: '采纳此轮分子',
      adoptedRoundToast: '已采纳',
    },
    resistanceLab: {
      title: '临床耐药突变扫描与近缘亚型选择性实验室',
      subtitle: '预测 Gatekeeper / Solvent-Front / 变构耐药突变的 ΔΔG 结合退化与 IC50 耐药倍数，同步评估近缘同源亚型选择性窗口',
      resilienceScore: '抗耐药稳健度',
      paralogScore: '亚型选择性指数',
      mutationsTitle: '临床高频耐药突变谱 (WT vs Mutant)',
      paralogsTitle: '近缘同源亚型选择性窗口 (Paralog Selectivity)',
      colMutant: '耐药突变位点',
      colDomain: '口袋区域',
      colPrevalence: '临床占比',
      colDdg: '结合能变化 ΔΔG',
      colFold: 'IC50 耐药倍数',
      colStatus: '耐药分级',
      colParalog: '近缘同源蛋白',
      colHomology: '序列同源性',
      colToxRisk: '交叉抑制潜在毒理',
      colSelectivity: '选择性倍数',
      rescueDirectiveLabel: '抗耐药定向改构建议',
    },
    bcsFormulation: {
      title: 'BCS 生物药剂学分类与 CMC 制剂处方策略引擎',
      subtitle: '基于剂量数 Do、渗透性与 pKa 自动判定 BCS I–IV 分类，模拟空腹/餐后肠液溶出曲线并推荐成盐配体与增溶处方',
      bcsClassLabel: 'BCS 生物药剂学分类',
      doseNumberLabel: 'FDA 剂量数 (Do)',
      foodEffectLabel: '餐后食物效应 (FeSSIF/FaSSIF)',
      oralUpliftLabel: '处方增溶后口服利用度 F%',
      dissolutionTitle: '模拟肠液溶出动力学曲线（FaSSIF 空腹 pH 6.5 vs FeSSIF 餐后 pH 5.0）',
      saltTableTitle: 'ΔpKa ≥ 2 成盐 / 共晶配体筛选建议',
      strategyTitle: '推荐 CMC 增溶制剂路径与处方辅料',
      cmcChecklistTitle: 'Pre-IND 药学 CMC 关键实验清单',
      colCounterIon: '成盐 / 共晶配体',
      colDeltaPka: 'ΔpKa',
      colSolGain: '溶解度增幅',
      colHygro: '引湿风险',
      recommendedTag: '优先推荐',
    },
    programPipeline: {
      title: '云端研发管线协作空间与 Go / Hold / Kill 决策看板',
      subtitle: '按 Hit → Lead → PCC → Pre-IND 阶段持续推进候选分子，记录团队评审意见与决策状态（登录自动同步 Firestore）',
      cloudBadge: 'Firestore 云端实时同步',
      localBadge: '本地演示模式（登录后跨设备同步）',
      signInHint: '登录 Google 账号即可将管线推进记录与评审备注同步至云端 Firestore',
      promoteActiveBtn: '将当前头号分子推入管线',
      promotedToast: '已推入研发管线',
      filterAll: '全部阶段',
      stageLabel: '管线阶段',
      decisionLabel: '决策门控',
      reviewNotePlaceholder: '输入药物化学 / 毒理 / CMC 评审备注...',
      saveNoteBtn: '保存评审',
      savedNoteToast: '已保存',
      archiveBtn: '归档',
      emptyState: '当前筛选阶段暂无管线候选分子，可点击上方按钮将当前研究头号分子推入管线。',
      matrixTitle: '同管线先导系列 SAR 决策对比矩阵',
    },
  },
  ja: {
    sarWorkbench: {
      title: 'インタラクティブ SAR 置換基ライブ改変ワークベンチ',
      subtitle: '代表的なメドケム変換をワンクリック適用し、2D構造と ΔMPO / ΔhERG / ΔLogD7.4 / ΔFIH 用量を即時比較',
      selectTransformHint: 'メディシナルケミストリー変換を選択',
      parentLabel: '母核化合物 (Baseline)',
      modifiedLabel: '改変誘導体 (Live Preview)',
      applyToEditorBtn: 'エディタへ反映して続行',
      addToPoolBtn: '候補プールへ追加',
      addedToast: '候補へ追加しました',
      verdictImproved: 'ドラッグライクネス改善',
      verdictTradeoff: '多指標トレードオフ',
      verdictWorse: '物性低下',
      adoptRoundBtn: 'このラウンドを採用',
      adoptedRoundToast: '採用済',
    },
    resistanceLab: {
      title: '臨床耐性変異スキャン＆近縁アイソフォーム選択性ラボ',
      subtitle: 'Gatekeeper / Solvent-Front 変異による ΔΔG 親和性低下・IC50 耐性倍率と近縁パラログ選択性ウィンドウを解析',
      resilienceScore: '耐性ロバスト性',
      paralogScore: 'アイソフォーム選択性',
      mutationsTitle: '臨床高頻度耐性変異プロファイル (WT vs Mutant)',
      paralogsTitle: '近縁パラログ選択性ウィンドウ',
      colMutant: '耐性変異',
      colDomain: 'ポケット領域',
      colPrevalence: '臨床頻度',
      colDdg: 'ΔΔG 変化',
      colFold: 'IC50 シフト',
      colStatus: '耐性判定',
      colParalog: '近縁ホモログ',
      colHomology: '配列相同性',
      colToxRisk: '交差阻害毒性リスク',
      colSelectivity: '選択性倍率',
      rescueDirectiveLabel: '耐性克服の構造修飾指針',
    },
    bcsFormulation: {
      title: 'BCS 生物薬剤学分類＆CMC 製剤処方戦略エンジン',
      subtitle: '投与量数 Do・膜透過性・pKa から BCS I–IV を判定し、空腹/食後腸液溶出曲線と塩・ASD 処方を提案',
      bcsClassLabel: 'BCS 分類',
      doseNumberLabel: 'FDA Dose Number (Do)',
      foodEffectLabel: '食事効果 (FeSSIF/FaSSIF)',
      oralUpliftLabel: '製剤最適化後の経口 F%',
      dissolutionTitle: '人工腸液溶出プロファイル（FaSSIF 空腹 pH 6.5 vs FeSSIF 食後 pH 5.0）',
      saltTableTitle: 'ΔpKa ≥ 2 塩・共結晶スクリーニング候補',
      strategyTitle: '推奨 CMC 可溶化製剤・添加剤システム',
      cmcChecklistTitle: 'Pre-IND CMC 必須検証チェックリスト',
      colCounterIon: 'カウンターイオン / 共結晶',
      colDeltaPka: 'ΔpKa',
      colSolGain: '溶解度倍率',
      colHygro: '吸湿リスク',
      recommendedTag: '推奨',
    },
    programPipeline: {
      title: 'クラウド創薬パイプライン＆Go / Hold / Kill 意思決定ボード',
      subtitle: 'Hit → Lead → PCC → Pre-IND のステージ管理とレビュー記録を一元管理（ログインで Firestore 同期）',
      cloudBadge: 'Firestore クラウド同期中',
      localBadge: 'ローカルデモ（ログインでクラウド同期）',
      signInHint: 'Google ログインでパイプライン候補とレビュー記録を Firestore に永続化できます',
      promoteActiveBtn: '現在の最有力候補をパイプラインへ追加',
      promotedToast: 'パイプラインに追加しました',
      filterAll: '全ステージ',
      stageLabel: 'ステージ',
      decisionLabel: '判定ゲート',
      reviewNotePlaceholder: 'メドケム・毒性・CMC レビューコメントを入力...',
      saveNoteBtn: '保存',
      savedNoteToast: '保存済',
      archiveBtn: 'アーカイブ',
      emptyState: '該当ステージの候補がありません。上のボタンから現在の最有力分子を登録できます。',
      matrixTitle: 'パイプライン候補 SAR 意思決定比較マトリクス',
    },
  },
  en: {
    sarWorkbench: {
      title: 'Interactive SAR R-Group Live Workbench',
      subtitle: 'Click classic MedChem transformations to inspect side-by-side 2D structures and live ΔMPO / ΔhERG / ΔLogD7.4 / ΔFIH Dose deltas',
      selectTransformHint: 'Select MedChem Transformation',
      parentLabel: 'Parent Scaffold (Baseline)',
      modifiedLabel: 'Modified Analog (Live Preview)',
      applyToEditorBtn: 'Load into Editor',
      addToPoolBtn: 'Add to Candidate Pool',
      addedToast: 'Added to pool',
      verdictImproved: 'Profile Improved',
      verdictTradeoff: 'Multi-Param Tradeoff',
      verdictWorse: 'Profile Degraded',
      adoptRoundBtn: 'Adopt Round',
      adoptedRoundToast: 'Adopted',
    },
    resistanceLab: {
      title: 'Clinical Resistance Mutation & Paralog Selectivity Lab',
      subtitle: 'Predict Gatekeeper / Solvent-Front ΔΔG binding loss, IC50 fold-shift, and paralog isoform selectivity windows with rescue directives',
      resilienceScore: 'Mutant Resilience',
      paralogScore: 'Paralog Selectivity',
      mutationsTitle: 'Acquired Resistance Mutation Panel (WT vs Mutant)',
      paralogsTitle: 'Close Paralog Isoform Selectivity Window',
      colMutant: 'Mutation',
      colDomain: 'Pocket Domain',
      colPrevalence: 'Clinical Freq.',
      colDdg: 'ΔΔG Loss',
      colFold: 'IC50 Fold-Shift',
      colStatus: 'Status',
      colParalog: 'Paralog / Isoform',
      colHomology: 'Homology',
      colToxRisk: 'Cross-Reactivity Liability',
      colSelectivity: 'Selectivity',
      rescueDirectiveLabel: 'Mutant-Rescuing MedChem Directive',
    },
    bcsFormulation: {
      title: 'BCS Biopharmaceutics & CMC Formulation Strategy Advisor',
      subtitle: 'Determine BCS Class I–IV via Dose Number (Do), simulate fasted FaSSIF vs fed FeSSIF dissolution, and recommend ΔpKa ≥ 2 salts & ASD systems',
      bcsClassLabel: 'BCS Classification',
      doseNumberLabel: 'FDA Dose Number (Do)',
      foodEffectLabel: 'Food Effect (FeSSIF/FaSSIF)',
      oralUpliftLabel: 'Formulated Oral F% Uplift',
      dissolutionTitle: 'Simulated Intestinal Dissolution Kinetics (FaSSIF pH 6.5 vs FeSSIF pH 5.0)',
      saltTableTitle: 'ΔpKa ≥ 2 Salt & Cocrystal Counter-Ion Screening',
      strategyTitle: 'Recommended Enabling CMC Formulation & Excipients',
      cmcChecklistTitle: 'Pre-IND CMC Action Checklist',
      colCounterIon: 'Counter-Ion / Coformer',
      colDeltaPka: 'ΔpKa',
      colSolGain: 'Solubility Gain',
      colHygro: 'Hygroscopicity',
      recommendedTag: 'Preferred',
    },
    programPipeline: {
      title: 'Cloud Program Pipeline & Go / Hold / Kill Decision Board',
      subtitle: 'Promote lead candidates across Hit → Lead → PCC → Pre-IND stages with structured team review notes synced to Firestore',
      cloudBadge: 'Firestore Cloud Sync',
      localBadge: 'Local Demo Mode (Sign in to sync)',
      signInHint: 'Sign in with Google to sync pipeline stages, Go/Hold/Kill votes, and review notes to Firestore',
      promoteActiveBtn: 'Promote Top Lead to Pipeline',
      promotedToast: 'Added to Pipeline',
      filterAll: 'All Stages',
      stageLabel: 'Stage',
      decisionLabel: 'Decision',
      reviewNotePlaceholder: 'Add MedChem / Safety / CMC review notes...',
      saveNoteBtn: 'Save Note',
      savedNoteToast: 'Saved',
      archiveBtn: 'Archive',
      emptyState: 'No candidates in this stage yet. Click above to promote the active lead.',
      matrixTitle: 'Lead Series SAR Decision Matrix',
    },
  },
};
