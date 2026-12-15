import React, { useMemo, useState } from 'react';
import { Activity, Dna, Users } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V116_COPY } from '../i18n/v116Translations';
import {
  simulatePopPkAndPhase1Escalation,
  type EscalationDesignType,
} from '../scientific/v116Engine';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';

interface PopPkPhase1CardProps {
  candidate: CandidateEvaluation;
  target: ProteinTarget;
}

export const PopPkPhase1Card: React.FC<PopPkPhase1CardProps> = ({ candidate, target }) => {
  const { locale } = useI18n();
  const copy = V116_COPY[locale].popPkPhase1;

  const [designType, setDesignType] = useState<EscalationDesignType>('BOIN');
  const [includeCypPm, setIncludeCypPm] = useState<boolean>(true);

  const report = useMemo(
    () =>
      simulatePopPkAndPhase1Escalation(candidate, target, {
        designType,
        includeCypPmSubgroup: includeCypPm,
      }),
    [candidate, target, designType, includeCypPm]
  );

  // Build SVG geometry for 0..24h P5-P95 exposure band + P50 + CYP PM + IC90 line
  const svgW = 540;
  const svgH = 210;
  const padL = 50;
  const padR = 16;
  const padT = 16;
  const padB = 30;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const maxY = useMemo(() => {
    const peak = Math.max(
      report.targetIc90Nm * 1.4,
      ...report.pkCurveAtRp2d.map((pt) => Math.max(pt.p95Nm, pt.cypPmMedianNm))
    );
    return Math.max(50, Math.ceil((peak * 1.15) / 50) * 50);
  }, [report]);

  const xPos = (h: number) => padL + (h / 24) * plotW;
  const yPos = (nm: number) => padT + plotH - (Math.min(nm, maxY) / maxY) * plotH;

  const p50Points = report.pkCurveAtRp2d.map((pt) => `${xPos(pt.hour)},${yPos(pt.p50Nm)}`).join(' ');
  const pmPoints = report.pkCurveAtRp2d
    .map((pt) => `${xPos(pt.hour)},${yPos(pt.cypPmMedianNm)}`)
    .join(' ');
  const bandPolygon = [
    ...report.pkCurveAtRp2d.map((pt) => `${xPos(pt.hour)},${yPos(pt.p95Nm)}`),
    ...[...report.pkCurveAtRp2d].reverse().map((pt) => `${xPos(pt.hour)},${yPos(pt.p5Nm)}`),
  ].join(' ');
  const ic90Y = yPos(report.targetIc90Nm);

  return (
    <section
      id="sec-poppk-phase1"
      data-testid="poppk-phase1-card"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-5"
    >
      {/* Header + Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-blue-700" />
            <h2 className="text-sm font-bold text-slate-900">{copy.title}</h2>
          </div>
          <p className="text-xs text-slate-600">{copy.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
            <button
              type="button"
              data-testid="poppk-design-boin"
              onClick={() => setDesignType('BOIN')}
              className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                designType === 'BOIN'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              BOIN
            </button>
            <button
              type="button"
              data-testid="poppk-design-3p3"
              onClick={() => setDesignType('3+3')}
              className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                designType === '3+3'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              3+3
            </button>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              data-testid="poppk-cyp-pm-toggle"
              checked={includeCypPm}
              onChange={(e) => setIncludeCypPm(e.target.checked)}
              className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            <span>{copy.cypPmToggle}</span>
          </label>
        </div>
      </div>

      {/* 4 Translational Phase I KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiMabel}</div>
          <div className="mt-1 flex items-baseline">
            <span className="text-xl font-mono font-bold tabular-nums text-slate-900">
              {report.mabelStartDoseMg}
            </span>
            <span className="text-xs font-mono text-slate-500 ml-1.5">mg QD</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {report.designType} · N={report.virtualSubjectsCount}
          </div>
        </div>

        <div className="bg-blue-50/60 border border-blue-200 rounded-lg p-3.5">
          <div className="text-[11px] text-blue-800 font-medium">{copy.kpiRp2d}</div>
          <div className="mt-1 flex items-baseline">
            <span
              data-testid="poppk-rp2d-value"
              className="text-xl font-mono font-bold tabular-nums text-blue-900"
            >
              {report.recommendedRp2dMg}
            </span>
            <span className="text-xs font-mono text-blue-700 ml-1.5">mg QD</span>
          </div>
          <div className="text-[11px] text-blue-700 mt-0.5 font-mono">
            Est. MTD {report.estimatedMtdMg} mg
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiWindow}</div>
          <div className="mt-1 flex items-baseline">
            <span
              className={`text-xl font-mono font-bold tabular-nums ${
                report.therapeuticWindowFold >= 5
                  ? 'text-emerald-700'
                  : report.therapeuticWindowFold >= 2.5
                    ? 'text-amber-700'
                    : 'text-rose-700'
              }`}
            >
              {report.therapeuticWindowFold}×
            </span>
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 font-mono">
            DLT Cmax {report.dltThresholdCmaxNm} nM
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiCypShift}</div>
          <div className="mt-1 flex items-baseline">
            <span className="text-xl font-mono font-bold tabular-nums text-amber-700">
              {report.cypPmExposureFold}×
            </span>
            <span className="text-xs font-mono text-slate-500 ml-1.5">AUC</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 font-mono">
            IC90 {report.targetIc90Nm} nM
          </div>
        </div>
      </div>

      {/* Main Split: PopPK Monte Carlo Exposure Band SVG + Phase I Escalation Cohort Table */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-6 border border-slate-200 rounded-lg p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-blue-700" />
              <span>{copy.curveTitle}</span>
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-blue-700 inline-block" />
              {copy.legendP50}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-2.5 bg-blue-200/70 border border-blue-300 inline-block rounded-xs" />
              {copy.legendBand}
            </span>
            {includeCypPm && (
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 border-t-2 border-dashed border-amber-600 inline-block" />
                {copy.legendPm}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 border-t border-dashed border-rose-600 inline-block" />
              {copy.legendIc90} ({report.targetIc90Nm} nM)
            </span>
          </div>

          <svg
            data-testid="poppk-curve-svg"
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full h-auto"
            role="img"
            aria-label={copy.curveTitle}
          >
            {/* Horizontal grid lines */}
            {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
              const val = Math.round(maxY * frac);
              const y = yPos(val);
              return (
                <g key={frac}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={svgW - padR}
                    y2={y}
                    stroke="#E2E8F0"
                    strokeWidth={1}
                  />
                  <text
                    x={padL - 6}
                    y={y + 3}
                    textAnchor="end"
                    fontSize={10}
                    fill="#64748B"
                    fontFamily="ui-monospace, monospace"
                  >
                    {val}
                  </text>
                </g>
              );
            })}

            {/* X-axis labels */}
            {[0, 4, 8, 12, 16, 20, 24].map((hr) => (
              <text
                key={hr}
                x={xPos(hr)}
                y={svgH - 8}
                textAnchor="middle"
                fontSize={10}
                fill="#64748B"
                fontFamily="ui-monospace, monospace"
              >
                {hr}h
              </text>
            ))}

            {/* P5-P95 Shaded Population Band */}
            <polygon points={bandPolygon} fill="#3B82F6" fillOpacity={0.16} />

            {/* Target IC90 Horizontal Line */}
            <line
              x1={padL}
              y1={ic90Y}
              x2={svgW - padR}
              y2={ic90Y}
              stroke="#E11D48"
              strokeWidth={1.25}
              strokeDasharray="4 3"
            />

            {/* CYP Poor Metabolizer Median Curve */}
            {includeCypPm && (
              <polyline
                fill="none"
                stroke="#D97706"
                strokeWidth={1.8}
                strokeDasharray="5 3"
                points={pmPoints}
              />
            )}

            {/* Population Median (P50) Curve */}
            <polyline fill="none" stroke="#1D4ED8" strokeWidth={2.2} points={p50Points} />
          </svg>
        </div>

        {/* Phase I Dose Escalation Cohort Table */}
        <div className="xl:col-span-6 space-y-2.5">
          <h3 className="text-xs font-semibold text-slate-900">{copy.cohortsTitle}</h3>
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table data-testid="poppk-cohorts-table" className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-600">
                  <th className="py-2 px-2.5 font-semibold">{copy.colCohort}</th>
                  <th className="py-2 px-2.5 text-right font-semibold">{copy.colDose}</th>
                  <th className="py-2 px-2.5 text-right font-semibold">{copy.colCmax}</th>
                  <th className="py-2 px-2.5 text-right font-semibold">{copy.colIc90}</th>
                  <th className="py-2 px-2.5 text-right font-semibold">{copy.colDlt}</th>
                  <th className="py-2 px-2.5 text-right font-semibold">{copy.colDecision}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.cohorts.map((co) => {
                  const decisionLabel =
                    co.isRecommendedRp2d
                      ? '● RP2D'
                      : co.boinDecision === 'DE_ESCALATE'
                        ? '✖ De-Escalate'
                        : '▲ Escalate';
                  const decisionCls = co.isRecommendedRp2d
                    ? 'text-emerald-700 font-bold'
                    : co.boinDecision === 'DE_ESCALATE'
                      ? 'text-rose-700 font-semibold'
                      : 'text-slate-600 font-medium';
                  return (
                    <tr
                      key={co.cohortIndex}
                      className={co.isRecommendedRp2d ? 'bg-blue-50/60' : 'hover:bg-slate-50/70'}
                    >
                      <td className="py-2 px-2.5 font-medium text-slate-900 whitespace-nowrap">
                        {co.label}
                      </td>
                      <td className="py-2 px-2.5 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        {co.doseMgQd} mg
                      </td>
                      <td className="py-2 px-2.5 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {co.medianCmaxNm} / {co.p95CmaxNm}
                      </td>
                      <td className="py-2 px-2.5 text-right font-mono tabular-nums text-blue-800 font-semibold">
                        {co.targetIc90CoveragePct}%
                      </td>
                      <td
                        className={`py-2 px-2.5 text-right font-mono tabular-nums font-semibold ${
                          co.dltRiskPct >= 30
                            ? 'text-rose-700'
                            : co.dltRiskPct >= 15
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                        }`}
                      >
                        {co.dltRiskPct}%
                      </td>
                      <td className={`py-2 px-2.5 text-right whitespace-nowrap text-[11px] ${decisionCls}`}>
                        {decisionLabel}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Companion Diagnostic (CDx) & Clinical Biomarker Enrollment Plan */}
      <div className="border-t border-slate-100 pt-3.5 space-y-2.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
          <Dna className="w-3.5 h-3.5 text-blue-700" />
          <span>{copy.cdxTitle}</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1">
            <div className="text-[11px] font-semibold text-slate-500">{copy.cdxAssay}</div>
            <p className="text-slate-800 leading-relaxed">{report.cdxPlan.companionDiagnostic}</p>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1">
            <div className="text-[11px] font-semibold text-slate-500">{copy.cdxPd}</div>
            <p className="text-slate-800 leading-relaxed">{report.cdxPlan.pdBiomarker}</p>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1">
            <div className="text-[11px] font-semibold text-slate-500">{copy.cdxStrat}</div>
            <p className="text-slate-800 leading-relaxed">{report.cdxPlan.patientStratification}</p>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1">
            <div className="text-[11px] font-semibold text-slate-500">{copy.cdxCyp}</div>
            <p className="text-slate-800 leading-relaxed">{report.cdxPlan.cypGenotypeGuidance}</p>
          </div>
        </div>
      </div>
    </section>
  );
};
