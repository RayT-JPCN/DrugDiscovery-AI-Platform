import React, { useMemo } from 'react';
import { Compass, Sparkles } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V16_TRANSLATIONS } from '../i18n/v16Translations';
import { localizeCandidateName } from '../i18n/localizedDatasets';
import { computeActiveLearningPlan } from '../scientific/advancedInference';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';

interface ActiveLearningCardProps {
  evaluations: CandidateEvaluation[];
  target: ProteinTarget;
  selectedMoleculeId: string;
  onSelectMolecule: (moleculeId: string) => void;
}

export const ActiveLearningCard: React.FC<ActiveLearningCardProps> = ({
  evaluations,
  target,
  selectedMoleculeId,
  onSelectMolecule,
}) => {
  const { locale } = useI18n();
  const al = V16_TRANSLATIONS[locale].activeLearning;

  const plan = useMemo(
    () => computeActiveLearningPlan(evaluations, target),
    [evaluations, target]
  );

  if (plan.candidates.length === 0) return null;

  const waveSet = new Set(plan.recommendedWaveIds);
  const waveNames = plan.recommendedWaveIds
    .map((id) => {
      const found = plan.candidates.find((c) => c.moleculeId === id);
      return found ? localizeCandidateName(found.moleculeId, found.moleculeName, locale) : id;
    })
    .filter(Boolean);

  return (
    <section
      aria-label={al.title}
      data-testid="active-learning-panel"
      className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="space-y-1 max-w-2xl">
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <Compass className="w-4 h-4 text-blue-600 shrink-0" />
            <span>{al.title}</span>
          </h2>
          <p className="text-xs text-slate-500 leading-relaxed">{al.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="bg-slate-50 border border-slate-200 rounded-md px-3 py-2">
            <div className="text-[11px] text-slate-500">{al.incumbentLabel}</div>
            <div className="font-mono font-bold text-slate-900 tabular-nums mt-0.5">
              {plan.incumbentScore.toFixed(1)}
            </div>
          </div>
          <div className="bg-blue-50/70 border border-blue-200 rounded-md px-3 py-2">
            <div className="text-[11px] text-blue-700">{al.uncertaintyDropLabel}</div>
            <div className="font-mono font-bold text-blue-800 tabular-nums mt-0.5">
              −{plan.expectedUncertaintyDropPct}%
            </div>
          </div>
        </div>
      </div>

      {/* Recommended Next-Wave Panel Banner */}
      <div className="bg-slate-50 border border-slate-200 rounded-md px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 text-slate-800 font-medium">
          <Sparkles className="w-3.5 h-3.5 text-blue-600 shrink-0" />
          <span>{al.waveTitle}:</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {waveNames.map((name, idx) => (
            <span
              key={idx}
              className="px-2 py-0.5 rounded bg-white border border-slate-200 font-medium text-slate-800"
            >
              {idx + 1}. {name}
            </span>
          ))}
        </div>
      </div>

      {/* Acquisition Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-[11px] text-slate-500">
              <th className="py-2 pr-3">{al.colMolecule}</th>
              <th className="py-2 px-3 text-right">{al.colScoreSigma}</th>
              <th className="py-2 px-3 text-right">{al.colEi}</th>
              <th className="py-2 px-3 text-right">{al.colUcb}</th>
              <th className="py-2 px-3 text-right">{al.colNovelty}</th>
              <th className="py-2 px-3 text-right">{al.colInfoGain}</th>
              <th className="py-2 pl-3">{al.colStrategy}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {plan.candidates.map((cand) => {
              const isSelected = cand.moleculeId === selectedMoleculeId;
              const inWave = waveSet.has(cand.moleculeId);
              const badgeClass =
                cand.action === 'EXPLOIT'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : cand.action === 'EXPLORE'
                    ? 'bg-blue-50 text-blue-800 border-blue-200'
                    : 'bg-slate-100 text-slate-600 border-slate-200';
              return (
                <tr
                  key={cand.moleculeId}
                  onClick={() => onSelectMolecule(cand.moleculeId)}
                  className={`cursor-pointer transition-colors ${
                    isSelected ? 'bg-blue-50/50' : 'hover:bg-slate-50'
                  }`}
                >
                  <td className="py-2.5 pr-3">
                    <div className="font-medium text-slate-900 flex items-center gap-1.5">
                      <span>{localizeCandidateName(cand.moleculeId, cand.moleculeName, locale)}</span>
                      {inWave && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-900 text-white">
                          Wave 1
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {al.actionHints[cand.action]}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                    {cand.compositeScore.toFixed(1)} ± {cand.predictiveSigma.toFixed(1)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-blue-700">
                    +{cand.expectedImprovement.toFixed(2)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                    {cand.ucbScore.toFixed(1)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                    {Math.round(cand.structuralNovelty * 100)}%
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                    <span className="font-semibold text-slate-900">{cand.informationGainScore}</span>
                    <span className="text-slate-400">/100</span>
                  </td>
                  <td className="py-2.5 pl-3 whitespace-nowrap">
                    <span className={`inline-block text-[11px] font-medium px-2 py-0.5 rounded border ${badgeClass}`}>
                      {al.actions[cand.action]}
                    </span>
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
