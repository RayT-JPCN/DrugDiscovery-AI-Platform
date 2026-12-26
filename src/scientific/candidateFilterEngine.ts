import type { CandidateEvaluation, CandidateInputItem } from './types';

export interface MultiAxisFilterCriteria {
  maxMw: number;
  minLogS: number;
  maxToxPct: number;
  minMoaScore: number;
  maxLipinskiViolations: number;
}

export const DEFAULT_MULTI_AXIS_FILTER: MultiAxisFilterCriteria = {
  maxMw: 700,
  minLogS: -7.5,
  maxToxPct: 100,
  minMoaScore: 0,
  maxLipinskiViolations: 4,
};

export function isMultiAxisFilterActive(c: MultiAxisFilterCriteria): boolean {
  return (
    c.maxMw < DEFAULT_MULTI_AXIS_FILTER.maxMw ||
    c.minLogS > DEFAULT_MULTI_AXIS_FILTER.minLogS ||
    c.maxToxPct < DEFAULT_MULTI_AXIS_FILTER.maxToxPct ||
    c.minMoaScore > DEFAULT_MULTI_AXIS_FILTER.minMoaScore ||
    c.maxLipinskiViolations < DEFAULT_MULTI_AXIS_FILTER.maxLipinskiViolations
  );
}

export interface CandidateWithEvaluationEntry {
  item: CandidateInputItem;
  index: number;
  evaluation?: CandidateEvaluation;
}

export function applyMultiAxisCandidateFilter(
  entries: CandidateWithEvaluationEntry[],
  criteria: MultiAxisFilterCriteria
): CandidateWithEvaluationEntry[] {
  if (!isMultiAxisFilterActive(criteria)) {
    return entries;
  }

  return entries.filter(({ evaluation }) => {
    if (!evaluation) return false;
    const mw = evaluation.descriptors.molecularWeight;
    const logS = evaluation.esol.logS;
    const toxPct = evaluation.tox21.overallRiskScore * 100;
    const moaScore = evaluation.mechanismProfile?.moaScore ?? evaluation.compositeScore;
    const lipinskiV = evaluation.descriptors.lipinski.violations;

    if (mw > criteria.maxMw) return false;
    if (logS < criteria.minLogS) return false;
    if (toxPct > criteria.maxToxPct) return false;
    if (moaScore < criteria.minMoaScore) return false;
    if (lipinskiV > criteria.maxLipinskiViolations) return false;
    return true;
  });
}

export const COMPARE_PALETTE = [
  '#2563EB', // Blue
  '#0D9488', // Teal
  '#D97706', // Amber
  '#7C3AED', // Violet
  '#E11D48', // Rose
];

export interface MultiCompareRadarSeries {
  moleculeId: string;
  name: string;
  color: string;
  scores: [number, number, number, number, number]; // MPO, MoA, LogS, Safety, QED (0..100)
  polygonPoints: string;
}

export interface MultiCompareRadarBundle {
  axes: Array<{ key: string; labelZh: string; labelEn: string }>;
  series: MultiCompareRadarSeries[];
  bestByMetric: {
    mpoId: string | null;
    moaId: string | null;
    logSId: string | null;
    lowToxId: string | null;
    qedId: string | null;
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function buildMultiMoleculeRadarBundle(
  evaluations: CandidateEvaluation[],
  cx = 150,
  cy = 128,
  radius = 86
): MultiCompareRadarBundle {
  const capped = evaluations.slice(0, 5);
  const axes = [
    { key: 'mpo', labelZh: '综合 MPO', labelEn: 'MPO Score' },
    { key: 'moa', labelZh: '靶点 MoA', labelEn: 'Target MoA' },
    { key: 'logs', labelZh: '水溶性 LogS', labelEn: 'Solubility' },
    { key: 'safety', labelZh: '安全性', labelEn: 'Safety' },
    { key: 'qed', labelZh: '类药性 QED', labelEn: 'QED' },
  ];

  const series: MultiCompareRadarSeries[] = capped.map((ev, sIdx) => {
    const mpo = Math.round(clamp(ev.compositeScore, 0, 100));
    const moa = Math.round(clamp(ev.mechanismProfile?.moaScore ?? ev.compositeScore, 0, 100));
    const logSNorm = Math.round(clamp(((ev.esol.logS + 7) / 7) * 100, 5, 100));
    const safety = Math.round(clamp((1 - ev.tox21.overallRiskScore) * 100, 5, 100));
    const qed = Math.round(clamp(ev.descriptors.qedEstimate * 100, 5, 100));
    const scores: [number, number, number, number, number] = [mpo, moa, logSNorm, safety, qed];

    const polygonPoints = scores
      .map((val, idx) => {
        const angle = (Math.PI * 2 * idx) / axes.length - Math.PI / 2;
        const r = (val / 100) * radius;
        return `${(cx + Math.cos(angle) * r).toFixed(1)},${(cy + Math.sin(angle) * r).toFixed(1)}`;
      })
      .join(' ');

    return {
      moleculeId: ev.moleculeId,
      name: ev.name,
      color: COMPARE_PALETTE[sIdx % COMPARE_PALETTE.length],
      scores,
      polygonPoints,
    };
  });

  const pickMax = (fn: (ev: CandidateEvaluation) => number): string | null => {
    if (capped.length === 0) return null;
    let best = capped[0];
    for (const ev of capped.slice(1)) {
      if (fn(ev) > fn(best)) best = ev;
    }
    return best.moleculeId;
  };

  return {
    axes,
    series,
    bestByMetric: {
      mpoId: pickMax((e) => e.compositeScore),
      moaId: pickMax((e) => e.mechanismProfile?.moaScore ?? e.compositeScore),
      logSId: pickMax((e) => e.esol.logS),
      lowToxId: pickMax((e) => -e.tox21.overallRiskScore),
      qedId: pickMax((e) => e.descriptors.qedEstimate),
    },
  };
}
