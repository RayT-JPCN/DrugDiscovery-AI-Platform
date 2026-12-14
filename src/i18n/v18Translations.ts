import type { Locale } from './types';
import type { CypSoftSpotId, MpoProfileId, SarPairCategory } from '../scientific/medicinalChemistry';

export interface V18TranslationBundle {
  mpo: {
    title: string;
    subtitle: string;
    presetLabel: string;
    presets: Record<MpoProfileId, { label: string; hint: string }>;
    weightSol: string;
    weightSaf: string;
    weightDrug: string;
    weightPot: string;
    resetBtn: string;
    activeProfileBadge: string;
    rankShiftNote: string;
    bbbPreferred: string;
    covalentTolerated: string;
  };
  mmp: {
    title: string;
    subtitle: string;
    cliffCountLabel: string;
    maxSaliLabel: string;
    topCliffLabel: string;
    colPair: string;
    colSim: string;
    colTransform: string;
    colDeltas: string;
    colSali: string;
    colClass: string;
    categories: Record<SarPairCategory, string>;
    emptyNote: string;
  };
  cyp: {
    title: string;
    subtitle: string;
    stabilityLabel: string;
    clearanceLabel: string;
    softSpotsLabel: string;
    stabilityTiers: Record<'STABLE' | 'MODERATE' | 'LABILE', string>;
    clearanceTiers: Record<'LOW' | 'MODERATE' | 'HIGH', string>;
    noSoftSpots: string;
    halfLifeGainPrefix: string;
    inspectBlockedBtn: string;
    siteLabels: Record<CypSoftSpotId, { name: string; strategy: string }>;
  };
  diagram2d: {
    title: string;
    subtitle: string;
    exportSvgBtn: string;
    exportedToast: string;
    legendHBond: string;
    legendCovalent: string;
    legendPi: string;
    legendHydrophobic: string;
  };
  dmtaSync: {
    pkpdCalibratedBadge: string;
    reportBannerTitle: string;
    reportBannerSubtitle: string;
    cloudSyncedNote: string;
  };
}

export const V18_TRANSLATIONS: Record<Locale, V18TranslationBundle> = {
  zh: {
    mpo: {
      title: '适应症驱动 MPO 多目标打分与权重调节',
      subtitle: '按疾病适应症切换多目标优化（MPO）预设或微调四维权重滑块，实时重算全批次分子优先级、帕累托前沿与口服/中枢/共价约束',
      presetLabel: '适应症模板',
      presets: {
        oral_peripheral: { label: '外周口服 (Oral)', hint: '均衡溶解度与安全窗，适度降低中枢 BBB 暴露' },
        cns_penetrant: { label: '中枢神经 (CNS)', hint: '奖励 BBB 穿透、TPSA ≤ 90 Å² 与低分子量' },
        covalent_kinase: { label: '共价激酶 (Covalent)', hint: '强化亲和力权重并豁免预期迈克尔共价弹头罚分' },
        safety_first: { label: '安全优先 (Safety-First)', hint: '最大化 Tox21 低毒权重与适用域稳健性' },
      },
      weightSol: '水溶性 (ESOL)',
      weightSaf: '安全性 (Tox21)',
      weightDrug: '类药性 (QED/Ro5)',
      weightPot: '亲和力 (Docking)',
      resetBtn: '重置模板',
      activeProfileBadge: '当前 MPO 模式',
      rankShiftNote: '已按自定义 MPO 实时重排全批次优先级',
      bbbPreferred: 'BBB 入脑加权',
      covalentTolerated: '共价弹头豁免',
    },
    mmp: {
      title: '匹配分子对（MMP）与活性悬崖（Activity Cliff / SALI）分析',
      subtitle: '自动识别结构高度相似但综合评分或结合自由能（ΔG）发生跃变的构效悬崖分子对，定位决定活性与安全性的关键取代差异',
      cliffCountLabel: '检出活性悬崖对',
      maxSaliLabel: '最高 SALI 指数',
      topCliffLabel: '首要构效悬崖对',
      colPair: '匹配分子对 (A → B)',
      colSim: 'Tanimoto',
      colTransform: '关键理化/结构变化',
      colDeltas: 'Δ评分 / ΔΔG / ΔLogS',
      colSali: 'SALI 指数',
      colClass: 'SAR 类型',
      categories: {
        ACTIVITY_CLIFF: '活性悬崖',
        SMOOTH_SAR: '平滑 SAR',
        SCAFFOLD_HOP: '骨架跃迁',
      },
      emptyNote: '至少需要 2 个候选分子才能计算匹配分子对与活性悬崖。',
    },
    cyp: {
      title: 'CYP3A4 / 2D6 代谢软点定位与阻断修饰策略',
      subtitle: '识别易被细胞色素 P450 氧化代谢的脆弱基团，并自动生成氟代/环化/砜基阻断类似物以延长体内半衰期（t½）',
      stabilityLabel: '代谢稳定性预测',
      clearanceLabel: '预估肝清除率',
      softSpotsLabel: '检出代谢软点',
      stabilityTiers: { STABLE: '稳定', MODERATE: '中等', LABILE: '易代谢' },
      clearanceTiers: { LOW: '低清除', MODERATE: '中等清除', HIGH: '高清除风险' },
      noSoftSpots: '未检出明显 CYP3A4 / 2D6 高危代谢软点，母核氧化稳定性良好。',
      halfLifeGainPrefix: '预计 t½ 延长',
      inspectBlockedBtn: '探索阻断类似物',
      siteLabels: {
        n_dealkylation: {
          name: '叔胺 / N-甲基脱烷基位点',
          strategy: '替换为吗啉环锁定或 N-CD3/环丙基阻断氧化脱甲基',
        },
        o_demethylation: {
          name: '芳甲氧基 O-脱甲基位点',
          strategy: '以二氟甲氧基 (-OCHF2) 或三氟甲氧基 (-OCF3) 生物电子等排替换',
        },
        para_aryl_hydroxylation: {
          name: '富电子苯环对位羟基化位点',
          strategy: '在苯环对位引入氟原子 (para-F) 阻断 CYP 环氧化代谢',
        },
        benzylic_oxidation: {
          name: '苄位亚甲基 (Ar-CH2-) 氧化位点',
          strategy: '采用偕二氟代 (-CF2-) 或杂芳环氮取代降低苄位 C-H 活性',
        },
        thioether_sulfoxidation: {
          name: '硫醚 S-氧化代谢位点',
          strategy: '氧化锁定为砜基 (-SO2-) 或替换为醚键/亚甲基',
        },
        aliphatic_omega_oxidation: {
          name: '柔性脂肪链 ω-羟基化位点',
          strategy: '末端氟代封端或成环刚性化降低柔性链氧化清除',
        },
      },
    },
    diagram2d: {
      title: '2D 蛋白-配体相互作用平面图（PoseView 风格）',
      subtitle: '将 3D 对接最佳构象投影为论文/汇报级 2D 残基相互作用图，展示氢键、共价键、π-堆积与疏水接触距离，支持一键导出矢量 SVG',
      exportSvgBtn: '导出 2D 矢量图 (.svg)',
      exportedToast: '已导出 2D 蛋白-配体相互作用图 (.svg)',
      legendHBond: '氢键 H-Bond',
      legendCovalent: '共价键 Covalent',
      legendPi: 'π-堆积 Pi-Stacking',
      legendHydrophobic: '疏水接触 Hydrophobic',
    },
    dmtaSync: {
      pkpdCalibratedBadge: '已联动湿实验实测 Ki 校准',
      reportBannerTitle: '已同步 DMTA 湿实验校准数据与 MPO 权重',
      reportBannerSubtitle: '生成 AI 科研报告时将自动把实测 Ki/LogS 残差、RMSE 及当前 MPO 适应症模板注入 Gemini 推理上下文。',
      cloudSyncedNote: '云端同步已就绪',
    },
  },
  ja: {
    mpo: {
      title: '疾患領域別 MPO 多目的スコアリング＆重み調整',
      subtitle: '疾患プロファイルに応じた MPO テンプレート切替と 4 次元スライダーにより、全候補順位・パレート境界・CNS/共有結合制約を即時再計算します',
      presetLabel: '適応症テンプレート',
      presets: {
        oral_peripheral: { label: '末梢経口 (Oral)', hint: '溶解性と安全性のバランス重視、不要な脳移行を抑制' },
        cns_penetrant: { label: '中枢移行 (CNS)', hint: 'BBB 透過・TPSA ≤ 90 Å²・低分子量を優遇' },
        covalent_kinase: { label: '共有結合キナーゼ', hint: '結合親和性重視、意図的なマイケル弾頭を許容' },
        safety_first: { label: '安全性最優先', hint: 'Tox21 低毒性・適用領域の信頼性を最大化' },
      },
      weightSol: '水溶性 (ESOL)',
      weightSaf: '安全性 (Tox21)',
      weightDrug: 'ドラッグライクネス',
      weightPot: '親和性 (Docking)',
      resetBtn: 'リセット',
      activeProfileBadge: '適用中 MPO',
      rankShiftNote: 'カスタム MPO 設定で全候補をリアルタイム再順位付け済み',
      bbbPreferred: 'BBB 移行加点',
      covalentTolerated: '共有結合弾頭許容',
    },
    mmp: {
      title: '一致分子対（MMP）＆活性クリフ（Activity Cliff / SALI）解析',
      subtitle: '類似構造でありながらスコアや結合エネルギー（ΔG）が急変する SAR クリフ対を自動抽出し、鍵となる置換基変換を可視化します',
      cliffCountLabel: '検出クリフ対',
      maxSaliLabel: '最大 SALI 指数',
      topCliffLabel: '最重要 SAR クリフ対',
      colPair: '一致分子対 (A → B)',
      colSim: 'Tanimoto',
      colTransform: '主要構造・物性変化',
      colDeltas: 'Δスコア / ΔΔG / ΔLogS',
      colSali: 'SALI 指数',
      colClass: 'SAR 分類',
      categories: {
        ACTIVITY_CLIFF: '活性クリフ',
        SMOOTH_SAR: '平滑 SAR',
        SCAFFOLD_HOP: '骨格ホップ',
      },
      emptyNote: 'MMP・活性クリフ解析には最低 2 件の候補分子が必要です。',
    },
    cyp: {
      title: 'CYP3A4 / 2D6 代謝ソフトスポット検出＆ブロック戦略',
      subtitle: 'P450 による酸化代謝を受けやすい脆弱部位を特定し、フッ素化・環化・スルホン化による半減期（t½）延長アナログを提案します',
      stabilityLabel: '代謝安定性予測',
      clearanceLabel: '推定肝クリアランス',
      softSpotsLabel: '検出ソフトスポット',
      stabilityTiers: { STABLE: '安定', MODERATE: '中程度', LABILE: '代謝脆弱' },
      clearanceTiers: { LOW: '低クリアランス', MODERATE: '中程度', HIGH: '高クリアランス懸念' },
      noSoftSpots: '主要な CYP3A4 / 2D6 高リスク代謝部位は検出されませんでした。',
      halfLifeGainPrefix: '予想 t½ 延長',
      inspectBlockedBtn: 'ブロック類縁体を探索',
      siteLabels: {
        n_dealkylation: {
          name: '三級アミン / N-脱メチル部位',
          strategy: 'モルホリン環固定または N-CD3/シクロプロピル置換で脱アルキル化を阻止',
        },
        o_demethylation: {
          name: 'アリールメトキシ O-脱メチル部位',
          strategy: '-OCHF2 または -OCF3 バイオアイソスター置換で代謝遮断',
        },
        para_aryl_hydroxylation: {
          name: '電子豊富フェニル環パラ位水酸化部位',
          strategy: 'パラ位フッ素導入 (para-F) により CYP 芳香環水酸化を阻止',
        },
        benzylic_oxidation: {
          name: 'ベンジル位メチレン (Ar-CH2-) 酸化部位',
          strategy: 'ジェムジフルオロ化 (-CF2-) でベンジル位 C-H 酸化を抑制',
        },
        thioether_sulfoxidation: {
          name: 'チオエーテル S-酸化部位',
          strategy: 'スルホン (-SO2-) への酸化固定またはエーテル置換',
        },
        aliphatic_omega_oxidation: {
          name: '柔軟脂肪族鎖 ω-酸化部位',
          strategy: '末端フッ素キャップまたは環化による剛直化',
        },
      },
    },
    diagram2d: {
      title: '2D タンパク質-リガンド相互作用図（PoseView 風）',
      subtitle: '3D ドッキング複合体をレポート・論文向けの 2D 残基相互作用図へ投影し、水素結合・共有結合・π-スタッキング・疎水距離を SVG 出力可能にします',
      exportSvgBtn: '2D SVG 出力 (.svg)',
      exportedToast: '2D 相互作用図 (.svg) を出力しました',
      legendHBond: '水素結合 H-Bond',
      legendCovalent: '共有結合 Covalent',
      legendPi: 'π-スタッキング',
      legendHydrophobic: '疎水相互作用',
    },
    dmtaSync: {
      pkpdCalibratedBadge: '実測 Ki で較正済み',
      reportBannerTitle: 'DMTA 実測較正データ＆MPO 設定を同期済み',
      reportBannerSubtitle: 'AI レポート生成時に実測 Ki/LogS・RMSE および適用中の MPO テンプレートを自動で Gemini 推論へ反映します。',
      cloudSyncedNote: 'クラウド同期対応',
    },
  },
  en: {
    mpo: {
      title: 'Indication-Driven MPO Scoring & Weight Optimizer',
      subtitle: 'Switch indication-specific Multi-Parameter Optimization (MPO) presets or tune 4D weight sliders to live-recompute rankings, Pareto fronts, and CNS/covalent rules',
      presetLabel: 'Indication Preset',
      presets: {
        oral_peripheral: { label: 'Oral Peripheral', hint: 'Balances solubility & safety while limiting unwanted CNS exposure' },
        cns_penetrant: { label: 'CNS Penetrant', hint: 'Rewards BBB permeation, TPSA ≤ 90 Å², and lower MW' },
        covalent_kinase: { label: 'Covalent Kinase', hint: 'Prioritizes binding potency & tolerates intentional Michael warheads' },
        safety_first: { label: 'Safety-First', hint: 'Maximizes Tox21 safety margin and chemical applicability domain' },
      },
      weightSol: 'Solubility (ESOL)',
      weightSaf: 'Safety (Tox21)',
      weightDrug: 'Drug-Likeness (QED)',
      weightPot: 'Potency (Docking)',
      resetBtn: 'Reset Preset',
      activeProfileBadge: 'Active MPO Profile',
      rankShiftNote: 'Live-ranked across all candidates with custom MPO profile',
      bbbPreferred: 'BBB Rewarded',
      covalentTolerated: 'Warhead Tolerated',
    },
    mmp: {
      title: 'Matched Molecular Pairs (MMP) & Activity Cliff (SALI) Analyzer',
      subtitle: 'Automatically flags structurally similar pairs with sharp composite score or docking ΔG shifts (high SALI) to isolate key medicinal chemistry switches',
      cliffCountLabel: 'Activity Cliffs Found',
      maxSaliLabel: 'Max SALI Index',
      topCliffLabel: 'Top SAR Cliff Pair',
      colPair: 'Matched Pair (A → B)',
      colSim: 'Tanimoto',
      colTransform: 'Key Structural / Property Shift',
      colDeltas: 'ΔScore / ΔΔG / ΔLogS',
      colSali: 'SALI Index',
      colClass: 'SAR Class',
      categories: {
        ACTIVITY_CLIFF: 'Activity Cliff',
        SMOOTH_SAR: 'Smooth SAR',
        SCAFFOLD_HOP: 'Scaffold Hop',
      },
      emptyNote: 'At least 2 candidates are required to compute Matched Molecular Pairs and Activity Cliffs.',
    },
    cyp: {
      title: 'CYP3A4 / 2D6 Metabolic Soft-Spot Detector & Blocker',
      subtitle: 'Pinpoints P450 oxidative liabilities and proposes validated fluorinated, cyclized, or sulfone-locked analogs to extend plasma half-life (t½)',
      stabilityLabel: 'Metabolic Stability',
      clearanceLabel: 'Est. Hepatic CL',
      softSpotsLabel: 'Detected Soft-Spots',
      stabilityTiers: { STABLE: 'Stable', MODERATE: 'Moderate', LABILE: 'Labile' },
      clearanceTiers: { LOW: 'Low CL', MODERATE: 'Moderate CL', HIGH: 'High CL Risk' },
      noSoftSpots: 'No major CYP3A4 / 2D6 oxidative soft-spots detected; core metabolic stability is favorable.',
      halfLifeGainPrefix: 'Est. t½ gain',
      inspectBlockedBtn: 'Inspect Blocked Analog',
      siteLabels: {
        n_dealkylation: {
          name: 'Tertiary Amine / N-Dealkylation',
          strategy: 'Lock into morpholine ring or use N-CD3 / cyclopropyl to block N-demethylation',
        },
        o_demethylation: {
          name: 'Aryl Methoxy O-Demethylation',
          strategy: 'Replace -OCH3 with -OCHF2 or -OCF3 bioisostere to suppress CYP2D6 cleavage',
        },
        para_aryl_hydroxylation: {
          name: 'Electron-Rich Phenyl para-Hydroxylation',
          strategy: 'Install para-F substituent to block CYP aromatic epoxidation/hydroxylation',
        },
        benzylic_oxidation: {
          name: 'Benzylic Methylene (Ar-CH2-) Oxidation',
          strategy: 'Introduce gem-difluoro (-CF2-) or heteroaryl N to deactivate benzylic C-H',
        },
        thioether_sulfoxidation: {
          name: 'Thioether S-Oxidation',
          strategy: 'Pre-oxidize to sulfone (-SO2-) or swap for ether/methylene linker',
        },
        aliphatic_omega_oxidation: {
          name: 'Flexible Aliphatic ω-Hydroxylation',
          strategy: 'Cap terminal alkyl chain with fluorine or rigidify into a saturated ring',
        },
      },
    },
    diagram2d: {
      title: '2D Protein-Ligand Interaction Diagram (PoseView Style)',
      subtitle: 'Projects the active 3D docking pose into a publication-ready 2D residue contact diagram with H-Bond, Covalent, Pi-Stacking & Hydrophobic Å distances + vector SVG export',
      exportSvgBtn: 'Export 2D SVG (.svg)',
      exportedToast: 'Exported 2D protein-ligand interaction diagram (.svg)',
      legendHBond: 'H-Bond',
      legendCovalent: 'Covalent',
      legendPi: 'Pi-Stacking',
      legendHydrophobic: 'Hydrophobic',
    },
    dmtaSync: {
      pkpdCalibratedBadge: 'Wet-Lab Ki Calibrated',
      reportBannerTitle: 'DMTA Wet-Lab Calibration & MPO Profile Synced',
      reportBannerSubtitle: 'Experimental Ki/LogS residuals, RMSE, and the active MPO indication preset will be grounded directly into Gemini report synthesis.',
      cloudSyncedNote: 'Cloud sync ready',
    },
  },
};
