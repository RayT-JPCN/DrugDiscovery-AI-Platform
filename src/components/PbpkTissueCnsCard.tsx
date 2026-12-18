import React, { useMemo, useState } from 'react';
import { Activity, Brain } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V120_COPY } from '../i18n/v120Translations';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';
import {
  evaluatePbpkTissueDistribution,
  type PbpkOrganId,
  type RiskBand,
} from '../scientific/v120Engine';

interface PbpkTissueCnsCardProps {
  evaluation: CandidateEvaluation;
  target: ProteinTarget;
  sectionId?: string;
}

function riskBadge(band: RiskBand): { glyph: string; cls: string } {
  if (band === 'HIGH') return { glyph: '✖', cls: 'text-rose-700 font-semibold' };
  if (band === 'MODERATE') return { glyph: '▲', cls: 'text-amber-700 font-semibold' };
  return { glyph: '●', cls: 'text-emerald-700 font-medium' };
}

export const PbpkTissueCnsCard: React.FC<PbpkTissueCnsCardProps> = ({
  evaluation,
  target,
  sectionId = 'sec-pbpk-tissue',
}) => {
  const { locale } = useI18n();
  const copy = V120_COPY[locale].pbpk;

  const pbpk = useMemo(
    () => evaluatePbpkTissueDistribution(evaluation, target),
    [evaluation, target]
  );

  const [selectedOrgan, setSelectedOrgan] = useState<PbpkOrganId>(pbpk.primaryTargetOrgan);

  const activeOrganRow =
    pbpk.organs.find((o) => o.organId === selectedOrgan) ?? pbpk.organs[0];

  // Build 24h SVG dual-line curve coordinates
  const svgW = 460;
  const svgH = 205;
  const padL = 48;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const innerW = svgW - padL - padR;
  const innerH = svgH - padT - padB;

  const maxY = useMemo(() => {
    const peakPlasma = Math.max(...pbpk.timeCourse24h.map((p) => p.plasmaCuNm), 1);
    const peakOrgan = Math.max(
      ...pbpk.timeCourse24h.map((p) => p.organCuById[selectedOrgan] ?? 0),
      1
    );
    return Math.max(peakPlasma, peakOrgan, pbpk.ic90Nm * 1.15, 20) * 1.12;
  }, [pbpk, selectedOrgan]);

  const toX = (hour: number) => padL + (hour / 24) * innerW;
  const toY = (val: number) => padT + innerH * (1 - Math.min(val, maxY) / maxY);

  const plasmaPath = pbpk.timeCourse24h
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${toX(pt.hour).toFixed(1)} ${toY(pt.plasmaCuNm).toFixed(1)}`)
    .join(' ');
  const organPath = pbpk.timeCourse24h
    .map(
      (pt, i) =>
        `${i === 0 ? 'M' : 'L'} ${toX(pt.hour).toFixed(1)} ${toY(pt.organCuById[selectedOrgan] ?? 0).toFixed(1)}`
    )
    .join(' ');

  const ic50Y = toY(pbpk.ic50Nm);
  const ic90Y = toY(pbpk.ic90Nm);
  const phosphoMeta = riskBadge(pbpk.phospholipidosisFlag);

  const cnsTone =
    pbpk.cnsMpoBand === 'HIGH_CNS'
      ? 'text-emerald-700'
      : pbpk.cnsMpoBand === 'BORDERLINE_CNS'
        ? 'text-amber-700'
        : 'text-slate-700';

  return (
    <section
      id={sectionId}
      data-testid="pbpk-tissue-cns-card"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-5 scroll-mt-24"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 border-b border-slate-100 pb-3.5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Brain className="w-4 h-4 text-blue-700 shrink-0" />
            <h2 className="text-sm font-bold text-slate-900">{copy.title}</h2>
          </div>
          <p className="text-xs text-slate-600">{copy.subtitle}</p>
        </div>
        <div className="text-xs font-mono text-slate-500 whitespace-nowrap shrink-0">
          {pbpk.moleculeName} · {pbpk.targetSymbol} · fu,p {pbpk.fuPlasma}
        </div>
      </div>

      {/* 4 KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiCnsMpo}</div>
          <div className={`mt-1 text-lg font-mono font-bold tabular-nums ${cnsTone}`}>
            {pbpk.cnsMpoScore.toFixed(2)} <span className="text-xs font-normal text-slate-500">/ 6.0</span>
          </div>
          <div className="text-[11px] text-slate-600 mt-0.5 font-mono">
            {pbpk.cnsMpoBand.replace(/_/g, ' ')}
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiKpuuBrain}</div>
          <div className="mt-1 text-lg font-mono font-bold tabular-nums text-slate-900">
            {pbpk.kpuuBrain.toFixed(2)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 font-mono">
            {pbpk.kpuuBrain >= 0.3 ? '● CNS Penetrant (≥0.30)' : '▲ Peripheral Bias'}
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiVss}</div>
          <div className="mt-1 text-lg font-mono font-bold tabular-nums text-slate-900">
            {pbpk.vssLKg.toFixed(2)} <span className="text-xs font-normal text-slate-500">L/kg</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 font-mono">
            Target IC50 {pbpk.ic50Nm} nM · IC90 {pbpk.ic90Nm} nM
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiPhospho}</div>
          <div className={`mt-1 text-base font-mono ${phosphoMeta.cls}`}>
            {phosphoMeta.glyph} {pbpk.phospholipidosisFlag}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 font-mono">
            Lysosomal CAD Screening
          </div>
        </div>
      </div>

      {/* Split Visual Row: CNS-MPO 6-Component Bars + 24h Plasma vs Organ Cu SVG */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        {/* Left: CNS-MPO 6 components */}
        <div className="xl:col-span-5 bg-slate-50 border border-slate-200 rounded-lg p-3.5 flex flex-col gap-3">
          <div className="text-xs font-bold text-slate-800">{copy.cnsMpoBreakdownTitle}</div>
          <div className="space-y-3">
            {pbpk.cnsMpoComponents.map((comp) => (
              <div key={comp.id} className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-medium text-slate-700">
                    {comp.label}{' '}
                    <span className="font-mono text-slate-500">({comp.valueLabel})</span>
                  </span>
                  <span className="font-mono tabular-nums text-slate-600">
                    {comp.score.toFixed(2)} / 1.00 ·{' '}
                    <span className="text-slate-400">{comp.idealRange}</span>
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      comp.score >= 0.75
                        ? 'bg-emerald-600'
                        : comp.score >= 0.4
                          ? 'bg-amber-500'
                          : 'bg-rose-500'
                    }`}
                    style={{ width: `${Math.round(comp.score * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-auto pt-2.5 border-t border-slate-200/80 text-[11px] text-slate-500 leading-relaxed font-mono">
            Pfizer Wager CNS-MPO: ≥4.0 Optimal CNS · 3.0–3.9 Borderline · &lt;3.0 Peripheral
          </div>
        </div>

        {/* Right: Interactive 24h Organ Unbound Exposure Curve */}
        <div className="xl:col-span-7 bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold text-slate-800">{copy.curveTitle}</div>
            <div
              data-testid="pbpk-selected-organ-cumax"
              className="text-[11px] font-mono tabular-nums text-blue-800 font-semibold"
            >
              {activeOrganRow.organName}: Cu,max {activeOrganRow.cuMaxNm} nM (Kp,uu {activeOrganRow.kpuuUnbound})
            </div>
          </div>

          {/* Organ selector buttons */}
          <div className="flex flex-wrap items-center gap-1">
            {pbpk.organs.map((org) => {
              const active = org.organId === selectedOrgan;
              return (
                <button
                  key={org.organId}
                  type="button"
                  data-testid={`pbpk-organ-btn-${org.organId}`}
                  onClick={() => setSelectedOrgan(org.organId)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-blue-700 text-white border-blue-700'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {org.organName.split(' (')[0]}
                </button>
              );
            })}
          </div>

          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full h-auto bg-white rounded-md border border-slate-200"
            role="img"
            aria-label={copy.curveTitle}
          >
            {/* Y Grid */}
            {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
              const y = padT + innerH * (1 - frac);
              const val = Math.round(maxY * frac);
              return (
                <g key={frac}>
                  <line x1={padL} y1={y} x2={svgW - padR} y2={y} stroke="#f1f5f9" strokeWidth={1} />
                  <text x={padL - 6} y={y + 3} textAnchor="end" fontSize="9.5" fill="#64748b" fontFamily="monospace">
                    {val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val}
                  </text>
                </g>
              );
            })}

            {/* X Grid (0, 6, 12, 18, 24h) */}
            {[0, 6, 12, 18, 24].map((hr) => {
              const x = toX(hr);
              return (
                <g key={hr}>
                  <line x1={x} y1={padT} x2={x} y2={padT + innerH} stroke="#f1f5f9" strokeWidth={1} />
                  <text x={x} y={svgH - 10} textAnchor="middle" fontSize="9.5" fill="#64748b" fontFamily="monospace">
                    {hr}h
                  </text>
                </g>
              );
            })}

            {/* IC50 & IC90 threshold dashed lines */}
            {pbpk.ic50Nm <= maxY && (
              <g>
                <line x1={padL} y1={ic50Y} x2={svgW - padR} y2={ic50Y} stroke="#d97706" strokeWidth={1.2} strokeDasharray="4 3" />
                <text x={svgW - padR - 2} y={ic50Y - 3} textAnchor="end" fontSize="9" fill="#b45309" fontFamily="monospace">
                  IC50 ({pbpk.ic50Nm} nM)
                </text>
              </g>
            )}
            {pbpk.ic90Nm <= maxY && (
              <g>
                <line x1={padL} y1={ic90Y} x2={svgW - padR} y2={ic90Y} stroke="#059669" strokeWidth={1.2} strokeDasharray="4 3" />
                <text x={svgW - padR - 2} y={ic90Y - 3} textAnchor="end" fontSize="9" fill="#047857" fontFamily="monospace">
                  IC90 ({pbpk.ic90Nm} nM)
                </text>
              </g>
            )}

            {/* Plasma Cu curve */}
            <path d={plasmaPath} fill="none" stroke="#64748b" strokeWidth={1.8} strokeDasharray="3 2" />
            {/* Selected Organ Cu curve */}
            <path d={organPath} fill="none" stroke="#2563eb" strokeWidth={2.4} />
          </svg>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block w-4 h-0.5 bg-slate-500 border-t border-dashed border-slate-600" />
                <span>{copy.plasmaLegend}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-blue-800">
                <span className="inline-block w-4 h-0.5 bg-blue-600" />
                <span>
                  {copy.organLegend} ({activeOrganRow.organName.split(' (')[0]})
                </span>
              </span>
            </div>
            <span>{copy.curveHint}</span>
          </div>
        </div>
      </div>

      {/* 6-Organ Partitioning Matrix Table */}
      <div className="space-y-2">
        <h3 className="text-xs font-bold text-slate-800">{copy.organTableTitle}</h3>
        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-600">
                <th className="py-2 px-3 font-semibold">{copy.colOrgan}</th>
                <th className="py-2 px-3 font-semibold text-right">{copy.colKp}</th>
                <th className="py-2 px-3 font-semibold text-right">{copy.colKpuu}</th>
                <th className="py-2 px-3 font-semibold text-right">{copy.colCuMax}</th>
                <th className="py-2 px-3 font-semibold text-right">{copy.colCoverage}</th>
                <th className="py-2 px-3 font-semibold">{copy.colPhospho}</th>
                <th className="py-2 px-3 font-semibold">{copy.colNote}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pbpk.organs.map((row) => {
                const ph = riskBadge(row.phospholipidosisRisk);
                const isSelected = row.organId === selectedOrgan;
                return (
                  <tr
                    key={row.organId}
                    onClick={() => setSelectedOrgan(row.organId)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-blue-50/60' : 'hover:bg-slate-50/70'
                    }`}
                  >
                    <td className="py-2 px-3 font-semibold text-slate-900 whitespace-nowrap">
                      {row.organName}
                      {row.organId === pbpk.primaryTargetOrgan && (
                        <span className="ml-1.5 text-[10px] font-mono text-blue-700">· Target</span>
                      )}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                      {row.kpTotal.toFixed(2)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-blue-800 whitespace-nowrap">
                      {row.kpuuUnbound.toFixed(2)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                      {row.cuMaxNm.toFixed(1)} nM
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {row.ic50CoverageHours}h / {row.ic90CoverageHours}h
                    </td>
                    <td className={`py-2 px-3 text-[11px] whitespace-nowrap ${ph.cls}`}>
                      {ph.glyph} {row.phospholipidosisRisk}
                    </td>
                    <td className="py-2 px-3 text-[11px] text-slate-600">{row.clinicalNote}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Takeaways */}
      <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-1.5">
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
          <Activity className="w-3.5 h-3.5 text-blue-700" />
          <span>{copy.takeawaysTitle}</span>
        </div>
        <ul className="space-y-1 text-xs text-slate-700 list-disc pl-4">
          {pbpk.pbpkTakeaways.map((item, idx) => (
            <li key={idx}>{item}</li>
          ))}
        </ul>
      </div>
    </section>
  );
};
