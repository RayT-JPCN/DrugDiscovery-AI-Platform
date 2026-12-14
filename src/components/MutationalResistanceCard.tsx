import React, { useMemo, useState } from 'react';
import { Dna, ShieldCheck } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V16_TRANSLATIONS } from '../i18n/v16Translations';
import { localizeCandidateName } from '../i18n/localizedDatasets';
import { computeMutationalResistance } from '../scientific/advancedInference';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';

interface MutationalResistanceCardProps {
  evaluations: CandidateEvaluation[];
  target: ProteinTarget;
  selectedMoleculeId: string;
  onSelectMolecule: (moleculeId: string) => void;
}

export const MutationalResistanceCard: React.FC<MutationalResistanceCardProps> = ({
  evaluations,
  target,
  selectedMoleculeId,
  onSelectMolecule,
}) => {
  const { locale } = useI18n();
  const mt = V16_TRANSLATIONS[locale].mutational;

  const profile = useMemo(
    () => computeMutationalResistance(evaluations, target),
    [evaluations, target]
  );

  const [activeMutationId, setActiveMutationId] = useState<string>('');
  const selectedMutation = useMemo(
    () =>
      profile.mutations.find((m) => m.mutationId === activeMutationId) ??
      profile.mutations[0] ??
      null,
    [profile.mutations, activeMutationId]
  );

  if (profile.candidates.length === 0 || !selectedMutation) return null;

  const bestCandidate = profile.candidates.find(
    (c) => c.moleculeId === profile.mostResilientMoleculeId
  );

  return (
    <section
      aria-label={mt.title}
      data-testid="mutational-resistance-panel"
      className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="space-y-1 max-w-2xl">
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <Dna className="w-4 h-4 text-blue-600 shrink-0" />
            <span>{mt.title}</span>
          </h2>
          <p className="text-xs text-slate-500 leading-relaxed">{mt.subtitle}</p>
        </div>

        {bestCandidate && (
          <div className="bg-emerald-50/80 border border-emerald-200 rounded-md px-3 py-2 text-xs">
            <div className="text-[11px] text-emerald-700 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{mt.mostResilient}</span>
            </div>
            <div className="font-semibold text-emerald-900 mt-0.5">
              {localizeCandidateName(bestCandidate.moleculeId, bestCandidate.moleculeName, locale)}{' '}
              <span className="font-mono text-emerald-700">({bestCandidate.robustnessScore}/100)</span>
            </div>
          </div>
        )}
      </div>

      {/* Hotspot Mutation Selector & Biophysical Context */}
      <div className="bg-slate-50 border border-slate-200 rounded-md p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-medium text-slate-500 mr-1">
            {mt.selectMutation}:
          </span>
          {profile.mutations.map((mut) => {
            const active = mut.mutationId === selectedMutation.mutationId;
            return (
              <button
                key={mut.mutationId}
                type="button"
                onClick={() => setActiveMutationId(mut.mutationId)}
                className={`px-2.5 py-1 rounded text-xs font-mono font-medium border transition-colors cursor-pointer ${
                  active
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                }`}
              >
                {mut.label}
              </button>
            );
          })}
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">
          {selectedMutation.clinicalContext[locale]}
        </p>
      </div>

      {/* Candidate x Mutation Matrix */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-[11px] text-slate-500">
              <th className="py-2 pr-3">{mt.colCandidate}</th>
              <th className="py-2 px-3 text-right">{mt.colWt}</th>
              {profile.mutations.map((mut) => (
                <th
                  key={mut.mutationId}
                  className={`py-2 px-3 text-right font-mono ${
                    mut.mutationId === selectedMutation.mutationId ? 'text-blue-700 font-semibold' : ''
                  }`}
                >
                  {mut.label.split(' ')[0]}
                </th>
              ))}
              <th className="py-2 pl-3 text-right">{mt.colRobustness}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {profile.candidates.map((cand) => {
              const isSelected = cand.moleculeId === selectedMoleculeId;
              return (
                <tr
                  key={cand.moleculeId}
                  onClick={() => onSelectMolecule(cand.moleculeId)}
                  className={`cursor-pointer transition-colors ${
                    isSelected ? 'bg-blue-50/50' : 'hover:bg-slate-50'
                  }`}
                >
                  <td className="py-2.5 pr-3 font-medium text-slate-900">
                    {localizeCandidateName(cand.moleculeId, cand.moleculeName, locale)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                    {cand.wtAffinityKcal.toFixed(2)}
                  </td>
                  {cand.cells.map((cell) => {
                    const tone =
                      cell.status === 'RESILIENT'
                        ? 'bg-emerald-50/80 text-emerald-800 border-emerald-200'
                        : cell.status === 'MODERATE_SHIFT'
                          ? 'bg-amber-50/80 text-amber-800 border-amber-200'
                          : 'bg-rose-50/80 text-rose-800 border-rose-200';
                    const isFocused = cell.mutationId === selectedMutation.mutationId;
                    return (
                      <td
                        key={cell.mutationId}
                        className={`py-2 px-2.5 text-right ${isFocused ? 'bg-blue-50/30' : ''}`}
                      >
                        <div className={`inline-flex flex-col items-end px-2 py-1 rounded border ${tone}`}>
                          <span className="font-mono font-semibold tabular-nums text-[11px]">
                            {cell.deltaDeltaGKcal >= 0 ? '+' : ''}
                            {cell.deltaDeltaGKcal.toFixed(2)} kcal
                          </span>
                          <span className="font-mono text-[10px] opacity-85 tabular-nums">
                            {cell.kiFoldChange.toFixed(1)}
                            {mt.foldSuffix} · ΔipTM {cell.deltaIpTm.toFixed(2)}
                          </span>
                        </div>
                      </td>
                    );
                  })}
                  <td className="py-2.5 pl-3 text-right font-mono font-bold tabular-nums text-slate-900">
                    {cand.robustnessScore}/100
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
