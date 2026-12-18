import type { Locale } from './types';

export interface V124LocaleBundle {
  gckCard: {
    title: string;
    subtitle: string;
    nonGckTitle: string;
    nonGckSubtitle: string;
    probeLabel: string;
    fastingZone: string;
    postprandialZone: string;
    curveTitle: string;
    wtLegend: string;
    compareTitle: string;
    colCandidate: string;
    colPhysChem: string;
    colMoaRank: string;
    colS05: string;
    colHill: string;
    col4mM: string;
    colDurability: string;
    colOutcome: string;
    addMk0941Btn: string;
    mk0941Added: string;
    kpiBestGdi: string;
    kpiFastSafety: string;
    kpiConcordance: string;
    kpiVetoCount: string;
    physChemBadge: string;
    moaBadge: string;
    driversTitle: string;
    insightBanner: string;
  };
  workspace: {
    moaCorrectedNote: string;
    physChemShort: string;
  };
  toc: {
    mechanismKinetics: string;
  };
}

export const V124_COPY: Record<Locale, V124LocaleBundle> = {
  zh: {
    gckCard: {
      title: '靶点机制药效与 GCK 葡萄糖依赖性变构动力学实验室（临床结局对齐）',
      subtitle:
        '突破纯理化（ESOL / Lipinski）排序盲区：基于 Hill 协同动力学量化低糖 3–5 mM 过激低血糖风险、高糖 12 mM 激活增益与 52 周持久疗效',
      nonGckTitle: '靶点机制药效（MoA）校正与理化排序偏差审计',
      nonGckSubtitle:
        '将靶点关键药理机制判据融入综合优先级排序，对比纯理化基线分与机制校正分',
      probeLabel: '实时血糖探针浓度',
      fastingZone: '空腹低糖警戒区 (3–5 mM)',
      postprandialZone: '餐后高糖窗口 (10–15 mM)',
      curveTitle: 'GCK 葡萄糖浓度–酶活 S 型曲线（1–20 mM）',
      wtLegend: '野生型 GCK (WT: S0.5 7.5 mM, nH 1.70)',
      compareTitle: '纯理化排序 vs 机制校正排序 vs 真实临床结局对照',
      colCandidate: '候选分子',
      colPhysChem: '纯理化排序',
      colMoaRank: '机制校正排序',
      colS05: 'S0.5 (mM)',
      colHill: 'Hill nH',
      col4mM: '4mM 过激倍数',
      colDurability: '预计持久度',
      colOutcome: '机制判据 / 真实临床结局',
      addMk0941Btn: '注入历史失败标杆 MK-0941 对照',
      mk0941Added: '已加入 MK-0941 对照',
      kpiBestGdi: '领跑分子葡萄糖依赖指数 (GDI)',
      kpiFastSafety: '领跑分子 4 mM 空腹低血糖风险',
      kpiConcordance: '机制校正 vs 临床结局一致性',
      kpiVetoCount: '低糖过激一票否决分子',
      physChemBadge: '纯理化',
      moaBadge: '机制校正',
      driversTitle: '当前选中分子的结构–动力学驱动因子',
      insightBanner:
        '为什么纯理化排序会把临床失败的 Piragliatin 排第一？因为 GKA 的成败不取决于溶解度或 Lipinski 0 违背，而取决于低糖 3–5 mM 时是否保持温和——全激活砜基锁会将 S0.5 压塌至 ~1 mM，导致空腹过度分泌胰岛素、低血糖及 30 周内 β 细胞衰竭。',
    },
    workspace: {
      moaCorrectedNote: '已启用靶点机制药效（MoA）校正排序',
      physChemShort: '理化基线',
    },
    toc: {
      mechanismKinetics: 'GCK 葡萄糖依赖动力学',
    },
  },
  ja: {
    gckCard: {
      title: '標的メカニズム薬効 ＆ GCK グルコース依存性アロステリック動力学ラボ',
      subtitle:
        '物性（ESOL/Lipinski）単独評価の盲点を解消：Hill 協同動力学により 3–5 mM 低糖域での過活性・低血糖リスクと 12 mM 食後活性化・52 週持続性を定量化',
      nonGckTitle: '標的メカニズム（MoA）補正 ＆ 物性ランキング乖離監査',
      nonGckSubtitle:
        '標的固有の薬理メカニズム基準を統合し、物性ベースライン順位と MoA 補正順位を比較します',
      probeLabel: '血糖プローブ濃度',
      fastingZone: '空腹低血糖警戒域 (3–5 mM)',
      postprandialZone: '食後高血糖域 (10–15 mM)',
      curveTitle: 'GCK グルコース濃度–酵素活性シグモイド曲線（1–20 mM）',
      wtLegend: '野生型 GCK (WT: S0.5 7.5 mM, nH 1.70)',
      compareTitle: '物性単独順位 vs メカニズム補正順位 vs 実臨床アウトカム比較',
      colCandidate: '候補分子',
      colPhysChem: '物性単独',
      colMoaRank: 'MoA 補正',
      colS05: 'S0.5 (mM)',
      colHill: 'Hill nH',
      col4mM: '4mM 過活性比',
      colDurability: '予測持続期間',
      colOutcome: 'メカニズム判定 / 実臨床アウトカム',
      addMk0941Btn: '歴史的失敗対照 MK-0941 を追加',
      mk0941Added: 'MK-0941 追加済み',
      kpiBestGdi: '首位候補グルコース依存指数 (GDI)',
      kpiFastSafety: '首位候補 4 mM 低血糖リスク',
      kpiConcordance: 'MoA 順位 vs 実臨床一致度',
      kpiVetoCount: '低糖過活性ペナルティ対象',
      physChemBadge: '物性単独',
      moaBadge: 'MoA 補正',
      driversTitle: '選択分子の構造–動力学ドライバー',
      insightBanner:
        '物性スコアだけでは臨床中止された Piragliatin が 1 位になる理由：GKA の成否は溶解度や Lipinski ではなく「グルコース依存性」で決まります。S0.5 を ~1 mM へ押し下げるフル活性化型は低糖 3–5 mM で過剰活性化し、低血糖と 30 週以内の効果減弱を招きます。',
    },
    workspace: {
      moaCorrectedNote: '標的メカニズム（MoA）補正ランキング有効',
      physChemShort: '物性基準',
    },
    toc: {
      mechanismKinetics: 'GCK グルコース依存動力学',
    },
  },
  en: {
    gckCard: {
      title: 'Target Mechanism Pharmacology & GCK Glucose-Dependence Kinetics Lab',
      subtitle:
        'Closes the PhysChem/Lipinski blind spot: models sigmoidal Hill allosteric kinetics to separate 3–5 mM low-glucose hypoglycemia liabilities from durable 52-week glucose-dependent activators',
      nonGckTitle: 'Target Mechanism-of-Action (MoA) Calibration & Ranking Audit',
      nonGckSubtitle:
        'Integrates target-class pharmacology rules into prioritization, contrasting raw PhysChem rank against MoA-calibrated translational rank',
      probeLabel: 'Live Glucose Probe',
      fastingZone: 'Hypoglycemia Risk Zone (3–5 mM)',
      postprandialZone: 'Postprandial Window (10–15 mM)',
      curveTitle: 'GCK Sigmoidal Glucose–Velocity Kinetics (1–20 mM)',
      wtLegend: 'Wild-Type GCK (WT: S0.5 7.5 mM, nH 1.70)',
      compareTitle: 'PhysChem-Only Rank vs MoA-Calibrated Rank vs Clinical Reality',
      colCandidate: 'Candidate',
      colPhysChem: 'PhysChem Only',
      colMoaRank: 'MoA Calibrated',
      colS05: 'S0.5 (mM)',
      colHill: 'Hill nH',
      col4mM: '4mM vs WT',
      colDurability: 'Est. Durability',
      colOutcome: 'Mechanism Gate / Real-World Clinical Outcome',
      addMk0941Btn: 'Add Historical Failure Benchmark (MK-0941)',
      mk0941Added: 'MK-0941 Added to Batch',
      kpiBestGdi: 'Top Lead Glucose-Dependence Index',
      kpiFastSafety: 'Top Lead 4 mM Hypoglycemia Risk',
      kpiConcordance: 'MoA vs Clinical Outcome Concordance',
      kpiVetoCount: 'Low-Glucose Hyper-Activation Vetoes',
      physChemBadge: 'PhysChem',
      moaBadge: 'MoA Calibrated',
      driversTitle: 'Structural–Kinetic Drivers (Active Candidate)',
      insightBanner:
        'Why PhysChem-only scoring falsely ranked failed Piragliatin #1: GKA clinical success is governed by glucose-dependent activation, not Lipinski rules. Full sulfone activators collapse S0.5 to ~1 mM, hyper-activating GCK at 3–5 mM fasting glucose to trigger hypoglycemia, β-cell stress, and 30-week efficacy loss.',
    },
    workspace: {
      moaCorrectedNote: 'Target Mechanism (MoA) Translational Scoring Active',
      physChemShort: 'PhysChem',
    },
    toc: {
      mechanismKinetics: 'GCK Glucose-Dependence',
    },
  },
};
