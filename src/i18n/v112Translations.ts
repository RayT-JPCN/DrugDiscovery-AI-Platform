import type { Locale } from './types';

export interface V112Copy {
  commandPalette: {
    triggerHint: string;
    placeholder: string;
    sectionViews: string;
    sectionTargets: string;
    sectionCandidates: string;
    emptyResult: string;
    escHint: string;
  };
  predTabs: {
    groupAll: string;
    groupCore: string;
    groupClinical: string;
    groupSar: string;
    groupWetLab: string;
    loadingModule: string;
  };
  pkaAllometry: {
    title: string;
    subtitle: string;
    ionClassLabel: string;
    logD74Label: string;
    logD20Label: string;
    netChargeLabel: string;
    ionizedPctLabel: string;
    pkaRangeLabel: string;
    permOptimal: string;
    permHighLip: string;
    permLowIon: string;
    curveTitle: string;
    speciesTitle: string;
    colSpecies: string;
    colWeight: string;
    colCl: string;
    colVd: string;
    colHalfLife: string;
    colBioavail: string;
    colHed: string;
    speciesMouse: string;
    speciesRat: string;
    speciesDog: string;
    speciesHuman: string;
  };
  candidateLoop: {
    addFragmentBtn: string;
    addedFragmentToast: string;
    addChemblBtn: string;
    addedChemblBadge: string;
    maxLimitToast: string;
  };
  auditOps: {
    burstThresholdLabel: string;
    multiIpThresholdLabel: string;
    exportJsonBtn: string;
    importJsonBtn: string;
    importSuccessPrefix: string;
    importErrorPrefix: string;
    rateLimitInfo: string;
  };
}

export const V112_COPY: Record<Locale, V112Copy> = {
  zh: {
    commandPalette: {
      triggerHint: '快捷跳转',
      placeholder: '搜索功能模块、蛋白靶点（如 EGFR / GCK）或当前候选分子...',
      sectionViews: '平台模块',
      sectionTargets: '切换蛋白靶点',
      sectionCandidates: '快速探索当前候选分子',
      emptyResult: '未找到匹配的模块、靶点或分子',
      escHint: 'ESC 关闭 · 回车跳转',
    },
    predTabs: {
      groupCore: '核心 ADMET 与安全',
      groupClinical: 'FIH 剂量 · PK/PD · pKa',
      groupSar: 'SAR · 活性悬崖 · 选择性',
      groupWetLab: '湿实验 · ChEMBL · TPP',
      groupAll: '全部平铺',
      loadingModule: '正在按需加载计算模块...',
    },
    pkaAllometry: {
      title: '生理 pH 7.4 电离剖面（pKa / LogD7.4）与跨物种 PK 外推',
      subtitle: '基于 Henderson-Hasselbalch 方程估算酸碱基团 pKa 与 pH 1–12 分布系数曲线，并结合异速生长律对比鼠/犬/人体 PK',
      ionClassLabel: '电离类型',
      logD74Label: '生理 LogD7.4',
      logD20Label: '胃液 LogD2.0',
      netChargeLabel: 'pH 7.4 净电荷',
      ionizedPctLabel: 'pH 7.4 电离比例',
      pkaRangeLabel: '预测 pKa (酸 / 碱)',
      permOptimal: '生理 pH 膜渗透性均衡',
      permHighLip: '高脂溶警示（关注 CYP / hERG）',
      permLowIon: '强电离态（关注跨膜渗透受限）',
      curveTitle: 'pH 1–12 LogD 分布系数剖面（红线标注 pH 7.4）',
      speciesTitle: '鼠 / 犬 → 人体跨物种异速生长 PK 对照（CL ∝ BW^0.75）',
      colSpecies: '物种',
      colWeight: '体重 (kg)',
      colCl: '清除率 CL (mL/min/kg)',
      colVd: '分布容积 Vd (L/kg)',
      colHalfLife: '半衰期 t½ (h)',
      colBioavail: '口服 F%',
      colHed: '等效日剂量 (mg/kg)',
      speciesMouse: '小鼠 (Mouse)',
      speciesRat: '大鼠 (Rat)',
      speciesDog: '比格犬 (Beagle Dog)',
      speciesHuman: '人体 (Human 70kg)',
    },
    candidateLoop: {
      addFragmentBtn: '加入当前候选队列',
      addedFragmentToast: '已加入当前研究候选队列并重排',
      addChemblBtn: '加入候选',
      addedChemblBadge: '已加入',
      maxLimitToast: '单次研究最多支持 20 个候选分子',
    },
    auditOps: {
      burstThresholdLabel: '5分钟突发阈值',
      multiIpThresholdLabel: '多IP阈值',
      exportJsonBtn: '导出快照 JSON',
      importJsonBtn: '恢复快照',
      importSuccessPrefix: '已合并快照记录：',
      importErrorPrefix: '快照校验失败：',
      rateLimitInfo: '服务端已启用按 IP 滑动窗口限流（AI 12次/分 · 外部库 30次/分 · 日志 60次/分）与安全响应头保护',
    },
  },
  ja: {
    commandPalette: {
      triggerHint: 'クイック移動',
      placeholder: 'モジュール・標的タンパク質（EGFR / GCK）・候補分子を検索...',
      sectionViews: 'モジュール',
      sectionTargets: '標的タンパク質切替',
      sectionCandidates: '候補分子を 2D 探索',
      emptyResult: '一致する項目が見つかりません',
      escHint: 'ESC 閉じる · Enter 移動',
    },
    predTabs: {
      groupCore: 'ADMET・安全性',
      groupClinical: 'FIH 用量・PK/PD・pKa',
      groupSar: 'SAR・活性崖・選択性',
      groupWetLab: 'ウェット・ChEMBL・TPP',
      groupAll: 'すべて表示',
      loadingModule: 'モジュールをオンデマンド読込中...',
    },
    pkaAllometry: {
      title: '生理的 pH 7.4 イオン化（pKa / LogD7.4）＆ 種間 PK スケーリング',
      subtitle: 'Henderson-Hasselbalch 式による pH 1–12 LogD 曲線と、マウス・ラット・イヌ・ヒトのアロメトリック PK 比較',
      ionClassLabel: 'イオン分類',
      logD74Label: '生理的 LogD7.4',
      logD20Label: '胃液 LogD2.0',
      netChargeLabel: 'pH 7.4 正味電荷',
      ionizedPctLabel: 'pH 7.4 イオン化率',
      pkaRangeLabel: '予測 pKa (酸 / 塩基)',
      permOptimal: '生理 pH 膜透過バランス良好',
      permHighLip: '高脂溶性注意（CYP / hERG 懸念）',
      permLowIon: '高イオン化率（膜透過低下注意）',
      curveTitle: 'pH 1–12 LogD プロファイル（赤線：pH 7.4）',
      speciesTitle: 'マウス / ラット / イヌ → ヒト 種間アロメトリー PK（CL ∝ BW^0.75）',
      colSpecies: '動物種',
      colWeight: '体重 (kg)',
      colCl: 'CL (mL/min/kg)',
      colVd: 'Vd (L/kg)',
      colHalfLife: '半減期 t½ (h)',
      colBioavail: '経口 F%',
      colHed: '等価用量 (mg/kg)',
      speciesMouse: 'マウス (Mouse)',
      speciesRat: 'ラット (Rat)',
      speciesDog: 'ビーグル犬 (Dog)',
      speciesHuman: 'ヒト (Human 70kg)',
    },
    candidateLoop: {
      addFragmentBtn: '候補キューへ追加',
      addedFragmentToast: '候補キューへ追加し再ランキングしました',
      addChemblBtn: '候補追加',
      addedChemblBadge: '追加済',
      maxLimitToast: '候補分子は最大 20 件までです',
    },
    auditOps: {
      burstThresholdLabel: '5分バースト閾値',
      multiIpThresholdLabel: '複数IP閾値',
      exportJsonBtn: 'JSON スナップショット出力',
      importJsonBtn: 'スナップショット復元',
      importSuccessPrefix: 'スナップショットを統合しました：',
      importErrorPrefix: 'スナップショット検証エラー：',
      rateLimitInfo: 'IP 単位スライディングウィンドウ制限（AI 12/分・外部DB 30/分・監査 60/分）およびセキュリティヘッダ有効',
    },
  },
  en: {
    commandPalette: {
      triggerHint: 'Quick Jump',
      placeholder: 'Search modules, protein targets (EGFR, GCK...), or active candidates...',
      sectionViews: 'Platform Modules',
      sectionTargets: 'Switch Protein Target',
      sectionCandidates: 'Inspect Active Candidates',
      emptyResult: 'No matching module, target, or candidate found',
      escHint: 'ESC close · Enter jump',
    },
    predTabs: {
      groupCore: 'Core ADMET & Safety',
      groupClinical: 'FIH Dose · PK/PD · pKa',
      groupSar: 'SAR · Cliffs · Selectivity',
      groupWetLab: 'Wet-Lab · ChEMBL · TPP',
      groupAll: 'Show All',
      loadingModule: 'Loading module on demand...',
    },
    pkaAllometry: {
      title: 'Physiological pH 7.4 Ionization (pKa / LogD7.4) & Cross-Species PK',
      subtitle: 'Henderson-Hasselbalch pH 1–12 LogD profile alongside Mouse, Rat, Beagle Dog, and Human allometric PK scaling',
      ionClassLabel: 'Ionization Class',
      logD74Label: 'LogD at pH 7.4',
      logD20Label: 'Gastric LogD2.0',
      netChargeLabel: 'Net Charge (7.4)',
      ionizedPctLabel: 'Ionized at pH 7.4',
      pkaRangeLabel: 'Est. pKa (Acid / Base)',
      permOptimal: 'Balanced Permeability at pH 7.4',
      permHighLip: 'High Lipophilicity (CYP / hERG Watch)',
      permLowIon: 'Highly Ionized (Permeability Risk)',
      curveTitle: 'pH 1–12 LogD Distribution Curve (pH 7.4 Highlighted)',
      speciesTitle: 'Mouse / Rat / Dog → Human Allometric PK Comparison (CL ∝ BW^0.75)',
      colSpecies: 'Species',
      colWeight: 'BW (kg)',
      colCl: 'CL (mL/min/kg)',
      colVd: 'Vd (L/kg)',
      colHalfLife: 't½ (h)',
      colBioavail: 'Oral F%',
      colHed: 'Equiv. Dose (mg/kg)',
      speciesMouse: 'Mouse',
      speciesRat: 'Rat',
      speciesDog: 'Beagle Dog',
      speciesHuman: 'Human (70 kg)',
    },
    candidateLoop: {
      addFragmentBtn: 'Add to Candidates',
      addedFragmentToast: 'Added to active candidate queue & re-ranked',
      addChemblBtn: 'Add Candidate',
      addedChemblBadge: 'Added',
      maxLimitToast: 'Maximum 20 candidates supported per study',
    },
    auditOps: {
      burstThresholdLabel: '5m Burst Threshold',
      multiIpThresholdLabel: 'Multi-IP Threshold',
      exportJsonBtn: 'Export JSON Snapshot',
      importJsonBtn: 'Restore Snapshot',
      importSuccessPrefix: 'Merged snapshot entries: ',
      importErrorPrefix: 'Snapshot validation failed: ',
      rateLimitInfo: 'Server sliding-window per-IP rate limiting (AI 12/min · External DB 30/min · Audit 60/min) and security headers active',
    },
  },
};
