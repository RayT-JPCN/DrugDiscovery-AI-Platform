import React, { useMemo } from 'react';
import { HeartPulse, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V19_TRANSLATIONS } from '../i18n/v19Translations';
import {
  computeSafetyPharmacology,
  type RiskBand,
} from '../scientific/preclinicalEngine';
import type { WetLabMeasurement } from '../scientific/dmtaEngine';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';

interface SafetyPharmacologyCardProps {
  evaluation: CandidateEvaluation;
  target: ProteinTarget;
  wetLabOverride?: WetLabMeasurement | null;
}

function riskTextColor(band: RiskBand): string {
  if (band === 'LOW') return 'text-emerald-700';
  if (band === 'MODERATE') return 'text-amber-700';
  return 'text-rose-700';
}

function riskBadgeClass(band: RiskBand): string {
  if (band === 'LOW') return 'bg-emerald-50 text-emerald-800 border-emerald-200';
  if (band === 'MODERATE') return 'bg-amber-50 text-amber-800 border-amber-200';
  return 'bg-rose-50 text-rose-800 border-rose-200';
}

function riskBarClass(band: RiskBand): string {
  if (band === 'LOW') return 'bg-emerald-500';
  if (band === 'MODERATE') return 'bg-amber-500';
  return 'bg-rose-500';
}

export const SafetyPharmacologyCard: React.FC<SafetyPharmacologyCardProps> = ({
  evaluation,
  target,
  wetLabOverride,
}) => {
  const { locale } = useI18n();
  const copy = V19_TRANSLATIONS[locale].safety;

  const profile = useMemo(
    () => computeSafetyPharmacology(evaluation, target, wetLabOverride),
    [evaluation, target, wetLabOverride]
  );

  const cnsColor =
    profile.cnsPenetrationVerdict === 'HIGH'
      ? 'text-emerald-700'
      : profile.cnsPenetrationVerdict === 'MODERATE'
        ? 'text-amber-700'
        : 'text-slate-700';

  return (
    <section
      aria-label={copy.title}
      data-testid="safety-pharmacology-card"
      className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="space-y-1 max-w-3xl">
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <HeartPulse className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{copy.title}</span>
          </h2>
          <p className="text-xs text-slate-500 leading-relaxed">{copy.subtitle}</p>
        </div>
        <div className="text-xs font-mono text-slate-600 bg-slate-50 border border-slate-200 rounded px-2.5 py-1">
          {profile.moleculeName}
        </div>
      </div>

      {/* 6 Preclinical Safety KPI Tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
        <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
          <div className="text-[11px] text-slate-500">{copy.hergIc50Label}</div>
          <div className="text-base font-mono font-bold tabular-nums text-slate-900 mt-0.5">
            {profile.hergIc50Um.toFixed(1)} µM
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
          <div className="text-[11px] text-slate-500">{copy.hergMarginLabel}</div>
          <div
            className={`text-base font-mono font-bold tabular-nums mt-0.5 ${riskTextColor(profile.qtcRiskBand)}`}
          >
            {profile.hergSafetyMarginFold.toFixed(0)}×
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
          <div className="text-[11px] text-slate-500">{copy.qtcRiskLabel}</div>
          <div className={`text-sm font-semibold mt-1 ${riskTextColor(profile.qtcRiskBand)}`}>
            {copy.riskLabels[profile.qtcRiskBand]}
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
          <div className="text-[11px] text-slate-500">{copy.pgpErLabel}</div>
          <div
            className={`text-base font-mono font-bold tabular-nums mt-0.5 ${riskTextColor(profile.pgpSubstrateRisk)}`}
          >
            {profile.pgpEffluxRatio.toFixed(1)}
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
          <div className="text-[11px] text-slate-500">{copy.kpuuLabel}</div>
          <div className="text-base font-mono font-bold tabular-nums text-slate-900 mt-0.5">
            {profile.predictedKpuu.toFixed(2)}
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
          <div className="text-[11px] text-slate-500">{copy.cnsVerdictLabel}</div>
          <div className={`text-sm font-semibold mt-1 ${cnsColor}`}>
            {copy.cnsLabels[profile.cnsPenetrationVerdict]}
          </div>
        </div>
      </div>

      {/* hERG Mechanistic Flags */}
      <div className="flex flex-wrap items-center gap-2">
        {profile.hergFlags.map((flagId) => {
          const isClean = flagId === 'clean_herg_profile';
          return (
            <div
              key={flagId}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-xs ${
                isClean
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-amber-50 text-amber-900 border-amber-200'
              }`}
            >
              {isClean ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-amber-600" />
              )}
              <span>{copy.hergFlagLabels[flagId]}</span>
            </div>
          );
        })}
      </div>

      {/* 4-Isoform CYP DDI Inhibition Profile */}
      <div className="space-y-2.5 pt-1">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-slate-800">{copy.cypDdiTitle}</h3>
          <span
            className={`text-[11px] font-medium px-2 py-0.5 rounded border ${riskBadgeClass(profile.overallDdiBand)}`}
          >
            {copy.riskLabels[profile.overallDdiBand]}
          </span>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-md">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-[11px] text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2 px-3 font-medium">{copy.ddiIsoform}</th>
                <th className="py-2 px-3 font-medium w-1/2">{copy.ddiRisk}</th>
                <th className="py-2 px-3 font-medium text-right">{copy.ddiIc50}</th>
                <th className="py-2 px-3 font-medium text-right">{copy.ddiLevel}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {profile.cypDdi.map((row) => (
                <tr key={row.isoform} className="hover:bg-slate-50/60">
                  <td className="py-2 px-3 font-mono font-semibold text-slate-900">
                    {row.isoform}
                  </td>
                  <td className="py-2 px-3">
                    <div className="flex items-center gap-2.5">
                      <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${riskBarClass(row.riskBand)}`}
                          style={{ width: `${row.inhibitionRiskPct}%` }}
                        />
                      </div>
                      <span className="font-mono tabular-nums text-slate-700 w-9 text-right">
                        {row.inhibitionRiskPct}%
                      </span>
                    </div>
                  </td>
                  <td className="py-2 px-3 font-mono tabular-nums text-right text-slate-700">
                    {row.predictedIc50Um.toFixed(1)} µM
                  </td>
                  <td className="py-2 px-3 text-right">
                    <span
                      className={`inline-block text-[11px] font-medium px-2 py-0.5 rounded border ${riskBadgeClass(row.riskBand)}`}
                    >
                      {copy.riskLabels[row.riskBand]}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
