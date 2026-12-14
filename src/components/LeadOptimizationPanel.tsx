import React, { useMemo, useState } from 'react';
import { FlaskConical, Plus, Sparkles } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V14_TRANSLATIONS } from '../i18n/v14Translations';
import { generateLeadOptimizationAnalogs } from '../scientific/leadOptimization';
import { SCIENTIFIC_RAG_CORPUS } from '../scientific/datasets';
import type { ProteinTarget } from '../scientific/types';

interface LeadOptimizationPanelProps {
  parentSmiles: string;
  parentName: string;
  activeTarget: ProteinTarget;
  onInspectAnalog: (smiles: string, name: string) => void;
  onAddToWorkspace: (name: string, smiles: string) => string | null;
}

export const LeadOptimizationPanel: React.FC<LeadOptimizationPanelProps> = ({
  parentSmiles,
  parentName,
  activeTarget,
  onInspectAnalog,
  onAddToWorkspace,
}) => {
  const { locale } = useI18n();
  const copy = V14_TRANSLATIONS[locale].leadOpt;
  const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});
  const [addMsg, setAddMsg] = useState<string | null>(null);

  const optResult = useMemo(
    () =>
      generateLeadOptimizationAnalogs(
        parentSmiles,
        parentName,
        activeTarget,
        SCIENTIFIC_RAG_CORPUS
      ),
    [parentSmiles, parentName, activeTarget]
  );

  const renderDelta = (val: number, digits = 2, invertGood = false, suffix = '') => {
    const sign = val > 0 ? '+' : '';
    const isGood = invertGood ? val < -0.004 : val > 0.004;
    const isBad = invertGood ? val > 0.004 : val < -0.004;
    const color = isGood
      ? 'text-emerald-700 font-semibold'
      : isBad
        ? 'text-rose-700'
        : 'text-slate-500';
    return (
      <span className={`font-mono tabular-nums ${color}`}>
        {sign}
        {val.toFixed(digits)}
        {suffix}
      </span>
    );
  };

  if (!optResult) return null;

  return (
    <section
      aria-label={copy.sectionTitle}
      data-testid="lead-optimization-panel"
      className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <FlaskConical className="w-4 h-4 text-blue-700 shrink-0" />
            <h2 className="text-base font-semibold text-slate-900">{copy.sectionTitle}</h2>
          </div>
          <p className="text-xs text-slate-500 leading-relaxed max-w-4xl">
            {copy.sectionSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs shrink-0 bg-slate-50 border border-slate-200 rounded-md px-3 py-2">
          <div>
            <div className="text-[11px] text-slate-400">{copy.parentLabel}</div>
            <div className="font-mono font-semibold text-slate-900">
              {optResult.parentName} ({optResult.parentCompositeScore.toFixed(1)})
            </div>
          </div>
          <div className="h-6 w-px bg-slate-200" aria-hidden="true" />
          <div>
            <div className="text-[11px] text-slate-400">{copy.activeTargetLabel}</div>
            <div className="font-mono font-semibold text-blue-700">
              {optResult.targetSymbol} · {optResult.parentDockingKcal.toFixed(2)} kcal/mol
            </div>
          </div>
        </div>
      </div>

      {addMsg && (
        <div
          role="status"
          className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-3 py-2"
        >
          ● {addMsg}
        </div>
      )}

      {optResult.analogs.length === 0 ? (
        <div className="py-6 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-md">
          {copy.noAnalogs}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] text-slate-500">
                <th className="py-2 pr-3">{copy.colTransform}</th>
                <th className="py-2 px-2 text-right">{copy.colDeltaMw}</th>
                <th className="py-2 px-2 text-right">{copy.colDeltaLogP}</th>
                <th className="py-2 px-2 text-right">{copy.colDeltaLogS}</th>
                <th className="py-2 px-2 text-right">{copy.colDeltaQed}</th>
                <th className="py-2 px-2 text-right">{copy.colDeltaTox}</th>
                <th className="py-2 px-2 text-right">{copy.colDeltaDock}</th>
                <th className="py-2 px-2 text-right">{copy.colScore}</th>
                <th className="py-2 pl-2 text-right">{copy.colAction}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {optResult.analogs.map((analog) => {
                const txCopy = copy.transforms[analog.transformId];
                const isAdded = Boolean(addedIds[analog.id]);
                return (
                  <tr
                    key={analog.id}
                    data-testid={`lead-opt-row-${analog.transformId}`}
                    className="hover:bg-slate-50/80"
                  >
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                        <Sparkles className="w-3 h-3 text-blue-600 shrink-0" />
                        <span>{txCopy.label}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{txCopy.rationale}</div>
                      <div className="text-[10px] font-mono text-slate-400 truncate max-w-[300px] mt-0.5">
                        {analog.smiles}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-700">
                      {analog.deltaMw > 0 ? '+' : ''}
                      {analog.deltaMw.toFixed(1)}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-700">
                      {analog.deltaLogP > 0 ? '+' : ''}
                      {analog.deltaLogP.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-2 text-right">
                      {renderDelta(analog.deltaLogS, 2, false)}
                    </td>
                    <td className="py-2.5 px-2 text-right">
                      {renderDelta(analog.deltaQed, 3, false)}
                    </td>
                    <td className="py-2.5 px-2 text-right">
                      {renderDelta(analog.deltaToxRisk * 100, 1, true, '%')}
                    </td>
                    <td className="py-2.5 px-2 text-right">
                      {renderDelta(analog.deltaDockingKcal, 2, true)}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono font-semibold tabular-nums text-slate-900">
                      {analog.compositeScore.toFixed(1)}
                    </td>
                    <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onInspectAnalog(analog.smiles, analog.name)}
                          className="px-2 py-1 text-[11px] font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded cursor-pointer"
                        >
                          {copy.inspectBtn}
                        </button>
                        <button
                          type="button"
                          disabled={isAdded}
                          onClick={() => {
                            const err = onAddToWorkspace(analog.name, analog.smiles);
                            if (!err) {
                              setAddedIds((prev) => ({ ...prev, [analog.id]: true }));
                              setAddMsg(`${analog.name}`);
                            } else {
                              setAddMsg(err);
                            }
                          }}
                          className="px-2 py-1 text-[11px] font-medium text-slate-700 bg-white hover:bg-slate-100 disabled:opacity-50 border border-slate-300 rounded inline-flex items-center gap-0.5 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>{isAdded ? copy.addedLabel : copy.addBtn}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <p className="text-[11px] text-slate-400 border-t border-slate-100 pt-2.5">
        {copy.disclaimer}
      </p>
    </section>
  );
};
