import React, { useMemo } from 'react';
import { Activity, Dna, ShieldAlert } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V118_COPY } from '../i18n/v118Translations';
import type { ProteinTarget } from '../scientific/types';
import {
  evaluateOnTargetSafetyProfile,
  type OnTargetRiskTier,
} from '../scientific/v118Engine';

interface OnTargetSafetyCardProps {
  target: ProteinTarget;
}

function riskBadgeClass(tier: OnTargetRiskTier): string {
  if (tier === 'HIGH') return 'bg-rose-50 text-rose-800 border-rose-200';
  if (tier === 'MODERATE') return 'bg-amber-50 text-amber-800 border-amber-200';
  return 'bg-emerald-50 text-emerald-800 border-emerald-200';
}

function heatbarColor(tier: OnTargetRiskTier, score: number): string {
  if (tier === 'HIGH') return 'bg-rose-500';
  if (tier === 'MODERATE' || score >= 65) return 'bg-amber-500';
  return 'bg-teal-500';
}

export const OnTargetSafetyCard: React.FC<OnTargetSafetyCardProps> = ({ target }) => {
  const { locale } = useI18n();
  const copy = V118_COPY[locale].onTargetSafety;

  const report = useMemo(() => evaluateOnTargetSafetyProfile(target), [target]);

  return (
    <section
      id="sec-ontarget-safety"
      data-testid="ontarget-safety-card"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 scroll-mt-24"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Dna className="w-4 h-4 text-teal-700 shrink-0" />
            <h3 className="text-sm font-bold text-slate-900">{copy.title}</h3>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">{copy.subtitle}</p>
        </div>
        <span
          className={`px-2.5 py-1 text-[11px] font-mono font-bold rounded border self-start whitespace-nowrap ${riskBadgeClass(
            report.overallOnTargetRisk
          )}`}
        >
          {report.targetSymbol} · {report.overallOnTargetRisk}
        </span>
      </div>

      {/* 3 Human Genetics & Risk KPI Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
          <div className="text-[11px] text-slate-500 font-medium">{copy.kpiGenetics}</div>
          <div className="mt-1 text-sm font-bold text-slate-900">{report.gwasEvidenceTier}</div>
          <div className="text-[11px] font-mono text-teal-700 mt-0.5">
            Genetic Support: {report.geneticSupportScore}/100
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
          <div className="text-[11px] text-slate-500 font-medium">{copy.kpiPli}</div>
          <div className="mt-1 text-lg font-mono font-bold tabular-nums text-slate-900">
            pLI = {report.pliScore.toFixed(2)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {report.pliScore >= 0.9
              ? 'Highly LoF-intolerant essential gene'
              : report.pliScore >= 0.5
                ? 'Moderate evolutionary constraint'
                : 'Low human LoF constraint / exogenous'}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
          <div className="text-[11px] text-slate-500 font-medium">{copy.kpiOverallRisk}</div>
          <div className="mt-1 flex items-center gap-2">
            <span
              className={`px-2 py-0.5 rounded border text-xs font-mono font-bold ${riskBadgeClass(
                report.overallOnTargetRisk
              )}`}
            >
              {report.overallOnTargetRisk}
            </span>
          </div>
          <div className="text-[11px] text-slate-600 mt-1 line-clamp-2">
            {report.preIndSummary}
          </div>
        </div>
      </div>

      {/* 8-Organ GTEx-Style Expression Atlas */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
          <Activity className="w-3.5 h-3.5 text-teal-700" />
          <h4>{copy.organAtlasTitle}</h4>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {report.organExpression.map((item) => (
            <div
              key={item.organ}
              data-testid={`organ-row-${item.organ.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
              className="rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2.5 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-900">{item.organ}</span>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono tabular-nums text-[11px] text-slate-700">
                    {item.expressionScore} TPM*
                  </span>
                  <span
                    className={`px-1.5 py-0.5 text-[10px] font-mono font-semibold rounded border ${riskBadgeClass(
                      item.safetyFlag
                    )}`}
                  >
                    {item.safetyFlag}
                  </span>
                </div>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${heatbarColor(
                    item.safetyFlag,
                    item.expressionScore
                  )}`}
                  style={{ width: `${Math.max(4, Math.min(100, item.expressionScore))}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-600 leading-snug">{item.clinicalNote}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Mechanism-Based Adverse Events & Clinical Monitoring Table */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
          <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
          <h4>{copy.liabilitiesTitle}</h4>
        </div>
        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-600">
                <th className="py-2 px-3 font-semibold whitespace-nowrap">{copy.colOrgan}</th>
                <th className="py-2 px-3 font-semibold">{copy.colEvent}</th>
                <th className="py-2 px-3 font-semibold whitespace-nowrap">{copy.colSeverity}</th>
                <th className="py-2 px-3 font-semibold">{copy.colMonitoring}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {report.mechanismLiabilities.map((liab, idx) => (
                <tr key={idx} className="hover:bg-slate-50/70">
                  <td className="py-2 px-3 font-semibold text-slate-900 whitespace-nowrap">
                    {liab.organ}
                  </td>
                  <td className="py-2 px-3 text-slate-700">{liab.adverseEvent}</td>
                  <td className="py-2 px-3 whitespace-nowrap">
                    <span
                      className={`px-1.5 py-0.5 rounded border text-[10px] font-mono font-semibold ${riskBadgeClass(
                        liab.severity
                      )}`}
                    >
                      {liab.severity}
                    </span>
                  </td>
                  <td className="py-2 px-3 text-slate-600">{liab.biomarkerMonitoring}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
