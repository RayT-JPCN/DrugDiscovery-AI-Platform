import React, { useMemo } from 'react';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V120_COPY } from '../i18n/v120Translations';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';
import { evaluateIchM7Nitrosamine, type RiskBand } from '../scientific/v120Engine';

interface IchM7NitrosamineCardProps {
  evaluation: CandidateEvaluation;
  target: ProteinTarget;
  sectionId?: string;
}

function siteRiskBadge(risk: RiskBand): { glyph: string; cls: string } {
  if (risk === 'HIGH') return { glyph: '✖', cls: 'text-rose-700 font-semibold' };
  if (risk === 'MODERATE') return { glyph: '▲', cls: 'text-amber-700 font-semibold' };
  return { glyph: '●', cls: 'text-emerald-700 font-medium' };
}

export const IchM7NitrosamineCard: React.FC<IchM7NitrosamineCardProps> = ({
  evaluation,
  target,
  sectionId = 'sec-ich-m7',
}) => {
  const { locale } = useI18n();
  const copy = V120_COPY[locale].ichM7;

  const m7 = useMemo(
    () => evaluateIchM7Nitrosamine(evaluation, target),
    [evaluation, target]
  );

  const verdictLabel =
    m7.complianceVerdict === 'STRICT_NDSRI_TESTING'
      ? `✖ ${copy.verdictStrict}`
      : m7.complianceVerdict === 'CONTROL_PLAN_REQUIRED'
        ? `▲ ${copy.verdictControl}`
        : `● ${copy.verdictLow}`;

  const verdictCls =
    m7.complianceVerdict === 'STRICT_NDSRI_TESTING'
      ? 'text-rose-700 font-bold'
      : m7.complianceVerdict === 'CONTROL_PLAN_REQUIRED'
        ? 'text-amber-700 font-bold'
        : 'text-emerald-700 font-bold';

  return (
    <section
      id={sectionId}
      data-testid="ich-m7-nitrosamine-card"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-5 scroll-mt-24"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 border-b border-slate-100 pb-3.5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-blue-700 shrink-0" />
            <h2 className="text-sm font-bold text-slate-900">{copy.title}</h2>
          </div>
          <p className="text-xs text-slate-600">{copy.subtitle}</p>
        </div>
        <div className="text-xs font-mono text-slate-500 whitespace-nowrap shrink-0">
          {m7.moleculeName} · MDD {m7.maxDailyDoseMg} mg/day
        </div>
      </div>

      {/* 4 KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiCpca}</div>
          <div
            data-testid="ich-m7-cpca-category"
            className="mt-1 text-lg font-mono font-bold tabular-nums text-slate-900"
          >
            {m7.cpcaCategory === 'NOT_APPLICABLE' ? 'N/A (TTC)' : m7.cpcaCategory.replace('_', ' ')}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 font-mono">
            Potency Score: {m7.cpcaPotencyScore} / 5
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiAi}</div>
          <div
            data-testid="ich-m7-ai-ng"
            className="mt-1 text-lg font-mono font-bold tabular-nums text-blue-800"
          >
            {m7.acceptableIntakeNgDay} <span className="text-xs font-normal text-slate-500">ng/day</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 font-mono">
            FDA/EMA 2023 CPCA / ICH M7
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiLimitPpm}</div>
          <div
            data-testid="ich-m7-limit-ppm"
            className="mt-1 text-lg font-mono font-bold tabular-nums text-slate-900"
          >
            {m7.apiLimitPpm.toFixed(2)} <span className="text-xs font-normal text-slate-500">ppm</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 font-mono">
            10% Control: {m7.tenPercentControlThresholdPpm} ppm
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiVerdict}</div>
          <div className={`mt-1 text-sm ${verdictCls}`}>{verdictLabel}</div>
          <div className="text-[11px] text-slate-500 mt-0.5 font-mono">
            Sites flagged: {m7.detectedSites.length}
          </div>
        </div>
      </div>

      {/* Detected Nitrosation / Genotoxic Sites */}
      <div className="space-y-2">
        <h3 className="text-xs font-bold text-slate-800">{copy.sitesTitle}</h3>
        {m7.detectedSites.length === 0 ? (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 px-3.5 py-3 text-xs text-emerald-800">
            ● {copy.noSitesMsg}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {m7.detectedSites.map((site) => {
              const badge = siteRiskBadge(site.nitrosationRisk);
              return (
                <div
                  key={site.motifId}
                  className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900">{site.motifName}</span>
                    <span className={`text-[11px] font-mono shrink-0 ${badge.cls}`}>
                      {badge.glyph} {site.nitrosationRisk}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">{site.mitigation}</p>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ICH M7 Class 1-5 Impurity Purge Factor Table */}
      <div className="space-y-2">
        <h3 className="text-xs font-bold text-slate-800">{copy.purgeTableTitle}</h3>
        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-600">
                <th className="py-2 px-3 font-semibold">{copy.colImpurity}</th>
                <th className="py-2 px-3 font-semibold whitespace-nowrap">{copy.colClass}</th>
                <th className="py-2 px-3 font-semibold">{copy.colOrigin}</th>
                <th className="py-2 px-3 font-semibold text-right whitespace-nowrap">{copy.colReqPurge}</th>
                <th className="py-2 px-3 font-semibold text-right whitespace-nowrap">{copy.colCalcPurge}</th>
                <th className="py-2 px-3 font-semibold whitespace-nowrap">{copy.colControlOpt}</th>
                <th className="py-2 px-3 font-semibold whitespace-nowrap">{copy.colStatus}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {m7.purgeTable.map((row) => {
                const statusCls =
                  row.status === 'ACTION_REQUIRED'
                    ? 'text-rose-700 font-semibold'
                    : row.status === 'MONITOR'
                      ? 'text-amber-700 font-semibold'
                      : 'text-emerald-700 font-medium';
                const statusGlyph =
                  row.status === 'ACTION_REQUIRED' ? '✖' : row.status === 'MONITOR' ? '▲' : '●';
                return (
                  <tr key={row.impurityName} className="hover:bg-slate-50/70">
                    <td className="py-2 px-3 font-medium text-slate-900">{row.impurityName}</td>
                    <td className="py-2 px-3 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                      {row.ichClass}
                    </td>
                    <td className="py-2 px-3 text-[11px] text-slate-600">{row.origin}</td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {row.requiredPurgeFactor.toLocaleString()}×
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {row.calculatedPurgeFactor.toLocaleString()}×
                    </td>
                    <td className="py-2 px-3 text-[11px] font-mono text-slate-700 whitespace-nowrap">
                      {row.controlOption}
                    </td>
                    <td className={`py-2 px-3 text-[11px] whitespace-nowrap ${statusCls}`}>
                      {statusGlyph} {row.status.replace('_', ' ')}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* CMC Control Checklist */}
      <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-1.5">
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
          <ShieldCheck className="w-3.5 h-3.5 text-blue-700" />
          <span>{copy.controlsTitle}</span>
        </div>
        <ul className="space-y-1 text-xs text-slate-700 list-disc pl-4">
          {m7.cmcControls.map((ctrl, idx) => (
            <li key={idx}>{ctrl}</li>
          ))}
        </ul>
      </div>
    </section>
  );
};
