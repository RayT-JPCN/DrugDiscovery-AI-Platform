import React, { useMemo } from 'react';
import { Activity, CheckCircle2, Flame, FlaskConical, ShieldAlert, TrendingDown } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V111_COPY } from '../i18n/v111Translations';
import { localizeCandidateName } from '../i18n/localizedDatasets';
import {
  computeHumanDoseAndTi,
  type ClinicalFeasibilityVerdict,
  type HumanDoseAssessment,
} from '../scientific/clinicalDoseAndSketcher';
import type { WetLabMeasurement } from '../scientific/dmtaEngine';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';

interface HumanDoseCardProps {
  evaluations: CandidateEvaluation[];
  target: ProteinTarget;
  wetLabMeasurements: WetLabMeasurement[];
  selectedMoleculeId: string;
  onSelectMolecule: (moleculeId: string) => void;
}

export const HumanDoseCard: React.FC<HumanDoseCardProps> = ({
  evaluations,
  target,
  wetLabMeasurements,
  selectedMoleculeId,
  onSelectMolecule,
}) => {
  const { locale } = useI18n();
  const copy = V111_COPY[locale].humanDose;

  const scopedEvaluations = useMemo(() => {
    if (evaluations.length <= 20) return evaluations;
    const top20 = evaluations.slice(0, 20);
    if (top20.some((e) => e.moleculeId === selectedMoleculeId)) return top20;
    const picked = evaluations.find((e) => e.moleculeId === selectedMoleculeId);
    return picked ? [...top20, picked] : top20;
  }, [evaluations, selectedMoleculeId]);

  const assessments = useMemo<HumanDoseAssessment[]>(() => {
    return scopedEvaluations.map((ev) => {
      const wet = wetLabMeasurements.find((m) => m.moleculeId === ev.moleculeId) ?? null;
      return computeHumanDoseAndTi(ev, target, wet);
    });
  }, [scopedEvaluations, target, wetLabMeasurements]);

  const active = useMemo(() => {
    return assessments.find((a) => a.moleculeId === selectedMoleculeId) ?? assessments[0] ?? null;
  }, [assessments, selectedMoleculeId]);

  if (!active) return null;

  const verdictLabel = (v: ClinicalFeasibilityVerdict): string => {
    if (v === 'CLINICAL_READY') return copy.verdictReady;
    if (v === 'DOSE_OPTIMIZE') return copy.verdictOptimize;
    return copy.verdictRisk;
  };

  const verdictClass = (v: ClinicalFeasibilityVerdict): string => {
    if (v === 'CLINICAL_READY') return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    if (v === 'DOSE_OPTIMIZE') return 'bg-amber-50 text-amber-800 border-amber-200';
    return 'bg-rose-50 text-rose-800 border-rose-200';
  };

  const leverLabel = (id: 'potency' | 'clearance' | 'bioavailability'): string => {
    if (id === 'potency') return copy.leverPotency;
    if (id === 'clearance') return copy.leverClearance;
    return copy.leverBioavail;
  };

  const activeLocName = localizeCandidateName(active.moleculeId, active.moleculeName, locale);

  return (
    <section
      data-testid="human-dose-card"
      aria-label={copy.title}
      className="bg-white border border-slate-200 rounded-lg p-5 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Activity className="w-4 h-4 text-teal-700" />
            <h2 className="text-base font-semibold text-slate-900">{copy.title}</h2>
            <span className="text-xs font-mono text-slate-500">· {activeLocName}</span>
            {active.isWetLabCalibrated && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded bg-teal-50 text-teal-800 border border-teal-200">
                <FlaskConical className="w-3 h-3" />
                {copy.calibratedBadge}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500">{copy.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-mono font-semibold rounded bg-slate-100 text-slate-800 border border-slate-200">
            {copy.regimenLabel}: {active.regimenRecommendation}
          </span>
          <span
            data-testid="human-dose-verdict"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded border ${verdictClass(
              active.feasibilityVerdict
            )}`}
          >
            {active.feasibilityVerdict === 'CLINICAL_READY' ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : active.feasibilityVerdict === 'DOSE_OPTIMIZE' ? (
              <Flame className="w-3.5 h-3.5" />
            ) : (
              <ShieldAlert className="w-3.5 h-3.5" />
            )}
            {verdictLabel(active.feasibilityVerdict)}
          </span>
        </div>
      </div>

      {/* 4 Primary FIH Clinical KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.qdDoseLabel}</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span
              data-testid="human-dose-qd-value"
              className="text-2xl font-mono font-bold tabular-nums text-slate-900"
            >
              {active.predictedDailyDoseQdMg.toFixed(1)}
            </span>
            <span className="text-xs text-slate-500 font-mono">mg/day</span>
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.bidDoseLabel}</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-mono font-bold tabular-nums text-slate-900">
              {active.predictedDailyDoseBidMg.toFixed(1)}
            </span>
            <span className="text-xs text-slate-500 font-mono">mg/day</span>
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.fihStartLabel}</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-mono font-bold tabular-nums text-teal-800">
              {active.fihStartingDoseMg.toFixed(1)}
            </span>
            <span className="text-xs text-slate-500 font-mono">mg</span>
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.tiLabel}</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span
              data-testid="human-dose-ti-value"
              className={`text-2xl font-mono font-bold tabular-nums ${
                active.therapeuticIndexFold >= 30
                  ? 'text-emerald-700'
                  : active.therapeuticIndexFold >= 10
                    ? 'text-amber-700'
                    : 'text-rose-700'
              }`}
            >
              {active.therapeuticIndexFold.toFixed(1)}×
            </span>
            <span className="text-[11px] text-slate-500 font-mono">
              hERG {active.hergIc50Um.toFixed(1)} μM
            </span>
          </div>
        </div>
      </div>

      {/* Secondary Mechanistic PK Parameters Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
        <div className="border border-slate-200 rounded px-3 py-2">
          <div className="text-[10px] text-slate-500">{copy.clHumanLabel}</div>
          <div className="font-mono font-semibold tabular-nums text-slate-900 mt-0.5">
            {active.clHumanMlMinKg.toFixed(2)} mL/min/kg
          </div>
        </div>
        <div className="border border-slate-200 rounded px-3 py-2">
          <div className="text-[10px] text-slate-500">{copy.fuPlasmaLabel}</div>
          <div className="font-mono font-semibold tabular-nums text-slate-900 mt-0.5">
            {(active.fuPlasma * 100).toFixed(1)}%
          </div>
        </div>
        <div className="border border-slate-200 rounded px-3 py-2">
          <div className="text-[10px] text-slate-500">{copy.bioavailLabel}</div>
          <div className="font-mono font-semibold tabular-nums text-slate-900 mt-0.5">
            {active.oralBioavailabilityPct.toFixed(1)}%
          </div>
        </div>
        <div className="border border-slate-200 rounded px-3 py-2">
          <div className="text-[10px] text-slate-500">{copy.halfLifeLabel}</div>
          <div className="font-mono font-semibold tabular-nums text-slate-900 mt-0.5">
            {active.predictedHalfLifeH.toFixed(1)} h
          </div>
        </div>
        <div className="border border-slate-200 rounded px-3 py-2">
          <div className="text-[10px] text-slate-500">{copy.ic90Label}</div>
          <div className="font-mono font-semibold tabular-nums text-slate-900 mt-0.5">
            {active.ic90FreeNm.toFixed(1)} nM
          </div>
        </div>
        <div className="border border-slate-200 rounded px-3 py-2">
          <div className="text-[10px] text-slate-500">{copy.cmaxFreeLabel}</div>
          <div className="font-mono font-semibold tabular-nums text-slate-900 mt-0.5">
            {active.predictedCmaxFreeNm.toFixed(1)} nM
          </div>
        </div>
      </div>

      {/* Bottom Split: Sensitivity Levers + Batch Comparison Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start pt-1">
        {/* Left: 3 Dose-Reduction Sensitivity Levers */}
        <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
            <TrendingDown className="w-3.5 h-3.5 text-teal-700" />
            <span>{copy.sensitivityTitle}</span>
          </div>

          <div className="space-y-3">
            {active.sensitivityLevers.map((lever) => {
              const barPct = Math.max(
                10,
                Math.min(
                  100,
                  Math.round(
                    (lever.projectedQdDoseMg / Math.max(1, active.predictedDailyDoseQdMg)) * 100
                  )
                )
              );
              return (
                <div key={lever.id} className="space-y-1">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-700">{leverLabel(lever.id)}</span>
                    <span className="font-mono tabular-nums text-slate-900 font-semibold">
                      {lever.projectedQdDoseMg.toFixed(1)} mg/d
                      <span className="ml-1.5 text-emerald-700 font-semibold">
                        (-{lever.reductionPct}%)
                      </span>
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-teal-600 rounded-full transition-all"
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Batch Translation Comparison Table */}
        <div className="lg:col-span-7 overflow-x-auto max-h-[380px] overflow-y-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 z-10">
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500">
                <th className="py-2 px-3">{copy.matrixHeaderMol}</th>
                <th className="py-2 px-3 text-right">{copy.matrixHeaderQd}</th>
                <th className="py-2 px-3 text-right">{copy.matrixHeaderTi}</th>
                <th className="py-2 px-3">{copy.matrixHeaderVerdict}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {assessments.map((row) => {
                const isSelected = row.moleculeId === active.moleculeId;
                const rowLocName = localizeCandidateName(row.moleculeId, row.moleculeName, locale);
                return (
                  <tr
                    key={row.moleculeId}
                    onClick={() => onSelectMolecule(row.moleculeId)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-teal-50/60' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-2 px-3 font-medium text-slate-900">
                      <span>{rowLocName}</span>
                      <span className="ml-1.5 text-[10px] font-mono text-slate-400">
                        {row.regimenRecommendation}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {row.predictedDailyDoseQdMg.toFixed(1)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums">
                      <span
                        className={
                          row.therapeuticIndexFold >= 30
                            ? 'text-emerald-700 font-semibold'
                            : row.therapeuticIndexFold >= 10
                              ? 'text-amber-700 font-semibold'
                              : 'text-rose-700 font-semibold'
                        }
                      >
                        {row.therapeuticIndexFold.toFixed(1)}×
                      </span>
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      <span
                        className={`inline-flex px-2 py-0.5 text-[10px] font-semibold rounded border ${verdictClass(
                          row.feasibilityVerdict
                        )}`}
                      >
                        {verdictLabel(row.feasibilityVerdict)}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <p className="text-[11px] text-slate-500 border-t border-slate-100 pt-3">{copy.disclaimer}</p>
    </section>
  );
};
