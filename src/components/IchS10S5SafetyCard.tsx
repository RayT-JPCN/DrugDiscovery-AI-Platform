import React, { useMemo } from 'react';
import { Sun, ShieldAlert } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V121_COPY } from '../i18n/v121Translations';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';
import { evaluateIchS10S5Safety } from '../scientific/v121Engine';

interface IchS10S5SafetyCardProps {
  evaluation: CandidateEvaluation;
  target: ProteinTarget;
  sectionId?: string;
}

export const IchS10S5SafetyCard: React.FC<IchS10S5SafetyCardProps> = ({
  evaluation,
  target,
  sectionId = 'sec-ich-s10-s5',
}) => {
  const { locale } = useI18n();
  const copy = V121_COPY[locale].s10s5;

  const data = useMemo(() => evaluateIchS10S5Safety(evaluation, target), [evaluation, target]);

  const photoMeta =
    data.phototoxVerdict === 'WAIVED_MEC_LT_1000'
      ? { glyph: '●', label: 'WAIVED (<1000 MEC)', cls: 'text-emerald-700 font-semibold' }
      : data.phototoxVerdict === '3T3_NRU_REQUIRED'
        ? { glyph: '▲', label: '3T3 NRU REQUIRED', cls: 'text-amber-700 font-semibold' }
        : { glyph: '✖', label: 'HIGH PHOTOTOX RISK', cls: 'text-rose-700 font-semibold' };

  const efdCls =
    data.efdRiskBand === 'HIGH'
      ? 'text-rose-700'
      : data.efdRiskBand === 'MODERATE'
        ? 'text-amber-700'
        : 'text-emerald-700';

  // UV-Vis Spectrum SVG (260 - 500 nm)
  const svgW = 540;
  const svgH = 195;
  const padL = 56;
  const padR = 20;
  const padT = 18;
  const padB = 30;
  const innerW = svgW - padL - padR;
  const innerH = svgH - padT - padB;

  const maxMec = Math.max(2000, ...data.uvSpectrum.map((p) => p.mecLmolCm)) * 1.15;
  const toX = (wl: number) => padL + ((wl - 260) / 240) * innerW;
  const toY = (mec: number) => padT + innerH * (1 - mec / maxMec);

  const spectrumPath = data.uvSpectrum
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(p.wavelengthNm).toFixed(1)} ${toY(p.mecLmolCm).toFixed(1)}`)
    .join(' ');

  const x290 = toX(290);
  const y1000 = toY(1000);

  return (
    <section
      id={sectionId}
      data-testid="ich-s10-s5-card"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-5 scroll-mt-24"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 border-b border-slate-100 pb-3.5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Sun className="w-4 h-4 text-blue-700 shrink-0" />
            <h2 className="text-sm font-bold text-slate-900">{copy.title}</h2>
          </div>
          <p className="text-xs text-slate-500">{copy.subtitle}</p>
        </div>
        <div className="text-xs font-mono text-slate-500 shrink-0">
          {data.moleculeName} · λmax {data.peakUvNm} nm · Melanin {data.ocularMelaninRisk}
        </div>
      </div>

      {/* 4 KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiMec}</div>
          <div
            data-testid="s10-mec-value"
            className="mt-1 text-lg font-mono font-bold tabular-nums text-slate-900"
          >
            {data.mecAt290To700LmolCm.toLocaleString()}{' '}
            <span className="text-[11px] font-normal text-slate-500">L/mol·cm</span>
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-0.5">
            λmax {data.peakUvNm} nm · Cutoff 1,000
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiPhototox}</div>
          <div
            data-testid="s10-phototox-verdict"
            className={`mt-1 text-sm font-mono ${photoMeta.cls}`}
          >
            {photoMeta.glyph} {photoMeta.label}
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-0.5">
            Ocular Melanin: {data.ocularMelaninRisk}
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiPlacental}</div>
          <div className="mt-1 text-lg font-mono font-bold tabular-nums text-slate-900">
            {data.placentalTransferRatio.toFixed(2)}
          </div>
          <div className={`text-[11px] font-mono mt-0.5 font-semibold ${efdCls}`}>
            ICH S5 EFD Risk: {data.efdRiskBand}
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiWashout}</div>
          <div
            data-testid="s5-washout-days"
            className="mt-1 text-lg font-mono font-bold tabular-nums text-blue-700"
          >
            {data.wocbpContraceptionDays}{' '}
            <span className="text-xs font-normal text-slate-500">days</span>
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-0.5">
            {copy.maleWashoutPrefix}: {data.malePartnerContraceptionDays}d
          </div>
        </div>
      </div>

      {/* Split Middle Row: UV-Vis Spectrum SVG + Structural Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="xl:col-span-6 bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2.5">
          <div className="text-xs font-bold text-slate-800">{copy.spectrumTitle}</div>
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full h-auto bg-white rounded-md border border-slate-200"
            role="img"
            aria-label={copy.spectrumTitle}
          >
            {/* Solar UVA/UVB window >= 290 nm */}
            <rect
              x={x290}
              y={padT}
              width={svgW - padR - x290}
              height={innerH}
              fill="#fefce8"
            />
            <text
              x={svgW - padR - 6}
              y={padT + 12}
              textAnchor="end"
              fontSize="8.5"
              fontWeight="600"
              fill="#a16207"
              fontFamily="monospace"
            >
              Solar UVA/UVB Band (≥290 nm)
            </text>

            {/* Y Gridlines */}
            {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
              const y = padT + innerH * (1 - frac);
              const val = Math.round(maxMec * frac);
              return (
                <g key={frac}>
                  <line x1={padL} y1={y} x2={svgW - padR} y2={y} stroke="#f1f5f9" strokeWidth={1} />
                  <text
                    x={padL - 6}
                    y={y + 3}
                    textAnchor="end"
                    fontSize="9"
                    fill="#64748b"
                    fontFamily="monospace"
                  >
                    {val}
                  </text>
                </g>
              );
            })}

            {/* X Wavelength Ticks */}
            {[260, 290, 340, 400, 450, 500].map((wl) => {
              const x = toX(wl);
              return (
                <g key={wl}>
                  <line x1={x} y1={padT} x2={x} y2={padT + innerH} stroke="#f1f5f9" strokeWidth={1} />
                  <text
                    x={x}
                    y={svgH - 10}
                    textAnchor="middle"
                    fontSize="9"
                    fill={wl === 290 ? '#b45309' : '#64748b'}
                    fontWeight={wl === 290 ? '700' : '400'}
                    fontFamily="monospace"
                  >
                    {wl}nm
                  </text>
                </g>
              );
            })}

            {/* Statutory 1,000 MEC dashed threshold */}
            <line
              x1={x290}
              y1={y1000}
              x2={svgW - padR}
              y2={y1000}
              stroke="#e11d48"
              strokeWidth={1.3}
              strokeDasharray="5 3"
            />
            <text
              x={svgW - padR - 6}
              y={Math.max(padT + 26, y1000 - 5)}
              textAnchor="end"
              fontSize="8.5"
              fontWeight="600"
              fill="#be123c"
              fontFamily="monospace"
              paintOrder="stroke"
              stroke="#fefce8"
              strokeWidth={3}
            >
              {copy.spectrumThresholdLabel}
            </text>

            {/* UV-Vis curve */}
            <path d={spectrumPath} fill="none" stroke="#2563eb" strokeWidth={2.4} />
          </svg>
          <p className="text-[11px] text-slate-500 leading-relaxed">{copy.spectrumHint}</p>
        </div>

        {/* Right: Alerts + IND Action Plan */}
        <div className="xl:col-span-6 space-y-3">
          <div className="space-y-2">
            <h3 className="text-xs font-bold text-slate-800">{copy.alertsTitle}</h3>
            {data.alerts.length === 0 ? (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 px-3.5 py-3 text-xs text-emerald-800">
                ● {copy.noAlertsMsg}
              </div>
            ) : (
              <div className="space-y-2">
                {data.alerts.map((al) => {
                  const sevCls =
                    al.severity === 'HIGH'
                      ? 'text-rose-700'
                      : al.severity === 'MODERATE'
                        ? 'text-amber-700'
                        : 'text-emerald-700';
                  return (
                    <div
                      key={al.id}
                      className="rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">
                          {al.motif}{' '}
                          <span className="font-mono text-[10px] text-slate-500">
                            · {al.category === 'PHOTOTOX' ? 'ICH S10' : 'ICH S5'}
                          </span>
                        </span>
                        <span className={`font-mono text-[11px] font-semibold ${sevCls}`}>
                          {al.severity === 'HIGH' ? '✖' : '▲'} {al.severity}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        {al.regulatoryImpact}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <ShieldAlert className="w-3.5 h-3.5 text-blue-700 shrink-0" />
              <span>{copy.planTitle}</span>
            </div>
            <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4 leading-relaxed">
              {data.indActionPlan.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
};
