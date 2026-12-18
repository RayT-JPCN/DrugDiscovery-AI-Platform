import type { Locale } from './types';

export interface V123LocaleBundle {
  efficacy: {
    title: string;
    subtitle: string;
    doseLow: string;
    doseTarget: string;
    doseHigh: string;
    doseLabel: string;
    biomarkerToggle: string;
    kpiOrr: string;
    kpiOrrMetabolic: string;
    kpiOrrAntiviral: string;
    kpiDcr: string;
    kpiMedianTime: string;
    kpiMedianMetabolic: string;
    kpiMedianAntiviral: string;
    kpiAe: string;
    waterfallTitleOnc: string;
    waterfallTitleMet: string;
    waterfallTitleAnt: string;
    kmTitleOnc: string;
    kmTitleMet: string;
    kmTitleAnt: string;
    candLegend: string;
    socLegend: string;
    guidanceTitle: string;
  };
  commercial: {
    title: string;
    subtitle: string;
    regionUs: string;
    regionEu5: string;
    regionCn: string;
    priceLabel: string;
    shareLabel: string;
    launchLabel: string;
    kpiPeakSales: string;
    kpiCumRev: string;
    kpiLoeCliff: string;
    kpiPayerTier: string;
    chartTitle: string;
    preLoeLegend: string;
    postLoeLegend: string;
    guidanceTitle: string;
  };
  conformation: {
    title: string;
    subtitle: string;
    mediumWater: string;
    mediumMembrane: string;
    kpiDisplayTpsa: string;
    kpiDeltaTpsa: string;
    kpiChameleon: string;
    kpiStrain: string;
    imhbSectionTitle: string;
    noImhbText: string;
    strainSectionTitle: string;
    guidanceTitle: string;
    waterLabel: string;
    membraneLabel: string;
  };
  dashboardFilter: {
    searchPlaceholder: string;
    clearSearch: string;
    matchingCountPrefix: string;
    matchingCountSuffix: string;
    noMatchHint: string;
    resetFilterBtn: string;
  };
  toc: {
    efficacy: string;
    commercial: string;
    conformation: string;
  };
}

export const V123_COPY: Record<Locale, V123LocaleBundle> = {
  zh: {
    efficacy: {
      title: '虚拟患者队列临床疗效转化模拟器（Waterfall 瀑布图 & Kaplan-Meier）',
      subtitle: '基于游离血药浓度 IC90 覆盖率与治疗窗生成 N=40 虚拟临床队列，交互权衡剂量档位、生物标志物富集与 ≥3 级不良反应率',
      doseLow: '低剂量档 (0.5×)',
      doseTarget: '目标 RP2D (1.0×)',
      doseHigh: '高剂量档 (1.8×)',
      doseLabel: '剂量档位',
      biomarkerToggle: '伴随诊断生物标志物富集入组',
      kpiOrr: '客观缓解率 (ORR)',
      kpiOrrMetabolic: 'HbA1c 达标率 (≤-0.7%)',
      kpiOrrAntiviral: '病毒清除应答率',
      kpiDcr: '疾病控制率 (DCR)',
      kpiMedianTime: '中位 PFS / 风险比 HR',
      kpiMedianMetabolic: '中位疗效维持 / HR',
      kpiMedianAntiviral: '中位转阴恢复 / HR',
      kpiAe: '预计 ≥3 级不良反应',
      waterfallTitleOnc: 'RECIST 1.1 肿瘤退缩瀑布图（N=40，CR/PR/SD/PD）',
      waterfallTitleMet: '虚拟 T2DM 患者 ΔHbA1c (%) 降糖瀑布图（N=40）',
      waterfallTitleAnt: '第 5 天病毒载量下降 Δlog10 瀑布图（N=40）',
      kmTitleOnc: 'Kaplan-Meier 无进展生存期 (PFS) 对比标准疗法',
      kmTitleMet: '血糖达标持续时间曲线对比标准疗法 (SoC)',
      kmTitleAnt: '临床持续缓解时间曲线对比标准疗法 (SoC)',
      candLegend: '当前候选药',
      socLegend: '标准疗法 (SoC)',
      guidanceTitle: '临床转化与 Project Optimus 剂量优化建议',
    },
    commercial: {
      title: '全球商业化定价、医保准入与 10 年峰值销售 / LoE 专利悬崖模型',
      subtitle: '切换美国、欧盟五国与中国医保国谈（NRDL）市场，实时测算年净药价、峰值市占率与专利到期后 10 年净营收曲线',
      regionUs: '美国商业医保 (US)',
      regionEu5: '欧盟五国 (EU5 HTA)',
      regionCn: '中国医保国谈 (NRDL)',
      priceLabel: '年净治疗费用 (USD)',
      shareLabel: '目标峰值市占率',
      launchLabel: '预计获批上市年份',
      kpiPeakSales: '预测峰值销售额',
      kpiCumRev: '10 年累计净营收',
      kpiLoeCliff: '专利悬崖 / 次年跌幅',
      kpiPayerTier: '支付方准入分级',
      chartTitle: '上市后 10 年净营收爬坡与专利悬崖（LoE）侵蚀曲线 ($M)',
      preLoeLegend: '专利独占期内净营收',
      postLoeLegend: '专利到期 (LoE) 仿制药侵蚀',
      guidanceTitle: '市场准入、HEOR 与产品生命周期管理建议',
    },
    conformation: {
      title: '分子构象张力能、分子内氢键（IMHB）与变色龙渗透性实验室',
      subtitle: '切换水相（ε=78）与脂质双分子层膜环境（ε=4.8），量化分子内氢键极性屏蔽（eTPSA）与生物活性构象扭转张力能',
      mediumWater: '水相环境 (Water ε=78)',
      mediumMembrane: '脂膜环境 (CHCl3 ε=4.8)',
      kpiDisplayTpsa: '当前环境有效极性 (eTPSA)',
      kpiDeltaTpsa: 'IMHB 极性屏蔽幅度 (ΔTPSA)',
      kpiChameleon: '分子变色龙指数',
      kpiStrain: '生物活性构象张力能',
      imhbSectionTitle: '检测到的分子内氢键（IMHB）与极性屏蔽基序',
      noImhbText: '未检测到典型的 5/6 元环分子内氢键，分子在水相与脂膜中呈现近似刚性的暴露极性。',
      strainSectionTitle: '构象扭转张力驱动因子与结合熵罚拆解',
      guidanceTitle: '构象预组织与膜渗透性优化建议',
      waterLabel: '水相暴露 TPSA',
      membraneLabel: '膜相屏蔽 eTPSA',
    },
    dashboardFilter: {
      searchPlaceholder: '速筛预测模块（如 PROTAC、PK、FDA、IMHB、瀑布图、医保、DILI）...',
      clearSearch: '清除筛选',
      matchingCountPrefix: '匹配模块',
      matchingCountSuffix: '项',
      noMatchHint: '未找到与当前关键词匹配的分析模块，请尝试更短的关键词或清除筛选。',
      resetFilterBtn: '重置全部模块',
    },
    toc: {
      efficacy: '临床疗效瀑布图 / KM',
      commercial: '商业定价与 10 年营收',
      conformation: '构象张力与 IMHB',
    },
  },
  ja: {
    efficacy: {
      title: '仮想患者コホート臨床有効性シミュレーター（Waterfall & Kaplan-Meier）',
      subtitle: '遊離血漿 IC90 被覆率と治療域から N=40 仮想臨床コホートを生成し、用量段階・バイオマーカー濃縮・Grade ≥3 AE を即時比較',
      doseLow: '低用量 (0.5×)',
      doseTarget: '目標 RP2D (1.0×)',
      doseHigh: '高用量 (1.8×)',
      doseLabel: '用量段階',
      biomarkerToggle: 'バイオマーカー選抜組入れを有効化',
      kpiOrr: '客観的奏効率 (ORR)',
      kpiOrrMetabolic: 'HbA1c 達成率 (≤-0.7%)',
      kpiOrrAntiviral: 'ウイルス減少奏効率',
      kpiDcr: '病勢制御率 (DCR)',
      kpiMedianTime: '中央値 PFS / ハザード比 HR',
      kpiMedianMetabolic: '持続期間中央値 / HR',
      kpiMedianAntiviral: '回復期間中央値 / HR',
      kpiAe: '予測 Grade ≥3 有害事象',
      waterfallTitleOnc: 'RECIST 1.1 腫瘍縮小ウォーターフォール図（N=40）',
      waterfallTitleMet: '仮想 T2DM 患者 ΔHbA1c (%) ウォーターフォール図（N=40）',
      waterfallTitleAnt: 'Day-5 ウイルス量低下 Δlog10 ウォーターフォール図（N=40）',
      kmTitleOnc: 'Kaplan-Meier 無増悪生存期間 (PFS) 曲線 vs 標準治療',
      kmTitleMet: '血糖コントロール持続曲線 vs 標準治療 (SoC)',
      kmTitleAnt: '臨床症状回復曲線 vs 標準治療 (SoC)',
      candLegend: '開発候補品',
      socLegend: '標準治療 (SoC)',
      guidanceTitle: '臨床トランスレーション & Project Optimus 用量最適化助言',
    },
    commercial: {
      title: 'グローバル薬価・保険償還・10年ピーク売上 / LoE 特許崖モデル',
      subtitle: '米国・欧州5カ国・中国 NRDL 市場を切替え、年間正味薬価・ピークシェア・特許満了後の10年売上推移を試算',
      regionUs: '米国商業保険 (US)',
      regionEu5: '欧州5カ国 (EU5 HTA)',
      regionCn: '中国 NRDL 薬価交渉',
      priceLabel: '年間正味薬価 (USD)',
      shareLabel: 'ピーク市場シェア',
      launchLabel: '発売予定年',
      kpiPeakSales: '予測ピーク売上高',
      kpiCumRev: '10年累計正味売上',
      kpiLoeCliff: '特許崖 / 翌年減少幅',
      kpiPayerTier: '支払者アクセス区分',
      chartTitle: '発売後10年間の正味売上推移と特許満了（LoE）カーブ ($M)',
      preLoeLegend: '特許独占期間売上',
      postLoeLegend: '特許満了 (LoE) 後ジェネリック侵食',
      guidanceTitle: 'マーケットアクセス・HEOR・ライフサイクル管理助言',
    },
    conformation: {
      title: '配座ひずみエネルギー・分子内水素結合（IMHB）・カメレオン透過性ラボ',
      subtitle: '水相（ε=78）と脂質膜環境（ε=4.8）を切替え、IMHB による極性遮蔽（eTPSA）と活性配座ねじれ歪みを定量化',
      mediumWater: '水相環境 (Water ε=78)',
      mediumMembrane: '脂質膜環境 (CHCl3 ε=4.8)',
      kpiDisplayTpsa: '現在環境の有効極性 (eTPSA)',
      kpiDeltaTpsa: 'IMHB 極性遮蔽幅 (ΔTPSA)',
      kpiChameleon: '分子カメレオン指数',
      kpiStrain: '活性配座ひずみエネルギー',
      imhbSectionTitle: '検出された分子内水素結合（IMHB）・遮蔽モチーフ',
      noImhbText: '典型的な5/6員環 IMHB は検出されず、水相と膜相で極性表面積はほぼ変化しません。',
      strainSectionTitle: '配座ねじれ歪み要因とエントロピー罰則の内訳',
      guidanceTitle: '配座プリオーガニゼーション & 膜透過性最適化助言',
      waterLabel: '水相露出 TPSA',
      membraneLabel: '膜相遮蔽 eTPSA',
    },
    dashboardFilter: {
      searchPlaceholder: 'モジュールを即時検索（PROTAC, PK, FDA, IMHB, 売上, DILI など）...',
      clearSearch: '検索クリア',
      matchingCountPrefix: '該当モジュール',
      matchingCountSuffix: '件',
      noMatchHint: '該当するモジュールがありません。キーワードを短くするかフィルタを解除してください。',
      resetFilterBtn: 'すべて表示',
    },
    toc: {
      efficacy: '臨床有効性 Waterfall / KM',
      commercial: '薬価・10年売上モデル',
      conformation: '配座ひずみ & IMHB',
    },
  },
  en: {
    efficacy: {
      title: 'Virtual Patient Cohort Clinical Efficacy Simulator (Waterfall & Kaplan-Meier)',
      subtitle: 'Simulates an N=40 virtual clinical cohort from free IC90 coverage & therapeutic index to trade off dose tiers, biomarker enrichment, and Grade ≥3 AE rate',
      doseLow: 'Low Dose (0.5×)',
      doseTarget: 'Target RP2D (1.0×)',
      doseHigh: 'High Dose (1.8×)',
      doseLabel: 'Dose Tier',
      biomarkerToggle: 'Biomarker-Enriched Enrollment (CDx)',
      kpiOrr: 'Objective Response (ORR)',
      kpiOrrMetabolic: 'HbA1c Responder (≤-0.7%)',
      kpiOrrAntiviral: 'Viral Responder Rate',
      kpiDcr: 'Disease Control (DCR)',
      kpiMedianTime: 'Median PFS / Hazard Ratio',
      kpiMedianMetabolic: 'Median Durability / HR',
      kpiMedianAntiviral: 'Median Recovery / HR',
      kpiAe: 'Projected Grade ≥3 AE',
      waterfallTitleOnc: 'RECIST 1.1 Tumor Shrinkage Waterfall (N=40, CR/PR/SD/PD)',
      waterfallTitleMet: 'Virtual T2DM Cohort ΔHbA1c (%) Waterfall (N=40)',
      waterfallTitleAnt: 'Day-5 Viral Load Drop Δlog10 Waterfall (N=40)',
      kmTitleOnc: 'Kaplan-Meier Progression-Free Survival (PFS) vs Standard of Care',
      kmTitleMet: 'Glycemic Target Durability Curve vs Standard of Care (SoC)',
      kmTitleAnt: 'Sustained Clinical Recovery Curve vs Standard of Care (SoC)',
      candLegend: 'Lead Candidate',
      socLegend: 'Standard of Care (SoC)',
      guidanceTitle: 'Translational Efficacy & FDA Project Optimus Guidance',
    },
    commercial: {
      title: 'Global Market Access, Net Pricing & 10-Year Peak Sales / LoE Revenue Model',
      subtitle: 'Switch US Commercial, EU5 HTA, and China NRDL markets to project peak sales, payer access tier, and 10-year revenue ramp through patent cliff (LoE)',
      regionUs: 'US Commercial',
      regionEu5: 'EU5 HTA',
      regionCn: 'China NRDL',
      priceLabel: 'Annual Net Price (USD)',
      shareLabel: 'Target Peak Share',
      launchLabel: 'Expected Launch Year',
      kpiPeakSales: 'Projected Peak Sales',
      kpiCumRev: '10-Yr Cumulative Net Rev',
      kpiLoeCliff: 'Patent Cliff / Yr+1 Drop',
      kpiPayerTier: 'Payer Access Tier',
      chartTitle: '10-Year Commercial Net Revenue Ramp & LoE Generic Erosion ($M)',
      preLoeLegend: 'Exclusivity Period Net Revenue',
      postLoeLegend: 'Post-LoE Generic Erosion',
      guidanceTitle: 'Market Access, HEOR & Lifecycle Management Guidance',
    },
    conformation: {
      title: '3D Conformational Strain Energy, IMHB & Chameleonic Permeability Lab',
      subtitle: 'Toggle aqueous (ε=78) vs lipid membrane (ε=4.8) dielectric media to quantify intramolecular H-bond shielding (eTPSA) and bioactive torsional strain',
      mediumWater: 'Aqueous (Water ε=78)',
      mediumMembrane: 'Membrane (CHCl3 ε=4.8)',
      kpiDisplayTpsa: 'Active Effective Polarity (eTPSA)',
      kpiDeltaTpsa: 'IMHB Polar Shielding (ΔTPSA)',
      kpiChameleon: 'Chameleonicity Index',
      kpiStrain: 'Bioactive Torsional Strain',
      imhbSectionTitle: 'Detected Intramolecular H-Bond (IMHB) & Shielding Motifs',
      noImhbText: 'No classic 5-/6-membered IMHB ring detected; exposed polarity remains nearly invariant across water and lipid membranes.',
      strainSectionTitle: 'Conformational Strain Drivers & Entropy Penalty Breakdown',
      guidanceTitle: 'Pre-Organization & Membrane Permeability Guidance',
      waterLabel: 'Water Exposed TPSA',
      membraneLabel: 'Membrane Shielded eTPSA',
    },
    dashboardFilter: {
      searchPlaceholder: 'Quick-filter cards (e.g. PROTAC, PK, FDA, IMHB, Waterfall, Pricing, DILI)...',
      clearSearch: 'Clear',
      matchingCountPrefix: 'Matching cards',
      matchingCountSuffix: '',
      noMatchHint: 'No analysis modules match your keyword. Try a shorter term or reset filters.',
      resetFilterBtn: 'Show All Modules',
    },
    toc: {
      efficacy: 'Efficacy Waterfall / KM',
      commercial: 'Pricing & 10-Yr Revenue',
      conformation: 'Strain & IMHB Lab',
    },
  },
};
