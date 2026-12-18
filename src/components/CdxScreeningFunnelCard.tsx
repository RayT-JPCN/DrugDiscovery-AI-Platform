import React, { useMemo, useState } from 'react';
import { Filter, Users } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V121_COPY } from '../i18n/v121Translations';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';
import {
  evaluateCdxScreeningFunnel,
  type CdxAssayModality,
} from '../scientific/v121Engine';

interface CdxScreeningFunnelCardProps {
  evaluation: CandidateEvaluation;
  target: ProteinTarget;
  sectionId?: string;
}

export const CdxScreeningFunnelCard: React.FC<CdxScreeningFunnelCardProps> = ({
  evaluation,
  target,
  sectionId = 'sec-cdx-funnel',
}) => {
  const { locale } = useI18n();
  const copy = V121_COPY[locale].cdxFunnel;

  const [assayModality, setAssayModality] = useState<CdxAssayModality>('tissue_ngs');
  const [targetEnrolledN, setTargetEnrolledN] = useState<number>(96);
  const [sitesCount, setSitesCount] = useState<number>(30);

  const data = useMemo(
    () =>
      evaluateCdxScreeningFunnel(evaluation, target, {
        assayModality,
        targetEnrolledN,
        sitesCount,
      }),
    [evaluation, target, assayModality, targetEnrolledN, sitesCount]
  );

  const regPathDisplay =
    data.cdxRegulatoryPath === 'FDA_PMA_CLASS_III_CODEV'
      ? 'FDA PMA Class III Co-Development'
      : data.cdxRegulatoryPath === 'FDA_510K_COMPLEMENTARY'
        ? 'FDA 510(k) Complementary Diagnostic'
        : 'CLIA LDT / Clinical Stratification Biomarker';

  return (
    <section
      id={sectionId}
      data-testid="cdx-screening-funnel-card"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-5 scroll-mt-24"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 border-b border-slate-100 pb-3.5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-blue-700 shrink-0" />
            <h2 className="text-sm font-bold text-slate-900">{copy.title}</h2>
          </div>
          <p className="text-xs text-slate-500">{copy.subtitle}</p>
        </div>
        <div className="text-xs font-mono text-slate-500 shrink-0">
          {data.biomarkerName} · Prevalence {data.biomarkerPrevalencePct}%
        </div>
      </div>

      {/* Interactive Controls Bar */}
      <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
        <div className="lg:col-span-6 space-y-1.5">
          <div className="text-[11px] font-medium text-slate-600">{copy.assayLabel}</div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'tissue_ngs', label: copy.assayTissueNgs },
                { id: 'liquid_ctdna', label: copy.assayLiquidCtdna },
                { id: 'ihc_pcr', label: copy.assayIhcPcr },
              ] as const
            ).map((opt) => {
              const active = assayModality === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`cdx-assay-${opt.id}`}
                  onClick={() => setAssayModality(opt.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-blue-700 text-white border-blue-700'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-3 space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <label htmlFor="cdx-enrolled-slider" className="text-slate-600 font-medium">
              {copy.enrolledLabel}
            </label>
            <span className="font-mono font-semibold tabular-nums text-slate-900">
              {targetEnrolledN}
            </span>
          </div>
          <input
            id="cdx-enrolled-slider"
            type="range"
            min={40}
            max={240}
            step={8}
            value={targetEnrolledN}
            onChange={(e) => setTargetEnrolledN(Number(e.target.value))}
            className="w-full accent-blue-700 cursor-pointer"
          />
        </div>

        <div className="lg:col-span-3 space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <label htmlFor="cdx-sites-slider" className="text-slate-600 font-medium">
              {copy.sitesLabel}
            </label>
            <span className="font-mono font-semibold tabular-nums text-slate-900">
              {sitesCount}
            </span>
          </div>
          <input
            id="cdx-sites-slider"
            type="range"
            min={10}
            max={80}
            step={5}
            value={sitesCount}
            onChange={(e) => setSitesCount(Number(e.target.value))}
            className="w-full accent-blue-700 cursor-pointer"
          />
        </div>
      </div>

      {/* 4 KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiScreened}</div>
          <div
            data-testid="cdx-total-screened"
            className="mt-1 text-lg font-mono font-bold tabular-nums text-slate-900"
          >
            {data.totalScreenedN.toLocaleString()}
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-0.5">
            Target Enrolled N={data.targetEnrolledN}
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiScreenFail}</div>
          <div className="mt-1 text-lg font-mono font-bold tabular-nums text-amber-700">
            {data.screenFailureRatePct.toFixed(1)}%
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-0.5">
            Sens {data.assaySensitivityPct}% · QC {data.sampleQcPassPct}%
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiDiagBudget}</div>
          <div
            data-testid="cdx-diag-budget"
            className="mt-1 text-lg font-mono font-bold tabular-nums text-blue-700"
          >
            ${data.diagnosticBudgetUsdK.toLocaleString()}K
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-0.5">
            ${data.assayCostPerTestUsd.toLocaleString()}/test · {data.assayTurnaroundDays}d TAT
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiEnrollMonths}</div>
          <div className="mt-1 text-lg font-mono font-bold tabular-nums text-slate-900">
            {data.estimatedEnrollmentMonths.toFixed(1)}{' '}
            <span className="text-xs font-normal text-slate-500">mo</span>
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-0.5">
            {data.sitesCount} Active Clinical Sites
          </div>
        </div>
      </div>

      {/* 5-Stage Horizontal Funnel Bars + Checklist */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <div className="xl:col-span-7 bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
          <div className="text-xs font-bold text-slate-800">{copy.funnelTitle}</div>
          <div className="space-y-2.5">
            {data.stages.map((st, idx) => {
              const barPct = Math.max(8, Math.round(st.cumulativePct));
              const barCls =
                idx === 0
                  ? 'bg-slate-400'
                  : idx === data.stages.length - 1
                    ? 'bg-emerald-600'
                    : 'bg-blue-600';
              return (
                <div key={st.id} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] gap-2">
                    <span className="font-medium text-slate-700 truncate">
                      {idx + 1}. {st.label}
                    </span>
                    <span className="font-mono tabular-nums text-slate-800 shrink-0">
                      <strong>{st.count.toLocaleString()}</strong> ({st.cumulativePct.toFixed(1)}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${barCls}`}
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="xl:col-span-5 bg-slate-50 border border-slate-200 rounded-lg p-4 flex flex-col gap-3">
          <div>
            <div className="text-[11px] text-slate-500">{copy.regPathLabel}</div>
            <div className="mt-1 text-xs font-mono font-bold text-blue-800">
              {regPathDisplay}
            </div>
          </div>
          <div className="border-t border-slate-200 pt-2.5 space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <Users className="w-3.5 h-3.5 text-blue-700 shrink-0" />
              <span>{copy.checklistTitle}</span>
            </div>
            <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4 leading-relaxed">
              {data.operationalChecklist.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
};
