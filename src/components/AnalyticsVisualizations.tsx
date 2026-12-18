import React, { useMemo, useState } from 'react';
import { Compass, Grid } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { ANALYTICS_TRANSLATIONS } from '../i18n/analyticsTranslations';
import { localizeCandidateName } from '../i18n/localizedDatasets';
import {
  buildPairwiseSarComparison,
  computeParetoFront,
  computeSimilarityAndSarMatrix,
} from '../scientific/analytics';
import type { CandidateEvaluation } from '../scientific/types';

type AxisMode = 'logS_qed' | 'logS_safety' | 'qed_safety';

interface ParetoFrontCardProps {
  evaluations: CandidateEvaluation[];
  selectedId: string;
  onSelect: (moleculeId: string) => void;
}

export const ParetoFrontCard: React.FC<ParetoFrontCardProps> = ({
  evaluations,
  selectedId,
  onSelect,
}) => {
  const { locale } = useI18n();
  const p = ANALYTICS_TRANSLATIONS[locale].pareto;
  const [axisMode, setAxisMode] = useState<AxisMode>('logS_qed');

  const pareto = useMemo(() => computeParetoFront(evaluations), [evaluations]);

  // Extract 2D projection coordinates
  const projected = useMemo(() => {
    const raw = pareto.points.map((pt) => {
      const xVal = axisMode === 'qed_safety' ? pt.qed : pt.logS;
      const yVal = axisMode === 'logS_qed' ? pt.qed : pt.safetyScore;
      return { ...pt, xVal, yVal };
    });

    const xs = raw.map((r) => r.xVal);
    const ys = raw.map((r) => r.yVal);
    const xMin = xs.length ? Math.min(...xs) : -8;
    const xMax = xs.length ? Math.max(...xs) : 0;
    const yMin = ys.length ? Math.min(...ys) : 0;
    const yMax = ys.length ? Math.max(...ys) : 1;

    const xPad = Math.max((xMax - xMin) * 0.18, axisMode === 'qed_safety' ? 0.08 : 0.6);
    const yPad = Math.max((yMax - yMin) * 0.18, 0.08);

    const domainX: [number, number] = [
      axisMode === 'qed_safety' ? Math.max(0, xMin - xPad) : xMin - xPad,
      axisMode === 'qed_safety' ? Math.min(1, xMax + xPad) : xMax + xPad,
    ];
    const domainY: [number, number] = [
      Math.max(0, yMin - yPad),
      Math.min(1, yMax + yPad),
    ];

    const W = 560;
    const H = 290;
    const padL = 56;
    const padR = 24;
    const padT = 22;
    const padB = 42;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const scaleX = (v: number) =>
      padL + ((v - domainX[0]) / Math.max(domainX[1] - domainX[0], 1e-6)) * plotW;
    const scaleY = (v: number) =>
      padT + plotH - ((v - domainY[0]) / Math.max(domainY[1] - domainY[0], 1e-6)) * plotH;

    const plotted = raw.map((r) => ({
      ...r,
      cx: scaleX(r.xVal),
      cy: scaleY(r.yVal),
    }));

    // Build front polyline sorted by x ascending for Pareto optimal points
    const frontLinePoints = plotted
      .filter((pt) => pt.isParetoOptimal)
      .sort((a, b) => a.xVal - b.xVal)
      .map((pt) => `${pt.cx.toFixed(1)},${pt.cy.toFixed(1)}`)
      .join(' ');

    return {
      W,
      H,
      padL,
      padR,
      padT,
      padB,
      plotW,
      plotH,
      domainX,
      domainY,
      plotted,
      frontLinePoints,
    };
  }, [pareto, axisMode]);

  const xAxisLabel = axisMode === 'qed_safety' ? p.yQed : p.xLogS;
  const yAxisLabel = axisMode === 'logS_qed' ? p.yQed : p.safetyAxis;

  return (
    <section
      aria-label={p.title}
      data-testid="pareto-front-card"
      className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-blue-700 shrink-0" />
            <h2 className="text-base font-semibold text-slate-900">{p.title}</h2>
          </div>
          <p className="text-xs text-slate-500 leading-relaxed">{p.subtitle}</p>
        </div>

        <div
          role="group"
          aria-label={p.axisModeLabel}
          className="flex items-center gap-1 p-1 bg-slate-100 rounded-md self-start shrink-0"
        >
          {(
            [
              ['logS_qed', p.modeLogSQed],
              ['logS_safety', p.modeLogSSafety],
              ['qed_safety', p.modeQedSafety],
            ] as [AxisMode, string][]
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              data-testid={`pareto-axis-${mode}`}
              onClick={() => setAxisMode(mode)}
              className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                axisMode === mode
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Summary Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-slate-50 border border-slate-200 rounded px-3 py-2">
        <span className="font-medium text-slate-800">
          ● {p.frontCountPrefix}{' '}
          <strong className="font-mono text-blue-700">{pareto.frontCount}</strong> /{' '}
          <span className="font-mono">{pareto.points.length}</span> {p.frontCountSuffix}
        </span>
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block" />
            {p.legendOptimal}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-400 inline-block" />
            {p.legendDominated}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 border-t-2 border-dashed border-blue-600 inline-block" />
            {p.legendFrontier}
          </span>
        </div>
      </div>

      {/* Interactive SVG Pareto Plot */}
      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${projected.W} ${projected.H}`}
          className="w-full h-auto max-h-[300px] select-none"
          role="img"
          aria-label={p.title}
        >
          {/* Grid lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const gx = projected.padL + t * projected.plotW;
            const gy = projected.padT + (1 - t) * projected.plotH;
            const xv = projected.domainX[0] + t * (projected.domainX[1] - projected.domainX[0]);
            const yv = projected.domainY[0] + t * (projected.domainY[1] - projected.domainY[0]);
            return (
              <g key={t}>
                <line
                  x1={gx}
                  y1={projected.padT}
                  x2={gx}
                  y2={projected.padT + projected.plotH}
                  stroke="#e2e8f0"
                  strokeDasharray="3 3"
                />
                <line
                  x1={projected.padL}
                  y1={gy}
                  x2={projected.padL + projected.plotW}
                  y2={gy}
                  stroke="#e2e8f0"
                  strokeDasharray="3 3"
                />
                <text
                  x={gx}
                  y={projected.padT + projected.plotH + 16}
                  textAnchor="middle"
                  className="fill-slate-500 text-[10px] font-mono"
                >
                  {xv.toFixed(axisMode === 'qed_safety' ? 2 : 1)}
                </text>
                <text
                  x={projected.padL - 8}
                  y={gy + 3}
                  textAnchor="end"
                  className="fill-slate-500 text-[10px] font-mono"
                >
                  {yv.toFixed(2)}
                </text>
              </g>
            );
          })}

          {/* Axes */}
          <line
            x1={projected.padL}
            y1={projected.padT + projected.plotH}
            x2={projected.padL + projected.plotW}
            y2={projected.padT + projected.plotH}
            stroke="#94a3b8"
          />
          <line
            x1={projected.padL}
            y1={projected.padT}
            x2={projected.padL}
            y2={projected.padT + projected.plotH}
            stroke="#94a3b8"
          />

          {/* Axis Labels */}
          <text
            x={projected.padL + projected.plotW / 2}
            y={projected.H - 6}
            textAnchor="middle"
            className="fill-slate-600 text-[11px] font-medium"
          >
            {xAxisLabel}
          </text>
          <text
            x={14}
            y={projected.padT + projected.plotH / 2}
            textAnchor="middle"
            transform={`rotate(-90 14 ${projected.padT + projected.plotH / 2})`}
            className="fill-slate-600 text-[11px] font-medium"
          >
            {yAxisLabel}
          </text>

          {/* Pareto Frontier Polyline */}
          {pareto.frontCount >= 2 && (
            <polyline
              points={projected.frontLinePoints}
              fill="none"
              stroke="#1d4ed8"
              strokeWidth={2}
              strokeDasharray="5 4"
            />
          )}

          {/* Candidate Nodes */}
          {projected.plotted.map((pt) => {
            const isSelected = pt.moleculeId === selectedId;
            const shortName = localizeCandidateName(pt.moleculeId, pt.name, locale).split(' (')[0];
            const radius = isSelected ? 8.5 : pt.isParetoOptimal ? 7 : 5.5;
            const fill = pt.isParetoOptimal ? '#1d4ed8' : '#94a3b8';
            return (
              <g
                key={pt.moleculeId}
                onClick={() => onSelect(pt.moleculeId)}
                className="cursor-pointer"
              >
                {isSelected && (
                  <circle
                    cx={pt.cx}
                    cy={pt.cy}
                    r={radius + 5}
                    fill="none"
                    stroke="#2563eb"
                    strokeWidth={2}
                    strokeOpacity={0.4}
                  />
                )}
                <circle
                  cx={pt.cx}
                  cy={pt.cy}
                  r={radius}
                  fill={fill}
                  stroke="#ffffff"
                  strokeWidth={2}
                />
                <text
                  x={pt.cx}
                  y={pt.cy - radius - 5}
                  textAnchor="middle"
                  className={`text-[10px] font-medium ${
                    pt.isParetoOptimal ? 'fill-slate-900 font-semibold' : 'fill-slate-500'
                  }`}
                >
                  #{pt.rank} {shortName}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Pareto Front Candidate Pills / List */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-slate-100">
        {pareto.points.map((pt) => {
          const locName = localizeCandidateName(pt.moleculeId, pt.name, locale).split(' (')[0];
          const isSelected = pt.moleculeId === selectedId;
          return (
            <button
              key={pt.moleculeId}
              type="button"
              onClick={() => onSelect(pt.moleculeId)}
              className={`flex items-center justify-between gap-2 px-3 py-2 rounded border text-left text-xs transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-blue-50/70 border-blue-300'
                  : 'bg-white border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="min-w-0">
                <div className="font-semibold text-slate-900 truncate">
                  #{pt.rank} {locName}
                </div>
                <div className="text-[11px] font-mono text-slate-500">
                  LogS {pt.logS.toFixed(2)} · QED {pt.qed.toFixed(2)} · Safe{' '}
                  {(pt.safetyScore * 100).toFixed(0)}%
                </div>
              </div>
              <span
                className={`text-[11px] font-medium shrink-0 ${
                  pt.isParetoOptimal ? 'text-blue-700' : 'text-slate-500'
                }`}
              >
                {pt.isParetoOptimal ? `★ ${p.frontBadge}` : `F${pt.paretoFront} · ${p.dominatedBadge}`}
              </span>
            </button>
          );
        })}
      </div>

      <p className="text-[11px] text-slate-400">{p.clickHint}</p>
    </section>
  );
};

interface TanimotoSarCardProps {
  evaluations: CandidateEvaluation[];
  onSelectMolecule: (moleculeId: string) => void;
}

function similarityToCellStyle(sim: number, isDiagonal: boolean): React.CSSProperties {
  if (isDiagonal) {
    return { backgroundColor: '#1e3a8a', color: '#ffffff' };
  }
  if (sim >= 0.6) return { backgroundColor: '#1d4ed8', color: '#ffffff' };
  if (sim >= 0.4) return { backgroundColor: '#3b82f6', color: '#ffffff' };
  if (sim >= 0.25) return { backgroundColor: '#93c5fd', color: '#0f172a' };
  if (sim >= 0.15) return { backgroundColor: '#dbeafe', color: '#0f172a' };
  return { backgroundColor: '#f8fafc', color: '#475569' };
}

export const TanimotoSarCard: React.FC<TanimotoSarCardProps> = ({
  evaluations,
  onSelectMolecule,
}) => {
  const { locale } = useI18n();
  const s = ANALYTICS_TRANSLATIONS[locale].sar;
  const [threshold, setThreshold] = useState<number>(0.35);
  const [pairIndices, setPairIndices] = useState<[number, number]>([0, 1]);

  const matrixEvals = useMemo(() => evaluations.slice(0, 20), [evaluations]);
  const sar = useMemo(
    () => computeSimilarityAndSarMatrix(matrixEvals, threshold),
    [matrixEvals, threshold]
  );

  const safeIdxA = pairIndices[0] < matrixEvals.length ? pairIndices[0] : 0;
  const safeIdxB =
    pairIndices[1] < matrixEvals.length && pairIndices[1] !== safeIdxA
      ? pairIndices[1]
      : matrixEvals.length > 1
        ? safeIdxA === 0
          ? 1
          : 0
        : 0;

  const selectedPair = useMemo(() => {
    if (matrixEvals.length < 2) return null;
    return buildPairwiseSarComparison(matrixEvals[safeIdxA], matrixEvals[safeIdxB]);
  }, [matrixEvals, safeIdxA, safeIdxB]);

  const formatSigned = (val: number, suffix = '', invertGood = false) => {
    const sign = val > 0 ? '+' : '';
    const isGood = invertGood ? val < 0 : val > 0;
    const cls =
      val === 0
        ? 'text-slate-500'
        : isGood
          ? 'text-emerald-700 font-semibold'
          : 'text-rose-700 font-semibold';
    return (
      <span className={`font-mono tabular-nums ${cls}`}>
        {sign}
        {val}
        {suffix}
      </span>
    );
  };

  if (evaluations.length < 2) {
    return (
      <section
        aria-label={s.title}
        className="bg-white border border-slate-200 rounded-lg p-5 text-xs text-slate-500"
      >
        {s.needTwoNotice}
      </section>
    );
  }

  return (
    <section
      aria-label={s.title}
      data-testid="tanimoto-sar-card"
      className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Grid className="w-4 h-4 text-blue-700 shrink-0" />
            <h2 className="text-base font-semibold text-slate-900">{s.title}</h2>
          </div>
          <p className="text-xs text-slate-500 leading-relaxed">{s.subtitle}</p>
        </div>

        <div className="flex items-center gap-1.5 text-xs shrink-0 self-start">
          <span className="text-slate-500 text-[11px]">{s.thresholdLabel}</span>
          {[0.25, 0.35, 0.5].map((th) => (
            <button
              key={th}
              type="button"
              onClick={() => setThreshold(th)}
              className={`px-2 py-1 text-[11px] font-mono rounded border cursor-pointer ${
                threshold === th
                  ? 'bg-blue-700 text-white border-blue-700'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              {th.toFixed(2)}
            </button>
          ))}
        </div>
      </div>

      {/* Heatmap Matrix + Pairwise SAR Delta Inspector */}
      <div className="space-y-4">
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-xs font-semibold text-slate-900">
              {s.heatmapTitle}
              {evaluations.length > 20 && (
                <span className="ml-2 font-mono font-normal text-[11px] text-blue-700">
                  (Top 20 / {evaluations.length})
                </span>
              )}
            </h3>
            <span className="text-[11px] text-slate-400">{s.heatmapHint}</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[11px] font-mono">
              <thead>
                <tr>
                  <th className="p-1.5 text-left text-slate-400 font-normal">ID</th>
                  {matrixEvals.map((ev, j) => (
                    <th
                      key={ev.moleculeId}
                      className="p-1.5 text-center font-semibold text-slate-700 whitespace-nowrap"
                    >
                      #{ev.rank}
                      <span className="hidden sm:inline text-slate-400 font-normal ml-1">
                        {localizeCandidateName(ev.moleculeId, ev.name, locale).split(' ')[0].slice(0, 8)}
                      </span>
                      <span className="sr-only">Col {j}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {matrixEvals.map((rowEv, i) => {
                  const shortRow = localizeCandidateName(rowEv.moleculeId, rowEv.name, locale).split(
                    ' ('
                  )[0];
                  return (
                    <tr key={rowEv.moleculeId}>
                      <td className="p-1.5 pr-2 font-sans font-medium text-slate-800 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onSelectMolecule(rowEv.moleculeId)}
                          className="hover:text-blue-700 hover:underline cursor-pointer"
                        >
                          #{rowEv.rank} {shortRow.slice(0, 14)}
                        </button>
                      </td>
                      {matrixEvals.map((colEv, j) => {
                        const sim = sar.matrix[i]?.[j] ?? 0;
                        const isDiag = i === j;
                        const isSelectedCell =
                          !isDiag &&
                          ((i === safeIdxA && j === safeIdxB) ||
                            (i === safeIdxB && j === safeIdxA));
                        return (
                          <td key={colEv.moleculeId} className="p-0.5 text-center">
                            <button
                              type="button"
                              disabled={isDiag}
                              data-testid={`tanimoto-cell-${i}-${j}`}
                              onClick={() => setPairIndices([i, j])}
                              style={similarityToCellStyle(sim, isDiag)}
                              className={`w-full py-1.5 px-1 rounded-xs tabular-nums transition-all ${
                                isDiag ? 'cursor-default' : 'cursor-pointer hover:opacity-90'
                              } ${isSelectedCell ? 'ring-2 ring-amber-500 ring-offset-1' : ''}`}
                            >
                              {sim.toFixed(2)}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Selected Pair SAR Property Delta Card */}
        {selectedPair && (
          <div
            data-testid="sar-pair-detail"
            className="bg-slate-50 border border-slate-200 rounded-md p-3.5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-slate-900">
                {s.pairDetailTitle}:{' '}
                <span className="text-blue-700">
                  {localizeCandidateName(selectedPair.molAId, selectedPair.molAName, locale).split(
                    ' ('
                  )[0]}
                </span>{' '}
                →{' '}
                <span className="text-indigo-700">
                  {localizeCandidateName(selectedPair.molBId, selectedPair.molBName, locale).split(
                    ' ('
                  )[0]}
                </span>
              </div>
              <div className="flex items-center gap-2 text-[11px] font-mono">
                <span className="text-slate-600">
                  {s.tanimotoLabel}:{' '}
                  <strong className="text-slate-900">{selectedPair.tanimoto.toFixed(3)}</strong>
                </span>
                <span
                  className={
                    selectedPair.isPropertyCliff
                      ? 'text-amber-700 font-semibold'
                      : 'text-emerald-700 font-medium'
                  }
                >
                  {selectedPair.isPropertyCliff ? `▲ ${s.cliffBadge}` : `● ${s.smoothBadge}`}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 text-xs">
              <div className="bg-white border border-slate-200 rounded p-2">
                <div className="text-[10px] text-slate-500">{s.deltaMw}</div>
                <div className="mt-0.5">{formatSigned(selectedPair.deltaMw)}</div>
              </div>
              <div className="bg-white border border-slate-200 rounded p-2">
                <div className="text-[10px] text-slate-500">{s.deltaLogP}</div>
                <div className="mt-0.5">{formatSigned(selectedPair.deltaLogP, '', true)}</div>
              </div>
              <div className="bg-white border border-slate-200 rounded p-2">
                <div className="text-[10px] text-slate-500">{s.deltaLogS}</div>
                <div className="mt-0.5">{formatSigned(selectedPair.deltaLogS)}</div>
              </div>
              <div className="bg-white border border-slate-200 rounded p-2">
                <div className="text-[10px] text-slate-500">{s.deltaQed}</div>
                <div className="mt-0.5">{formatSigned(selectedPair.deltaQed)}</div>
              </div>
              <div className="bg-white border border-slate-200 rounded p-2">
                <div className="text-[10px] text-slate-500">{s.deltaTox}</div>
                <div className="mt-0.5">
                  {formatSigned(Math.round(selectedPair.deltaToxRisk * 1000) / 10, '%', true)}
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded p-2">
                <div className="text-[10px] text-slate-500">{s.deltaScore}</div>
                <div className="mt-0.5">{formatSigned(selectedPair.deltaCompositeScore)}</div>
              </div>
            </div>
          </div>
        )}

        {/* Scaffold Clusters Summary */}
        <div className="space-y-2 pt-2 border-t border-slate-100">
          <h3 className="text-xs font-semibold text-slate-900">
            {s.clustersTitle} ({sar.clusters.length})
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {sar.clusters.map((cl) => (
              <div
                key={cl.clusterId}
                className="border border-slate-200 rounded p-2.5 text-xs space-y-1 bg-white"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-blue-700">
                    {s.clusterLabelPrefix} {cl.label} ({cl.memberIds.length})
                  </span>
                  <span className="text-[11px] font-mono text-slate-500">
                    {s.meanScoreLabel} {cl.meanScore.toFixed(1)} · {s.intraSimLabel}{' '}
                    {cl.meanIntraSimilarity.toFixed(2)}
                  </span>
                </div>
                <div className="text-[11px] text-slate-600 truncate">
                  {cl.memberIds
                    .map(
                      (id, idx) =>
                        localizeCandidateName(id, cl.memberNames[idx], locale).split(' (')[0]
                    )
                    .join(' · ')}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
