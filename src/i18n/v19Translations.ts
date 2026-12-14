import type { Locale } from './types';
import type {
  BioisostereStrategyId,
  HergFlagId,
  RiskBand,
  TppGateId,
  TppPresetId,
  WaterDesignTipId,
} from '../scientific/preclinicalEngine';

export interface V19Translations {
  safety: {
    title: string;
    subtitle: string;
    hergIc50Label: string;
    hergMarginLabel: string;
    qtcRiskLabel: string;
    pgpErLabel: string;
    kpuuLabel: string;
    cnsVerdictLabel: string;
    cypDdiTitle: string;
    ddiIsoform: string;
    ddiRisk: string;
    ddiIc50: string;
    ddiLevel: string;
    riskLabels: Record<RiskBand, string>;
    cnsLabels: Record<'HIGH' | 'MODERATE' | 'LIMITED', string>;
    hergFlagLabels: Record<HergFlagId, string>;
  };
  bioisostere: {
    title: string;
    subtitle: string;
    parentBadge: string;
    colStrategy: string;
    colNovelty: string;
    colDeltaLogS: string;
    colDeltaFsp3: string;
    colDeltaSa: string;
    colDeltaHerg: string;
    colDeltaDdg: string;
    colActions: string;
    inspectBtn: string;
    addBtn: string;
    strategies: Record<BioisostereStrategyId, { label: string; rationale: string }>;
  };
  fep: {
    title: string;
    subtitle: string;
    cycleErrorLabel: string;
    convergedBadge: string;
    moderateBadge: string;
    bestEdgeLabel: string;
    unhappyWatersLabel: string;
    displaceGainLabel: string;
    graphCaption: string;
    cyclesTitle: string;
    waterTableTitle: string;
    colWaterSite: string;
    colResidue: string;
    colWaterEnergy: string;
    colWaterStatus: string;
    colGainTip: string;
    waterStatusLabels: Record<'UNHAPPY_DISPLACEABLE' | 'CONSERVED_BRIDGE' | 'BULK_LIKE', string>;
    displacedTag: string;
    waterTips: Record<WaterDesignTipId, string>;
  };
  tpp: {
    title: string;
    subtitle: string;
    readyLabel: string;
    conditionalLabel: string;
    vetoedLabel: string;
    presets: Record<TppPresetId, string>;
    gateLabels: Record<TppGateId, string>;
    verdictLabels: Record<'READY_FOR_PCC' | 'CONDITIONAL_OPT' | 'VETOED', string>;
    statusShort: Record<'PASS' | 'WARNING' | 'VETO', string>;
    colCandidate: string;
    colVerdict: string;
    colVetoAttribution: string;
    noVetoText: string;
    reportTppSyncPrefix: string;
  };
}

export const V19_TRANSLATIONS: Record<Locale, V19Translations> = {
  zh: {
    safety: {
      title: '临床前心脏安全药理（hERG）、CYP DDI 抑制与 P-gp 外排评估',
      subtitle: '基于碱性氮/亲脂性/芳香药效团定量预测 hERG IC50 与 QTc 安全窗、4 亚型 CYP 药物相互作用（DDI）抑制风险及 P-gp 血脑屏障外排比',
      hergIc50Label: '预测 hERG IC50',
      hergMarginLabel: 'hERG 安全窗 (IC50/Cmax)',
      qtcRiskLabel: 'QTc 延长风险',
      pgpErLabel: 'P-gp 外排比 (ER)',
      kpuuLabel: '预测入脑比 Kp,uu',
      cnsVerdictLabel: 'CNS 通透评估',
      cypDdiTitle: 'CYP450 药物相互作用（DDI）抑制谱',
      ddiIsoform: 'CYP 亚型',
      ddiRisk: '抑制概率',
      ddiIc50: '预估 IC50',
      ddiLevel: '风险等级',
      riskLabels: { LOW: '低风险', MODERATE: '中等警示', HIGH: '高风险' },
      cnsLabels: { HIGH: '良好入脑', MODERATE: '中等入脑', LIMITED: '受限/外周为主' },
      hergFlagLabels: {
        basic_amine_lipophilic: '碱性胺+高亲脂性 hERG 药效团警示',
        high_aromatic_clogp: '多芳环高 cLogP 易与 hERG 疏水腔结合',
        narrow_qtc_margin: 'hERG IC50 < 5 µM 或安全窗 < 30×（建议降 cLogP 或引入极性基）',
        clean_herg_profile: 'hERG 心脏毒性特征清洁（安全窗充足）',
      },
    },
    bioisostere: {
      title: '生物电子等排体与母核骨架跃迁引擎（Bioisostere & Scaffold Hopping）',
      subtitle: '跳出外围取代修饰，对苯环、羧酸、酰胺等核心药效骨架执行经典生物电子等排体替换，实时量化专利新颖性（1-Tanimoto）、Fsp³、hERG 与 ΔΔG 收益',
      parentBadge: '母核基准',
      colStrategy: '电子等排体 / 骨架跃迁策略',
      colNovelty: '专利新颖度',
      colDeltaLogS: 'ΔLogS',
      colDeltaFsp3: 'ΔFsp³',
      colDeltaSa: 'ΔSA 难度',
      colDeltaHerg: 'ΔhERG IC50',
      colDeltaDdg: 'Δ对接 ΔG',
      colActions: '操作',
      inspectBtn: '探索此骨架',
      addBtn: '加入候选',
      strategies: {
        phenyl_to_pyridine: {
          label: '苯环 → 吡啶（氮杂等排）',
          rationale: '降低 cLogP 约 0.8–1.2，显著改善水溶性并削弱 hERG 结合',
        },
        phenyl_to_pyrimidine: {
          label: '苯环 → 嘧啶（双氮极性跃迁）',
          rationale: '强效降低亲脂性与 CYP3A4 代谢负荷，提升代谢稳定性',
        },
        phenyl_to_sp3_cycloalkyl: {
          label: '苯环 → 饱和环烷（Escape from Flatland）',
          rationale: '提升 Fsp³ 立体复杂度、打破晶体堆积并开辟新专利化学空间',
        },
        acid_to_tetrazole: {
          label: '羧酸 → 1H-四唑（经典酸性等排）',
          rationale: '保留相近 pKa (~4.9) 静电作用同时显著改善膜通透性与半衰期',
        },
        amide_to_oxadiazole: {
          label: '酰胺 → 1,2,4-噁二唑（去氢键供体）',
          rationale: '消除酰胺 N-H 氢键供体，降低 P-gp 外排并提升口服/入脑暴露',
        },
        chloro_to_fluoro_pyridine: {
          label: '氯代芳环 → 氟代吡啶（代谢+毒性双优化）',
          rationale: '消除氯代亲脂负担并阻断芳环氧化代谢软点',
        },
        morpholine_solubilizer: {
          label: '脂肪胺/醚 → 吗啉极性环（增溶降 hERG）',
          rationale: '利用吗啉氧原子拉电子效应降低碱性 pKa，显著改善 hERG 与溶解度',
        },
      },
    },
    fep: {
      title: '同系列相对结合自由能微扰网络（FEP Graph）与结合口袋水分子置换分析',
      subtitle: '基于当前批次候选构建闭环微扰网络并校验热力学闭环误差（Cycle Closure Error），同时定位结合口袋内可被置换的高能不稳定水分子（Unhappy Waters）',
      cycleErrorLabel: '热力学闭环误差',
      convergedBadge: '闭环收敛 (<0.5 kcal/mol)',
      moderateBadge: '中等波动',
      bestEdgeLabel: '最佳微扰跃迁边',
      unhappyWatersLabel: '高能可置换水分子',
      displaceGainLabel: '潜在置换自由能增益',
      graphCaption: '绿色实线表示目标方向亲和力增强（ΔΔG < 0），虚线表示热力学交叉闭环校验边',
      cyclesTitle: '热力学闭环一致性校验（3-Cycle Closure）',
      waterTableTitle: '结合口袋保守水分子热力学诊断（WaterMap 风格）',
      colWaterSite: '水分子位点',
      colResidue: '邻近残基',
      colWaterEnergy: 'ΔG_water (kcal/mol)',
      colWaterStatus: '热力学状态',
      colGainTip: '置换收益与修饰建议',
      waterStatusLabels: {
        UNHAPPY_DISPLACEABLE: '高能不稳定（可置换）',
        CONSERVED_BRIDGE: '保守水桥（建议保留）',
        BULK_LIKE: '体相近中性',
      },
      displacedTag: '当前配体已占据置换',
      waterTips: {
        displace_lipophilic: '引入甲基/环丙基/氟代疏水尾置换高能水分子',
        displace_polar: '引入极性羟基/腈基替代该水分子并与残基成氢键',
        preserve_hbond_bridge: '稳定氢键水桥：切勿强行占据，应维持配体氢键受体',
        solvent_front_tail: '溶剂暴露区：适合挂载增溶基团调节 PK',
      },
    },
    tpp: {
      title: '目标产品概况（TPP）红黄绿立项达标矩阵与淘汰归因',
      subtitle: '将药效、口服 PK / P-gp、hERG 与 Tox21 安全窗、水溶性、SA 合成难度与类药性汇聚为可配置阈值的临床前候选化合物（PCC）立项看板',
      readyLabel: '达到 PCC 立项标准',
      conditionalLabel: '需定向优化',
      vetoedLabel: '触发一票否决',
      presets: {
        oral_fic: '经口首创 (Oral FIC)',
        cns_bic: '中枢神经最优 (CNS BIC)',
        fast_follow: '快速跟进 (Fast-Follow)',
      },
      gateLabels: {
        potency: '靶点药效',
        oral_pk: '口服 F% / 外排',
        cardiac_safety: 'hERG / 毒理窗',
        solubility: '水溶性 LogS',
        synthesizability: 'SA / PAINS',
        druglikeness: '类药性 QED',
      },
      verdictLabels: {
        READY_FOR_PCC: '推荐立项 (PCC)',
        CONDITIONAL_OPT: '定向优化',
        VETOED: '一票否决',
      },
      statusShort: { PASS: '达标', WARNING: '预警', VETO: '否决' },
      colCandidate: '候选分子',
      colVerdict: '立项判定',
      colVetoAttribution: '否决/瓶颈归因',
      noVetoText: '无一票否决项',
      reportTppSyncPrefix: 'TPP 达标',
    },
  },
  ja: {
    safety: {
      title: '前臨床心毒性（hERG）・CYP DDI 阻害・P-gp 排出安全性薬理評価',
      subtitle: '塩基性窒素・脂溶性・芳香環ファーマコフォアから hERG IC50 と QTc 安全域、4 種 CYP 薬物相互作用（DDI）阻害確率、P-gp 排出比（ER）を定量予測します',
      hergIc50Label: '予測 hERG IC50',
      hergMarginLabel: 'hERG 安全域 (IC50/Cmax)',
      qtcRiskLabel: 'QTc 延長リスク',
      pgpErLabel: 'P-gp 排出比 (ER)',
      kpuuLabel: '予測脳移行 Kp,uu',
      cnsVerdictLabel: 'CNS 透過性判定',
      cypDdiTitle: 'CYP450 薬物相互作用（DDI）阻害プロファイル',
      ddiIsoform: 'CYP 分子種',
      ddiRisk: '阻害確率',
      ddiIc50: '予測 IC50',
      ddiLevel: 'リスク区分',
      riskLabels: { LOW: '低リスク', MODERATE: '要注意', HIGH: '高リスク' },
      cnsLabels: { HIGH: '良好な脳移行', MODERATE: '中程度', LIMITED: '末梢限局/低透過' },
      hergFlagLabels: {
        basic_amine_lipophilic: '塩基性アミン＋高脂溶性 hERG 警戒',
        high_aromatic_clogp: '多芳香環・高 cLogP による hERG 結合懸念',
        narrow_qtc_margin: 'hERG IC50 < 5 µM または安全域 < 30×（cLogP 低減を推奨）',
        clean_herg_profile: 'hERG 心毒性プロファイル良好（十分な安全域）',
      },
    },
    bioisostere: {
      title: '生物学的等価体・骨格ホッピング最適化エンジン（Bioisostere & Scaffold Hopping）',
      subtitle: 'ベンゼン環・カルボン酸・アミド等の母核を等価体置換し、特許新規性（1-Tanimoto）・Fsp³・hERG・結合自由エネルギー ΔΔG を即時比較します',
      parentBadge: '母核基準',
      colStrategy: '等価体 / 骨格ホップ戦略',
      colNovelty: '特許新規性',
      colDeltaLogS: 'ΔLogS',
      colDeltaFsp3: 'ΔFsp³',
      colDeltaSa: 'ΔSA 難度',
      colDeltaHerg: 'ΔhERG IC50',
      colDeltaDdg: 'Δドッキング ΔG',
      colActions: '操作',
      inspectBtn: 'この骨格を解析',
      addBtn: '候補へ追加',
      strategies: {
        phenyl_to_pyridine: {
          label: 'ベンゼン環 → ピリジン（アザ等価体）',
          rationale: 'cLogP を低減し、水溶性向上と hERG リスク軽減を両立',
        },
        phenyl_to_pyrimidine: {
          label: 'ベンゼン環 → ピリミジン（極性骨格ホップ）',
          rationale: '脂溶性と CYP3A4 代謝負荷を大幅に低減',
        },
        phenyl_to_sp3_cycloalkyl: {
          label: 'ベンゼン環 → 飽和シクロアルキル（脱平面化）',
          rationale: 'Fsp³ を高め、結晶性低減と新規特許空間を開拓',
        },
        acid_to_tetrazole: {
          label: 'カルボン酸 → 1H-テトラゾール',
          rationale: '同等の pKa (~4.9) を維持しつつ膜透過性と半減期を改善',
        },
        amide_to_oxadiazole: {
          label: 'アミド → 1,2,4-オキサジアゾール（HBD 除去）',
          rationale: '水素結合供与体を除去して P-gp 排出を抑制し経口/CNS 曝露を改善',
        },
        chloro_to_fluoro_pyridine: {
          label: 'クロロ芳香環 → フルオロピリジン',
          rationale: '脂溶性負荷を軽減し芳香環酸化軟点をブロック',
        },
        morpholine_solubilizer: {
          label: 'アミン/エーテル → モルホリン環（可溶化・低 hERG）',
          rationale: '塩基性 pKa を弱め hERG リスク低減と溶解度改善を実現',
        },
      },
    },
    fep: {
      title: '相対結合自由エネルギー摂動ネットワーク（FEP Graph）＆ポケット水分子置換解析',
      subtitle: 'バッチ内候補間の ΔΔG 摂動ネットワークと熱力学的閉回路誤差を検証し、置換により親和性向上が見込める高エネルギー水分子を可視化します',
      cycleErrorLabel: '閉回路誤差 (Cycle Closure)',
      convergedBadge: '収束 (<0.5 kcal/mol)',
      moderateBadge: '中程度の揺らぎ',
      bestEdgeLabel: '最良 ΔΔG 摂動エッジ',
      unhappyWatersLabel: '高エネルギー置換可能水',
      displaceGainLabel: '推定置換ゲイン',
      graphCaption: '緑の実線は結合親和性向上（ΔΔG < 0）、破線は熱力学サイクル検証エッジを示します',
      cyclesTitle: '熱力学サイクル閉合チェック（3-Cycle Closure）',
      waterTableTitle: '結合ポケット水分子熱力学診断（WaterMap スタイル）',
      colWaterSite: '水分子サイト',
      colResidue: '近接残基',
      colWaterEnergy: 'ΔG_water (kcal/mol)',
      colWaterStatus: '熱力学状態',
      colGainTip: '置換ゲイン＆設計指針',
      waterStatusLabels: {
        UNHAPPY_DISPLACEABLE: '高エネルギー（置換推奨）',
        CONSERVED_BRIDGE: '保存水架橋（維持推奨）',
        BULK_LIKE: 'バルク近傍',
      },
      displacedTag: '選択リガンドで置換済',
      waterTips: {
        displace_lipophilic: 'メチル/シクロプロピル/フッ素置換基で高エネルギー水を置換',
        displace_polar: '水酸基/ニトリル基で水分子を置換し直接水素結合を形成',
        preserve_hbond_bridge: '安定水素結合水橋：無理に排除せず受容体幾何学を維持',
        solvent_front_tail: '溶媒露出領域：可溶化基導入による PK 調整に最適',
      },
    },
    tpp: {
      title: '目標製品プロファイル（TPP）合否判定マトリクス＆棄却要因帰属',
      subtitle: '薬効・経口 F%/P-gp・hERG/Tox21 安全域・溶解度・合成難度・薬らしさを統合し、前臨床候補（PCC）選定基準の合否と棄却理由を可視化します',
      readyLabel: 'PCC 選定基準達成',
      conditionalLabel: '条件付き最適化',
      vetoedLabel: '棄却トリガーあり',
      presets: {
        oral_fic: '経口 First-in-Class',
        cns_bic: 'CNS Best-in-Class',
        fast_follow: 'Fast-Follow 迅速探索',
      },
      gateLabels: {
        potency: '標的薬効',
        oral_pk: '経口 F% / 排出',
        cardiac_safety: 'hERG / 毒性域',
        solubility: '水溶性 LogS',
        synthesizability: 'SA / PAINS',
        druglikeness: '薬らしさ QED',
      },
      verdictLabels: {
        READY_FOR_PCC: 'PCC 推奨',
        CONDITIONAL_OPT: '条件付き最適化',
        VETOED: '棄却 (Veto)',
      },
      statusShort: { PASS: '合格', WARNING: '警告', VETO: '棄却' },
      colCandidate: '候補分子',
      colVerdict: '総合判定',
      colVetoAttribution: '棄却・ボトルネック要因',
      noVetoText: '棄却要因なし',
      reportTppSyncPrefix: 'TPP 適合',
    },
  },
  en: {
    safety: {
      title: 'Preclinical Cardiac Safety (hERG), CYP DDI Inhibition & P-gp Efflux',
      subtitle: 'Quantifies hERG K+ channel IC50 and QTc margin from basic amine/lipophilic pharmacophores, 4-isoform CYP DDI inhibition risk, and P-gp BBB efflux ratio',
      hergIc50Label: 'Predicted hERG IC50',
      hergMarginLabel: 'hERG Margin (IC50/Cmax)',
      qtcRiskLabel: 'QTc Prolongation Risk',
      pgpErLabel: 'P-gp Efflux Ratio (ER)',
      kpuuLabel: 'Predicted Brain Kp,uu',
      cnsVerdictLabel: 'CNS Penetration',
      cypDdiTitle: 'CYP450 Drug-Drug Interaction (DDI) Inhibition Profile',
      ddiIsoform: 'CYP Isoform',
      ddiRisk: 'Inhibition Risk',
      ddiIc50: 'Est. IC50',
      ddiLevel: 'Risk Tier',
      riskLabels: { LOW: 'Low Risk', MODERATE: 'Moderate', HIGH: 'High Risk' },
      cnsLabels: { HIGH: 'High CNS', MODERATE: 'Moderate CNS', LIMITED: 'Peripheral / Limited' },
      hergFlagLabels: {
        basic_amine_lipophilic: 'Basic amine + lipophilic hERG pharmacophore alert',
        high_aromatic_clogp: 'Multi-aromatic high cLogP increases hERG channel binding',
        narrow_qtc_margin: 'hERG IC50 < 5 µM or safety margin < 30× (lower cLogP or add polarity)',
        clean_herg_profile: 'Clean hERG cardiac profile with comfortable margin',
      },
    },
    bioisostere: {
      title: 'Bioisostere & Core Scaffold Hopping Engine',
      subtitle: 'Moves beyond peripheral R-groups by executing classic medicinal chemistry bioisostere & core replacements, quantifying patent novelty (1−Tanimoto), Fsp³, hERG, and ΔΔG',
      parentBadge: 'Parent Core',
      colStrategy: 'Bioisostere / Scaffold Hop Strategy',
      colNovelty: 'Patent Novelty',
      colDeltaLogS: 'ΔLogS',
      colDeltaFsp3: 'ΔFsp³',
      colDeltaSa: 'ΔSA Score',
      colDeltaHerg: 'ΔhERG IC50',
      colDeltaDdg: 'ΔDocking ΔG',
      colActions: 'Actions',
      inspectBtn: 'Inspect Hop',
      addBtn: 'Add Candidate',
      strategies: {
        phenyl_to_pyridine: {
          label: 'Phenyl → Pyridine (Aza-Bioisostere)',
          rationale: 'Lowers cLogP by ~0.8–1.2 to improve aqueous solubility and reduce hERG',
        },
        phenyl_to_pyrimidine: {
          label: 'Phenyl → Pyrimidine (Diazine Polar Hop)',
          rationale: 'Strongly reduces lipophilicity and CYP3A4 metabolic load',
        },
        phenyl_to_sp3_cycloalkyl: {
          label: 'Phenyl → Saturated Cycloalkyl (Escape from Flatland)',
          rationale: 'Raises Fsp³ 3D character, disrupts crystal packing, and opens novel IP space',
        },
        acid_to_tetrazole: {
          label: 'Carboxylic Acid → 1H-Tetrazole',
          rationale: 'Preserves pKa (~4.9) electrostatics while improving permeability and t½',
        },
        amide_to_oxadiazole: {
          label: 'Amide → 1,2,4-Oxadiazole (HBD Removal)',
          rationale: 'Removes amide N-H donor to reduce P-gp efflux and boost oral/CNS exposure',
        },
        chloro_to_fluoro_pyridine: {
          label: 'Chloro-Aryl → Fluoro-Pyridine',
          rationale: 'Cuts lipophilic bulk while blocking aryl oxidative soft-spots',
        },
        morpholine_solubilizer: {
          label: 'Amine/Ether → Morpholine Ring (hERG & Solubility)',
          rationale: 'Inductive oxygen attenuates amine pKa, lowering hERG and raising LogS',
        },
      },
    },
    fep: {
      title: 'FEP Relative Binding Free Energy Network & Pocket WaterMap Displacement',
      subtitle: 'Builds a closed-cycle ΔΔG perturbation graph across the candidate series with cycle-closure validation, and flags high-energy pocket waters for affinity gains',
      cycleErrorLabel: 'Cycle Closure Error',
      convergedBadge: 'Converged (<0.5 kcal/mol)',
      moderateBadge: 'Moderate Variance',
      bestEdgeLabel: 'Top Perturbation Edge',
      unhappyWatersLabel: 'Unhappy Displaceable Waters',
      displaceGainLabel: 'Projected Displacement Gain',
      graphCaption: 'Green solid edges mark favorable affinity gains (ΔΔG < 0); dashed chords close thermodynamic cycles',
      cyclesTitle: 'Thermodynamic Cycle Closure Verification (3-Cycles)',
      waterTableTitle: 'Pocket Hydration Site Thermodynamics (WaterMap-Style)',
      colWaterSite: 'Water Site',
      colResidue: 'Nearby Residue',
      colWaterEnergy: 'ΔG_water (kcal/mol)',
      colWaterStatus: 'Thermodynamic State',
      colGainTip: 'Displacement Gain & Design Tip',
      waterStatusLabels: {
        UNHAPPY_DISPLACEABLE: 'Unhappy (Displaceable)',
        CONSERVED_BRIDGE: 'Conserved Bridge (Keep)',
        BULK_LIKE: 'Bulk-Like',
      },
      displacedTag: 'Already displaced by ligand',
      waterTips: {
        displace_lipophilic: 'Introduce methyl/cyclopropyl/fluoro vector to displace high-energy water',
        displace_polar: 'Replace water with polar -OH/-CN group forming direct residue H-bond',
        preserve_hbond_bridge: 'Stabilizing H-bond water bridge: preserve rather than displace',
        solvent_front_tail: 'Solvent-exposed zone: ideal handle for solubilizing PK groups',
      },
    },
    tpp: {
      title: 'Target Product Profile (TPP) Go/No-Go Compliance Matrix & Veto Attribution',
      subtitle: 'Consolidates potency, oral F%/P-gp, hERG & Tox21 safety margin, solubility, SA/PAINS, and QED against configurable preclinical candidate (PCC) thresholds',
      readyLabel: 'PCC Ready',
      conditionalLabel: 'Optimize',
      vetoedLabel: 'Vetoed',
      presets: {
        oral_fic: 'Oral First-in-Class',
        cns_bic: 'CNS Best-in-Class',
        fast_follow: 'Fast-Follow Backup',
      },
      gateLabels: {
        potency: 'Potency',
        oral_pk: 'Oral F% / P-gp',
        cardiac_safety: 'hERG / Tox21',
        solubility: 'Solubility',
        synthesizability: 'SA / PAINS',
        druglikeness: 'QED / Ro5',
      },
      verdictLabels: {
        READY_FOR_PCC: 'Ready for PCC',
        CONDITIONAL_OPT: 'Optimize',
        VETOED: 'Vetoed',
      },
      statusShort: { PASS: 'Pass', WARNING: 'Warn', VETO: 'Veto' },
      colCandidate: 'Candidate',
      colVerdict: 'PCC Verdict',
      colVetoAttribution: 'Veto / Bottleneck Attribution',
      noVetoText: 'No veto triggers',
      reportTppSyncPrefix: 'TPP Ready',
    },
  },
};
