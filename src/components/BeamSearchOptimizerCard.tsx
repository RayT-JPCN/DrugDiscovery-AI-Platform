import React, { useMemo } from 'react';
import { ArrowRight, GitBranch, Plus, Search } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V16_TRANSLATIONS } from '../i18n/v16Translations';
import { SCIENTIFIC_RAG_CORPUS } from '../scientific/datasets';
import { runBeamSearchOptimization } from '../scientific/advancedInference';
import type { ProteinTarget } from '../scientific/types';

interface BeamSearchOptimizerCardProps {
  parentSmiles: string;
  parentName: string;
  activeTarget: ProteinTarget;
  onInspectAnalog: (smiles: string, name: string) => void;
  onAddToWorkspace: (smiles: string, name: string) => void;
}

export const BeamSearchOptimizerCard: React.FC<BeamSearchOptimizerCardProps> = ({
  parentSmiles,
  parentName,
  activeTarget,
  onInspectAnalog,
  onAddToWorkspace,
}) => {
  const { locale } = useI18n();
  const bs = V16_TRANSLATIONS[locale].beamSearch;

  const result = useMemo(
    () =>
      runBeamSearchOptimization(
        parentSmiles,
        parentName,
        activeTarget,
        SCIENTIFIC_RAG_CORPUS,
        3
      ),
    [parentSmiles, parentName, activeTarget]
  );

  if (!result) return null;

  return (
    <section
      aria-label={bs.title}
      data-testid="beam-search-optimizer"
      className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="space-y-1 max-w-2xl">
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-blue-600 shrink-0" />
            <span>{bs.title}</span>
          </h2>
          <p className="text-xs text-slate-500 leading-relaxed">{bs.subtitle}</p>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <div className="bg-slate-50 border border-slate-200 rounded-md px-3 py-1.5">
            <span className="text-slate-500">{bs.beamWidthLabel}: </span>
            <span className="font-mono font-semibold text-slate-900">{result.beamWidth}</span>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-md px-3 py-1.5">
            <span className="text-slate-500">{bs.exploredLabel}: </span>
            <span className="font-mono font-semibold text-blue-700">{result.exploredNodes}</span>
          </div>
        </div>
      </div>

      {result.trajectories.length === 0 ? (
        <p className="text-xs text-slate-500 py-2">{bs.emptyNote}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] text-slate-500">
                <th className="py-2 pr-3">{bs.pathLabel}</th>
                <th className="py-2 px-2.5 text-right">{bs.deltaScore}</th>
                <th className="py-2 px-2.5 text-right">{bs.deltaLogS}</th>
                <th className="py-2 px-2.5 text-right">{bs.deltaTox}</th>
                <th className="py-2 px-2.5 text-right">{bs.deltaDock}</th>
                <th className="py-2 px-2.5 text-right">{bs.deltaIpTm}</th>
                <th className="py-2 pl-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {result.trajectories.map((traj) => {
                const g1Label = bs.transforms[traj.gen1TransformId];
                const g2Label = bs.transforms[traj.gen2TransformId];
                const shortName = `${parentName} [${g1Label} → ${g2Label}]`;
                return (
                  <tr key={traj.id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3">
                      <div className="flex flex-wrap items-center gap-1.5 font-medium text-slate-900">
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px]">
                          Gen 1: {g1Label}
                        </span>
                        <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" />
                        <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200 text-[11px]">
                          Gen 2: {g2Label}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-slate-400 mt-1 truncate max-w-md">
                        MW {traj.gen2Mw.toFixed(1)} · QED {traj.gen2Qed.toFixed(2)} · Score{' '}
                        {result.parentScore.toFixed(1)} → {traj.gen1Score.toFixed(1)} →{' '}
                        <span className="text-slate-700 font-semibold">{traj.gen2Score.toFixed(1)}</span>
                      </div>
                    </td>
                    <td
                      className={`py-2.5 px-2.5 text-right font-mono font-semibold tabular-nums ${
                        traj.deltaScore > 0
                          ? 'text-emerald-700'
                          : traj.deltaScore < 0
                            ? 'text-rose-700'
                            : 'text-slate-600'
                      }`}
                    >
                      {traj.deltaScore >= 0 ? '+' : ''}
                      {traj.deltaScore.toFixed(1)}
                    </td>
                    <td
                      className={`py-2.5 px-2.5 text-right font-mono tabular-nums ${
                        traj.deltaLogS > 0.05
                          ? 'text-emerald-700'
                          : traj.deltaLogS < -0.05
                            ? 'text-rose-700'
                            : 'text-slate-600'
                      }`}
                    >
                      {traj.deltaLogS >= 0 ? '+' : ''}
                      {traj.deltaLogS.toFixed(2)}
                    </td>
                    <td
                      className={`py-2.5 px-2.5 text-right font-mono tabular-nums ${
                        traj.deltaToxRisk < -0.005
                          ? 'text-emerald-700'
                          : traj.deltaToxRisk > 0.005
                            ? 'text-rose-700'
                            : 'text-slate-600'
                      }`}
                    >
                      {traj.deltaToxRisk >= 0 ? '+' : ''}
                      {(traj.deltaToxRisk * 100).toFixed(1)}%
                    </td>
                    <td
                      className={`py-2.5 px-2.5 text-right font-mono tabular-nums ${
                        traj.deltaDockingKcal < -0.05
                          ? 'text-emerald-700'
                          : traj.deltaDockingKcal > 0.05
                            ? 'text-rose-700'
                            : 'text-slate-600'
                      }`}
                    >
                      {traj.deltaDockingKcal >= 0 ? '+' : ''}
                      {traj.deltaDockingKcal.toFixed(2)}
                    </td>
                    <td
                      className={`py-2.5 px-2.5 text-right font-mono tabular-nums ${
                        traj.deltaIpTm > 0.005
                          ? 'text-emerald-700'
                          : traj.deltaIpTm < -0.005
                            ? 'text-rose-700'
                            : 'text-slate-600'
                      }`}
                    >
                      {traj.deltaIpTm >= 0 ? '+' : ''}
                      {traj.deltaIpTm.toFixed(3)}
                    </td>
                    <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onInspectAnalog(traj.gen2Smiles, shortName)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-medium text-slate-700 cursor-pointer"
                        >
                          <Search className="w-3 h-3" />
                          {bs.inspectBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() => onAddToWorkspace(traj.gen2Smiles, shortName)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-blue-600 hover:bg-blue-700 text-[11px] font-medium text-white cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          {bs.addBtn}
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
    </section>
  );
};
