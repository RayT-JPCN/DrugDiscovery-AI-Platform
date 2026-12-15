import React, { useMemo } from 'react';
import { CalendarClock, ShieldAlert } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V117_COPY } from '../i18n/v117Translations';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';
import {
  simulateIndGlpToxAndGantt,
  type IndGanttTask,
  type ToxRiskTag,
} from '../scientific/v117Engine';

interface IndGlpToxGanttCardProps {
  candidate: CandidateEvaluation;
  target: ProteinTarget;
}

function toxRiskClass(risk: ToxRiskTag): string {
  if (risk === 'HIGH') return 'bg-rose-50 text-rose-800 border-rose-200';
  if (risk === 'MODERATE') return 'bg-amber-50 text-amber-800 border-amber-200';
  return 'bg-emerald-50 text-emerald-800 border-emerald-200';
}

function ganttPhaseColor(phase: IndGanttTask['phase'], isCritical: boolean): string {
  if (isCritical) {
    if (phase === 'GLP Toxicology') return 'bg-blue-700';
    if (phase === 'CMC / API') return 'bg-indigo-700';
    if (phase === 'Regulatory') return 'bg-slate-900';
    return 'bg-teal-700';
  }
  return 'bg-slate-400';
}

export const IndGlpToxGanttCard: React.FC<IndGlpToxGanttCardProps> = ({
  candidate,
  target,
}) => {
  const { locale } = useI18n();
  const copy = V117_COPY[locale].indGlpGantt;

  const report = useMemo(
    () => simulateIndGlpToxAndGantt(candidate, target),
    [candidate, target]
  );

  const totalMonths = Math.max(12, report.totalTimelineMonths);
  const monthTicks = useMemo(() => {
    const step = totalMonths > 15 ? 3 : 2;
    const ticks: number[] = [];
    for (let m = 1; m <= totalMonths; m += step) ticks.push(m);
    if (ticks[ticks.length - 1] !== totalMonths) ticks.push(totalMonths);
    return ticks;
  }, [totalMonths]);

  const verdictBadge =
    report.readinessVerdict === 'IND-READY TRACK'
      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
      : report.readinessVerdict === 'DE-RISK BEFORE GLP'
        ? 'bg-rose-50 text-rose-800 border-rose-200'
        : 'bg-amber-50 text-amber-800 border-amber-200';

  return (
    <section
      id="sec-ind-glp"
      data-testid="ind-glp-tox-card"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-5 scroll-mt-24"
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <CalendarClock className="w-4 h-4 text-blue-700 shrink-0" />
            <h3 className="text-sm font-bold text-slate-900">{copy.title}</h3>
          </div>
          <p className="text-xs text-slate-600 mt-1">{copy.subtitle}</p>
        </div>
        <span
          className={`px-2.5 py-1 rounded border text-[11px] font-bold font-mono whitespace-nowrap shrink-0 ${verdictBadge}`}
        >
          {report.readinessVerdict}
        </span>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
          <div className="text-[11px] text-slate-500 font-medium">{copy.kpiRatNoael}</div>
          <div className="mt-1 text-base font-bold font-mono text-slate-900">
            {report.rat28dNoaelMgKg} mg/kg/d
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Sprague-Dawley (28d GLP)</div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
          <div className="text-[11px] text-slate-500 font-medium">{copy.kpiNonRodentNoael}</div>
          <div className="mt-1 text-base font-bold font-mono text-slate-900">
            {report.nonRodent28dNoaelMgKg} mg/kg/d
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">{report.nonRodentSpecies}</div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
          <div className="text-[11px] text-slate-500 font-medium">{copy.kpiSafetyMargin}</div>
          <div
            className={`mt-1 text-base font-bold font-mono ${
              report.hedSafetyMarginFold >= 10
                ? 'text-emerald-700'
                : report.hedSafetyMarginFold >= 5
                  ? 'text-amber-700'
                  : 'text-rose-700'
            }`}
          >
            {report.hedSafetyMarginFold.toFixed(1)}×
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">FDA Km HED / FIH</div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
          <div className="text-[11px] text-slate-500 font-medium">{copy.kpiTimelineBudget}</div>
          <div className="mt-1 text-base font-bold font-mono text-blue-800">
            {report.totalTimelineMonths} mo · ${report.totalBudgetUsdK.toLocaleString()}K
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">PCC → IND Submission</div>
        </div>
      </div>

      {/* 5-Endpoint Organ Toxicity Hazard Matrix */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5">
          <ShieldAlert className="w-3.5 h-3.5 text-slate-700" />
          <h4 className="text-xs font-semibold text-slate-800">{copy.hazardsTitle}</h4>
        </div>
        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-600">
                <th className="py-2 px-3 font-semibold whitespace-nowrap">{copy.colEndpoint}</th>
                <th className="py-2 px-3 font-semibold whitespace-nowrap">{copy.colRisk}</th>
                <th className="py-2 px-3 font-semibold">{copy.colDriver}</th>
                <th className="py-2 px-3 font-semibold">{copy.colMitigation}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {report.organHazards.map((item) => (
                <tr key={item.endpoint} className="hover:bg-slate-50/60">
                  <td className="py-2 px-3 font-semibold text-slate-900 whitespace-nowrap">
                    {item.endpoint}
                  </td>
                  <td className="py-2 px-3 whitespace-nowrap">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded border text-[10px] font-bold font-mono ${toxRiskClass(
                        item.risk
                      )}`}
                    >
                      {item.risk}
                    </span>
                  </td>
                  <td className="py-2 px-3 text-slate-700">{item.driver}</td>
                  <td className="py-2 px-3 text-slate-600">{item.mitigation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Horizontal Critical-Path Gantt Chart */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h4 className="text-xs font-semibold text-slate-800">{copy.ganttTitle}</h4>
          <div className="flex items-center gap-3 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-blue-700 inline-block" />
              {copy.criticalTag}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-slate-400 inline-block" />
              Parallel Track
            </span>
          </div>
        </div>

        <div
          data-testid="ind-gantt-chart"
          className="border border-slate-200 rounded-lg overflow-hidden bg-slate-50/40"
        >
          {/* Timeline Header */}
          <div className="grid grid-cols-12 items-center border-b border-slate-200 bg-slate-100/80 px-3 py-2 text-[11px] font-semibold text-slate-600">
            <div className="col-span-5 sm:col-span-4">Workstream / Task</div>
            <div className="col-span-5 sm:col-span-6 flex justify-between px-1 font-mono text-[10px]">
              {monthTicks.map((m) => (
                <span key={m}>
                  {copy.monthPrefix}
                  {m}
                </span>
              ))}
            </div>
            <div className="col-span-2 text-right font-mono">Budget</div>
          </div>

          <div className="divide-y divide-slate-200/70">
            {report.ganttTasks.map((task) => {
              const leftPct = Math.max(0, ((task.startMonth - 1) / totalMonths) * 100);
              const widthPct = Math.min(
                100 - leftPct,
                Math.max(7, (task.durationMonths / totalMonths) * 100)
              );
              const endMonth = task.startMonth + task.durationMonths - 1;
              return (
                <div
                  key={task.id}
                  className="grid grid-cols-12 items-center px-3 py-2 text-xs hover:bg-white transition-colors"
                >
                  <div className="col-span-5 sm:col-span-4 pr-2">
                    <div className="font-medium text-slate-900 leading-snug">{task.title}</div>
                    <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-slate-500">
                      <span>{task.phase}</span>
                      {task.isCriticalPath && (
                        <span className="px-1 py-0.2 rounded bg-blue-50 text-blue-800 border border-blue-200 font-semibold">
                          {copy.criticalTag}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="col-span-5 sm:col-span-6 px-1">
                    <div className="relative h-5 rounded bg-slate-200/70 overflow-hidden">
                      <div
                        className={`absolute top-0.5 bottom-0.5 rounded flex items-center justify-center text-[10px] font-mono text-white font-semibold px-1 truncate ${ganttPhaseColor(
                          task.phase,
                          task.isCriticalPath
                        )}`}
                        style={{
                          left: `${leftPct.toFixed(1)}%`,
                          width: `${widthPct.toFixed(1)}%`,
                        }}
                        title={`${task.title}: M${task.startMonth}–M${endMonth} ($${task.estimatedCostUsdK}K)`}
                      >
                        {copy.monthPrefix}
                        {task.startMonth}–{endMonth}
                      </div>
                    </div>
                  </div>
                  <div className="col-span-2 text-right font-mono font-semibold text-slate-800 whitespace-nowrap">
                    ${task.estimatedCostUsdK}K
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
