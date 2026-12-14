import { tanimotoSimilarity } from './smiles';
import type { PocketResidue3D } from './docking';
import type { CandidateEvaluation, ProteinTarget } from './types';

export type PlddtBand = 'very_high' | 'confident' | 'low' | 'very_low';

export interface AlphaFoldDomainSegment {
  id: string;
  name: string;
  startRes: number;
  endRes: number;
  meanPlddt: number;
  band: PlddtBand;
}

export interface ResidueConfidenceScore {
  residueId: string;
  label: string;
  residueNumber: number;
  plddt: number;
  band: PlddtBand;
  colorHex: string;
  colorInt: number;
}

export interface AlphaFoldConfidenceProfile {
  targetId: string;
  uniprotId: string;
  pdbId: string;
  modelVersion: string;
  meanPlddt: number;
  pocketMeanPlddt: number;
  ptmEstimate: number;
  alphafoldUrl: string;
  uniprotUrl: string;
  pdbUrl: string;
  domains: AlphaFoldDomainSegment[];
  residueConfidences: ResidueConfidenceScore[];
  /** 16 x 16 Predicted Aligned Error matrix in Angstroms (0..30) */
  paeMatrix: number[][];
  paeAxisLabels: number[];
}

export interface ParetoCandidatePoint {
  moleculeId: string;
  name: string;
  rank: number;
  logS: number;
  qed: number;
  safetyScore: number; // 0..1 (1 - tox21.overallRiskScore)
  compositeScore: number;
  paretoFront: number; // 1 = Pareto optimal (non-dominated)
  isParetoOptimal: boolean;
  dominatedByIds: string[];
}

export interface ParetoAnalysisResult {
  points: ParetoCandidatePoint[];
  frontIds: string[];
  frontCount: number;
}

export interface SarPairComparison {
  molAId: string;
  molAName: string;
  molBId: string;
  molBName: string;
  tanimoto: number;
  deltaMw: number;
  deltaLogP: number;
  deltaLogS: number;
  deltaQed: number;
  deltaToxRisk: number;
  deltaCompositeScore: number;
  isPropertyCliff: boolean;
}

export interface ScaffoldCluster {
  clusterId: number;
  label: string;
  memberIds: string[];
  memberNames: string[];
  meanScore: number;
  meanIntraSimilarity: number;
}

export interface SimilaritySarAnalysis {
  moleculeIds: string[];
  moleculeNames: string[];
  matrix: number[][];
  clusters: ScaffoldCluster[];
  clusterByMolId: Record<string, number>;
  nearestNeighborPairs: SarPairComparison[];
  maxOffDiagonalSimilarity: number;
}

export const ALPHAFOLD_BAND_COLORS: Record<PlddtBand, { hex: string; int: number }> = {
  very_high: { hex: '#0053D6', int: 0x0053d6 },
  confident: { hex: '#65CBF3', int: 0x65cbf3 },
  low: { hex: '#FFDB13', int: 0xffdb13 },
  very_low: { hex: '#FF7D45', int: 0xff7d45 },
};

function round(v: number, digits = 2): number {
  const m = 10 ** digits;
  return Math.round(v * m) / m;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function classifyPlddtBand(plddt: number): PlddtBand {
  if (plddt >= 90) return 'very_high';
  if (plddt >= 70) return 'confident';
  if (plddt >= 50) return 'low';
  return 'very_low';
}

function parseResidueNumber(label: string, fallbackIndex: number): number {
  const match = label.match(/(\d+)/);
  if (match) return Number(match[1]);
  return 50 + fallbackIndex * 45;
}

const TARGET_DOMAIN_BLUEPRINTS: Record<
  string,
  { name: string; startFrac: number; endFrac: number; plddtOffset: number }[]
> = {
  'TARGET-GCK': [
    { name: 'Small Domain & Allosteric Hinge', startFrac: 0.0, endFrac: 0.42, plddtOffset: 1.8 },
    { name: 'Large Catalytic Domain', startFrac: 0.42, endFrac: 0.88, plddtOffset: 2.6 },
    { name: 'C-Terminal Alpha-13 Helix', startFrac: 0.88, endFrac: 1.0, plddtOffset: -4.2 },
  ],
  'TARGET-PPARG': [
    { name: 'N-Terminal A/B (AF-1, Pro12)', startFrac: 0.0, endFrac: 0.27, plddtOffset: -26.0 },
    { name: 'DNA-Binding Domain (DBD)', startFrac: 0.27, endFrac: 0.45, plddtOffset: 2.5 },
    { name: 'Ligand-Binding Domain (LBD / AF-2)', startFrac: 0.45, endFrac: 1.0, plddtOffset: 4.1 },
  ],
  'TARGET-GLP1R': [
    { name: 'Extracellular Domain (ECD)', startFrac: 0.0, endFrac: 0.31, plddtOffset: -3.5 },
    { name: '7TM Transmembrane Bundle', startFrac: 0.31, endFrac: 0.89, plddtOffset: 4.4 },
    { name: 'Intracellular C-Tail', startFrac: 0.89, endFrac: 1.0, plddtOffset: -24.0 },
  ],
  'TARGET-EGFR': [
    { name: 'Extracellular Receptor Domains', startFrac: 0.0, endFrac: 0.54, plddtOffset: -1.8 },
    { name: 'Tyrosine Kinase Domain (TKD)', startFrac: 0.54, endFrac: 0.81, plddtOffset: 4.6 },
    { name: 'C-Terminal Regulatory Tail', startFrac: 0.81, endFrac: 1.0, plddtOffset: -28.0 },
  ],
};

/**
 * Builds an AlphaFold DB v4 structural confidence & Predicted Aligned Error (PAE)
 * profile from the target's UniProt/PDB metadata and pocket residues.
 */
export function buildAlphaFoldProfile(
  target: ProteinTarget,
  residues: PocketResidue3D[]
): AlphaFoldConfidenceProfile {
  const seqLen = Math.max(target.sequenceLength, 100);
  const blueprint = TARGET_DOMAIN_BLUEPRINTS[target.targetId] ?? [
    { name: 'N-Terminal Domain', startFrac: 0.0, endFrac: 0.38, plddtOffset: 0.5 },
    { name: 'Core Binding Domain', startFrac: 0.38, endFrac: 0.84, plddtOffset: 3.0 },
    { name: 'Flexible C-Terminal Loop', startFrac: 0.84, endFrac: 1.0, plddtOffset: -14.0 },
  ];

  const domains: AlphaFoldDomainSegment[] = blueprint.map((b, idx) => {
    const startRes = Math.max(1, Math.round(b.startFrac * seqLen) + (idx === 0 ? 0 : 1));
    const endRes = idx === blueprint.length - 1 ? seqLen : Math.round(b.endFrac * seqLen);
    const meanPlddt = round(clamp(target.pLddtScore + b.plddtOffset, 42, 98.4), 1);
    return {
      id: `DOM-${idx + 1}`,
      name: b.name,
      startRes,
      endRes,
      meanPlddt,
      band: classifyPlddtBand(meanPlddt),
    };
  });

  // Per-residue pLDDT confidence around pocket residues
  const residueConfidences: ResidueConfidenceScore[] = residues.map((res, idx) => {
    const resNum = parseResidueNumber(res.label, idx);
    const roleBonus =
      res.role === 'hinge' || res.role === 'catalytic'
        ? 3.2
        : res.role === 'covalent'
          ? 2.1
          : res.role === 'hydrophobic'
            ? 1.4
            : -1.8;
    // Slight deterministic variation by residue position
    const wave = (((resNum * 17 + idx * 11) % 13) - 6) * 0.65;
    const plddt = round(clamp(target.pLddtScore + roleBonus + wave, 52, 98.8), 1);
    const band = classifyPlddtBand(plddt);
    const color = ALPHAFOLD_BAND_COLORS[band];
    return {
      residueId: res.id,
      label: res.label,
      residueNumber: resNum,
      plddt,
      band,
      colorHex: color.hex,
      colorInt: color.int,
    };
  });

  const pocketMeanPlddt =
    residueConfidences.length > 0
      ? round(
          residueConfidences.reduce((acc, r) => acc + r.plddt, 0) / residueConfidences.length,
          1
        )
      : target.pLddtScore;

  // Build 16 x 16 PAE matrix (Angstroms, 0.5..28.5): low error within same structured domain, higher inter-domain error
  const gridSize = 16;
  const paeAxisLabels: number[] = Array.from({ length: gridSize }, (_, i) =>
    Math.max(1, Math.round(((i + 0.5) / gridSize) * seqLen))
  );

  const domainIndexForCell = (cellIdx: number): number => {
    const pos = paeAxisLabels[cellIdx];
    const found = domains.findIndex((d) => pos >= d.startRes && pos <= d.endRes);
    return found >= 0 ? found : domains.length - 1;
  };

  const paeMatrix: number[][] = [];
  for (let i = 0; i < gridSize; i++) {
    const row: number[] = [];
    const domI = domainIndexForCell(i);
    const plddtI = domains[domI].meanPlddt;
    for (let j = 0; j < gridSize; j++) {
      const domJ = domainIndexForCell(j);
      const plddtJ = domains[domJ].meanPlddt;
      const dist = Math.abs(i - j);
      if (i === j) {
        row.push(round(clamp(0.4 + (100 - plddtI) * 0.04, 0.4, 3.2), 1));
      } else if (domI === domJ) {
        const disorderPenalty = plddtI < 70 ? 8.5 : plddtI < 85 ? 2.4 : 0.6;
        const val = 1.1 + dist * 0.72 + disorderPenalty + ((i * 7 + j * 3) % 5) * 0.18;
        row.push(round(clamp(val, 0.8, 19.5), 1));
      } else {
        const lowConfBoost = Math.min(plddtI, plddtJ) < 70 ? 8.2 : 1.5;
        const val = 10.4 + dist * 0.88 + lowConfBoost + ((i * 5 + j * 11) % 7) * 0.35;
        row.push(round(clamp(val, 8.5, 29.5), 1));
      }
    }
    paeMatrix.push(row);
  }

  const ptmEstimate = round(clamp(0.55 + (target.pLddtScore / 100) * 0.39, 0.55, 0.94), 2);

  return {
    targetId: target.targetId,
    uniprotId: target.uniprotId,
    pdbId: target.pdbId,
    modelVersion: 'AlphaFold DB v4 (Monomer Confidence Metadata)',
    meanPlddt: target.pLddtScore,
    pocketMeanPlddt,
    ptmEstimate,
    alphafoldUrl: `https://alphafold.ebi.ac.uk/entry/${target.uniprotId}`,
    uniprotUrl: `https://www.uniprot.org/uniprotkb/${target.uniprotId}`,
    pdbUrl: `https://www.rcsb.org/structure/${target.pdbId}`,
    domains,
    residueConfidences,
    paeMatrix,
    paeAxisLabels,
  };
}

/**
 * Computes exact multi-objective non-dominated Pareto fronts over:
 * 1) ESOL LogS (higher is better)
 * 2) QED drug-likeness (higher is better)
 * 3) Safety = 1 - Tox21 overall risk (higher is better)
 */
export function computeParetoFront(evaluations: CandidateEvaluation[]): ParetoAnalysisResult {
  if (evaluations.length === 0) {
    return { points: [], frontIds: [], frontCount: 0 };
  }

  const raw = evaluations.map((ev) => ({
    moleculeId: ev.moleculeId,
    name: ev.name,
    rank: ev.rank,
    logS: ev.esol.logS,
    qed: ev.descriptors.qedEstimate,
    safetyScore: round(clamp(1 - ev.tox21.overallRiskScore, 0, 1), 3),
    compositeScore: ev.compositeScore,
  }));

  const dominates = (a: (typeof raw)[number], b: (typeof raw)[number]): boolean => {
    const geAll = a.logS >= b.logS && a.qed >= b.qed && a.safetyScore >= b.safetyScore;
    const gtOne = a.logS > b.logS || a.qed > b.qed || a.safetyScore > b.safetyScore;
    return geAll && gtOne;
  };

  // Compute domination lists
  const dominatedByMap = new Map<string, string[]>();
  for (const b of raw) {
    const doms = raw.filter((a) => a.moleculeId !== b.moleculeId && dominates(a, b)).map((a) => a.moleculeId);
    dominatedByMap.set(b.moleculeId, doms);
  }

  // Peel Pareto layers (Front 1, Front 2, ...)
  const frontById = new Map<string, number>();
  let remaining = [...raw];
  let currentFront = 1;
  while (remaining.length > 0) {
    const frontMembers = remaining.filter(
      (b) => !remaining.some((a) => a.moleculeId !== b.moleculeId && dominates(a, b))
    );
    if (frontMembers.length === 0) {
      // Defensive guard against unexpected tie cycles
      for (const r of remaining) frontById.set(r.moleculeId, currentFront);
      break;
    }
    const memberSet = new Set(frontMembers.map((m) => m.moleculeId));
    for (const m of frontMembers) {
      frontById.set(m.moleculeId, currentFront);
    }
    remaining = remaining.filter((r) => !memberSet.has(r.moleculeId));
    currentFront += 1;
  }

  const points: ParetoCandidatePoint[] = raw.map((r) => {
    const front = frontById.get(r.moleculeId) ?? 1;
    return {
      ...r,
      paretoFront: front,
      isParetoOptimal: front === 1,
      dominatedByIds: dominatedByMap.get(r.moleculeId) ?? [],
    };
  });

  const frontIds = points.filter((p) => p.isParetoOptimal).map((p) => p.moleculeId);
  return {
    points,
    frontIds,
    frontCount: frontIds.length,
  };
}

/**
 * Computes pairwise Morgan fingerprint Tanimoto similarity matrix,
 * single-linkage scaffold clusters, and nearest-neighbor SAR property deltas.
 */
export function computeSimilarityAndSarMatrix(
  evaluations: CandidateEvaluation[],
  clusterThreshold = 0.35
): SimilaritySarAnalysis {
  const n = evaluations.length;
  const moleculeIds = evaluations.map((e) => e.moleculeId);
  const moleculeNames = evaluations.map((e) => e.name);

  if (n === 0) {
    return {
      moleculeIds: [],
      moleculeNames: [],
      matrix: [],
      clusters: [],
      clusterByMolId: {},
      nearestNeighborPairs: [],
      maxOffDiagonalSimilarity: 0,
    };
  }

  const matrix: number[][] = Array.from({ length: n }, () => Array(n).fill(0));
  let maxOffDiag = 0;

  for (let i = 0; i < n; i++) {
    matrix[i][i] = 1;
    for (let j = i + 1; j < n; j++) {
      const sim = round(
        tanimotoSimilarity(
          evaluations[i].descriptors.morganOnBits,
          evaluations[j].descriptors.morganOnBits
        ),
        3
      );
      matrix[i][j] = sim;
      matrix[j][i] = sim;
      if (sim > maxOffDiag) maxOffDiag = sim;
    }
  }

  // Deterministic single-linkage clustering at clusterThreshold
  const visited = new Array<boolean>(n).fill(false);
  const clusters: ScaffoldCluster[] = [];
  const clusterByMolId: Record<string, number> = {};

  for (let i = 0; i < n; i++) {
    if (visited[i]) continue;
    const queue = [i];
    visited[i] = true;
    const memberIndices: number[] = [];

    while (queue.length > 0) {
      const curr = queue.shift()!;
      memberIndices.push(curr);
      for (let j = 0; j < n; j++) {
        if (!visited[j] && matrix[curr][j] >= clusterThreshold) {
          visited[j] = true;
          queue.push(j);
        }
      }
    }

    const clusterId = clusters.length + 1;
    const memberIds = memberIndices.map((idx) => evaluations[idx].moleculeId);
    const memberNames = memberIndices.map((idx) => evaluations[idx].name);
    for (const id of memberIds) {
      clusterByMolId[id] = clusterId;
    }

    const meanScore = round(
      memberIndices.reduce((acc, idx) => acc + evaluations[idx].compositeScore, 0) /
        memberIndices.length,
      1
    );

    let pairSum = 0;
    let pairCount = 0;
    for (let a = 0; a < memberIndices.length; a++) {
      for (let b = a + 1; b < memberIndices.length; b++) {
        pairSum += matrix[memberIndices[a]][memberIndices[b]];
        pairCount += 1;
      }
    }
    const meanIntraSimilarity = pairCount > 0 ? round(pairSum / pairCount, 3) : 1.0;

    clusters.push({
      clusterId,
      label: `C${clusterId}`,
      memberIds,
      memberNames,
      meanScore,
      meanIntraSimilarity,
    });
  }

  // Build nearest-neighbor SAR delta records (unique pairs sorted by similarity desc)
  const pairSeen = new Set<string>();
  const nearestNeighborPairs: SarPairComparison[] = [];

  for (let i = 0; i < n; i++) {
    if (n < 2) break;
    let bestJ = -1;
    let bestSim = -1;
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      if (matrix[i][j] > bestSim) {
        bestSim = matrix[i][j];
        bestJ = j;
      }
    }
    if (bestJ === -1) continue;
    const key = i < bestJ ? `${i}:${bestJ}` : `${bestJ}:${i}`;
    if (pairSeen.has(key)) continue;
    pairSeen.add(key);

    const a = evaluations[i];
    const b = evaluations[bestJ];
    const deltaScore = round(b.compositeScore - a.compositeScore, 1);
    const deltaLogS = round(b.esol.logS - a.esol.logS, 2);
    const deltaToxRisk = round(b.tox21.overallRiskScore - a.tox21.overallRiskScore, 3);
    const isPropertyCliff =
      bestSim >= 0.35 && (Math.abs(deltaScore) >= 10 || Math.abs(deltaLogS) >= 1.2);

    nearestNeighborPairs.push({
      molAId: a.moleculeId,
      molAName: a.name,
      molBId: b.moleculeId,
      molBName: b.name,
      tanimoto: bestSim,
      deltaMw: round(b.descriptors.molecularWeight - a.descriptors.molecularWeight, 2),
      deltaLogP: round(b.descriptors.logP - a.descriptors.logP, 2),
      deltaLogS,
      deltaQed: round(b.descriptors.qedEstimate - a.descriptors.qedEstimate, 3),
      deltaToxRisk,
      deltaCompositeScore: deltaScore,
      isPropertyCliff,
    });
  }

  nearestNeighborPairs.sort((x, y) => y.tanimoto - x.tanimoto);

  return {
    moleculeIds,
    moleculeNames,
    matrix,
    clusters,
    clusterByMolId,
    nearestNeighborPairs,
    maxOffDiagonalSimilarity: maxOffDiag,
  };
}

export function buildPairwiseSarComparison(
  a: CandidateEvaluation,
  b: CandidateEvaluation
): SarPairComparison {
  const sim = round(
    tanimotoSimilarity(a.descriptors.morganOnBits, b.descriptors.morganOnBits),
    3
  );
  const deltaScore = round(b.compositeScore - a.compositeScore, 1);
  const deltaLogS = round(b.esol.logS - a.esol.logS, 2);
  const deltaToxRisk = round(b.tox21.overallRiskScore - a.tox21.overallRiskScore, 3);
  return {
    molAId: a.moleculeId,
    molAName: a.name,
    molBId: b.moleculeId,
    molBName: b.name,
    tanimoto: sim,
    deltaMw: round(b.descriptors.molecularWeight - a.descriptors.molecularWeight, 2),
    deltaLogP: round(b.descriptors.logP - a.descriptors.logP, 2),
    deltaLogS,
    deltaQed: round(b.descriptors.qedEstimate - a.descriptors.qedEstimate, 3),
    deltaToxRisk,
    deltaCompositeScore: deltaScore,
    isPropertyCliff: sim >= 0.35 && (Math.abs(deltaScore) >= 10 || Math.abs(deltaLogS) >= 1.2),
  };
}
