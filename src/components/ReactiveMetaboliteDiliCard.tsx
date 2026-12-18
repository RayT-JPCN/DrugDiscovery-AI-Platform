import React, { useMemo } from 'react';
import { Flame, FlaskConical } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V120_COPY } from '../i18n/v120Translations';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';
import {
  DILI_SIM_BENCHMARKS,
  evaluateReactiveMetaboliteDili,
  type RiskBand,
} from '../scientific/v120Engine';

interface ReactiveMetaboliteDiliCardProps {
  evaluation: CandidateEvaluation;
  target: ProteinTarget;
  sectionId?: string;
}

function bandStyle(band: RiskBand): { glyph: string; cls: string } {
  if (band === 'HIGH') return { glyph: '✖', cls: 'text-rose-700 font-semibold' };
  if (band === 'MODERATE') return { glyph: '▲', cls: 'text-amber-700 font-semibold' };
  return { glyph: '●', cls: 'text-emerald-700 font-medium' };
}

export const ReactiveMetaboliteDiliCard: React.FC<ReactiveMetaboliteDiliCardProps> = ({
  evaluation,
  target,
  sectionId = 'sec-reactive-dili',
}) => {
  const { locale } = useI18n();
  const copy = V120_COPY[locale].dili;

  const dili = useMemo(
    () => evaluateReactiveMetaboliteDili(evaluation, target),
    [evaluation, target]
  );

  // 2D SVG DILI-Sim Quadrant Plot (X: cLogP 0..6, Y: log10(DailyDose) 0..3.3 -> 1 mg .. 2000 mg)
  const svgW = 420;
  const svgH = 235;
  const padL = 52;
  const padR = 18;
  const padT = 16;
  const padB = 34;
  const innerW = svgW - padL - padR;
  const innerH = svgH - padT - padB;

  const xMin = 0;
  const xMax = 6;
  const yLogMin = 0; // 1 mg
  const yLogMax = 3.35; // ~2240 mg

  const toX = (logP: number) =>
    padL + (Math.max(xMin, Math.min(xMax, logP)) / (xMax - xMin)) * innerW;
  const toY = (doseMg: number) => {
    const l = Math.log10(Math.max(1, doseMg));
    const clamped = Math.max(yLogMin, Math.min(yLogMax, l));
    return padT + innerH * (1 - (clamped - yLogMin) / (yLogMax - yLogMin));
  };

  const ruleX = toX(3.0);
  const ruleY = toY(100);
  const candX = toX(dili.cLogP);
  const candY = toY(dili.dailyDoseMg);

  const bsepBadge = bandStyle(dili.bsepRisk);
  const scoreCls =
    dili.idiliVerdict === 'HIGH_IDILI_LIABILITY'
      ? 'text-rose-700'
      : dili.idiliVerdict === 'MODERATE_MONITOR_ALT'
        ? 'text-amber-700'
        : 'text-emerald-700';

  return (
    <section
      id={sectionId}
      data-testid="reactive-dili-card"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-5 scroll-mt-24"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 border-b border-slate-100 pb-3.5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Flame className="w-4 h-4 text-blue-700 shrink-0" />
            <h2 className="text-sm font-bold text-slate-900">{copy.title}</h2>
          </div>
          <p className="text-xs text-slate-600">{copy.subtitle}</p>
        </div>
        <div className="text-xs font-mono text-slate-500 whitespace-nowrap shrink-0">
          {dili.moleculeName} · {dili.dailyDoseMg} mg/day · cLogP {dili.cLogP.toFixed(2)}
        </div>
      </div>

      {/* 4 KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiRuleOfTwo}</div>
          <div
            data-testid="dili-rule-of-two"
            className={`mt-1 text-sm font-bold ${
              dili.ruleOfTwoTriggered ? 'text-rose-700' : 'text-emerald-700'
            }`}
          >
            {dili.ruleOfTwoTriggered ? `✖ ${copy.rulePos}` : `● ${copy.ruleNeg}`}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 font-mono">
            {dili.dailyDoseMg} mg · cLogP {dili.cLogP}
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiBurden}</div>
          <div className="mt-1 text-lg font-mono font-bold tabular-nums text-slate-900">
            {dili.dailyCovalentBurdenMg.toFixed(1)}{' '}
            <span className="text-xs font-normal text-slate-500">mg/day</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 font-mono">
            {dili.dailyCovalentBurdenMg >= 10 ? '▲ >10 mg/day Watchpoint' : '● <10 mg/day Target'}
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiBsep}</div>
          <div className="mt-1 text-lg font-mono font-bold tabular-nums text-slate-900">
            {dili.bsepIc50Um.toFixed(1)}{' '}
            <span className="text-xs font-normal text-slate-500">µM</span>
          </div>
          <div className={`text-[11px] mt-0.5 font-mono ${bsepBadge.cls}`}>
            {bsepBadge.glyph} BSEP {dili.bsepRisk} · Mito {dili.mitochondrialRisk}
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiIdiliScore}</div>
          <div
            data-testid="dili-risk-score"
            className={`mt-1 text-lg font-mono font-bold tabular-nums ${scoreCls}`}
          >
            {dili.idiliRiskScore} <span className="text-xs font-normal text-slate-500">/ 100</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 font-mono">
            {dili.idiliVerdict.replace(/_/g, ' ')}
          </div>
        </div>
      </div>

      {/* Split Lower Row: 2D DILI-Sim Quadrant SVG + Bioactivation Alerts Table */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* 2D Quadrant Plot */}
        <div className="xl:col-span-5 bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2">
          <div className="text-xs font-bold text-slate-800">{copy.quadrantTitle}</div>
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full h-auto bg-white rounded-md border border-slate-200"
            role="img"
            aria-label={copy.quadrantTitle}
          >
            {/* Shaded FDA Rule-of-Two High-Risk Quadrant (cLogP >= 3, Dose >= 100 mg) */}
            <rect
              x={ruleX}
              y={padT}
              width={svgW - padR - ruleX}
              height={ruleY - padT}
              fill="#fff1f2"
            />
            <text
              x={svgW - padR - 6}
              y={ruleY - 6}
              textAnchor="end"
              fontSize="8.5"
              fontWeight="600"
              fill="#be123c"
              fontFamily="monospace"
            >
              FDA Rule-of-Two High DILI Zone
            </text>

            {/* Threshold lines */}
            <line x1={ruleX} y1={padT} x2={ruleX} y2={padT + innerH} stroke="#e11d48" strokeWidth={1.1} strokeDasharray="4 3" />
            <line x1={padL} y1={ruleY} x2={svgW - padR} y2={ruleY} stroke="#e11d48" strokeWidth={1.1} strokeDasharray="4 3" />

            {/* Y axis ticks (1, 10, 100, 1000 mg) */}
            {[1, 10, 100, 1000].map((mg) => {
              const y = toY(mg);
              return (
                <g key={mg}>
                  <line x1={padL} y1={y} x2={svgW - padR} y2={y} stroke="#f1f5f9" strokeWidth={1} />
                  <text x={padL - 6} y={y + 3} textAnchor="end" fontSize="9" fill="#64748b" fontFamily="monospace">
                    {mg}mg
                  </text>
                </g>
              );
            })}

            {/* X axis ticks (cLogP 0..6) */}
            {[0, 1, 2, 3, 4, 5, 6].map((lp) => {
              const x = toX(lp);
              return (
                <g key={lp}>
                  <line x1={x} y1={padT} x2={x} y2={padT + innerH} stroke="#f1f5f9" strokeWidth={1} />
                  <text x={x} y={svgH - 12} textAnchor="middle" fontSize="9" fill="#64748b" fontFamily="monospace">
                    {lp}
                  </text>
                </g>
              );
            })}
            <text
              x={padL + innerW / 2}
              y={svgH - 2}
              textAnchor="middle"
              fontSize="9"
              fill="#475569"
            >
              cLogP
            </text>

            {/* Reference benchmark drugs */}
            {DILI_SIM_BENCHMARKS.map((pt) => {
              const bx = toX(pt.cLogP);
              const by = toY(pt.dailyDoseMg);
              const fill =
                pt.diliClass === 'SEVERE_WITHDRAWN'
                  ? '#e11d48'
                  : pt.diliClass === 'MODERATE_WARNING'
                    ? '#d97706'
                    : '#059669';
              const placeLeft = pt.cLogP > 4.6 || pt.name === 'Gefitinib';
              const dy = pt.name === 'Nefazodone' ? 4 : 3;
              return (
                <g key={pt.name}>
                  <circle cx={bx} cy={by} r={3.5} fill={fill} fillOpacity={0.85} />
                  <text
                    x={bx + (placeLeft ? -6 : 6)}
                    y={by + dy}
                    textAnchor={placeLeft ? 'end' : 'start'}
                    fontSize="8.5"
                    fill="#475569"
                    paintOrder="stroke"
                    stroke="#ffffff"
                    strokeWidth={2.5}
                  >
                    {pt.name}
                  </text>
                </g>
              );
            })}

            {/* Active candidate crosshair & dot */}
            <line x1={candX} y1={padT} x2={candX} y2={padT + innerH} stroke="#2563eb" strokeWidth={0.9} strokeOpacity={0.35} />
            <line x1={padL} y1={candY} x2={svgW - padR} y2={candY} stroke="#2563eb" strokeWidth={0.9} strokeOpacity={0.35} />
            <circle cx={candX} cy={candY} r={6} fill="#2563eb" stroke="#ffffff" strokeWidth={2} />
            <text
              x={candX + (dili.cLogP > 4.0 ? -9 : 9)}
              y={candY < padT + 22 ? candY + 15 : candY - 9}
              textAnchor={dili.cLogP > 4.0 ? 'end' : 'start'}
              fontSize="9.5"
              fontWeight="700"
              fill="#1d4ed8"
              paintOrder="stroke"
              stroke="#ffffff"
              strokeWidth={3}
            >
              Lead ({dili.dailyDoseMg}mg)
            </text>
          </svg>
          <p className="text-[11px] text-slate-500 leading-relaxed">{copy.quadrantHint}</p>
        </div>

        {/* Bioactivation Structural Alerts & Detox Table */}
        <div className="xl:col-span-7 space-y-2">
          <h3 className="text-xs font-bold text-slate-800">{copy.alertsTitle}</h3>
          {dili.alerts.length === 0 ? (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 px-3.5 py-4 text-xs text-emerald-800">
              ● {copy.noAlertsMsg}
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-600">
                    <th className="py-2 px-3 font-semibold">{copy.colMotif}</th>
                    <th className="py-2 px-3 font-semibold">{copy.colSpecies}</th>
                    <th className="py-2 px-3 font-semibold whitespace-nowrap">{copy.colTrap}</th>
                    <th className="py-2 px-3 font-semibold">{copy.colDetox}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dili.alerts.map((al) => {
                    const st = bandStyle(al.severity);
                    return (
                      <tr key={al.id} className="hover:bg-slate-50/70">
                        <td className="py-2 px-3">
                          <div className="font-semibold text-slate-900">{al.motifName}</div>
                          <div className={`text-[10.5px] font-mono ${st.cls}`}>
                            {st.glyph} {al.severity}
                          </div>
                        </td>
                        <td className="py-2 px-3 text-[11px] text-slate-700">{al.reactiveSpecies}</td>
                        <td className="py-2 px-3 text-[11px] font-mono text-slate-700 whitespace-nowrap">
                          {al.trappingAgent}
                        </td>
                        <td className="py-2 px-3 text-[11px] text-slate-600">{al.medChemDetoxSwap}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Preclinical Trapping Assay Plan */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-1.5 mt-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <FlaskConical className="w-3.5 h-3.5 text-blue-700" />
              <span>{copy.planTitle}</span>
            </div>
            <ul className="space-y-1 text-xs text-slate-700 list-disc pl-4">
              {dili.trappingAssayPlan.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
};
