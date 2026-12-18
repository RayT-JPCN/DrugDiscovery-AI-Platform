import React, { useMemo, useState } from 'react';
import { GitCompareArrows } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V122_COPY } from '../i18n/v122Translations';
import type { CandidateEvaluation } from '../scientific/types';
import { analyzeSarActivityCliffs, type SaliMetricKey } from '../scientific/v122Engine';

interface SarActivityCliffCardProps {
  evaluations: CandidateEvaluation[];
  sectionId?: string;
}

export const SarActivityCliffCard: React.FC<SarActivityCliffCardProps> = ({
  evaluations,
  sectionId,
}) => {
  const { locale } = useI18n();
  const copy = V122_COPY[locale].sarAndArchive;

  const [metric, setMetric] = useState<SaliMetricKey>('composite');

  const sar = useMemo(
    () => analyzeSarActivityCliffs(evaluations, metric),
    [evaluations, metric]
  );

  // Mini SVG SALI Landscape Scatter (X = Tanimoto Similarity 0..1, Y = |ΔP|)
  const svgW = 420;
  const svgH = 210;
  const padL = 44;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const innerW = svgW - padL - padR;
  const innerH = svgH - padT - padB;

  const maxDelta = Math.max(
    metric === 'logs' ? 2.5 : 30,
    ...sar.pairs.map((p) => p.deltaProp)
  ) * 1.15;

  const toX = (sim: number) => padL + Math.max(0, Math.min(1, sim)) * innerW;
  const toY = (dp: number) => padT + innerH * (1 - Math.min(dp, maxDelta) / maxDelta);

  const cliffBadge = (cls: 'SHARP_CLIFF' | 'MODERATE_SENSITIVITY' | 'SMOOTH_SAR') => {
    if (cls === 'SHARP_CLIFF') return { text: '✖ SHARP CLIFF', cls: 'text-rose-700 font-semibold' };
    if (cls === 'MODERATE_SENSITIVITY') return { text: '▲ SENSITIVE', cls: 'text-amber-700 font-semibold' };
    return { text: '● SMOOTH SAR', cls: 'text-emerald-700 font-medium' };
  };

  return (
    <section
      id={sectionId}
      data-testid="sar-activity-cliff-card"
      className="bg-white border border-slate-200 rounded-lg p-5 space-y-4 scroll-mt-24"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <GitCompareArrows className="w-4 h-4 text-blue-700 shrink-0" />
            <h2 className="text-base font-semibold text-slate-900">{copy.title}</h2>
          </div>
          <p className="text-xs text-slate-500">{copy.subtitle}</p>
        </div>

        {/* Metric Selector */}
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0 self-start">
          {(
            [
              { id: 'composite', label: copy.metricComposite },
              { id: 'logs', label: copy.metricLogs },
              { id: 'tox', label: copy.metricTox },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              data-testid={`sali-metric-${item.id}`}
              onClick={() => setMetric(item.id)}
              className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                metric === item.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {sar.pairCount === 0 ? (
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 text-xs text-slate-600">
          {copy.emptyMsg}
        </div>
      ) : (
        <>
          {/* KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
              <div className="text-[11px] text-slate-500">{copy.kpiPairs}</div>
              <div className="mt-1 text-xl font-mono font-bold tabular-nums text-slate-900">
                {sar.pairCount}
              </div>
              <div className="mt-0.5 text-[11px] font-mono text-slate-500">
                N = {sar.moleculeCount} Batch Candidates
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
              <div className="text-[11px] text-slate-500">{copy.kpiSharpCliffs}</div>
              <div
                data-testid="sali-sharp-count"
                className={`mt-1 text-xl font-mono font-bold tabular-nums ${
                  sar.sharpCliffCount > 0 ? 'text-rose-700' : 'text-emerald-700'
                }`}
              >
                {sar.sharpCliffCount}
              </div>
              <div className="mt-0.5 text-[11px] font-mono text-slate-500">
                High-Leverage MedChem Pairs
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
              <div className="text-[11px] text-slate-500">{copy.kpiMeanSim}</div>
              <div className="mt-1 text-xl font-mono font-bold tabular-nums text-slate-900">
                {(sar.meanTanimoto * 100).toFixed(1)}%
              </div>
              <div className="mt-0.5 text-[11px] font-mono text-slate-500">
                Morgan ECFP4 (2048-bit)
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
              <div className="text-[11px] text-slate-500">{copy.kpiTopSali}</div>
              <div
                data-testid="sali-top-score"
                className="mt-1 text-xl font-mono font-bold tabular-nums text-blue-700"
              >
                {sar.topCliff ? sar.topCliff.saliScore.toFixed(1) : '—'}
              </div>
              <div className="mt-0.5 text-[11px] font-mono text-slate-500 truncate">
                {sar.topCliff ? `|ΔP| = ${sar.topCliff.deltaProp}` : ''}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
            {/* Left: Activity Cliff Scatter SVG */}
            <div className="xl:col-span-5 bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2">
              <div className="text-xs font-semibold text-slate-800">
                SALI Cliff Map (Tanimoto vs |ΔP|)
              </div>
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full h-auto bg-white rounded-md border border-slate-200"
                role="img"
                aria-label="SAR Activity Cliff Scatter Plot"
              >
                {/* Activity Cliff Zone (Top-Right: High Similarity >= 0.4, Large ΔP) */}
                <rect
                  x={toX(0.4)}
                  y={padT}
                  width={svgW - padR - toX(0.4)}
                  height={innerH * 0.55}
                  fill="#fff1f2"
                />
                <text
                  x={svgW - padR - 5}
                  y={padT + 11}
                  textAnchor="end"
                  fontSize="8"
                  fontWeight="600"
                  fill="#be123c"
                  fontFamily="monospace"
                >
                  ACTIVITY CLIFF ZONE
                </text>

                {[0, 0.25, 0.5, 0.75, 1].map((sim) => {
                  const x = toX(sim);
                  return (
                    <g key={sim}>
                      <line x1={x} y1={padT} x2={x} y2={padT + innerH} stroke="#f1f5f9" strokeWidth={1} />
                      <text
                        x={x}
                        y={svgH - 10}
                        textAnchor="middle"
                        fontSize="8.5"
                        fill="#64748b"
                        fontFamily="monospace"
                      >
                        {sim.toFixed(2)}
                      </text>
                    </g>
                  );
                })}
                {[0, 0.5, 1].map((frac) => {
                  const v = Number((maxDelta * frac).toFixed(1));
                  const y = toY(v);
                  return (
                    <g key={frac}>
                      <line x1={padL} y1={y} x2={svgW - padR} y2={y} stroke="#f1f5f9" strokeWidth={1} />
                      <text
                        x={padL - 6}
                        y={y + 3}
                        textAnchor="end"
                        fontSize="8.5"
                        fill="#64748b"
                        fontFamily="monospace"
                      >
                        {v}
                      </text>
                    </g>
                  );
                })}

                {sar.pairs.slice(0, 20).map((p, idx) => {
                  const cx = toX(p.tanimoto);
                  const cy = toY(p.deltaProp);
                  const fill =
                    p.cliffClass === 'SHARP_CLIFF'
                      ? '#e11d48'
                      : p.cliffClass === 'MODERATE_SENSITIVITY'
                        ? '#d97706'
                        : '#2563eb';
                  return (
                    <circle
                      key={p.id}
                      cx={cx}
                      cy={cy}
                      r={idx === 0 ? 6 : 4.5}
                      fill={fill}
                      fillOpacity={idx === 0 ? 0.92 : 0.72}
                      stroke={idx === 0 ? '#0f172a' : '#ffffff'}
                      strokeWidth={idx === 0 ? 1.8 : 1.2}
                    />
                  );
                })}
              </svg>
            </div>

            {/* Right: Top Activity Cliff Table */}
            <div className="xl:col-span-7 space-y-2">
              <div className="text-xs font-semibold text-slate-800">{copy.matrixTitle}</div>
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500">
                      <th className="py-2 px-3 font-medium whitespace-nowrap">{copy.colPair}</th>
                      <th className="py-2 px-3 font-medium text-right whitespace-nowrap">{copy.colTanimoto}</th>
                      <th className="py-2 px-3 font-medium text-right whitespace-nowrap">{copy.colDelta}</th>
                      <th className="py-2 px-3 font-medium text-right whitespace-nowrap">{copy.colSali}</th>
                      <th className="py-2 px-3 font-medium whitespace-nowrap">{copy.colDriver}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sar.pairs.slice(0, 6).map((p) => {
                      const badge = cliffBadge(p.cliffClass);
                      return (
                        <tr key={p.id} className="hover:bg-slate-50/70">
                          <td className="py-2 px-3">
                            <div className="font-semibold text-slate-900 truncate max-w-[185px]">
                              {p.molAName.split('(')[0].trim()} ↔ {p.molBName.split('(')[0].trim()}
                            </div>
                            <div className={`text-[10px] font-mono whitespace-nowrap ${badge.cls}`}>{badge.text}</div>
                          </td>
                          <td className="py-2 px-3 font-mono tabular-nums text-right whitespace-nowrap text-slate-700">
                            {(p.tanimoto * 100).toFixed(1)}%
                          </td>
                          <td className="py-2 px-3 font-mono tabular-nums text-right whitespace-nowrap text-slate-800">
                            {p.deltaProp}
                            <div className="text-[10px] text-slate-400">
                              {p.valA} → {p.valB}
                            </div>
                          </td>
                          <td className="py-2 px-3 font-mono font-bold tabular-nums text-right whitespace-nowrap text-blue-700">
                            {p.saliScore.toFixed(1)}
                          </td>
                          <td className="py-2 px-3 text-[11px] font-mono text-slate-600">
                            {p.structuralDriverHint}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
};
