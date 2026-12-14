import React, { useMemo, useState } from 'react';
import { Shuffle, ArrowRight, Plus, Check } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V19_TRANSLATIONS } from '../i18n/v19Translations';
import { computeBioisostereHops } from '../scientific/preclinicalEngine';
import type { ProteinTarget } from '../scientific/types';

interface BioisostereHopCardProps {
  smiles: string;
  moleculeName: string;
  target: ProteinTarget;
  onInspectAnalog: (smiles: string, name: string) => void;
  onAddToWorkspace: (smiles: string, name: string) => void;
}

function formatSigned(v: number, digits = 2, suffix = ''): string {
  const prefix = v > 0 ? '+' : '';
  return `${prefix}${v.toFixed(digits)}${suffix}`;
}

export const BioisostereHopCard: React.FC<BioisostereHopCardProps> = ({
  smiles,
  moleculeName,
  target,
  onInspectAnalog,
  onAddToWorkspace,
}) => {
  const { locale } = useI18n();
  const copy = V19_TRANSLATIONS[locale].bioisostere;
  const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});

  const analysis = useMemo(
    () => computeBioisostereHops(smiles, moleculeName, target),
    [smiles, moleculeName, target]
  );

  if (!analysis || analysis.hops.length === 0) return null;

  const handleAdd = (hopId: string, hopSmiles: string, hopName: string) => {
    onAddToWorkspace(hopSmiles, hopName);
    setAddedIds((prev) => ({ ...prev, [hopId]: true }));
  };

  return (
    <section
      aria-label={copy.title}
      data-testid="bioisostere-hop-card"
      className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="space-y-1 max-w-3xl">
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <Shuffle className="w-4 h-4 text-indigo-600 shrink-0" />
            <span>{copy.title}</span>
          </h2>
          <p className="text-xs text-slate-500 leading-relaxed">{copy.subtitle}</p>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-md px-3 py-1.5 text-[11px] font-mono text-slate-700 space-x-2.5">
          <span className="font-sans font-semibold text-slate-500">{copy.parentBadge}:</span>
          <span>LogS {analysis.parentLogS.toFixed(2)}</span>
          <span>Fsp³ {analysis.parentFsp3.toFixed(2)}</span>
          <span>SA {analysis.parentSaScore.toFixed(1)}</span>
          <span>hERG {analysis.parentHergIc50Um.toFixed(1)}µM</span>
          <span>ΔG {analysis.parentDockingKcal.toFixed(2)}</span>
        </div>
      </div>

      <div className="overflow-x-auto border border-slate-200 rounded-md">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 text-[11px] text-slate-500 border-b border-slate-200">
            <tr>
              <th className="py-2.5 px-3 font-medium">{copy.colStrategy}</th>
              <th className="py-2.5 px-2.5 font-medium text-right whitespace-nowrap">
                {copy.colNovelty}
              </th>
              <th className="py-2.5 px-2.5 font-medium text-right whitespace-nowrap">
                {copy.colDeltaLogS}
              </th>
              <th className="py-2.5 px-2.5 font-medium text-right whitespace-nowrap">
                {copy.colDeltaFsp3}
              </th>
              <th className="py-2.5 px-2.5 font-medium text-right whitespace-nowrap">
                {copy.colDeltaSa}
              </th>
              <th className="py-2.5 px-2.5 font-medium text-right whitespace-nowrap">
                {copy.colDeltaHerg}
              </th>
              <th className="py-2.5 px-2.5 font-medium text-right whitespace-nowrap">
                {copy.colDeltaDdg}
              </th>
              <th className="py-2.5 px-3 font-medium text-right whitespace-nowrap">
                {copy.colActions}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {analysis.hops.map((hop, idx) => {
              const strat = copy.strategies[hop.strategyId];
              const isAdded = Boolean(addedIds[hop.id]);
              return (
                <tr key={hop.id} className="hover:bg-slate-50/70 align-top">
                  <td className="py-2.5 px-3 max-w-xs">
                    <div className="font-semibold text-slate-900">{strat.label}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                      {strat.rationale}
                    </div>
                    <div className="font-mono text-[10px] text-slate-400 truncate mt-1 max-w-[260px]">
                      {hop.smiles}
                    </div>
                  </td>
                  <td className="py-2.5 px-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                    <span className="inline-block px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200 font-semibold">
                      {hop.patentNoveltyPct}%
                    </span>
                  </td>
                  <td
                    className={`py-2.5 px-2.5 text-right font-mono tabular-nums whitespace-nowrap font-semibold ${
                      hop.deltaLogS > 0.05
                        ? 'text-emerald-700'
                        : hop.deltaLogS < -0.15
                          ? 'text-rose-700'
                          : 'text-slate-600'
                    }`}
                  >
                    {formatSigned(hop.deltaLogS, 2)}
                  </td>
                  <td
                    className={`py-2.5 px-2.5 text-right font-mono tabular-nums whitespace-nowrap font-semibold ${
                      hop.deltaFsp3 > 0.02
                        ? 'text-emerald-700'
                        : hop.deltaFsp3 < -0.02
                          ? 'text-amber-700'
                          : 'text-slate-600'
                    }`}
                  >
                    {formatSigned(hop.deltaFsp3, 2)}
                  </td>
                  <td
                    className={`py-2.5 px-2.5 text-right font-mono tabular-nums whitespace-nowrap ${
                      hop.deltaSaScore < -0.1
                        ? 'text-emerald-700 font-semibold'
                        : hop.deltaSaScore > 0.4
                          ? 'text-amber-700'
                          : 'text-slate-600'
                    }`}
                  >
                    {formatSigned(hop.deltaSaScore, 2)}
                  </td>
                  <td
                    className={`py-2.5 px-2.5 text-right font-mono tabular-nums whitespace-nowrap font-semibold ${
                      hop.deltaHergIc50Um > 0.5
                        ? 'text-emerald-700'
                        : hop.deltaHergIc50Um < -0.5
                          ? 'text-rose-700'
                          : 'text-slate-600'
                    }`}
                  >
                    {formatSigned(hop.deltaHergIc50Um, 1, ' µM')}
                  </td>
                  <td
                    className={`py-2.5 px-2.5 text-right font-mono tabular-nums whitespace-nowrap font-semibold ${
                      hop.deltaDockingKcal < -0.05
                        ? 'text-emerald-700'
                        : hop.deltaDockingKcal > 0.3
                          ? 'text-rose-700'
                          : 'text-slate-600'
                    }`}
                  >
                    {formatSigned(hop.deltaDockingKcal, 2)}
                  </td>
                  <td className="py-2.5 px-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        data-testid={`bioisostere-inspect-btn-${idx}`}
                        onClick={() => onInspectAnalog(hop.smiles, hop.name)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-medium text-slate-700 cursor-pointer"
                      >
                        <span>{copy.inspectBtn}</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        data-testid={`bioisostere-add-btn-${idx}`}
                        onClick={() => handleAdd(hop.id, hop.smiles, hop.name)}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] font-medium cursor-pointer ${
                          isAdded
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : 'bg-blue-600 border-blue-600 text-white hover:bg-blue-700'
                        }`}
                      >
                        {isAdded ? (
                          <Check className="w-3 h-3" />
                        ) : (
                          <Plus className="w-3 h-3" />
                        )}
                        <span>{copy.addBtn}</span>
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
};
