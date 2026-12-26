import { analyzeMolecule } from './smiles';

export interface BuildingBlockItem {
  catalogId: string;
  vendor: 'Enamine' | 'Sigma-Aldrich' | 'WuXi AppTec' | 'Oakwood' | 'Bidepharm';
  nameZh: string;
  nameEn: string;
  smiles: string;
  priceUsdPerGram: number;
  leadTimeDays: number;
  inStock: boolean;
}

export interface RetrosynthesisStep {
  stepNumber: number;
  reactionTypeZh: string;
  reactionTypeEn: string;
  disconnectionBond: string;
  reagents: string;
  solventTemp: string;
  estimatedYieldPct: number;
  productLabel: string;
  precursors: string[];
  riskNoteZh: string;
  riskNoteEn: string;
}

export interface RetrosynthesisRoute {
  routeId: 'ROUTE_A' | 'ROUTE_B' | 'ROUTE_C';
  titleZh: string;
  titleEn: string;
  badgeZh: string;
  badgeEn: string;
  stepCount: number;
  overallYieldPct: number;
  estimatedCost100mgUsd: number;
  estimatedCost10gUsd: number;
  leadTimeDays: number;
  complexityScore: number; // 1 (easy) .. 10 (hard)
  steps: RetrosynthesisStep[];
  buildingBlocks: BuildingBlockItem[];
}

export interface RetrosynthesisPlan {
  moleculeName: string;
  smiles: string;
  molecularWeight: number;
  ringCount: number;
  chiralCenterCount: number;
  detectedMotifs: string[];
  routes: RetrosynthesisRoute[];
}

function escapeCsvFormulaCell(raw: string | number): string {
  const s = String(raw);
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/**
 * Analyzes a candidate SMILES and constructs 3 alternative multi-step retrosynthesis
 * disconnection trees with realistic reagents, yields, commercial building blocks, and CRO cost/lead time.
 */
export function buildRetrosynthesisPlan(
  smiles: string,
  moleculeName: string
): RetrosynthesisPlan {
  const parsed = analyzeMolecule(smiles, { name: moleculeName });
  const mw = parsed.success ? parsed.descriptors.molecularWeight : 420;
  const ringCount = parsed.success ? parsed.descriptors.ringCount : 3;
  const chiralMatches = smiles.match(/@/g) ?? [];
  const chiralCenterCount = Math.min(6, chiralMatches.length);

  const hasAmide = /C\(=O\)N|NC\(=O\)/i.test(smiles);
  const hasSulfone = /S\(=O\)\(=O\)/i.test(smiles);
  const hasArylEther = /Oc[0-9]|c[0-9]O/i.test(smiles);
  const hasHeterocycle = /[nso][0-9]/i.test(smiles);
  const hasHalogen = /Cl|Br|F/.test(smiles);
  const hasCarboxylic = /C\(=O\)O(?:[^C]|$)/i.test(smiles);

  const detectedMotifs: string[] = [];
  if (hasAmide) detectedMotifs.push('Amide C-N');
  if (hasArylEther) detectedMotifs.push('Aryl Ether C-O');
  if (hasSulfone) detectedMotifs.push('Sulfone / Sulfonamide');
  if (hasHeterocycle) detectedMotifs.push('Heteroaryl Ring');
  if (hasHalogen) detectedMotifs.push('Aryl Halide / Fluoro');
  if (chiralCenterCount > 0) detectedMotifs.push(`${chiralCenterCount}× Chiral Center`);
  if (detectedMotifs.length === 0) detectedMotifs.push('Carbon-Carbon Core');

  const shortName = moleculeName.split('(')[0].trim().slice(0, 32) || 'Candidate';

  // Route A: Convergent High-Yield Amide / Cross-Coupling Route
  const routeASteps: RetrosynthesisStep[] = [
    {
      stepNumber: 1,
      reactionTypeZh: hasAmide ? '酰胺缩合偶联 (HATU / DIPEA)' : '末期官能团偶联 (Ullmann / 酰化)',
      reactionTypeEn: hasAmide ? 'Amide Coupling (HATU / DIPEA)' : 'Late-Stage Acylation / Coupling',
      disconnectionBond: hasAmide ? 'C(=O)—NH' : 'Ar—X',
      reagents: hasAmide ? 'HATU (1.2 eq), DIPEA (2.5 eq)' : 'EDCI (1.3 eq), HOBt (1.2 eq), Et3N',
      solventTemp: 'DMF, 25 °C, 4 h',
      estimatedYieldPct: 86,
      productLabel: shortName,
      precursors: ['Core Carboxylic Acid INT-A1', hasHeterocycle ? 'Aminothiazole / Pyrazole BB-1' : 'Amine Building Block BB-1'],
      riskNoteZh: '温和条件下手性保持率 >99%，适合平行库快速合成。',
      riskNoteEn: 'Preserves stereocenters (>99% ee); ideal for parallel library synthesis.',
    },
    {
      stepNumber: 2,
      reactionTypeZh: hasArylEther
        ? '亲核芳香取代成醚 (SNAr Aryl Ether)'
        : 'Suzuki-Miyaura 钯催化芳基偶联',
      reactionTypeEn: hasArylEther ? 'SNAr Aryl Etherification' : 'Suzuki-Miyaura Cross-Coupling',
      disconnectionBond: hasArylEther ? 'Ar—O—Ar' : 'Ar—Ar (Csp2-Csp2)',
      reagents: hasArylEther ? 'Cs2CO3 (2.0 eq), CuI (cat.)' : 'Pd(dppf)Cl2 (5 mol%), K2CO3 (2.5 eq)',
      solventTemp: hasArylEther ? 'DMSO, 95 °C, 8 h' : '1,4-Dioxane / H2O (4:1), 85 °C, 6 h',
      estimatedYieldPct: 79,
      productLabel: 'Core Carboxylic Acid INT-A1',
      precursors: ['Substituted Aryl Bromide/Fluoride BB-2', hasArylEther ? 'Phenol / Alcohol BB-3' : 'Aryl Boronic Ester BB-3'],
      riskNoteZh: hasArylEther ? '需监控二聚副产物，后处理用硅胶柱纯化。' : '注意除 Pd 残留（<10 ppm，可用 TMT/硅胶除钯剂）。',
      riskNoteEn: hasArylEther ? 'Monitor diaryl side-product; flash chromatography cleanup.' : 'Scavenge residual Pd (<10 ppm via SiliaMetS Thiol).',
    },
  ];

  if (chiralCenterCount > 0 || hasSulfone || hasCarboxylic) {
    routeASteps.push({
      stepNumber: 3,
      reactionTypeZh: chiralCenterCount > 0 ? '手性拆分 / 不对称还原胺化' : '酯水解 / 磺酰化官能团转化',
      reactionTypeEn: chiralCenterCount > 0 ? 'Chiral Auxiliary / Asymmetric Installation' : 'Ester Hydrolysis / Sulfonylation',
      disconnectionBond: chiralCenterCount > 0 ? 'C*—N / C*—O' : 'S(=O)2—C / CO2R',
      reagents: chiralCenterCount > 0 ? 'LiOH·H2O (3.0 eq) + Chiral Pool Starting Material' : 'LiOH·H2O (2.5 eq) or mCPBA',
      solventTemp: 'THF / MeOH / H2O, 0 → 25 °C, 3 h',
      estimatedYieldPct: 91,
      productLabel: 'Substituted Aryl Bromide/Fluoride BB-2',
      precursors: ['Commercial Chiral Ester BB-4'],
      riskNoteZh: '采用市售光学纯手性原料可规避昂贵 SFC 手性拆分。',
      riskNoteEn: 'Using commercial chiral-pool ester avoids costly preparative SFC separation.',
    });
  }

  const yieldA = Math.round(
    routeASteps.reduce((acc, s) => acc * (s.estimatedYieldPct / 100), 1) * 100
  );

  const routeABlocks: BuildingBlockItem[] = [
    {
      catalogId: 'EN300-21489',
      vendor: 'Enamine',
      nameZh: hasHeterocycle ? '2-氨基杂环吡唑/噻唑砌块' : '功能化伯胺砌块',
      nameEn: hasHeterocycle ? '2-Amino Heteroaryl Building Block' : 'Functionalized Primary Amine BB',
      smiles: hasHeterocycle ? 'Cc1[nH]ncc1N' : 'NCC1CCOCC1',
      priceUsdPerGram: 38,
      leadTimeDays: 5,
      inStock: true,
    },
    {
      catalogId: 'WX-44102',
      vendor: 'WuXi AppTec',
      nameZh: hasHalogen ? '卤代芳基羧酸甲酯母核' : '取代苯甲酸甲酯母核',
      nameEn: hasHalogen ? 'Halogenated Aryl Methyl Ester Core' : 'Substituted Benzoate Core',
      smiles: hasHalogen ? 'COC(=O)c1cc(Br)cc(Cl)c1' : 'COC(=O)c1ccc(Br)cc1',
      priceUsdPerGram: 24,
      leadTimeDays: 4,
      inStock: true,
    },
    {
      catalogId: 'BD-88310',
      vendor: 'Bidepharm',
      nameZh: hasArylEther ? '取代酚/醇亲核砌块' : '杂环硼酸频哪醇酯砌块',
      nameEn: hasArylEther ? 'Substituted Phenol / Alcohol Nucleophile' : 'Heteroaryl Boronic Pinacol Ester',
      smiles: hasArylEther ? 'Oc1cccc(Cl)c1' : 'CC1(C)OB(c2ccccc2)OC1(C)C',
      priceUsdPerGram: 31,
      leadTimeDays: 3,
      inStock: true,
    },
  ];

  // Route B: Low-Cost Linear Bulk Building Block Route
  const routeBSteps: RetrosynthesisStep[] = [
    {
      stepNumber: 1,
      reactionTypeZh: 'Buchwald-Hartwig 碳氮偶联',
      reactionTypeEn: 'Buchwald-Hartwig C-N Amination',
      disconnectionBond: 'Ar—N',
      reagents: 'Pd2(dba)3 (2 mol%), XPhos (4 mol%), NaOtBu',
      solventTemp: 'Toluene, 100 °C, 10 h',
      estimatedYieldPct: 74,
      productLabel: shortName,
      precursors: ['Aryl Chloride Intermediate INT-B1', 'Commercial Amine BB-B1'],
      riskNoteZh: '成本较低，但对无水无氧操作及配体筛选敏感。',
      riskNoteEn: 'Lower raw-material cost; requires rigorous degassing and ligand screening.',
    },
    {
      stepNumber: 2,
      reactionTypeZh: '酰氯活化缩合（低成本 SOCl2 路线）',
      reactionTypeEn: 'Acid Chloride Coupling (Low-Cost SOCl2)',
      disconnectionBond: 'C(=O)—Cl → C(=O)—N',
      reagents: 'SOCl2 (1.5 eq), Et3N (2.2 eq)',
      solventTemp: 'DCM, 0 → 20 °C, 2 h',
      estimatedYieldPct: 82,
      productLabel: 'Aryl Chloride Intermediate INT-B1',
      precursors: ['Bulk Benzoic Acid BB-B2', 'Core Linker Amine BB-B3'],
      riskNoteZh: '无贵重缩合剂成本，适合 10g 以上动物药效放大批次。',
      riskNoteEn: 'Eliminates HATU cost; well-suited for >10 g in vivo pharmacology scale-up.',
    },
    {
      stepNumber: 3,
      reactionTypeZh: '还原胺化 / 烷基化构建侧链',
      reactionTypeEn: 'Reductive Amination / Alkylation',
      disconnectionBond: 'C—N / C—O',
      reagents: 'NaBH(OAc)3 (1.8 eq), AcOH (1.0 eq)',
      solventTemp: 'DCE / MeOH, 25 °C, 5 h',
      estimatedYieldPct: 78,
      productLabel: 'Core Linker Amine BB-B3',
      precursors: ['Aldehyde Commodity BB-B4'],
      riskNoteZh: '反应温和、副产物少，收率稳定。',
      riskNoteEn: 'Mild, reproducible conditions with minimal side products.',
    },
  ];
  const yieldB = Math.round(
    routeBSteps.reduce((acc, s) => acc * (s.estimatedYieldPct / 100), 1) * 100
  );

  // Route C: Late-Stage Functionalization / Rapid SAR Analog Route
  const routeCSteps: RetrosynthesisStep[] = [
    {
      stepNumber: 1,
      reactionTypeZh: '末期 C-H 氟代 / 极性基团精准修饰 (LSF)',
      reactionTypeEn: 'Late-Stage C-H / Polar Functionalization (LSF)',
      disconnectionBond: 'Ar—H → Ar—R',
      reagents: 'Selectfluor or Ir[dF(CF3)ppy]2(dtbbpy)PF6 photocatalyst',
      solventTemp: 'MeCN, Blue LED 450 nm, 25 °C, 12 h',
      estimatedYieldPct: 62,
      productLabel: shortName,
      precursors: ['Parent Advanced Scaffold INT-C1'],
      riskNoteZh: '一步直达 SAR 衍生物，适合快速验证 MMP 构效跃升假设。',
      riskNoteEn: '1-step SAR analog access directly from parent scaffold to test MMP hypotheses.',
    },
    {
      stepNumber: 2,
      reactionTypeZh: '一锅法多组分杂环组装 (Green Solvent)',
      reactionTypeEn: 'One-Pot Heterocycle Assembly (2-MeTHF)',
      disconnectionBond: 'Ring Closure',
      reagents: 'T3P (1.5 eq, 50% in EtOAc), DIPEA',
      solventTemp: '2-MeTHF, 60 °C, 4 h',
      estimatedYieldPct: 81,
      productLabel: 'Parent Advanced Scaffold INT-C1',
      precursors: ['Commercial Core Acid BB-C1', 'Commercial Heterocycle BB-C2'],
      riskNoteZh: '采用绿色溶剂 2-MeTHF 与 T3P，避免 DMF 生殖毒性风险。',
      riskNoteEn: 'Uses green solvent 2-MeTHF and T3P, eliminating DMF reprotoxicity concerns.',
    },
  ];
  const yieldC = Math.round(
    routeCSteps.reduce((acc, s) => acc * (s.estimatedYieldPct / 100), 1) * 100
  );

  const baseComplexity = Math.min(
    9.5,
    Math.max(2.1, Number((2.2 + ringCount * 0.65 + chiralCenterCount * 0.9 + mw / 320).toFixed(1)))
  );

  const routes: RetrosynthesisRoute[] = [
    {
      routeId: 'ROUTE_A',
      titleZh: '路线 A：收敛式高收率路线（推荐首合成）',
      titleEn: 'Route A: Convergent High-Yield Route (Recommended)',
      badgeZh: '推荐 · 最高收率',
      badgeEn: 'Recommended · Best Yield',
      stepCount: routeASteps.length,
      overallYieldPct: yieldA,
      estimatedCost100mgUsd: Math.round(680 + routeASteps.length * 290 + chiralCenterCount * 180),
      estimatedCost10gUsd: Math.round(2850 + routeASteps.length * 1150 + chiralCenterCount * 650),
      leadTimeDays: 10 + routeASteps.length * 3 + chiralCenterCount * 2,
      complexityScore: baseComplexity,
      steps: routeASteps,
      buildingBlocks: routeABlocks,
    },
    {
      routeId: 'ROUTE_B',
      titleZh: '路线 B：大宗廉价砌块放大路线（适合 10g 药效批）',
      titleEn: 'Route B: Low-Cost Bulk Building-Block Route (Scale-Up)',
      badgeZh: '最低物料成本',
      badgeEn: 'Lowest Cost / Scale-Up',
      stepCount: routeBSteps.length,
      overallYieldPct: yieldB,
      estimatedCost100mgUsd: Math.round(540 + routeBSteps.length * 210 + chiralCenterCount * 140),
      estimatedCost10gUsd: Math.round(1950 + routeBSteps.length * 780 + chiralCenterCount * 420),
      leadTimeDays: 12 + routeBSteps.length * 3,
      complexityScore: Number(Math.min(9.8, baseComplexity + 0.4).toFixed(1)),
      steps: routeBSteps,
      buildingBlocks: routeABlocks.map((b, i) => ({
        ...b,
        vendor: i === 0 ? 'Bidepharm' : 'Oakwood',
        priceUsdPerGram: Math.max(9, Math.round(b.priceUsdPerGram * 0.62)),
        leadTimeDays: b.leadTimeDays + 1,
      })),
    },
    {
      routeId: 'ROUTE_C',
      titleZh: '路线 C：绿色溶剂 / 末期官能团化速筛路线',
      titleEn: 'Route C: Green-Solvent & Late-Stage SAR Route',
      badgeZh: '最短交期 · 绿色工艺',
      badgeEn: 'Fastest · Green Process',
      stepCount: routeCSteps.length,
      overallYieldPct: yieldC,
      estimatedCost100mgUsd: Math.round(790 + routeCSteps.length * 260),
      estimatedCost10gUsd: Math.round(3200 + routeCSteps.length * 1050),
      leadTimeDays: 7 + routeCSteps.length * 3,
      complexityScore: Number(Math.max(2.0, baseComplexity - 0.3).toFixed(1)),
      steps: routeCSteps,
      buildingBlocks: routeABlocks.slice(0, 2).map((b) => ({
        ...b,
        vendor: 'Sigma-Aldrich',
        priceUsdPerGram: Math.round(b.priceUsdPerGram * 1.15),
        leadTimeDays: 2,
      })),
    },
  ];

  return {
    moleculeName: shortName,
    smiles,
    molecularWeight: Number(mw.toFixed(1)),
    ringCount,
    chiralCenterCount,
    detectedMotifs,
    routes,
  };
}

export function buildCroSynthesisOrderCsv(
  plan: RetrosynthesisPlan,
  route: RetrosynthesisRoute,
  targetSymbol: string
): string {
  const header = [
    'Target',
    'Molecule_Name',
    'SMILES',
    'Route_ID',
    'Step_No',
    'Reaction_Type',
    'Disconnection',
    'Reagents',
    'Solvent_Temp',
    'Est_Yield_Pct',
    'Est_100mg_USD',
    'Est_10g_USD',
    'CRO_Lead_Time_Days',
  ].join(',');

  const rows = route.steps.map((s) =>
    [
      targetSymbol,
      plan.moleculeName,
      plan.smiles,
      route.routeId,
      s.stepNumber,
      s.reactionTypeEn,
      s.disconnectionBond,
      s.reagents,
      s.solventTemp,
      s.estimatedYieldPct,
      route.estimatedCost100mgUsd,
      route.estimatedCost10gUsd,
      route.leadTimeDays,
    ]
      .map(escapeCsvFormulaCell)
      .join(',')
  );

  return [header, ...rows].join('\n');
}
