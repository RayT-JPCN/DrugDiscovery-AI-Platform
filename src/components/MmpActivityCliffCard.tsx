import React, { useMemo } from 'react';
import { GitCompareArrows } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V18_TRANSLATIONS } from '../i18n/v18Translations';
import { localizeCandidateName } from '../i18n/localizedDatasets';
import { computeMmpActivityCliffs } from '../scientific/medicinalChemistry';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';

interface MmpActivityCliffCardProps {
  evaluations: CandidateEvaluation[];
  target: ProteinTarget;
  onSelectMolecule: (moleculeId: string) => void;
}

export const MmpActivityCliffCard: React.FC<MmpActivityCliffCardProps> = ({
  evaluations,
  target,
  onSelectMolecule,
}) => {
  const { locale } = useI18n();
  const copy = V18_TRANSLATIONS[locale].mmp;

  const summary = useMemo(
    () => computeMmpActivityCliffs(evaluations, target),
    [evaluations, target]
  );

  return (
    <section
      aria-label={copy.title}
      data-testid="mmp-activity-cliff-card"
      className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
    >
      <div className="space-y-1 border-b border-slate-100 pb-4">
        <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
          <GitCompareArrows className="w-4 h-4 text-blue-600 shrink-0" />
          <span>{copy.title}</span>
        </h2>
        <p className="text-xs text-slate-500 leading-relaxed">{copy.subtitle}</p>
      </div>

      {summary.pairs.length === 0 ? (
        <div className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded p-4">
          {copy.emptyNote}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
              <div className="text-[11px] text-slate-500">{copy.cliffCountLabel}</div>
              <div className="text-base font-mono font-bold tabular-nums text-rose-700 mt-0.5">
                {summary.cliffCount} / {summary.pairs.length}
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
              <div className="text-[11px] text-slate-500">{copy.maxSaliLabel}</div>
              <div className="text-base font-mono font-bold tabular-nums text-blue-700 mt-0.5">
                {summary.maxSali.toFixed(1)}
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
              <div className="text-[11px] text-slate-500">{copy.topCliffLabel}</div>
              <div className="text-xs font-semibold text-slate-900 mt-1 truncate">
                {summary.topCliffPair
                  ? `${localizeCandidateName(summary.topCliffPair.molAId, summary.topCliffPair.molAName, locale).split(' ')[0]} → ${localizeCandidateName(summary.topCliffPair.molBId, summary.topCliffPair.molBName, locale).split(' ')[0]}`
                  : '—'}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500">
                  <th className="py-2 pr-3">{copy.colPair}</th>
                  <th className="py-2 px-2 text-right">{copy.colSim}</th>
                  <th className="py-2 px-3">{copy.colTransform}</th>
                  <th className="py-2 px-3 text-right">{copy.colDeltas}</th>
                  <th className="py-2 px-2 text-right">{copy.colSali}</th>
                  <th className="py-2 pl-2 text-right">{copy.colClass}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {summary.pairs.map((p) => {
                  const nameA = localizeCandidateName(p.molAId, p.molAName, locale).split(' ')[0];
                  const nameB = localizeCandidateName(p.molBId, p.molBName, locale).split(' ')[0];
                  const badgeStyle =
                    p.category === 'ACTIVITY_CLIFF'
                      ? 'bg-rose-50 text-rose-800 border-rose-200'
                      : p.category === 'SMOOTH_SAR'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : 'bg-slate-100 text-slate-700 border-slate-200';
                  return (
                    <tr
                      key={p.pairId}
                      onClick={() => onSelectMolecule(p.molBId)}
                      className="hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 pr-3 font-medium text-slate-900 whitespace-nowrap">
                        {nameA} <span className="text-slate-400">→</span> {nameB}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-700">
                        {p.tanimoto.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">
                        {p.transformHint}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        <span className={p.deltaScore >= 0 ? 'text-emerald-700' : 'text-rose-700'}>
                          {p.deltaScore >= 0 ? '+' : ''}
                          {p.deltaScore.toFixed(1)}
                        </span>
                        <span className="text-slate-300 mx-1">/</span>
                        <span className={p.deltaAffinityKcal <= 0 ? 'text-blue-700' : 'text-amber-700'}>
                          {p.deltaAffinityKcal >= 0 ? '+' : ''}
                          {p.deltaAffinityKcal.toFixed(2)}
                        </span>
                        <span className="text-slate-300 mx-1">/</span>
                        <span className="text-slate-600">
                          {p.deltaLogS >= 0 ? '+' : ''}
                          {p.deltaLogS.toFixed(2)}
                        </span>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono font-semibold tabular-nums text-slate-900">
                        {p.saliIndex.toFixed(1)}
                      </td>
                      <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                        <span className={`inline-block text-[11px] font-medium px-2 py-0.5 rounded border ${badgeStyle}`}>
                          {copy.categories[p.category]}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
};
