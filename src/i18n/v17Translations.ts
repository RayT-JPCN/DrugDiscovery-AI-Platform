import type { Locale } from './types';
import type { PainsAlertId, RetrosynthesisReactionId } from '../scientific/dmtaEngine';

export interface V17TranslationBundle {
  synthesis: {
    title: string;
    subtitle: string;
    saScoreLabel: string;
    fsp3Label: string;
    stepsLabel: string;
    painsLabel: string;
    painsPass: string;
    painsWarn: string;
    alertsTitle: string;
    noAlerts: string;
    retroTitle: string;
    yieldLabel: string;
    exportSdfBtn: string;
    tiers: Record<'EASY' | 'MODERATE' | 'COMPLEX', string>;
    alertNames: Record<PainsAlertId, string>;
    reactionNames: Record<RetrosynthesisReactionId, string>;
  };
  wetLab: {
    title: string;
    subtitle: string;
    selectCandidate: string;
    kiPlaceholder: string;
    logSPlaceholder: string;
    toxPlaceholder: string;
    addMeasurementBtn: string;
    loadDemoBtn: string;
    clearBtn: string;
    measuredCount: string;
    rmseKcal: string;
    uncertaintyDrop: string;
    nextWaveLabel: string;
    colCandidate: string;
    colPriorPost: string;
    colSpanShift: string;
    colResidual: string;
    colStatus: string;
    measuredBadge: string;
    calibratedBadge: string;
    unmeasuredBadge: string;
  };
  pkpd: {
    title: string;
    subtitle: string;
    doseLabel: string;
    regimenLabel: string;
    fOralLabel: string;
    halfLifeLabel: string;
    cMaxLabel: string;
    hoursIc90Label: string;
    meanOccLabel: string;
    safetyMarginLabel: string;
    curveLegendConc: string;
    curveLegendOcc: string;
    curveLegendIc90: string;
    verdicts: Record<'OPTIMAL' | 'NARROW_WINDOW' | 'SUBTHERAPEUTIC', string>;
  };
  exports: {
    exportPdbBtn: string;
    exportSdfLibBtn: string;
    exportDoneToast: string;
  };
}

export const V17_TRANSLATIONS: Record<Locale, V17TranslationBundle> = {
  zh: {
    synthesis: {
      title: '合成可行性（SA Score）、PAINS 假阳性过滤与逆合成拆解',
      subtitle: '评估小分子的合成难易度、三维饱和度 Fsp³、泛干扰结构警示（PAINS/Brenk），并推荐关键逆合成断键与反应路线',
      saScoreLabel: '合成难度 SA Score',
      fsp3Label: '三维饱和度 Fsp³',
      stepsLabel: '预计合成步数',
      painsLabel: 'PAINS / Brenk 过滤',
      painsPass: '通过 · 无高危假阳性',
      painsWarn: '检出结构警示',
      alertsTitle: 'PAINS / Brenk 泛干扰检测',
      noAlerts: '未检出 PAINS 或 Brenk 常见假阳性干扰基团，适合进入筛选库。',
      retroTitle: '推荐逆合成关键断键与反应路线',
      yieldLabel: '参考收率',
      exportSdfBtn: '导出结构 (.sdf)',
      tiers: {
        EASY: '易合成',
        MODERATE: '中等难度',
        COMPLEX: '高复杂度',
      },
      alertNames: {
        michael_acceptor: '迈克尔受体（共价反应性警示）',
        catechol_quinone: '邻苯二酚/醌类氧化还原干扰',
        rhodanine_like: '罗丹宁类 PAINS 高频假阳性',
        nitro_aromatic: '硝基芳环（Brenk 致突变警示）',
        hydrazone_imine: '腙/亚胺水解不稳定基团',
        polyhalogenated_lipophile: '多卤代高脂溶积累风险',
        sulfonyl_halide_or_acyl: '高反应性酰卤/磺酰卤片段',
      },
      reactionNames: {
        amide_coupling: '酰胺缩合反应 (Amide Coupling)',
        suzuki_coupling: 'Suzuki-Miyaura 偶联',
        snar_heteroaryl: '杂芳环亲核芳香取代 (SNAr)',
        sulfonamide_formation: '磺酰化 / 硫醚氧化',
        reductive_amination: '还原胺化反应',
        esterification_or_ether: '酯化 / Williamson 成醚',
        heterocycle_cyclization: '核心杂环关环缩合',
      },
    },
    wetLab: {
      title: 'DMTA 闭环：湿实验数据回填与在线贝叶斯校准',
      subtitle: '录入已测分子的实测 IC50 / Ki、溶解度或毒性，系统按 Morgan 骨架核实时校准剩余未测分子的评分、90% 共形不确定度与第二轮实验优先级',
      selectCandidate: '选择已测分子',
      kiPlaceholder: '实测 Ki / IC50 (nM)',
      logSPlaceholder: '实测 LogS (可选)',
      toxPlaceholder: '实测毒性 % (可选)',
      addMeasurementBtn: '写入实测并校准',
      loadDemoBtn: '填入示例实测数据',
      clearBtn: '清空实测',
      measuredCount: '已回填分子',
      rmseKcal: '亲和力 RMSE',
      uncertaintyDrop: '平均区间收窄',
      nextWaveLabel: 'Wave 2 首推验证',
      colCandidate: '候选分子',
      colPriorPost: '先验 → 校准后评分',
      colSpanShift: '90% 区间宽度变化',
      colResidual: '实测 ΔG / 残差',
      colStatus: '校准状态',
      measuredBadge: '湿实验已测',
      calibratedBadge: '核校准更新',
      unmeasuredBadge: '待实验校准',
    },
    pkpd: {
      title: '临床前口服 PK/PD 血药曲线与 24h 靶点占据率模拟',
      subtitle: '基于一室口服药代动力学模型联动 Ki、溶解度、CYP 代谢与 Tox21 阈值，预测 24 小时游离血药浓度 C_free(t) 与靶点占据率 (TO%)',
      doseLabel: '口服剂量',
      regimenLabel: '给药频次',
      fOralLabel: '口服生物利用度 F',
      halfLifeLabel: '预估半衰期 t½',
      cMaxLabel: '游离峰浓度 Cmax',
      hoursIc90Label: 'T > IC90 覆盖时长',
      meanOccLabel: '24h 平均靶点占据',
      safetyMarginLabel: '安全治疗窗倍率',
      curveLegendConc: '游离血药浓度 (nM)',
      curveLegendOcc: '靶点占据率 TO (%)',
      curveLegendIc90: 'IC90 有效阈值',
      verdicts: {
        OPTIMAL: '治疗窗良好 · 推荐方案',
        NARROW_WINDOW: '安全窗偏窄 · 需降毒或调剂',
        SUBTHERAPEUTIC: '暴露不足 · 建议增溶或提剂',
      },
    },
    exports: {
      exportPdbBtn: '导出复合物 (.pdb)',
      exportSdfLibBtn: '导出候选库 (.sdf)',
      exportDoneToast: '已导出标准结构文件',
    },
  },
  ja: {
    synthesis: {
      title: '合成容易性（SA Score）・PAINS 偽陽性フィルタ＆逆合成ルート',
      subtitle: '分子の合成難易度・Fsp³ 三次元性・PAINS/Brenk 警告を評価し、主要な逆合成切断結合と推奨反応を提示します',
      saScoreLabel: '合成難易度 SA Score',
      fsp3Label: '三次元飽和度 Fsp³',
      stepsLabel: '推定合成工程数',
      painsLabel: 'PAINS / Brenk 判定',
      painsPass: '合格 · 高リスク偽陽性なし',
      painsWarn: '構造警告検出',
      alertsTitle: 'PAINS / Brenk 干渉チェック',
      noAlerts: 'PAINS・Brenk による主要な偽陽性構造は検出されませんでした。',
      retroTitle: '推奨逆合成切断およびキー反応ルート',
      yieldLabel: '想定収率',
      exportSdfBtn: 'SDF 構造出力 (.sdf)',
      tiers: {
        EASY: '合成容易',
        MODERATE: '中程度',
        COMPLEX: '高難度',
      },
      alertNames: {
        michael_acceptor: 'マイケル受容体（共有結合反応性警告）',
        catechol_quinone: 'カテコール／キノン系酸化還元干渉',
        rhodanine_like: 'ロダニン類 PAINS 頻出偽陽性',
        nitro_aromatic: '芳香族ニトロ基（Brenk 変異原性警告）',
        hydrazone_imine: 'ヒドラゾン／イミン加水分解リスク',
        polyhalogenated_lipophile: '多ハロゲン高脂溶性蓄積リスク',
        sulfonyl_halide_or_acyl: '高反応性アシル／スルホニルハライド',
      },
      reactionNames: {
        amide_coupling: 'アミド縮合反応 (Amide Coupling)',
        suzuki_coupling: '鈴木-宮浦クロスカップリング',
        snar_heteroaryl: 'ヘテロ芳香族求核置換 (SNAr)',
        sulfonamide_formation: 'スルホニル化／チオエーテル酸化',
        reductive_amination: '還元的アミノ化',
        esterification_or_ether: 'エステル化／Williamson エーテル合成',
        heterocycle_cyclization: '複素環閉環縮合',
      },
    },
    wetLab: {
      title: 'DMTA 閉ループ：ウェット実験データ反映＆オンラインベイズ較正',
      subtitle: '実測 IC50/Ki・溶解度・毒性を入力すると、Morgan 類似度カーネルで未測定候補の事後スコアと 90% 共形区間をリアルタイム較正します',
      selectCandidate: '実測済み候補を選択',
      kiPlaceholder: '実測 Ki / IC50 (nM)',
      logSPlaceholder: '実測 LogS (任意)',
      toxPlaceholder: '実測毒性 % (任意)',
      addMeasurementBtn: '実測反映・較正実行',
      loadDemoBtn: 'サンプル実測を入力',
      clearBtn: 'クリア',
      measuredCount: '実測反映数',
      rmseKcal: '親和力 RMSE',
      uncertaintyDrop: '平均区間縮小率',
      nextWaveLabel: 'Wave 2 最優先候補',
      colCandidate: '候補分子',
      colPriorPost: '事前 → 事後スコア',
      colSpanShift: '90% 区間幅の変化',
      colResidual: '実測 ΔG / 残差',
      colStatus: '較正ステータス',
      measuredBadge: '実測済み',
      calibratedBadge: 'カーネル較正済',
      unmeasuredBadge: '未較正',
    },
    pkpd: {
      title: '前臨床経口 PK/PD 血中濃度＆24時間標的占有率シミュレーター',
      subtitle: '1-コンパートメント経口 PK モデルで Ki・溶解度・CYP・毒性上限を統合し、24時間の非結合濃度と標的占有率 (TO%) を推論します',
      doseLabel: '経口投与量',
      regimenLabel: '投与頻度',
      fOralLabel: '経口吸収率 F',
      halfLifeLabel: '推定半減期 t½',
      cMaxLabel: '非結合 Cmax',
      hoursIc90Label: 'T > IC90 維持時間',
      meanOccLabel: '24h 平均占有率',
      safetyMarginLabel: '安全域マージン',
      curveLegendConc: '非結合血中濃度 (nM)',
      curveLegendOcc: '標的占有率 TO (%)',
      curveLegendIc90: 'IC90 有効閾値',
      verdicts: {
        OPTIMAL: '治療域良好 · 推奨レジメン',
        NARROW_WINDOW: '安全域狭小 · 毒性低減推奨',
        SUBTHERAPEUTIC: '曝露不足 · 増溶・増量検討',
      },
    },
    exports: {
      exportPdbBtn: '複合体 PDB 出力 (.pdb)',
      exportSdfLibBtn: '候補ライブラリ (.sdf)',
      exportDoneToast: '標準化学構造ファイルを出力しました',
    },
  },
  en: {
    synthesis: {
      title: 'Synthetic Accessibility (SA Score), PAINS Filter & Retrosynthesis',
      subtitle: 'Evaluates synthesis complexity, 3D Fsp³ saturation, PAINS/Brenk interference alerts, and proposes key retrosynthetic disconnections',
      saScoreLabel: 'SA Score (1–10)',
      fsp3Label: '3D Fraction Fsp³',
      stepsLabel: 'Est. Synthesis Steps',
      painsLabel: 'PAINS / Brenk Filter',
      painsPass: 'Clean · No High-Risk PAINS',
      painsWarn: 'Alerts Flagged',
      alertsTitle: 'PAINS / Brenk Interference Audit',
      noAlerts: 'No high-risk PAINS or Brenk frequent-hitter substructures detected.',
      retroTitle: 'Proposed Retrosynthetic Disconnections & Reactions',
      yieldLabel: 'Est. Yield',
      exportSdfBtn: 'Export SDF (.sdf)',
      tiers: {
        EASY: 'Easy',
        MODERATE: 'Moderate',
        COMPLEX: 'Complex',
      },
      alertNames: {
        michael_acceptor: 'Michael Acceptor (covalent reactivity alert)',
        catechol_quinone: 'Catechol / Quinone redox cycler',
        rhodanine_like: 'Rhodanine-like PAINS frequent hitter',
        nitro_aromatic: 'Nitro-aromatic (Brenk mutagenicity alert)',
        hydrazone_imine: 'Hydrazone / Imine hydrolytic liability',
        polyhalogenated_lipophile: 'Polyhalogenated high-lipophilicity alert',
        sulfonyl_halide_or_acyl: 'Reactive acyl / sulfonyl halide',
      },
      reactionNames: {
        amide_coupling: 'Amide Coupling',
        suzuki_coupling: 'Suzuki-Miyaura Cross-Coupling',
        snar_heteroaryl: 'Heteroaryl SNAr Substitution',
        sulfonamide_formation: 'Sulfonylation / Thioether Oxidation',
        reductive_amination: 'Reductive Amination',
        esterification_or_ether: 'Esterification / Williamson Ether',
        heterocycle_cyclization: 'Core Heterocycle Cyclization',
      },
    },
    wetLab: {
      title: 'DMTA Closed Loop: Wet-Lab Feedback & Online Bayesian Calibration',
      subtitle: 'Enter measured IC50/Ki, solubility, or toxicity for tested leads to dynamically recalibrate untested peers via Morgan kernel similarity and shrink 90% conformal bounds',
      selectCandidate: 'Tested Candidate',
      kiPlaceholder: 'Measured Ki / IC50 (nM)',
      logSPlaceholder: 'Measured LogS (opt)',
      toxPlaceholder: 'Measured Tox % (opt)',
      addMeasurementBtn: 'Apply & Calibrate',
      loadDemoBtn: 'Load Sample Assay Data',
      clearBtn: 'Reset Assays',
      measuredCount: 'Assayed Leads',
      rmseKcal: 'Affinity RMSE',
      uncertaintyDrop: 'Avg CI Shrinkage',
      nextWaveLabel: 'Wave 2 Top Pick',
      colCandidate: 'Candidate',
      colPriorPost: 'Prior → Posterior Score',
      colSpanShift: '90% Conformal Span',
      colResidual: 'Measured ΔG / Residual',
      colStatus: 'Calibration State',
      measuredBadge: 'Wet-Lab Tested',
      calibratedBadge: 'Kernel Calibrated',
      unmeasuredBadge: 'Uncalibrated',
    },
    pkpd: {
      title: 'Preclinical Oral PK/PD Plasma Curve & 24h Target Occupancy Simulator',
      subtitle: 'One-compartment oral PK model coupling Ki, ESOL solubility, CYP clearance, and Tox21 ceiling to project 24h free concentration C_free(t) and Target Occupancy (TO%)',
      doseLabel: 'Oral Dose',
      regimenLabel: 'Regimen',
      fOralLabel: 'Oral Bioavail. F',
      halfLifeLabel: 'Est. Half-Life t½',
      cMaxLabel: 'Free Cmax',
      hoursIc90Label: 'Hours > IC90',
      meanOccLabel: '24h Mean TO%',
      safetyMarginLabel: 'Safety Margin',
      curveLegendConc: 'Free Plasma Conc (nM)',
      curveLegendOcc: 'Target Occupancy TO (%)',
      curveLegendIc90: 'IC90 Efficacy Threshold',
      verdicts: {
        OPTIMAL: 'Optimal Therapeutic Window',
        NARROW_WINDOW: 'Narrow Safety Margin',
        SUBTHERAPEUTIC: 'Subtherapeutic Exposure',
      },
    },
    exports: {
      exportPdbBtn: 'Export Complex (.pdb)',
      exportSdfLibBtn: 'Export Library (.sdf)',
      exportDoneToast: 'Exported standard chemistry file',
    },
  },
};
