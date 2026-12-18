import React, { useMemo } from 'react';
import { Utensils, FileText } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V121_COPY } from '../i18n/v121Translations';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';
import {
  evaluateFoodEffectAndSpecialPop,
  type DosingAction,
} from '../scientific/v121Engine';

interface FoodEffectSpecialPopCardProps {
  evaluation: CandidateEvaluation;
  target: ProteinTarget;
  sectionId?: string;
}

function actionStyle(action: DosingAction): { glyph: string; label: string; cls: string } {
  switch (action) {
    case 'NO_CHANGE':
      return { glyph: '●', label: 'No Change', cls: 'text-emerald-700 font-semibold' };
    case 'REDUCE_25_PCT':
      return { glyph: '▲', label: 'Reduce 25%', cls: 'text-amber-700 font-semibold' };
    case 'REDUCE_50_PCT':
      return { glyph: '▲', label: 'Reduce 50%', cls: 'text-amber-700 font-semibold' };
    case 'REDUCE_75_PCT':
      return { glyph: '✖', label: 'Reduce ~65%', cls: 'text-rose-700 font-semibold' };
    case 'AVOID_CONTRAINDICATED':
      return { glyph: '✖', label: 'Avoid Use', cls: 'text-rose-700 font-semibold' };
  }
}

export const FoodEffectSpecialPopCard: React.FC<FoodEffectSpecialPopCardProps> = ({
  evaluation,
  target,
  sectionId = 'sec-food-pop',
}) => {
  const { locale } = useI18n();
  const copy = V121_COPY[locale].foodPop;

  const data = useMemo(
    () => evaluateFoodEffectAndSpecialPop(evaluation, target),
    [evaluation, target]
  );

  const directiveText =
    data.foodDirective === 'TAKE_WITH_FOOD'
      ? copy.directiveWithFood
      : data.foodDirective === 'TAKE_FASTED'
        ? copy.directiveFasted
        : copy.directiveNoRegard;

  const directiveCls =
    data.foodDirective === 'TAKE_WITHOUT_REGARD_TO_FOOD'
      ? 'text-emerald-700'
      : 'text-amber-700';

  // SVG 24h Fasted vs High-Fat Fed curve
  const svgW = 540;
  const svgH = 190;
  const padL = 52;
  const padR = 20;
  const padT = 18;
  const padB = 30;
  const innerW = svgW - padL - padR;
  const innerH = svgH - padT - padB;

  const maxY = Math.max(
    10,
    ...data.timeCourse.map((p) => Math.max(p.fastedNm, p.fedNm))
  ) * 1.15;

  const toX = (h: number) => padL + (h / 24) * innerW;
  const toY = (val: number) => padT + innerH * (1 - val / maxY);

  const fastedPath = data.timeCourse
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(p.hour).toFixed(1)} ${toY(p.fastedNm).toFixed(1)}`)
    .join(' ');
  const fedPath = data.timeCourse
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(p.hour).toFixed(1)} ${toY(p.fedNm).toFixed(1)}`)
    .join(' ');

  return (
    <section
      id={sectionId}
      data-testid="food-effect-special-pop-card"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-5 scroll-mt-24"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 border-b border-slate-100 pb-3.5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Utensils className="w-4 h-4 text-blue-700 shrink-0" />
            <h2 className="text-sm font-bold text-slate-900">{copy.title}</h2>
          </div>
          <p className="text-xs text-slate-500">{copy.subtitle}</p>
        </div>
        <div className="text-xs font-mono text-slate-500 shrink-0">
          {data.moleculeName} · {data.bcsClass} · Ref {data.referenceDailyDoseMg} mg QD
        </div>
      </div>

      {/* 4 KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiFoodRatio}</div>
          <div
            data-testid="food-effect-auc-ratio"
            className="mt-1 text-lg font-mono font-bold tabular-nums text-slate-900"
          >
            {data.fedAucRatio.toFixed(2)}×
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-0.5">
            Cmax {data.fedCmaxRatio.toFixed(2)}× · ΔTmax +{data.tmaxShiftHours}h
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiDirective}</div>
          <div
            data-testid="food-effect-directive"
            className={`mt-1 text-sm font-semibold leading-snug ${directiveCls}`}
          >
            {directiveText}
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-0.5">
            {data.bcsClass} · High-Fat Fed Model
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiClearanceSplit}</div>
          <div className="mt-1 text-lg font-mono font-bold tabular-nums text-slate-900">
            {Math.round(data.fmHepaticFraction * 100)}% / {Math.round(data.feRenalFraction * 100)}%
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-0.5">
            fm Hepatic · fe Renal
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiHalfLife}</div>
          <div className="mt-1 text-lg font-mono font-bold tabular-nums text-slate-900">
            {data.halfLifeHours.toFixed(1)}{' '}
            <span className="text-xs font-normal text-slate-500">h</span>
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-0.5">
            Ref QD Dose {data.referenceDailyDoseMg} mg
          </div>
        </div>
      </div>

      {/* Split Middle Row: 24h Fasted vs Fed Curve + Draft FDA Label */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <div className="xl:col-span-7 bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-800">{copy.curveTitle}</span>
            <div className="flex items-center gap-3 text-[11px]">
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <span className="w-4 h-0.5 border-t-2 border-dashed border-slate-500 inline-block" />
                {copy.curveFastedLegend}
              </span>
              <span className="inline-flex items-center gap-1.5 text-blue-700 font-medium">
                <span className="w-4 h-0.5 bg-blue-600 inline-block" />
                {copy.curveFedLegend}
              </span>
            </div>
          </div>

          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full h-auto bg-white rounded-md border border-slate-200"
            role="img"
            aria-label={copy.curveTitle}
          >
            {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
              const y = padT + innerH * (1 - frac);
              const val = Math.round(maxY * frac);
              return (
                <g key={frac}>
                  <line x1={padL} y1={y} x2={svgW - padR} y2={y} stroke="#f1f5f9" strokeWidth={1} />
                  <text
                    x={padL - 8}
                    y={y + 3}
                    textAnchor="end"
                    fontSize="9.5"
                    fill="#64748b"
                    fontFamily="monospace"
                  >
                    {val}
                  </text>
                </g>
              );
            })}
            {[0, 6, 12, 18, 24].map((hr) => {
              const x = toX(hr);
              return (
                <g key={hr}>
                  <line x1={x} y1={padT} x2={x} y2={padT + innerH} stroke="#f8fafc" strokeWidth={1} />
                  <text
                    x={x}
                    y={svgH - 10}
                    textAnchor="middle"
                    fontSize="9.5"
                    fill="#64748b"
                    fontFamily="monospace"
                  >
                    {hr}h
                  </text>
                </g>
              );
            })}

            <path
              d={fastedPath}
              fill="none"
              stroke="#64748b"
              strokeWidth={2}
              strokeDasharray="5 4"
            />
            <path d={fedPath} fill="none" stroke="#2563eb" strokeWidth={2.5} />
          </svg>
          <p className="text-[11px] text-slate-500 leading-relaxed">{copy.curveHint}</p>
        </div>

        {/* Draft Regulatory Label Guidance */}
        <div className="xl:col-span-5 bg-slate-50 border border-slate-200 rounded-lg p-4 flex flex-col gap-3">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
            <FileText className="w-3.5 h-3.5 text-blue-700 shrink-0" />
            <span>{copy.labelDraftTitle}</span>
          </div>
          <p className="text-xs text-slate-700 leading-relaxed bg-white border border-slate-200 rounded-md p-3">
            {data.draftFdaLabel}
          </p>
          <div className="mt-auto pt-2 border-t border-slate-200/80 text-[11px] font-mono text-slate-500">
            FDA Bioequivalence Corridor: 0.80–1.25× Fed/Fasted AUC Ratio
          </div>
        </div>
      </div>

      {/* Special Populations Dosing Table */}
      <div className="space-y-2">
        <h3 className="text-xs font-bold text-slate-800">{copy.tableTitle}</h3>
        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500">
                <th className="py-2.5 px-3 font-medium">{copy.colCohort}</th>
                <th className="py-2.5 px-3 font-medium">{copy.colCriteria}</th>
                <th className="py-2.5 px-3 font-medium text-right">{copy.colAucFold}</th>
                <th className="py-2.5 px-3 font-medium text-right">{copy.colCmaxFold}</th>
                <th className="py-2.5 px-3 font-medium text-right">{copy.colRecDose}</th>
                <th className="py-2.5 px-3 font-medium">{copy.colAction}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.cohorts.map((cohort) => {
                const st = actionStyle(cohort.dosingAction);
                return (
                  <tr key={cohort.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-semibold text-slate-900 whitespace-nowrap">
                      {cohort.label}
                    </td>
                    <td className="py-2.5 px-3 text-slate-500 font-mono text-[11px]">
                      {cohort.criteria}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-800">
                      {cohort.aucRatio.toFixed(2)}×
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                      {cohort.cmaxRatio.toFixed(2)}×
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-blue-700">
                      {cohort.recommendedDoseMg > 0 ? `${cohort.recommendedDoseMg} mg QD` : 'Avoid'}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`font-mono text-[11px] ${st.cls}`}>
                        {st.glyph} {st.label}
                      </span>
                      <span className="text-[11px] text-slate-500 ml-2">{cohort.labelNote}</span>
                    </td>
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
