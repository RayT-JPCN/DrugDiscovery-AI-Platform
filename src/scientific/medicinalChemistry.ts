import { analyzeMolecule, tanimotoSimilarity } from './smiles';
import { runMolecularDocking, type DockingSimulationResult, type PocketResidue3D } from './docking';
import type { CandidateEvaluation, ProteinTarget } from './types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round(v: number, digits = 2): number {
  const f = Math.pow(10, digits);
  return Math.round(v * f) / f;
}

// ============================================================================
// 1. Indication-Driven Multi-Parameter Optimization (MPO) Scoring
// ============================================================================

export type MpoProfileId =
  | 'oral_peripheral'
  | 'cns_penetrant'
  | 'covalent_kinase'
  | 'safety_first';

export interface MpoWeights {
  solubility: number; // 0..100
  safety: number; // 0..100
  drugLikeness: number; // 0..100
  potency: number; // 0..100
}

export interface MpoConfig {
  profileId: MpoProfileId;
  weights: MpoWeights;
  preferBbbPenetration: boolean;
  tolerateCovalentWarhead: boolean;
}

export const MPO_PRESETS: Record<MpoProfileId, MpoConfig> = {
  oral_peripheral: {
    profileId: 'oral_peripheral',
    weights: { solubility: 30, safety: 30, drugLikeness: 25, potency: 15 },
    preferBbbPenetration: false,
    tolerateCovalentWarhead: false,
  },
  cns_penetrant: {
    profileId: 'cns_penetrant',
    weights: { solubility: 20, safety: 25, drugLikeness: 35, potency: 20 },
    preferBbbPenetration: true,
    tolerateCovalentWarhead: false,
  },
  covalent_kinase: {
    profileId: 'covalent_kinase',
    weights: { solubility: 20, safety: 20, drugLikeness: 20, potency: 40 },
    preferBbbPenetration: false,
    tolerateCovalentWarhead: true,
  },
  safety_first: {
    profileId: 'safety_first',
    weights: { solubility: 25, safety: 45, drugLikeness: 20, potency: 10 },
    preferBbbPenetration: false,
    tolerateCovalentWarhead: false,
  },
};

export interface MpoAdjustedCandidate {
  evaluation: CandidateEvaluation;
  baseScore: number;
  mpoScore: number;
  scoreDelta: number;
  baseRank: number;
  mpoRank: number;
  rankDelta: number;
  bbbBonus: number;
  covalentAdjustment: number;
}

/**
 * Re-scores and re-ranks a batch of candidates using an indication-specific MPO profile
 * and user-adjustable weights without mutating the original evaluation objects.
 */
export function applyMpoScoring(
  evaluations: CandidateEvaluation[],
  target: ProteinTarget,
  config: MpoConfig
): {
  reRankedEvaluations: CandidateEvaluation[];
  details: MpoAdjustedCandidate[];
} {
  const totalW = Math.max(
    1,
    config.weights.solubility +
      config.weights.safety +
      config.weights.drugLikeness +
      config.weights.potency
  );
  const wSol = config.weights.solubility / totalW;
  const wSaf = config.weights.safety / totalW;
  const wDrug = config.weights.drugLikeness / totalW;
  const wPot = config.weights.potency / totalW;

  const scored = evaluations.map((ev) => {
    const dock = runMolecularDocking(ev, target);

    // Normalized 0..100 sub-scores
    const solSub = clamp(((ev.esol.logS + 7.5) / 6.5) * 100, 5, 100);
    const hasCovalent = dock.hasCovalentWarhead;
    const rawSafetySub = clamp((1 - ev.tox21.overallRiskScore) * 100, 5, 100);
    // If covalent kinase profile, partially forgive intentional Michael warhead alert
    const covalentAdjustment =
      config.tolerateCovalentWarhead && hasCovalent ? 9.5 : 0;
    const safSub = clamp(rawSafetySub + covalentAdjustment, 5, 100);

    const lipPenalty = ev.descriptors.lipinski.violations * 11;
    const drugSub = clamp(
      ev.descriptors.qedEstimate * 85 +
        (ev.admet.veberCompliant ? 15 : 0) -
        lipPenalty,
      5,
      100
    );

    // Potency from docking affinity (-5.5..-11.5 kcal/mol -> 20..100)
    const potSub = clamp(((-dock.bestAffinityKcalMol - 5.0) / 6.5) * 100, 10, 100);

    // CNS vs Peripheral BBB desirability adjustment
    let bbbBonus = 0;
    if (config.preferBbbPenetration) {
      const cnsTpsaOk = ev.descriptors.tpsa <= 90 && ev.descriptors.molecularWeight <= 450;
      bbbBonus = ev.admet.bbbPermeant
        ? cnsTpsaOk
          ? 8.5
          : 4.5
        : -6.5;
    } else if (config.profileId === 'oral_peripheral') {
      // Peripheral metabolic targets slightly prefer lower CNS off-target exposure
      bbbBonus = ev.admet.bbbPermeant ? -2.0 : 1.5;
    }

    const adBonus =
      ev.esol.applicabilityDomain === '域内 (高置信)'
        ? 2.5
        : ev.esol.applicabilityDomain === '域外 (需谨慎)'
          ? -3.5
          : 0;

    const rawMpo =
      solSub * wSol + safSub * wSaf + drugSub * wDrug + potSub * wPot + bbbBonus + adBonus;
    const mpoScore = round(clamp(rawMpo, 5, 99.5), 1);

    const priorityTier: CandidateEvaluation['priorityTier'] =
      mpoScore >= 68
        ? '优先推进'
        : mpoScore >= 48
          ? '备选优化'
          : '风险复核';

    return {
      original: ev,
      baseScore: ev.compositeScore,
      baseRank: ev.rank,
      mpoScore,
      bbbBonus: round(bbbBonus, 1),
      covalentAdjustment: round(covalentAdjustment, 1),
      priorityTier,
    };
  });

  scored.sort((a, b) => b.mpoScore - a.mpoScore);

  const details: MpoAdjustedCandidate[] = scored.map((item, idx) => {
    const mpoRank = idx + 1;
    const updatedEval: CandidateEvaluation = {
      ...item.original,
      compositeScore: item.mpoScore,
      rank: mpoRank,
      priorityTier: item.priorityTier,
    };
    return {
      evaluation: updatedEval,
      baseScore: item.baseScore,
      mpoScore: item.mpoScore,
      scoreDelta: round(item.mpoScore - item.baseScore, 1),
      baseRank: item.baseRank,
      mpoRank,
      rankDelta: item.baseRank - mpoRank,
      bbbBonus: item.bbbBonus,
      covalentAdjustment: item.covalentAdjustment,
    };
  });

  return {
    reRankedEvaluations: details.map((d) => d.evaluation),
    details,
  };
}

// ============================================================================
// 2. Matched Molecular Pairs (MMP) & Activity Cliff (SALI) Analyzer
// ============================================================================

export type SarPairCategory = 'ACTIVITY_CLIFF' | 'SMOOTH_SAR' | 'SCAFFOLD_HOP';

export interface MmpActivityCliffPair {
  pairId: string;
  molAId: string;
  molAName: string;
  molBId: string;
  molBName: string;
  tanimoto: number;
  deltaScore: number; // B - A
  deltaAffinityKcal: number; // B - A (negative means B binds tighter)
  deltaLogS: number; // B - A
  deltaToxPct: number; // (B - A) * 100
  deltaMw: number; // B - A
  deltaLogP: number; // B - A
  deltaTpsa: number; // B - A
  saliIndex: number; // Structure-Activity Landscape Index
  category: SarPairCategory;
  transformHint: string;
}

export interface MmpCliffSummary {
  pairs: MmpActivityCliffPair[];
  cliffCount: number;
  maxSali: number;
  topCliffPair: MmpActivityCliffPair | null;
}

function describeStructuralShift(a: CandidateEvaluation, b: CandidateEvaluation): string {
  const dMw = round(b.descriptors.molecularWeight - a.descriptors.molecularWeight, 1);
  const dLogP = round(b.descriptors.logP - a.descriptors.logP, 2);
  const dTpsa = round(b.descriptors.tpsa - a.descriptors.tpsa, 1);
  const dRings = b.descriptors.ringCount - a.descriptors.ringCount;
  const parts: string[] = [];
  if (Math.abs(dMw) >= 12) parts.push(`ΔMW ${dMw > 0 ? '+' : ''}${dMw} Da`);
  if (Math.abs(dTpsa) >= 8) parts.push(`ΔTPSA ${dTpsa > 0 ? '+' : ''}${dTpsa} Å²`);
  if (Math.abs(dLogP) >= 0.4) parts.push(`ΔcLogP ${dLogP > 0 ? '+' : ''}${dLogP}`);
  if (dRings !== 0) parts.push(`ΔRings ${dRings > 0 ? '+' : ''}${dRings}`);
  return parts.length > 0 ? parts.join(' · ') : 'Isosteric core swap';
}

export function computeMmpActivityCliffs(
  evaluations: CandidateEvaluation[],
  target: ProteinTarget
): MmpCliffSummary {
  if (evaluations.length < 2) {
    return { pairs: [], cliffCount: 0, maxSali: 0, topCliffPair: null };
  }

  const dockMap = new Map<string, DockingSimulationResult>();
  for (const ev of evaluations) {
    dockMap.set(ev.moleculeId, runMolecularDocking(ev, target));
  }

  const pairs: MmpActivityCliffPair[] = [];
  for (let i = 0; i < evaluations.length; i += 1) {
    for (let j = i + 1; j < evaluations.length; j += 1) {
      const a = evaluations[i];
      const b = evaluations[j];
      const tanimoto = round(
        tanimotoSimilarity(a.descriptors.morganOnBits, b.descriptors.morganOnBits),
        3
      );
      const dockA = dockMap.get(a.moleculeId)!;
      const dockB = dockMap.get(b.moleculeId)!;

      const deltaScore = round(b.compositeScore - a.compositeScore, 1);
      const deltaAffinityKcal = round(
        dockB.bestAffinityKcalMol - dockA.bestAffinityKcalMol,
        2
      );
      const deltaLogS = round(b.esol.logS - a.esol.logS, 2);
      const deltaToxPct = round(
        (b.tox21.overallRiskScore - a.tox21.overallRiskScore) * 100,
        1
      );
      const deltaMw = round(
        b.descriptors.molecularWeight - a.descriptors.molecularWeight,
        1
      );
      const deltaLogP = round(b.descriptors.logP - a.descriptors.logP, 2);
      const deltaTpsa = round(b.descriptors.tpsa - a.descriptors.tpsa, 1);

      const activityDiff = Math.abs(deltaScore) + Math.abs(deltaAffinityKcal) * 6.5;
      const saliIndex = round(activityDiff / (1 - tanimoto + 0.08), 1);

      let category: SarPairCategory = 'SMOOTH_SAR';
      if (
        (tanimoto >= 0.25 && (saliIndex >= 22 || Math.abs(deltaScore) >= 12 || Math.abs(deltaAffinityKcal) >= 1.0)) ||
        saliIndex >= 35
      ) {
        category = 'ACTIVITY_CLIFF';
      } else if (tanimoto < 0.22) {
        category = 'SCAFFOLD_HOP';
      }

      pairs.push({
        pairId: `${a.moleculeId}__${b.moleculeId}`,
        molAId: a.moleculeId,
        molAName: a.name,
        molBId: b.moleculeId,
        molBName: b.name,
        tanimoto,
        deltaScore,
        deltaAffinityKcal,
        deltaLogS,
        deltaToxPct,
        deltaMw,
        deltaLogP,
        deltaTpsa,
        saliIndex,
        category,
        transformHint: describeStructuralShift(a, b),
      });
    }
  }

  pairs.sort((x, y) => y.saliIndex - x.saliIndex);
  const cliffCount = pairs.filter((p) => p.category === 'ACTIVITY_CLIFF').length;
  const maxSali = pairs[0]?.saliIndex ?? 0;
  const topCliffPair =
    pairs.find((p) => p.category === 'ACTIVITY_CLIFF') ?? pairs[0] ?? null;

  return {
    pairs: pairs.slice(0, 10),
    cliffCount,
    maxSali,
    topCliffPair,
  };
}

// ============================================================================
// 3. CYP3A4 / CYP2D6 Metabolic Soft-Spot Detector & Blocking Strategies
// ============================================================================

export type CypSoftSpotId =
  | 'n_dealkylation'
  | 'o_demethylation'
  | 'para_aryl_hydroxylation'
  | 'benzylic_oxidation'
  | 'thioether_sulfoxidation'
  | 'aliphatic_omega_oxidation';

export interface CypSoftSpotSite {
  id: CypSoftSpotId;
  isoform: 'CYP3A4' | 'CYP2D6' | 'CYP2C9 / 3A4';
  liability: 'HIGH' | 'MODERATE';
  motifSmiles: string;
  halfLifeGainHours: number;
  blockedAnalogSmiles: string | null;
  blockedAnalogSuffix: string;
}

export interface CypMetabolicProfile {
  smiles: string;
  overallMetabolicStability: 'STABLE' | 'MODERATE' | 'LABILE';
  softSpotCount: number;
  estimatedClearanceLevel: 'LOW' | 'MODERATE' | 'HIGH';
  sites: CypSoftSpotSite[];
}

function tryBuildValidAnalog(candidateSmiles: string, originalSmiles: string): string | null {
  if (!candidateSmiles || candidateSmiles === originalSmiles) return null;
  const check = analyzeMolecule(candidateSmiles);
  return check.success ? check.descriptors.canonicalSmiles : null;
}

export function analyzeCypSoftSpots(smiles: string): CypMetabolicProfile | null {
  const analysis = analyzeMolecule(smiles);
  if (!analysis.success) return null;

  const canonical = analysis.descriptors.canonicalSmiles;
  const sites: CypSoftSpotSite[] = [];

  // 1. N-Dealkylation (N-Me / N,N-diMe)
  if (/CN\(C\)|N\(C\)C/i.test(smiles)) {
    const candidate = smiles.replace(/N\(C\)C/, 'N1CCOCC1');
    sites.push({
      id: 'n_dealkylation',
      isoform: 'CYP3A4',
      liability: 'HIGH',
      motifSmiles: '-N(CH3)2 / N-alkyl',
      halfLifeGainHours: 2.6,
      blockedAnalogSmiles: tryBuildValidAnalog(candidate, canonical),
      blockedAnalogSuffix: 'Morpholine-Lock',
    });
  }

  // 2. Aryl O-Demethylation (COc / cOC)
  if (/COc|cOC/i.test(smiles)) {
    const candidate = smiles.includes('COc')
      ? smiles.replace('COc', 'FC(F)Oc')
      : smiles.replace('cOC', 'cOC(F)F');
    sites.push({
      id: 'o_demethylation',
      isoform: 'CYP2D6',
      liability: 'MODERATE',
      motifSmiles: 'Ar-OCH3',
      halfLifeGainHours: 2.1,
      blockedAnalogSmiles: tryBuildValidAnalog(candidate, canonical),
      blockedAnalogSuffix: 'OCHF2-Block',
    });
  }

  // 3. Unsubstituted Electron-Rich Phenyl Para-Hydroxylation
  if (/c1ccccc1|C1=CC=CC=C1/i.test(smiles)) {
    const candidate = smiles.includes('c1ccccc1')
      ? smiles.replace('c1ccccc1', 'c1ccc(F)cc1')
      : smiles.replace('C1=CC=CC=C1', 'C1=CC=C(F)C=C1');
    sites.push({
      id: 'para_aryl_hydroxylation',
      isoform: 'CYP2C9 / 3A4',
      liability: analysis.descriptors.logP >= 3.2 ? 'HIGH' : 'MODERATE',
      motifSmiles: 'Phenyl C4-H (para)',
      halfLifeGainHours: 1.9,
      blockedAnalogSmiles: tryBuildValidAnalog(candidate, canonical),
      blockedAnalogSuffix: 'Para-F-Block',
    });
  }

  // 4. Benzylic / Heterobenzylic CH Oxidation
  if (/c[1-6]?CC|CC1=CC=CC=C1/i.test(smiles) && !sites.some((s) => s.id === 'benzylic_oxidation')) {
    const candidate = smiles.includes('c1ccc')
      ? smiles.replace('CC', 'C(F)(F)')
      : `${canonical.replace(/C$/, 'C(F)F')}`;
    sites.push({
      id: 'benzylic_oxidation',
      isoform: 'CYP3A4',
      liability: 'MODERATE',
      motifSmiles: 'Ar-CH2- (benzylic)',
      halfLifeGainHours: 2.4,
      blockedAnalogSmiles: tryBuildValidAnalog(candidate, canonical),
      blockedAnalogSuffix: 'Gem-diF-Block',
    });
  }

  // 5. Thioether Sulfoxidation
  if (/SCC|CSC/i.test(smiles)) {
    const candidate = smiles.replace(/S(CC)/, 'S(=O)(=O)$1');
    sites.push({
      id: 'thioether_sulfoxidation',
      isoform: 'CYP3A4',
      liability: 'HIGH',
      motifSmiles: 'R-S-R (thioether)',
      halfLifeGainHours: 1.7,
      blockedAnalogSmiles: tryBuildValidAnalog(candidate, canonical),
      blockedAnalogSuffix: 'Sulfone-Lock',
    });
  }

  // 6. Aliphatic chain omega-oxidation
  if (/CCCC/i.test(smiles)) {
    const candidate = smiles.replace('CCCC', 'CC(F)CF');
    sites.push({
      id: 'aliphatic_omega_oxidation',
      isoform: 'CYP3A4',
      liability: 'MODERATE',
      motifSmiles: '-(CH2)4- aliphatic chain',
      halfLifeGainHours: 1.8,
      blockedAnalogSmiles: tryBuildValidAnalog(candidate, canonical),
      blockedAnalogSuffix: 'Fluoro-Cap',
    });
  }

  const highCount = sites.filter((s) => s.liability === 'HIGH').length;
  const overallMetabolicStability: CypMetabolicProfile['overallMetabolicStability'] =
    highCount >= 2 || (highCount >= 1 && analysis.descriptors.logP >= 4.0)
      ? 'LABILE'
      : sites.length >= 1
        ? 'MODERATE'
        : 'STABLE';

  const estimatedClearanceLevel: CypMetabolicProfile['estimatedClearanceLevel'] =
    overallMetabolicStability === 'LABILE'
      ? 'HIGH'
      : overallMetabolicStability === 'MODERATE'
        ? 'MODERATE'
        : 'LOW';

  return {
    smiles: canonical,
    overallMetabolicStability,
    softSpotCount: sites.length,
    estimatedClearanceLevel,
    sites: sites.slice(0, 4),
  };
}

// ============================================================================
// 4. 2D Protein-Ligand Interaction Diagram (PoseView-Style Layout & SVG Export)
// ============================================================================

export interface InteractionAtom2D {
  id: number;
  element: string;
  x: number;
  y: number;
  isInteracting: boolean;
}

export interface InteractionBond2D {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  order: 1 | 2 | 3 | 1.5;
}

export interface InteractionResidueNode2D {
  id: string;
  label: string;
  role: PocketResidue3D['role'];
  interactionType: PocketResidue3D['interactionType'];
  distanceAngstrom: number;
  x: number;
  y: number;
  anchorAtomX: number;
  anchorAtomY: number;
}

export interface InteractionDiagram2D {
  width: number;
  height: number;
  atoms: InteractionAtom2D[];
  bonds: InteractionBond2D[];
  residues: InteractionResidueNode2D[];
}

export function buildInteractionDiagram2D(
  docking: DockingSimulationResult,
  width = 640,
  height = 340
): InteractionDiagram2D {
  const cx = width / 2;
  const cy = height / 2;
  const innerRx = width * 0.22;
  const innerRy = height * 0.24;

  // Project 3D ligand atoms onto 2D plane (x, y) normalized inside central box
  const xs = docking.atoms3D.map((a) => a.x);
  const ys = docking.atoms3D.map((a) => a.y);
  const minX = Math.min(...xs, -1);
  const maxX = Math.max(...xs, 1);
  const minY = Math.min(...ys, -1);
  const maxY = Math.max(...ys, 1);
  const spanX = Math.max(0.8, maxX - minX);
  const spanY = Math.max(0.8, maxY - minY);
  const scale = Math.min((innerRx * 2) / spanX, (innerRy * 2) / spanY);
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;

  const interactingAtomIds = new Set(docking.residues.map((r) => r.ligandAtomId));

  const atomMap = new Map<number, InteractionAtom2D>();
  const atoms: InteractionAtom2D[] = docking.atoms3D.map((a) => {
    const node: InteractionAtom2D = {
      id: a.id,
      element: a.element,
      x: round(cx + (a.x - midX) * scale, 1),
      y: round(cy - (a.y - midY) * scale, 1),
      isInteracting: interactingAtomIds.has(a.id),
    };
    atomMap.set(a.id, node);
    return node;
  });

  const bonds: InteractionBond2D[] = docking.bonds3D
    .map((b) => {
      const a1 = atomMap.get(b.from);
      const a2 = atomMap.get(b.to);
      if (!a1 || !a2) return null;
      return {
        fromX: a1.x,
        fromY: a1.y,
        toX: a2.x,
        toY: a2.y,
        order: b.order,
      };
    })
    .filter((b): b is InteractionBond2D => b !== null);

  // Place interacting residues cleanly on an outer ellipse (zero overlap)
  const outerRx = width * 0.40;
  const outerRy = height * 0.39;
  const resCount = Math.max(1, docking.residues.length);

  const residues: InteractionResidueNode2D[] = docking.residues.map((res, idx) => {
    const angle = -Math.PI / 2 + (idx / resCount) * Math.PI * 2;
    const rx = round(cx + Math.cos(angle) * outerRx, 1);
    const ry = round(cy + Math.sin(angle) * outerRy, 1);
    const anchor = atomMap.get(res.ligandAtomId) ?? atoms[0] ?? { x: cx, y: cy };
    return {
      id: res.id,
      label: res.label,
      role: res.role,
      interactionType: res.interactionType,
      distanceAngstrom: res.distanceAngstrom,
      x: rx,
      y: ry,
      anchorAtomX: anchor.x,
      anchorAtomY: anchor.y,
    };
  });

  return { width, height, atoms, bonds, residues };
}

const INTERACTION_STROKE: Record<PocketResidue3D['interactionType'], string> = {
  'H-Bond': '#0284c7',
  Covalent: '#d97706',
  'Pi-Stacking': '#9333ea',
  Hydrophobic: '#059669',
};

const ATOM_FILL: Record<string, string> = {
  C: '#334155',
  N: '#2563eb',
  O: '#dc2626',
  F: '#16a34a',
  Cl: '#15803d',
  CL: '#15803d',
  Br: '#b45309',
  S: '#ca8a04',
  P: '#ea580c',
};

export function exportInteractionDiagramSvg(
  diagram: InteractionDiagram2D,
  title: string
): string {
  const { width, height, atoms, bonds, residues } = diagram;
  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" style="background:#ffffff;font-family:ui-sans-serif,system-ui,sans-serif">`,
    `<rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="8" fill="#ffffff" stroke="#e2e8f0"/>`,
    `<text x="16" y="22" font-size="11" font-weight="600" fill="#0f172a">${title.replace(/[<>&]/g, '')}</text>`,
  ];

  // Interaction dashed lines + distance pills
  for (const res of residues) {
    const color = INTERACTION_STROKE[res.interactionType] ?? '#64748b';
    const mx = round((res.x + res.anchorAtomX) / 2, 1);
    const my = round((res.y + res.anchorAtomY) / 2, 1);
    parts.push(
      `<line x1="${res.anchorAtomX}" y1="${res.anchorAtomY}" x2="${res.x}" y2="${res.y}" stroke="${color}" stroke-width="1.5" stroke-dasharray="${res.interactionType === 'Covalent' ? '0' : '5 3'}"/>`
    );
    parts.push(
      `<rect x="${mx - 19}" y="${my - 8}" width="38" height="15" rx="4" fill="#ffffff" stroke="${color}" stroke-width="0.8"/>`,
      `<text x="${mx}" y="${my + 3}" text-anchor="middle" font-size="8.5" font-family="monospace" fill="${color}">${res.distanceAngstrom.toFixed(1)}Å</text>`
    );
  }

  // Ligand bonds
  for (const b of bonds) {
    parts.push(
      `<line x1="${b.fromX}" y1="${b.fromY}" x2="${b.toX}" y2="${b.toY}" stroke="#475569" stroke-width="${b.order >= 2 ? 2.4 : 1.7}"/>`
    );
  }

  // Ligand atoms
  for (const a of atoms) {
    const fill = ATOM_FILL[a.element] ?? '#475569';
    if (a.element !== 'C' || a.isInteracting) {
      parts.push(
        `<circle cx="${a.x}" cy="${a.y}" r="${a.isInteracting ? 8.5 : 7}" fill="#ffffff" stroke="${fill}" stroke-width="1.5"/>`,
        `<text x="${a.x}" y="${a.y + 3}" text-anchor="middle" font-size="8.5" font-weight="700" font-family="monospace" fill="${fill}">${a.element}</text>`
      );
    } else {
      parts.push(`<circle cx="${a.x}" cy="${a.y}" r="2.6" fill="#64748b"/>`);
    }
  }

  // Residue badges
  for (const res of residues) {
    const color = INTERACTION_STROKE[res.interactionType] ?? '#475569';
    parts.push(
      `<rect x="${res.x - 42}" y="${res.y - 17}" width="84" height="34" rx="8" fill="#f8fafc" stroke="${color}" stroke-width="1.6"/>`,
      `<text x="${res.x}" y="${res.y - 2}" text-anchor="middle" font-size="10.5" font-weight="700" font-family="monospace" fill="#0f172a">${res.label}</text>`,
      `<text x="${res.x}" y="${res.y + 10}" text-anchor="middle" font-size="8" fill="${color}">${res.interactionType}</text>`
    );
  }

  parts.push('</svg>');
  return parts.join('');
}
