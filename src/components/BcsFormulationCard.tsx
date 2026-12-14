import React, { useMemo } from 'react';
import { Beaker, CheckCircle2, Droplets, Pill } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V115_COPY } from '../i18n/v115Translations';
import { evaluateBcsAndFormulation } from '../scientific/v115Engine';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';

interface BcsFormulationCardProps {
  candidate: CandidateEvaluation;
  target: ProteinTarget;
}

export const BcsFormulationCard: React.FC<BcsFormulationCardProps> = ({
  candidate,
  target,
}) => {
  const { locale } = useI18n();
  const copy = V115_COPY[locale].bcsFormulation;

  const report = useMemo(
    () => evaluateBcsAndFormulation(candidate, target),
    [candidate, target]
  );

  // SVG Dissolution Chart coordinates (0 -> 240 min, 0 -> 100%)
  const svgW = 460;
  const svgH = 160;
  const padL = 40;
  const padR = 20;
  const padT = 16;
  const padB = 26;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const xForTime = (t: number) => padL + (t / 240) * plotW;
  const yForPct = (pct: number) => padT + plotH - (Math.max(0, Math.min(100, pct)) / 100) * plotH;

  const fassifPoints = report.dissolutionCurve
    .map((p) => `${xForTime(p.timeMin).toFixed(1)},${yForPct(p.fassifPct).toFixed(1)}`)
    .join(' ');
  const fessifPoints = report.dissolutionCurve
    .map((p) => `${xForTime(p.timeMin).toFixed(1)},${yForPct(p.fessifPct).toFixed(1)}`)
    .join(' ');

  const bcsBadgeTone =
    report.bcsClass === 'BCS I'
      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
      : report.bcsClass === 'BCS IIa' || report.bcsClass === 'BCS III'
        ? 'bg-amber-50 text-amber-800 border-amber-200'
        : 'bg-rose-50 text-rose-800 border-rose-200';

  return (
    <section
      data-testid="bcs-formulation-card"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <Pill className="w-4 h-4 text-teal-700" />
            <h3 className="text-sm font-bold text-slate-900">{copy.title}</h3>
          </div>
          <p className="text-xs text-slate-600 mt-1">{copy.subtitle}</p>
        </div>

        <span
          data-testid="bcs-class-badge"
          className={`inline-flex items-center px-3 py-1 rounded-md border text-xs font-bold font-mono shrink-0 ${bcsBadgeTone}`}
        >
          {report.bcsClass} · Do {report.doseNumberDo}
        </span>
      </div>

      {/* Top 4 KPI Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
          <div className="text-[11px] text-slate-500">{copy.bcsClassLabel}</div>
          <div className="text-base font-bold font-mono text-slate-900 mt-0.5">{report.bcsClass}</div>
          <div className="text-[10px] text-slate-600 mt-0.5">{report.bcsBadgeSummary}</div>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
          <div className="text-[11px] text-slate-500">{copy.doseNumberLabel}</div>
          <div className="text-base font-bold font-mono tabular-nums text-slate-900 mt-0.5">
            {report.doseNumberDo}
          </div>
          <div className="text-[10px] text-slate-600 font-mono mt-0.5">
            Cs {report.solubilityMgMl} mg/mL · {report.predictedFihDoseMg} mg
          </div>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
          <div className="text-[11px] text-slate-500">{copy.foodEffectLabel}</div>
          <div className="text-base font-bold font-mono tabular-nums text-amber-800 mt-0.5">
            {report.foodEffectFold}×
          </div>
          <div className="text-[10px] text-slate-600 font-mono mt-0.5">{report.foodEffectLabel}</div>
        </div>
        <div className="bg-emerald-50/70 border border-emerald-200 rounded-lg p-3">
          <div className="text-[11px] text-emerald-800">{copy.oralUpliftLabel}</div>
          <div className="text-base font-bold font-mono tabular-nums text-emerald-900 mt-0.5">
            {report.baselineOralFPct}% → {report.formulatedOralFPct}%
          </div>
          <div className="text-[10px] text-emerald-700 font-mono mt-0.5">
            {report.ionClass} · LogD7.4 {report.logD74}
          </div>
        </div>
      </div>

      {/* Dissolution SVG Curve + Salt Screening Table */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/50 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-800 flex items-center gap-1.5">
              <Droplets className="w-3.5 h-3.5 text-blue-600" />
              <span>{copy.dissolutionTitle}</span>
            </span>
            <span className="inline-flex items-center gap-3 text-[10px] text-slate-600">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-0.5 bg-blue-600 inline-block" /> FaSSIF
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-0.5 bg-teal-600 inline-block" /> FeSSIF
              </span>
            </span>
          </div>

          <svg
            data-testid="bcs-dissolution-svg"
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full h-[160px]"
            role="img"
            aria-label={copy.dissolutionTitle}
          >
            {[0, 25, 50, 75, 100].map((v) => {
              const y = yForPct(v);
              return (
                <g key={v}>
                  <line x1={padL} y1={y} x2={svgW - padR} y2={y} stroke="#E2E8F0" strokeDasharray="3 3" />
                  <text x={padL - 6} y={y + 3} textAnchor="end" fontSize="9" fill="#64748B">
                    {v}%
                  </text>
                </g>
              );
            })}
            {[0, 60, 120, 180, 240].map((t) => (
              <text
                key={t}
                x={xForTime(t)}
                y={svgH - 6}
                textAnchor="middle"
                fontSize="9"
                fill="#64748B"
              >
                {t}m
              </text>
            ))}
            <polyline fill="none" stroke="#0D9488" strokeWidth="2.2" strokeDasharray="5 3" points={fessifPoints} />
            <polyline fill="none" stroke="#2563EB" strokeWidth="2.5" points={fassifPoints} />
            {report.dissolutionCurve.map((p) => (
              <g key={p.timeMin}>
                <circle cx={xForTime(p.timeMin)} cy={yForPct(p.fessifPct)} r="3" fill="#0D9488" />
                <circle cx={xForTime(p.timeMin)} cy={yForPct(p.fassifPct)} r="3.2" fill="#2563EB" />
              </g>
            ))}
          </svg>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
            <Beaker className="w-3.5 h-3.5 text-teal-700" />
            <span>{copy.saltTableTitle}</span>
          </div>
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500">
                <tr>
                  <th className="py-2 px-3">{copy.colCounterIon}</th>
                  <th className="py-2 px-2 text-right">{copy.colDeltaPka}</th>
                  <th className="py-2 px-2 text-right">{copy.colSolGain}</th>
                  <th className="py-2 px-3 text-right">{copy.colHygro}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.saltOptions.map((opt) => (
                  <tr key={opt.counterIon} className="hover:bg-slate-50/70">
                    <td className="py-2 px-3">
                      <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                        <span>{opt.counterIon}</span>
                        {opt.recommended && (
                          <span className="px-1.5 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200 text-[10px] font-semibold">
                            {copy.recommendedTag}
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-500 mt-0.5">{opt.rationale}</div>
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-800">
                      {opt.deltaPka.toFixed(1)}
                    </td>
                    <td className="py-2 px-2 text-right font-mono font-semibold text-teal-800">
                      {opt.solubilityGainFold}×
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-[10px] text-slate-600">
                      {opt.hygroscopicityRisk}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Enabling Formulation Strategy & Pre-IND CMC Checklist */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="rounded-lg border border-teal-200 bg-teal-50/50 p-3.5 space-y-1">
          <div className="text-[11px] font-semibold text-teal-800">{copy.strategyTitle}</div>
          <div className="text-xs font-bold text-teal-950">{report.enablingStrategyTitle}</div>
          <div className="font-mono text-[11px] text-teal-900 bg-white/80 border border-teal-200/70 rounded px-2.5 py-1.5 mt-1">
            {report.excipientSystem}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
          <div className="text-[11px] font-semibold text-slate-700">{copy.cmcChecklistTitle}</div>
          <ul className="space-y-1 text-[11px] text-slate-700">
            {report.cmcChecklist.map((item, idx) => (
              <li key={idx} className="flex items-start gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-teal-700 shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
};
