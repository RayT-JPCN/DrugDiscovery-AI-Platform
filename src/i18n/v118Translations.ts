import type { Locale } from './types';

export interface V118Translations {
  covalentLab: {
    title: string;
    subtitle: string;
    warheadSelectLabel: string;
    applySwapBtn: string;
    swappedToast: string;
    kpiKi: string;
    kpiKinact: string;
    kpiEfficiency: string;
    kpiGshSelectivity: string;
    curveTitle: string;
    curveLegendIrrev: string;
    curveLegendRevCov: string;
    curveLegendNonCov: string;
    tableTitle: string;
    colWarhead: string;
    colMode: string;
    colKinactKi: string;
    colGsh: string;
    colSelectivity: string;
    colPrecedent: string;
    recommendedTag: string;
  };
  onTargetSafety: {
    title: string;
    subtitle: string;
    kpiGenetics: string;
    kpiPli: string;
    kpiOverallRisk: string;
    organAtlasTitle: string;
    liabilitiesTitle: string;
    colOrgan: string;
    colEvent: string;
    colSeverity: string;
    colMonitoring: string;
  };
  mdTrajectory: {
    title: string;
    subtitle: string;
    playBtn: string;
    pauseBtn: string;
    resetBtn: string;
    timeLabel: string;
    kpiMeanRmsd: string;
    kpiMaxRmsd: string;
    kpiMmGbsa: string;
    kpiVerdict: string;
    rmsdChartTitle: string;
    occupancyTitle: string;
  };
  briefingDeck: {
    openDeckBtn: string;
    modalTitle: string;
    prevBtn: string;
    nextBtn: string;
    exportMdBtn: string;
    printBtn: string;
    closeBtn: string;
    slideLabels: [string, string, string, string, string, string];
  };
}

export const V118_COPY: Record<Locale, V118Translations> = {
  zh: {
    covalentLab: {
      title: '共价弹头反应性动力学（k_inact / K_I）与可逆共价设计实验室',
      subtitle: '定量评估非共价亲和力 K_I、共价失活速率 k_inact、GSH 半衰期与蛋白质组选择性，对比 6 类经典弹头并模拟 0–48 小时靶点占有率曲线',
      warheadSelectLabel: '切换评估弹头',
      applySwapBtn: '将此弹头替换至当前结构',
      swappedToast: '已将弹头切换至当前分子结构',
      kpiKi: '非共价亲和力 (K_I)',
      kpiKinact: '共价失活速率 (k_inact)',
      kpiEfficiency: '共价二级效率 (k_inact / K_I)',
      kpiGshSelectivity: 'GSH 半衰期 / 脱靶选择性',
      curveTitle: '0–48 小时靶点占有率动力学（含靶蛋白从头合成周转 Turnover）',
      curveLegendIrrev: '不可逆共价',
      curveLegendRevCov: '可逆共价',
      curveLegendNonCov: '传统非共价',
      tableTitle: '6 类共价 / 可逆共价弹头反应性与临床先例矩阵',
      colWarhead: '弹头类型',
      colMode: '结合模式',
      colKinactKi: 'k_inact / K_I',
      colGsh: 'GSH t½',
      colSelectivity: '选择性评分',
      colPrecedent: '临床先例',
      recommendedTag: '推荐平衡',
    },
    onTargetSafety: {
      title: '靶点内源毒性（On-Target Safety）、人体器官表达图谱与遗传学证据',
      subtitle: '弥补小分子脱靶筛查之外的机制性安全性：评估 8 大关键器官表达热力条、gnomAD pLI / GWAS 人类遗传因果证据及临床监测指标（同步写入 Pre-IND 第 8 节）',
      kpiGenetics: '人类遗传学证据分级',
      kpiPli: 'gnomAD LoF 约束 (pLI)',
      kpiOverallRisk: '靶点机制毒性总评',
      organAtlasTitle: 'GTEx 风格 8 大关键器官表达分布与风险标注',
      liabilitiesTitle: '靶点机制相关不良反应（On-Target AE）与临床监测计划',
      colOrgan: '靶器官',
      colEvent: '机制性不良事件风险',
      colSeverity: '关注等级',
      colMonitoring: '推荐临床前 / 临床监测方案',
    },
    mdTrajectory: {
      title: '100 ns 分子动力学（MD）结合稳定性模拟与 3D 轨迹回放',
      subtitle: '在 3D 视口中动态播放 0–100 ns 配体热运动与口袋呼吸轨迹，实时量化配体 RMSD 漂移、MM-GBSA 结合自由能及关键残基氢键存续率',
      playBtn: '播放 100 ns 轨迹',
      pauseBtn: '暂停回放',
      resetBtn: '重置 0 ns',
      timeLabel: '当前模拟时间',
      kpiMeanRmsd: '平均配体 RMSD',
      kpiMaxRmsd: '峰值 RMSD',
      kpiMmGbsa: '平均 MM-GBSA ΔG',
      kpiVerdict: '动力学稳定性结论',
      rmsdChartTitle: '配体骨架 RMSD (Å) 随模拟时间演化曲线（< 2.0 Å 为稳定锁定）',
      occupancyTitle: '关键口袋残基相互作用存续率（100 ns Occupancy %）',
    },
    briefingDeck: {
      openDeckBtn: '立项汇报简报',
      modalTitle: '投委会 / Pre-IND 立项评审简报（6 页演示模式）',
      prevBtn: '上一页',
      nextBtn: '下一页',
      exportMdBtn: '导出简报 (.md)',
      printBtn: '打印 / 存为 PDF',
      closeBtn: '关闭',
      slideLabels: [
        '01 靶点与遗传证据',
        '02 结构手性与 FTO',
        '03 活性安全与耐药',
        '04 制剂 BCS 与工艺',
        '05 临床 PopPK 与 IND',
        '06 Go/No-Go 决策卡',
      ],
    },
  },
  ja: {
    covalentLab: {
      title: '共有結合弾頭キネティクス（k_inact / K_I）＆可逆的共有結合ラボ',
      subtitle: '非共有結合親和性 K_I、不活性化速度 k_inact、GSH 半減期とプロテオーム選択性を定量評価し、6 種弾頭比較と 0–48 時間標的占有率曲線を描画',
      warheadSelectLabel: '弾頭切替',
      applySwapBtn: 'この弾頭を構造へ適用',
      swappedToast: '弾頭を現在の分子構造へ置換しました',
      kpiKi: '非共有親和性 (K_I)',
      kpiKinact: '不活性化速度 (k_inact)',
      kpiEfficiency: '二次反応効率 (k_inact / K_I)',
      kpiGshSelectivity: 'GSH 半減期 / 選択性',
      curveTitle: '0–48 時間標的占有率推移（標的タンパク質回転率考慮）',
      curveLegendIrrev: '不可逆共有',
      curveLegendRevCov: '可逆共有',
      curveLegendNonCov: '非共有結合',
      tableTitle: '6 種共有結合 / 可逆共有結合弾頭の反応性＆臨床先例比較',
      colWarhead: '弾頭タイプ',
      colMode: '結合様式',
      colKinactKi: 'k_inact / K_I',
      colGsh: 'GSH t½',
      colSelectivity: '選択性スコア',
      colPrecedent: '臨床先例',
      recommendedTag: '推奨バランス',
    },
    onTargetSafety: {
      title: 'オンターゲット安全性・ヒト臓器発現アトラス＆遺伝学エビデンス',
      subtitle: '8 主要臓器の発現分布、gnomAD pLI / GWAS 遺伝的因果証拠、および標的機序由来有害事象のモニタリング計画を解析（Pre-IND 第 8 節へ自動同期）',
      kpiGenetics: 'ヒト遺伝学的エビデンス',
      kpiPli: 'gnomAD LoF 制約 (pLI)',
      kpiOverallRisk: 'オンターゲット総合リスク',
      organAtlasTitle: '主要 8 臓器発現ヒートバー＆安全性フラグ',
      liabilitiesTitle: '標的機序由来有害事象（On-Target AE）＆臨床モニタリング計画',
      colOrgan: '対象臓器',
      colEvent: '機序由来リスク',
      colSeverity: '重要度',
      colMonitoring: '推奨モニタリング戦略',
    },
    mdTrajectory: {
      title: '100 ns 分子動力学（MD）結合安定性シミュレーション＆3D 軌跡再生',
      subtitle: '3D ビューポート上で 0–100 ns のリガンド揺らぎとポケット呼吸を再生し、RMSD 推移・MM-GBSA 結合自由エネルギー・残基相互作用持続率を可視化',
      playBtn: '100 ns 軌跡を再生',
      pauseBtn: '一時停止',
      resetBtn: '0 ns へ戻す',
      timeLabel: 'シミュレーション時刻',
      kpiMeanRmsd: '平均リガンド RMSD',
      kpiMaxRmsd: '最大 RMSD',
      kpiMmGbsa: '平均 MM-GBSA ΔG',
      kpiVerdict: '動力学安定性判定',
      rmsdChartTitle: 'リガンド RMSD (Å) 経時変化（< 2.0 Å で安定結合）',
      occupancyTitle: '主要ポケット残基の相互作用持続率（100 ns Occupancy %）',
    },
    briefingDeck: {
      openDeckBtn: '意思決定スライド',
      modalTitle: '経営会議 / Pre-IND 立案ブリーフィング（6 スライド）',
      prevBtn: '前へ',
      nextBtn: '次へ',
      exportMdBtn: 'Markdown 出力',
      printBtn: '印刷 / PDF 保存',
      closeBtn: '閉じる',
      slideLabels: [
        '01 標的・遺伝学',
        '02 構造・立体・FTO',
        '03 活性・安全・耐性',
        '04 製剤 BCS・プロセス',
        '05 PopPK・IND 予算',
        '06 Go/No-Go 判定',
      ],
    },
  },
  en: {
    covalentLab: {
      title: 'Covalent Warhead Kinetics (k_inact / K_I) & Reversible-Covalent Lab',
      subtitle: 'Quantifies non-covalent affinity K_I, inactivation rate k_inact, GSH half-life, and proteome selectivity across 6 medicinal warheads with 0–48h occupancy curves',
      warheadSelectLabel: 'Select Warhead',
      applySwapBtn: 'Swap Warhead onto Scaffold',
      swappedToast: 'Applied warhead swap to active structure',
      kpiKi: 'Non-Covalent Affinity (K_I)',
      kpiKinact: 'Inactivation Rate (k_inact)',
      kpiEfficiency: 'Covalent Efficiency (k_inact / K_I)',
      kpiGshSelectivity: 'GSH t½ / Selectivity',
      curveTitle: '0–48h Target Occupancy Kinetics (Accounting for Protein Resynthesis)',
      curveLegendIrrev: 'Irreversible',
      curveLegendRevCov: 'Reversible-Covalent',
      curveLegendNonCov: 'Non-Covalent',
      tableTitle: '6-Warhead Reactivity, Selectivity & Clinical Precedent Matrix',
      colWarhead: 'Warhead Class',
      colMode: 'Mode',
      colKinactKi: 'k_inact / K_I',
      colGsh: 'GSH t½',
      colSelectivity: 'Selectivity',
      colPrecedent: 'Clinical Precedent',
      recommendedTag: 'Balanced Pick',
    },
    onTargetSafety: {
      title: 'On-Target Safety, Organ Expression Atlas & Human Genetic Evidence',
      subtitle: 'Complements off-target screening with mechanism-based liability profiling: 8-organ expression heatbars, gnomAD pLI / GWAS causal genetics, and clinical biomarkers (auto-synced to Pre-IND Section 8)',
      kpiGenetics: 'Human Genetic Evidence',
      kpiPli: 'gnomAD LoF Intolerance (pLI)',
      kpiOverallRisk: 'On-Target Safety Tier',
      organAtlasTitle: '8-Organ Expression Distribution & Mechanism Safety Flags',
      liabilitiesTitle: 'Mechanism-Based Adverse Events (On-Target AE) & Monitoring Plan',
      colOrgan: 'Organ System',
      colEvent: 'Mechanism Liability',
      colSeverity: 'Risk Tier',
      colMonitoring: 'Preclinical / Clinical Monitoring',
    },
    mdTrajectory: {
      title: '100 ns Molecular Dynamics (MD) Stability & 3D Trajectory Playback',
      subtitle: 'Play/scrub 0–100 ns ligand thermal motion and pocket breathing directly in the 3D WebGL stage alongside RMSD drift, MM-GBSA ΔG, and residue H-bond occupancy',
      playBtn: 'Play 100 ns MD',
      pauseBtn: 'Pause MD',
      resetBtn: 'Reset 0 ns',
      timeLabel: 'Simulation Time',
      kpiMeanRmsd: 'Mean Ligand RMSD',
      kpiMaxRmsd: 'Peak RMSD',
      kpiMmGbsa: 'Mean MM-GBSA ΔG',
      kpiVerdict: 'MD Stability Verdict',
      rmsdChartTitle: 'Ligand Backbone RMSD (Å) vs Time (< 2.0 Å = Stable Complex)',
      occupancyTitle: 'Key Pocket Residue Interaction Occupancy (100 ns %)',
    },
    briefingDeck: {
      openDeckBtn: 'Executive Deck',
      modalTitle: 'Executive Go/No-Go Review Deck (6-Slide Briefing Mode)',
      prevBtn: 'Previous',
      nextBtn: 'Next',
      exportMdBtn: 'Export Deck (.md)',
      printBtn: 'Print / Save PDF',
      closeBtn: 'Close',
      slideLabels: [
        '01 Target & Genetics',
        '02 Structure & FTO',
        '03 Potency & Safety',
        '04 BCS & Process CMC',
        '05 PopPK & IND Gantt',
        '06 Go/No-Go Verdict',
      ],
    },
  },
};
