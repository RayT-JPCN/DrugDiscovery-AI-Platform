import React, { useEffect, useMemo, useState } from 'react';
import { TrendingUp } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V123_COPY } from '../i18n/v123Translations';
import {
  evaluateCommercialAccessModel,
  getMarketRegionPreset,
  type CommercialMarketRegion,
} from '../scientific/v123Engine';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';

interface CommercialAccessCardProps {
  sectionId?: string;
  evaluation: CandidateEvaluation;
  target: ProteinTarget;
}

export const CommercialAccessCard: React.FC<CommercialAccessCardProps> = ({
  sectionId,
  evaluation,
  target,
}) => {
  const { locale } = useI18n();
  const copy = V123_COPY[locale].commercial;

  const [region, setRegion] = useState<CommercialMarketRegion>('us');
  const preset = useMemo(() => getMarketRegionPreset(target, region), [target, region]);

  const [annualPrice, setAnnualPrice] = useState<number>(preset.defaultAnnualPriceUsd);
  const [peakShare, setPeakShare] = useState<number>(preset.defaultPeakSharePct);
  const [launchYear, setLaunchYear] = useState<number>(2029);

  useEffect(() => {
    setAnnualPrice(preset.defaultAnnualPriceUsd);
    setPeakShare(preset.defaultPeakSharePct);
  }, [preset]);

  const model = useMemo(
    () =>
      evaluateCommercialAccessModel(evaluation, target, {
        region,
        annualNetPriceUsd: annualPrice,
        peakSharePct: peakShare,
        launchYear,
      }),
    [evaluation, target, region, annualPrice, peakShare, launchYear]
  );

  // 10-Year Revenue Ramp SVG
  const svgW = 660;
  const svgH = 225;
  const padL = 52;
  const padR = 16;
  const padT = 22;
  const padB = 30;
  const innerW = svgW - padL - padR;
  const innerH = svgH - padT - padB;
  const maxRev = Math.max(50, model.peakSalesUsdM * 1.18);
  const slotW = innerW / model.revenueCurve.length;
  const barW = Math.max(22, slotW - 14);
  const toY = (v: number) => padT + innerH - (v / maxRev) * innerH;

  const firstLoeIdx = model.revenueCurve.findIndex((pt) => pt.isPostLoe);
  const loeMarkerX =
    firstLoeIdx >= 0 ? padL + firstLoeIdx * slotW + 2 : null;

  const verdictBadge =
    model.commercialVerdict === 'BLOCKBUSTER'
      ? { text: '● BLOCKBUSTER (≥$1B)', cls: 'text-emerald-700' }
      : model.commercialVerdict === 'STRONG_SPECIALTY'
        ? { text: '● STRONG SPECIALTY', cls: 'text-blue-700' }
        : { text: '▲ NICHE ASSET', cls: 'text-amber-700' };

  const payerBadge =
    model.payerAccessTier === 'PREFERRED_TIER1'
      ? { text: '● TIER 1 PREFERRED', cls: 'text-emerald-700' }
      : model.payerAccessTier === 'STEP_EDIT_PA'
        ? { text: '▲ STEP-EDIT / PA', cls: 'text-amber-700' }
        : { text: '✖ RESTRICTED HTA', cls: 'text-rose-700' };

  return (
    <section
      id={sectionId}
      data-testid="commercial-access-card"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-5 scroll-mt-32"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-blue-700 shrink-0" />
            <h2 className="text-base font-semibold text-slate-900">{copy.title}</h2>
          </div>
          <p className="text-xs text-slate-500">{copy.subtitle}</p>
        </div>
        <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg shrink-0 self-start">
          {(
            [
              ['us', copy.regionUs],
              ['eu5', copy.regionEu5],
              ['cn_nrdl', copy.regionCn],
            ] as [CommercialMarketRegion, string][]
          ).map(([regKey, label]) => (
            <button
              key={regKey}
              type="button"
              data-testid={`access-market-${regKey}`}
              onClick={() => setRegion(regKey)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                region === regKey
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Pricing / Share / Launch Controls */}
      <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
        <div className="md:col-span-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-700">{copy.priceLabel}</span>
            <span
              data-testid="access-price-display"
              className="font-mono font-semibold text-slate-900 tabular-nums"
            >
              ${model.annualNetPriceUsd.toLocaleString()} / yr
            </span>
          </div>
          <input
            type="range"
            data-testid="access-price-slider"
            min={preset.minPriceUsd}
            max={preset.maxPriceUsd}
            step={preset.priceStepUsd}
            value={annualPrice}
            onChange={(e) => setAnnualPrice(Number(e.target.value))}
            className="w-full accent-blue-700 cursor-pointer"
          />
        </div>

        <div className="md:col-span-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-700">{copy.shareLabel}</span>
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {peakShare}%
            </span>
          </div>
          <input
            type="range"
            data-testid="access-share-slider"
            min={5}
            max={45}
            step={1}
            value={peakShare}
            onChange={(e) => setPeakShare(Number(e.target.value))}
            className="w-full accent-blue-700 cursor-pointer"
          />
        </div>

        <div className="md:col-span-3 space-y-1.5">
          <div className="text-xs font-medium text-slate-700">{copy.launchLabel}</div>
          <div className="flex items-center gap-1.5">
            {[2028, 2029, 2030, 2031].map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => setLaunchYear(yr)}
                className={`flex-1 py-1.5 rounded-md text-xs font-mono border transition-colors cursor-pointer ${
                  launchYear === yr
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {yr}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 4 KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiPeakSales}</div>
          <div
            data-testid="access-peak-sales"
            className="mt-1 text-xl font-mono font-bold tabular-nums text-blue-700"
          >
            ${model.peakSalesUsdM.toLocaleString()}M
          </div>
          <div className={`mt-0.5 text-[11px] font-mono font-semibold ${verdictBadge.cls}`}>
            {verdictBadge.text}
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiCumRev}</div>
          <div
            data-testid="access-cum-rev"
            className="mt-1 text-xl font-mono font-bold tabular-nums text-slate-900"
          >
            ${model.cumulative10YrRevenueUsdM.toLocaleString()}M
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-slate-500">
            Pool {model.eligiblePatientsK}k pts · GtN {model.grossToNetPct}%
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiLoeCliff}</div>
          <div
            data-testid="access-loe"
            className="mt-1 text-xl font-mono font-bold tabular-nums text-slate-900"
          >
            {model.patentCliffYear}{' '}
            <span className="text-xs font-semibold text-rose-700">(-{model.loeDropPct}%)</span>
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-slate-500">
            Peak Yr {model.yearsToPeak} ({launchYear + model.yearsToPeak - 1})
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiPayerTier}</div>
          <div
            data-testid="access-payer-tier"
            className={`mt-1.5 text-sm font-mono font-bold ${payerBadge.cls}`}
          >
            {payerBadge.text}
          </div>
          <div className="mt-1 text-[11px] font-mono text-slate-500">
            ${model.annualNetPriceUsd.toLocaleString()} / pt / yr
          </div>
        </div>
      </div>

      {/* 10-Year Revenue Ramp SVG + Guidance */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-8 bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-800">{copy.chartTitle}</span>
            <div className="flex items-center gap-3 text-[11px] font-mono text-slate-600">
              <span className="inline-flex items-center gap-1 text-blue-700">
                <span className="inline-block w-2.5 h-2.5 rounded-xs bg-blue-600" />
                {copy.preLoeLegend}
              </span>
              <span className="inline-flex items-center gap-1 text-rose-700">
                <span className="inline-block w-2.5 h-2.5 rounded-xs bg-rose-400" />
                {copy.postLoeLegend}
              </span>
            </div>
          </div>

          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full h-auto bg-white rounded-md border border-slate-200"
            role="img"
            aria-label={copy.chartTitle}
          >
            {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
              const val = Math.round(maxRev * frac);
              const y = toY(val);
              return (
                <g key={frac}>
                  <line x1={padL} y1={y} x2={svgW - padR} y2={y} stroke="#f1f5f9" strokeWidth={1} />
                  <text
                    x={padL - 7}
                    y={y + 3}
                    textAnchor="end"
                    fontSize="8.5"
                    fill="#64748b"
                    fontFamily="monospace"
                  >
                    ${val}M
                  </text>
                </g>
              );
            })}

            {model.revenueCurve.map((pt, idx) => {
              const cx = padL + idx * slotW + slotW / 2;
              const y = toY(pt.netRevenueUsdM);
              const h = Math.max(2, padT + innerH - y);
              return (
                <g key={pt.calendarYear}>
                  <rect
                    x={cx - barW / 2}
                    y={y}
                    width={barW}
                    height={h}
                    rx={3}
                    fill={pt.isPostLoe ? '#fb7185' : '#2563eb'}
                    fillOpacity={pt.isPostLoe ? 0.75 : 0.88}
                  />
                  <text
                    x={cx}
                    y={y - 5}
                    textAnchor="middle"
                    fontSize="8"
                    fontWeight="600"
                    fill={pt.isPostLoe ? '#be123c' : '#1e3a8a'}
                    fontFamily="monospace"
                  >
                    ${Math.round(pt.netRevenueUsdM)}
                  </text>
                  <text
                    x={cx}
                    y={svgH - 10}
                    textAnchor="middle"
                    fontSize="8.5"
                    fill="#64748b"
                    fontFamily="monospace"
                  >
                    {pt.calendarYear}
                  </text>
                </g>
              );
            })}

            {loeMarkerX !== null ? (
              <g>
                <line
                  x1={loeMarkerX}
                  y1={padT}
                  x2={loeMarkerX}
                  y2={padT + innerH}
                  stroke="#e11d48"
                  strokeWidth={1.2}
                  strokeDasharray="3 3"
                />
                <text
                  x={Math.min(svgW - padR - 4, loeMarkerX + 5)}
                  y={padT + 11}
                  textAnchor={loeMarkerX > svgW - 110 ? 'end' : 'start'}
                  fontSize="8.5"
                  fontWeight="700"
                  fill="#be123c"
                  fontFamily="monospace"
                  paintOrder="stroke"
                  stroke="#ffffff"
                  strokeWidth={3.5}
                  strokeLinejoin="round"
                >
                  LoE Patent Cliff ({model.patentCliffYear})
                </text>
              </g>
            ) : null}
          </svg>
        </div>

        <div className="lg:col-span-4 bg-slate-50 border border-slate-200 rounded-lg p-4 flex flex-col justify-between gap-3">
          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-slate-800">{copy.guidanceTitle}</div>
            <ul className="space-y-2 text-xs text-slate-700 leading-relaxed list-disc pl-4">
              {model.guidance[locale].map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </div>
          <div className="pt-2.5 border-t border-slate-200 text-[11px] font-mono text-slate-500">
            10-Yr Net Revenue Forecast · Gross-to-Net Adjusted
          </div>
        </div>
      </div>
    </section>
  );
};
