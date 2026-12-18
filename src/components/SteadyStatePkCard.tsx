import React, { useMemo, useState } from 'react';
import { Activity } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V122_COPY } from '../i18n/v122Translations';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';
import {
  simulateSteadyStatePk,
  type PkRegimen,
  type PkRoute,
} from '../scientific/v122Engine';
import { localizeSteadyPkGuidance } from '../scientific/v123Engine';

interface SteadyStatePkCardProps {
  evaluation: CandidateEvaluation;
  target: ProteinTarget;
  sectionId?: string;
}

export const SteadyStatePkCard: React.FC<SteadyStatePkCardProps> = ({
  evaluation,
  target,
  sectionId,
}) => {
  const { locale } = useI18n();
  const copy = V122_COPY[locale].steadyPk;

  const [regimen, setRegimen] = useState<PkRegimen>('QD');
  const [route, setRoute] = useState<PkRoute>('PO');
  const [useLoadingDose, setUseLoadingDose] = useState<boolean>(false);
  const [simulateMissedDose, setSimulateMissedDose] = useState<boolean>(false);

  const sim = useMemo(
    () =>
      simulateSteadyStatePk(evaluation, target, {
        regimen,
        route,
        useLoadingDose,
        simulateMissedDose,
      }),
    [evaluation, target, regimen, route, useLoadingDose, simulateMissedDose]
  );

  // SVG multi-dose curve geometry
  const svgW = 600;
  const svgH = 225;
  const padL = 54;
  const padR = 20;
  const padT = 18;
  const padB = 30;
  const innerW = svgW - padL - padR;
  const innerH = svgH - padT - padB;

  const maxHour = sim.horizonDays * 24;
  const maxY = Math.max(
    sim.ic90Nm * 1.35,
    ...sim.timePoints.map((p) => Math.max(p.baselineFreeConcNm, p.freeConcNm)),
    20
  ) * 1.1;

  const toX = (h: number) => padL + (h / maxHour) * innerW;
  const toY = (val: number) => padT + innerH * (1 - Math.min(val, maxY) / maxY);

  const baselinePath = sim.timePoints
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${toX(pt.hour).toFixed(1)} ${toY(pt.baselineFreeConcNm).toFixed(1)}`)
    .join(' ');
  const activePath = sim.timePoints
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${toX(pt.hour).toFixed(1)} ${toY(pt.freeConcNm).toFixed(1)}`)
    .join(' ');

  const ic90Y = toY(sim.ic90Nm);
  const ic50Y = toY(sim.ic50Nm);
  const dayTicks =
    sim.horizonDays === 14 ? [0, 2, 4, 6, 8, 10, 12, 14] : [0, 1, 2, 3, 4, 5, 6, 7];

  return (
    <section
      id={sectionId}
      data-testid="steady-state-pk-card"
      className="bg-white border border-slate-200 rounded-lg p-5 space-y-4 scroll-mt-24"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-blue-700 shrink-0" />
            <h2 className="text-base font-semibold text-slate-900">{copy.title}</h2>
          </div>
          <p className="text-xs text-slate-500">{copy.subtitle}</p>
        </div>
        <div className="text-xs font-mono text-slate-500 shrink-0">
          {sim.route} {sim.perDoseMg} mg {sim.regimen} · t1/2 {sim.halfLifeHours}h
        </div>
      </div>

      {/* Interactive Controls Bar */}
      <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-medium text-slate-600">{copy.regimenLabel}:</span>
            <div className="inline-flex items-center gap-1">
              {(['QD', 'BID', 'QW'] as PkRegimen[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  data-testid={`pk-regimen-${r.toLowerCase()}`}
                  onClick={() => setRegimen(r)}
                  className={`px-2.5 py-1 rounded text-xs font-mono font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                    regimen === r
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-medium text-slate-600">{copy.routeLabel}:</span>
            <div className="inline-flex items-center gap-1">
              {(['PO', 'IV', 'SC'] as PkRoute[]).map((rt) => (
                <button
                  key={rt}
                  type="button"
                  data-testid={`pk-route-${rt.toLowerCase()}`}
                  onClick={() => setRoute(rt)}
                  className={`px-2.5 py-1 rounded text-xs font-mono font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                    route === rt
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {rt}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700">
          <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
            <input
              type="checkbox"
              data-testid="pk-loading-toggle"
              checked={useLoadingDose}
              onChange={(e) => setUseLoadingDose(e.target.checked)}
              className="rounded border-slate-300 accent-blue-600"
            />
            <span>{copy.loadingToggle}</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
            <input
              type="checkbox"
              data-testid="pk-missed-dose-toggle"
              checked={simulateMissedDose}
              onChange={(e) => setSimulateMissedDose(e.target.checked)}
              className="rounded border-slate-300 accent-rose-600"
            />
            <span>{copy.missedDoseToggle}</span>
          </label>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiCss}</div>
          <div className="mt-1 text-lg font-mono font-bold tabular-nums text-slate-900">
            {sim.cssMaxNm} / {sim.cssMinNm}{' '}
            <span className="text-xs font-normal text-slate-500">nM</span>
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-slate-500">
            Css,avg {sim.cssAvgNm} nM · Load {sim.loadingDoseMg} mg
          </div>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiPeakTrough}</div>
          <div
            data-testid="pk-peak-trough"
            className="mt-1 text-lg font-mono font-bold tabular-nums text-slate-900"
          >
            {sim.peakTroughRatio.toFixed(2)}×{' '}
            <span className="text-xs font-normal text-slate-500">
              · R = {sim.accumulationRatioR.toFixed(2)}×
            </span>
          </div>
          <div
            data-testid="pk-accumulation-ratio"
            className="mt-0.5 text-[11px] font-mono text-slate-500"
          >
            {sim.simulateMissedDose
              ? `Missed Dose Dip -${sim.missedDoseDropPct}%`
              : `τ = ${sim.intervalHours}h Interval`}
          </div>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiIc90Cov}</div>
          <div
            data-testid="pk-time-above-ic90"
            className={`mt-1 text-xl font-mono font-bold tabular-nums ${
              sim.timeAboveIc90Pct >= 75
                ? 'text-emerald-700'
                : sim.timeAboveIc90Pct >= 45
                  ? 'text-amber-700'
                  : 'text-rose-700'
            }`}
          >
            {sim.timeAboveIc90Pct}%
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-slate-500">
            IC90 {sim.ic90Nm} nM · Time &gt; IC50: {sim.timeAboveIc50Pct}%
          </div>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiTimeToSs}</div>
          <div className="mt-1 text-xl font-mono font-bold tabular-nums text-blue-700">
            {sim.timeToSteadyStateDays} <span className="text-xs font-normal text-slate-500">days</span>
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-slate-500">
            t1/2 {sim.halfLifeHours}h (4.3×t1/2)
          </div>
        </div>
      </div>

      {/* Chart + Clinical Guidance */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-8 bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-800">{copy.curveTitle}</span>
            <div className="flex items-center gap-3 text-[11px] font-mono text-slate-600">
              {sim.simulateMissedDose ? (
                <span className="inline-flex items-center gap-1">
                  <span className="inline-block w-3 h-0.5 border-t border-dashed border-slate-400" />
                  {copy.baselineLegend}
                </span>
              ) : null}
              <span className="inline-flex items-center gap-1 text-blue-700">
                <span className="inline-block w-3 h-0.5 bg-blue-600" />
                {copy.activeLegend}
              </span>
            </div>
          </div>

          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full h-auto bg-white rounded-md border border-slate-200"
            role="img"
            aria-label={copy.curveTitle}
          >
            {/* Horizontal grid & Y axis */}
            {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
              const val = Math.round(maxY * frac);
              const y = toY(val);
              return (
                <g key={frac}>
                  <line x1={padL} y1={y} x2={svgW - padR} y2={y} stroke="#f1f5f9" strokeWidth={1} />
                  <text
                    x={padL - 7}
                    y={y + 3}
                    textAnchor="end"
                    fontSize="9"
                    fill="#64748b"
                    fontFamily="monospace"
                  >
                    {val}
                  </text>
                </g>
              );
            })}

            {/* Day ticks */}
            {dayTicks.map((dVal) => {
              const x = toX(dVal * 24);
              return (
                <g key={dVal}>
                  <line x1={x} y1={padT} x2={x} y2={padT + innerH} stroke="#f1f5f9" strokeWidth={1} />
                  <text
                    x={x}
                    y={svgH - 10}
                    textAnchor="middle"
                    fontSize="9"
                    fill="#64748b"
                    fontFamily="monospace"
                  >
                    D{dVal}
                  </text>
                </g>
              );
            })}

            {/* Target IC90 & IC50 threshold lines */}
            {sim.ic90Nm < maxY ? (
              <line
                x1={padL}
                y1={ic90Y}
                x2={svgW - padR}
                y2={ic90Y}
                stroke="#059669"
                strokeWidth={1.2}
                strokeDasharray="5 3"
              />
            ) : null}

            {sim.ic50Nm < maxY && Math.abs(ic50Y - ic90Y) > 14 ? (
              <line
                x1={padL}
                y1={ic50Y}
                x2={svgW - padR}
                y2={ic50Y}
                stroke="#d97706"
                strokeWidth={1}
                strokeDasharray="3 3"
              />
            ) : null}

            {/* Missed Dose vertical marker */}
            {sim.missedDoseHour !== null ? (
              <g>
                <line
                  x1={toX(sim.missedDoseHour)}
                  y1={padT}
                  x2={toX(sim.missedDoseHour)}
                  y2={padT + innerH}
                  stroke="#e11d48"
                  strokeWidth={1}
                  strokeDasharray="2 2"
                />
                <text
                  x={toX(sim.missedDoseHour) + 5}
                  y={padT + 11}
                  fontSize="8.5"
                  fontWeight="600"
                  fill="#be123c"
                  fontFamily="monospace"
                  paintOrder="stroke"
                  stroke="#ffffff"
                  strokeWidth={3.5}
                  strokeLinejoin="round"
                >
                  Missed Dose ({sim.missedDoseHour}h · Day {Math.round(sim.missedDoseHour / 24) + 1})
                </text>
              </g>
            ) : null}

            {/* Baseline (if missed dose enabled) */}
            {sim.simulateMissedDose ? (
              <path
                d={baselinePath}
                fill="none"
                stroke="#94a3b8"
                strokeWidth={1.4}
                strokeDasharray="4 3"
              />
            ) : null}

            {/* Active Simulated Curve */}
            <path
              d={activePath}
              fill="none"
              stroke="#2563eb"
              strokeWidth={2.2}
              strokeLinejoin="round"
            />

            {/* Foreground IC90 / IC50 labels with white halo for crisp legibility over curves */}
            {sim.ic90Nm < maxY ? (
              <text
                x={svgW - padR - 4}
                y={Math.max(padT + 10, ic90Y - 4)}
                textAnchor="end"
                fontSize="8.5"
                fontWeight="600"
                fill="#047857"
                fontFamily="monospace"
                paintOrder="stroke"
                stroke="#ffffff"
                strokeWidth={3.5}
                strokeLinejoin="round"
              >
                IC90 ({sim.ic90Nm} nM)
              </text>
            ) : null}

            {sim.ic50Nm < maxY && Math.abs(ic50Y - ic90Y) > 14 ? (
              <text
                x={svgW - padR - 4}
                y={Math.min(padT + innerH - 4, ic50Y - 3)}
                textAnchor="end"
                fontSize="8"
                fontWeight="600"
                fill="#b45309"
                fontFamily="monospace"
                paintOrder="stroke"
                stroke="#ffffff"
                strokeWidth={3.5}
                strokeLinejoin="round"
              >
                IC50 ({sim.ic50Nm} nM)
              </text>
            ) : null}
          </svg>
        </div>

        <div className="lg:col-span-4 bg-slate-50 border border-slate-200 rounded-lg p-4 flex flex-col justify-between gap-3">
          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-slate-800">{copy.guidanceTitle}</div>
            <ul className="space-y-2 text-xs text-slate-700 leading-relaxed list-disc pl-4">
              {localizeSteadyPkGuidance(sim, locale).map((line, idx) => (
                <li key={idx}>{line}</li>
              ))}
            </ul>
          </div>
          <div className="pt-2.5 border-t border-slate-200 text-[11px] font-mono text-slate-500">
            1-Compartment Linear Superposition · Free Plasma Conc (nM)
          </div>
        </div>
      </div>
    </section>
  );
};
