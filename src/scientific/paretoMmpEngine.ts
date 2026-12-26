import { runMolecularDocking } from './docking';
import { applySketcherEdit, type SketcherRGroupId } from './interactiveSketcher';
import { analyzeMolecule, tanimotoSimilarity } from './smiles';
import type { CandidateEvaluation, ProteinTarget } from './types';

export type ParetoAxisKey =
  | 'moaScore'
  | 'dockingAffinity'
  | 'esolLogS'
  | 'safetyPct'
  | 'compositeScore'
  | 'qedPct';

export interface ParetoAxisMeta {
  key: ParetoAxisKey;
  labelZh: string;
  labelEn: string;
  unit: string;
  /** True if higher raw value is better; false if lower raw value is better (e.g., docking ΔG kcal/mol) */
  higherIsBetter: boolean;
}

export const PARETO_AXES: ParetoAxisMeta[] = [
  { key: 'moaScore', labelZh: '靶点机制分 (MoA)', labelEn: 'Target MoA Score', unit: 'pts', higherIsBetter: true },
  { key: 'dockingAffinity', labelZh: '对接结合能 (ΔG)', labelEn: 'Docking ΔG', unit: 'kcal/mol', higherIsBetter: false },
  { key: 'esolLogS', labelZh: '水溶性 (ESOL LogS)', labelEn: 'ESOL LogS', unit: 'log mol/L', higherIsBetter: true },
  { key: 'safetyPct', labelZh: 'Tox21 安全性', labelEn: 'Tox21 Safety', unit: '%', higherIsBetter: true },
  { key: 'compositeScore', labelZh: '综合 MPO 评分', labelEn: 'Composite MPO', unit: 'pts', higherIsBetter: true },
  { key: 'qedPct', labelZh: '类药性 (QED)', labelEn: 'QED Drug-Likeness', unit: '%', higherIsBetter: true },
];

export interface ParetoPoint {
  moleculeId: string;
  name: string;
  smiles: string;
  rank: number;
  xRaw: number;
  yRaw: number;
  /** 1 = Pareto Optimal (Non-dominated), 2 = Near-Pareto, 3 = Dominated */
  paretoFront: 1 | 2 | 3;
  verdict: string;
}

export interface ParetoFrontierResult {
  xAxis: ParetoAxisMeta;
  yAxis: ParetoAxisMeta;
  points: ParetoPoint[];
  front1Ids: string[];
  front2Ids: string[];
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

function getAxisValue(
  ev: CandidateEvaluation,
  axis: ParetoAxisKey,
  dockingByMolId: Map<string, number>
): number {
  switch (axis) {
    case 'moaScore':
      return Number((ev.mechanismProfile?.moaScore ?? ev.compositeScore).toFixed(1));
    case 'dockingAffinity':
      return Number((dockingByMolId.get(ev.moleculeId) ?? -7.5).toFixed(2));
    case 'esolLogS':
      return Number(ev.esol.logS.toFixed(2));
    case 'safetyPct':
      return Number(((1 - ev.tox21.overallRiskScore) * 100).toFixed(1));
    case 'compositeScore':
      return Number(ev.compositeScore.toFixed(1));
    case 'qedPct':
      return Number((ev.descriptors.qedEstimate * 100).toFixed(1));
  }
}

function dominates(
  a: { xOpt: number; yOpt: number },
  b: { xOpt: number; yOpt: number }
): boolean {
  return (
    a.xOpt >= b.xOpt &&
    a.yOpt >= b.yOpt &&
    (a.xOpt > b.xOpt || a.yOpt > b.yOpt)
  );
}

/**
 * Computes exact non-dominated Pareto frontiers (Front 1 optimal, Front 2 near-optimal, Front 3 dominated)
 * for any pair of multi-objective medicinal-chemistry axes.
 */
export function computeParetoFrontier(
  evaluations: CandidateEvaluation[],
  target: ProteinTarget,
  xAxisKey: ParetoAxisKey = 'moaScore',
  yAxisKey: ParetoAxisKey = 'esolLogS'
): ParetoFrontierResult {
  const xAxis = PARETO_AXES.find((a) => a.key === xAxisKey) ?? PARETO_AXES[0];
  const yAxis = PARETO_AXES.find((a) => a.key === yAxisKey) ?? PARETO_AXES[2];

  const dockingByMolId = new Map<string, number>();
  if (xAxisKey === 'dockingAffinity' || yAxisKey === 'dockingAffinity') {
    for (const ev of evaluations) {
      dockingByMolId.set(ev.moleculeId, runMolecularDocking(ev, target).bestAffinityKcalMol);
    }
  }

  const rawPoints = evaluations.map((ev) => {
    const xRaw = getAxisValue(ev, xAxis.key, dockingByMolId);
    const yRaw = getAxisValue(ev, yAxis.key, dockingByMolId);
    return {
      moleculeId: ev.moleculeId,
      name: ev.name,
      smiles: ev.smiles,
      rank: ev.rank,
      xRaw,
      yRaw,
      xOpt: xAxis.higherIsBetter ? xRaw : -xRaw,
      yOpt: yAxis.higherIsBetter ? yRaw : -yRaw,
      verdict: ev.mechanismProfile?.verdict ?? 'MODERATE',
    };
  });

  const front1Set = new Set<string>();
  for (const p of rawPoints) {
    const isDom = rawPoints.some(
      (other) => other.moleculeId !== p.moleculeId && dominates(other, p)
    );
    if (!isDom) front1Set.add(p.moleculeId);
  }

  const remaining = rawPoints.filter((p) => !front1Set.has(p.moleculeId));
  const front2Set = new Set<string>();
  for (const p of remaining) {
    const isDom = remaining.some(
      (other) => other.moleculeId !== p.moleculeId && dominates(other, p)
    );
    if (!isDom) front2Set.add(p.moleculeId);
  }

  const points: ParetoPoint[] = rawPoints.map((p) => ({
    moleculeId: p.moleculeId,
    name: p.name,
    smiles: p.smiles,
    rank: p.rank,
    xRaw: p.xRaw,
    yRaw: p.yRaw,
    paretoFront: front1Set.has(p.moleculeId) ? 1 : front2Set.has(p.moleculeId) ? 2 : 3,
    verdict: p.verdict,
  }));

  const xs = points.map((p) => p.xRaw);
  const ys = points.map((p) => p.yRaw);
  const xMin = xs.length > 0 ? Math.min(...xs) : 0;
  const xMax = xs.length > 0 ? Math.max(...xs) : 100;
  const yMin = ys.length > 0 ? Math.min(...ys) : -6;
  const yMax = ys.length > 0 ? Math.max(...ys) : 0;

  return {
    xAxis,
    yAxis,
    points,
    front1Ids: Array.from(front1Set),
    front2Ids: Array.from(front2Set),
    xMin,
    xMax: xMax === xMin ? xMin + 1 : xMax,
    yMin,
    yMax: yMax === yMin ? yMin + 1 : yMax,
  };
}

export interface MatchedMolecularPair {
  pairId: string;
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  tanimoto: number;
  transformLabel: string;
  suggestedRGroup: SketcherRGroupId;
  deltaMpo: number;
  deltaMoa: number;
  deltaLogS: number;
  deltaToxPct: number;
  /** FEP-proxy binding free energy shift ΔΔG (kcal/mol; negative = stronger binding) */
  deltaDeltaGKcalMol: number;
  rationaleZh: string;
  rationaleEn: string;
}

function inferTransformMotif(
  fromEv: CandidateEvaluation,
  toEv: CandidateEvaluation
): { label: string; rgroup: SketcherRGroupId; rationaleZh: string; rationaleEn: string } {
  const s1 = fromEv.smiles;
  const s2 = toEv.smiles;
  const count = (s: string, re: RegExp) => (s.match(re) ?? []).length;

  const hasSulfone1 = /S\(=O\)\(=O\)/i.test(s1);
  const hasSulfone2 = /S\(=O\)\(=O\)/i.test(s2);
  if (hasSulfone1 && !hasSulfone2) {
    return {
      label: '-SO₂R → Polar Amide / Heterocycle',
      rgroup: 'OH',
      rationaleZh: '脱除芳基砜刚性锁并引入极性氢键基团，降低低糖过激与脂溶性负荷',
      rationaleEn: 'Replaces rigid aryl-sulfone lock with polar H-bond motif, moderating hyperactivity and LogP',
    };
  }
  if (count(s2, /F/g) - count(s1, /F/g) >= 3) {
    return {
      label: '-H → -CF₃',
      rgroup: 'CF3',
      rationaleZh: '三氟甲基化增强口袋疏水填充并阻断代谢软点',
      rationaleEn: 'Trifluoromethylation enhances hydrophobic pocket packing and blocks CYP soft spots',
    };
  }
  if (count(s2, /F/g) > count(s1, /F/g)) {
    return {
      label: '-H / -Cl → -F',
      rgroup: 'F',
      rationaleZh: '引入氟原子阻断氧化代谢位点并微调偶极与 pKa',
      rationaleEn: 'Fluorination blocks oxidative metabolism and fine-tunes dipole / pKa',
    };
  }
  if (count(s2, /O/g) > count(s1, /O/g) && toEv.esol.logS >= fromEv.esol.logS) {
    return {
      label: '-H → -OH / -OCH₃',
      rgroup: 'OH',
      rationaleZh: '增加极性氧原子提升水溶性与溶剂化氢键能力',
      rationaleEn: 'Adding polar oxygen improves aqueous solubility and H-bond networking',
    };
  }
  if (toEv.descriptors.tpsa - fromEv.descriptors.tpsa >= 12) {
    return {
      label: 'Lipophilic Core → +Pyrazole / Polar Ring',
      rgroup: 'PYRAZOLE',
      rationaleZh: '杂环极性增溶并强化铰链区/变构口袋氢键锚定',
      rationaleEn: 'Polar heterocycle improves solubility and strengthens hinge/allosteric H-bond anchoring',
    };
  }
  if (toEv.descriptors.rotatableBonds <= fromEv.descriptors.rotatableBonds && toEv.descriptors.ringCount > fromEv.descriptors.ringCount) {
    return {
      label: 'Acyclic Tail → +Morpholine Ring',
      rgroup: 'MORPH',
      rationaleZh: '引入吗啉饱和环提升 Fsp³ 并改善溶解度与 hERG 选择性',
      rationaleEn: 'Morpholine ring increases Fsp³ and improves aqueous solubility / hERG margin',
    };
  }
  return {
    label: 'Scaffold Bioisostere Hop (-CH₃ / -OMe)',
    rgroup: 'OMe',
    rationaleZh: '骨架微调优化空间互补性与多参数类药平衡',
    rationaleEn: 'Bioisosteric hop balances steric complementarity and multi-parameter MPO',
  };
}

/**
 * Mines Matched Molecular Pairs (MMPs) from the active candidate pool and computes
 * FEP-proxy ΔΔG binding shifts + SAR property deltas.
 */
export function mineMatchedMolecularPairs(
  evaluations: CandidateEvaluation[],
  target: ProteinTarget,
  maxPairs = 6
): MatchedMolecularPair[] {
  const pool = evaluations.slice(0, 40);
  if (pool.length < 2) return [];

  const dockingCache = new Map<string, number>();
  const fpCache = new Map<string, number[]>();
  for (const ev of pool) {
    dockingCache.set(ev.moleculeId, runMolecularDocking(ev, target).bestAffinityKcalMol);
    const parsed = analyzeMolecule(ev.smiles);
    if (parsed.success) {
      fpCache.set(ev.moleculeId, parsed.descriptors.morganOnBits);
    }
  }

  const pairs: MatchedMolecularPair[] = [];
  for (let i = 0; i < pool.length; i++) {
    for (let j = i + 1; j < pool.length; j++) {
      // Orient pair so "to" has higher or equal compositeScore (winning transform direction)
      const [fromEv, toEv] =
        pool[j].compositeScore >= pool[i].compositeScore
          ? [pool[i], pool[j]]
          : [pool[j], pool[i]];

      const fp1 = fpCache.get(fromEv.moleculeId) ?? [];
      const fp2 = fpCache.get(toEv.moleculeId) ?? [];
      const sim = fp1.length > 0 && fp2.length > 0 ? tanimotoSimilarity(fp1, fp2) : 0.35;

      const deltaMpo = Number((toEv.compositeScore - fromEv.compositeScore).toFixed(1));
      const fromMoa = fromEv.mechanismProfile?.moaScore ?? fromEv.compositeScore;
      const toMoa = toEv.mechanismProfile?.moaScore ?? toEv.compositeScore;
      const deltaMoa = Number((toMoa - fromMoa).toFixed(1));
      const deltaLogS = Number((toEv.esol.logS - fromEv.esol.logS).toFixed(2));
      const deltaToxPct = Number(
        ((toEv.tox21.overallRiskScore - fromEv.tox21.overallRiskScore) * 100).toFixed(1)
      );

      // FEP-proxy ΔΔG: docking affinity shift + polar desolvation / MoA conformational term
      const dDock =
        (dockingCache.get(toEv.moleculeId) ?? -7.5) -
        (dockingCache.get(fromEv.moleculeId) ?? -7.5);
      const desolvPenalty = Math.max(-0.4, Math.min(0.4, (toEv.descriptors.tpsa - fromEv.descriptors.tpsa) * 0.004));
      const moaCoupling = -deltaMoa * 0.015;
      const deltaDeltaG = Number((dDock + desolvPenalty + moaCoupling).toFixed(2));

      const motif = inferTransformMotif(fromEv, toEv);
      pairs.push({
        pairId: `${fromEv.moleculeId}__${toEv.moleculeId}`,
        fromId: fromEv.moleculeId,
        fromName: fromEv.name,
        toId: toEv.moleculeId,
        toName: toEv.name,
        tanimoto: Number(sim.toFixed(2)),
        transformLabel: motif.label,
        suggestedRGroup: motif.rgroup,
        deltaMpo,
        deltaMoa,
        deltaLogS,
        deltaToxPct,
        deltaDeltaGKcalMol: deltaDeltaG,
        rationaleZh: motif.rationaleZh,
        rationaleEn: motif.rationaleEn,
      });
    }
  }

  // Sort by structural similarity * utility gain so top pairs are real medicinal-chemistry MMPs
  pairs.sort((a, b) => {
    const scoreA = a.tanimoto * 40 + Math.max(0, a.deltaMpo) + Math.max(0, -a.deltaDeltaGKcalMol * 6);
    const scoreB = b.tanimoto * 40 + Math.max(0, b.deltaMpo) + Math.max(0, -b.deltaDeltaGKcalMol * 6);
    return scoreB - scoreA;
  });

  return pairs.slice(0, maxPairs);
}

/**
 * Applies a winning MMP R-group transformation onto a target lead molecule,
 * returning a valid new analog ready for 1-click import into the candidate pool.
 */
export function applyWinningMmpTransform(
  leadSmiles: string,
  leadName: string,
  rgroup: SketcherRGroupId
): { success: boolean; analogName?: string; analogSmiles?: string; error?: string } {
  const parsed = analyzeMolecule(leadSmiles);
  if (!parsed.success) {
    return { success: false, error: 'Lead SMILES could not be parsed' };
  }
  const editableAtoms = parsed.graph.atoms.filter(
    (a) => a.element === 'C' && a.implicitH > 0
  );
  for (const atom of editableAtoms) {
    const res = applySketcherEdit(leadSmiles, atom.id, {
      kind: 'attach_rgroup',
      rgroup,
    });
    if (res.success && res.nextSmiles && res.nextSmiles !== leadSmiles) {
      const shortName = leadName.split('(')[0].trim().slice(0, 28);
      return {
        success: true,
        analogName: `${shortName} [MMP +${rgroup}]`,
        analogSmiles: res.nextSmiles,
      };
    }
  }
  return { success: false, error: `No valid open carbon position accepted +${rgroup}` };
}
