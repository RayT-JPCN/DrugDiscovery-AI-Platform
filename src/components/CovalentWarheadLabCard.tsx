import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Flame, ShieldAlert, Shuffle, Zap } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V118_COPY } from '../i18n/v118Translations';
import type { ProteinTarget } from '../scientific/types';
import {
  evaluateCovalentWarheadKinetics,
  swapWarheadInSmiles,
  WARHEAD_LIBRARY,
  type CovalentWarheadReport,
  type WarheadId,
} from '../scientific/v118Engine';

interface CovalentWarheadLabCardProps {
  smiles: string;
  moleculeName: string;
  target: ProteinTarget;
  onApplyWarheadSwap?: (nextName: string, nextSmiles: string) => void;
}

function reactivityBadgeClass(cls: CovalentWarheadReport['reactivityClass']): string {
  if (cls === 'OPTIMAL_TUNED') return 'bg-emerald-50 text-emerald-800 border-emerald-200';
  if (cls === 'HYPER_REACTIVE_RISK') return 'bg-rose-50 text-rose-800 border-rose-200';
  if (cls === 'LOW_REACTIVITY') return 'bg-amber-50 text-amber-800 border-amber-200';
  return 'bg-slate-100 text-slate-700 border-slate-200';
}

function reactivityLabel(cls: CovalentWarheadReport['reactivityClass']): string {
  switch (cls) {
    case 'OPTIMAL_TUNED':
      return 'OPTIMAL TUNED';
    case 'HYPER_REACTIVE_RISK':
      return 'HYPER-REACTIVE RISK';
    case 'LOW_REACTIVITY':
      return 'LOW REACTIVITY';
    default:
      return 'VIRTUAL COVALENT';
  }
}

export const CovalentWarheadLabCard: React.FC<CovalentWarheadLabCardProps> = ({
  smiles,
  moleculeName,
  target,
  onApplyWarheadSwap,
}) => {
  const { locale } = useI18n();
  const copy = V118_COPY[locale].covalentLab;

  const [overrideWarhead, setOverrideWarhead] = useState<WarheadId | undefined>(undefined);
  const [swapFeedback, setSwapFeedback] = useState<string | null>(null);

  useEffect(() => {
    setOverrideWarhead(undefined);
  }, [smiles]);

  const report = useMemo(
    () => evaluateCovalentWarheadKinetics(smiles, moleculeName, target, overrideWarhead),
    [smiles, moleculeName, target, overrideWarhead]
  );

  const activeWarheadId = overrideWarhead ?? report.selectedWarhead.id;

  const handleApplySwap = () => {
    if (!onApplyWarheadSwap) return;
    const nextSmiles = swapWarheadInSmiles(smiles, activeWarheadId);
    const cleanBase = moleculeName.replace(/\s*\[warhead:[^\]]+\]/i, '').trim() || 'Lead';
    const nextName = `${cleanBase} [warhead:${activeWarheadId}]`;
    onApplyWarheadSwap(nextName, nextSmiles);
    setSwapFeedback(`${copy.swappedToast} (${activeWarheadId})`);
    window.setTimeout(() => setSwapFeedback(null), 2600);
  };

  // Build SVG polyline coordinates for 0-48h Target Occupancy
  const chartW = 540;
  const chartH = 190;
  const padL = 42;
  const padR = 16;
  const padT = 16;
  const padB = 28;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const toX = (hour: number) => padL + (hour / 48) * plotW;
  const toY = (pct: number) => padT + plotH - (pct / 100) * plotH;

  const makePath = (getter: (pt: CovalentWarheadReport['occupancyCurve'][number]) => number) =>
    report.occupancyCurve
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(pt.hour).toFixed(1)} ${toY(getter(pt)).toFixed(1)}`)
      .join(' ');

  const irrevPath = makePath((p) => p.irreversiblePct);
  const revCovPath = makePath((p) => p.reversibleCovalentPct);
  const nonCovPath = makePath((p) => p.nonCovalentPct);

  return (
    <section
      id="sec-covalent-lab"
      data-testid="covalent-warhead-card"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 scroll-mt-24"
    >
      {/* Header + Warhead Selector / Swap Action */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
        <div className="space-y-1 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2">
            <Zap className="w-4 h-4 text-amber-600 shrink-0" />
            <h3 className="text-sm font-bold text-slate-900">{copy.title}</h3>
            <span
              className={`px-2 py-0.5 text-[10px] font-mono font-semibold rounded border whitespace-nowrap ${reactivityBadgeClass(
                report.reactivityClass
              )}`}
            >
              {reactivityLabel(report.reactivityClass)}
            </span>
            {report.detectedNativeWarhead && (
              <span
                data-testid="covalent-native-badge"
                className="px-2 py-0.5 text-[10px] font-mono font-semibold rounded bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap"
              >
                Native: {report.detectedNativeWarhead}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">{copy.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <label htmlFor="covalent-warhead-select-id" className="text-[11px] font-medium text-slate-600 whitespace-nowrap">
            {copy.warheadSelectLabel}
          </label>
          <select
            id="covalent-warhead-select-id"
            data-testid="covalent-warhead-select"
            value={activeWarheadId}
            onChange={(e) => setOverrideWarhead(e.target.value as WarheadId)}
            className="h-8 px-2.5 text-xs font-mono bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:border-blue-600"
          >
            {WARHEAD_LIBRARY.map((w) => (
              <option key={w.id} value={w.id}>
                {w.id} ({w.reversibility})
              </option>
            ))}
          </select>

          {onApplyWarheadSwap && (
            <button
              type="button"
              data-testid="covalent-apply-swap-btn"
              onClick={handleApplySwap}
              className="h-8 px-3 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-md inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>{copy.applySwapBtn}</span>
            </button>
          )}
        </div>
      </div>

      {swapFeedback && (
        <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md px-3 py-1.5">
          ✓ {swapFeedback}
        </div>
      )}

      {/* 4 Quantitative Kinetics KPI Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
          <div className="text-[11px] text-slate-500 font-medium">{copy.kpiKi}</div>
          <div className="mt-1 text-lg font-mono font-bold tabular-nums text-slate-900">
            {report.kiNm.toFixed(1)}{' '}
            <span className="text-xs font-normal text-slate-500">nM</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 truncate">
            {report.selectedWarhead.targetResidues}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
          <div className="text-[11px] text-slate-500 font-medium">{copy.kpiKinact}</div>
          <div className="mt-1 text-lg font-mono font-bold tabular-nums text-amber-700">
            {report.kInactPerMin.toFixed(3)}{' '}
            <span className="text-xs font-normal text-slate-500">min⁻¹</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 font-mono">
            {report.selectedWarhead.reversibility}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
          <div className="text-[11px] text-slate-500 font-medium">{copy.kpiEfficiency}</div>
          <div className="mt-1 text-lg font-mono font-bold tabular-nums text-blue-700">
            {report.kInactOverKiM1s1.toLocaleString()}{' '}
            <span className="text-xs font-normal text-slate-500">M⁻¹s⁻¹</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 font-mono">
            Turnover t½ ≈ {report.proteinTurnoverHalfLifeH} h
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
          <div className="text-[11px] text-slate-500 font-medium">{copy.kpiGshSelectivity}</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span
              className={`text-lg font-mono font-bold tabular-nums ${
                report.gshHalfLifeMin < 60
                  ? 'text-rose-700'
                  : report.gshHalfLifeMin >= 250
                    ? 'text-emerald-700'
                    : 'text-amber-700'
              }`}
            >
              {report.gshHalfLifeMin} min
            </span>
            <span className="text-xs font-mono text-slate-600">
              · {report.proteomeSelectivityScore}/100
            </span>
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 truncate">
            {report.selectedWarhead.clinicalPrecedent}
          </div>
        </div>
      </div>

      {/* 0–48h Target Occupancy SVG Curve + Design Directives */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-7 rounded-lg border border-slate-200 bg-slate-50/40 p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-semibold text-slate-800">{copy.curveTitle}</h4>
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium">
              <span className="inline-flex items-center gap-1.5 text-amber-700">
                <span className="w-3 h-0.5 bg-amber-600 inline-block" />
                {copy.curveLegendIrrev}
              </span>
              <span className="inline-flex items-center gap-1.5 text-teal-700">
                <span className="w-3 h-0.5 bg-teal-600 inline-block" />
                {copy.curveLegendRevCov}
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-500">
                <span className="w-3 h-0.5 border-t border-dashed border-slate-500 inline-block" />
                {copy.curveLegendNonCov}
              </span>
            </div>
          </div>

          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            className="w-full h-auto"
            role="img"
            aria-label={copy.curveTitle}
          >
            {/* Horizontal grid lines */}
            {[0, 25, 50, 75, 100].map((tick) => {
              const y = toY(tick);
              return (
                <g key={tick}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={chartW - padR}
                    y2={y}
                    stroke={tick === 50 ? '#94a3b8' : '#e2e8f0'}
                    strokeDasharray={tick === 50 ? '4 3' : undefined}
                    strokeWidth={1}
                  />
                  <text
                    x={padL - 6}
                    y={y + 3.5}
                    textAnchor="end"
                    className="fill-slate-500 text-[10px] font-mono"
                  >
                    {tick}%
                  </text>
                </g>
              );
            })}

            {/* X-axis ticks */}
            {[0, 6, 12, 24, 36, 48].map((h) => {
              const x = toX(h);
              return (
                <g key={h}>
                  <line
                    x1={x}
                    y1={padT + plotH}
                    x2={x}
                    y2={padT + plotH + 4}
                    stroke="#94a3b8"
                    strokeWidth={1}
                  />
                  <text
                    x={x}
                    y={chartH - 7}
                    textAnchor="middle"
                    className="fill-slate-500 text-[10px] font-mono"
                  >
                    {h}h
                  </text>
                </g>
              );
            })}

            {/* Non-covalent baseline */}
            <path
              d={nonCovPath}
              fill="none"
              stroke="#64748b"
              strokeWidth={1.75}
              strokeDasharray="4 3"
            />
            {/* Reversible-covalent curve */}
            <path d={revCovPath} fill="none" stroke="#0d9488" strokeWidth={2.2} />
            {/* Irreversible curve */}
            <path d={irrevPath} fill="none" stroke="#d97706" strokeWidth={2.4} />

            {/* 24h reference markers */}
            {report.occupancyCurve
              .filter((p) => p.hour === 24)
              .map((p) => (
                <g key="h24">
                  <circle cx={toX(24)} cy={toY(p.irreversiblePct)} r={3.5} fill="#d97706" />
                  <circle cx={toX(24)} cy={toY(p.reversibleCovalentPct)} r={3.5} fill="#0d9488" />
                  <circle cx={toX(24)} cy={toY(p.nonCovalentPct)} r={3} fill="#64748b" />
                </g>
              ))}
          </svg>
        </div>

        {/* MedChem Design Directives */}
        <div className="lg:col-span-5 rounded-lg border border-slate-200 bg-slate-50/60 p-3.5 space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
            {report.reactivityClass === 'HYPER_REACTIVE_RISK' ? (
              <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
            ) : (
              <Flame className="w-4 h-4 text-amber-600 shrink-0" />
            )}
            <span>
              {report.selectedWarhead.name} ({report.targetSymbol})
            </span>
          </div>
          <ul className="space-y-2 text-xs text-slate-700 leading-relaxed">
            {report.designDirectives.map((dir, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="mt-1 w-1.5 h-1.5 rounded-full bg-amber-600 shrink-0" />
                <span>{dir}</span>
              </li>
            ))}
          </ul>
          <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-[11px] font-mono text-slate-600">
            <span>Fragment: {report.selectedWarhead.smilesFragment}</span>
            <span>
              24h Occ: {report.occupancyCurve.find((p) => p.hour === 24)?.irreversiblePct ?? 0}% /{' '}
              {report.occupancyCurve.find((p) => p.hour === 24)?.reversibleCovalentPct ?? 0}%
            </span>
          </div>
        </div>
      </div>

      {/* 6-Warhead Comparison Table */}
      <div className="space-y-2">
        <h4 className="text-xs font-semibold text-slate-800">{copy.tableTitle}</h4>
        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-600">
                <th className="py-2 px-3 font-semibold whitespace-nowrap">{copy.colWarhead}</th>
                <th className="py-2 px-3 font-semibold whitespace-nowrap">{copy.colMode}</th>
                <th className="py-2 px-3 font-semibold text-right whitespace-nowrap">
                  {copy.colKinactKi}
                </th>
                <th className="py-2 px-3 font-semibold text-right whitespace-nowrap">
                  {copy.colGsh}
                </th>
                <th className="py-2 px-3 font-semibold text-right whitespace-nowrap">
                  {copy.colSelectivity}
                </th>
                <th className="py-2 px-3 font-semibold">{copy.colPrecedent}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {report.warheadComparisons.map((row) => {
                const isSelected = row.warheadId === activeWarheadId;
                return (
                  <tr
                    key={row.warheadId}
                    onClick={() => setOverrideWarhead(row.warheadId)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-amber-50/60' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-2 px-3 font-medium text-slate-900 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        {row.recommended && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        )}
                        <span>{row.name}</span>
                        {row.recommended && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-semibold">
                            {copy.recommendedTag}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-medium border ${
                          row.reversibility === 'Reversible-Covalent'
                            ? 'bg-teal-50 text-teal-800 border-teal-200'
                            : 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {row.reversibility}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {row.kInactOverKiM1s1.toLocaleString()}
                    </td>
                    <td
                      className={`py-2 px-3 text-right font-mono tabular-nums whitespace-nowrap ${
                        row.gshHalfLifeMin < 60
                          ? 'text-rose-700 font-semibold'
                          : 'text-slate-700'
                      }`}
                    >
                      {row.gshHalfLifeMin} min
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-blue-700 whitespace-nowrap">
                      {row.proteomeSelectivityScore}/100
                    </td>
                    <td className="py-2 px-3 text-slate-600">{row.clinicalPrecedent}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
