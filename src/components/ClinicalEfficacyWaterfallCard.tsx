import React, { useMemo, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V123_COPY } from '../i18n/v123Translations';
import {
  simulateClinicalEfficacyCohort,
  type EfficacyDoseTier,
} from '../scientific/v123Engine';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';

interface ClinicalEfficacyWaterfallCardProps {
  sectionId?: string;
  evaluation: CandidateEvaluation;
  target: ProteinTarget;
}

export const ClinicalEfficacyWaterfallCard: React.FC<ClinicalEfficacyWaterfallCardProps> = ({
  sectionId,
  evaluation,
  target,
}) => {
  const { locale } = useI18n();
  const copy = V123_COPY[locale].efficacy;

  const [doseTier, setDoseTier] = useState<EfficacyDoseTier>('target');
  const [biomarkerSelected, setBiomarkerSelected] = useState<boolean>(true);

  const cohort = useMemo(
    () => simulateClinicalEfficacyCohort(evaluation, target, { doseTier, biomarkerSelected }),
    [evaluation, target, doseTier, biomarkerSelected]
  );

  // Waterfall SVG geometry
  const wfW = 520;
  const wfH = 220;
  const wfPadL = 42;
  const wfPadR = 14;
  const wfPadT = 18;
  const wfPadB = 24;
  const wfInnerW = wfW - wfPadL - wfPadR;
  const wfInnerH = wfH - wfPadT - wfPadB;

  const yMax = cohort.modality === 'ONCOLOGY' ? 50 : cohort.modality === 'METABOLIC' ? 0.6 : 0.5;
  const yMin = cohort.modality === 'ONCOLOGY' ? -100 : cohort.modality === 'METABOLIC' ? -2.6 : -4.2;
  const toWfY = (v: number) => wfPadT + ((yMax - v) / (yMax - yMin)) * wfInnerH;
  const zeroY = toWfY(0);
  const threshY = toWfY(cohort.responderThreshold);
  const barStep = wfInnerW / cohort.patients.length;
  const barW = Math.max(4, barStep - 2.2);

  // Kaplan-Meier SVG geometry
  const kmW = 460;
  const kmH = 220;
  const kmPadL = 40;
  const kmPadR = 16;
  const kmPadT = 18;
  const kmPadB = 28;
  const kmInnerW = kmW - kmPadL - kmPadR;
  const kmInnerH = kmH - kmPadT - kmPadB;
  const maxTime = cohort.survivalCurve[cohort.survivalCurve.length - 1]?.time || 24;
  const toKmX = (t: number) => kmPadL + (t / maxTime) * kmInnerW;
  const toKmY = (pct: number) => kmPadT + ((100 - pct) / 100) * kmInnerH;

  const buildStepPath = (selector: (pt: typeof cohort.survivalCurve[number]) => number) =>
    cohort.survivalCurve
      .map((pt, i) => {
        const x = toKmX(pt.time);
        const y = toKmY(selector(pt));
        if (i === 0) return `M ${x.toFixed(1)} ${y.toFixed(1)}`;
        const prevY = toKmY(selector(cohort.survivalCurve[i - 1]));
        return `L ${x.toFixed(1)} ${prevY.toFixed(1)} L ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');

  const candKmPath = buildStepPath((pt) => pt.candidatePct);
  const socKmPath = buildStepPath((pt) => pt.socPct);

  const orrTitle =
    cohort.modality === 'ONCOLOGY'
      ? copy.kpiOrr
      : cohort.modality === 'METABOLIC'
        ? copy.kpiOrrMetabolic
        : copy.kpiOrrAntiviral;
  const medianTitle =
    cohort.modality === 'ONCOLOGY'
      ? copy.kpiMedianTime
      : cohort.modality === 'METABOLIC'
        ? copy.kpiMedianMetabolic
        : copy.kpiMedianAntiviral;
  const wfTitle =
    cohort.modality === 'ONCOLOGY'
      ? copy.waterfallTitleOnc
      : cohort.modality === 'METABOLIC'
        ? copy.waterfallTitleMet
        : copy.waterfallTitleAnt;
  const kmTitle =
    cohort.modality === 'ONCOLOGY'
      ? copy.kmTitleOnc
      : cohort.modality === 'METABOLIC'
        ? copy.kmTitleMet
        : copy.kmTitleAnt;

  const unitSuffix = cohort.modality === 'ONCOLOGY' ? '%' : cohort.modality === 'METABOLIC' ? '%' : ' log10';
  const timeSuffix =
    cohort.timeUnit === 'months' ? 'mo' : cohort.timeUnit === 'weeks' ? 'wk' : 'd';

  const verdictLabel =
    cohort.benefitRiskVerdict === 'HIGH_THERAPEUTIC_GAIN'
      ? { text: '● HIGH GAIN', cls: 'text-emerald-700' }
      : cohort.benefitRiskVerdict === 'BALANCED_CLINICAL'
        ? { text: '▲ BALANCED', cls: 'text-blue-700' }
        : { text: '✖ NARROW TI', cls: 'text-rose-700' };

  const wfTicks =
    cohort.modality === 'ONCOLOGY'
      ? [40, 0, -30, -60, -100]
      : cohort.modality === 'METABOLIC'
        ? [0.5, 0, -0.7, -1.5, -2.5]
        : [0, -1.5, -3.0, -4.0];

  const kmTicks = cohort.modality === 'ANTIVIRAL' ? [0, 3, 7, 10, 14] : [0, 6, 12, 18, 24];

  return (
    <section
      id={sectionId}
      data-testid="clinical-efficacy-waterfall-card"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-5 scroll-mt-32"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-blue-700 shrink-0" />
            <h2 className="text-base font-semibold text-slate-900">{copy.title}</h2>
          </div>
          <p className="text-xs text-slate-500">{copy.subtitle}</p>
        </div>
        <div className="text-xs font-mono text-slate-600 shrink-0">
          {target.symbol} · {cohort.simulatedDoseMg} mg QD ·{' '}
          <span className={`font-semibold ${verdictLabel.cls}`}>{verdictLabel.text}</span>
        </div>
      </div>

      {/* Interactive Controls */}
      <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-600">{copy.doseLabel}:</span>
          {(
            [
              ['low', copy.doseLow],
              ['target', copy.doseTarget],
              ['high', copy.doseHigh],
            ] as [EfficacyDoseTier, string][]
          ).map(([tier, label]) => (
            <button
              key={tier}
              type="button"
              data-testid={`efficacy-dose-${tier}`}
              onClick={() => setDoseTier(tier)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                doseTier === tier
                  ? 'bg-blue-700 text-white border-blue-700'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
          <input
            type="checkbox"
            data-testid="efficacy-biomarker-toggle"
            checked={biomarkerSelected}
            onChange={(e) => setBiomarkerSelected(e.target.checked)}
            className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
          />
          <span>{copy.biomarkerToggle}</span>
        </label>
      </div>

      {/* 4 KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{orrTitle}</div>
          <div
            data-testid="efficacy-orr"
            className="mt-1 text-xl font-mono font-bold tabular-nums text-blue-700"
          >
            {cohort.orrPct}%
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-slate-500">
            Mean {cohort.meanDelta}
            {unitSuffix} vs SoC {cohort.socMeanDelta}
            {unitSuffix}
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiDcr}</div>
          <div
            data-testid="efficacy-dcr"
            className="mt-1 text-xl font-mono font-bold tabular-nums text-slate-900"
          >
            {cohort.dcrPct}%
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-slate-500">
            N = {cohort.cohortSize} Virtual Cohort
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{medianTitle}</div>
          <div
            data-testid="efficacy-hr"
            className="mt-1 text-lg font-mono font-bold tabular-nums text-emerald-700"
          >
            {cohort.medianTimeToEvent} {timeSuffix}{' '}
            <span className="text-xs font-normal text-slate-600">· HR {cohort.hazardRatio}</span>
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-slate-500">
            SoC {cohort.socMedianTimeToEvent} {timeSuffix}
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiAe}</div>
          <div
            data-testid="efficacy-ae"
            className={`mt-1 text-xl font-mono font-bold tabular-nums ${
              cohort.grade3PlusAePct <= 20
                ? 'text-emerald-700'
                : cohort.grade3PlusAePct <= 35
                  ? 'text-amber-700'
                  : 'text-rose-700'
            }`}
          >
            {cohort.grade3PlusAePct}%
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-slate-500">
            {cohort.simulatedDoseMg} mg QD Tolerability
          </div>
        </div>
      </div>

      {/* Dual Chart Split: Waterfall + Kaplan-Meier */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        {/* Left: Waterfall Chart */}
        <div className="xl:col-span-7 bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-800">{wfTitle}</span>
            <div className="flex items-center gap-2.5 text-[10.5px] font-mono text-slate-600">
              {cohort.modality === 'ONCOLOGY' ? (
                <>
                  <span className="text-emerald-700 font-semibold">■ CR</span>
                  <span className="text-blue-700 font-semibold">■ PR</span>
                  <span className="text-slate-500 font-semibold">■ SD</span>
                  <span className="text-rose-600 font-semibold">■ PD</span>
                </>
              ) : cohort.modality === 'METABOLIC' ? (
                <>
                  <span className="text-emerald-700 font-semibold">
                    ■ {locale === 'zh' ? '深度达标' : locale === 'ja' ? '著効' : 'Deep'}
                  </span>
                  <span className="text-blue-700 font-semibold">
                    ■ {locale === 'zh' ? '达标' : locale === 'ja' ? '達成' : 'Target'}
                  </span>
                  <span className="text-slate-500 font-semibold">
                    ■ {locale === 'zh' ? '部分改善' : locale === 'ja' ? '部分改善' : 'Partial'}
                  </span>
                  <span className="text-rose-600 font-semibold">
                    ■ {locale === 'zh' ? '无应答' : locale === 'ja' ? '非奏効' : 'Non-Resp'}
                  </span>
                </>
              ) : (
                <>
                  <span className="text-emerald-700 font-semibold">
                    ■ {locale === 'zh' ? '病毒清除' : locale === 'ja' ? '消失' : 'Cleared'}
                  </span>
                  <span className="text-blue-700 font-semibold">
                    ■ {locale === 'zh' ? '显著下降' : locale === 'ja' ? '有意低下' : 'Strong'}
                  </span>
                  <span className="text-slate-500 font-semibold">
                    ■ {locale === 'zh' ? '轻度下降' : locale === 'ja' ? '軽度低下' : 'Mild'}
                  </span>
                  <span className="text-rose-600 font-semibold">
                    ■ {locale === 'zh' ? '无应答' : locale === 'ja' ? '非奏効' : 'Non-Resp'}
                  </span>
                </>
              )}
            </div>
          </div>
          <svg
            viewBox={`0 0 ${wfW} ${wfH}`}
            className="w-full h-auto bg-white rounded-md border border-slate-200"
            role="img"
            aria-label={wfTitle}
          >
            {wfTicks.map((val) => {
              const y = toWfY(val);
              return (
                <g key={val}>
                  <line
                    x1={wfPadL}
                    y1={y}
                    x2={wfW - wfPadR}
                    y2={y}
                    stroke={val === 0 ? '#94a3b8' : '#f1f5f9'}
                    strokeWidth={val === 0 ? 1.2 : 1}
                  />
                  <text
                    x={wfPadL - 6}
                    y={y + 3}
                    textAnchor="end"
                    fontSize="8.5"
                    fill="#64748b"
                    fontFamily="monospace"
                  >
                    {val > 0 ? `+${val}` : val}
                  </text>
                </g>
              );
            })}

            {/* Patient bars */}
            {cohort.patients.map((pt, idx) => {
              const x = wfPadL + idx * barStep + 1;
              const valY = toWfY(pt.deltaValue);
              const rectY = Math.min(zeroY, valY);
              const rectH = Math.max(1.5, Math.abs(valY - zeroY));
              const fill =
                pt.responseClass === 'CR'
                  ? '#059669'
                  : pt.responseClass === 'PR'
                    ? '#2563eb'
                    : pt.responseClass === 'SD'
                      ? '#94a3b8'
                      : '#e11d48';
              return (
                <rect
                  key={pt.patientId}
                  x={x}
                  y={rectY}
                  width={barW}
                  height={rectH}
                  rx={1}
                  fill={fill}
                />
              );
            })}

            {/* Responder threshold line */}
            <line
              x1={wfPadL}
              y1={threshY}
              x2={wfW - wfPadR}
              y2={threshY}
              stroke="#059669"
              strokeWidth={1.2}
              strokeDasharray="4 3"
            />
            <text
              x={wfW - wfPadR - 4}
              y={threshY - 4}
              textAnchor="end"
              fontSize="8.5"
              fontWeight="600"
              fill="#047857"
              fontFamily="monospace"
              paintOrder="stroke"
              stroke="#ffffff"
              strokeWidth={3.5}
              strokeLinejoin="round"
            >
              Responder ({cohort.responderThreshold}
              {unitSuffix})
            </text>
          </svg>
        </div>

        {/* Right: Kaplan-Meier / Durability Curve */}
        <div className="xl:col-span-5 bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-800">{kmTitle}</span>
            <div className="flex items-center gap-3 text-[10.5px] font-mono">
              <span className="inline-flex items-center gap-1 text-blue-700">
                <span className="inline-block w-3 h-0.5 bg-blue-600" />
                {copy.candLegend}
              </span>
              <span className="inline-flex items-center gap-1 text-slate-500">
                <span className="inline-block w-3 h-0.5 border-t border-dashed border-slate-400" />
                {copy.socLegend}
              </span>
            </div>
          </div>

          <svg
            viewBox={`0 0 ${kmW} ${kmH}`}
            className="w-full h-auto bg-white rounded-md border border-slate-200"
            role="img"
            aria-label={kmTitle}
          >
            {[0, 25, 50, 75, 100].map((pct) => {
              const y = toKmY(pct);
              return (
                <g key={pct}>
                  <line
                    x1={kmPadL}
                    y1={y}
                    x2={kmW - kmPadR}
                    y2={y}
                    stroke={pct === 50 ? '#cbd5e1' : '#f1f5f9'}
                    strokeWidth={1}
                    strokeDasharray={pct === 50 ? '3 3' : undefined}
                  />
                  <text
                    x={kmPadL - 6}
                    y={y + 3}
                    textAnchor="end"
                    fontSize="8.5"
                    fill="#64748b"
                    fontFamily="monospace"
                  >
                    {pct}%
                  </text>
                </g>
              );
            })}

            {kmTicks.map((t) => {
              const x = toKmX(t);
              return (
                <g key={t}>
                  <line x1={x} y1={kmPadT} x2={x} y2={kmPadT + kmInnerH} stroke="#f1f5f9" strokeWidth={1} />
                  <text
                    x={x}
                    y={kmH - 9}
                    textAnchor="middle"
                    fontSize="8.5"
                    fill="#64748b"
                    fontFamily="monospace"
                  >
                    {t}
                    {timeSuffix}
                  </text>
                </g>
              );
            })}

            <path
              d={socKmPath}
              fill="none"
              stroke="#94a3b8"
              strokeWidth={1.6}
              strokeDasharray="4 3"
            />
            <path d={candKmPath} fill="none" stroke="#2563eb" strokeWidth={2.2} />

            <g>
              <rect
                x={kmPadL + 6}
                y={kmPadT + kmInnerH - 22}
                width={150}
                height={17}
                rx={4}
                fill="#ffffff"
                fillOpacity={0.94}
                stroke="#bfdbfe"
                strokeWidth={0.8}
              />
              <text
                x={kmPadL + 12}
                y={kmPadT + kmInnerH - 10.5}
                textAnchor="start"
                fontSize="8.5"
                fontWeight="600"
                fill="#1d4ed8"
                fontFamily="monospace"
              >
                HR = {cohort.hazardRatio} · Med {cohort.medianTimeToEvent} {timeSuffix}
              </text>
            </g>
          </svg>
        </div>
      </div>

      {/* Trilingual Clinical Guidance */}
      <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2">
        <div className="text-xs font-semibold text-slate-800">{copy.guidanceTitle}</div>
        <ul className="space-y-1.5 text-xs text-slate-700 leading-relaxed list-disc pl-4">
          {cohort.guidance[locale].map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
      </div>
    </section>
  );
};
