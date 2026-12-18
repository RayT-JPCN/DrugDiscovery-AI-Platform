import React, { useMemo, useState } from 'react';
import { Compass } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V121_COPY } from '../i18n/v121Translations';
import type { SavedResearchRun } from '../scientific/historyService';
import type { ResearchProjectRun } from '../scientific/types';
import type { ProgramPipelineCandidate } from '../scientific/v115Engine';
import {
  buildPortfolioMatrixPoints,
  type PortfolioMatrixPoint,
} from '../scientific/v121Engine';

interface PortfolioMatrixCardProps {
  currentRun?: ResearchProjectRun;
  savedRuns: SavedResearchRun[];
  pipelineItems: ProgramPipelineCandidate[];
}

function sourceFill(source: PortfolioMatrixPoint['source']): string {
  switch (source) {
    case 'CURRENT':
      return '#2563eb';
    case 'PIPELINE':
      return '#059669';
    case 'SAVED_RUN':
      return '#7c3aed';
    case 'BENCHMARK':
      return '#64748b';
  }
}

export const PortfolioMatrixCard: React.FC<PortfolioMatrixCardProps> = ({
  currentRun,
  savedRuns,
  pipelineItems,
}) => {
  const { locale } = useI18n();
  const copy = V121_COPY[locale].dossierAndPortfolio;

  const [includeBenchmarks, setIncludeBenchmarks] = useState<boolean>(true);
  const points = useMemo(
    () => buildPortfolioMatrixPoints(currentRun, savedRuns, pipelineItems, includeBenchmarks),
    [currentRun, savedRuns, pipelineItems, includeBenchmarks]
  );

  const [selectedId, setSelectedId] = useState<string>(points[0]?.id ?? '');
  const activePoint = points.find((p) => p.id === selectedId) ?? points[0] ?? null;

  // SVG Bubble Chart geometry
  const svgW = 580;
  const svgH = 290;
  const padL = 52;
  const padR = 26;
  const padT = 22;
  const padB = 38;
  const innerW = svgW - padL - padR;
  const innerH = svgH - padT - padB;

  const toX = (tpp: number) => padL + (Math.max(20, Math.min(100, tpp)) - 20) / 80 * innerW;
  const toY = (risk: number) => padT + innerH * (1 - Math.max(0, Math.min(100, risk)) / 100);
  const toR = (enpv: number) => Math.max(7, Math.min(20, 6 + Math.sqrt(Math.max(20, enpv)) * 0.45));

  const xSplit = toX(65);
  const ySplit = toY(45);

  const quadrantLabel = (q: PortfolioMatrixPoint['quadrant']) => {
    switch (q) {
      case 'STAR_PRIORITY':
        return { text: copy.quadrantStar, cls: 'text-emerald-700 font-semibold' };
      case 'HIGH_VALUE_DERISK':
        return { text: copy.quadrantDerisk, cls: 'text-amber-700 font-semibold' };
      case 'SAFE_INCREMENTAL':
        return { text: copy.quadrantSafe, cls: 'text-blue-700 font-semibold' };
      case 'REASSESS':
        return { text: copy.quadrantReassess, cls: 'text-rose-700 font-semibold' };
    }
  };

  return (
    <section
      data-testid="portfolio-matrix-card"
      className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-blue-700 shrink-0" />
            <h2 className="text-base font-semibold text-slate-900">{copy.portfolioTitle}</h2>
          </div>
          <p className="text-xs text-slate-500">{copy.portfolioSubtitle}</p>
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer shrink-0 select-none">
          <input
            type="checkbox"
            data-testid="portfolio-toggle-benchmarks"
            checked={includeBenchmarks}
            onChange={(e) => setIncludeBenchmarks(e.target.checked)}
            className="rounded border-slate-300 accent-blue-700"
          />
          <span>{copy.toggleBenchmarksLabel}</span>
        </label>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        {/* Left: SVG 2D Bubble Matrix */}
        <div className="xl:col-span-8 bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full h-auto bg-white rounded-md border border-slate-200"
            role="img"
            aria-label={copy.portfolioTitle}
          >
            {/* Ideal Star Priority Quadrant (Bottom-Right: High TPP >=65, Low Risk <=45) */}
            <rect
              x={xSplit}
              y={ySplit}
              width={svgW - padR - xSplit}
              height={padT + innerH - ySplit}
              fill="#ecfdf5"
            />
            <text
              x={svgW - padR - 6}
              y={padT + innerH - 7}
              textAnchor="end"
              fontSize="8.5"
              fontWeight="600"
              fill="#047857"
              fontFamily="monospace"
            >
              STAR PRIORITY (TPP≥65, Risk≤45)
            </text>

            {/* Quadrant divider dashed lines */}
            <line x1={xSplit} y1={padT} x2={xSplit} y2={padT + innerH} stroke="#94a3b8" strokeWidth={1} strokeDasharray="4 3" />
            <line x1={padL} y1={ySplit} x2={svgW - padR} y2={ySplit} stroke="#94a3b8" strokeWidth={1} strokeDasharray="4 3" />

            {/* Y Axis (Risk 0..100) */}
            {[0, 25, 50, 75, 100].map((v) => {
              const y = toY(v);
              return (
                <g key={v}>
                  <line x1={padL} y1={y} x2={svgW - padR} y2={y} stroke="#f1f5f9" strokeWidth={1} />
                  <text x={padL - 7} y={y + 3} textAnchor="end" fontSize="9" fill="#64748b" fontFamily="monospace">
                    {v}
                  </text>
                </g>
              );
            })}

            {/* X Axis (TPP 20..100) */}
            {[20, 40, 60, 80, 100].map((v) => {
              const x = toX(v);
              return (
                <g key={v}>
                  <line x1={x} y1={padT} x2={x} y2={padT + innerH} stroke="#f1f5f9" strokeWidth={1} />
                  <text x={x} y={svgH - 16} textAnchor="middle" fontSize="9" fill="#64748b" fontFamily="monospace">
                    {v}
                  </text>
                </g>
              );
            })}
            <text x={padL + innerW / 2} y={svgH - 4} textAnchor="middle" fontSize="9.5" fill="#475569">
              {copy.xAxisLabel}
            </text>
            <text
              x={14}
              y={padT + innerH / 2}
              textAnchor="middle"
              fontSize="9.5"
              fill="#475569"
              transform={`rotate(-90 14 ${padT + innerH / 2})`}
            >
              {copy.yAxisLabel}
            </text>

            {/* Portfolio Bubbles with Collision-Free Label Placement */}
            {(() => {
              const bubbles = points.map((pt) => {
                const cx = toX(pt.tppReadinessScore);
                const cy = toY(pt.clinicalRiskScore);
                const r = toR(pt.enpvUsdM);
                const shortTarget = pt.targetSymbol.split(/\s*\(/)[0].trim();
                const prefix = pt.source === 'BENCHMARK' ? 'Ref ' : '';
                const labelText = `${prefix}${shortTarget} ($${pt.enpvUsdM}M)`;
                return { pt, cx, cy, r, labelText };
              });

              const placedBoxes: Array<{ x1: number; y1: number; x2: number; y2: number }> = [
                // Reserve bottom-right STAR PRIORITY legend zone
                { x1: svgW - padR - 210, y1: padT + innerH - 22, x2: svgW - padR, y2: padT + innerH },
              ];

              const overlapsAny = (box: { x1: number; y1: number; x2: number; y2: number }, selfIdx: number) => {
                if (box.x1 < padL + 2 || box.x2 > svgW - padR - 2 || box.y1 < padT + 2 || box.y2 > padT + innerH - 4) {
                  return true;
                }
                for (const b of placedBoxes) {
                  if (!(box.x2 < b.x1 - 3 || box.x1 > b.x2 + 3 || box.y2 < b.y1 - 2 || box.y1 > b.y2 + 2)) {
                    return true;
                  }
                }
                for (let j = 0; j < bubbles.length; j += 1) {
                  if (j === selfIdx) continue;
                  const ob = bubbles[j];
                  const nearX = Math.max(box.x1, Math.min(ob.cx, box.x2));
                  const nearY = Math.max(box.y1, Math.min(ob.cy, box.y2));
                  if (Math.hypot(nearX - ob.cx, nearY - ob.cy) < ob.r + 2) return true;
                }
                return false;
              };

              const layouts = bubbles.map((b, idx) => {
                const estW = b.labelText.length * 5.4 + 10;
                const estH = 13;
                const baseCandidates: Array<{ x: number; y: number; anchor: 'middle' | 'start' | 'end' }> = [
                  { x: b.cx, y: b.cy - b.r - 7, anchor: 'middle' },
                  { x: b.cx, y: b.cy + b.r + 13, anchor: 'middle' },
                  { x: b.cx + b.r + 7, y: b.cy + 3, anchor: 'start' },
                  { x: b.cx - b.r - 7, y: b.cy + 3, anchor: 'end' },
                  { x: b.cx + b.r + 6, y: b.cy - b.r - 6, anchor: 'start' },
                  { x: b.cx - b.r - 6, y: b.cy - b.r - 6, anchor: 'end' },
                  { x: b.cx + b.r + 6, y: b.cy + b.r + 14, anchor: 'start' },
                  { x: b.cx - b.r - 6, y: b.cy + b.r + 14, anchor: 'end' },
                ];

                // Extended fan-out ring for tightly clustered bubbles (draws subtle leader line)
                const extendedRings: Array<{ x: number; y: number; anchor: 'middle' | 'start' | 'end' }> = [];
                for (const dist of [26, 40, 56, 72]) {
                  for (const angleDeg of [-90, -45, -135, 90, 45, 135, 0, 180, -25, -155, 25, 155]) {
                    const rad = (angleDeg * Math.PI) / 180;
                    const tx = b.cx + Math.cos(rad) * (b.r + dist);
                    const ty = b.cy + Math.sin(rad) * (b.r + dist);
                    const anchor: 'middle' | 'start' | 'end' =
                      Math.cos(rad) > 0.35 ? 'start' : Math.cos(rad) < -0.35 ? 'end' : 'middle';
                    extendedRings.push({ x: tx, y: ty, anchor });
                  }
                }

                const candidates = [...baseCandidates, ...extendedRings];
                let chosen = candidates[0];
                let chosenBox = { x1: b.cx - estW / 2, y1: b.cy - b.r - 17, x2: b.cx + estW / 2, y2: b.cy - b.r - 4 };

                for (const c of candidates) {
                  const x1 = c.anchor === 'middle' ? c.x - estW / 2 : c.anchor === 'start' ? c.x : c.x - estW;
                  const x2 = x1 + estW;
                  const y1 = c.y - estH + 2;
                  const y2 = c.y + 2;
                  const box = { x1, y1, x2, y2 };
                  if (!overlapsAny(box, idx)) {
                    chosen = c;
                    chosenBox = box;
                    break;
                  }
                }
                placedBoxes.push(chosenBox);
                const centerLabelX = (chosenBox.x1 + chosenBox.x2) / 2;
                const centerLabelY = (chosenBox.y1 + chosenBox.y2) / 2;
                const distFromEdge = Math.hypot(centerLabelX - b.cx, centerLabelY - b.cy) - b.r;
                return {
                  ...b,
                  lx: chosen.x,
                  ly: chosen.y,
                  anchor: chosen.anchor,
                  needsLeader: distFromEdge > 16,
                  leaderTargetX: chosen.anchor === 'start' ? chosen.x - 2 : chosen.anchor === 'end' ? chosen.x + 2 : chosen.x,
                  leaderTargetY: chosen.y - 3,
                };
              });

              return (
                <>
                  {/* Render circles first so labels and leader lines sit cleanly above */}
                  {layouts.map((item) => {
                    const isSelected = activePoint?.id === item.pt.id;
                    const fill = sourceFill(item.pt.source);
                    return (
                      <circle
                        key={`circle-${item.pt.id}`}
                        data-testid={`portfolio-bubble-${item.pt.id}`}
                        cx={item.cx}
                        cy={item.cy}
                        r={item.r}
                        fill={fill}
                        fillOpacity={isSelected ? 0.9 : 0.65}
                        stroke={isSelected ? '#0f172a' : '#ffffff'}
                        strokeWidth={isSelected ? 2.2 : 1.5}
                        onClick={() => setSelectedId(item.pt.id)}
                        className="cursor-pointer"
                      />
                    );
                  })}
                  {/* Subtle leader lines for labels fanned out from dense clusters */}
                  {layouts
                    .filter((item) => item.needsLeader)
                    .map((item) => (
                      <line
                        key={`leader-${item.pt.id}`}
                        x1={item.cx}
                        y1={item.cy}
                        x2={item.leaderTargetX}
                        y2={item.leaderTargetY}
                        stroke="#94a3b8"
                        strokeWidth={0.9}
                        strokeDasharray="2 2"
                        pointerEvents="none"
                      />
                    ))}
                  {/* Render crisp haloed labels above all circles */}
                  {layouts.map((item) => {
                    const isSelected = activePoint?.id === item.pt.id;
                    return (
                      <text
                        key={`label-${item.pt.id}`}
                        x={item.lx}
                        y={item.ly}
                        textAnchor={item.anchor}
                        fontSize="8.5"
                        fontWeight={isSelected ? '700' : '500'}
                        fill={item.pt.source === 'BENCHMARK' ? '#475569' : '#0f172a'}
                        paintOrder="stroke"
                        stroke="#ffffff"
                        strokeWidth={3.5}
                        onClick={() => setSelectedId(item.pt.id)}
                        className="cursor-pointer select-none"
                      >
                        {item.labelText}
                      </text>
                    );
                  })}
                </>
              );
            })()}
          </svg>
          <p className="text-[11px] font-mono text-slate-500">{copy.bubbleLegend}</p>
        </div>

        {/* Right: Selected Asset Inspector + Asset Selector Buttons */}
        <div className="xl:col-span-4 bg-slate-50 border border-slate-200 rounded-lg p-4 flex flex-col gap-3">
          <div className="text-xs font-bold text-slate-800">{copy.selectedAssetTitle}</div>

          {activePoint ? (
            <div
              data-testid="portfolio-selected-detail"
              className="bg-white border border-slate-200 rounded-lg p-3.5 space-y-2.5 text-xs"
            >
              <div>
                <div className="font-bold text-slate-900">{activePoint.programName}</div>
                <div className="text-[11px] font-mono text-blue-700 mt-0.5">
                  {activePoint.targetSymbol} · {activePoint.leadName}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-100">
                <div>
                  <div className="text-[10px] text-slate-500">TPP Readiness</div>
                  <div className="font-mono font-bold tabular-nums text-slate-900">
                    {activePoint.tppReadinessScore} / 100
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">Clinical Risk</div>
                  <div className="font-mono font-bold tabular-nums text-slate-900">
                    {activePoint.clinicalRiskScore} / 100
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">Est. eNPV</div>
                  <div className="font-mono font-bold tabular-nums text-emerald-700">
                    ${activePoint.enpvUsdM}M
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">Best Docking</div>
                  <div className="font-mono font-bold tabular-nums text-slate-900">
                    {activePoint.dockingKcal} kcal/mol
                  </div>
                </div>
              </div>

              <div className={`pt-2 border-t border-slate-100 text-[11px] ${quadrantLabel(activePoint.quadrant).cls}`}>
                ● {quadrantLabel(activePoint.quadrant).text}
              </div>
            </div>
          ) : null}

          <div className="space-y-1.5 mt-auto">
            {points.map((pt) => {
              const active = activePoint?.id === pt.id;
              return (
                <button
                  key={pt.id}
                  type="button"
                  data-testid={`portfolio-list-btn-${pt.id}`}
                  onClick={() => setSelectedId(pt.id)}
                  className={`w-full text-left px-2.5 py-1.5 rounded-md border text-[11px] flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    active
                      ? 'bg-blue-50 border-blue-300 text-blue-950 font-semibold'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span className="truncate">
                    {pt.targetSymbol} · {pt.leadName}
                  </span>
                  <span className="font-mono tabular-nums shrink-0 text-slate-500">
                    ${pt.enpvUsdM}M
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
