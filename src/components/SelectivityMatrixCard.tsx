import React, { useMemo, useState } from 'react';
import { Grid3X3 } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V14_TRANSLATIONS } from '../i18n/v14Translations';
import { localizeCandidateName } from '../i18n/localizedDatasets';
import { computeMultiTargetSelectivity } from '../scientific/leadOptimization';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';

interface SelectivityMatrixCardProps {
  evaluations: CandidateEvaluation[];
  primaryTarget: ProteinTarget;
  availableTargets: ProteinTarget[];
  selectedMoleculeId: string;
  onSelectMolecule: (moleculeId: string) => void;
}

function getDefaultComparisonIds(
  primaryTargetId: string,
  allTargets: ProteinTarget[]
): string[] {
  const metabolicIds = ['TARGET-GCK', 'TARGET-PPARG', 'TARGET-GLP1R'];
  if (metabolicIds.includes(primaryTargetId)) {
    return [...metabolicIds, 'TARGET-EGFR'].filter((id) =>
      allTargets.some((t) => t.targetId === id)
    );
  }
  const rest = allTargets
    .filter((t) => t.targetId !== primaryTargetId)
    .slice(0, 3)
    .map((t) => t.targetId);
  return [primaryTargetId, ...rest];
}

function affinityCellTone(kcal: number): string {
  if (kcal <= -8.5) return 'bg-blue-700 text-white font-semibold';
  if (kcal <= -7.8) return 'bg-blue-500/85 text-white font-medium';
  if (kcal <= -7.0) return 'bg-blue-100 text-blue-950 font-medium';
  return 'bg-slate-100 text-slate-600';
}

export const SelectivityMatrixCard: React.FC<SelectivityMatrixCardProps> = ({
  evaluations,
  primaryTarget,
  availableTargets,
  selectedMoleculeId,
  onSelectMolecule,
}) => {
  const { locale } = useI18n();
  const copy = V14_TRANSLATIONS[locale].selectivity;

  const [selectedTargetIds, setSelectedTargetIds] = useState<string[]>(() =>
    getDefaultComparisonIds(primaryTarget.targetId, availableTargets)
  );

  // Always include primaryTarget in the matrix columns
  const activeTargets = useMemo(() => {
    const idSet = new Set([primaryTarget.targetId, ...selectedTargetIds]);
    const list = availableTargets.filter((t) => idSet.has(t.targetId));
    if (!list.some((t) => t.targetId === primaryTarget.targetId)) {
      list.unshift(primaryTarget);
    }
    return list;
  }, [availableTargets, primaryTarget, selectedTargetIds]);

  const matrix = useMemo(
    () => computeMultiTargetSelectivity(evaluations, activeTargets, primaryTarget.targetId),
    [evaluations, activeTargets, primaryTarget.targetId]
  );

  const toggleTarget = (targetId: string) => {
    if (targetId === primaryTarget.targetId) return; // Primary target is locked
    setSelectedTargetIds((prev) => {
      const exists = prev.includes(targetId);
      if (exists) {
        const next = prev.filter((id) => id !== targetId);
        return next.length >= 2 ? next : prev;
      }
      return [...prev, targetId];
    });
  };

  return (
    <section
      aria-label={copy.sectionTitle}
      data-testid="selectivity-matrix-card"
      className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b border-slate-100 pb-3.5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Grid3X3 className="w-4 h-4 text-blue-700 shrink-0" />
            <h2 className="text-base font-semibold text-slate-900">{copy.sectionTitle}</h2>
          </div>
          <p className="text-xs text-slate-500 leading-relaxed max-w-3xl">
            {copy.sectionSubtitle}
          </p>
        </div>

        {/* Target panel toggle chips */}
        <div className="space-y-1.5 shrink-0">
          <div className="text-[11px] font-medium text-slate-500">{copy.targetSelectorLabel}</div>
          <div className="flex flex-wrap items-center gap-1.5">
            {availableTargets.map((target) => {
              const isPrimary = target.targetId === primaryTarget.targetId;
              const isActive = activeTargets.some((t) => t.targetId === target.targetId);
              return (
                <button
                  key={target.targetId}
                  type="button"
                  onClick={() => toggleTarget(target.targetId)}
                  disabled={isPrimary}
                  className={`px-2 py-1 text-[11px] font-mono rounded border transition-colors ${
                    isPrimary
                      ? 'bg-slate-900 text-white border-slate-900 cursor-default'
                      : isActive
                        ? 'bg-blue-50 text-blue-800 border-blue-300 hover:bg-blue-100 cursor-pointer'
                        : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300 cursor-pointer'
                  }`}
                >
                  {target.symbol}
                  {isPrimary ? ` ★` : ''}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Heatmap Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-[11px] text-slate-500">
              <th className="py-2 pr-3">{copy.colCandidate}</th>
              {matrix.targets.map((t) => (
                <th key={t.targetId} className="py-2 px-2 text-center whitespace-nowrap">
                  <div className="font-mono font-semibold text-slate-900">{t.symbol}</div>
                  {t.targetId === matrix.primaryTargetId && (
                    <div className="text-[10px] font-medium text-blue-700">{copy.primaryBadge}</div>
                  )}
                </th>
              ))}
              <th className="py-2 px-2 text-right whitespace-nowrap">{copy.colDeltaDeltaG}</th>
              <th className="py-2 px-2 text-right whitespace-nowrap">{copy.colBestOffTarget}</th>
              <th className="py-2 pl-2 text-right whitespace-nowrap">{copy.colStatus}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {matrix.rows.map((row) => {
              const isSelected = row.moleculeId === selectedMoleculeId;
              const locName = localizeCandidateName(row.moleculeId, row.name, locale);
              return (
                <tr
                  key={row.moleculeId}
                  onClick={() => onSelectMolecule(row.moleculeId)}
                  className={`cursor-pointer transition-colors ${
                    isSelected ? 'bg-blue-50/40' : 'hover:bg-slate-50'
                  }`}
                >
                  <td className="py-2.5 pr-3 whitespace-nowrap">
                    <span className="font-mono text-slate-400 mr-1.5">#{row.rank}</span>
                    <span className="font-medium text-slate-900">{locName}</span>
                  </td>
                  {row.cells.map((cell) => (
                    <td key={cell.targetId} className="py-1.5 px-1.5 text-center">
                      <div
                        className={`rounded px-2 py-1.5 font-mono tabular-nums text-[11px] ${affinityCellTone(
                          cell.affinityKcalMol
                        )} ${cell.isPrimaryTarget ? 'ring-1 ring-slate-900/20' : ''}`}
                        title={`${cell.targetSymbol}: ${cell.affinityKcalMol.toFixed(2)} kcal/mol (Ki ≈ ${cell.estimatedKiNm} nM)`}
                      >
                        {cell.affinityKcalMol.toFixed(2)}
                      </div>
                    </td>
                  ))}
                  <td className="py-2.5 px-2 text-right font-mono font-semibold tabular-nums">
                    <span
                      className={
                        row.selectivityDeltaDeltaG <= -0.35
                          ? 'text-emerald-700'
                          : row.selectivityDeltaDeltaG <= 0.25
                            ? 'text-slate-700'
                            : 'text-rose-700'
                      }
                    >
                      {row.selectivityDeltaDeltaG > 0 ? '+' : ''}
                      {row.selectivityDeltaDeltaG.toFixed(2)}
                    </span>
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono text-slate-600 whitespace-nowrap">
                    {row.bestOffTargetSymbol} ({row.bestOffTargetAffinityKcalMol.toFixed(2)})
                  </td>
                  <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                    <span
                      className={
                        row.selectivityStatus === '高选择性'
                          ? 'text-emerald-700 font-semibold'
                          : row.selectivityStatus === '选择性均衡'
                            ? 'text-amber-700 font-medium'
                            : 'text-rose-700 font-semibold'
                      }
                    >
                      {row.selectivityStatus === '高选择性'
                        ? '● '
                        : row.selectivityStatus === '选择性均衡'
                          ? '▲ '
                          : '✖ '}
                      {copy.statuses[row.selectivityStatus]}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Legend & Formula Note */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-[11px] text-slate-500">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-xs bg-blue-700 inline-block" />
            <span>{copy.legendStrong}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-xs bg-blue-100 border border-blue-200 inline-block" />
            <span>{copy.legendModerate}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-xs bg-slate-100 border border-slate-200 inline-block" />
            <span>{copy.legendWeak}</span>
          </span>
        </div>
        <span className="font-mono text-[10px] text-slate-400">{copy.formulaNote}</span>
      </div>
    </section>
  );
};
