import { analyzeMolecule, tanimotoSimilarity } from './smiles';
import { evaluateAndRankCandidates } from './predictions';
import { runMolecularDocking } from './docking';
import {
  computeSynthesisAndPains,
  simulateOralPkPd,
  type WetLabMeasurement,
} from './dmtaEngine';
import type { MpoConfig } from './medicinalChemistry';
import type { CandidateEvaluation, ProteinTarget } from './types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round(v: number, digits = 2): number {
  const m = 10 ** digits;
  return Math.round(v * m) / m;
}

// ============================================================================
// 1. Preclinical Safety Pharmacology: hERG Cardiac Risk, CYP DDI & P-gp Efflux
// ============================================================================

export type RiskBand = 'LOW' | 'MODERATE' | 'HIGH';

export type HergFlagId =
  | 'basic_amine_lipophilic'
  | 'high_aromatic_clogp'
  | 'narrow_qtc_margin'
  | 'clean_herg_profile';

export interface CypDdiEnzymeRisk {
  isoform: 'CYP3A4' | 'CYP2D6' | 'CYP2C9' | 'CYP1A2';
  inhibitionRiskPct: number;
  predictedIc50Um: number;
  riskBand: RiskBand;
}

export interface SafetyPharmacologyProfile {
  moleculeId: string;
  moleculeName: string;
  hergIc50Um: number;
  hergSafetyMarginFold: number;
  qtcRiskBand: RiskBand;
  hergFlags: HergFlagId[];
  cypDdi: CypDdiEnzymeRisk[];
  overallDdiBand: RiskBand;
  pgpEffluxRatio: number;
  pgpSubstrateRisk: RiskBand;
  predictedKpuu: number;
  cnsPenetrationVerdict: 'HIGH' | 'MODERATE' | 'LIMITED';
  compositeSafetyScore: number;
}

export function computeSafetyPharmacology(
  evaluation: CandidateEvaluation,
  target: ProteinTarget,
  wetLabOverride?: WetLabMeasurement | null
): SafetyPharmacologyProfile {
  const { descriptors, smiles, tox21 } = evaluation;
  const smi = smiles;

  // Detect basic amine nitrogen (aliphatic N not directly attached to carbonyl/sulfonyl)
  const hasBasicAmine =
    /N\(C\)C|N1CC|N1CCC|CNCC|CCN\(|NCC|N2CCCC2|N1CCOCC1/i.test(smi) &&
    !/C\(=O\)N\s*$/i.test(smi);
  const hasCarboxylicAcid = /C\(=O\)O(?:$|\)|[^C])/i.test(smi) || /C\(=O\)\[O-\]/i.test(smi);
  const hasAzoleOrPyridine = /c1nc|n1cc|c1ccncc1|c1cncnc1|c1ncsc1/i.test(smi);

  // Cavalli-inspired deterministic hERG pIC50 model (basicity + cLogP + aromatic rings - TPSA/acid mitigation)
  let pIc50 = 4.25; // baseline ~56 uM
  pIc50 += clamp((descriptors.logP - 2.0) * 0.28, -0.4, 1.35);
  pIc50 += descriptors.aromaticRingCount * 0.16;
  pIc50 += hasBasicAmine ? 0.62 : 0;
  pIc50 += descriptors.molecularWeight > 450 ? 0.18 : 0;
  pIc50 -= descriptors.tpsa > 90 ? clamp((descriptors.tpsa - 90) * 0.008, 0, 0.55) : 0;
  pIc50 -= hasCarboxylicAcid ? 0.72 : 0; // zwitterionic/acidic groups dramatically lower hERG

  pIc50 = clamp(pIc50, 3.5, 7.1); // 0.08 uM to 316 uM
  const hergIc50Um = round(10 ** (6 - pIc50), 2); // in uM

  // Estimate free plasma Cmax from oral PK/PD at 50 mg QD to compute true hERG safety margin
  const pk = simulateOralPkPd(evaluation, target, 50, 'QD', wetLabOverride);
  const cmaxFreeUm = Math.max(0.001, pk.cMaxFreeNm / 1000);
  const hergSafetyMarginFold = round(clamp(hergIc50Um / cmaxFreeUm, 1, 999), 1);

  const hergFlags: HergFlagId[] = [];
  if (hasBasicAmine && descriptors.logP >= 3.0) hergFlags.push('basic_amine_lipophilic');
  if (descriptors.aromaticRingCount >= 3 && descriptors.logP >= 3.5) hergFlags.push('high_aromatic_clogp');
  if (hergSafetyMarginFold < 30 || hergIc50Um < 5.0) hergFlags.push('narrow_qtc_margin');
  if (hergFlags.length === 0) hergFlags.push('clean_herg_profile');

  const qtcRiskBand: RiskBand =
    hergIc50Um < 3.0 || hergSafetyMarginFold < 15
      ? 'HIGH'
      : hergIc50Um < 10.0 || hergSafetyMarginFold < 30
        ? 'MODERATE'
        : 'LOW';

  // CYP DDI Inhibition Profile (CYP3A4, CYP2D6, CYP2C9, CYP1A2)
  const buildCyp = (
    isoform: CypDdiEnzymeRisk['isoform'],
    rawScore: number
  ): CypDdiEnzymeRisk => {
    const riskPct = Math.round(clamp(rawScore, 6, 94));
    const ic50 = round(clamp(60 * Math.exp(-0.052 * riskPct), 0.35, 50), 1);
    const riskBand: RiskBand = riskPct >= 62 ? 'HIGH' : riskPct >= 36 ? 'MODERATE' : 'LOW';
    return { isoform, inhibitionRiskPct: riskPct, predictedIc50Um: ic50, riskBand };
  };

  const cyp3a4Score =
    18 +
    clamp(descriptors.logP * 8.5, 0, 36) +
    (descriptors.molecularWeight > 420 ? 15 : 4) +
    (hasAzoleOrPyridine ? 14 : 0) -
    (hasCarboxylicAcid ? 18 : 0);

  const cyp2d6Score =
    12 +
    (hasBasicAmine ? 34 : 0) +
    clamp(descriptors.logP * 5.2, 0, 24) +
    descriptors.aromaticRingCount * 4 -
    (hasCarboxylicAcid ? 16 : 0);

  const cyp2c9Score =
    14 +
    (hasCarboxylicAcid ? 28 : 0) +
    clamp(descriptors.logP * 6.0, 0, 26) +
    (descriptors.hBondAcceptors >= 5 ? 8 : 0);

  const cyp1a2Score =
    10 +
    (descriptors.aromaticRingCount >= 2 && descriptors.molecularWeight < 360 ? 28 : 8) +
    (descriptors.fractionCsp3 < 0.2 ? 16 : 0) +
    clamp(descriptors.logP * 3.5, 0, 16);

  const cypDdi: CypDdiEnzymeRisk[] = [
    buildCyp('CYP3A4', cyp3a4Score),
    buildCyp('CYP2D6', cyp2d6Score),
    buildCyp('CYP2C9', cyp2c9Score),
    buildCyp('CYP1A2', cyp1a2Score),
  ];

  const maxDdi = Math.max(...cypDdi.map((c) => c.inhibitionRiskPct));
  const overallDdiBand: RiskBand = maxDdi >= 62 ? 'HIGH' : maxDdi >= 36 ? 'MODERATE' : 'LOW';

  // P-gp Efflux Ratio (ER) & CNS Kp,uu estimation (TPSA, HBD, MW, basicity)
  const rawEr =
    1.1 +
    Math.max(0, descriptors.tpsa - 65) * 0.048 +
    Math.max(0, descriptors.hBondDonors - 1) * 0.85 +
    Math.max(0, descriptors.molecularWeight - 400) * 0.008 +
    (descriptors.rotatableBonds > 7 ? 0.65 : 0) -
    (descriptors.logP > 2.5 && descriptors.tpsa < 75 ? 0.35 : 0);

  const pgpEffluxRatio = round(clamp(rawEr, 1.0, 18.5), 1);
  const pgpSubstrateRisk: RiskBand =
    pgpEffluxRatio >= 4.0 ? 'HIGH' : pgpEffluxRatio >= 2.2 ? 'MODERATE' : 'LOW';

  const predictedKpuu = round(
    clamp(
      0.85 * Math.exp(-0.32 * (pgpEffluxRatio - 1)) * (descriptors.tpsa < 90 ? 1.0 : 0.45),
      0.03,
      0.92
    ),
    2
  );

  const cnsPenetrationVerdict: SafetyPharmacologyProfile['cnsPenetrationVerdict'] =
    predictedKpuu >= 0.4 && pgpEffluxRatio <= 2.5 && descriptors.tpsa <= 85
      ? 'HIGH'
      : predictedKpuu >= 0.18 && descriptors.tpsa <= 105
        ? 'MODERATE'
        : 'LIMITED';

  const compositeSafetyScore = Math.round(
    clamp(
      100 -
        (qtcRiskBand === 'HIGH' ? 32 : qtcRiskBand === 'MODERATE' ? 14 : 0) -
        (overallDdiBand === 'HIGH' ? 20 : overallDdiBand === 'MODERATE' ? 9 : 0) -
        (pgpSubstrateRisk === 'HIGH' ? 10 : pgpSubstrateRisk === 'MODERATE' ? 4 : 0) -
        tox21.overallRiskScore * 28,
      10,
      98
    )
  );

  return {
    moleculeId: evaluation.moleculeId,
    moleculeName: evaluation.name,
    hergIc50Um,
    hergSafetyMarginFold,
    qtcRiskBand,
    hergFlags,
    cypDdi,
    overallDdiBand,
    pgpEffluxRatio,
    pgpSubstrateRisk,
    predictedKpuu,
    cnsPenetrationVerdict,
    compositeSafetyScore,
  };
}

// ============================================================================
// 2. Bioisostere & Scaffold Hopping Engine
// ============================================================================

export type BioisostereStrategyId =
  | 'phenyl_to_pyridine'
  | 'phenyl_to_pyrimidine'
  | 'phenyl_to_sp3_cycloalkyl'
  | 'acid_to_tetrazole'
  | 'amide_to_oxadiazole'
  | 'morpholine_solubilizer'
  | 'chloro_to_fluoro_pyridine';

export interface BioisostereHop {
  id: string;
  strategyId: BioisostereStrategyId;
  name: string;
  smiles: string;
  tanimotoSimilarity: number;
  patentNoveltyPct: number;
  logS: number;
  deltaLogS: number;
  saScore: number;
  deltaSaScore: number;
  fsp3: number;
  deltaFsp3: number;
  hergIc50Um: number;
  deltaHergIc50Um: number;
  dockingKcal: number;
  deltaDockingKcal: number;
  compositeScore: number;
  deltaCompositeScore: number;
}

export interface BioisostereHopAnalysis {
  parentName: string;
  parentSmiles: string;
  parentLogS: number;
  parentSaScore: number;
  parentFsp3: number;
  parentHergIc50Um: number;
  parentDockingKcal: number;
  parentScore: number;
  hops: BioisostereHop[];
}

function replaceFirstPattern(source: string, pattern: RegExp, replacement: string): string | null {
  if (!pattern.test(source)) return null;
  const next = source.replace(pattern, replacement);
  return next !== source ? next : null;
}

export function computeBioisostereHops(
  parentSmiles: string,
  parentName: string,
  target: ProteinTarget
): BioisostereHopAnalysis | null {
  const parentParsed = analyzeMolecule(parentSmiles);
  if (!parentParsed.success) return null;

  const parentEval = evaluateAndRankCandidates(
    [{ id: 'HOP-PARENT', name: parentName, smiles: parentSmiles }],
    target,
    []
  ).evaluations[0];
  if (!parentEval) return null;

  const parentDock = runMolecularDocking(parentEval, target);
  const parentSa = computeSynthesisAndPains(parentSmiles);
  const parentSafety = computeSafetyPharmacology(parentEval, target);

  const candidatesSpec: Array<{ strategyId: BioisostereStrategyId; smiles: string | null }> = [];
  const smi = parentSmiles.trim();

  // 1. Phenyl -> 2-Pyridine (aza-bioisostere for polarity + hERG drop)
  const pyrSmi =
    replaceFirstPattern(smi, /c1ccccc1/, 'c1ccncc1') ??
    replaceFirstPattern(smi, /C1=CC=CC=C1/, 'C1=CC=NC=C1') ??
    replaceFirstPattern(smi, /c1ccc\(/, 'c1cnc(') ??
    `${smi.replace(/C$/, '')}c1ccncc1`;
  candidatesSpec.push({ strategyId: 'phenyl_to_pyridine', smiles: pyrSmi });

  // 2. Phenyl -> Pyrimidine (strong lipophilicity reduction)
  const pyrimSmi =
    replaceFirstPattern(smi, /c1ccccc1/, 'c1cncnc1') ??
    replaceFirstPattern(smi, /C1=CC=CC=C1/, 'C1=CN=CN=C1') ??
    replaceFirstPattern(smi, /c1ccc\(/, 'c1ncn(') ??
    `n1ccnc1${smi}`;
  candidatesSpec.push({ strategyId: 'phenyl_to_pyrimidine', smiles: pyrimSmi });

  // 3. Phenyl -> sp3 Cyclohexyl / Escape-from-Flatland bioisostere
  const sp3Smi =
    replaceFirstPattern(smi, /c1ccccc1/, 'C1CCCCC1') ??
    replaceFirstPattern(smi, /C1=CC=CC=C1/, 'C1CCCCC1') ??
    replaceFirstPattern(smi, /c1ccc\(/, 'C1CCC(') ??
    `${smi}C1CCC1`;
  candidatesSpec.push({ strategyId: 'phenyl_to_sp3_cycloalkyl', smiles: sp3Smi });

  // 4. Carboxylic Acid -> 1H-Tetrazole (or Ester -> Oxadiazole)
  const tetrazoleSmi =
    replaceFirstPattern(smi, /C\(=O\)O(?!C)/, 'c1nnn[nH]1') ??
    replaceFirstPattern(smi, /C\(=O\)O/, 'c1noc(C)n1');
  if (tetrazoleSmi) {
    candidatesSpec.push({ strategyId: 'acid_to_tetrazole', smiles: tetrazoleSmi });
  }

  // 5. Amide -> 1,2,4-Oxadiazole bioisostere (removes HBD, lowers P-gp efflux)
  const oxadiazoleSmi =
    replaceFirstPattern(smi, /C\(=O\)Nc/, 'c1nc(no1)c') ??
    replaceFirstPattern(smi, /C\(=O\)NC/, 'c1nc(no1)C') ??
    replaceFirstPattern(smi, /NC\(=O\)/, 'c1nc(no1)');
  if (oxadiazoleSmi) {
    candidatesSpec.push({ strategyId: 'amide_to_oxadiazole', smiles: oxadiazoleSmi });
  }

  // 6. Halogenated Aryl -> Fluoro-Pyridine bioisostere
  const clToFPyr =
    replaceFirstPattern(smi, /Cl/, 'F') && smi.includes('Cl')
      ? smi.replace(/Cl/, 'F').replace(/c1ccc/, 'c1cnc')
      : null;
  if (clToFPyr && clToFPyr !== smi) {
    candidatesSpec.push({ strategyId: 'chloro_to_fluoro_pyridine', smiles: clToFPyr });
  }

  // 7. Solubilizing Morpholine / Oxetane Bioisostere
  const morphSmi =
    replaceFirstPattern(smi, /N2CCCC2/, 'N2CCOCC2') ??
    replaceFirstPattern(smi, /N1CCCC1/, 'N1CCOCC1') ??
    replaceFirstPattern(smi, /OC\b/, 'OC1COC1') ??
    `${smi.replace(/O$/, '')}N1CCOCC1`;
  candidatesSpec.push({ strategyId: 'morpholine_solubilizer', smiles: morphSmi });

  const seenSmiles = new Set<string>([parentParsed.descriptors.canonicalSmiles, smi]);
  const hops: BioisostereHop[] = [];

  for (const spec of candidatesSpec) {
    if (!spec.smiles || seenSmiles.has(spec.smiles)) continue;
    const parsed = analyzeMolecule(spec.smiles);
    if (!parsed.success) continue;
    if (seenSmiles.has(parsed.descriptors.canonicalSmiles)) continue;
    seenSmiles.add(spec.smiles);
    seenSmiles.add(parsed.descriptors.canonicalSmiles);

    const analogEval = evaluateAndRankCandidates(
      [
        {
          id: `HOP-${spec.strategyId.toUpperCase()}`,
          name: `${parentName} (${spec.strategyId})`,
          smiles: spec.smiles,
        },
      ],
      target,
      []
    ).evaluations[0];
    if (!analogEval) continue;

    const analogDock = runMolecularDocking(analogEval, target);
    const analogSa = computeSynthesisAndPains(spec.smiles);
    const analogSafety = computeSafetyPharmacology(analogEval, target);
    const sim = tanimotoSimilarity(
      parentEval.descriptors.morganOnBits,
      analogEval.descriptors.morganOnBits
    );

    hops.push({
      id: `hop-${spec.strategyId}`,
      strategyId: spec.strategyId,
      name: `${parentName.split(' ')[0]} · ${spec.strategyId}`,
      smiles: spec.smiles,
      tanimotoSimilarity: round(sim, 2),
      patentNoveltyPct: Math.round(clamp((1 - sim) * 100, 5, 95)),
      logS: round(analogEval.esol.logS, 2),
      deltaLogS: round(analogEval.esol.logS - parentEval.esol.logS, 2),
      saScore: analogSa ? analogSa.saScore : 3.5,
      deltaSaScore: round((analogSa?.saScore ?? 3.5) - (parentSa?.saScore ?? 3.5), 2),
      fsp3: round(analogEval.descriptors.fractionCsp3, 2),
      deltaFsp3: round(
        analogEval.descriptors.fractionCsp3 - parentEval.descriptors.fractionCsp3,
        2
      ),
      hergIc50Um: analogSafety.hergIc50Um,
      deltaHergIc50Um: round(analogSafety.hergIc50Um - parentSafety.hergIc50Um, 2),
      dockingKcal: round(analogDock.bestAffinityKcalMol, 2),
      deltaDockingKcal: round(
        analogDock.bestAffinityKcalMol - parentDock.bestAffinityKcalMol,
        2
      ),
      compositeScore: round(analogEval.compositeScore, 1),
      deltaCompositeScore: round(analogEval.compositeScore - parentEval.compositeScore, 1),
    });
  }

  hops.sort(
    (a, b) =>
      b.deltaCompositeScore +
      b.deltaLogS * 2.5 -
      b.deltaDockingKcal * 1.8 -
      (a.deltaCompositeScore + a.deltaLogS * 2.5 - a.deltaDockingKcal * 1.8)
  );

  return {
    parentName,
    parentSmiles: parentParsed.descriptors.canonicalSmiles,
    parentLogS: round(parentEval.esol.logS, 2),
    parentSaScore: parentSa?.saScore ?? 3.5,
    parentFsp3: round(parentEval.descriptors.fractionCsp3, 2),
    parentHergIc50Um: parentSafety.hergIc50Um,
    parentDockingKcal: round(parentDock.bestAffinityKcalMol, 2),
    parentScore: round(parentEval.compositeScore, 1),
    hops: hops.slice(0, 5),
  };
}

// ============================================================================
// 3. FEP Relative Binding Free Energy Perturbation Graph & Pocket WaterMap
// ============================================================================

export interface FepNode {
  moleculeId: string;
  name: string;
  shortName: string;
  rank: number;
  dockingKcal: number;
  x: number;
  y: number;
}

export interface FepEdge {
  id: string;
  fromId: string;
  toId: string;
  fromShortName: string;
  toShortName: string;
  tanimoto: number;
  ddgFepKcal: number; // ΔΔG (B - A): negative means B binds stronger than A
  ddgUncertaintyKcal: number;
  kiFoldChange: number;
}

export interface FepCycleClosure {
  cycleLabel: string;
  closureErrorKcal: number;
  status: 'EXCELLENT' | 'ACCEPTABLE' | 'NOISY';
}

export type WaterSiteStatus = 'UNHAPPY_DISPLACEABLE' | 'CONSERVED_BRIDGE' | 'BULK_LIKE';
export type WaterDesignTipId = 'displace_polar' | 'displace_lipophilic' | 'preserve_hbond_bridge' | 'solvent_front_tail';

export interface PocketWaterSite {
  id: string;
  nearbyResidue: string;
  pocketRole: string;
  deltaGWaterKcal: number; // positive = unhappy high-energy water
  status: WaterSiteStatus;
  isDisplacedBySelected: boolean;
  projectedGainKcal: number;
  designTipId: WaterDesignTipId;
}

export interface FepWaterMapAnalysis {
  targetSymbol: string;
  nodes: FepNode[];
  edges: FepEdge[];
  cycles: FepCycleClosure[];
  meanCycleClosureErrorKcal: number;
  networkConvergence: 'CONVERGED' | 'MODERATE';
  bestFepEdge: FepEdge | null;
  waterSites: PocketWaterSite[];
  unhappyWaterCount: number;
  totalDisplaceableGainKcal: number;
}

export function computeFepAndWaterMap(
  evaluations: CandidateEvaluation[],
  target: ProteinTarget,
  selectedMoleculeId?: string
): FepWaterMapAnalysis {
  const subset = evaluations.slice(0, 6);
  const docks = new Map(subset.map((e) => [e.moleculeId, runMolecularDocking(e, target)]));

  // Place nodes symmetrically on a 620x250 ellipse for clean SVG rendering
  const cx = 310;
  const cy = 128;
  const rx = 215;
  const ry = 84;

  const nodes: FepNode[] = subset.map((e, idx) => {
    const angle = -Math.PI / 2 + (idx / Math.max(1, subset.length)) * Math.PI * 2;
    const dock = docks.get(e.moleculeId);
    return {
      moleculeId: e.moleculeId,
      name: e.name,
      shortName: e.name.split(' ')[0].slice(0, 14),
      rank: e.rank,
      dockingKcal: round(dock?.bestAffinityKcalMol ?? -7.5, 2),
      x: round(cx + Math.cos(angle) * rx, 1),
      y: round(cy + Math.sin(angle) * ry, 1),
    };
  });

  // Build connected perturbation edges (ring + chords for closed thermodynamic cycles)
  const pairIndices: Array<[number, number]> = [];
  if (nodes.length >= 2) {
    for (let i = 0; i < nodes.length; i++) {
      const j = (i + 1) % nodes.length;
      if (nodes.length === 2 && i === 1) continue;
      pairIndices.push([i, j]);
    }
    // Add cross-chords for thermodynamic cycle closure when n >= 4
    if (nodes.length >= 4) {
      pairIndices.push([0, 2]);
    }
    if (nodes.length >= 5) {
      pairIndices.push([1, 3]);
    }
  }

  const RT = 0.592; // kcal/mol at 298 K
  const edges: FepEdge[] = pairIndices.map(([i, j]) => {
    const a = subset[i];
    const b = subset[j];
    const na = nodes[i];
    const nb = nodes[j];
    const sim = tanimotoSimilarity(a.descriptors.morganOnBits, b.descriptors.morganOnBits);
    // Deterministic small alchemical hysteresis proportional to (1 - sim)
    const hashSeed = ((i * 7 + j * 13 + a.descriptors.heavyAtomCount + b.descriptors.heavyAtomCount) % 11) - 5;
    const hysteresis = hashSeed * 0.032 * (1 - sim * 0.6);
    const ddg = round(nb.dockingKcal - na.dockingKcal + hysteresis, 2);
    const unc = round(clamp(0.22 + (1 - sim) * 0.48, 0.22, 0.72), 2);
    const kiFold = round(clamp(Math.exp(-ddg / RT), 0.02, 50), 2);

    return {
      id: `${na.moleculeId}__${nb.moleculeId}`,
      fromId: na.moleculeId,
      toId: nb.moleculeId,
      fromShortName: na.shortName,
      toShortName: nb.shortName,
      tanimoto: round(sim, 2),
      ddgFepKcal: ddg,
      ddgUncertaintyKcal: unc,
      kiFoldChange: kiFold,
    };
  });

  // Compute exact thermodynamic cycle closure errors for closed 3-cycles
  const edgeDelta = (u: string, v: string): number | null => {
    const fwd = edges.find((e) => e.fromId === u && e.toId === v);
    if (fwd) return fwd.ddgFepKcal;
    const rev = edges.find((e) => e.fromId === v && e.toId === u);
    if (rev) return -rev.ddgFepKcal;
    return null;
  };

  const cycles: FepCycleClosure[] = [];
  if (nodes.length >= 3) {
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        for (let k = j + 1; k < nodes.length; k++) {
          const d1 = edgeDelta(nodes[i].moleculeId, nodes[j].moleculeId);
          const d2 = edgeDelta(nodes[j].moleculeId, nodes[k].moleculeId);
          const d3 = edgeDelta(nodes[k].moleculeId, nodes[i].moleculeId);
          if (d1 !== null && d2 !== null && d3 !== null) {
            const err = round(Math.abs(d1 + d2 + d3), 2);
            cycles.push({
              cycleLabel: `${nodes[i].shortName} → ${nodes[j].shortName} → ${nodes[k].shortName}`,
              closureErrorKcal: err,
              status: err <= 0.35 ? 'EXCELLENT' : err <= 0.6 ? 'ACCEPTABLE' : 'NOISY',
            });
          }
        }
      }
    }
  }

  const meanCycleClosureErrorKcal =
    cycles.length > 0
      ? round(cycles.reduce((acc, c) => acc + c.closureErrorKcal, 0) / cycles.length, 2)
      : 0.18;

  const bestFepEdge =
    edges.length > 0
      ? [...edges].sort((a, b) => a.ddgFepKcal - b.ddgFepKcal)[0]
      : null;

  // Pocket Hydration / WaterMap analysis anchored to the selected ligand's docking pocket
  const activeEval =
    evaluations.find((e) => e.moleculeId === selectedMoleculeId) ?? evaluations[0];
  const activeDock = activeEval
    ? docks.get(activeEval.moleculeId) ?? runMolecularDocking(activeEval, target)
    : null;

  const pocketResidues = activeDock?.residues.slice(0, 5) ?? [];
  const waterSites: PocketWaterSite[] = pocketResidues.map((res, idx) => {
    const isHydrophobic = res.role === 'hydrophobic' || res.interactionType === 'Hydrophobic';
    const isHingeOrPolar = res.role === 'hinge' || res.interactionType === 'H-Bond';
    const rawEnergy = isHydrophobic
      ? 2.6 + ((idx * 0.55 + res.distanceAngstrom * 0.28) % 2.1)
      : isHingeOrPolar
        ? -1.4 - (idx % 2) * 0.55
        : 1.9 + ((idx * 0.4) % 1.4);

    const deltaGWaterKcal = round(rawEnergy, 2);
    const status: WaterSiteStatus =
      deltaGWaterKcal >= 2.0
        ? 'UNHAPPY_DISPLACEABLE'
        : deltaGWaterKcal <= -0.8
          ? 'CONSERVED_BRIDGE'
          : 'BULK_LIKE';

    const isDisplacedBySelected =
      status === 'UNHAPPY_DISPLACEABLE' &&
      (activeEval?.descriptors.heavyAtomCount ?? 0) >= 28 &&
      res.distanceAngstrom <= 3.75;

    const projectedGainKcal =
      status === 'UNHAPPY_DISPLACEABLE' && !isDisplacedBySelected
        ? round(-Math.min(1.8, deltaGWaterKcal * 0.42), 2)
        : 0;

    const designTipId: WaterDesignTipId =
      status === 'CONSERVED_BRIDGE'
        ? 'preserve_hbond_bridge'
        : isHydrophobic
          ? 'displace_lipophilic'
          : status === 'UNHAPPY_DISPLACEABLE'
            ? 'displace_polar'
            : 'solvent_front_tail';

    return {
      id: `W${idx + 1}`,
      nearbyResidue: res.label,
      pocketRole: res.role,
      deltaGWaterKcal,
      status,
      isDisplacedBySelected,
      projectedGainKcal,
      designTipId,
    };
  });

  const unhappyWaterCount = waterSites.filter((w) => w.status === 'UNHAPPY_DISPLACEABLE').length;
  const totalDisplaceableGainKcal = round(
    waterSites.reduce((acc, w) => acc + w.projectedGainKcal, 0),
    2
  );

  return {
    targetSymbol: target.symbol,
    nodes,
    edges,
    cycles: cycles.slice(0, 4),
    meanCycleClosureErrorKcal,
    networkConvergence: meanCycleClosureErrorKcal <= 0.5 ? 'CONVERGED' : 'MODERATE',
    bestFepEdge,
    waterSites,
    unhappyWaterCount,
    totalDisplaceableGainKcal,
  };
}

// ============================================================================
// 4. Target Product Profile (TPP) Go/No-Go Compliance Matrix & Veto Attribution
// ============================================================================

export type TppPresetId = 'oral_fic' | 'cns_bic' | 'fast_follow';
export type TppGateId =
  | 'potency'
  | 'oral_pk'
  | 'cardiac_safety'
  | 'solubility'
  | 'synthesizability'
  | 'druglikeness';
export type TppGateStatus = 'PASS' | 'WARNING' | 'VETO';

export interface TppThresholds {
  presetId: TppPresetId;
  maxKiNm: number;
  minOralFPct: number;
  maxPgpEr: number;
  minHergMarginFold: number;
  maxTox21Pct: number;
  minLogS: number;
  maxSaScore: number;
  minQed: number;
}

export const TPP_PRESETS: Record<TppPresetId, TppThresholds> = {
  oral_fic: {
    presetId: 'oral_fic',
    maxKiNm: 100,
    minOralFPct: 40,
    maxPgpEr: 6.0,
    minHergMarginFold: 30,
    maxTox21Pct: 45,
    minLogS: -5.5,
    maxSaScore: 5.5,
    minQed: 0.45,
  },
  cns_bic: {
    presetId: 'cns_bic',
    maxKiNm: 50,
    minOralFPct: 50,
    maxPgpEr: 2.5,
    minHergMarginFold: 50,
    maxTox21Pct: 35,
    minLogS: -4.5,
    maxSaScore: 5.0,
    minQed: 0.55,
  },
  fast_follow: {
    presetId: 'fast_follow',
    maxKiNm: 250,
    minOralFPct: 30,
    maxPgpEr: 8.0,
    minHergMarginFold: 20,
    maxTox21Pct: 55,
    minLogS: -6.0,
    maxSaScore: 6.0,
    minQed: 0.35,
  },
};

export interface TppGateResult {
  gateId: TppGateId;
  status: TppGateStatus;
  measuredText: string;
  targetText: string;
}

export interface TppCandidateRow {
  moleculeId: string;
  moleculeName: string;
  rank: number;
  gates: TppGateResult[];
  passCount: number;
  warningCount: number;
  vetoCount: number;
  verdict: 'READY_FOR_PCC' | 'CONDITIONAL_OPT' | 'VETOED';
  vetoReasons: TppGateId[];
  hergIc50Um: number;
  hergSafetyMarginFold: number;
  oralFPct: number;
}

export interface TppComplianceReport {
  thresholds: TppThresholds;
  rows: TppCandidateRow[];
  readyCount: number;
  conditionalCount: number;
  vetoedCount: number;
  topPccCandidateName: string | null;
}

export function evaluateTppCompliance(
  evaluations: CandidateEvaluation[],
  target: ProteinTarget,
  mpoConfig: MpoConfig,
  wetLabMeasurements: WetLabMeasurement[] = [],
  presetId?: TppPresetId
): TppComplianceReport {
  const effectivePreset: TppPresetId =
    presetId ?? (mpoConfig.profileId === 'cns_penetrant' ? 'cns_bic' : 'oral_fic');
  const th = TPP_PRESETS[effectivePreset];
  const wetMap = new Map(wetLabMeasurements.map((m) => [m.moleculeId, m]));

  const rows: TppCandidateRow[] = evaluations.map((ev) => {
    const wet = wetMap.get(ev.moleculeId) ?? null;
    const pk = simulateOralPkPd(ev, target, 50, 'QD', wet);
    const safety = computeSafetyPharmacology(ev, target, wet);
    const sa = computeSynthesisAndPains(ev.smiles);

    const effectiveKiNm = pk.estimatedKiNm;
    const effectiveLogS =
      typeof wet?.measuredLogS === 'number' && Number.isFinite(wet.measuredLogS)
        ? wet.measuredLogS
        : ev.esol.logS;
    const effectiveToxPct =
      typeof wet?.measuredToxPct === 'number' && Number.isFinite(wet.measuredToxPct)
        ? wet.measuredToxPct
        : round(ev.tox21.overallRiskScore * 100, 1);
    const saScore = sa?.saScore ?? 4.0;
    const painsCount = sa?.painsAlerts.length ?? 0;

    // Gate 1: Potency
    const potencyStatus: TppGateStatus =
      effectiveKiNm <= th.maxKiNm
        ? 'PASS'
        : effectiveKiNm <= th.maxKiNm * 3
          ? 'WARNING'
          : 'VETO';

    // Gate 2: Oral PK & P-gp Efflux
    const pgpOk = safety.pgpEffluxRatio <= th.maxPgpEr;
    const oralPkStatus: TppGateStatus =
      pk.oralBioavailabilityPct >= th.minOralFPct && pgpOk
        ? 'PASS'
        : pk.oralBioavailabilityPct >= th.minOralFPct - 15 && safety.pgpEffluxRatio <= th.maxPgpEr * 1.6
          ? 'WARNING'
          : 'VETO';

    // Gate 3: Cardiac hERG & Tox21 Safety
    const cardiacStatus: TppGateStatus =
      safety.hergSafetyMarginFold >= th.minHergMarginFold && effectiveToxPct <= th.maxTox21Pct
        ? 'PASS'
        : safety.hergSafetyMarginFold >= th.minHergMarginFold * 0.5 && effectiveToxPct <= th.maxTox21Pct + 15
          ? 'WARNING'
          : 'VETO';

    // Gate 4: Solubility
    const solubilityStatus: TppGateStatus =
      effectiveLogS >= th.minLogS
        ? 'PASS'
        : effectiveLogS >= th.minLogS - 1.0
          ? 'WARNING'
          : 'VETO';

    // Gate 5: Synthesizability & PAINS
    const synthStatus: TppGateStatus =
      saScore <= th.maxSaScore && painsCount === 0
        ? 'PASS'
        : saScore <= th.maxSaScore + 1.0 && painsCount <= 1
          ? 'WARNING'
          : 'VETO';

    // Gate 6: Drug-likeness
    const dlStatus: TppGateStatus =
      ev.descriptors.qedEstimate >= th.minQed && ev.descriptors.lipinski.violations <= 1
        ? 'PASS'
        : ev.descriptors.qedEstimate >= th.minQed - 0.12
          ? 'WARNING'
          : 'VETO';

    const gates: TppGateResult[] = [
      {
        gateId: 'potency',
        status: potencyStatus,
        measuredText: `Ki ${effectiveKiNm.toFixed(1)} nM`,
        targetText: `≤ ${th.maxKiNm} nM`,
      },
      {
        gateId: 'oral_pk',
        status: oralPkStatus,
        measuredText: `F ${pk.oralBioavailabilityPct}% · ER ${safety.pgpEffluxRatio}`,
        targetText: `F ≥ ${th.minOralFPct}% · ER ≤ ${th.maxPgpEr}`,
      },
      {
        gateId: 'cardiac_safety',
        status: cardiacStatus,
        measuredText: `hERG ${safety.hergSafetyMarginFold}× · Tox ${effectiveToxPct.toFixed(0)}%`,
        targetText: `≥ ${th.minHergMarginFold}× · ≤ ${th.maxTox21Pct}%`,
      },
      {
        gateId: 'solubility',
        status: solubilityStatus,
        measuredText: `LogS ${effectiveLogS.toFixed(2)}`,
        targetText: `≥ ${th.minLogS.toFixed(1)}`,
      },
      {
        gateId: 'synthesizability',
        status: synthStatus,
        measuredText: `SA ${saScore.toFixed(1)} · PAINS ${painsCount}`,
        targetText: `SA ≤ ${th.maxSaScore.toFixed(1)} · 0 PAINS`,
      },
      {
        gateId: 'druglikeness',
        status: dlStatus,
        measuredText: `QED ${ev.descriptors.qedEstimate.toFixed(2)}`,
        targetText: `≥ ${th.minQed.toFixed(2)}`,
      },
    ];

    const passCount = gates.filter((g) => g.status === 'PASS').length;
    const warningCount = gates.filter((g) => g.status === 'WARNING').length;
    const vetoReasons = gates.filter((g) => g.status === 'VETO').map((g) => g.gateId);
    const vetoCount = vetoReasons.length;

    const verdict: TppCandidateRow['verdict'] =
      vetoCount > 0 ? 'VETOED' : passCount >= 5 ? 'READY_FOR_PCC' : 'CONDITIONAL_OPT';

    return {
      moleculeId: ev.moleculeId,
      moleculeName: ev.name,
      rank: ev.rank,
      gates,
      passCount,
      warningCount,
      vetoCount,
      verdict,
      vetoReasons,
      hergIc50Um: safety.hergIc50Um,
      hergSafetyMarginFold: safety.hergSafetyMarginFold,
      oralFPct: pk.oralBioavailabilityPct,
    };
  });

  const readyCount = rows.filter((r) => r.verdict === 'READY_FOR_PCC').length;
  const conditionalCount = rows.filter((r) => r.verdict === 'CONDITIONAL_OPT').length;
  const vetoedCount = rows.filter((r) => r.verdict === 'VETOED').length;
  const topReady =
    rows.find((r) => r.verdict === 'READY_FOR_PCC') ??
    rows.find((r) => r.verdict === 'CONDITIONAL_OPT') ??
    null;

  return {
    thresholds: th,
    rows,
    readyCount,
    conditionalCount,
    vetoedCount,
    topPccCandidateName: topReady?.moleculeName ?? null,
  };
}
