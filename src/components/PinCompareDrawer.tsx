import React, { useMemo, useState } from 'react';
import { Check, Columns3, GitPullRequest, Pin, Trash2, X } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V116_COPY } from '../i18n/v116Translations';
import { analyzeMolecule } from '../scientific/smiles';
import { Molecule2DViewer } from './Molecule2DViewer';
import {
  evaluatePinnedComparison,
  MAX_PINNED_MOLECULES,
  type PinnedMoleculeItem,
} from '../scientific/v116Engine';
import type { BcsClass } from '../scientific/v115Engine';
import type { ProteinTarget } from '../scientific/types';

interface PinCompareDrawerProps {
  items: PinnedMoleculeItem[];
  activeTarget: ProteinTarget;
  isOpen: boolean;
  onToggleOpen: (open: boolean) => void;
  onRemoveItem: (id: string) => void;
  onClearAll: () => void;
  onPromoteToPipeline?: (payload: {
    programName: string;
    targetSymbol: string;
    moleculeName: string;
    smiles: string;
    mpoScore: number;
    fihDoseMg: number;
    logD74: number;
    bcsClass: BcsClass;
    reviewNote: string;
  }) => Promise<void>;
}

export const PinCompareDrawer: React.FC<PinCompareDrawerProps> = ({
  items,
  activeTarget,
  isOpen,
  onToggleOpen,
  onRemoveItem,
  onClearAll,
  onPromoteToPipeline,
}) => {
  const { locale } = useI18n();
  const copy = V116_COPY[locale].compareAndFocus;
  const [pushedId, setPushedId] = useState<string | null>(null);

  const comparison = useMemo(
    () => evaluatePinnedComparison(items, activeTarget),
    [items, activeTarget]
  );

  if (items.length === 0 && !isOpen) {
    return null;
  }

  return (
    <>
      {/* Compact Bottom-Right Floating Trigger Dock (only when >= 1 molecule is pinned) */}
      {items.length > 0 && !isOpen && (
        <div
          data-testid="pin-compare-dock"
          className="fixed bottom-4 right-4 z-40 flex items-center gap-2 bg-slate-900 text-white border border-slate-700 rounded-lg px-3.5 py-2 shadow-lg"
        >
          <Pin className="w-3.5 h-3.5 text-blue-400 shrink-0" />
          <span className="text-xs font-semibold font-mono tabular-nums whitespace-nowrap">
            Pin ({items.length}/{MAX_PINNED_MOLECULES})
          </span>
          <button
            type="button"
            data-testid="open-compare-drawer-btn"
            onClick={() => onToggleOpen(true)}
            className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Columns3 className="w-3.5 h-3.5" />
            <span>{copy.openDrawerBtn}</span>
          </button>
          <button
            type="button"
            aria-label={copy.clearAllBtn}
            onClick={onClearAll}
            className="p-1 text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Expanded Cross-View Comparison Drawer Overlay */}
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={copy.drawerTitle}
          data-testid="pin-compare-drawer"
          className="fixed inset-0 z-50 bg-slate-950/45 flex items-end sm:items-center justify-center p-2 sm:p-6"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-[1280px] max-h-[88vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Drawer Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 bg-slate-50">
              <div>
                <div className="flex items-center gap-2">
                  <Columns3 className="w-4 h-4 text-blue-700" />
                  <h2 className="text-sm font-bold text-slate-900">
                    {copy.drawerTitle} ({items.length}/{MAX_PINNED_MOLECULES})
                  </h2>
                </div>
                <p className="text-xs text-slate-600 mt-0.5">{copy.drawerSubtitle}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {items.length > 0 && (
                  <button
                    type="button"
                    data-testid="clear-pinned-btn"
                    onClick={onClearAll}
                    className="inline-flex items-center gap-1 h-8 px-3 rounded-md bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-medium cursor-pointer whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{copy.clearAllBtn}</span>
                  </button>
                )}
                <button
                  type="button"
                  data-testid="close-compare-drawer-btn"
                  onClick={() => onToggleOpen(false)}
                  className="inline-flex items-center gap-1 h-8 px-3 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>{copy.closeBtn}</span>
                </button>
              </div>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {comparison.rows.length === 0 ? (
                <div className="text-center py-10 text-xs text-slate-500 border border-dashed border-slate-300 rounded-lg">
                  {copy.emptyDrawer}
                </div>
              ) : (
                <>
                  {/* Side-by-Side 2D Molecular Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                    {comparison.rows.map((row, idx) => {
                      const parsed = analyzeMolecule(row.item.smiles);
                      const isBestMpo = comparison.bestByMetric.mpoId === row.item.id;
                      return (
                        <div
                          key={row.item.id}
                          data-testid={`pinned-card-${idx}`}
                          className={`border rounded-lg p-3 flex flex-col justify-between gap-2.5 ${
                            isBestMpo
                              ? 'border-blue-300 bg-blue-50/30'
                              : 'border-slate-200 bg-white'
                          }`}
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-slate-900 truncate">
                                  {row.item.name}
                                </div>
                                <div className="text-[10px] text-slate-500">
                                  {row.item.sourceLabel} · {row.item.targetSymbol}
                                </div>
                              </div>
                              <button
                                type="button"
                                aria-label={`Remove ${row.item.name}`}
                                onClick={() => onRemoveItem(row.item.id)}
                                className="p-1 text-slate-400 hover:text-rose-700 cursor-pointer shrink-0"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <div className="bg-white border border-slate-200 rounded overflow-hidden">
                              {parsed.success ? (
                                <Molecule2DViewer
                                  graph={parsed.graph}
                                  heightClass="h-[130px]"
                                  compact
                                  formula={row.formula}
                                />
                              ) : (
                                <div className="h-[130px] flex items-center justify-center text-xs text-slate-400">
                                  2D
                                </div>
                              )}
                            </div>

                            <div className="text-[10px] font-mono text-slate-500 truncate">
                              {row.item.smiles}
                            </div>
                          </div>

                          {onPromoteToPipeline && (
                            <button
                              type="button"
                              data-testid={`drawer-push-pipeline-${idx}`}
                              onClick={async () => {
                                await onPromoteToPipeline({
                                  programName: `${row.item.targetSymbol} · Pin Compare`,
                                  targetSymbol: row.item.targetSymbol,
                                  moleculeName: row.item.name,
                                  smiles: row.item.smiles,
                                  mpoScore: row.mpoScore,
                                  fihDoseMg: row.fihDoseMg,
                                  logD74: row.logD74,
                                  bcsClass: row.bcsClass,
                                  reviewNote: `Promoted from Pin-to-Compare (${row.item.sourceLabel}): MPO ${row.mpoScore}, hERG ${row.hergIc50Um} µM, BCS ${row.bcsClass}.`,
                                });
                                setPushedId(row.item.id);
                                setTimeout(() => setPushedId(null), 2400);
                              }}
                              className="w-full inline-flex items-center justify-center gap-1.5 h-7 px-2.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                            >
                              {pushedId === row.item.id ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-400" />
                                  <span>{copy.pushedToast}</span>
                                </>
                              ) : (
                                <>
                                  <GitPullRequest className="w-3 h-3" />
                                  <span>{copy.pushPipelineBtn}</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Quantitative Metric Delta Table */}
                  <div className="overflow-x-auto border border-slate-200 rounded-lg">
                    <table
                      data-testid="pin-compare-matrix"
                      className="w-full text-left border-collapse text-xs"
                    >
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-600">
                          <th className="py-2 px-3 font-semibold">Metric</th>
                          {comparison.rows.map((r) => (
                            <th
                              key={r.item.id}
                              className="py-2 px-3 text-right font-semibold text-slate-900"
                            >
                              {r.item.name}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                        <tr>
                          <td className="py-2 px-3 font-sans font-medium text-slate-600">MPO Composite</td>
                          {comparison.rows.map((r) => (
                            <td
                              key={r.item.id}
                              className={`py-2 px-3 text-right ${
                                comparison.bestByMetric.mpoId === r.item.id
                                  ? 'text-emerald-700 font-bold bg-emerald-50/40'
                                  : 'text-slate-800'
                              }`}
                            >
                              {r.mpoScore} {comparison.bestByMetric.mpoId === r.item.id ? `(${copy.bestTag})` : ''}
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <td className="py-2 px-3 font-sans font-medium text-slate-600">ESOL LogS</td>
                          {comparison.rows.map((r) => (
                            <td
                              key={r.item.id}
                              className={`py-2 px-3 text-right ${
                                comparison.bestByMetric.logSId === r.item.id
                                  ? 'text-emerald-700 font-bold bg-emerald-50/40'
                                  : 'text-slate-800'
                              }`}
                            >
                              {r.logS}
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <td className="py-2 px-3 font-sans font-medium text-slate-600">hERG IC50 (µM)</td>
                          {comparison.rows.map((r) => (
                            <td
                              key={r.item.id}
                              className={`py-2 px-3 text-right ${
                                comparison.bestByMetric.hergId === r.item.id
                                  ? 'text-emerald-700 font-bold bg-emerald-50/40'
                                  : 'text-slate-800'
                              }`}
                            >
                              {r.hergIc50Um} µM
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <td className="py-2 px-3 font-sans font-medium text-slate-600">FIH QD Dose (mg)</td>
                          {comparison.rows.map((r) => (
                            <td
                              key={r.item.id}
                              className={`py-2 px-3 text-right ${
                                comparison.bestByMetric.fihDoseId === r.item.id
                                  ? 'text-emerald-700 font-bold bg-emerald-50/40'
                                  : 'text-slate-800'
                              }`}
                            >
                              {r.fihDoseMg} mg
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <td className="py-2 px-3 font-sans font-medium text-slate-600">LogD7.4 / cLogP</td>
                          {comparison.rows.map((r) => (
                            <td key={r.item.id} className="py-2 px-3 text-right text-slate-800">
                              {r.logD74} / {r.logP}
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <td className="py-2 px-3 font-sans font-medium text-slate-600">MW (Da) / TPSA (Å²)</td>
                          {comparison.rows.map((r) => (
                            <td key={r.item.id} className="py-2 px-3 text-right text-slate-800">
                              {r.mw} / {r.tpsa}
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <td className="py-2 px-3 font-sans font-medium text-slate-600">BCS Class / SA Score</td>
                          {comparison.rows.map((r) => (
                            <td
                              key={r.item.id}
                              className={`py-2 px-3 text-right ${
                                comparison.bestByMetric.saScoreId === r.item.id
                                  ? 'text-emerald-700 font-bold bg-emerald-50/40'
                                  : 'text-slate-800'
                              }`}
                            >
                              {r.bcsClass} · SA {r.saScore}
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <td className="py-2 px-3 font-sans font-medium text-slate-600">Tox21 Risk (%)</td>
                          {comparison.rows.map((r) => (
                            <td
                              key={r.item.id}
                              className={`py-2 px-3 text-right ${
                                r.toxRiskPct < 30
                                  ? 'text-emerald-700'
                                  : r.toxRiskPct < 55
                                    ? 'text-amber-700'
                                    : 'text-rose-700'
                              }`}
                            >
                              {r.toxRiskPct}%
                            </td>
                          ))}
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
