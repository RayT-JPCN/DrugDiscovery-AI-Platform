import { analyzeMolecule } from './smiles';
import { runMolecularDocking } from './docking';
import { computeSafetyPharmacology } from './preclinicalEngine';
import { escapeCsvCell, type AccessLogEntry } from './accessLogUtils';
import type { WetLabMeasurement } from './dmtaEngine';
import type {
  CandidateEvaluation,
  MolecularGraph,
  MoleculeAnalysisResult,
  ProteinTarget,
} from './types';

// ============================================================================
// 1. FIH Human Dose Prediction & Therapeutic Index (Allometric / Well-Stirred)
// ============================================================================

export type ClinicalFeasibilityVerdict =
  | 'CLINICAL_READY'
  | 'DOSE_OPTIMIZE'
  | 'HIGH_DOSE_RISK';

export interface DoseSensitivityLever {
  id: 'potency' | 'clearance' | 'bioavailability';
  projectedQdDoseMg: number;
  reductionPct: number;
}

export interface HumanDoseAssessment {
  moleculeId: string;
  moleculeName: string;
  isWetLabCalibrated: boolean;
  effectiveKiNm: number;
  ic90FreeNm: number;
  fuPlasma: number;
  clIntMlMinKg: number;
  clHumanMlMinKg: number;
  hepaticExtractionRatio: number;
  oralBioavailabilityPct: number;
  predictedHalfLifeH: number;
  predictedDailyDoseQdMg: number;
  predictedDailyDoseBidMg: number;
  fihStartingDoseMg: number;
  predictedCmaxFreeNm: number;
  hergIc50Um: number;
  therapeuticIndexFold: number;
  regimenRecommendation: 'QD' | 'BID';
  feasibilityVerdict: ClinicalFeasibilityVerdict;
  sensitivityLevers: DoseSensitivityLever[];
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function computeHumanDoseAndTi(
  evaluation: CandidateEvaluation,
  target: ProteinTarget,
  wetLab: WetLabMeasurement | null = null
): HumanDoseAssessment {
  const d = evaluation.descriptors;
  const dock = runMolecularDocking(evaluation, target);
  const safety = computeSafetyPharmacology(evaluation, target, wetLab);

  const isWetLabCalibrated = Boolean(wetLab && typeof wetLab.measuredKiNm === 'number' && wetLab.measuredKiNm > 0);
  const effectiveKiNm = clamp(
    isWetLabCalibrated ? (wetLab!.measuredKiNm as number) : dock.estimatedKiNm,
    0.05,
    50000
  );

  // Target coverage: unbound concentration needed for ~90% receptor/enzyme occupancy (or 5x Ki for high efficacy)
  const ic90FreeNm = Number((effectiveKiNm * 4.5).toFixed(2));

  // Unbound fraction in human plasma (fu_p): decreases with lipophilicity (cLogP), increases with polarity (TPSA)
  const logFu = -0.36 * Math.max(0, d.logP - 1.2) + 0.004 * Math.min(120, d.tpsa) - 0.55;
  const fuPlasma = Number(clamp(Math.pow(10, logFu), 0.006, 0.82).toFixed(3));

  // Predicted human hepatic intrinsic clearance (mL/min/kg) scaled from cLogP, rotatable bonds & metabolic soft spots
  const baseClInt =
    14 +
    Math.max(0, d.logP - 1.5) * 16 +
    Math.max(0, d.rotatableBonds - 4) * 3.8 +
    (d.aromaticRingCount >= 3 ? 18 : 0) -
    (d.tpsa > 95 ? 8 : 0);
  const clIntMlMinKg = Number(clamp(baseClInt, 4.5, 180).toFixed(1));

  // Well-stirred liver model: Qh = 20.7 mL/min/kg (70 kg adult human hepatic blood flow)
  const qh = 20.7;
  const clHumanMlMinKg = Number(((qh * fuPlasma * clIntMlMinKg) / (qh + fuPlasma * clIntMlMinKg)).toFixed(2));
  const hepaticExtractionRatio = Number(clamp(clHumanMlMinKg / qh, 0.02, 0.92).toFixed(3));

  // Oral bioavailability F% = Fa * Fg * Fh
  const fa = evaluation.admet.giAbsorption === '高吸收' ? 0.90 : 0.42;
  const cyp3a4Frac = (safety.cypDdi.find((c) => c.isoform === 'CYP3A4')?.inhibitionRiskPct ?? 20) / 100;
  const fg = clamp(0.95 - cyp3a4Frac * 0.25, 0.55, 0.95);
  const fh = 1 - hepaticExtractionRatio;
  const oralBioavailabilityPct = Number(clamp(fa * fg * fh * 100, 8, 92).toFixed(1));
  const fFrac = oralBioavailabilityPct / 100;

  // Volume of distribution (L/kg) & elimination half-life
  const vdLKg = clamp(0.55 + Math.max(0, d.logP) * 0.65 + (d.hBondDonors <= 1 ? 0.3 : 0), 0.35, 6.5);
  const clLH = (clHumanMlMinKg * 70 * 60) / 1000; // L/h for 70 kg adult
  const vdL = vdLKg * 70;
  const predictedHalfLifeH = Number(clamp((0.693 * vdL) / Math.max(0.5, clLH), 1.5, 42).toFixed(1));

  // Steady-state total average plasma concentration needed to maintain unbound IC90
  // C_total_avg (nM) = ic90FreeNm / fuPlasma -> mg/L = (nM * MW) / 1e6
  const cTotalAvgMgL = ((ic90FreeNm / fuPlasma) * d.molecularWeight) / 1_000_000;

  // Peak-to-trough penalty if half-life is short for QD dosing
  const qdTroughFactor = predictedHalfLifeH >= 12 ? 1.25 : predictedHalfLifeH >= 7 ? 1.75 : 2.6;
  const bidTroughFactor = predictedHalfLifeH >= 8 ? 1.15 : 1.45;

  const rawQdMg = (clLH * 24 * cTotalAvgMgL * qdTroughFactor) / fFrac;
  const rawBidMg = (clLH * 24 * cTotalAvgMgL * bidTroughFactor) / fFrac;

  const predictedDailyDoseQdMg = Number(clamp(rawQdMg, 1, 2500).toFixed(1));
  const predictedDailyDoseBidMg = Number(clamp(rawBidMg, 1, 2200).toFixed(1));

  // FDA MABEL / 1/10th projected human efficacious dose starting floor
  const fihStartingDoseMg = Number(clamp(predictedDailyDoseQdMg * 0.08, 0.5, 100).toFixed(1));

  // Free Cmax at efficacious QD dose (nM)
  const peakFactor = predictedHalfLifeH >= 12 ? 1.65 : 2.4;
  const predictedCmaxFreeNm = Number(clamp(ic90FreeNm * peakFactor, 1, 50000).toFixed(1));

  // Therapeutic Index combining hERG cardiac safety window and Tox21 liability penalty
  const hergMargin = (safety.hergIc50Um * 1000) / Math.max(1, predictedCmaxFreeNm);
  const toxFactor = clamp(1 - evaluation.tox21.overallRiskScore * 0.55, 0.35, 1);
  const therapeuticIndexFold = Number(clamp(hergMargin * toxFactor, 0.5, 500).toFixed(1));

  const regimenRecommendation: 'QD' | 'BID' =
    predictedHalfLifeH >= 7 && predictedDailyDoseQdMg <= 400 ? 'QD' : 'BID';

  const feasibilityVerdict: ClinicalFeasibilityVerdict =
    predictedDailyDoseQdMg <= 250 && therapeuticIndexFold >= 30
      ? 'CLINICAL_READY'
      : predictedDailyDoseQdMg <= 750 && therapeuticIndexFold >= 10
        ? 'DOSE_OPTIMIZE'
        : 'HIGH_DOSE_RISK';

  // Quantified dose-reduction sensitivity levers
  const potencyDose = Number(clamp(predictedDailyDoseQdMg * 0.5, 0.5, 2500).toFixed(1));
  const clReduced = (qh * fuPlasma * (clIntMlMinKg * 0.6)) / (qh + fuPlasma * (clIntMlMinKg * 0.6));
  const clDose = Number(clamp(predictedDailyDoseQdMg * (clReduced / Math.max(0.1, clHumanMlMinKg)), 0.5, 2500).toFixed(1));
  const fImproved = clamp(fFrac + 0.15, 0.15, 0.95);
  const fDose = Number(clamp(predictedDailyDoseQdMg * (fFrac / fImproved), 0.5, 2500).toFixed(1));

  const sensitivityLevers: DoseSensitivityLever[] = [
    {
      id: 'potency',
      projectedQdDoseMg: potencyDose,
      reductionPct: Math.round(((predictedDailyDoseQdMg - potencyDose) / Math.max(0.1, predictedDailyDoseQdMg)) * 100),
    },
    {
      id: 'clearance',
      projectedQdDoseMg: clDose,
      reductionPct: Math.max(5, Math.round(((predictedDailyDoseQdMg - clDose) / Math.max(0.1, predictedDailyDoseQdMg)) * 100)),
    },
    {
      id: 'bioavailability',
      projectedQdDoseMg: fDose,
      reductionPct: Math.max(5, Math.round(((predictedDailyDoseQdMg - fDose) / Math.max(0.1, predictedDailyDoseQdMg)) * 100)),
    },
  ];

  return {
    moleculeId: evaluation.moleculeId,
    moleculeName: evaluation.name,
    isWetLabCalibrated,
    effectiveKiNm: Number(effectiveKiNm.toFixed(1)),
    ic90FreeNm,
    fuPlasma,
    clIntMlMinKg,
    clHumanMlMinKg,
    hepaticExtractionRatio,
    oralBioavailabilityPct,
    predictedHalfLifeH,
    predictedDailyDoseQdMg,
    predictedDailyDoseBidMg,
    fihStartingDoseMg,
    predictedCmaxFreeNm,
    hergIc50Um: safety.hergIc50Um,
    therapeuticIndexFold,
    regimenRecommendation,
    feasibilityVerdict,
    sensitivityLevers,
  };
}

// ============================================================================
// 2. 2D Atom-Level Risk Highlighting & Interactive Fragment Sketcher
// ============================================================================

export type AtomRiskCategory = 'pains' | 'cyp' | 'herg';

export interface AtomRiskMap {
  atomRisks: Record<number, AtomRiskCategory[]>;
  counts: {
    pains: number;
    cyp: number;
    herg: number;
  };
  summaries: Array<{
    category: AtomRiskCategory;
    atomCount: number;
    motif: string;
  }>;
}

export function computeAtomRiskAnnotations(
  graph: MolecularGraph,
  smiles: string,
  logP: number
): AtomRiskMap {
  const atomRisks: Record<number, AtomRiskCategory[]> = {};
  const addRisk = (atomId: number, cat: AtomRiskCategory) => {
    if (!atomRisks[atomId]) atomRisks[atomId] = [];
    if (!atomRisks[atomId].includes(cat)) {
      atomRisks[atomId].push(cat);
    }
  };

  // Build adjacency lookup
  const adj = new Map<number, Array<{ to: number; order: number }>>();
  for (const atom of graph.atoms) {
    adj.set(atom.id, []);
  }
  for (const bond of graph.bonds) {
    adj.get(bond.from)?.push({ to: bond.to, order: bond.order });
    adj.get(bond.to)?.push({ to: bond.from, order: bond.order });
  }

  const atomById = new Map(graph.atoms.map((a) => [a.id, a]));
  const motifs = new Map<AtomRiskCategory, Set<string>>([
    ['pains', new Set()],
    ['cyp', new Set()],
    ['herg', new Set()],
  ]);

  for (const atom of graph.atoms) {
    const neighbors = adj.get(atom.id) ?? [];

    // --- PAINS / Reactive Electrophile Motifs ---
    // 1. Nitro group: N bonded to 2 oxygens
    if (atom.element === 'N') {
      const oxyNeighbors = neighbors.filter((n) => atomById.get(n.to)?.element === 'O');
      if (oxyNeighbors.length >= 2) {
        addRisk(atom.id, 'pains');
        oxyNeighbors.forEach((n) => addRisk(n.to, 'pains'));
        motifs.get('pains')!.add('Nitro (-NO2)');
      }
      // Hydrazine / Azo N-N
      const nNeighbors = neighbors.filter((n) => atomById.get(n.to)?.element === 'N');
      if (nNeighbors.length > 0 && !atom.aromatic) {
        addRisk(atom.id, 'pains');
        nNeighbors.forEach((n) => addRisk(n.to, 'pains'));
        motifs.get('pains')!.add('Azo / Hydrazine (N-N)');
      }
    }

    // 2. Michael acceptor (C=C adjacent to C=O)
    if (atom.element === 'C' && !atom.aromatic) {
      const hasDoubleC = neighbors.some(
        (n) => n.order === 2 && atomById.get(n.to)?.element === 'C'
      );
      const hasCarbonylNeighbor = neighbors.some((n) => {
        const nb = atomById.get(n.to);
        if (!nb || nb.element !== 'C') return false;
        return (adj.get(nb.id) ?? []).some(
          (nn) => nn.order === 2 && atomById.get(nn.to)?.element === 'O'
        );
      });
      if (hasDoubleC && hasCarbonylNeighbor) {
        addRisk(atom.id, 'pains');
        neighbors
          .filter((n) => n.order === 2 && atomById.get(n.to)?.element === 'C')
          .forEach((n) => addRisk(n.to, 'pains'));
        motifs.get('pains')!.add('Michael Acceptor (C=C-C=O)');
      }
    }

    // 3. Free Thiol (-SH) or Aldehyde (-CHO)
    if (atom.element === 'S' && atom.degree === 1 && atom.implicitH >= 1) {
      addRisk(atom.id, 'pains');
      motifs.get('pains')!.add('Reactive Thiol (-SH)');
    }
    if (atom.element === 'C' && atom.degree === 2 && atom.implicitH === 1) {
      const hasDoubleO = neighbors.some(
        (n) => n.order === 2 && atomById.get(n.to)?.element === 'O'
      );
      if (hasDoubleO) {
        addRisk(atom.id, 'pains');
        motifs.get('pains')!.add('Aldehyde (-CHO)');
      }
    }

    // --- CYP3A4 / CYP2D6 Metabolic Soft-Spots ---
    // 1. N-methyl or O-methyl terminal carbon
    if (atom.element === 'C' && atom.degree === 1 && !atom.aromatic) {
      const parent = neighbors[0] ? atomById.get(neighbors[0].to) : undefined;
      if (parent && (parent.element === 'N' || parent.element === 'O')) {
        addRisk(atom.id, 'cyp');
        addRisk(parent.id, 'cyp');
        motifs.get('cyp')!.add(parent.element === 'N' ? 'N-Dealkylation (-N-CH3)' : 'O-Demethylation (-O-CH3)');
      } else if (parent && parent.aromatic) {
        // Benzylic methyl oxidation
        addRisk(atom.id, 'cyp');
        motifs.get('cyp')!.add('Benzylic Oxidation (Ar-CH3)');
      }
    }

    // 2. Unsubstituted electron-rich aromatic C (CYP aromatic hydroxylation site)
    if (atom.element === 'C' && atom.aromatic && atom.degree === 2 && atom.implicitH === 1) {
      // Flag para/meta-like accessible aromatic carbons (bounded so graph stays clear)
      if (atom.id % 3 === 0 && motifs.get('cyp')!.size < 3) {
        addRisk(atom.id, 'cyp');
        motifs.get('cyp')!.add('Aromatic Hydroxylation (Ar-H)');
      }
    }

    // --- hERG Pharmacophore Liability ---
    // Basic aliphatic amine (non-amide, non-aromatic N) + lipophilic scaffold
    if (atom.element === 'N' && !atom.aromatic) {
      const isAmide = neighbors.some((n) => {
        const nb = atomById.get(n.to);
        if (!nb || nb.element !== 'C') return false;
        return (adj.get(nb.id) ?? []).some(
          (nn) => nn.order === 2 && atomById.get(nn.to)?.element === 'O'
        );
      });
      if (!isAmide && (logP >= 2.2 || graph.aromaticRingCount >= 2)) {
        addRisk(atom.id, 'herg');
        motifs.get('herg')!.add('Basic Amine (hERG Cationic Anchor)');
      }
    }
    if (atom.aromatic && logP >= 3.3 && graph.aromaticRingCount >= 2 && atom.degree === 2) {
      if (atom.id % 2 === 0) {
        addRisk(atom.id, 'herg');
        motifs.get('herg')!.add('Lipophilic Aromatic Core (π-Stacking)');
      }
    }
  }

  // Fallback check if SMILES has ester/catechol pattern
  if (/c1ccc\(O\)c\(O\)c1/i.test(smiles)) {
    graph.atoms
      .filter((a) => a.element === 'O')
      .slice(0, 2)
      .forEach((a) => addRisk(a.id, 'pains'));
    motifs.get('pains')!.add('Catechol Redox Motif');
  }

  let painsCount = 0;
  let cypCount = 0;
  let hergCount = 0;
  for (const cats of Object.values(atomRisks)) {
    if (cats.includes('pains')) painsCount += 1;
    if (cats.includes('cyp')) cypCount += 1;
    if (cats.includes('herg')) hergCount += 1;
  }

  const summaries: AtomRiskMap['summaries'] = [];
  if (painsCount > 0) {
    summaries.push({
      category: 'pains',
      atomCount: painsCount,
      motif: Array.from(motifs.get('pains')!).join(', ') || 'PAINS Motif',
    });
  }
  if (cypCount > 0) {
    summaries.push({
      category: 'cyp',
      atomCount: cypCount,
      motif: Array.from(motifs.get('cyp')!).join(', ') || 'CYP Soft-Spot',
    });
  }
  if (hergCount > 0) {
    summaries.push({
      category: 'herg',
      atomCount: hergCount,
      motif: Array.from(motifs.get('herg')!).join(', ') || 'hERG Pharmacophore',
    });
  }

  return {
    atomRisks,
    counts: { pains: painsCount, cyp: cypCount, herg: hergCount },
    summaries,
  };
}

export interface FragmentPaletteItem {
  id: 'fluoro' | 'cf3' | 'hydroxyl' | 'methoxy' | 'amine' | 'cyano' | 'pyridine' | 'morpholine';
  symbol: string;
  smilesToken: string;
  labelZh: string;
  labelJa: string;
  labelEn: string;
  effectHintZh: string;
  effectHintJa: string;
  effectHintEn: string;
}

export const FRAGMENT_PALETTE: FragmentPaletteItem[] = [
  {
    id: 'fluoro',
    symbol: '+F',
    smilesToken: 'F',
    labelZh: '引入氟原子 (-F)',
    labelJa: 'フッ素導入 (-F)',
    labelEn: 'Add Fluoro (-F)',
    effectHintZh: '阻断 CYP 代谢软点',
    effectHintJa: 'CYP 代謝ソフトスポット遮断',
    effectHintEn: 'Blocks CYP soft-spots',
  },
  {
    id: 'cf3',
    symbol: '+CF₃',
    smilesToken: 'C(F)(F)F',
    labelZh: '引入三氟甲基 (-CF₃)',
    labelJa: 'トリフルオロメチル (-CF₃)',
    labelEn: 'Add -CF₃',
    effectHintZh: '增强疏水口袋亲和力',
    effectHintJa: '疎水性ポケット親和性向上',
    effectHintEn: 'Boosts pocket affinity',
  },
  {
    id: 'hydroxyl',
    symbol: '+OH',
    smilesToken: 'O',
    labelZh: '引入羟基 (-OH)',
    labelJa: 'ヒドロキシル基 (-OH)',
    labelEn: 'Add Hydroxyl (-OH)',
    effectHintZh: '提升水溶性与氢键供体',
    effectHintJa: '水溶性・HBD 向上',
    effectHintEn: 'Improves LogS & HBD',
  },
  {
    id: 'methoxy',
    symbol: '+OCH₃',
    smilesToken: 'OC',
    labelZh: '引入甲氧基 (-OCH₃)',
    labelJa: 'メトキシ基 (-OCH₃)',
    labelEn: 'Add Methoxy (-OCH₃)',
    effectHintZh: '调节电子云与 HBA',
    effectHintJa: '電子密度・HBA 調整',
    effectHintEn: 'Tunes electronics & HBA',
  },
  {
    id: 'amine',
    symbol: '+NH₂',
    smilesToken: 'N',
    labelZh: '引入氨基 (-NH₂)',
    labelJa: 'アミノ基 (-NH₂)',
    labelEn: 'Add Amino (-NH₂)',
    effectHintZh: '增加极性氢键相互作用',
    effectHintJa: '極性水素結合を追加',
    effectHintEn: 'Adds polar H-bond donor',
  },
  {
    id: 'cyano',
    symbol: '+CN',
    smilesToken: 'C#N',
    labelZh: '引入氰基 (-CN)',
    labelJa: 'シアノ基 (-CN)',
    labelEn: 'Add Cyano (-CN)',
    effectHintZh: '降低 LogP 并增强极性结合',
    effectHintJa: 'LogP 低減・極性相互作用',
    effectHintEn: 'Lowers LogP & dipole HBA',
  },
  {
    id: 'pyridine',
    symbol: '+Pyr',
    smilesToken: 'c9ccncc9',
    labelZh: '拼接吡啶环',
    labelJa: 'ピリジン環連結',
    labelEn: 'Attach Pyridine',
    effectHintZh: '降低脂溶性并改善溶解度',
    effectHintJa: '脂溶性低減・溶解度改善',
    effectHintEn: 'Lowers cLogP / improves LogS',
  },
  {
    id: 'morpholine',
    symbol: '+Morph',
    smilesToken: 'N8CCOCC8',
    labelZh: '拼接吗啉环',
    labelJa: 'モルホリン環連結',
    labelEn: 'Attach Morpholine',
    effectHintZh: '提高 Fsp³ 与口服水溶性',
    effectHintJa: 'Fsp³・水溶性向上',
    effectHintEn: 'Boosts Fsp³ & solubility',
  },
];

export interface FragmentModificationResult {
  success: boolean;
  nextSmiles: string;
  fragmentSymbol: string;
  analysis?: MoleculeAnalysisResult;
  error?: string;
}

function getSafeRingDigits(smiles: string, token: string): string {
  const used = new Set<string>(smiles.match(/\d/g) ?? []);
  let nextDigit = 1;
  return token.replace(/[89]/g, () => {
    while (used.has(String(nextDigit)) && nextDigit < 9) {
      nextDigit += 1;
    }
    const chosen = String(nextDigit);
    used.add(chosen);
    return chosen;
  });
}

export function applyFragmentModification(
  parentSmiles: string,
  fragmentId: FragmentPaletteItem['id']
): FragmentModificationResult {
  const trimmed = parentSmiles.trim();
  const frag = FRAGMENT_PALETTE.find((f) => f.id === fragmentId);
  if (!trimmed || !frag) {
    return { success: false, nextSmiles: trimmed, fragmentSymbol: '', error: 'Invalid fragment or SMILES' };
  }

  // Prepare safe ring closure indices if attaching cyclic fragment
  let safeToken = frag.smilesToken;
  if (/[89]/.test(safeToken)) {
    const usedDigits = new Set<string>(trimmed.match(/[1-9]/g) ?? []);
    let freeDigit = 9;
    while (usedDigits.has(String(freeDigit)) && freeDigit > 1) {
      freeDigit -= 1;
    }
    safeToken = safeToken.replace(/[89]/g, String(freeDigit));
  }

  // Generate candidate SMILES insertions in priority order (aromatic CH -> chain C -> terminal branch)
  const candidates: string[] = [];

  // 1. Substitute onto an aromatic carbon (`cc` -> `c(TOKEN)c`)
  const aromIdx = trimmed.search(/cc/);
  if (aromIdx >= 0) {
    candidates.push(`${trimmed.slice(0, aromIdx + 1)}(${safeToken})${trimmed.slice(aromIdx + 1)}`);
  }

  // 2. Substitute onto an aliphatic CH2 (`CC` -> `C(TOKEN)C`)
  const aliphIdx = trimmed.search(/CC/);
  if (aliphIdx >= 0) {
    candidates.push(`${trimmed.slice(0, aliphIdx + 1)}(${safeToken})${trimmed.slice(aliphIdx + 1)}`);
  }

  // 3. Append directly onto terminal carbon or ring closure
  candidates.push(`${trimmed}${safeToken}`);
  candidates.push(`${trimmed}(${safeToken})`);

  for (const cand of candidates) {
    if (cand.length > 480) continue;
    const parsed = analyzeMolecule(cand);
    if (parsed.success) {
      return {
        success: true,
        nextSmiles: cand,
        fragmentSymbol: frag.symbol,
        analysis: parsed,
      };
    }
  }

  // Fallback with ring digit helper
  const altToken = getSafeRingDigits(trimmed, frag.smilesToken);
  const altCand = `C(${altToken})${trimmed}`;
  const altParsed = analyzeMolecule(altCand);
  if (altParsed.success) {
    return {
      success: true,
      nextSmiles: altCand,
      fragmentSymbol: frag.symbol,
      analysis: altParsed,
    };
  }

  return {
    success: false,
    nextSmiles: trimmed,
    fragmentSymbol: frag.symbol,
    error: 'Could not attach fragment without violating valence constraints.',
  };
}

// ============================================================================
// 3. Access Audit Analytics & Anomaly Detection
// ============================================================================

export interface AccessHourlyBucket {
  hourKey: string;
  label: string;
  total: number;
  logins: number;
}

export interface AccessBreakdownItem {
  label: string;
  count: number;
  pct: number;
}

export interface AccessAnomalyAlert {
  id: string;
  code: 'BURST_TRAFFIC' | 'BOT_ACTIVITY' | 'MULTI_IP_ACCOUNT';
  severity: 'info' | 'warning' | 'high';
  subject: string;
  metricValue: number;
  detectedAtIso: string;
}

export interface AccessAuditAnalytics {
  hourlyTrend: AccessHourlyBucket[];
  deviceBreakdown: AccessBreakdownItem[];
  timezoneBreakdown: AccessBreakdownItem[];
  anomalies: AccessAnomalyAlert[];
}

export interface AccessAnomalyThresholds {
  burstThreshold?: number;
  multiIpThreshold?: number;
}

export function computeAccessAnalytics(
  logs: AccessLogEntry[],
  nowMs = Date.now(),
  thresholds?: AccessAnomalyThresholds
): AccessAuditAnalytics {
  const burstLimit = Math.max(3, Math.min(200, thresholds?.burstThreshold ?? 15));
  const multiIpLimit = Math.max(2, Math.min(20, thresholds?.multiIpThreshold ?? 3));

  // 1. Last 12 hours trend buckets (UTC hour aligned)
  const currentHourStart = Math.floor(nowMs / 3_600_000) * 3_600_000;
  const bucketMap = new Map<string, AccessHourlyBucket>();
  const orderedKeys: string[] = [];

  for (let i = 11; i >= 0; i--) {
    const ts = currentHourStart - i * 3_600_000;
    const d = new Date(ts);
    const key = d.toISOString().slice(0, 13); // YYYY-MM-DDTHH
    const label = `${String(d.getUTCHours()).padStart(2, '0')}:00`;
    bucketMap.set(key, { hourKey: key, label, total: 0, logins: 0 });
    orderedKeys.push(key);
  }

  const deviceCounts = new Map<string, number>();
  const tzCounts = new Map<string, number>();
  const recentWindowMs = 5 * 60 * 1000;
  const burstByIp = new Map<string, number>();
  const ipsByUser = new Map<string, Set<string>>();
  let botCount = 0;

  for (const log of logs) {
    const tMs = Date.parse(log.timestampIso);
    if (Number.isFinite(tMs)) {
      const hourKey = new Date(tMs).toISOString().slice(0, 13);
      const bucket = bucketMap.get(hourKey);
      if (bucket) {
        bucket.total += 1;
        if (log.eventType === 'login') bucket.logins += 1;
      }
      if (nowMs - tMs <= recentWindowMs && nowMs - tMs >= -60_000) {
        burstByIp.set(log.ip, (burstByIp.get(log.ip) ?? 0) + 1);
      }
    }

    const devKey = log.deviceType || 'unknown';
    deviceCounts.set(devKey, (deviceCounts.get(devKey) ?? 0) + 1);
    if (devKey === 'bot') botCount += 1;

    const tzKey = log.timezone || 'UTC';
    tzCounts.set(tzKey, (tzCounts.get(tzKey) ?? 0) + 1);

    if (log.uid && log.ip && log.ip !== 'unknown') {
      if (!ipsByUser.has(log.uid)) ipsByUser.set(log.uid, new Set());
      ipsByUser.get(log.uid)!.add(log.ip);
    }
  }

  const totalCount = Math.max(1, logs.length);
  const deviceBreakdown: AccessBreakdownItem[] = Array.from(deviceCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([label, count]) => ({
      label,
      count,
      pct: Math.round((count / totalCount) * 100),
    }));

  const timezoneBreakdown: AccessBreakdownItem[] = Array.from(tzCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([label, count]) => ({
      label,
      count,
      pct: Math.round((count / totalCount) * 100),
    }));

  const anomalies: AccessAnomalyAlert[] = [];
  const nowIso = new Date(nowMs).toISOString();

  for (const [ip, count] of burstByIp.entries()) {
    if (count >= burstLimit) {
      anomalies.push({
        id: `ANOM-BURST-${ip}`,
        code: 'BURST_TRAFFIC',
        severity: count >= burstLimit * 2 ? 'high' : 'warning',
        subject: ip,
        metricValue: count,
        detectedAtIso: nowIso,
      });
    }
  }

  if (botCount > 0) {
    anomalies.push({
      id: 'ANOM-BOT',
      code: 'BOT_ACTIVITY',
      severity: 'info',
      subject: 'Automated / CLI User-Agent',
      metricValue: botCount,
      detectedAtIso: nowIso,
    });
  }

  for (const [uid, ipSet] of ipsByUser.entries()) {
    if (ipSet.size >= multiIpLimit) {
      anomalies.push({
        id: `ANOM-MULTIIP-${uid}`,
        code: 'MULTI_IP_ACCOUNT',
        severity: 'warning',
        subject: uid.slice(0, 12),
        metricValue: ipSet.size,
        detectedAtIso: nowIso,
      });
    }
  }

  return {
    hourlyTrend: orderedKeys.map((k) => bucketMap.get(k)!),
    deviceBreakdown,
    timezoneBreakdown,
    anomalies,
  };
}

// ============================================================================
// 4. Comprehensive Formula-Safe Candidate Evaluation Matrix CSV Export
// ============================================================================

export function buildCandidateMatrixCsv(
  evaluations: CandidateEvaluation[],
  target: ProteinTarget,
  wetLabMeasurements: WetLabMeasurement[] = []
): string {
  const header = [
    'Rank',
    'MoleculeID',
    'Name',
    'SMILES',
    'Formula',
    'MW_Da',
    'cLogP',
    'TPSA_A2',
    'HBD',
    'HBA',
    'LipinskiViolations',
    'QED',
    'ESOL_LogS',
    'ESOL_Uncertainty',
    'Tox21_RiskPct',
    'Docking_dG_kcal',
    'hERG_IC50_uM',
    'hERG_QTc_MarginFold',
    'CYP3A4_DDI_Pct',
    'Pgp_EffluxRatio',
    'Predicted_Human_Dose_QD_mg',
    'Predicted_Human_Dose_BID_mg',
    'FIH_Start_Dose_mg',
    'Therapeutic_Index_Fold',
    'Clinical_Feasibility',
    'CompositeScore',
  ].join(',');

  const rows = evaluations.map((ev) => {
    const wet = wetLabMeasurements.find((w) => w.moleculeId === ev.moleculeId) ?? null;
    const dock = runMolecularDocking(ev, target);
    const safety = computeSafetyPharmacology(ev, target, wet);
    const dose = computeHumanDoseAndTi(ev, target, wet);
    const cyp3a4Pct = safety.cypDdi.find((c) => c.isoform === 'CYP3A4')?.inhibitionRiskPct ?? 0;

    return [
      ev.rank,
      ev.moleculeId,
      ev.name,
      ev.smiles,
      ev.descriptors.formula,
      ev.descriptors.molecularWeight,
      ev.descriptors.logP,
      ev.descriptors.tpsa,
      ev.descriptors.hBondDonors,
      ev.descriptors.hBondAcceptors,
      ev.descriptors.lipinski.violations,
      ev.descriptors.qedEstimate,
      ev.esol.logS,
      ev.esol.uncertainty,
      (ev.tox21.overallRiskScore * 100).toFixed(1),
      dock.bestAffinityKcalMol,
      safety.hergIc50Um,
      safety.hergSafetyMarginFold,
      cyp3a4Pct.toFixed(1),
      safety.pgpEffluxRatio,
      dose.predictedDailyDoseQdMg,
      dose.predictedDailyDoseBidMg,
      dose.fihStartingDoseMg,
      dose.therapeuticIndexFold,
      dose.feasibilityVerdict,
      ev.compositeScore,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return `\uFEFF${[header, ...rows].join('\r\n')}`;
}
