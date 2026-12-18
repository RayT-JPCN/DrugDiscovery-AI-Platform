import React, { useMemo } from 'react';
import { Globe2 } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V122_COPY } from '../i18n/v122Translations';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';
import { evaluateGlobalRegulatoryAndLandscape } from '../scientific/v122Engine';
import { localizePathwayRationale, localizeRegulatoryPillars } from '../scientific/v123Engine';

interface GlobalRegulatoryCardProps {
  evaluation: CandidateEvaluation;
  target: ProteinTarget;
  sectionId?: string;
}

export const GlobalRegulatoryCard: React.FC<GlobalRegulatoryCardProps> = ({
  evaluation,
  target,
  sectionId,
}) => {
  const { locale } = useI18n();
  const copy = V122_COPY[locale].regulatory;

  const reg = useMemo(
    () => evaluateGlobalRegulatoryAndLandscape(evaluation, target),
    [evaluation, target]
  );

  const highCount = reg.pathways.filter((p) => p.eligibility === 'HIGH').length;

  const positioningLabel =
    reg.positioning === 'FIRST_IN_CLASS_NOVEL'
      ? { text: '● First-in-Class Novel', cls: 'text-emerald-700' }
      : reg.positioning === 'BEST_IN_CLASS_DIFFERENTIATED'
        ? { text: '● Best-in-Class Diff.', cls: 'text-blue-700' }
        : { text: '▲ Fast Follower', cls: 'text-amber-700' };

  const eligStyle = (elig: 'HIGH' | 'MODERATE' | 'STANDARD') => {
    if (elig === 'HIGH') return { text: '● HIGH MATCH', cls: 'text-emerald-700 font-semibold' };
    if (elig === 'MODERATE') return { text: '▲ CONDITIONAL', cls: 'text-amber-700 font-semibold' };
    return { text: '○ STANDARD', cls: 'text-slate-500 font-medium' };
  };

  return (
    <section
      id={sectionId}
      data-testid="global-regulatory-card"
      className="bg-white border border-slate-200 rounded-lg p-5 space-y-4 scroll-mt-24"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Globe2 className="w-4 h-4 text-blue-700 shrink-0" />
            <h2 className="text-base font-semibold text-slate-900">{copy.title}</h2>
          </div>
          <p className="text-xs text-slate-500">{copy.subtitle}</p>
        </div>
        <div className="text-xs font-mono text-slate-500 shrink-0">
          {reg.targetSymbol} · {reg.moleculeName}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiPositioning}</div>
          <div
            data-testid="reg-positioning"
            className={`mt-1 text-sm font-mono font-bold ${positioningLabel.cls}`}
          >
            {positioningLabel.text}
          </div>
          <div className="mt-1 text-[11px] font-mono text-slate-500">
            {reg.competitors.length} Global Peer Benchmarks
          </div>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiPatentCliff}</div>
          <div
            data-testid="reg-patent-cliff"
            className="mt-1 text-xl font-mono font-bold tabular-nums text-slate-900"
          >
            {reg.earliestPatentCliffYear}
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-slate-500">
            LOE / Generic Entry Window
          </div>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiTimeSaved}</div>
          <div
            data-testid="reg-months-saved"
            className="mt-1 text-xl font-mono font-bold tabular-nums text-blue-700"
          >
            -{reg.estimatedMonthsSavedTotal} <span className="text-xs font-normal text-slate-500">mo</span>
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-slate-500">
            Combined FDA + NMPA Acceleration
          </div>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiPathwaysHigh}</div>
          <div className="mt-1 text-xl font-mono font-bold tabular-nums text-emerald-700">
            {highCount} <span className="text-xs font-normal text-slate-500">/ {reg.pathways.length}</span>
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-slate-500">
            FDA · NMPA · EMA Programs
          </div>
        </div>
      </div>

      {/* Competitor Table + Differentiation */}
      <div className="space-y-2">
        <div className="text-xs font-semibold text-slate-800">{copy.compTableTitle}</div>
        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500">
                <th className="py-2.5 px-3 font-medium">{copy.colDrug}</th>
                <th className="py-2.5 px-3 font-medium">{copy.colSponsor}</th>
                <th className="py-2.5 px-3 font-medium">{copy.colStage}</th>
                <th className="py-2.5 px-3 font-medium text-right">{copy.colCliff}</th>
                <th className="py-2.5 px-3 font-medium">{copy.colLimitation}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {reg.competitors.map((comp) => (
                <tr key={comp.drugName} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-3 font-semibold text-slate-900 whitespace-nowrap">
                    {comp.drugName}
                  </td>
                  <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">{comp.sponsor}</td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                    {comp.stage} · {comp.brainPenetrant ? 'CNS+' : 'Peripheral'}
                  </td>
                  <td className="py-2.5 px-3 font-mono font-semibold tabular-nums text-right text-slate-800">
                    {comp.patentCliffYear}
                  </td>
                  <td className="py-2.5 px-3 text-slate-600">{comp.keyLimitation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Accelerated Regulatory Pathways + Differentiation Pillars */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-7 space-y-2">
          <div className="text-xs font-semibold text-slate-800">{copy.pathwayTitle}</div>
          <div className="space-y-2">
            {reg.pathways.map((pw) => {
              const st = eligStyle(pw.eligibility);
              return (
                <div
                  key={pw.id}
                  data-testid={`reg-pathway-${pw.id}`}
                  className="bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-start justify-between gap-2 text-xs"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-semibold text-slate-900">
                      <span className="font-mono text-blue-700 mr-1.5">{pw.agency}</span>
                      {pw.pathwayName}
                    </div>
                    <div className="text-[11px] text-slate-600 leading-relaxed">
                      {localizePathwayRationale(pw.id, pw.eligibility, pw.rationale, locale)}
                    </div>
                  </div>
                  <div className="shrink-0 sm:text-right font-mono text-[11px] whitespace-nowrap">
                    <div className={st.cls}>{st.text}</div>
                    <div className="text-slate-500 tabular-nums">
                      {pw.monthsSaved > 0 ? `-${pw.monthsSaved} mo` : 'Standard Clock'}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2.5">
          <div className="text-xs font-semibold text-slate-800">{copy.edgesTitle}</div>
          <ul className="space-y-2 text-xs text-slate-700 leading-relaxed list-disc pl-4">
            {localizeRegulatoryPillars(reg, locale).map((edge, idx) => (
              <li key={idx}>{edge}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
};
