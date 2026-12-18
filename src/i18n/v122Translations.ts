import type { Locale } from './types';

export interface V122CopyBundle {
  modality: {
    title: string;
    subtitle: string;
    tabProtac: string;
    tabAdc: string;
    e3Label: string;
    linkerLabel: string;
    linkerLenLabel: string;
    darLabel: string;
    adcLinkerLabel: string;
    kpiAbbvieMps: string;
    kpiOralBand: string;
    kpiAlpha: string;
    kpiDc50: string;
    bro5Title: string;
    kpiHic: string;
    kpiBystander: string;
    kpiStability: string;
    kpiVerdict: string;
    notesTitle: string;
  };
  steadyPk: {
    title: string;
    subtitle: string;
    regimenLabel: string;
    routeLabel: string;
    loadingToggle: string;
    missedDoseToggle: string;
    kpiCss: string;
    kpiPeakTrough: string;
    kpiIc90Cov: string;
    kpiTimeToSs: string;
    curveTitle: string;
    baselineLegend: string;
    activeLegend: string;
    guidanceTitle: string;
  };
  regulatory: {
    title: string;
    subtitle: string;
    kpiPositioning: string;
    kpiPatentCliff: string;
    kpiTimeSaved: string;
    kpiPathwaysHigh: string;
    compTableTitle: string;
    colDrug: string;
    colSponsor: string;
    colStage: string;
    colCliff: string;
    colLimitation: string;
    pathwayTitle: string;
    edgesTitle: string;
  };
  sarAndArchive: {
    title: string;
    subtitle: string;
    metricLabel: string;
    metricComposite: string;
    metricLogs: string;
    metricTox: string;
    kpiPairs: string;
    kpiSharpCliffs: string;
    kpiMeanSim: string;
    kpiTopSali: string;
    matrixTitle: string;
    colPair: string;
    colTanimoto: string;
    colDelta: string;
    colSali: string;
    colDriver: string;
    emptyMsg: string;
    exportSessionBtn: string;
    importSessionBtn: string;
    exportSuccess: string;
    importSuccessPrefix: string;
  };
  toc: {
    modality: string;
    steadyPk: string;
    regulatory: string;
    sarCliff: string;
  };
}

export const V122_COPY: Record<Locale, V122CopyBundle> = {
  zh: {
    modality: {
      title: '前沿新分子形态实验室（bRo5 PROTAC 降解剂 & ADC 毒素载荷）',
      subtitle: '一键切换 PROTAC 三元复合物（AbbVie MPS / bRo5 口服吸收）与 ADC 载荷（DAR / HIC 聚集 / 旁观者效应）评估',
      tabProtac: 'PROTAC 双功能降解剂',
      tabAdc: 'ADC 毒素载荷 / 连接子',
      e3Label: 'E3 连接酶配体',
      linkerLabel: '连接子骨架类型',
      linkerLenLabel: '连接子原子长度',
      darLabel: '载药比 (DAR)',
      adcLinkerLabel: 'ADC 连接子化学',
      kpiAbbvieMps: 'AbbVie bRo5 MPS 评分',
      kpiOralBand: 'bRo5 口服成药分级',
      kpiAlpha: '三元复合物协同系数 α',
      kpiDc50: '预测降解活性 DC50 / Dmax',
      bro5Title: '嵌合体 Beyond-Rule-of-5 (bRo5) 五维理化边界校验',
      kpiHic: 'HIC 疏水聚集指数',
      kpiBystander: '旁观者效应渗透评分',
      kpiStability: '人体血浆稳定性 t1/2',
      kpiVerdict: 'ADC 成药综合判定',
      notesTitle: '新分子形态药化设计与成药优化建议',
    },
    steadyPk: {
      title: '多剂量稳态 PK 与临床给药方案模拟器（QD / BID / 负荷剂量 / 漏服）',
      subtitle: '模拟 7–14 天连续给药血药浓度叠加曲线，实时测算稳态蓄积、峰谷比、Time > IC90 覆盖率与漏服容忍度',
      regimenLabel: '给药频次',
      routeLabel: '给药途径',
      loadingToggle: '首日 2× 负荷剂量',
      missedDoseToggle: '模拟第 4 天漏服一次',
      kpiCss: '稳态峰/谷浓度 (Css)',
      kpiPeakTrough: '稳态峰谷比 / 蓄积 R',
      kpiIc90Cov: '稳态 Time > IC90 覆盖',
      kpiTimeToSs: '达稳态时间 / 半衰期',
      curveTitle: '多日连续给药游离血药浓度曲线 (nM) 与 IC90 / IC50 靶点窗',
      baselineLegend: '标准连续给药基线',
      activeLegend: '当前方案（含漏服/负荷）',
      guidanceTitle: '临床给药方案与依从性策略建议',
    },
    regulatory: {
      title: '全球靶点竞争格局与 FDA / NMPA / EMA 加速审评通道匹配',
      subtitle: '对标全球已上市与临床后期竞品及专利悬崖窗口，智能评估中美欧加速审评资格与上市周期缩减',
      kpiPositioning: '管线差异化定位',
      kpiPatentCliff: '首波标杆专利悬崖',
      kpiTimeSaved: '预计注册审评缩减',
      kpiPathwaysHigh: '高匹配加速通道数',
      compTableTitle: '同靶点全球临床/上市标杆竞争格局',
      colDrug: '标杆药物',
      colSponsor: '研发药企',
      colStage: '临床阶段',
      colCliff: '专利悬崖',
      colLimitation: '现有短板与突破口',
      pathwayTitle: 'FDA / NMPA / EMA 加速审评资格匹配矩阵',
      edgesTitle: '当前先导分子核心临床差异化优势',
    },
    sarAndArchive: {
      title: '批次构效关系悬崖（SAR Activity Cliff / SALI）分析矩阵',
      subtitle: '自动两两计算 Morgan 指纹 Tanimoto 相似度与关键性质跃变（SALI 指数），快速定位高敏感药化改造位点',
      metricLabel: '性质跃变维度',
      metricComposite: '综合成药评分 (MPO)',
      metricLogs: '水溶性 (ESOL LogS)',
      metricTox: 'Tox21 综合毒性 (%)',
      kpiPairs: '分析分子对总数',
      kpiSharpCliffs: '显著活性悬崖对',
      kpiMeanSim: '批次平均结构相似度',
      kpiTopSali: '最高 SALI 悬崖指数',
      matrixTitle: 'Top 构效关系悬崖分子对与理化驱动因子',
      colPair: '对比分子对',
      colTanimoto: 'Tanimoto 相似度',
      colDelta: '性质差值 |ΔP|',
      colSali: 'SALI 指数',
      colDriver: '关键结构/理化驱动',
      emptyMsg: '当前批次至少需要 2 个候选分子才能计算两两构效悬崖（SALI）矩阵。',
      exportSessionBtn: '导出会话 JSON',
      importSessionBtn: '导入恢复快照',
      exportSuccess: '已导出完整研究会话 JSON 快照，可用于离线归档或跨设备恢复。',
      importSuccessPrefix: '已成功恢复研究快照：',
    },
    toc: {
      modality: 'PROTAC / ADC',
      steadyPk: '多剂量稳态 PK',
      regulatory: '全球竞争与注册',
      sarCliff: 'SAR 活性悬崖',
    },
  },
  ja: {
    modality: {
      title: '次世代モダリティ設計ラボ（bRo5 PROTAC 分解薬 & ADC ペイロード）',
      subtitle: 'PROTAC 三者複合体（AbbVie MPS / bRo5 経口吸収）と ADC リンカー・ペイロード（DAR / HIC 凝集 / バイスタンダー効果）を切替評価',
      tabProtac: 'PROTAC 標的分解薬',
      tabAdc: 'ADC ペイロード / リンカー',
      e3Label: 'E3 リガーゼリガンド',
      linkerLabel: 'リンカー骨格タイプ',
      linkerLenLabel: 'リンカー原子長',
      darLabel: '薬物抗体比 (DAR)',
      adcLinkerLabel: 'ADC リンカー化学',
      kpiAbbvieMps: 'AbbVie bRo5 MPS スコア',
      kpiOralBand: 'bRo5 経口吸収判定',
      kpiAlpha: '三者複合体協同性 α',
      kpiDc50: '予測分解活性 DC50 / Dmax',
      bro5Title: 'キメラ Beyond-Rule-of-5 (bRo5) 5次元物性チェック',
      kpiHic: 'HIC 疎水凝集指数',
      kpiBystander: 'バイスタンダー透過スコア',
      kpiStability: 'ヒト血漿安定性 t1/2',
      kpiVerdict: 'ADC 開発適合性判定',
      notesTitle: '次世代モダリティ創薬化学・最適化ガイド',
    },
    steadyPk: {
      title: '反復投与定常状態 PK・用法シミュレーター（QD / BID / 負荷投与 / 飲み忘れ）',
      subtitle: '7〜14日間の連続投与血中濃度推移を算出し、蓄積係数・峰谷比・Time > IC90 被覆率・飲み忘れ回復を検証',
      regimenLabel: '投与頻度',
      routeLabel: '投与経路',
      loadingToggle: '初日 2× 負荷投与',
      missedDoseToggle: 'Day 4 の1回飲み忘れ再現',
      kpiCss: '定常状態峰/谷濃度 (Css)',
      kpiPeakTrough: '峰谷比 / 蓄積係数 R',
      kpiIc90Cov: '定常 Time > IC90 被覆率',
      kpiTimeToSs: '定常到達日数 / 半減期',
      curveTitle: '反復投与遊離血漿濃度推移 (nM) と IC90 / IC50 ターゲット域',
      baselineLegend: '標準連続投与ベースライン',
      activeLegend: '選択レジメン（負荷/飲み忘れ反映）',
      guidanceTitle: '臨床投与レジメン・アドヒアランス提言',
    },
    regulatory: {
      title: 'グローバル競合環境 & FDA / NMPA / EMA 迅速審査パスウェイ適合',
      subtitle: '同一標的の承認薬・後期開発品と特許クリフを比較し、日米欧中の迅速審査要件と短縮期間を算出',
      kpiPositioning: '差別化ポジショニング',
      kpiPatentCliff: '主要競合特許クリフ',
      kpiTimeSaved: '推定審査期間短縮',
      kpiPathwaysHigh: '高適合迅速パスウェイ数',
      compTableTitle: 'グローバル標的競合ベンチマーク一覧',
      colDrug: '競合薬剤',
      colSponsor: '開発企業',
      colStage: '開発段階',
      colCliff: '特許満了',
      colLimitation: '既存課題と差別化余地',
      pathwayTitle: 'FDA / NMPA / EMA 迅速審査資格マトリクス',
      edgesTitle: '現行リード化合物の主要臨床差別化ポイント',
    },
    sarAndArchive: {
      title: 'バッチ SAR 活性クリフ（Activity Cliff / SALI）解析マトリクス',
      subtitle: 'Morgan 指紋 Tanimoto 類似度と物性・スコア急変（SALI 指数）を自動算出し、高感度な構造変換部位を特定',
      metricLabel: '評価指標',
      metricComposite: '総合 MPO スコア',
      metricLogs: '水溶解度 (ESOL LogS)',
      metricTox: 'Tox21 総合毒性 (%)',
      kpiPairs: '解析ペア総数',
      kpiSharpCliffs: '急峻クリフ対数',
      kpiMeanSim: 'バッチ平均類似度',
      kpiTopSali: '最大 SALI 指数',
      matrixTitle: '上位 SAR クリフ分子ペアと物性変化要因',
      colPair: '比較分子ペア',
      colTanimoto: 'Tanimoto 類似度',
      colDelta: '物性差 |ΔP|',
      colSali: 'SALI 指数',
      colDriver: '構造・物性ドライバー',
      emptyMsg: 'SAR クリフ（SALI）解析にはバッチ内に2化合物以上が必要です。',
      exportSessionBtn: 'JSON エクスポート',
      importSessionBtn: 'スナップショット復元',
      exportSuccess: '研究セッション JSON スナップショットを書き出しました。',
      importSuccessPrefix: 'セッションスナップショットを復元しました：',
    },
    toc: {
      modality: 'PROTAC / ADC',
      steadyPk: '定常状態 PK',
      regulatory: '競合と迅速審査',
      sarCliff: 'SAR クリフ解析',
    },
  },
  en: {
    modality: {
      title: 'Next-Gen Modality Lab (bRo5 PROTAC Degrader & ADC Linker-Payload)',
      subtitle: 'Evaluate heterobifunctional PROTACs (AbbVie MPS / bRo5 oral space) and ADC payloads (DAR / HIC aggregation / bystander effect)',
      tabProtac: 'PROTAC Bifunctional Degrader',
      tabAdc: 'ADC Linker-Payload',
      e3Label: 'E3 Ligase Recruiter',
      linkerLabel: 'Linker Architecture',
      linkerLenLabel: 'Linker Chain Length',
      darLabel: 'Drug-to-Antibody Ratio (DAR)',
      adcLinkerLabel: 'ADC Linker Chemistry',
      kpiAbbvieMps: 'AbbVie bRo5 MPS Score',
      kpiOralBand: 'bRo5 Oral Permeability',
      kpiAlpha: 'Ternary Cooperativity α',
      kpiDc50: 'Predicted DC50 / Dmax',
      bro5Title: 'Chimera Beyond-Rule-of-5 (bRo5) 5-Axis Physicochemical Guardrails',
      kpiHic: 'HIC Aggregation Index',
      kpiBystander: 'Bystander Permeability',
      kpiStability: 'Human Plasma t1/2',
      kpiVerdict: 'ADC Developability Verdict',
      notesTitle: 'Modality-Specific MedChem & Optimization Guidance',
    },
    steadyPk: {
      title: 'Multi-Dose Steady-State PK & Regimen Simulator (QD / BID / Loading / Missed)',
      subtitle: '7–14 day multi-dose superposition curve computing steady-state accumulation, peak/trough swings, Time > IC90, and missed-dose forgiveness',
      regimenLabel: 'Dosing Regimen',
      routeLabel: 'Route of Admin',
      loadingToggle: 'Day-1 2× Loading Dose',
      missedDoseToggle: 'Simulate Day-4 Missed Dose',
      kpiCss: 'Steady-State Css,max / min',
      kpiPeakTrough: 'Peak/Trough & Accum. R',
      kpiIc90Cov: 'Steady-State Time > IC90',
      kpiTimeToSs: 'Time to Steady State / t1/2',
      curveTitle: 'Multi-Day Free Plasma Concentration Profile (nM) vs IC90 / IC50 Window',
      baselineLegend: 'Adherent Baseline Regimen',
      activeLegend: 'Simulated Profile (Loading / Missed)',
      guidanceTitle: 'Clinical Regimen & Adherence Forgiveness Recommendations',
    },
    regulatory: {
      title: 'Global Competitive Landscape & FDA / NMPA / EMA Accelerated Pathways',
      subtitle: 'Benchmark differentiation against clinical/approved peers, patent cliffs, and expedited global regulatory eligibility',
      kpiPositioning: 'Strategic Positioning',
      kpiPatentCliff: 'Earliest SoC Patent Cliff',
      kpiTimeSaved: 'Est. Review Time Saved',
      kpiPathwaysHigh: 'High-Match Pathways',
      compTableTitle: 'Target-Specific Global Competitive Benchmarks',
      colDrug: 'Benchmark Drug',
      colSponsor: 'Sponsor',
      colStage: 'Stage',
      colCliff: 'Patent Cliff',
      colLimitation: 'Key SoC Limitation & Opportunity',
      pathwayTitle: 'FDA / NMPA / EMA Accelerated Regulatory Eligibility Matrix',
      edgesTitle: 'Lead Candidate Clinical Differentiation Pillars',
    },
    sarAndArchive: {
      title: 'Batch SAR Activity Cliff (SALI) Matrix & Structural Sensitivity',
      subtitle: 'Pairwise Morgan fingerprint Tanimoto similarity vs property jump (SALI index) to flag high-leverage medicinal chemistry cliffs',
      metricLabel: 'Property Dimension',
      metricComposite: 'Composite MPO Score',
      metricLogs: 'Water Solubility (LogS)',
      metricTox: 'Tox21 Risk (%)',
      kpiPairs: 'Analyzed Pairs',
      kpiSharpCliffs: 'Sharp Activity Cliffs',
      kpiMeanSim: 'Mean Batch Tanimoto',
      kpiTopSali: 'Peak SALI Index',
      matrixTitle: 'Top Activity Cliff Pairs & Physicochemical Drivers',
      colPair: 'Molecule Pair',
      colTanimoto: 'Tanimoto Sim.',
      colDelta: 'Property |ΔP|',
      colSali: 'SALI Index',
      colDriver: 'Key Structural / Prop Driver',
      emptyMsg: 'At least 2 candidate molecules are required in the batch to compute pairwise SAR Activity Cliffs (SALI).',
      exportSessionBtn: 'Export Session JSON',
      importSessionBtn: 'Import Snapshot',
      exportSuccess: 'Exported portable research session JSON snapshot for offline backup or team handoff.',
      importSuccessPrefix: 'Restored session snapshot: ',
    },
    toc: {
      modality: 'PROTAC / ADC',
      steadyPk: 'Steady-State PK',
      regulatory: 'Global Reg & Peers',
      sarCliff: 'SAR Activity Cliffs',
    },
  },
};
