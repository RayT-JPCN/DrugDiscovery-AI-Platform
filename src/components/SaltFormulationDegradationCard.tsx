import React, { useMemo } from 'react';
import { Beaker, Flame, ShieldCheck } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V119_COPY } from '../i18n/v119Translations';
import {
  evaluateSaltAndSolidStateCmc,
  type DdiRiskLevel,
} from '../scientific/v119Engine';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';

interface SaltFormulationDegradationCardProps {
  evaluation: CandidateEvaluation;
  target: ProteinTarget;
  sectionId?: string;
}

function riskBadge(risk: DdiRiskLevel): { glyph: string; cls: string } {
  if (risk === 'HIGH') return { glyph: '✖', cls: 'text-rose-700 font-semibold' };
  if (risk === 'MODERATE') return { glyph: '▲', cls: 'text-amber-700 font-semibold' };
  return { glyph: '●', cls: 'text-emerald-700 font-medium' };
}

export const SaltFormulationDegradationCard: React.FC<SaltFormulationDegradationCardProps> = ({
  evaluation,
  target,
  sectionId,
}) => {
  const { locale } = useI18n();
  const copy = V119_COPY[locale].saltCmcLab;

  const cmc = useMemo(
    () => evaluateSaltAndSolidStateCmc(evaluation, target),
    [evaluation, target]
  );

  const foodLabel =
    cmc.foodEffectLabel === 'TAKE_WITH_FOOD'
      ? copy.foodTakeWithFood
      : cmc.foodEffectLabel === 'TAKE_FASTED'
        ? copy.foodTakeFasted
        : copy.foodFastOrFed;

  const shelfLabel =
    cmc.shelfLifeReadiness === 'ROBUST_24M_ICH'
      ? copy.shelfRobust
      : cmc.shelfLifeReadiness === 'REQUIRES_PROTECTIVE_PACKAGING'
        ? copy.shelfProtective
        : copy.shelfLiability;

  const shelfCls =
    cmc.shelfLifeReadiness === 'ROBUST_24M_ICH'
      ? 'text-emerald-700'
      : cmc.shelfLifeReadiness === 'REQUIRES_PROTECTIVE_PACKAGING'
        ? 'text-amber-700'
        : 'text-rose-700';

  // SVG Dissolution Bar + Curve Coordinates
  const svgW = 540;
  const svgH = 190;
  const padL = 44;
  const padR = 20;
  const padT = 18;
  const padB = 40;
  const innerW = svgW - padL - padR;
  const innerH = svgH - padT - padB;
  const stepX = innerW / cmc.dissolutionProfile.length;
  const y85 = padT + innerH * (1 - 0.85);

  const curvePoints = cmc.dissolutionProfile
    .map((pt, idx) => {
      const cx = padL + stepX * idx + stepX / 2;
      const cy = padT + innerH * (1 - pt.dissolved45MinPct / 100);
      return `${cx.toFixed(1)},${cy.toFixed(1)}`;
    })
    .join(' ');

  return (
    <section
      id={sectionId}
      data-testid="salt-cmc-degradation-card"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-5 scroll-mt-24"
    >
      {/* Header */}
      <div className="space-y-1 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2">
          <Beaker className="w-4 h-4 text-blue-700 shrink-0" />
          <h2 className="text-base font-bold text-slate-900 tracking-tight">{copy.title}</h2>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">{copy.subtitle}</p>
      </div>

      {/* 4-column Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
          <div className="text-[11px] text-slate-500">{copy.ionClassLabel}</div>
          <div className="mt-1 text-sm font-bold font-mono tabular-nums text-slate-900">
            {cmc.ionClass} · pKa {cmc.primaryPka.toFixed(1)}
          </div>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
          <div className="text-[11px] text-slate-500">{copy.topSaltLabel}</div>
          <div className="mt-1 text-sm font-bold text-blue-800 truncate">{cmc.topSaltRecommendation}</div>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
          <div className="text-[11px] text-slate-500">{copy.foodEffectLabel}</div>
          <div className="mt-1 text-sm font-bold font-mono tabular-nums text-slate-900">
            {cmc.foodEffectRatio.toFixed(2)}× · <span className="font-sans text-xs font-semibold text-slate-700">{foodLabel}</span>
          </div>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
          <div className="text-[11px] text-slate-500">{copy.shelfLifeLabel}</div>
          <div className={`mt-1 text-xs font-bold ${shelfCls}`}>{shelfLabel}</div>
        </div>
      </div>

      {/* 10 Counter-Ion Salt/Co-Crystal Table */}
      <div className="space-y-2">
        <h3 className="text-xs font-bold text-slate-800">{copy.saltTableTitle}</h3>
        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-600">
                <th className="py-2 px-3 font-semibold">{copy.colCounterion}</th>
                <th className="py-2 px-3 font-semibold">{copy.colForm}</th>
                <th className="py-2 px-3 font-semibold">{copy.colDeltaPka}</th>
                <th className="py-2 px-3 font-semibold">{copy.colSolGain}</th>
                <th className="py-2 px-3 font-semibold">{copy.colHygro}</th>
                <th className="py-2 px-3 font-semibold">{copy.colGenotox}</th>
                <th className="py-2 px-3 font-semibold text-right">{copy.colScore}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {cmc.counterions.map((ci) => {
                const hygro = riskBadge(ci.hygroscopicity);
                return (
                  <tr
                    key={ci.id}
                    className={ci.recommended ? 'bg-blue-50/40' : 'hover:bg-slate-50/70'}
                  >
                    <td className="py-2 px-3 font-medium text-slate-900 whitespace-nowrap">
                      <span>{ci.name}</span>
                      {ci.recommended && (
                        <span className="ml-2 text-[11px] font-bold text-blue-700">
                          · {copy.recommendedTag}
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-3 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                      {ci.feasibility === 'NOT_APPLICABLE' ? 'N/A' : ci.formType}
                    </td>
                    <td className="py-2 px-3 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {ci.feasibility === 'NOT_APPLICABLE' ? '—' : `${ci.deltaPka.toFixed(1)}`}
                    </td>
                    <td className="py-2 px-3 font-mono tabular-nums text-slate-800 whitespace-nowrap">
                      {ci.solubilityGainFold.toFixed(1)}×
                    </td>
                    <td className={`py-2 px-3 text-[11px] whitespace-nowrap ${hygro.cls}`}>
                      {hygro.glyph} {ci.hygroscopicity}
                    </td>
                    <td className="py-2 px-3 text-[11px] text-slate-600">
                      {ci.genotoxicAlert ? (
                        <span className="text-amber-800">{ci.genotoxicAlert}</span>
                      ) : (
                        <span className="text-emerald-700">● Clean</span>
                      )}
                    </td>
                    <td className="py-2 px-3 font-mono tabular-nums font-bold text-right text-slate-900">
                      {ci.overallScore}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Split Lower Row: Biorelevant Dissolution SVG + ICH Q1A Forced Degradation */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Dissolution Profile SVG */}
        <div className="xl:col-span-5 bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2">
          <div className="text-xs font-bold text-slate-800">{copy.dissolutionTitle}</div>
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full h-auto"
            role="img"
            aria-label={copy.dissolutionTitle}
          >
            {/* Horizontal grid lines */}
            {[0, 25, 50, 75, 100].map((pct) => {
              const y = padT + innerH * (1 - pct / 100);
              return (
                <g key={pct}>
                  <line x1={padL} y1={y} x2={svgW - padR} y2={y} stroke="#e2e8f0" strokeWidth={1} />
                  <text x={padL - 6} y={y + 3} textAnchor="end" fontSize="10" fill="#64748b" fontFamily="monospace">
                    {pct}%
                  </text>
                </g>
              );
            })}
            {/* 85% IR target dashed line */}
            <line
              x1={padL}
              y1={y85}
              x2={svgW - padR}
              y2={y85}
              stroke="#059669"
              strokeWidth={1.25}
              strokeDasharray="4 3"
            />
            <text x={svgW - padR} y={y85 - 4} textAnchor="end" fontSize="9.5" fill="#047857" fontFamily="monospace">
              85% IR Target
            </text>

            {/* Bars */}
            {cmc.dissolutionProfile.map((pt, idx) => {
              const barW = Math.min(44, stepX * 0.52);
              const bx = padL + stepX * idx + (stepX - barW) / 2;
              const bh = innerH * (pt.dissolved45MinPct / 100);
              const by = padT + innerH - bh;
              return (
                <g key={pt.mediaId}>
                  <rect
                    x={bx}
                    y={by}
                    width={barW}
                    height={bh}
                    rx={3}
                    fill={pt.isBiorelevant ? '#2563eb' : '#94a3b8'}
                    fillOpacity={pt.isBiorelevant ? 0.85 : 0.65}
                  />
                  <text
                    x={bx + barW / 2}
                    y={by - 4}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="600"
                    fill="#0f172a"
                    fontFamily="monospace"
                  >
                    {pt.dissolved45MinPct.toFixed(0)}%
                  </text>
                  <text
                    x={bx + barW / 2}
                    y={svgH - 20}
                    textAnchor="middle"
                    fontSize="9.5"
                    fill="#334155"
                  >
                    {pt.label.replace(/\s*\(.*\)$/, '')}
                  </text>
                  <text
                    x={bx + barW / 2}
                    y={svgH - 8}
                    textAnchor="middle"
                    fontSize="8.5"
                    fill="#64748b"
                    fontFamily="monospace"
                  >
                    {pt.solubilityUgMl >= 1000
                      ? `${(pt.solubilityUgMl / 1000).toFixed(1)}mg/mL`
                      : `${pt.solubilityUgMl.toFixed(0)}µg/mL`}
                  </text>
                </g>
              );
            })}

            {/* Connecting trendline */}
            <polyline
              fill="none"
              stroke="#0f172a"
              strokeWidth={1.5}
              points={curvePoints}
            />
          </svg>
          <p className="text-[11px] text-slate-500 leading-relaxed">{copy.dissolutionHint}</p>
        </div>

        {/* ICH Q1A Forced Degradation Vulnerability Table */}
        <div className="xl:col-span-7 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
            <Flame className="w-3.5 h-3.5 text-amber-600" />
            <span>{copy.degradationTitle}</span>
          </div>
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-600">
                  <th className="py-2 px-3 font-semibold">{copy.colStress}</th>
                  <th className="py-2 px-3 font-semibold">{copy.colLoss7d}</th>
                  <th className="py-2 px-3 font-semibold">{copy.colMotif}</th>
                  <th className="py-2 px-3 font-semibold">{copy.colMitigation}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cmc.forcedDegradation.map((deg) => {
                  const r = riskBadge(deg.risk);
                  return (
                    <tr key={deg.id} className="hover:bg-slate-50/70">
                      <td className="py-2 px-3 font-medium text-slate-900 whitespace-nowrap">{deg.condition}</td>
                      <td className={`py-2 px-3 font-mono tabular-nums whitespace-nowrap ${r.cls}`}>
                        {r.glyph} {deg.predictedLoss7dPct.toFixed(1)}%
                      </td>
                      <td className="py-2 px-3 text-slate-700">{deg.vulnerableMotif}</td>
                      <td className="py-2 px-3 text-slate-600">{deg.packagingMitigation}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 pt-0.5">
            <ShieldCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>ICH Q1A(R2) / Q1B stress screening heuristic — verify with 7-day forced degradation HPLC-PDA mass balance.</span>
          </div>
        </div>
      </div>
    </section>
  );
};
