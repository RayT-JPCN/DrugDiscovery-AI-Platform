import type { CandidateEvaluation, CandidateInputItem } from './types';

export type CandidateQuickFilter =
  | 'ALL'
  | 'LOW_RISK'
  | 'MOA_OPTIMAL'
  | 'LIPINSKI_ZERO'
  | 'HIGH_RISK_OR_VETO';

export interface IndexedCandidateEntry {
  item: CandidateInputItem;
  index: number;
  evaluation?: CandidateEvaluation;
}

export interface CandidateFilterCounts {
  ALL: number;
  LOW_RISK: number;
  MOA_OPTIMAL: number;
  LIPINSKI_ZERO: number;
  HIGH_RISK_OR_VETO: number;
}

export function isHighRiskOrVetoEvaluation(ev: CandidateEvaluation | undefined): boolean {
  if (!ev) return false;
  return (
    ev.tox21.overallRiskLevel === '高风险警戒' ||
    ev.mechanismProfile?.verdict === 'LIABILITY_VETO'
  );
}

export function matchesCandidateQuickFilter(
  ev: CandidateEvaluation | undefined,
  filter: CandidateQuickFilter
): boolean {
  if (filter === 'ALL') return true;
  if (!ev) return false;
  switch (filter) {
    case 'LOW_RISK':
      return (
        ev.tox21.overallRiskLevel === '低风险' &&
        ev.mechanismProfile?.verdict !== 'LIABILITY_VETO'
      );
    case 'MOA_OPTIMAL':
      return ev.mechanismProfile?.verdict === 'OPTIMAL';
    case 'LIPINSKI_ZERO':
      return ev.descriptors.lipinski.violations === 0;
    case 'HIGH_RISK_OR_VETO':
      return isHighRiskOrVetoEvaluation(ev);
    default:
      return true;
  }
}

export function buildEvaluationLookup(
  evaluations: CandidateEvaluation[]
): Map<string, CandidateEvaluation> {
  const byId = new Map<string, CandidateEvaluation>();
  for (const ev of evaluations) {
    byId.set(ev.moleculeId, ev);
    byId.set(ev.smiles, ev);
  }
  return byId;
}

export function computeCandidateFilterCounts(
  candidates: CandidateInputItem[],
  evaluations: CandidateEvaluation[]
): CandidateFilterCounts {
  const lookup = buildEvaluationLookup(evaluations);
  const counts: CandidateFilterCounts = {
    ALL: candidates.length,
    LOW_RISK: 0,
    MOA_OPTIMAL: 0,
    LIPINSKI_ZERO: 0,
    HIGH_RISK_OR_VETO: 0,
  };
  for (const c of candidates) {
    const ev = lookup.get(c.id) ?? lookup.get(c.smiles);
    if (matchesCandidateQuickFilter(ev, 'LOW_RISK')) counts.LOW_RISK += 1;
    if (matchesCandidateQuickFilter(ev, 'MOA_OPTIMAL')) counts.MOA_OPTIMAL += 1;
    if (matchesCandidateQuickFilter(ev, 'LIPINSKI_ZERO')) counts.LIPINSKI_ZERO += 1;
    if (matchesCandidateQuickFilter(ev, 'HIGH_RISK_OR_VETO')) counts.HIGH_RISK_OR_VETO += 1;
  }
  return counts;
}

export function filterCandidatesByTriage(
  candidates: CandidateInputItem[],
  evaluations: CandidateEvaluation[],
  filter: CandidateQuickFilter,
  searchQuery: string,
  resolveDisplayName?: (item: CandidateInputItem) => string
): IndexedCandidateEntry[] {
  const lookup = buildEvaluationLookup(evaluations);
  const q = searchQuery.trim().toLowerCase();
  const entries: IndexedCandidateEntry[] = [];

  for (let i = 0; i < candidates.length; i += 1) {
    const item = candidates[i];
    const evaluation = lookup.get(item.id) ?? lookup.get(item.smiles);
    if (!matchesCandidateQuickFilter(evaluation, filter)) continue;
    if (q) {
      const disp = (resolveDisplayName ? resolveDisplayName(item) : item.name).toLowerCase();
      const matched =
        disp.includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        item.smiles.toLowerCase().includes(q);
      if (!matched) continue;
    }
    entries.push({ item, index: i + 1, evaluation });
  }

  return entries;
}

/**
 * Removes all high-risk Tox21 or mechanism-veto candidates while safely retaining at least 1 candidate.
 */
export function pruneHighRiskOrVetoCandidates(
  candidates: CandidateInputItem[],
  evaluations: CandidateEvaluation[]
): { next: CandidateInputItem[]; removedCount: number } {
  if (candidates.length <= 1) return { next: candidates, removedCount: 0 };
  const lookup = buildEvaluationLookup(evaluations);
  const kept = candidates.filter((c) => !isHighRiskOrVetoEvaluation(lookup.get(c.id) ?? lookup.get(c.smiles)));
  if (kept.length === 0) {
    // Always preserve top-ranked candidate if all were flagged
    const topEval = evaluations[0];
    const fallback =
      (topEval && candidates.find((c) => c.id === topEval.moleculeId || c.smiles === topEval.smiles)) ||
      candidates[0];
    return {
      next: [fallback],
      removedCount: Math.max(0, candidates.length - 1),
    };
  }
  return {
    next: kept,
    removedCount: candidates.length - kept.length,
  };
}

/**
 * Retains only the top-N candidates ranked by evaluation compositeScore.
 */
export function keepTopNCandidates(
  candidates: CandidateInputItem[],
  evaluations: CandidateEvaluation[],
  topN: number
): { next: CandidateInputItem[]; removedCount: number } {
  const safeN = Math.max(1, Math.min(candidates.length, Math.round(topN)));
  if (candidates.length <= safeN) return { next: candidates, removedCount: 0 };

  const rankByKey = new Map<string, number>();
  evaluations.forEach((ev, idx) => {
    const r = ev.rank || idx + 1;
    rankByKey.set(ev.moleculeId, r);
    rankByKey.set(ev.smiles, r);
  });

  const sorted = [...candidates].sort((a, b) => {
    const ra = rankByKey.get(a.id) ?? rankByKey.get(a.smiles) ?? 999999;
    const rb = rankByKey.get(b.id) ?? rankByKey.get(b.smiles) ?? 999999;
    return ra - rb;
  });

  const next = sorted.slice(0, safeN);
  return {
    next,
    removedCount: candidates.length - next.length,
  };
}

/**
 * Removes selected candidate IDs while guaranteeing at least 1 candidate remains.
 */
export function removeSelectedCandidates(
  candidates: CandidateInputItem[],
  selectedIds: Set<string>
): { next: CandidateInputItem[]; removedCount: number } {
  if (candidates.length <= 1 || selectedIds.size === 0) {
    return { next: candidates, removedCount: 0 };
  }
  const kept = candidates.filter((c) => !selectedIds.has(c.id));
  if (kept.length === 0) {
    return {
      next: [candidates[0]],
      removedCount: Math.max(0, candidates.length - 1),
    };
  }
  return {
    next: kept,
    removedCount: candidates.length - kept.length,
  };
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

export function buildCandidatesSubsetCsv(
  candidates: CandidateInputItem[],
  evaluations: CandidateEvaluation[],
  targetSymbol: string
): string {
  const lookup = buildEvaluationLookup(evaluations);
  const headers = [
    'Target',
    'Rank',
    'MoleculeID',
    'Name',
    'SMILES',
    'CompositeScore',
    'PhysChemScore',
    'MW',
    'cLogP',
    'TPSA',
    'QED',
    'LipinskiViolations',
    'ESOL_LogS',
    'Tox21_Risk',
    'Tox21_Level',
    'MechanismVerdict',
    'MechanismScore',
  ];

  const rows = candidates.map((c) => {
    const ev = lookup.get(c.id) ?? lookup.get(c.smiles);
    return [
      targetSymbol,
      ev?.rank ?? '',
      c.id,
      c.name,
      c.smiles,
      ev ? ev.compositeScore.toFixed(1) : '',
      ev?.physChemScore !== undefined ? ev.physChemScore.toFixed(1) : '',
      ev ? ev.descriptors.molecularWeight.toFixed(2) : '',
      ev ? ev.descriptors.logP.toFixed(2) : '',
      ev ? ev.descriptors.tpsa.toFixed(1) : '',
      ev ? ev.descriptors.qedEstimate.toFixed(3) : '',
      ev ? ev.descriptors.lipinski.violations : '',
      ev ? ev.esol.logS.toFixed(2) : '',
      ev ? ev.tox21.overallRiskScore.toFixed(3) : '',
      ev ? ev.tox21.overallRiskLevel : '',
      ev?.mechanismProfile?.verdict ?? '',
      ev?.mechanismProfile?.moaScore ?? '',
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}
