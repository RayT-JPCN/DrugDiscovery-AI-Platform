import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  GitCompareArrows,
  Layers,
  Plus,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  applyWinningMmpTransform,
  computeParetoFrontier,
  mineMatchedMolecularPairs,
  PARETO_AXES,
  type MatchedMolecularPair,
  type ParetoAxisKey,
  type ParetoPoint,
} from '../scientific/paretoMmpEngine';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';
import { useI18n } from '../i18n/I18nContext';

interface ParetoMmpAnalyzerCardProps {
  evaluations: CandidateEvaluation[];
  target: ProteinTarget;
  onSelectMolecule?: (moleculeId: string) => void;
  onAddToPool?: (name: string, smiles: string) => void;
}

export const ParetoMmpAnalyzerCard: React.FC<ParetoMmpAnalyzerCardProps> = ({
  evaluations,
  target,
  onSelectMolecule,
  onAddToPool,
}) => {
  const { locale } = useI18n();
  const isEn = locale === 'en';

  const [xAxisKey, setXAxisKey] = useState<ParetoAxisKey>('moaScore');
  const [yAxisKey, setYAxisKey] = useState<ParetoAxisKey>('esolLogS');
  const [hoveredPointId, setHoveredPointId] = useState<string | null>(null);
  const [appliedToast, setAppliedToast] = useState<string | null>(null);

  const frontier = useMemo(
    () => computeParetoFrontier(evaluations, target, xAxisKey, yAxisKey),
    [evaluations, target, xAxisKey, yAxisKey]
  );

  const mmpPairs = useMemo(
    () => mineMatchedMolecularPairs(evaluations, target, 6),
    [evaluations, target]
  );

  const lead = evaluations[0];

  const svgWidth = 540;
  const svgHeight = 290;
  const padL = 54;
  const padR = 24;
  const padT = 22;
  const padB = 42;
  const plotW = svgWidth - padL - padR;
  const plotH = svgHeight - padT - padB;

  const mapX = (val: number) => {
    const span = frontier.xMax - frontier.xMin || 1;
    const norm = (val - frontier.xMin) / span;
    // If lower is better (e.g. Docking ΔG), map better values to the RIGHT so top-right is always optimal
    const visualNorm = frontier.xAxis.higherIsBetter ? norm : 1 - norm;
    return padL + visualNorm * plotW;
  };

  const mapY = (val: number) => {
    const span = frontier.yMax - frontier.yMin || 1;
    const norm = (val - frontier.yMin) / span;
    const visualNorm = frontier.yAxis.higherIsBetter ? norm : 1 - norm;
    return padT + (1 - visualNorm) * plotH;
  };

  const front1Polyline = useMemo(() => {
    const f1 = frontier.points
      .filter((p) => p.paretoFront === 1)
      .map((p) => ({ x: mapX(p.xRaw), y: mapY(p.yRaw) }))
      .sort((a, b) => a.x - b.x);
    return f1.map((pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(' ');
  }, [frontier]);

  const activePoint: ParetoPoint | undefined = useMemo(() => {
    if (hoveredPointId) {
      return frontier.points.find((p) => p.moleculeId === hoveredPointId);
    }
    return frontier.points.find((p) => p.paretoFront === 1) ?? frontier.points[0];
  }, [frontier.points, hoveredPointId]);

  const handleApplyMmp = (pair: MatchedMolecularPair) => {
    if (!lead || !onAddToPool) return;
    const result = applyWinningMmpTransform(lead.smiles, lead.name, pair.suggestedRGroup);
    if (result.success && result.analogName && result.analogSmiles) {
      onAddToPool(result.analogName, result.analogSmiles);
      setAppliedToast(
        isEn
          ? `Imported MMP analog "${result.analogName}" into candidate pool`
          : `已将 MMP 优势衍生物「${result.analogName}」一键导入候选池并自动重排`
      );
      window.setTimeout(() => setAppliedToast(null), 3800);
    } else {
      setAppliedToast(
        isEn
          ? `Transform +${pair.suggestedRGroup} had no open valence on ${lead.name}`
          : `当前先导分子 ${lead.name} 暂无可挂载 +${pair.suggestedRGroup} 的开放碳位`
      );
      window.setTimeout(() => setAppliedToast(null), 3200);
    }
  };

  return (
    <section
      id="pareto-mmp-section"
      data-testid="pareto-mmp-card"
      className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden"
    >
      {/* Header */}
      <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-700">
            <Layers className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {isEn
                ? 'Multi-Objective Pareto Frontier & Matched Molecular Pair (MMP / ΔΔG)'
                : '多目标帕累托前沿与匹配分子对（MMP / FEP-Proxy ΔΔG）量化引擎'}
            </h3>
            <p className="text-xs text-slate-500">
              {isEn
                ? `Non-dominated trade-off analysis across ${evaluations.length} candidates for ${target.symbol} — top-right corner is Pareto-optimal.`
                : `基于 ${target.symbol} 全部 ${evaluations.length} 个候选体自动划分帕累托前沿（右上角为最优均衡区），并挖掘构效跃升的匹配分子对。`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 text-xs text-slate-600">
            <span className="font-semibold">X:</span>
            <select
              data-testid="pareto-x-select"
              value={xAxisKey}
              onChange={(e) => setXAxisKey(e.target.value as ParetoAxisKey)}
              className="px-2 py-1 text-xs border border-slate-300 rounded-md bg-white text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            >
              {PARETO_AXES.map((a) => (
                <option key={a.key} value={a.key}>
                  {isEn ? a.labelEn : a.labelZh}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1.5 text-xs text-slate-600">
            <span className="font-semibold">Y:</span>
            <select
              data-testid="pareto-y-select"
              value={yAxisKey}
              onChange={(e) => setYAxisKey(e.target.value as ParetoAxisKey)}
              className="px-2 py-1 text-xs border border-slate-300 rounded-md bg-white text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            >
              {PARETO_AXES.map((a) => (
                <option key={a.key} value={a.key}>
                  {isEn ? a.labelEn : a.labelZh}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* Main 2-column grid */}
      <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Interactive 2D Pareto Frontier SVG */}
        <div className="lg:col-span-6 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" />
                {isEn ? `Front 1 Optimal (${frontier.front1Ids.length})` : `Front 1 帕累托最优 (${frontier.front1Ids.length})`}
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-amber-700">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
                {isEn ? `Front 2 Near (${frontier.front2Ids.length})` : `Front 2 次优 (${frontier.front2Ids.length})`}
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-500">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-300 inline-block" />
                {isEn ? 'Dominated' : '被支配'}
              </span>
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              {isEn ? 'Optimal → Top-Right' : '最优方向 → 右上角'}
            </span>
          </div>

          <div className="border border-slate-200 rounded-lg bg-slate-50/40 p-2 overflow-x-auto">
            <svg
              data-testid="pareto-svg-plot"
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              className="w-full h-auto min-w-[320px] select-none"
              role="img"
              aria-label="Multi-Objective Pareto Frontier Scatter Plot"
            >
              {/* Grid lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const gx = padL + t * plotW;
                const gy = padT + (1 - t) * plotH;
                const xTickVal = frontier.xAxis.higherIsBetter
                  ? frontier.xMin + t * (frontier.xMax - frontier.xMin)
                  : frontier.xMax - t * (frontier.xMax - frontier.xMin);
                const yTickVal = frontier.yAxis.higherIsBetter
                  ? frontier.yMin + t * (frontier.yMax - frontier.yMin)
                  : frontier.yMax - t * (frontier.yMax - frontier.yMin);
                return (
                  <g key={t}>
                    <line
                      x1={gx}
                      y1={padT}
                      x2={gx}
                      y2={padT + plotH}
                      stroke="#e2e8f0"
                      strokeDasharray="3 3"
                    />
                    <line
                      x1={padL}
                      y1={gy}
                      x2={padL + plotW}
                      y2={gy}
                      stroke="#e2e8f0"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={gx}
                      y={padT + plotH + 15}
                      textAnchor="middle"
                      fontSize="10"
                      fill="#64748b"
                    >
                      {xTickVal.toFixed(1)}
                    </text>
                    <text
                      x={padL - 8}
                      y={gy + 3}
                      textAnchor="end"
                      fontSize="10"
                      fill="#64748b"
                    >
                      {yTickVal.toFixed(1)}
                    </text>
                  </g>
                );
              })}

              {/* Axes border */}
              <rect
                x={padL}
                y={padT}
                width={plotW}
                height={plotH}
                fill="none"
                stroke="#cbd5e1"
                strokeWidth="1"
              />

              {/* Optimal zone subtle highlight */}
              <rect
                x={padL + plotW * 0.65}
                y={padT}
                width={plotW * 0.35}
                height={plotH * 0.35}
                fill="#10b981"
                fillOpacity="0.06"
              />
              <text
                x={padL + plotW - 6}
                y={padT + 14}
                textAnchor="end"
                fontSize="9.5"
                fontWeight="600"
                fill="#047857"
              >
                {isEn ? 'PARETO SWEET SPOT' : '帕累托优选区'}
              </text>

              {/* Front 1 connecting line */}
              {front1Polyline && (
                <polyline
                  points={front1Polyline}
                  fill="none"
                  stroke="#059669"
                  strokeWidth="2"
                  strokeDasharray="5 3"
                />
              )}

              {/* Scatter points */}
              {frontier.points.map((pt) => {
                const cx = mapX(pt.xRaw);
                const cy = mapY(pt.yRaw);
                const isSelected = activePoint?.moleculeId === pt.moleculeId;
                const fill =
                  pt.paretoFront === 1
                    ? '#059669'
                    : pt.paretoFront === 2
                    ? '#d97706'
                    : '#94a3b8';
                const radius = pt.paretoFront === 1 ? 6 : pt.paretoFront === 2 ? 4.5 : 3.5;
                return (
                  <g
                    key={pt.moleculeId}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredPointId(pt.moleculeId)}
                    onClick={() => {
                      setHoveredPointId(pt.moleculeId);
                      onSelectMolecule?.(pt.moleculeId);
                    }}
                  >
                    {isSelected && (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={radius + 4}
                        fill="none"
                        stroke={fill}
                        strokeWidth="1.5"
                        strokeOpacity="0.6"
                      />
                    )}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={radius}
                      fill={fill}
                      stroke="#ffffff"
                      strokeWidth="1.2"
                    />
                    {pt.paretoFront === 1 && (() => {
                      const placeLeft = cx > padL + plotW - 120;
                      return (
                        <text
                          x={placeLeft ? cx - 9 : cx + 8}
                          y={cy + 3}
                          textAnchor={placeLeft ? 'end' : 'start'}
                          fontSize="9.5"
                          fontWeight="600"
                          fill="#0f172a"
                        >
                          #{pt.rank} {pt.name.split(' ')[0].slice(0, 14)}
                        </text>
                      );
                    })()}
                  </g>
                );
              })}

              {/* Axis labels */}
              <text
                x={padL + plotW / 2}
                y={svgHeight - 8}
                textAnchor="middle"
                fontSize="11"
                fontWeight="600"
                fill="#334155"
              >
                {isEn ? frontier.xAxis.labelEn : frontier.xAxis.labelZh} ({frontier.xAxis.unit})
                {!frontier.xAxis.higherIsBetter ? (isEn ? ' [Lower = Better →]' : ' [越低越优 →]') : ''}
              </text>
              <text
                x={14}
                y={padT + plotH / 2}
                textAnchor="middle"
                fontSize="11"
                fontWeight="600"
                fill="#334155"
                transform={`rotate(-90 14 ${padT + plotH / 2})`}
              >
                {isEn ? frontier.yAxis.labelEn : frontier.yAxis.labelZh} ({frontier.yAxis.unit})
              </text>
            </svg>
          </div>

          {/* Active point inspection strip */}
          {activePoint && (
            <div className="px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <span className="font-bold text-slate-900">
                  #{activePoint.rank} {activePoint.name}
                </span>
                <span
                  className={`ml-2 px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                    activePoint.paretoFront === 1
                      ? 'bg-emerald-100 text-emerald-800'
                      : activePoint.paretoFront === 2
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  Front {activePoint.paretoFront}
                </span>
              </div>
              <div className="flex items-center gap-3 font-mono text-[11px] text-slate-700">
                <span>
                  {isEn ? frontier.xAxis.labelEn : frontier.xAxis.labelZh}:{' '}
                  <strong>{activePoint.xRaw}</strong>
                </span>
                <span>
                  {isEn ? frontier.yAxis.labelEn : frontier.yAxis.labelZh}:{' '}
                  <strong>{activePoint.yRaw}</strong>
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Right: Matched Molecular Pair (MMP) & FEP-Proxy ΔΔG Table */}
        <div className="lg:col-span-6 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <GitCompareArrows className="w-4 h-4 text-indigo-600" />
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                {isEn
                  ? 'Matched Molecular Pairs (MMP) & FEP-Proxy ΔΔG'
                  : '匹配分子对（MMP）基团转化规律 & FEP-Proxy ΔΔG'}
              </h4>
            </div>
            <span className="text-[11px] text-slate-500">
              {isEn ? 'ΔΔG < 0 kcal/mol = stronger binding' : 'ΔΔG < 0 kcal/mol 表示结合增强'}
            </span>
          </div>

          {appliedToast && (
            <div
              data-testid="mmp-applied-toast"
              className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>{appliedToast}</span>
            </div>
          )}

          <div className="border border-slate-200 rounded-lg overflow-x-auto">
            <table
              data-testid="mmp-pairs-table"
              className="w-full text-left border-collapse text-xs"
            >
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="py-2 px-3">{isEn ? 'Pair & Transform' : '分子对与基团转化'}</th>
                  <th className="py-2 px-2 text-right">{isEn ? 'ΔΔG' : 'ΔΔG'}</th>
                  <th className="py-2 px-2 text-right">{isEn ? 'ΔMPO / ΔLogS' : 'ΔMPO / ΔLogS'}</th>
                  <th className="py-2 px-3 text-right">{isEn ? 'Apply' : '一键应用'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {mmpPairs.map((pair, idx) => (
                  <tr key={pair.pairId} className="hover:bg-slate-50/70 align-top">
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-1 font-semibold text-slate-900 flex-wrap">
                        <span className="truncate max-w-[110px]" title={pair.fromName}>
                          {pair.fromName.split(' ')[0]}
                        </span>
                        <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" />
                        <span className="truncate max-w-[110px] text-indigo-700" title={pair.toName}>
                          {pair.toName.split(' ')[0]}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400">
                          Tc {pair.tanimoto.toFixed(2)}
                        </span>
                      </div>
                      <div className="text-[11px] font-medium text-slate-700 mt-0.5">
                        {pair.transformLabel}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                        {isEn ? pair.rationaleEn : pair.rationaleZh}
                      </p>
                    </td>
                    <td className="py-2.5 px-2 text-right whitespace-nowrap font-mono">
                      <span
                        className={`inline-flex items-center gap-0.5 font-bold ${
                          pair.deltaDeltaGKcalMol < 0 ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {pair.deltaDeltaGKcalMol < 0 ? (
                          <TrendingDown className="w-3 h-3" />
                        ) : (
                          <TrendingUp className="w-3 h-3" />
                        )}
                        {pair.deltaDeltaGKcalMol > 0 ? '+' : ''}
                        {pair.deltaDeltaGKcalMol.toFixed(2)}
                      </span>
                      <div className="text-[10px] text-slate-400">kcal/mol</div>
                    </td>
                    <td className="py-2.5 px-2 text-right whitespace-nowrap font-mono">
                      <div className="font-semibold text-emerald-700">
                        {pair.deltaMpo >= 0 ? '+' : ''}
                        {pair.deltaMpo.toFixed(1)} MPO
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {pair.deltaLogS >= 0 ? '+' : ''}
                        {pair.deltaLogS.toFixed(2)} LogS
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        data-testid={`mmp-apply-btn-${idx}`}
                        onClick={() => handleApplyMmp(pair)}
                        disabled={!lead || !onAddToPool}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-[11px] font-semibold transition-colors cursor-pointer"
                        title={
                          isEn
                            ? `Attach +${pair.suggestedRGroup} to current lead`
                            : `将 +${pair.suggestedRGroup} 优势基团一键嫁接到头号先导分子`
                        }
                      >
                        <Plus className="w-3 h-3" />
                        <span>+{pair.suggestedRGroup}</span>
                      </button>
                    </td>
                  </tr>
                ))}
                {mmpPairs.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-slate-400">
                      {isEn
                        ? 'At least 2 candidate molecules are needed to mine matched pairs.'
                        : '需要至少 2 个候选分子方可挖掘匹配分子对。'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="px-3 py-2 rounded-lg bg-indigo-50/60 border border-indigo-100 text-[11px] text-indigo-900 flex items-start gap-2">
            <Sparkles className="w-3.5 h-3.5 mt-0.5 text-indigo-600 shrink-0" />
            <span>
              {isEn
                ? 'Clicking any "+R-group" button applies the winning MMP bioisostere onto your #1 lead molecule using valency-checked SMILES editing and immediately re-scores the pool.'
                : '点击任意「+基团」按钮将通过价键校验把该优势 MMP 转化自动嫁接到当前头号先导分子上，并立即导入候选池完成全流程重评。'}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
