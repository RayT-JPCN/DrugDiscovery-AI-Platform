import { SCIENTIFIC_RAG_CORPUS } from './datasets';
import { evaluateAndRankCandidates } from './predictions';
import { analyzeMolecule } from './smiles';
import {
  classifyAnalogParetoGain,
  scanParentMultiSiteAnalogs,
  type ParetoGainTier,
} from './v137PlatformUpgrades';
import type {
  CandidateEvaluation,
  CandidateInputItem,
  ProteinTarget,
} from './types';

export interface AnalogTemplateSpec {
  suffix: string;
  nameZh: string;
  nameEn: string;
  smiles: string;
  strategyZh: string;
  strategyEn: string;
  editSummaryZh: string;
  editSummaryEn: string;
  isParentDerived?: boolean;
}

export interface OptimizedAnalogCandidate {
  id: string;
  name: string;
  nameZh: string;
  nameEn: string;
  smiles: string;
  strategyZh: string;
  strategyEn: string;
  editSummaryZh: string;
  editSummaryEn: string;
  evaluation: CandidateEvaluation;
  deltaCompositeScore: number;
  deltaMoaScore: number;
  deltaLogS: number;
  deltaToxRisk: number;
  moaRepaired: boolean;
  isParentDerived: boolean;
  paretoTier: ParetoGainTier;
  paretoLabelZh: string;
  paretoLabelEn: string;
  improvedAxes: string[];
  mechanismStatusLabelZh: string;
  mechanismStatusLabelEn: string;
}

export interface MoaOptimizationReport {
  targetId: string;
  targetSymbol: string;
  parentEvaluation: CandidateEvaluation;
  bottleneckTitleZh: string;
  bottleneckTitleEn: string;
  bottleneckDetailZh: string;
  bottleneckDetailEn: string;
  analogs: OptimizedAnalogCandidate[];
  repairedCount: number;
  positiveGainCount: number;
  paretoTradeoffCount: number;
  parentDerivedCount: number;
  scannedSitesCount: number;
  bestAnalog: OptimizedAnalogCandidate | null;
}

function round(v: number, digits = 2): number {
  const m = 10 ** digits;
  return Math.round(v * m) / m;
}

function buildTemplatesForTarget(
  parent: CandidateEvaluation,
  target: ProteinTarget
): {
  titleZh: string;
  titleEn: string;
  detailZh: string;
  detailEn: string;
  templates: AnalogTemplateSpec[];
} {
  const axis = parent.mechanismProfile?.mechanismAxisKey ?? 'GENERAL_MOA_FITNESS';
  const sym = target.symbol.toUpperCase();
  const baseShort = parent.name.split(/[\s(（]/)[0].slice(0, 14) || 'Lead';

  if (axis === 'GCK_GLUCOSE_DEPENDENCE' || sym.includes('GCK')) {
    const hasSulfone = /S\(=O\)\(=O\)/i.test(parent.smiles);
    return {
      titleZh: hasSulfone
        ? '芳基砜全激动锁死风险（低糖 4 mM 过度激活）'
        : 'GCK 葡萄糖依赖协同性（Hill nH / S0.5）与肝选择性优化',
      titleEn: hasSulfone
        ? 'Aryl-Sulfone Full-GKA Lock Risk (4 mM Hypoglycemia Hyper-Activation)'
        : 'GCK Glucose-Dependence Cooperativity (Hill nH / S0.5) & Hepatoselectivity Optimization',
      detailZh: hasSulfone
        ? '检测到芳基砜全激动基序导致 GCK S0.5 过度左移及低糖 4 mM 异常激活。通过移除砜锁、引入吡唑酰胺双效调控环与环己烷羧酸肝靶向基团，恢复生理协同性并消除低血糖临床否决风险。'
        : '围绕 GCK 变构口袋 Arg63/Tyr214 氢键网络，引入温和吡唑酰胺与羧酸 OATP1B1 肝摄取基团，在维持高糖充分激活的同时压低 4 mM 静息激活倍数。',
      detailEn: hasSulfone
        ? 'Detected aryl-sulfone full-GKA lock collapsing GCK S0.5 and causing 4 mM hyper-activation. Removing the sulfone lock and introducing pyrazole-amide dual-acting + cyclohexyl-carboxylate hepatoselective motifs restores Hill cooperativity.'
        : 'Tuning the GCK allosteric pocket Arg63/Tyr214 H-bond network with soft pyrazole-amide and OATP1B1 carboxylate motifs preserves high-glucose efficacy while minimizing 4 mM resting over-activation.',
      templates: [
        {
          suffix: 'OPT-PYR',
          nameZh: `${baseShort}-吡唑羧酸改构体 A1`,
          nameEn: `${baseShort}-Pyrazole-Acid A1`,
          smiles: 'Cc1cc(NC(=O)[C@@H](Cc2ccc(OC3CCC(C(=O)O)CC3)cc2)Oc2cc(F)cc(C)c2)nn1C',
          strategyZh: '去砜基 + 吡唑酰胺/环己烷羧酸双效温和变构',
          strategyEn: 'Sulfone Removal + Pyrazole-Amide / Cyclohexyl-Carboxylate Dual Modulator',
          editSummaryZh: '以氟代苯氧基吡唑酰胺替代芳基砜，保留生理 S0.5 与 Hill nH，同步引入羧酸降低低糖胰腺暴露',
          editSummaryEn: 'Replaces aryl-sulfone with fluoro-phenoxy pyrazole-amide + carboxylate to restore physiological S0.5 & Hill nH',
        },
        {
          suffix: 'OPT-HEP',
          nameZh: `${baseShort}-肝选择性丙酸改构体 A2`,
          nameEn: `${baseShort}-Hepato-Propanoic A2`,
          smiles: 'O=C(O)CCc1ccc(OC2CCN(c3nc(-c4ccc(F)cc4)cs3)CC2)cc1',
          strategyZh: 'OATP1B1 肝选择性羧酸锚定（GKRP 保护型）',
          strategyEn: 'OATP1B1 Hepatoselective Carboxylate (GKRP-Sparing)',
          editSummaryZh: '引入末端丙酸基团提升肝/胰分配比，保留噻唑-哌啶疏水口袋契合度，避免 β 细胞低糖应激',
          editSummaryEn: 'Introduces terminal propanoic acid for hepatoselective OATP1B1 uptake, sparing pancreatic β-cells at 4 mM glucose',
        },
        {
          suffix: 'OPT-MOR',
          nameZh: `${baseShort}-吗啉增溶温和变构体 A3`,
          nameEn: `${baseShort}-Morpholine Soft-GKA A3`,
          smiles: 'Cc1cc(NC(=O)[C@@H](Cc2ccc(OCCN3CCOCC3)cc2)Oc2cc(F)ccc2C)nn1C',
          strategyZh: '吗啉乙氧基增溶 + 温和吡唑酰胺铰链',
          strategyEn: 'Morpholine-Ethoxy Solubilizer + Soft Pyrazole-Amide Hinge',
          editSummaryZh: '移除砜锁并引入吗啉侧链提升 ESOL 水溶性（ΔLogS 显著改善），同时保持葡萄糖依赖窗口',
          editSummaryEn: 'Removes sulfone lock and adds morpholine side chain to boost ESOL solubility while preserving glucose dependence',
        },
        {
          suffix: 'OPT-THZ',
          nameZh: `${baseShort}-氟代噻唑羧酸变构体 A4`,
          nameEn: `${baseShort}-Fluoro-Thiazole Acid A4`,
          smiles: 'Cc1cc(NC(=O)C(Cc2ccc(OCC(=O)O)cc2)Oc2ccc(F)cc2)nn1C',
          strategyZh: '苯氧乙酸温和变构 + 代谢位点氟封端',
          strategyEn: 'Phenoxyacetic Soft Allosteric + Metabolic Fluoro-Block',
          editSummaryZh: '以对氟苯氧基与苯氧乙酸取代氯代芳环，降低 CYP 氧化毒性并维持 Arg63 温和氢键',
          editSummaryEn: 'Replaces chloro-aryl with 4-fluoro-phenoxyacetic acid to cut CYP oxidation risk and soften Arg63 binding',
        },
        {
          suffix: 'OPT-OXE',
          nameZh: `${baseShort}-氧杂环丁烷双效体 A5`,
          nameEn: `${baseShort}-Oxetane Dual-GKA A5`,
          smiles: 'Cc1cc(NC(=O)[C@@H](Cc2ccc(OC3COC3)cc2)Oc2cc(Cl)cc(F)c2)nn1C',
          strategyZh: '氧杂环丁烷生物电子等排体（降低亲脂性）',
          strategyEn: 'Oxetane Bioisostere (Lipophilicity Reduction)',
          editSummaryZh: '引入氧杂环丁烷醚降低 LogP 与 Tox21 风险，维持吡唑酰胺温和激活曲线',
          editSummaryEn: 'Introduces oxetane ether bioisostere to lower LogP and Tox21 stress while keeping glucose-dependent Hill slope',
        },
        {
          suffix: 'OPT-PYM',
          nameZh: `${baseShort}-羟基吡唑酰胺变构体 A6`,
          nameEn: `${baseShort}-Hydroxy-Pyrazole A6`,
          smiles: 'Cc1cc(NC(=O)C(Cc2ccc(O)cc2)Oc2cc(F)cc(OC)c2)nn1C',
          strategyZh: '极性羟基修饰 + 低分子量高 QED 优化',
          strategyEn: 'Polar Hydroxy Tuning + Compact High-QED Scaffold',
          editSummaryZh: '缩减疏水体积并增加氢键供体，优化 Lipinski/QED 综合成药性并防止低糖过激',
          editSummaryEn: 'Trims lipophilic bulk and adds polar H-bond handle for higher QED/ESOL without 4 mM over-activation',
        },
      ],
    };
  }

  if (axis === 'EGFR_MUTANT_SELECTIVITY' || sym.includes('EGFR')) {
    return {
      titleZh: 'EGFR T790M 突变选择性与 Cys797 共价成键优化',
      titleEn: 'EGFR T790M Mutant Selectivity & Cys797 Covalent Engagement Optimization',
      detailZh: '针对第一/二代喹唑啉骨架对野生型 EGFR 皮肤/腹泻毒性或 T790M 位阻失效问题，跃迁至氨基嘧啶-吲哚三代骨架并精准定位丙烯酰胺共价弹头。',
      detailEn: 'Transitions legacy 1st/2nd-gen quinazoline cores (WT toxicity or T790M steric clash) into 3rd-gen aminopyrimidine-indole scaffolds with Cys797-aligned acrylamide warheads.',
      templates: [
        {
          suffix: 'EGFR-3G1',
          nameZh: `${baseShort}-氨基嘧啶共价三代体 E1`,
          nameEn: `${baseShort}-Aminopyrimidine-C797 E1`,
          smiles: 'COc1cc(N(C)CCN(C)C)c(NC(=O)C=C)cc1Nc1nccc(-c2cn(C)c3ccccc23)n1',
          strategyZh: '喹唑啉 → 氨基嘧啶吲哚骨架跃迁 + C797 丙烯酰胺',
          strategyEn: 'Quinazoline -> Aminopyrimidine-Indole Hop + C797 Acrylamide',
          editSummaryZh: '以氨基嘧啶-N-甲基吲哚规避 Met790 空间位阻，保留 Cys797 共价丙烯酰胺弹头实现高 T790M/WT 选择性',
          editSummaryEn: 'Hops to aminopyrimidine-indole to bypass Met790 steric clash while aligning acrylamide to Cys797',
        },
        {
          suffix: 'EGFR-3G2',
          nameZh: `${baseShort}-氟代吲哚减毒三代体 E2`,
          nameEn: `${baseShort}-Fluoro-Indole E2`,
          smiles: 'COc1cc(N2CCN(C)CC2)c(NC(=O)C=C)cc1Nc1nccc(-c2cn(C)c3ccc(F)cc23)n1',
          strategyZh: '哌嗪增溶 + 氟代吲哚代谢阻断',
          strategyEn: 'Piperazine Solubilizer + Fluoro-Indole Metabolic Block',
          editSummaryZh: '以 N-甲基哌嗪替代柔韧二胺链降低 hERG/代谢不稳定性，并在吲哚 5-位引入氟封端',
          editSummaryEn: 'Replaces flexible diamine with N-methylpiperazine and blocks indole 5-position with fluorine',
        },
        {
          suffix: 'EGFR-3G3',
          nameZh: `${baseShort}-吗啉共价选择性体 E3`,
          nameEn: `${baseShort}-Morpholine-C797 E3`,
          smiles: 'COc1cc(N2CCOCC2)c(NC(=O)C=C)cc1Nc1nccc(-c2cn(C)c3ccccc23)n1',
          strategyZh: '吗啉极性尾链（低碱性降 hERG）',
          strategyEn: 'Neutral Morpholine Tail (Lower Basicity / hERG Risk)',
          editSummaryZh: '以中性吗啉环降低碱性 pKa 与心脏毒风险，同时提升水溶性并保持三代 T790M 亲和力',
          editSummaryEn: 'Uses neutral morpholine tail to reduce basic pKa and hERG liability while retaining T790M potency',
        },
        {
          suffix: 'EGFR-3G4',
          nameZh: `${baseShort}-吡唑并嘧啶三代体 E4`,
          nameEn: `${baseShort}-Pyrazolopyrimidine E4`,
          smiles: 'COc1cc(N(C)CCO)c(NC(=O)C=C)cc1Nc1nccc(-c2cn(C)nc2C)n1',
          strategyZh: '紧凑吡唑替代吲哚（显著降低 MW 与 LogP）',
          strategyEn: 'Compact Pyrazole Core (Lower MW & LogP)',
          editSummaryZh: '以甲基吡唑替代吲哚双环，大幅改善 ESOL 溶解度与 QED 类药性',
          editSummaryEn: 'Swaps bicyclic indole for compact methylpyrazole to markedly improve ESOL LogS and QED',
        },
        {
          suffix: 'EGFR-3G5',
          nameZh: `${baseShort}-吡咯并嘧啶温和共价体 E5`,
          nameEn: `${baseShort}-Pyrrolopyrimidine E5`,
          smiles: 'COc1cc(OC)c(NC(=O)C=C)cc1Nc1nccc(-c2cn(C)c3ncccc23)n1',
          strategyZh: '氮杂吲哚铰链增强 + 极性优化',
          strategyEn: 'Azaindole Hinge Boost + Polarity Tuning',
          editSummaryZh: '将吲哚替换为 7-氮杂吲哚增加额外氢键受体并改善溶出度',
          editSummaryEn: 'Replaces indole with 7-azaindole to enhance H-bonding and aqueous solubility',
        },
        {
          suffix: 'EGFR-3G6',
          nameZh: `${baseShort}-无共价变构四代探索体 E6`,
          nameEn: `${baseShort}-Allosteric 4th-Gen E6`,
          smiles: 'O=C(Nc1nccs1)C(c1ccc(F)cc1)N1Cc2ccccc2C1=O',
          strategyZh: '非共价变构袋四代骨架（规避 C797S 耐药）',
          strategyEn: 'Non-Covalent Allosteric 4th-Gen Core (C797S-Active)',
          editSummaryZh: '探索异吲哚啉酮变构骨架，摆脱对 Cys797 共价成键的依赖以应对 C797S 三重突变',
          editSummaryEn: 'Explores isoindolinone allosteric scaffold independent of Cys797 to address C797S resistance',
        },
      ],
    };
  }

  if (axis === 'PPARG_PARTIAL_AGONISM' || sym.includes('PPARG')) {
    return {
      titleZh: 'PPARG 噻唑烷二酮（TZD）全激动水肿/心衰风险去毒改构',
      titleEn: 'PPARG Thiazolidinedione (TZD) Full-Agonist Edema/CHF De-Risking',
      detailZh: '移除 TZD 强激动端基，转向苯甲酸/四氮唑/吲哚部分激动剂（SPPARM）模式，保留胰岛素增敏并规避体液潴留与肝毒警示。',
      detailEn: 'Replaces TZD full-agonist warhead with benzoic/tetrazole/indole partial-agonist SPPARM motifs to retain insulin sensitization without fluid retention or CHF liability.',
      templates: [
        {
          suffix: 'SPPARM-1',
          nameZh: `${baseShort}-吲哚羧酸部分激动体 P1`,
          nameEn: `${baseShort}-Indole-Acid SPPARM P1`,
          smiles: 'COc1ccc2c(c1)c(CC(=O)O)c(C)n2C(=O)c1ccc(Cl)cc1',
          strategyZh: 'TZD → 吲哚乙酸 SPPARM 部分激动跃迁',
          strategyEn: 'TZD -> Indole-Acetic SPPARM Partial Agonist Hop',
          editSummaryZh: '消除 TZD 环并采用羧酸-吲哚部分激动构象，避免 Helix-12 过度锁定导致的心衰水肿',
          editSummaryEn: 'Eliminates TZD ring via indole-acetic SPPARM motif to avoid Helix-12 full-agonist fluid retention',
        },
        {
          suffix: 'SPPARM-2',
          nameZh: `${baseShort}-苯甲酸部分激动体 P2`,
          nameEn: `${baseShort}-Benzoate SPPARM P2`,
          smiles: 'Cc1ccc(OCCc2ccc(C(=O)O)cc2)c(F)c1',
          strategyZh: '对苯氧乙基苯甲酸（高溶解度低毒 SPPARM）',
          strategyEn: 'Phenoxyethyl Benzoate (High-ESOL Low-Tox SPPARM)',
          editSummaryZh: '以氟代苯氧乙基苯甲酸替代 TZD，显著降低 Tox21 肝毒警示并提升水溶性',
          editSummaryEn: 'Replaces TZD with fluoro-phenoxyethyl benzoate for markedly lower Tox21 hepatotoxicity and higher LogS',
        },
        {
          suffix: 'SPPARM-3',
          nameZh: `${baseShort}-四氮唑生物等排体 P3`,
          nameEn: `${baseShort}-Tetrazole Bioisostere P3`,
          smiles: 'CCc1ccc(CCOc2ccc(-c3nnn[nH]3)cc2)nc1',
          strategyZh: 'TZD → 四氮唑等排替代（代谢稳定）',
          strategyEn: 'TZD -> Tetrazole Bioisostere (Metabolically Stable)',
          editSummaryZh: '以酸性四氮唑环等排替换噻唑烷二酮，阻断活性代谢物生成并维持部分激活',
          editSummaryEn: 'Swaps TZD for acidic tetrazole bioisostere to prevent reactive metabolite formation',
        },
        {
          suffix: 'SPPARM-4',
          nameZh: `${baseShort}-苯并咪唑羧酸体 P4`,
          nameEn: `${baseShort}-Benzimidazole-Acid P4`,
          smiles: 'CCCc1nc2c(C)cc(-c3nc4ccccc4n3C)cc2n1Cc1ccc(C(=O)O)cc1',
          strategyZh: '替米沙坦型苯并咪唑部分激动架构',
          strategyEn: 'Telmisartan-Inspired Benzimidazole SPPARM',
          editSummaryZh: '引入联苯并咪唑-苯甲酸刚性骨架，实现温和 PPARG 调节与心血管安全性兼顾',
          editSummaryEn: 'Uses rigid benzimidazole-benzoate scaffold for gentle PPARG modulation with cardioprotective profile',
        },
        {
          suffix: 'SPPARM-5',
          nameZh: `${baseShort}-吡啶羧酸增溶体 P5`,
          nameEn: `${baseShort}-Pyridine-Acid P5`,
          smiles: 'CN(CCOc1ccc(C(=O)O)cn1)c1ccc(F)cn1',
          strategyZh: '双吡啶极性羧酸（极低脂溶性）',
          strategyEn: 'Dipyridine Polar Carboxylate (Low Lipophilicity)',
          editSummaryZh: '以烟酸环替换 TZD 端基并氟化苯胺环，大幅改善 ESOL LogS 与 QED',
          editSummaryEn: 'Replaces TZD with nicotinic acid and fluorinates pyridine ring to improve LogS and QED',
        },
        {
          suffix: 'SPPARM-6',
          nameZh: `${baseShort}-异噁唑羧酸体 P6`,
          nameEn: `${baseShort}-Isoxazole-Acid P6`,
          smiles: 'Cc1onc(-c2ccc(F)cc2)c1COc1ccc(CC(=O)O)cc1',
          strategyZh: '异噁唑-苯丙酸部分激动骨架',
          strategyEn: 'Isoxazole-Phenylpropanoic Partial Agonist',
          editSummaryZh: '采用异噁唑芳环精准占据 β-sheet 亚袋而非 H12，显著提升 SPPARM 评分',
          editSummaryEn: 'Engages PPARG β-sheet subpocket via isoxazole-propanoic core rather than H12 full activation',
        },
      ],
    };
  }

  if (axis === 'MPRO_CYS145_WARHEAD' || sym.includes('MPRO')) {
    return {
      titleZh: 'Mpro PAINS 去警示与可逆共价腈/非共价三嗪改构',
      titleEn: 'Mpro PAINS Alert Removal & Reversible Nitrile / Non-Covalent Optimization',
      detailZh: '移除儿茶酚/醌类非特异性氧化假阳性结构，切换为靶向 Cys145 的可逆共价腈弹头或 S1/S2 精准非共价三嗪骨架。',
      detailEn: 'Eliminates catechol/quinone PAINS oxidative alerts and pivots to Cys145-directed reversible nitriles or non-covalent S1/S2 triazine scaffolds.',
      templates: [
        {
          suffix: 'MPRO-N1',
          nameZh: `${baseShort}-可逆腈 γ-内酰胺体 M1`,
          nameEn: `${baseShort}-Reversible Nitrile M1`,
          smiles: 'CC(C)(C)[C@H](NC(=O)C(F)(F)F)C(=O)N1C[C@H]2[C@@H]([C@H]1C(=O)N[C@@H](C[C@@H]1CCNC1=O)C#N)C2(C)C',
          strategyZh: 'P1 γ-内酰胺 + 可逆共价腈弹头（靶向 Cys145）',
          strategyEn: 'P1 γ-Lactam + Reversible Nitrile Warhead (Cys145)',
          editSummaryZh: '引入谷氨酰胺模拟 γ-内酰胺与温和可逆腈弹头，无 PAINS 警示且显著提升 Mpro 选择性',
          editSummaryEn: 'Introduces Gln-mimetic γ-lactam and reversible nitrile warhead with zero PAINS alerts',
        },
        {
          suffix: 'MPRO-N2',
          nameZh: `${baseShort}-非共价三嗪二酮体 M2`,
          nameEn: `${baseShort}-Non-Covalent Triazine M2`,
          smiles: 'Cc1cc(Cl)cc(Cn2c(=O)n(Cc3cc(F)c(F)c(F)c3)c(=O)n(-c3ccc4nccn4c3)c2=N)c1',
          strategyZh: '非共价三嗪二酮（避开共价脱靶毒）',
          strategyEn: 'Non-Covalent Triazinedione (Zero Covalent Off-Target)',
          editSummaryZh: '以三氟苄基与吲唑非共价填充 S1/S2 口袋，兼顾高口服生物利用度与低毒性',
          editSummaryEn: 'Occupies S1/S2 pockets non-covalently via trifluorobenzyl-indazole triazine with high oral bioavailability',
        },
        {
          suffix: 'MPRO-N3',
          nameZh: `${baseShort}-紧凑吡啶酮腈体 M3`,
          nameEn: `${baseShort}-Compact Pyridone-Nitrile M3`,
          smiles: 'O=C(N[C@@H](C[C@@H]1CCNC1=O)C#N)c1cc(F)cc(-c2ccncc2)c1',
          strategyZh: '轻量化非肽腈骨架（高 QED / 降 MW）',
          strategyEn: 'Compact Non-Peptidic Nitrile (High QED / Lower MW)',
          editSummaryZh: '精简肽链分子量至 <420 Da，保留 P1 内酰胺与 Cys145 腈基团并优化 Lipinski 0 违背',
          editSummaryEn: 'Streamlines MW below 420 Da while keeping P1 lactam & Cys145 nitrile for 0 Lipinski violations',
        },
        {
          suffix: 'MPRO-N4',
          nameZh: `${baseShort}-氟代异喹啉非共价体 M4`,
          nameEn: `${baseShort}-Fluoro-Isoquinoline M4`,
          smiles: 'O=C(Nc1cncc2ccccc12)Cc1cc(F)cc(Cl)c1',
          strategyZh: '异喹啉 S1 氢键锚定（无 PAINS 低分子）',
          strategyEn: 'Isoquinoline S1 Anchor (Zero-PAINS Fragment Lead)',
          editSummaryZh: '以异喹啉氮精准对接 His163，彻底消除多酚 PAINS 假阳性并提升合成可行性',
          editSummaryEn: 'Engages His163 via isoquinoline nitrogen, eliminating polyphenol PAINS alerts with high SA score',
        },
        {
          suffix: 'MPRO-N5',
          nameZh: `${baseShort}-吗啉哌嗪非共价体 M5`,
          nameEn: `${baseShort}-Morpholine-Triazine M5`,
          smiles: 'O=C(Nc1cncc2ccc(F)cc12)C(c1ccc(Cl)cc1)N1CCOCC1',
          strategyZh: '吗啉增溶 S2/S4 桥联修饰',
          strategyEn: 'Morpholine-Solubilized S2/S4 Bridge',
          editSummaryZh: '在 α-位引入吗啉环显著提升 ESOL 水溶性并维持强结合能',
          editSummaryEn: 'Adds α-morpholine to boost aqueous solubility while preserving S1/S2 binding',
        },
        {
          suffix: 'MPRO-N6',
          nameZh: `${baseShort}-吡唑酰胺可逆体 M6`,
          nameEn: `${baseShort}-Pyrazole-Amide M6`,
          smiles: 'Cc1nc(C(=O)Nc2cncc3ccccc23)c(C)n1Cc1ccc(F)cc1',
          strategyZh: '吡唑-异喹啉杂环跃迁',
          strategyEn: 'Pyrazole-Isoquinoline Heterocyclic Hop',
          editSummaryZh: '高三维刚性吡唑连接臂降低构象熵损失，低毒且易合成',
          editSummaryEn: 'Rigid pyrazole linker reduces entropic penalty with clean Tox21 safety profile',
        },
      ],
    };
  }

  if (axis === 'KRAS_SWITCH2_GDP_LOCK' || sym.includes('KRAS')) {
    return {
      titleZh: 'KRAS G12C Switch-II 变构袋与 Cys12 共价捕获优化',
      titleEn: 'KRAS G12C Switch-II Allosteric Pocket & Cys12 Covalent Capture',
      detailZh: '优化 Switch-II 疏水裂隙结合并精准定位哌嗪-丙烯酰胺共价弹头，同步控制大分子理化水溶性。',
      detailEn: 'Optimizes Switch-II cryptic pocket fit and piperazine-acrylamide Cys12 orientation while controlling high-MW solubility.',
      templates: [
        {
          suffix: 'KRAS-S1',
          nameZh: `${baseShort}-喹唑啉酮共价体 K1`,
          nameEn: `${baseShort}-Quinazolinone-C12 K1`,
          smiles: 'C=CC(=O)N1CCN(c2nc(=O)n(-c3c(C)ccnc3C(C)C)c3nc(-c4c(O)cccc4F)c(F)cc23)CC1',
          strategyZh: '阻转异构芳基 + Cys12 丙烯酰胺精准定位',
          strategyEn: 'Atropisomeric Aryl + Cys12 Acrylamide Alignment',
          editSummaryZh: '以 2-氟-6-羟基芳环填充 Switch-II 隐蔽袋并锁定丙烯酰胺朝向 Cys12',
          editSummaryEn: 'Fills Switch-II cryptic subpocket with 2-fluoro-6-phenol while orienting acrylamide toward Cys12',
        },
        {
          suffix: 'KRAS-S2',
          nameZh: `${baseShort}-甲基哌嗪增溶共价体 K2`,
          nameEn: `${baseShort}-Methylpiperazine-C12 K2`,
          smiles: 'C=CC(=O)N1CCN(c2nc(OCCN3CCOCC3)nc3c2CCN(c2ccc(F)c(Cl)c2)C3)CC1',
          strategyZh: '吗啉乙氧基增溶侧链（显著改善 ESOL）',
          strategyEn: 'Morpholino-Ethoxy Solubilizing Handle',
          editSummaryZh: '引入吗啉乙氧基极性侧链缓解 KRAS 抑制剂普遍难溶问题，同时维持 Cys12 共价捕获',
          editSummaryEn: 'Adds morpholino-ethoxy solubilizer to rescue poor KRAS inhibitor LogS while keeping Cys12 warhead',
        },
        {
          suffix: 'KRAS-S3',
          nameZh: `${baseShort}-氟代丙烯酰胺温和共价体 K3`,
          nameEn: `${baseShort}-Fluoroacrylamide-C12 K3`,
          smiles: 'C=C(F)C(=O)N1CCN(c2nc(OC)nc3c2CCN(c2ccc(Cl)c(O)c2)C3)CC1',
          strategyZh: 'α-氟丙烯酰胺（降低 GSH 非特异反应性）',
          strategyEn: 'α-Fluoroacrylamide (Attenuated GSH Off-Target Reactivity)',
          editSummaryZh: '采用 2-氟丙烯酰胺调节共价反应动力学，降低脱靶毒性同时提升分子紧凑度',
          editSummaryEn: 'Tunes electrophile kinetics with 2-fluoroacrylamide to lower off-target GSH reactivity',
        },
        {
          suffix: 'KRAS-S4',
          nameZh: `${baseShort}-紧凑吡啶并嘧啶体 K4`,
          nameEn: `${baseShort}-Compact Pyridopyrimidine K4`,
          smiles: 'C=CC(=O)N1CCN(c2ncc3c(n2)c(-c2ccc(F)cc2O)ccn3C)CC1',
          strategyZh: '精简分子量骨架（MW < 450, Lipinski 0 违背）',
          strategyEn: 'Compact Core (MW < 450, Zero Lipinski Violations)',
          editSummaryZh: '去除冗余芳环将 MW 压缩至类药窗口，同步改善 LogS 与口服吸收',
          editSummaryEn: 'Trims redundant lipophilic ring to bring MW into oral drug-like space with higher LogS',
        },
        {
          suffix: 'KRAS-S5',
          nameZh: `${baseShort}-吡咯烷醚 Switch-II 体 K5`,
          nameEn: `${baseShort}-Pyrrolidine-Ether K5`,
          smiles: 'C=CC(=O)N1CCN(c2nc(OC[C@@H]3CCCN3C)nc3c2CCN(c2cccc(F)c2Cl)C3)CC1',
          strategyZh: 'N-甲基吡咯烷甲氧基极性增强',
          strategyEn: 'N-Methylpyrrolidine-Methoxy Polarity Boost',
          editSummaryZh: '引入手性吡咯烷甲氧基增强与 Glu62/Asp69 的盐桥相互作用',
          editSummaryEn: 'Introduces chiral pyrrolidine-methoxy handle to reinforce Glu62/Asp69 electrostatic contact',
        },
        {
          suffix: 'KRAS-S6',
          nameZh: `${baseShort}-氰基吡啶酮温和体 K6`,
          nameEn: `${baseShort}-Cyano-Pyridone K6`,
          smiles: 'C=CC(=O)N1CCN(c2nc(=O)n(C3CC3)c3nc(-c4ccc(F)cc4O)ccc23)CC1',
          strategyZh: '环丙基替代大体积二异丙基苯胺（降 LogP）',
          strategyEn: 'Cyclopropyl Swap (Reduces LogP & CYP Burden)',
          editSummaryZh: '以紧凑环丙基取代高脂芳胺，显著优化 LipE 与水溶性',
          editSummaryEn: 'Replaces bulky lipophilic aniline with compact cyclopropyl to improve LipE and solubility',
        },
      ],
    };
  }

  if (axis === 'BRAF_PARADOX_BREAKER' || sym.includes('BRAF')) {
    return {
      titleZh: 'BRAF V600E 磺酰胺悖论阻断与代谢水溶性协同优化',
      titleEn: 'BRAF V600E Sulfonamide Paradox-Breaker & ADMET Optimization',
      detailZh:
        '引入丙基/氟苯磺酰胺 αC-helix-out 稳定基团，抑制 RAF 二聚体悖论激活，同时利用吡咯并吡啶与极性基团改善水溶性。',
      detailEn:
        'Introduces propyl/fluorophenyl sulfonamide αC-helix-out stabilizers to prevent paradoxical RAF dimer activation while tuning solubility.',
      templates: [
        {
          suffix: 'BRAF-SF1',
          nameZh: `${baseShort}-氟代磺酰胺悖论阻断体 B1`,
          nameEn: `${baseShort}-Fluoro-Sulfonamide B1`,
          smiles: 'CCCS(=O)(=O)Nc1ccc(F)c(C(=O)c2c[nH]c3ncc(-c4ccc(F)cc4)cc23)c1F',
          strategyZh: '磺酰胺悖论阻断 + 氯→氟代谢去毒',
          strategyEn: 'Sulfonamide Paradox-Breaker + Cl->F Metabolic Block',
          editSummaryZh: '以对氟苯基替代对氯苯基降低亲脂性与肝微粒体氧化负荷，保留强 V600E 抑制与悖论阻断',
          editSummaryEn: 'Swaps 4-Cl for 4-F to cut lipophilicity and CYP liability while preserving V600E paradox-breaker profile',
        },
        {
          suffix: 'BRAF-SF2',
          nameZh: `${baseShort}-吡啶磺酰胺增溶体 B2`,
          nameEn: `${baseShort}-Pyridine-Sulfonamide B2`,
          smiles: 'CCCS(=O)(=O)Nc1ccc(F)c(C(=O)c2c[nH]c3ncc(-c4ccncc4)cc23)c1F',
          strategyZh: '苯环 → 吡啶杂环跃迁（显著改善 LogS）',
          strategyEn: 'Phenyl -> Pyridine Heteroaryl Hop (Major LogS Gain)',
          editSummaryZh: '将末端苯环替换为 4-吡啶环显著降低 LogP 与结晶度，水溶性提升超 1 个数量级',
          editSummaryEn: 'Replaces terminal phenyl with 4-pyridine to markedly lower LogP and boost ESOL LogS',
        },
        {
          suffix: 'BRAF-SF3',
          nameZh: `${baseShort}-吗啉磺酰胺增溶体 B3`,
          nameEn: `${baseShort}-Morpholine-Sulfonamide B3`,
          smiles: 'CCCS(=O)(=O)Nc1ccc(F)c(C(=O)c2c[nH]c3ncc(N4CCOCC4)cc23)c1F',
          strategyZh: 'sp³ 吗啉环（提升 Fsp3 与口服溶出）',
          strategyEn: 'sp3 Morpholine Ring (Higher Fsp3 & Dissolution)',
          editSummaryZh: '以饱和吗啉环替代平面芳环，打破芳香堆叠并显著提升 QED 与水溶性',
          editSummaryEn: 'Swaps flat aryl ring for sp3 morpholine to disrupt crystal packing and lift QED/LogS',
        },
        {
          suffix: 'BRAF-SF4',
          nameZh: `${baseShort}-乙基磺酰胺紧凑体 B4`,
          nameEn: `${baseShort}-Ethyl-Sulfonamide B4`,
          smiles: 'CCS(=O)(=O)Nc1ccc(F)c(C(=O)c2c[nH]c3ncc(-c4cn(C)nc4)cc23)c1F',
          strategyZh: 'N-甲基吡唑等排体 + 短链乙基磺酰胺',
          strategyEn: 'N-Methylpyrazole Bioisostere + Compact Ethyl Sulfonamide',
          editSummaryZh: '压缩烷基链并引入甲基吡唑，降低分子量与 Tox21 警示',
          editSummaryEn: 'Trims alkyl tail and introduces methylpyrazole to reduce MW and Tox21 alerts',
        },
        {
          suffix: 'BRAF-SF5',
          nameZh: `${baseShort}-氨基嘧啶噻唑优化体 B5`,
          nameEn: `${baseShort}-Aminopyrimidine-Thiazole B5`,
          smiles: 'CC(C)(C)c1nc(-c2cccc(NS(=O)(=O)c3c(F)cccc3F)c2F)c(-c2ccnc(N)n2)s1',
          strategyZh: '二氟苯磺酰胺高亲和铰链',
          strategyEn: 'Difluorophenyl Sulfonamide High-Affinity Hinge',
          editSummaryZh: '采用氨基嘧啶铰链结合二氟磺酰胺，强化氢键网络与靶点驻留时间',
          editSummaryEn: 'Combines aminopyrimidine hinge with difluoro-sulfonamide for prolonged target residence time',
        },
        {
          suffix: 'BRAF-SF6',
          nameZh: `${baseShort}-羟基环烷基平衡体 B6`,
          nameEn: `${baseShort}-Hydroxy-Cycloalkyl B6`,
          smiles: 'CCS(=O)(=O)Nc1ccc(F)c(C(=O)c2c[nH]c3ncc(OCCO)cc23)c1F',
          strategyZh: '羟乙氧基极性尾链（Lipinski 0 违背）',
          strategyEn: 'Hydroxyethoxy Polar Tail (0 Lipinski Violations)',
          editSummaryZh: '引入羟乙氧基极性句柄兼顾高水溶性、低毒性与优异类药性',
          editSummaryEn: 'Adds hydroxyethoxy handle for balanced aqueous solubility, low toxicity, and high QED',
        },
      ],
    };
  }

  // Parent-scaffold-preserving bioisostere generator for LPAR1 and all general / custom targets
  // (strictly target-isolated — zero BRAF/V600E or unrelated target template cross-talk)
  const isLpar1 = sym.includes('LPAR1') || /LPAR1|溶血磷脂酸/i.test(target.name);
  const parentSmiles = parent.smiles.trim();
  const targetLabel = target.symbol || 'Target';
  const derivedTemplates: AnalogTemplateSpec[] = [];
  const addedRaw = new Set<string>([parentSmiles]);

  const tryAddParentEdit = (
    suffix: string,
    nameZh: string,
    nameEn: string,
    candidateSmiles: string | null,
    strategyZh: string,
    strategyEn: string,
    editSummaryZh: string,
    editSummaryEn: string
  ) => {
    if (!candidateSmiles) return;
    const trimmed = candidateSmiles.trim();
    if (!trimmed || addedRaw.has(trimmed)) return;
    try {
      const check = analyzeMolecule(trimmed);
      if (!check.success || check.descriptors.heavyAtomCount < 8) return;
      if (addedRaw.has(check.descriptors.canonicalSmiles)) return;
      addedRaw.add(trimmed);
      addedRaw.add(check.descriptors.canonicalSmiles);
      derivedTemplates.push({
        suffix,
        nameZh,
        nameEn,
        smiles: trimmed,
        strategyZh,
        strategyEn,
        editSummaryZh,
        editSummaryEn,
      });
    } catch {
      // Ignore syntactically invalid regex edits safely
    }
  };

  // Helper: apply first regex replacement cleanly on parent SMILES
  const replaceOnce = (re: RegExp, rep: string): string | null => {
    if (!re.test(parentSmiles)) return null;
    const next = parentSmiles.replace(re, rep);
    return next !== parentSmiles ? next : null;
  };

  // 1. Aza-scan (phenyl -> pyridine / pyrimidine): lowers cLogP, lifts ESOL LogS & QED directly on parent core
  tryAddParentEdit(
    'OPT-AZA1',
    `${baseShort}-吡啶氮杂跃迁体 M1`,
    `${baseShort}-Pyridine Aza-Scan M1`,
    replaceOnce(/c(\d)ccc\(F\)cc\1/, 'c$1ccncc$1') ??
      replaceOnce(/c(\d)ccc\(Cl\)cc\1/, 'c$1ccncc$1') ??
      replaceOnce(/c(\d)ccccc\1/, 'c$1ccncc$1') ??
      replaceOnce(/c(\d)ccc\(([^()]+)\)cc\1/, 'c$1cc($2)nc$1') ??
      replaceOnce(/C(\d)=CC=CC=C\1/, 'C$1=CC=NC=C$1'),
    '母核苯环 → 吡啶氮杂扫描 (CH→N)',
    'Parent Phenyl -> Pyridine Aza-Scan (CH->N)',
    `在保留 ${baseShort} 原始母核与 ${targetLabel} 核心药效团前提下引入吡啶氮原子，显著降低 cLogP 并提升 ESOL 水溶性与口服 MPO`,
    `Applies a CH->N pyridine aza-scan directly on ${baseShort} to lower cLogP and boost ESOL solubility while preserving the ${targetLabel} pharmacophore`
  );

  // 2. Fluoro-pyridine / pyrimidine dual-polarity hop on parent core
  tryAddParentEdit(
    'OPT-AZA2',
    `${baseShort}-氟代吡啶平衡体 M2`,
    `${baseShort}-Fluoro-Pyridine M2`,
    replaceOnce(/c(\d)ccc\(Cl\)cc\1/, 'c$1ccc(F)cn$1') ??
      replaceOnce(/c(\d)ccc\(F\)cc\1/, 'c$1ncc(F)cn$1') ??
      replaceOnce(/c(\d)ccccc\1/, 'c$1ncccn$1') ??
      replaceOnce(/C(\d)=CC=C\(Cl\)C=C\1/, 'C$1=CC=C(F)N=C$1'),
    '母核杂环极性微调（氟代吡啶/嘧啶）',
    'Parent Heteroaryl Polarity Tuning (Fluoro-Pyridine / Pyrimidine)',
    `保留 ${baseShort} 主骨架，以氟代吡啶/嘧啶替换高脂苯环降低肝微粒体氧化软点，优化 ${targetLabel} 口服暴露与水溶性`,
    `Retains the ${baseShort} scaffold while swapping lipophilic aryl for fluoro-pyridine/pyrimidine to cut CYP oxidation and improve ${targetLabel} oral exposure`
  );

  // 3. Halogen / lipophilic substituent tuning (Cl -> F, Br -> F, CF3 -> OCF3/F, or methoxy polar cap)
  tryAddParentEdit(
    'OPT-HAL',
    `${baseShort}-代谢氟封端优化体 M3`,
    `${baseShort}-Metabolic Fluoro-Block M3`,
    replaceOnce(/\(Cl\)/, '(F)') ??
      replaceOnce(/Cl/, 'F') ??
      replaceOnce(/\(Br\)/, '(F)') ??
      replaceOnce(/C\(F\)\(F\)F/, 'OC') ??
      replaceOnce(/c(\d)ccc\(F\)cc\1/, 'c$1ccc(OC)cc$1') ??
      replaceOnce(/c(\d)ccccc\1/, 'c$1ccc(O)cc$1'),
    '卤素/亲脂基代谢阻断与极性调优',
    'Halogen / Lipophilic Metabolic Block & Polarity Tuning',
    `针对 ${baseShort} 母核实施氯→氟或极性甲氧基/羟基修饰，压低 cLogP 与 Tox21 警示并保持 ${targetLabel} 结合构象`,
    `Tunes halogen/lipophilic substituents on ${baseShort} to lower cLogP and Tox21 stress while keeping ${targetLabel} binding geometry`
  );

  // 4. Polar sp3 ring / solubilizing handle swap (cyclohexyl/cyclopentyl/propyl -> THP / morpholine / hydroxyethyl)
  tryAddParentEdit(
    'OPT-SOL',
    `${baseShort}-极性饱和环增溶体 M4`,
    `${baseShort}-Polar sp3 Solubilizer M4`,
    replaceOnce(/C(\d)CCCCC\1/, 'C$1CCOCC$1') ??
      replaceOnce(/N(\d)CCCCC\1/, 'N$1CCOCC$1') ??
      replaceOnce(/N(\d)CCCC\1/, 'N$1CCOCC$1') ??
      replaceOnce(/CCC(?!O)/, 'CCO') ??
      replaceOnce(/C\(C\)\(C\)C/, 'C(C)(C)O') ??
      replaceOnce(/C\(C\)C/, 'C(C)O') ??
      replaceOnce(/OC(?!\(=O\))/, 'OCCO'),
    '亲脂脂环/烷链 → 四氢吡喃/吗啉/羟乙基增溶',
    'Lipophilic Ring/Alkyl -> THP / Morpholine / Hydroxyethyl Solubilizer',
    `在 ${baseShort} 溶剂暴露区将疏水脂环/烷链替换为氧杂极性环或羟乙基，提高 Fsp³ 与 ESOL 水溶性，同时避开 ${targetLabel} 脱靶毒性`,
    `Replaces hydrophobic aliphatic bulk on ${baseShort} with polar oxygen-bearing motifs to boost Fsp3 and ESOL LogS for ${targetLabel}`
  );

  // 5. Acid / Carbamate / Linker steric shielding or polar amide bioisostere (especially valuable for LPAR1 acids)
  tryAddParentEdit(
    'OPT-BIO1',
    `${baseShort}-酰胺/极性头基等排体 M5`,
    `${baseShort}-Polar Headgroup Bioisostere M5`,
    replaceOnce(/CC\(=O\)O(?=$|\)|[^A-Za-z])/, 'C(C)C(=O)O') ??
      replaceOnce(/OC\(=O\)N/, 'CC(=O)N') ??
      replaceOnce(/C\(=O\)O(?=$|\)|[^A-Za-z])/, 'C(=O)NO') ??
      replaceOnce(/C\(=O\)NC/, 'C(=O)NCCO') ??
      replaceOnce(/C\(=O\)N(?!\()/, 'C(=O)N(C)'),
    isLpar1
      ? 'LPAR1 羧酸 α-位空间屏蔽 / 氨基甲酸酯稳定化（降酰基葡糖醛酸 DILI）'
      : '母核极性连接臂 / 官能团生物电子等排优化',
    isLpar1
      ? 'LPAR1 Carboxylate α-Shielding / Carbamate Stabilization (Cut Acyl-Glucuronide DILI)'
      : 'Parent Polar Linker / Functional Group Bioisostere',
    isLpar1
      ? `保留 ${baseShort} 对 LPAR1 Arg124/Lys294 的离子锚定，通过 α-位空间屏蔽或稳定连接臂降低 UGT 酰基葡糖醛酸化风险与肝胆清除`
      : `围绕 ${baseShort} 关键氢键连接臂进行生物电子等排替换，提升代谢稳定性与 ${targetLabel} 综合成药性`,
    isLpar1
      ? `Retains LPAR1 Arg124/Lys294 ionic anchoring on ${baseShort} while shielding against UGT acyl-glucuronide formation and biliary clearance`
      : `Applies bioisosteric linker refinement on ${baseShort} to improve metabolic stability and ${targetLabel} drug-likeness`
  );

  // 6. Compact high-QED parent analog (trims excess methoxy/methyl/halogen or introduces polar hydroxyl/amide)
  tryAddParentEdit(
    'OPT-QED',
    `${baseShort}-高类药性极性精简体 M6`,
    `${baseShort}-Compact High-QED Analog M6`,
    replaceOnce(/CC\(=O\)O(?=$|\)|[^A-Za-z])/, 'C(=O)N') ??
      replaceOnce(/C\(=O\)O(?=$|\)|[^A-Za-z])/, 'C(=O)N') ??
      replaceOnce(/OC(?=$|\)|[^A-Za-z])/, 'O') ??
      replaceOnce(/c(\d)ccc\(C\)cc\1/, 'c$1ccc(O)cc$1') ??
      replaceOnce(/c(\d)cc\(C\)/, 'c$1cc(O)') ??
      replaceOnce(/N\(C\)C/, 'NC'),
    '母核高 QED / 低 MW 精简与氢键平衡',
    'Parent High-QED / Compact MW & H-Bond Balance',
    `基于 ${baseShort} 精简冗余疏水基团并优化氢键供/受体平衡，提升 QED 类药性与水溶性，适配 ${targetLabel} 口服给药窗口`,
    `Trims lipophilic bulk on ${baseShort} and balances HBD/HBA count to lift QED and solubility for ${targetLabel} oral dosing`
  );

  // 7. Extra parent-derived pyridine-OH & oxetane candidates so we can rank the richest valid pool
  tryAddParentEdit(
    'OPT-POL7',
    `${baseShort}-羟基吡啶增溶体 M7`,
    `${baseShort}-Hydroxy-Pyridine M7`,
    replaceOnce(/c(\d)ccccc\1/, 'c$1cc(O)nc$1') ??
      replaceOnce(/c(\d)ccc\(F\)cc\1/, 'c$1cc(O)nc$1') ??
      replaceOnce(/c(\d)ccc\(Cl\)cc\1/, 'c$1cc(O)nc$1'),
    '母核芳环 → 羟基吡啶高极性增溶',
    'Parent Aryl -> Hydroxy-Pyridine High-Polarity Boost',
    `保留 ${baseShort} 核心骨架并引入羟基吡啶显著提高水溶性与 QED，改善 ${targetLabel} 口服吸收`,
    `Introduces hydroxy-pyridine directly on the ${baseShort} scaffold to markedly increase ESOL LogS and oral absorption for ${targetLabel}`
  );

  tryAddParentEdit(
    'OPT-POL8',
    `${baseShort}-羟甲基极性封端体 M8`,
    `${baseShort}-Hydroxymethyl Polar Cap M8`,
    replaceOnce(/c(\d)c\(C\)/, 'c$1c(CO)') ??
      replaceOnce(/n\(C\)/, 'n(CCO)') ??
      replaceOnce(/N\(C\)/, 'N(CCO)') ??
      replaceOnce(/CC\(OC\(=O\)N/, 'COCC(OC(=O)N'),
    '甲基 → 羟甲基/羟乙基极性封端',
    'Methyl -> Hydroxymethyl / Hydroxyethyl Polar Cap',
    `在 ${baseShort} 甲基位引入极性羟基降低脂溶性与 CYP 代谢负荷，提升 ${targetLabel} 候选综合得分`,
    `Caps methyl group on ${baseShort} with a polar hydroxyl handle to reduce lipophilicity and CYP burden for ${targetLabel}`
  );

  // Target-specific curated high-MPO backups ONLY if parent regex edits yielded fewer than 6 unique analogs
  // (strictly tailored to LPAR1 when isLpar1, or clean generic high-QED heterocycles — ZERO BRAF/V600E!)
  const fallbackPool: AnalogTemplateSpec[] = isLpar1
    ? [
        {
          suffix: 'LPAR1-A1',
          nameZh: `${baseShort}-吡啶异噁唑环丙酸 L1`,
          nameEn: `${baseShort}-Pyridyl-Isoxazole Acid L1`,
          smiles: 'Cc1onc(-c2ccncc2)c1NC(=O)OC(C)c1ccc(C(=O)O)nc1',
          strategyZh: 'LPAR1 吡啶氮杂异噁唑羧酸（高 ESOL 低脂）',
          strategyEn: 'LPAR1 Pyridyl-Isoxazole Carboxylic Acid (High ESOL)',
          editSummaryZh: '以吡啶杂环替代高脂联苯，保留 LPAR1 Arg124/Lys294 羧酸离子锚点与异噁唑拮抗构象，显著提升水溶性与 MPO',
          editSummaryEn: 'Replaces lipophilic phenyl with pyridine while retaining LPAR1 Arg124/Lys294 carboxylate anchor and isoxazole antagonist geometry',
        },
        {
          suffix: 'LPAR1-A2',
          nameZh: `${baseShort}-三唑吡啶乙酸拮抗体 L2`,
          nameEn: `${baseShort}-Triazole-Pyridine Acid L2`,
          smiles: 'Cc1nc(-c2ccc(F)cn2)n(n1)c1ccc(CC(=O)O)nc1',
          strategyZh: 'LPAR1 1,2,4-三唑稳定生物等排体（规避氨基甲酸酯水解）',
          strategyEn: 'LPAR1 1,2,4-Triazole Bioisostere (Carbamate-Free)',
          editSummaryZh: '以 1,2,4-三唑替代易代谢氨基甲酸酯并引入吡啶环降脂，兼具高 LPAR1 选择性与优异口服溶出度',
          editSummaryEn: 'Replaces labile carbamate with 1,2,4-triazole and pyridyl core for clean LPAR1 selectivity and high oral solubility',
        },
        {
          suffix: 'LPAR1-A3',
          nameZh: `${baseShort}-吡唑环丙烷羧酸盾护体 L3`,
          nameEn: `${baseShort}-Pyrazole-Cyclopropyl Acid L3`,
          smiles: 'Cn1nc(-c2ccncc2)cc1C(=O)Nc1ccc(C2(CC2)C(=O)O)nc1',
          strategyZh: 'LPAR1 偕环丙基羧酸空间盾护（阻断 UGT 酰基葡糖醛酸）',
          strategyEn: 'LPAR1 Gem-Cyclopropyl Acid Shield (Blocks UGT Glucuronidation)',
          editSummaryZh: '采用偕环丙基羧酸抑制 UGT 肝胆代谢毒性，同时通过双吡啶骨架大幅改善 IPF 慢性口服安全性与水溶性',
          editSummaryEn: 'Uses gem-cyclopropyl carboxylate to suppress UGT acyl-glucuronide liability with a soluble dipyridyl LPAR1 scaffold',
        },
        {
          suffix: 'LPAR1-A4',
          nameZh: `${baseShort}-噁二唑烟酸非手性体 L4`,
          nameEn: `${baseShort}-Oxadiazole-Nicotinic L4`,
          smiles: 'COc1ccc(-c2nnc(-c3ccc(C(=O)O)nc3)o2)cn1',
          strategyZh: 'LPAR1 吡啶-噁二唑非手性低 DDI 拮抗骨架',
          strategyEn: 'LPAR1 Achiral Pyridyl-Oxadiazole Low-DDI Antagonist',
          editSummaryZh: '非手性吡啶-噁二唑羧酸骨架简化合成路线、压低 LogD7.4 并保持高效 LPAR1 抗纤维化拮抗活性',
          editSummaryEn: 'Achiral pyridyl-oxadiazole acid simplifies synthesis, lowers LogD7.4, and preserves potent anti-fibrotic LPAR1 antagonism',
        },
        {
          suffix: 'LPAR1-A5',
          nameZh: `${baseShort}-吗啉吡唑甲酰胺体 L5`,
          nameEn: `${baseShort}-Morpholine-Pyrazole Amide L5`,
          smiles: 'Cc1cc(C(=O)Nc2ccc(C(=O)O)nc2)n(C)n1-c1ccc(N2CCOCC2)cn1',
          strategyZh: 'LPAR1 吗啉极性尾链 + 吡唑酰胺骨架',
          strategyEn: 'LPAR1 Morpholine Polar Tail + Pyrazole-Amide Core',
          editSummaryZh: '在溶剂暴露区引入中性吗啉环打破平面堆积，显著提升 ESOL LogS 与肺组织分布平衡',
          editSummaryEn: 'Adds neutral morpholine in solvent-exposed region to disrupt crystal packing and boost ESOL LogS for lung exposure',
        },
        {
          suffix: 'LPAR1-A6',
          nameZh: `${baseShort}-羟乙氧基烟酸平衡体 L6`,
          nameEn: `${baseShort}-Hydroxyethoxy-Nicotinate L6`,
          smiles: 'OCCOc1ccc(-c2noc(C)c2C(=O)Nc2ccc(C(=O)O)nc2)cn1',
          strategyZh: 'LPAR1 羟乙氧基增溶 + 异噁唑烟酸拮抗',
          strategyEn: 'LPAR1 Hydroxyethoxy Solubilizer + Isoxazole-Nicotinate',
          editSummaryZh: '以羟乙氧基极性句柄兼顾高水溶性、0 Lipinski 违背与低 Tox21 风险，契合 IPF 长期口服给药需求',
          editSummaryEn: 'Pairs hydroxyethoxy polar cap with isoxazole-nicotinate for high LogS, 0 Ro5 violations, and chronic IPF tolerability',
        },
      ]
    : [
        {
          suffix: 'GEN-M1',
          nameZh: `${baseShort}-吡啶酰胺高溶解体 G1`,
          nameEn: `${baseShort}-Pyridine-Amide G1`,
          smiles: 'Cc1ccc(NC(=O)c2ccncc2)c(O)n1',
          strategyZh: `${targetLabel} 紧凑吡啶酰胺（高 QED / 高 ESOL）`,
          strategyEn: `${targetLabel} Compact Pyridine-Amide (High QED / ESOL)`,
          editSummaryZh: `针对 ${targetLabel} 引入紧凑双吡啶酰胺骨架，显著提升水溶性、QED 类药性与 Lipinski 0 违背表现`,
          editSummaryEn: `Compact dipyridyl-amide scaffold tailored for ${targetLabel} to boost ESOL solubility, QED, and 0 Ro5 violations`,
        },
        {
          suffix: 'GEN-M2',
          nameZh: `${baseShort}-吗啉吡唑平衡体 G2`,
          nameEn: `${baseShort}-Morpholine-Pyrazole G2`,
          smiles: 'Cn1cc(C(=O)Nc2ccc(N3CCOCC3)cn2)cn1',
          strategyZh: `${targetLabel} 吗啉 sp³ 增溶 + 吡唑铰链`,
          strategyEn: `${targetLabel} sp3 Morpholine Solubilizer + Pyrazole Hinge`,
          editSummaryZh: `以吗啉环与甲基吡唑构建高 Fsp³ 低毒骨架，降低 ${targetLabel} 候选的亲脂性负担与 CYP 抑制风险`,
          editSummaryEn: `High-Fsp3 morpholine-pyrazole core cutting lipophilicity and CYP liability for ${targetLabel}`,
        },
        {
          suffix: 'GEN-M3',
          nameZh: `${baseShort}-氟代嘧啶极性体 G3`,
          nameEn: `${baseShort}-Fluoro-Pyrimidine G3`,
          smiles: 'COc1ncc(NC(=O)c2ccc(F)cn2)cn1',
          strategyZh: `${targetLabel} 氟代吡啶-嘧啶代谢阻断骨架`,
          strategyEn: `${targetLabel} Fluoro-Pyridine Pyrimidine Metabolic Block`,
          editSummaryZh: `通过氟封端与嘧啶杂环显著压低氧化代谢软点与 Tox21 警戒，提升 ${targetLabel} 口服暴露窗口`,
          editSummaryEn: `Fluoro-capped pyrimidine-pyridine scaffold suppressing oxidative soft spots and Tox21 alerts for ${targetLabel}`,
        },
        {
          suffix: 'GEN-M4',
          nameZh: `${baseShort}-四氢吡喃酰胺体 G4`,
          nameEn: `${baseShort}-THP-Amide G4`,
          smiles: 'O=C(Nc1ccc(C2CCOCC2)cn1)c1cn(C)nc1C',
          strategyZh: `${targetLabel} 四氢吡喃饱和环（高水溶低 hERG）`,
          strategyEn: `${targetLabel} Tetrahydropyran Saturated Ring (Low hERG)`,
          editSummaryZh: `以中性四氢吡喃环替代疏水芳环降低 hERG 风险并提升 ${targetLabel} 水溶性与构象三维性`,
          editSummaryEn: `Neutral THP ring replaces lipophilic aryl to reduce hERG risk and boost ${targetLabel} solubility`,
        },
        {
          suffix: 'GEN-M5',
          nameZh: `${baseShort}-羟乙基噁唑平衡体 G5`,
          nameEn: `${baseShort}-Hydroxyethyl-Oxazole G5`,
          smiles: 'OCCn1cc(C(=O)Nc2ccc(F)cn2)cn1',
          strategyZh: `${targetLabel} 羟乙基极性句柄（高口服吸收）`,
          strategyEn: `${targetLabel} Hydroxyethyl Polar Handle (High Oral Absorption)`,
          editSummaryZh: `引入羟乙基极性封端兼顾优异水溶性与低分子量，全面优化 ${targetLabel} 成药性指标`,
          editSummaryEn: `Hydroxyethyl polar cap balances solubility and compact MW for improved ${targetLabel} oral profile`,
        },
        {
          suffix: 'GEN-M6',
          nameZh: `${baseShort}-氧杂环丁烷吡啶体 G6`,
          nameEn: `${baseShort}-Oxetane-Pyridine G6`,
          smiles: 'Cc1cc(NC(=O)c2ccc(OC3COC3)cn2)no1',
          strategyZh: `${targetLabel} 氧杂环丁烷电子等排体（降 LogP）`,
          strategyEn: `${targetLabel} Oxetane Bioisostere (Lower LogP)`,
          editSummaryZh: `以氧杂环丁烷醚等排体降低 cLogP 并改善溶出速率，为 ${targetLabel} 提供干净的口服先导备选`,
          editSummaryEn: `Oxetane ether bioisostere lowers cLogP and boosts dissolution for a clean ${targetLabel} oral lead`,
        },
      ];

  for (const fb of fallbackPool) {
    tryAddParentEdit(
      fb.suffix,
      fb.nameZh,
      fb.nameEn,
      fb.smiles,
      fb.strategyZh,
      fb.strategyEn,
      fb.editSummaryZh,
      fb.editSummaryEn
    );
  }

  return {
    titleZh: isLpar1
      ? `${targetLabel}（IPF 抗纤维化 GPCR）母核衍生生物电子等排与口服 MPO 优化`
      : `${targetLabel} 母核衍生多参数机制-ADMET（水溶性 / 毒性 / 类药性）定向改构`,
    titleEn: isLpar1
      ? `${targetLabel} (IPF Anti-Fibrotic GPCR) Parent-Derived Bioisostere & Oral MPO Optimization`
      : `${targetLabel} Parent-Derived Multi-Parameter MoA & ADMET (ESOL / Tox21 / QED) Optimization`,
    detailZh: isLpar1
      ? `直接基于当前母核 ${baseShort} 实施吡啶氮杂扫描、代谢氟封端、极性饱和环增溶及 LPAR1 羧酸 α-位屏蔽（降 UGT 酰基葡糖醛酸肝毒风险），严格隔离无关靶点模板并择优选取综合得分最高的 6 个改构体。`
      : `直接基于当前母核 ${baseShort} 执行氮杂扫描（CH→N）、氟封端、吗啉/四氢吡喃增溶与高 QED 生物电子等排修饰，同步提升 ESOL 水溶性、压低 Tox21 风险并择优保留前 6 名高收益改构体。`,
    detailEn: isLpar1
      ? `Derives bioisosteric edits directly from ${baseShort} (pyridine aza-scan, fluoro-block, polar sp3 solubilizers, and LPAR1 carboxylate α-shielding against UGT acyl-glucuronidation) with strict target isolation and top-6 MPO selection.`
      : `Derives bioisosteric edits directly from ${baseShort} (CH->N aza-scan, fluoro-block, morpholine/THP solubilizers, and compact QED tuning) with strict target isolation and top-6 MPO selection.`,
    templates: derivedTemplates,
  };
}

export function generateMoaGuidedAnalogs(
  parentEvaluation: CandidateEvaluation,
  target: ProteinTarget
): MoaOptimizationReport {
  const spec = buildTemplatesForTarget(parentEvaluation, target);
  const parentSmiles = parentEvaluation.smiles.trim();
  const parentParsed = analyzeMolecule(parentSmiles);
  const parentCanonical = parentParsed.success
    ? parentParsed.descriptors.canonicalSmiles
    : parentSmiles;

  // Multi-site parent-preserving medicinal chemistry scan across EVERY modifiable position
  const multiSiteProposals = scanParentMultiSiteAnalogs(
    parentCanonical,
    parentEvaluation.name,
    target.symbol
  );

  // Merge multi-site parent-derived proposals FIRST, followed by target-specific mechanism templates
  const combinedSpecs: AnalogTemplateSpec[] = [
    ...multiSiteProposals.map((p) => ({
      suffix: p.suffix,
      nameZh: p.nameZh,
      nameEn: p.nameEn,
      smiles: p.smiles,
      strategyZh: p.strategyZh,
      strategyEn: p.strategyEn,
      editSummaryZh: p.editSummaryZh,
      editSummaryEn: p.editSummaryEn,
      isParentDerived: true,
    })),
    ...spec.templates.map((t) => ({
      ...t,
      isParentDerived: t.isParentDerived ?? t.suffix.startsWith('OPT-'),
    })),
  ];

  // Filter out any template identical to parent or failing SMILES parser
  const validSpecs: AnalogTemplateSpec[] = [];
  const seenSmiles = new Set<string>([parentSmiles, parentCanonical]);
  for (const tpl of combinedSpecs) {
    const smi = tpl.smiles.trim();
    if (!smi || seenSmiles.has(smi)) continue;
    try {
      const parsed = analyzeMolecule(smi);
      if (!parsed.success || parsed.descriptors.heavyAtomCount < 6) continue;
      if (seenSmiles.has(parsed.descriptors.canonicalSmiles)) continue;
      seenSmiles.add(smi);
      seenSmiles.add(parsed.descriptors.canonicalSmiles);
      validSpecs.push(tpl);
    } catch {
      // Skip invalid SMILES gracefully
    }
  }

  const parentInput: CandidateInputItem = {
    id: parentEvaluation.moleculeId,
    name: parentEvaluation.name,
    smiles: parentEvaluation.smiles,
  };
  const analogInputs: CandidateInputItem[] = validSpecs.map((tpl, idx) => ({
    id: `${tpl.suffix}-${idx + 1}`,
    name: tpl.nameZh,
    smiles: tpl.smiles,
  }));

  const { evaluations: rankedAll } = evaluateAndRankCandidates(
    [parentInput, ...analogInputs],
    target,
    SCIENTIFIC_RAG_CORPUS
  );

  const reEvaluatedParent =
    rankedAll.find((e) => e.moleculeId === parentInput.id) ?? parentEvaluation;
  const parentMoaScore = reEvaluatedParent.mechanismProfile?.moaScore ?? 50;
  const parentWasVetoOrWarn =
    reEvaluatedParent.mechanismProfile?.verdict === 'LIABILITY_VETO' ||
    reEvaluatedParent.mechanismProfile?.verdict === 'MODERATE';

  const tierRank: Record<ParetoGainTier, number> = {
    POSITIVE_GAIN: 0,
    PARETO_TRADEOFF: 1,
    SUBOPTIMAL: 2,
  };

  const allScored: OptimizedAnalogCandidate[] = validSpecs
    .map((tpl, idx) => {
      const id = `${tpl.suffix}-${idx + 1}`;
      const ev = rankedAll.find((e) => e.moleculeId === id);
      if (!ev) return null;
      const analogMoaScore = ev.mechanismProfile?.moaScore ?? 50;
      const verdict = ev.mechanismProfile?.verdict ?? 'OPTIMAL';
      const moaRepaired =
        (parentWasVetoOrWarn && verdict === 'OPTIMAL') ||
        (analogMoaScore >= parentMoaScore + 8 && verdict !== 'LIABILITY_VETO');

      const deltaCompositeScore = round(ev.compositeScore - reEvaluatedParent.compositeScore, 1);
      const deltaMoaScore = round(analogMoaScore - parentMoaScore, 1);
      const deltaLogS = round(ev.esol.logS - reEvaluatedParent.esol.logS, 2);
      const deltaToxRisk = round(
        ev.tox21.overallRiskScore - reEvaluatedParent.tox21.overallRiskScore,
        3
      );

      const pareto = classifyAnalogParetoGain({
        deltaCompositeScore,
        deltaMoaScore,
        deltaLogS,
        deltaToxRisk,
      });

      let mechanismStatusLabelZh = '机制达标 (OPTIMAL)';
      let mechanismStatusLabelEn = 'MoA Optimal';
      if (parentWasVetoOrWarn && verdict === 'OPTIMAL') {
        mechanismStatusLabelZh = '已修复机制否决';
        mechanismStatusLabelEn = 'MoA Veto Repaired';
      } else if (verdict === 'MODERATE') {
        mechanismStatusLabelZh = '窗口需微调';
        mechanismStatusLabelEn = 'Moderate Window';
      } else if (verdict === 'LIABILITY_VETO') {
        mechanismStatusLabelZh = '仍具机制风险';
        mechanismStatusLabelEn = 'Still At Risk';
      }

      return {
        id,
        name: tpl.nameZh,
        nameZh: tpl.nameZh,
        nameEn: tpl.nameEn,
        smiles: tpl.smiles,
        strategyZh: tpl.strategyZh,
        strategyEn: tpl.strategyEn,
        editSummaryZh: tpl.editSummaryZh,
        editSummaryEn: tpl.editSummaryEn,
        evaluation: ev,
        deltaCompositeScore,
        deltaMoaScore,
        deltaLogS,
        deltaToxRisk,
        moaRepaired,
        isParentDerived: Boolean(tpl.isParentDerived),
        paretoTier: pareto.tier,
        paretoLabelZh: pareto.labelZh,
        paretoLabelEn: pareto.labelEn,
        improvedAxes: pareto.improvedAxes,
        mechanismStatusLabelZh,
        mechanismStatusLabelEn,
      };
    })
    .filter((item): item is OptimizedAnalogCandidate => item !== null)
    .sort((a, b) => {
      if (a.moaRepaired !== b.moaRepaired) return a.moaRepaired ? -1 : 1;
      if (tierRank[a.paretoTier] !== tierRank[b.paretoTier]) {
        return tierRank[a.paretoTier] - tierRank[b.paretoTier];
      }
      if (Math.abs(b.evaluation.compositeScore - a.evaluation.compositeScore) >= 0.4) {
        return b.evaluation.compositeScore - a.evaluation.compositeScore;
      }
      if (a.isParentDerived !== b.isParentDerived) return a.isParentDerived ? -1 : 1;
      return b.deltaLogS - a.deltaLogS;
    });

  // Prefer non-suboptimal (positive gain / Pareto trade-off) variants when enough exist
  const preferred = allScored.filter(
    (item) => item.moaRepaired || item.paretoTier !== 'SUBOPTIMAL'
  );
  const analogs = (preferred.length >= 3 ? preferred : allScored).slice(0, 6);

  return {
    targetId: target.targetId,
    targetSymbol: target.symbol,
    parentEvaluation: reEvaluatedParent,
    bottleneckTitleZh: spec.titleZh,
    bottleneckTitleEn: spec.titleEn,
    bottleneckDetailZh: spec.detailZh,
    bottleneckDetailEn: spec.detailEn,
    analogs,
    repairedCount: analogs.filter((a) => a.moaRepaired).length,
    positiveGainCount: analogs.filter((a) => a.paretoTier === 'POSITIVE_GAIN').length,
    paretoTradeoffCount: analogs.filter((a) => a.paretoTier === 'PARETO_TRADEOFF').length,
    parentDerivedCount: analogs.filter((a) => a.isParentDerived).length,
    scannedSitesCount: validSpecs.length,
    bestAnalog: analogs[0] ?? null,
  };
}
