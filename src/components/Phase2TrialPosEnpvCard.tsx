import React, { useEffect, useMemo, useState } from 'react';
import { BarChart3, Calculator, TrendingUp } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V119_COPY } from '../i18n/v119Translations';
import {
  evaluatePhase2AndEnpv,
  getDefaultPhase2Params,
  type Phase2InputParams,
} from '../scientific/v119Engine';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';

interface Phase2TrialPosEnpvCardProps {
  evaluation: CandidateEvaluation;
  target: ProteinTarget;
  sectionId?: string;
}

export const Phase2TrialPosEnpvCard: React.FC<Phase2TrialPosEnpvCardProps> = ({
  evaluation,
  target,
  sectionId,
}) => {
  const { locale } = useI18n();
  const copy = V119_COPY[locale].phase2Enpv;

  const [params, setParams] = useState<Phase2InputParams>(() => getDefaultPhase2Params(target));

  useEffect(() => {
    setParams(getDefaultPhase2Params(target));
  }, [target.targetId]);

  const result = useMemo(
    () => evaluatePhase2AndEnpv(evaluation, target, params),
    [evaluation, target, params]
  );

  const verdictLabel =
    result.commercialVerdict === 'HIGH_VALUE_PRIORITY'
      ? copy.verdictHigh
      : result.commercialVerdict === 'VIABLE_COMMERCIAL_CASE'
        ? copy.verdictViable
        : copy.verdictPartner;

  const verdictCls =
    result.commercialVerdict === 'HIGH_VALUE_PRIORITY'
      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
      : result.commercialVerdict === 'VIABLE_COMMERCIAL_CASE'
        ? 'bg-blue-50 border-blue-200 text-blue-800'
        : 'bg-amber-50 border-amber-200 text-amber-900';

  return (
    <section
      id={sectionId}
      data-testid="phase2-pos-enpv-card"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-5 scroll-mt-24"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="space-y-1 max-w-3xl">
          <div className="flex items-center gap-2">
            <Calculator className="w-4 h-4 text-blue-700 shrink-0" />
            <h2 className="text-base font-bold text-slate-900 tracking-tight">{copy.title}</h2>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">{copy.subtitle}</p>
        </div>

        <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg shrink-0 self-start">
          <button
            type="button"
            data-testid="phase2-design-two-arm"
            onClick={() => setParams((p) => ({ ...p, designMode: 'two_arm_rct' }))}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              params.designMode === 'two_arm_rct'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {copy.designTwoArm}
          </button>
          <button
            type="button"
            data-testid="phase2-design-single-arm"
            onClick={() => setParams((p) => ({ ...p, designMode: 'single_arm_simon' }))}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              params.designMode === 'single_arm_simon'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {copy.designSingleArm}
          </button>
        </div>
      </div>

      {/* Main Split: Left Interactive Controls | Right Trial Sizing + PoS/eNPV */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left Parameter Sliders */}
        <div className="xl:col-span-5 bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3.5">
          {/* Biomarker Prevalence */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="p2-prevalence" className="font-medium text-slate-700">
                {copy.prevalenceLabel}
              </label>
              <span className="font-mono tabular-nums font-bold text-slate-900">
                {params.biomarkerPrevalencePct}%
              </span>
            </div>
            <input
              id="p2-prevalence"
              data-testid="phase2-prevalence-slider"
              type="range"
              min={10}
              max={100}
              step={5}
              value={params.biomarkerPrevalencePct}
              onChange={(e) =>
                setParams((p) => ({ ...p, biomarkerPrevalencePct: Number(e.target.value) }))
              }
              className="w-full accent-blue-700 cursor-pointer"
            />
          </div>

          {/* CDx Sensitivity */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="p2-cdx" className="font-medium text-slate-700">
                {copy.cdxSensLabel}
              </label>
              <span className="font-mono tabular-nums font-bold text-slate-900">
                {params.cdxSensitivityPct}%
              </span>
            </div>
            <input
              id="p2-cdx"
              type="range"
              min={70}
              max={99}
              step={1}
              value={params.cdxSensitivityPct}
              onChange={(e) =>
                setParams((p) => ({ ...p, cdxSensitivityPct: Number(e.target.value) }))
              }
              className="w-full accent-blue-700 cursor-pointer"
            />
          </div>

          {/* Control vs Treatment Response */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="p2-ctrl" className="font-medium text-slate-700 truncate">
                  {copy.ctrlRateLabel}
                </label>
                <span className="font-mono tabular-nums font-bold text-slate-900">
                  {params.controlResponsePct}%
                </span>
              </div>
              <input
                id="p2-ctrl"
                type="range"
                min={5}
                max={55}
                step={1}
                value={params.controlResponsePct}
                onChange={(e) => {
                  const nextCtrl = Number(e.target.value);
                  setParams((p) => ({
                    ...p,
                    controlResponsePct: nextCtrl,
                    treatmentResponsePct: Math.max(p.treatmentResponsePct, nextCtrl + 10),
                  }));
                }}
                className="w-full accent-slate-600 cursor-pointer"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="p2-trt" className="font-medium text-slate-700 truncate">
                  {copy.trtRateLabel}
                </label>
                <span className="font-mono tabular-nums font-bold text-blue-700">
                  {params.treatmentResponsePct}%
                </span>
              </div>
              <input
                id="p2-trt"
                type="range"
                min={15}
                max={88}
                step={1}
                value={params.treatmentResponsePct}
                onChange={(e) => {
                  const nextTrt = Number(e.target.value);
                  setParams((p) => ({
                    ...p,
                    treatmentResponsePct: Math.max(nextTrt, p.controlResponsePct + 8),
                  }));
                }}
                className="w-full accent-blue-700 cursor-pointer"
              />
            </div>
          </div>

          {/* Power & Alpha Controls */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="space-y-1">
              <div className="text-xs font-medium text-slate-700">{copy.powerLabel}</div>
              <div className="grid grid-cols-4 gap-1">
                {([75, 80, 85, 90] as const).map((pw) => (
                  <button
                    key={pw}
                    type="button"
                    data-testid={`phase2-power-${pw}`}
                    onClick={() => setParams((p) => ({ ...p, powerPct: pw }))}
                    className={`py-1 text-[11px] font-mono rounded border transition-colors cursor-pointer ${
                      params.powerPct === pw
                        ? 'bg-blue-700 text-white border-blue-700 font-semibold'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    {pw}%
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-xs font-medium text-slate-700">{copy.alphaLabel}</div>
              <div className="grid grid-cols-3 gap-1">
                {([0.025, 0.05, 0.1] as const).map((al) => (
                  <button
                    key={al}
                    type="button"
                    onClick={() => setParams((p) => ({ ...p, alphaOneSided: al }))}
                    className={`py-1 text-[11px] font-mono rounded border transition-colors cursor-pointer ${
                      params.alphaOneSided === al
                        ? 'bg-slate-900 text-white border-slate-900 font-semibold'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    {al}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Dropout & Peak Sales */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="p2-drop" className="font-medium text-slate-700">
                  {copy.dropoutLabel}
                </label>
                <span className="font-mono tabular-nums font-bold text-slate-900">
                  {params.dropoutPct}%
                </span>
              </div>
              <input
                id="p2-drop"
                type="range"
                min={5}
                max={25}
                step={1}
                value={params.dropoutPct}
                onChange={(e) => setParams((p) => ({ ...p, dropoutPct: Number(e.target.value) }))}
                className="w-full accent-slate-600 cursor-pointer"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="p2-sales" className="font-medium text-slate-700">
                  {copy.peakSalesLabel}
                </label>
                <span className="font-mono tabular-nums font-bold text-emerald-700">
                  ${params.peakSalesUsdM}M
                </span>
              </div>
              <input
                id="p2-sales"
                type="range"
                min={300}
                max={5000}
                step={100}
                value={params.peakSalesUsdM}
                onChange={(e) => setParams((p) => ({ ...p, peakSalesUsdM: Number(e.target.value) }))}
                className="w-full accent-emerald-700 cursor-pointer"
              />
            </div>
          </div>

          <div className="text-[11px] text-slate-600 border-t border-slate-200 pt-2.5 flex items-center justify-between">
            <span>{copy.enrichmentNote}</span>
            <span className="font-mono tabular-nums font-semibold text-blue-700">
              +{result.enrichmentUpliftPct}% (Δ {result.effectDeltaPct}%)
            </span>
          </div>
        </div>

        {/* Right Outputs: KPI Strip + PoS Waterfall + rNPV Scenarios */}
        <div className="xl:col-span-7 space-y-4">
          {/* 4 Trial Sizing KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
              <div className="text-[11px] text-slate-500">{copy.enrolledPerArmLabel}</div>
              <div
                data-testid="phase2-enrolled-per-arm"
                className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900"
              >
                {result.enrolledPerArm}
              </div>
              <div className="text-[10px] font-mono text-slate-500">
                Evaluable: {result.evaluablePerArm}
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
              <div className="text-[11px] text-slate-500">{copy.totalEnrolledLabel}</div>
              <div
                data-testid="phase2-total-enrolled"
                className="mt-1 text-xl font-bold font-mono tabular-nums text-blue-800"
              >
                {result.totalEnrolledN}
              </div>
              <div className="text-[10px] font-mono text-slate-500">
                {result.recommendedSites} {copy.sitesUnit}
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
              <div className="text-[11px] text-slate-500">{copy.totalScreenedLabel}</div>
              <div
                data-testid="phase2-total-screened"
                className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900"
              >
                {result.totalScreenedN}
              </div>
              <div className="text-[10px] font-mono text-amber-700">
                Screen fail {result.screenFailRatePct}%
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
              <div className="text-[11px] text-slate-500">{copy.trialCostLabel}</div>
              <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
                ${result.phase2TrialCostUsdM}M
              </div>
              <div className="text-[10px] font-mono text-slate-500">
                ~{result.enrollmentMonths} {copy.monthsUnit}
              </div>
            </div>
          </div>

          {/* PoS Waterfall */}
          <div className="border border-slate-200 rounded-lg p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <BarChart3 className="w-3.5 h-3.5 text-blue-700" />
                <span>{copy.posWaterfallTitle}</span>
              </div>
              <div className="text-xs font-mono tabular-nums font-bold text-blue-800">
                {copy.cumPosLabel}: {result.cumulativePosPct}%
              </div>
            </div>

            <div className="space-y-2">
              {result.posSteps.map((step) => (
                <div key={step.stage} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-slate-800">{step.stage}</span>
                    <span className="font-mono tabular-nums text-slate-700">
                      Stage {step.stageProbPct}% · Cum {step.cumulativeProbPct}%
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-sm overflow-hidden flex">
                    <div
                      className="h-full bg-blue-600"
                      style={{ width: `${Math.min(100, step.cumulativeProbPct)}%` }}
                    />
                  </div>
                  <div className="text-[10px] text-slate-500">{step.driverNote}</div>
                </div>
              ))}
            </div>
          </div>

          {/* rNPV / eNPV Sensitivity Table */}
          <div className="border border-slate-200 rounded-lg p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <TrendingUp className="w-3.5 h-3.5 text-emerald-700" />
                <span>{copy.enpvTitle}</span>
              </div>
              <span className={`px-2.5 py-0.5 rounded border text-[11px] font-semibold ${verdictCls}`}>
                {verdictLabel}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {result.scenarios.map((sc) => {
                const isBase = sc.label === 'Base';
                return (
                  <div
                    key={sc.label}
                    className={`rounded-lg border p-2.5 ${
                      isBase ? 'bg-slate-900 text-white border-slate-900' : 'bg-slate-50 text-slate-900 border-slate-200'
                    }`}
                  >
                    <div className={`text-[11px] font-semibold ${isBase ? 'text-slate-300' : 'text-slate-500'}`}>
                      {sc.label} Case
                    </div>
                    <div
                      data-testid={isBase ? 'phase2-base-enpv' : undefined}
                      className={`mt-1 text-lg font-bold font-mono tabular-nums ${
                        sc.enpvUsdM >= 0
                          ? isBase
                            ? 'text-emerald-400'
                            : 'text-emerald-700'
                          : isBase
                            ? 'text-rose-400'
                            : 'text-rose-700'
                      }`}
                    >
                      {sc.enpvUsdM >= 0 ? `$${sc.enpvUsdM}M` : `-$${Math.abs(sc.enpvUsdM)}M`}
                    </div>
                    <div className={`text-[10px] font-mono tabular-nums mt-0.5 ${isBase ? 'text-slate-400' : 'text-slate-500'}`}>
                      Peak ${sc.peakSalesUsdM}M · LOA {sc.cumulativePosPct}%
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="text-[11px] font-mono tabular-nums text-slate-500 flex items-center justify-between">
              <span>{copy.expectedRdLabel}: ${result.expectedTotalRAndDUsdM}M</span>
              <span>WACC {params.discountRatePct}% · 10y Exclusivity</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
