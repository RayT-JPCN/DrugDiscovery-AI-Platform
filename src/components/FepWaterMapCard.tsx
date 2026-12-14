import React, { useMemo } from 'react';
import { GitBranch, Droplets, CheckCircle2 } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V19_TRANSLATIONS } from '../i18n/v19Translations';
import {
  computeFepAndWaterMap,
  type WaterSiteStatus,
} from '../scientific/preclinicalEngine';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';

interface FepWaterMapCardProps {
  evaluations: CandidateEvaluation[];
  target: ProteinTarget;
  selectedMoleculeId?: string;
  onSelectMolecule?: (moleculeId: string) => void;
}

function waterStatusBadge(status: WaterSiteStatus): string {
  if (status === 'UNHAPPY_DISPLACEABLE') {
    return 'bg-rose-50 text-rose-800 border-rose-200';
  }
  if (status === 'CONSERVED_BRIDGE') {
    return 'bg-sky-50 text-sky-800 border-sky-200';
  }
  return 'bg-slate-100 text-slate-700 border-slate-200';
}

export const FepWaterMapCard: React.FC<FepWaterMapCardProps> = ({
  evaluations,
  target,
  selectedMoleculeId,
  onSelectMolecule,
}) => {
  const { locale } = useI18n();
  const copy = V19_TRANSLATIONS[locale].fep;

  const analysis = useMemo(
    () => computeFepAndWaterMap(evaluations, target, selectedMoleculeId),
    [evaluations, target, selectedMoleculeId]
  );

  if (analysis.nodes.length === 0) return null;

  const nodeMap = new Map(analysis.nodes.map((n) => [n.moleculeId, n]));
  const ringEdgeCount = analysis.nodes.length >= 3 ? analysis.nodes.length : analysis.edges.length;

  return (
    <section
      aria-label={copy.title}
      data-testid="fep-watermap-card"
      className="bg-white border border-slate-200 rounded-lg p-5 space-y-5"
    >
      <div className="space-y-1 border-b border-slate-100 pb-4">
        <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
          <GitBranch className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{copy.title}</span>
        </h2>
        <p className="text-xs text-slate-500 leading-relaxed">{copy.subtitle}</p>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
          <div className="text-[11px] text-slate-500">{copy.cycleErrorLabel}</div>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="text-base font-mono font-bold tabular-nums text-slate-900">
              {analysis.meanCycleClosureErrorKcal.toFixed(2)} kcal
            </span>
          </div>
          <div className="mt-1">
            <span
              className={`inline-block text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                analysis.networkConvergence === 'CONVERGED'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              {analysis.networkConvergence === 'CONVERGED'
                ? copy.convergedBadge
                : copy.moderateBadge}
            </span>
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
          <div className="text-[11px] text-slate-500">{copy.bestEdgeLabel}</div>
          {analysis.bestFepEdge ? (
            <>
              <div className="text-sm font-mono font-bold tabular-nums text-emerald-700 mt-0.5">
                {analysis.bestFepEdge.ddgFepKcal > 0 ? '+' : ''}
                {analysis.bestFepEdge.ddgFepKcal.toFixed(2)} kcal/mol
              </div>
              <div className="text-[11px] text-slate-600 truncate mt-0.5">
                {analysis.bestFepEdge.fromShortName} → {analysis.bestFepEdge.toShortName} (
                {analysis.bestFepEdge.kiFoldChange.toFixed(1)}×)
              </div>
            </>
          ) : (
            <div className="text-sm font-mono text-slate-400 mt-1">—</div>
          )}
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
          <div className="text-[11px] text-slate-500">{copy.unhappyWatersLabel}</div>
          <div className="text-base font-mono font-bold tabular-nums text-rose-700 mt-0.5">
            {analysis.unhappyWaterCount} / {analysis.waterSites.length}
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
          <div className="text-[11px] text-slate-500">{copy.displaceGainLabel}</div>
          <div className="text-base font-mono font-bold tabular-nums text-emerald-700 mt-0.5">
            {analysis.totalDisplaceableGainKcal.toFixed(2)} kcal/mol
          </div>
        </div>
      </div>

      {/* 2-Column Interactive FEP Graph + WaterMap Table */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left: SVG FEP Perturbation Graph + 3-Cycle Closure */}
        <div className="xl:col-span-6 space-y-3">
          <div className="bg-slate-50/70 border border-slate-200 rounded-md p-2.5 overflow-x-auto">
            <svg
              viewBox="0 0 620 260"
              className="w-full h-auto max-h-[260px]"
              role="img"
              aria-label={copy.title}
            >
              {/* Perturbation Edges */}
              {analysis.edges.map((edge, idx) => {
                const a = nodeMap.get(edge.fromId);
                const b = nodeMap.get(edge.toId);
                if (!a || !b) return null;
                const isChord = idx >= ringEdgeCount;
                const favorable = edge.ddgFepKcal < 0;
                const stroke = favorable ? '#059669' : '#d97706';
                const mx = (a.x + b.x) / 2;
                const my = (a.y + b.y) / 2;

                return (
                  <g key={edge.id}>
                    <line
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke={stroke}
                      strokeWidth={isChord ? 1.4 : 2}
                      strokeDasharray={isChord ? '5 4' : undefined}
                      opacity={isChord ? 0.72 : 0.92}
                    />
                    <rect
                      x={mx - 32}
                      y={my - 9}
                      width={64}
                      height={18}
                      rx={4}
                      fill="#ffffff"
                      stroke={stroke}
                      strokeWidth={0.9}
                    />
                    <text
                      x={mx}
                      y={my + 3}
                      textAnchor="middle"
                      fontSize="8.5"
                      fontFamily="monospace"
                      fontWeight="700"
                      fill={stroke}
                    >
                      {edge.ddgFepKcal > 0 ? '+' : ''}
                      {edge.ddgFepKcal.toFixed(2)}±{edge.ddgUncertaintyKcal.toFixed(1)}
                    </text>
                  </g>
                );
              })}

              {/* Candidate Nodes */}
              {analysis.nodes.map((node) => {
                const isSelected = node.moleculeId === selectedMoleculeId;
                return (
                  <g
                    key={node.moleculeId}
                    onClick={() => onSelectMolecule?.(node.moleculeId)}
                    className={onSelectMolecule ? 'cursor-pointer' : undefined}
                  >
                    <rect
                      x={node.x - 52}
                      y={node.y - 20}
                      width={104}
                      height={40}
                      rx={8}
                      fill={isSelected ? '#eff6ff' : '#ffffff'}
                      stroke={isSelected ? '#2563eb' : '#475569'}
                      strokeWidth={isSelected ? 2.2 : 1.4}
                    />
                    <text
                      x={node.x}
                      y={node.y - 3}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="700"
                      fill="#0f172a"
                    >
                      #{node.rank} {node.shortName}
                    </text>
                    <text
                      x={node.x}
                      y={node.y + 11}
                      textAnchor="middle"
                      fontSize="8.5"
                      fontFamily="monospace"
                      fill="#0369a1"
                    >
                      {node.dockingKcal.toFixed(2)} kcal
                    </text>
                  </g>
                );
              })}
            </svg>
            <p className="text-[11px] text-slate-500 mt-1.5 px-1">{copy.graphCaption}</p>
          </div>

          {analysis.cycles.length > 0 && (
            <div className="border border-slate-200 rounded-md p-3 space-y-2 bg-slate-50/40">
              <div className="text-xs font-semibold text-slate-800">{copy.cyclesTitle}</div>
              <div className="space-y-1.5">
                {analysis.cycles.map((c, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 text-xs bg-white border border-slate-200 rounded px-2.5 py-1.5"
                  >
                    <span className="font-mono text-[11px] text-slate-700 truncate">
                      {c.cycleLabel}
                    </span>
                    <span
                      className={`font-mono text-[11px] font-semibold whitespace-nowrap ${
                        c.status === 'EXCELLENT'
                          ? 'text-emerald-700'
                          : c.status === 'ACCEPTABLE'
                            ? 'text-amber-700'
                            : 'text-rose-700'
                      }`}
                    >
                      |ΣΔΔG| = {c.closureErrorKcal.toFixed(2)} kcal/mol
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Pocket WaterMap Thermodynamics Table */}
        <div className="xl:col-span-6 space-y-2.5">
          <h3 className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
            <Droplets className="w-3.5 h-3.5 text-sky-600" />
            <span>{copy.waterTableTitle}</span>
          </h3>

          <div className="overflow-x-auto border border-slate-200 rounded-md">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-[11px] text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-2 px-2.5 font-medium">{copy.colWaterSite}</th>
                  <th className="py-2 px-2.5 font-medium">{copy.colResidue}</th>
                  <th className="py-2 px-2.5 font-medium text-right whitespace-nowrap">
                    {copy.colWaterEnergy}
                  </th>
                  <th className="py-2 px-2.5 font-medium">{copy.colWaterStatus}</th>
                  <th className="py-2 px-2.5 font-medium">{copy.colGainTip}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {analysis.waterSites.map((w) => (
                  <tr key={w.id} className="hover:bg-slate-50/60 align-top">
                    <td className="py-2.5 px-2.5 font-mono font-bold text-slate-900">
                      {w.id}
                    </td>
                    <td className="py-2.5 px-2.5 font-mono text-slate-700 whitespace-nowrap">
                      {w.nearbyResidue}
                    </td>
                    <td
                      className={`py-2.5 px-2.5 font-mono tabular-nums text-right font-semibold whitespace-nowrap ${
                        w.deltaGWaterKcal >= 2.0
                          ? 'text-rose-700'
                          : w.deltaGWaterKcal <= -0.8
                            ? 'text-sky-700'
                            : 'text-slate-600'
                      }`}
                    >
                      {w.deltaGWaterKcal > 0 ? '+' : ''}
                      {w.deltaGWaterKcal.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-2.5">
                      <span
                        className={`inline-block text-[10px] font-semibold px-1.5 py-0.5 rounded border whitespace-nowrap ${waterStatusBadge(w.status)}`}
                      >
                        {copy.waterStatusLabels[w.status]}
                      </span>
                      {w.isDisplacedBySelected && (
                        <div className="flex items-center gap-1 text-[10px] text-emerald-700 mt-1">
                          <CheckCircle2 className="w-3 h-3 shrink-0" />
                          <span>{copy.displacedTag}</span>
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-2.5 text-[11px] text-slate-600 leading-snug">
                      {w.projectedGainKcal < 0 && (
                        <span className="font-mono font-semibold text-emerald-700 mr-1.5">
                          ({w.projectedGainKcal.toFixed(2)} kcal)
                        </span>
                      )}
                      {copy.waterTips[w.designTipId]}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
};
