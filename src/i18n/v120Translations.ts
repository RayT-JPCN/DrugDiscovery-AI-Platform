import type { Locale } from './types';

export interface V120CopyBundle {
  pbpk: {
    title: string;
    subtitle: string;
    kpiCnsMpo: string;
    kpiKpuuBrain: string;
    kpiVss: string;
    kpiPhospho: string;
    cnsMpoBreakdownTitle: string;
    organTableTitle: string;
    colOrgan: string;
    colKp: string;
    colKpuu: string;
    colCuMax: string;
    colCoverage: string;
    colPhospho: string;
    colNote: string;
    curveTitle: string;
    curveHint: string;
    plasmaLegend: string;
    organLegend: string;
    takeawaysTitle: string;
  };
  ichM7: {
    title: string;
    subtitle: string;
    kpiCpca: string;
    kpiAi: string;
    kpiLimitPpm: string;
    kpiVerdict: string;
    verdictLow: string;
    verdictControl: string;
    verdictStrict: string;
    sitesTitle: string;
    noSitesMsg: string;
    purgeTableTitle: string;
    colImpurity: string;
    colClass: string;
    colOrigin: string;
    colReqPurge: string;
    colCalcPurge: string;
    colControlOpt: string;
    colStatus: string;
    controlsTitle: string;
  };
  dili: {
    title: string;
    subtitle: string;
    kpiRuleOfTwo: string;
    rulePos: string;
    ruleNeg: string;
    kpiBurden: string;
    kpiBsep: string;
    kpiIdiliScore: string;
    quadrantTitle: string;
    quadrantHint: string;
    alertsTitle: string;
    noAlertsMsg: string;
    colMotif: string;
    colSpecies: string;
    colTrap: string;
    colDetox: string;
    planTitle: string;
  };
  roleFocus: {
    label: string;
    all: string;
    medchem: string;
    dmpk: string;
    cmc: string;
    clinical: string;
    focusedBannerPrefix: string;
    resetToAll: string;
  };
}

export const V120_COPY: Record<Locale, V120CopyBundle> = {
  zh: {
    pbpk: {
      title: '多器官 PBPK 组织分布（Kp / Kp,uu）与 CNS-MPO 透脑模拟器',
      subtitle: '基于 Rodgers-Rowland 机理估算 6 大器官组织分配系数、辉瑞 CNS-MPO 评分与 24h 靶器官游离浓度覆盖曲线',
      kpiCnsMpo: '辉瑞 CNS-MPO 评分',
      kpiKpuuBrain: '脑游离分配比 Kp,uu',
      kpiVss: '预测稳态分布容积 Vss',
      kpiPhospho: '溶酶体磷脂沉积风险',
      cnsMpoBreakdownTitle: 'CNS-MPO 六维理化分量（总分 6.0，≥4.0 优选透脑）',
      organTableTitle: '6 大核心器官组织分配矩阵（点击下方器官按钮切换 24h 暴露曲线）',
      colOrgan: '器官 / 组织',
      colKp: '总分配 Kp',
      colKpuu: '游离比 Kp,uu',
      colCuMax: '组织峰浓度 Cu,max',
      colCoverage: '24h 覆盖 (IC50 / IC90)',
      colPhospho: '磷脂沉积',
      colNote: 'PBPK 转化解读',
      curveTitle: '24h 血浆 vs 选定器官游离药物浓度曲线（nM）',
      curveHint: '虚线为靶点 IC50（琥珀色）与 IC90（翠绿色）有效覆盖阈值，点击器官切换观察靶器官真实游离暴露。',
      plasmaLegend: '血浆游离 Cu',
      organLegend: '器官游离 Cu',
      takeawaysTitle: 'PBPK 组织分布与暴露转化要点',
    },
    ichM7: {
      title: 'ICH M7 致突变杂质与亚硝胺（NDSRI / CPCA）合规限度实验室',
      subtitle: '自动扫描可亚硝化胺类位点，按 FDA/EMA CPCA 1–5 级效力换算每日可接受摄入量（AI）与原料药 ppm 控制限度',
      kpiCpca: 'FDA/EMA CPCA 分级',
      kpiAi: '每日可接受摄入量 AI',
      kpiLimitPpm: '原料药控制限度 (ppm)',
      kpiVerdict: 'ICH M7 合规判定',
      verdictLow: '标准 TTC 低风险',
      verdictControl: '需建立工艺/辅料控制',
      verdictStrict: '高危 NDSRI 强制放行检测',
      sitesTitle: '结构扫描检出的亚硝化 / 基因毒风险位点',
      noSitesMsg: '当前分子结构未检出高危仲胺/苯胺等直接亚硝化位点，可按 ICH M7 标准 TTC（1.5 µg/day）管理。',
      purgeTableTitle: 'ICH M7 Class 1–5 工艺杂质清除因子（Purge Factor）矩阵',
      colImpurity: '潜在致突变杂质 / NDSRI',
      colClass: 'ICH M7 分类',
      colOrigin: '来源环节',
      colReqPurge: '所需清除倍数',
      colCalcPurge: '预计工艺清除',
      colControlOpt: '推荐控制策略',
      colStatus: '放行状态',
      controlsTitle: 'CMC 亚硝酸盐控制与 IND 3.2.S.3.2 申报建议',
    },
    dili: {
      title: '反应代谢物（GSH 捕获）与特异质肝损伤（DILI-Sim / BSEP）风险矩阵',
      subtitle: '联动化学结构生物活化警示、人体日剂量负荷（FDA Rule-of-Two）与胆汁酸转运体 BSEP 抑制，预警临床 iDILI 风险',
      kpiRuleOfTwo: 'FDA Rule-of-Two 象限',
      rulePos: '触发高危（≥100mg 且 cLogP≥3）',
      ruleNeg: '未触发高危象限',
      kpiBurden: '日均共价结合负荷',
      kpiBsep: 'BSEP 胆汁酸转运体 IC50',
      kpiIdiliScore: '特异质肝毒 iDILI 综合评分',
      quadrantTitle: 'DILI-Sim 二维风险象限图（cLogP vs 日剂量 mg/day）',
      quadrantHint: '右上红区为 FDA Chen Rule-of-Two 高危区（日剂量 ≥100 mg 且 cLogP ≥3.0），图中标注经典上市/撤市对照药物。',
      alertsTitle: '生物活化（Bioactivation）结构警示与脱毒改构建议',
      noAlertsMsg: '未检出经典呋喃/噻吩/苯胺醌亚胺/硝基等高危生物活化警示，化学脱毒背景洁净。',
      colMotif: '风险基团',
      colSpecies: '潜在活性代谢物',
      colTrap: '推荐捕获试剂',
      colDetox: '药化结构脱毒建议',
      planTitle: '临床前 GSH/KCN 捕获与肝细胞安全验证方案',
    },
    roleFocus: {
      label: '岗位聚焦视图',
      all: '全部全景',
      medchem: '药化与 SAR',
      dmpk: 'DMPK 与毒理',
      cmc: 'CMC 与专利',
      clinical: '临床与商业',
      focusedBannerPrefix: '当前已切换为单领域聚焦视图，已隐藏非当前岗位模块以减轻长页面滚动',
      resetToAll: '恢复全部全景',
    },
  },
  ja: {
    pbpk: {
      title: '多臓器 PBPK 組織分布（Kp / Kp,uu）＆ CNS-MPO 脳移行シミュレーター',
      subtitle: 'Rodgers-Rowland 機構に基づく 6 臓器分配係数、Pfizer CNS-MPO スコア、24h 標的臓器非結合型濃度推移を算出',
      kpiCnsMpo: 'Pfizer CNS-MPO スコア',
      kpiKpuuBrain: '脳非結合分配比 Kp,uu',
      kpiVss: '予測分布容積 Vss',
      kpiPhospho: 'リン脂質症リスク',
      cnsMpoBreakdownTitle: 'CNS-MPO 6要素内訳（満点 6.0、≥4.0 で良好な中枢移行）',
      organTableTitle: '6主要臓器 組織分配マトリクス（臓器選択で 24h 曝露曲線を切替）',
      colOrgan: '臓器 / 組織',
      colKp: '総分配 Kp',
      colKpuu: '非結合比 Kp,uu',
      colCuMax: '臓器最高濃度 Cu,max',
      colCoverage: '24h 被覆 (IC50 / IC90)',
      colPhospho: 'リン脂質症',
      colNote: 'PBPK 解釈',
      curveTitle: '24h 血漿 vs 選択臓器 非結合型薬物濃度曲線（nM）',
      curveHint: '破線は IC50（橙）および IC90（緑）閾値。臓器を切り替えて標的組織での実質曝露を確認できます。',
      plasmaLegend: '血漿非結合 Cu',
      organLegend: '臓器非結合 Cu',
      takeawaysTitle: 'PBPK 組織分布トランスレーショナル要点',
    },
    ichM7: {
      title: 'ICH M7 変異原性不純物＆ニトロソアミン（NDSRI / CPCA）規格ラボ',
      subtitle: 'アミン構造を自動検出し FDA/EMA CPCA 1–5 区分から許容摂取量 (AI) と原薬 ppm 規格値・パージ係数を算出',
      kpiCpca: 'FDA/EMA CPCA 区分',
      kpiAi: '1日許容摂取量 AI',
      kpiLimitPpm: '原薬規格限度 (ppm)',
      kpiVerdict: 'ICH M7 適合判定',
      verdictLow: '標準 TTC 低リスク',
      verdictControl: '工程・添加剤管理が必要',
      verdictStrict: '高リスク NDSRI 出荷試験必須',
      sitesTitle: '構造スキャンで検出されたニトロソ化・遺伝毒性部位',
      noSitesMsg: '直接ニトロソ化を受ける高リスク二級アミン等は検出されませんでした（標準 TTC 1.5 µg/day 適用可）。',
      purgeTableTitle: 'ICH M7 Class 1–5 不純物パージ係数（Purge Factor）評価表',
      colImpurity: '潜在不純物 / NDSRI',
      colClass: 'ICH M7 分類',
      colOrigin: '由来工程',
      colReqPurge: '必要パージ倍率',
      colCalcPurge: '予測パージ倍率',
      colControlOpt: '推奨管理オプション',
      colStatus: '判定',
      controlsTitle: 'CMC 亜硝酸塩管理＆ Module 3.2.S.3.2 推奨事項',
    },
    dili: {
      title: '反応性代謝物（GSH トラップ）＆特異体質性肝障害（DILI-Sim / BSEP）マトリクス',
      subtitle: '代謝活性化アラート・予測1日用量（FDA Rule-of-Two）・BSEP 阻害を統合し臨床 iDILI リスクを早期予測',
      kpiRuleOfTwo: 'FDA Rule-of-Two 領域',
      rulePos: '高リスク該当（≥100mg かつ cLogP≥3）',
      ruleNeg: '高リスク領域外',
      kpiBurden: '1日共有結合負荷量',
      kpiBsep: 'BSEP 阻害 IC50',
      kpiIdiliScore: 'iDILI 総合リスクスコア',
      quadrantTitle: 'DILI-Sim 2次元リスク象限図（cLogP vs 1日用量 mg）',
      quadrantHint: '右上赤領域は FDA Rule-of-Two 高リスク帯。代表的既承認・撤退薬との相対位置を表示します。',
      alertsTitle: '代謝活性化（Bioactivation）アラートと構造脱毒案',
      noAlertsMsg: 'フラン・チオフェン・アニリン等の高リスク代謝活性化アラートは検出されませんでした。',
      colMotif: 'リスク構造',
      colSpecies: '想定反応性代謝物',
      colTrap: '推奨トラップ試薬',
      colDetox: 'メディシナルケミストリー改善案',
      planTitle: '前臨床 GSH/KCN トラップ＆肝安全性試験プラン',
    },
    roleFocus: {
      label: '職種フォーカス表示',
      all: '全体パノラマ',
      medchem: '創薬化学・SAR',
      dmpk: 'DMPK・毒性',
      cmc: 'CMC・特許',
      clinical: '臨床・事業評価',
      focusedBannerPrefix: '選択した専門領域のモジュールのみを表示し、縦スクロール負荷を軽減しています',
      resetToAll: '全モジュール表示へ戻す',
    },
  },
  en: {
    pbpk: {
      title: 'Multi-Organ PBPK Tissue Partitioning (Kp / Kp,uu) & CNS-MPO Lab',
      subtitle: 'Rodgers-Rowland 6-organ tissue partitioning, Pfizer 6-component CNS-MPO score, and 24h unbound plasma vs target-organ exposure curve',
      kpiCnsMpo: 'Pfizer CNS-MPO Score',
      kpiKpuuBrain: 'Brain Unbound Kp,uu',
      kpiVss: 'Predicted Human Vss',
      kpiPhospho: 'Phospholipidosis Risk',
      cnsMpoBreakdownTitle: 'CNS-MPO 6-Component Desirability (Max 6.0; ≥4.0 Favors CNS)',
      organTableTitle: '6-Organ Tissue Partitioning Matrix (Select an organ below to inspect 24h Cu curve)',
      colOrgan: 'Organ / Tissue',
      colKp: 'Total Kp',
      colKpuu: 'Unbound Kp,uu',
      colCuMax: 'Tissue Cu,max',
      colCoverage: '24h Coverage (IC50 / IC90)',
      colPhospho: 'Phospholipidosis',
      colNote: 'PBPK Translational Note',
      curveTitle: '24h Plasma vs Selected Organ Unbound Concentration (nM)',
      curveHint: 'Dashed lines mark target IC50 (amber) and IC90 (emerald). Switch organs to verify true unbound target-tissue coverage.',
      plasmaLegend: 'Plasma Cu',
      organLegend: 'Organ Cu',
      takeawaysTitle: 'PBPK Tissue Distribution & Coverage Takeaways',
    },
    ichM7: {
      title: 'ICH M7 Mutagenic Impurity & Nitrosamine (NDSRI / CPCA) Compliance Lab',
      subtitle: 'Scans vulnerable amine/mutagenic motifs, applies FDA/EMA CPCA Categories 1–5 to derive AI (ng/day), API ppm spec limits, and purge factors',
      kpiCpca: 'FDA/EMA CPCA Category',
      kpiAi: 'Acceptable Intake (AI)',
      kpiLimitPpm: 'API Spec Limit (ppm)',
      kpiVerdict: 'ICH M7 Compliance Verdict',
      verdictLow: 'Low Risk (Standard TTC)',
      verdictControl: 'Process / Excipient Control Plan',
      verdictStrict: 'Strict NDSRI Release Testing',
      sitesTitle: 'Detected Nitrosation & Genotoxic Structural Sites',
      noSitesMsg: 'No high-risk secondary amine or free aniline motifs detected; manage under standard ICH M7 TTC (1500 ng/day).',
      purgeTableTitle: 'ICH M7 Class 1–5 Impurity Purge Factor Assessment',
      colImpurity: 'Potential Impurity / NDSRI',
      colClass: 'ICH M7 Class',
      colOrigin: 'Process Origin',
      colReqPurge: 'Required Purge',
      colCalcPurge: 'Calc. Purge',
      colControlOpt: 'Control Option',
      colStatus: 'Status',
      controlsTitle: 'CMC Nitrite Control & Module 3.2.S.3.2 Recommendations',
    },
    dili: {
      title: 'Reactive Metabolite (GSH Trapping) & Idiosyncratic DILI (DILI-Sim / BSEP) Matrix',
      subtitle: 'Combines bioactivation structural alerts, human daily dose burden (FDA Rule-of-Two), and BSEP inhibition to flag clinical iDILI risk early',
      kpiRuleOfTwo: 'FDA Rule-of-Two Quadrant',
      rulePos: 'Triggered (≥100 mg & cLogP ≥3)',
      ruleNeg: 'Outside High-Risk Quadrant',
      kpiBurden: 'Daily Covalent Burden',
      kpiBsep: 'BSEP Transporter IC50',
      kpiIdiliScore: 'Composite iDILI Risk Score',
      quadrantTitle: 'DILI-Sim 2D Quadrant Plot (cLogP vs Daily Dose mg/day)',
      quadrantHint: 'Shaded top-right zone marks FDA Rule-of-Two (Daily Dose ≥100 mg & cLogP ≥3.0) with clinical withdrawn/safe drug benchmarks.',
      alertsTitle: 'Bioactivation Structural Alerts & MedChem Detox Swaps',
      noAlertsMsg: 'No high-severity furan, thiophene, aniline quinoneimine, or nitro bioactivation alerts detected.',
      colMotif: 'Alert Motif',
      colSpecies: 'Reactive Species',
      colTrap: 'Trapping Agent',
      colDetox: 'MedChem Detox Strategy',
      planTitle: 'Preclinical GSH/KCN Trapping & Hepatotoxicity Assay Plan',
    },
    roleFocus: {
      label: 'Role Focus View',
      all: 'All Modules',
      medchem: 'MedChem & SAR',
      dmpk: 'DMPK & Safety',
      cmc: 'CMC & Patent',
      clinical: 'Clinical & BD',
      focusedBannerPrefix: 'Focused on your selected discipline to streamline review and eliminate long scrolling',
      resetToAll: 'Show All Modules',
    },
  },
};
