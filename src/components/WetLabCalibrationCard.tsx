import React, { useMemo, useState } from 'react';
import { Beaker, RefreshCw, RotateCcw, Sparkles } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V17_TRANSLATIONS } from '../i18n/v17Translations';
import { localizeCandidateName } from '../i18n/localizedDatasets';
import {
  computeWetLabCalibration,
  type WetLabMeasurement,
} from '../scientific/dmtaEngine';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';

interface WetLabCalibrationCardProps {
  evaluations: CandidateEvaluation[];
  target: ProteinTarget;
  selectedMoleculeId: string;
  onSelectMolecule: (moleculeId: string) => void;
  measurements: WetLabMeasurement[];
  onUpdateMeasurements: (next: WetLabMeasurement[]) => void;
}

export const WetLabCalibrationCard: React.FC<WetLabCalibrationCardProps> = ({
  evaluations,
  target,
  selectedMoleculeId,
  onSelectMolecule,
  measurements,
  onUpdateMeasurements,
}) => {
  const { locale } = useI18n();
  const wl = V17_TRANSLATIONS[locale].wetLab;

  const [targetMolId, setTargetMolId] = useState<string>(evaluations[0]?.moleculeId ?? '');
  const [kiInput, setKiInput] = useState<string>('');
  const [logSInput, setLogSInput] = useState<string>('');
  const [toxInput, setToxInput] = useState<string>('');

  const effectiveMolId = evaluations.some((e) => e.moleculeId === targetMolId)
    ? targetMolId
    : evaluations[0]?.moleculeId ?? '';

  const summary = useMemo(
    () => computeWetLabCalibration(evaluations, target, measurements),
    [evaluations, target, measurements]
  );

  if (evaluations.length === 0) return null;

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveMolId) return;
    const ki = kiInput.trim() ? Number(kiInput) : null;
    const logS = logSInput.trim() ? Number(logSInput) : null;
    const tox = toxInput.trim() ? Number(toxInput) : null;
    if (
      (ki === null || !Number.isFinite(ki) || ki <= 0) &&
      (logS === null || !Number.isFinite(logS)) &&
      (tox === null || !Number.isFinite(tox))
    ) {
      return;
    }

    const nextEntry: WetLabMeasurement = {
      moleculeId: effectiveMolId,
      measuredKiNm: ki !== null && Number.isFinite(ki) && ki > 0 ? ki : null,
      measuredLogS: logS !== null && Number.isFinite(logS) ? logS : null,
      measuredToxPct: tox !== null && Number.isFinite(tox) ? tox : null,
    };

    onUpdateMeasurements([
      ...measurements.filter((m) => m.moleculeId !== effectiveMolId),
      nextEntry,
    ]);
    setKiInput('');
    setLogSInput('');
    setToxInput('');
  };

  const handleLoadSample = () => {
    const first = evaluations[0];
    if (!first) return;
    onUpdateMeasurements([
      {
        moleculeId: first.moleculeId,
        measuredKiNm: 22,
        measuredLogS: Number((first.esol.logS + 0.35).toFixed(2)),
        measuredToxPct: 18,
      },
    ]);
  };

  const nextWaveCand = summary.updates.find(
    (u) => u.moleculeId === summary.nextWaveRecommendationId
  );

  return (
    <section
      aria-label={wl.title}
      data-testid="wetlab-calibration-card"
      className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="space-y-1 max-w-2xl">
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <Beaker className="w-4 h-4 text-blue-600 shrink-0" />
            <span>{wl.title}</span>
          </h2>
          <p className="text-xs text-slate-500 leading-relaxed">{wl.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="wetlab-load-demo-btn"
            onClick={handleLoadSample}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-blue-200 bg-blue-50 hover:bg-blue-100 text-xs font-medium text-blue-800 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {wl.loadDemoBtn}
          </button>
          {measurements.length > 0 && (
            <button
              type="button"
              onClick={() => onUpdateMeasurements([])}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs text-slate-600 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {wl.clearBtn}
            </button>
          )}
        </div>
      </div>

      {/* Wet-Lab Input Bar */}
      <form
        onSubmit={handleApply}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 bg-slate-50 border border-slate-200 rounded-md p-3"
      >
        <div className="lg:col-span-3">
          <select
            aria-label={wl.selectCandidate}
            value={effectiveMolId}
            onChange={(e) => setTargetMolId(e.target.value)}
            className="w-full text-xs border border-slate-200 rounded px-2.5 py-2 bg-white text-slate-800"
          >
            {evaluations.map((ev) => (
              <option key={ev.moleculeId} value={ev.moleculeId}>
                #{ev.rank} {localizeCandidateName(ev.moleculeId, ev.name, locale)}
              </option>
            ))}
          </select>
        </div>
        <div className="lg:col-span-2">
          <input
            type="number"
            step="any"
            min="0.1"
            aria-label={wl.kiPlaceholder}
            placeholder={wl.kiPlaceholder}
            value={kiInput}
            onChange={(e) => setKiInput(e.target.value)}
            className="w-full text-xs font-mono border border-slate-200 rounded px-2.5 py-2 bg-white text-slate-800"
          />
        </div>
        <div className="lg:col-span-2">
          <input
            type="number"
            step="0.01"
            aria-label={wl.logSPlaceholder}
            placeholder={wl.logSPlaceholder}
            value={logSInput}
            onChange={(e) => setLogSInput(e.target.value)}
            className="w-full text-xs font-mono border border-slate-200 rounded px-2.5 py-2 bg-white text-slate-800"
          />
        </div>
        <div className="lg:col-span-2">
          <input
            type="number"
            step="1"
            min="0"
            max="100"
            aria-label={wl.toxPlaceholder}
            placeholder={wl.toxPlaceholder}
            value={toxInput}
            onChange={(e) => setToxInput(e.target.value)}
            className="w-full text-xs font-mono border border-slate-200 rounded px-2.5 py-2 bg-white text-slate-800"
          />
        </div>
        <div className="lg:col-span-3">
          <button
            type="submit"
            data-testid="wetlab-apply-btn"
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded bg-blue-600 hover:bg-blue-700 text-xs font-medium text-white cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {wl.addMeasurementBtn}
          </button>
        </div>
      </form>

      {/* Calibration KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
          <div className="text-[11px] text-slate-500">{wl.measuredCount}</div>
          <div className="text-base font-mono font-bold tabular-nums text-slate-900 mt-0.5">
            {summary.measuredCount} / {evaluations.length}
          </div>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
          <div className="text-[11px] text-slate-500">{wl.rmseKcal}</div>
          <div className="text-base font-mono font-bold tabular-nums text-blue-700 mt-0.5">
            {summary.affinityRmseKcal !== null ? `${summary.affinityRmseKcal.toFixed(2)} kcal` : '—'}
          </div>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
          <div className="text-[11px] text-slate-500">{wl.uncertaintyDrop}</div>
          <div className="text-base font-mono font-bold tabular-nums text-emerald-700 mt-0.5">
            {summary.avgUncertaintyReductionPct > 0 ? `−${summary.avgUncertaintyReductionPct}%` : '0%'}
          </div>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
          <div className="text-[11px] text-slate-500">{wl.nextWaveLabel}</div>
          <div className="text-xs font-semibold text-slate-900 mt-1 truncate">
            {nextWaveCand
              ? localizeCandidateName(nextWaveCand.moleculeId, nextWaveCand.moleculeName, locale)
              : '—'}
          </div>
        </div>
      </div>

      {/* Posterior Calibration Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-[11px] text-slate-500">
              <th className="py-2 pr-3">{wl.colCandidate}</th>
              <th className="py-2 px-3 text-right">{wl.colPriorPost}</th>
              <th className="py-2 px-3 text-right">{wl.colSpanShift}</th>
              <th className="py-2 px-3 text-right">{wl.colResidual}</th>
              <th className="py-2 pl-3 text-right">{wl.colStatus}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {summary.updates.map((u) => {
              const isSelected = u.moleculeId === selectedMoleculeId;
              return (
                <tr
                  key={u.moleculeId}
                  onClick={() => onSelectMolecule(u.moleculeId)}
                  className={`cursor-pointer transition-colors ${
                    isSelected ? 'bg-blue-50/50' : 'hover:bg-slate-50'
                  }`}
                >
                  <td className="py-2.5 pr-3">
                    <div className="font-medium text-slate-900 flex items-center gap-1.5">
                      <span className="font-mono text-slate-500">#{u.posteriorRank}</span>
                      <span>{localizeCandidateName(u.moleculeId, u.moleculeName, locale)}</span>
                      {u.rankDelta !== 0 && (
                        <span
                          className={`text-[10px] font-mono px-1 rounded ${
                            u.rankDelta > 0
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {u.rankDelta > 0 ? `↑${u.rankDelta}` : `↓${Math.abs(u.rankDelta)}`}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                    <span className="text-slate-400">{u.priorScore.toFixed(1)}</span>
                    <span className="mx-1 text-slate-400">→</span>
                    <span className="font-semibold text-slate-900">{u.posteriorScore.toFixed(1)}</span>
                    {u.scoreShift !== 0 && (
                      <span
                        className={`ml-1.5 text-[11px] ${
                          u.scoreShift > 0 ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        ({u.scoreShift > 0 ? '+' : ''}
                        {u.scoreShift.toFixed(1)})
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap text-slate-700">
                    {u.priorUncertaintySpan.toFixed(2)} →{' '}
                    <span className="text-emerald-700 font-semibold">
                      {u.posteriorUncertaintySpan.toFixed(2)}
                    </span>{' '}
                    {u.uncertaintyReductionPct > 0 && (
                      <span className="text-[11px] text-emerald-700">
                        (−{u.uncertaintyReductionPct}%)
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                    {u.measuredAffinityKcal !== null
                      ? `${u.measuredAffinityKcal.toFixed(2)} (${u.residualKcal! >= 0 ? '+' : ''}${u.residualKcal!.toFixed(2)})`
                      : u.maxSimilarityToMeasured > 0
                        ? `Sim ${u.maxSimilarityToMeasured.toFixed(2)}`
                        : '—'}
                  </td>
                  <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                    <span
                      className={`inline-block text-[11px] font-medium px-2 py-0.5 rounded border ${
                        u.isMeasured
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : summary.measuredCount > 0
                            ? 'bg-blue-50 text-blue-800 border-blue-200'
                            : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {u.isMeasured
                        ? wl.measuredBadge
                        : summary.measuredCount > 0
                          ? wl.calibratedBadge
                          : wl.unmeasuredBadge}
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
