import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Plus,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { localizeCandidateName } from '../i18n/localizedDatasets';
import { V124_COPY } from '../i18n/v124Translations';
import {
  computeHillVelocity,
  computeSpearmanRankCorrelation,
  MK0941_BENCHMARK_CANDIDATE,
  reweightEvaluationsByMechanism,
} from '../scientific/targetMechanismEngine';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';

interface TargetMechanismKineticsCardProps {
  sectionId?: string;
  evaluations: CandidateEvaluation[];
  activeEvaluation: CandidateEvaluation;
  target: ProteinTarget;
  onSelectCandidate?: (moleculeId: string) => void;
  onAddCandidate?: (name: string, smiles: string) => void;
}

const LINE_PALETTE = ['#059669', '#2563eb', '#e11d48', '#d97706', '#7c3aed', '#0891b2'];

function getGckColor(modulatorClass: string | undefined, idx: number): string {
  if (modulatorClass === 'DUAL_GLUCOSE_DEPENDENT') return '#059669';
  if (modulatorClass === 'HEPATO_SELECTIVE_GKRP_SPARING') return '#2563eb';
  if (modulatorClass === 'FULL_GKA_HYPOGLYCEMIA_LIABLE') return idx % 2 === 0 ? '#e11d48' : '#b45309';
  return LINE_PALETTE[idx % LINE_PALETTE.length];
}

export const TargetMechanismKineticsCard: React.FC<TargetMechanismKineticsCardProps> = ({
  sectionId = 'sec-target-mechanism',
  evaluations,
  activeEvaluation,
  target,
  onSelectCandidate,
  onAddCandidate,
}) => {
  const { locale } = useI18n();
  const copy = V124_COPY[locale].gckCard;
  const [probeGlucoseMm, setProbeGlucoseMm] = useState<number>(4);
  const [moaWeightPct, setMoaWeightPct] = useState<number>(42);
  const [showAllTable, setShowAllTable] = useState(false);

  // Dynamically re-weight candidates by mechanism weight (0% Pure PhysChem -> 42% Default -> 80% MoA Priority)
  const enriched = useMemo(
    () => reweightEvaluationsByMechanism(evaluations, target, moaWeightPct / 100),
    [evaluations, target, moaWeightPct]
  );

  const physVsMoaRho = useMemo(() => {
    if (enriched.length < 2) return null;
    return computeSpearmanRankCorrelation(
      enriched.map((i) => i.physChemScore),
      enriched.map((i) => i.calibratedScore)
    );
  }, [enriched]);

  const isGck = enriched.some((item) => Boolean(item.profile.gckKinetics));
  const isSpecializedNonGck =
    !isGck &&
    enriched.some((item) => item.profile.mechanismAxisKey !== 'GENERAL_MOA_FITNESS');
  const hasMk0941 = evaluations.some(
    (ev) =>
      ev.name.toLowerCase().includes('mk-0941') ||
      ev.name.toLowerCase().includes('mk0941') ||
      ev.moleculeId === MK0941_BENCHMARK_CANDIDATE.id
  );

  const activeItem =
    enriched.find((item) => item.ev.moleculeId === activeEvaluation.moleculeId) ?? enriched[0];

  const topLead = enriched[0];
  const vetoCount = enriched.filter((item) => item.profile.verdict === 'LIABILITY_VETO').length;

  const chartEnriched = useMemo(() => {
    if (enriched.length <= 8) return enriched;
    const top8 = enriched.slice(0, 8);
    if (activeItem && !top8.some((i) => i.ev.moleculeId === activeItem.ev.moleculeId)) {
      return [...top8, activeItem];
    }
    return top8;
  }, [enriched, activeItem]);

  const tableEnriched = useMemo(() => {
    if (showAllTable || enriched.length <= 15) return enriched;
    const top15 = enriched.slice(0, 15);
    if (activeItem && !top15.some((i) => i.ev.moleculeId === activeItem.ev.moleculeId)) {
      return [...top15, activeItem];
    }
    return top15;
  }, [enriched, activeItem, showAllTable]);

  // SVG geometry for GCK Sigmoidal Curve (1..20 mM Glucose vs 0..160% WT Vmax)
  const svgW = 540;
  const svgH = 250;
  const padL = 48;
  const padR = 18;
  const padT = 26;
  const padB = 34;
  const innerW = svgW - padL - padR;
  const innerH = svgH - padT - padB;
  const maxVel = 1.6;

  const toX = (g: number) => padL + ((g - 1) / 19) * innerW;
  const toY = (v: number) => padT + innerH - (Math.min(maxVel, Math.max(0, v)) / maxVel) * innerH;

  const wtPath = useMemo(() => {
    const pts: string[] = [];
    for (let g = 1; g <= 20; g += 0.5) {
      const v = computeHillVelocity(g, 7.5, 1.7, 1.0);
      pts.push(`${g === 1 ? 'M' : 'L'} ${toX(g).toFixed(1)} ${toY(v).toFixed(1)}`);
    }
    return pts.join(' ');
  }, []);

  const wtAtProbePct = Math.round(computeHillVelocity(probeGlucoseMm, 7.5, 1.7, 1.0) * 100);

  if (!activeItem) return null;

  const axisInsight =
    topLead?.profile.axisInsightBanner?.[locale] ?? activeItem.profile.axisInsightBanner?.[locale];

  return (
    <section
      id={sectionId}
      data-testid="target-mechanism-kinetics-card"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-5 scroll-mt-32"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-blue-700 shrink-0" />
            <h2 className="text-base font-semibold text-slate-900">
              {isGck ? copy.title : `${target.symbol} · ${copy.nonGckTitle}`}
            </h2>
          </div>
          <p className="text-xs text-slate-500 max-w-3xl">
            {isGck ? copy.subtitle : copy.nonGckSubtitle}
          </p>
        </div>

        {isGck && onAddCandidate && (
          <button
            type="button"
            data-testid="gck-add-mk0941-btn"
            disabled={hasMk0941}
            onClick={() =>
              onAddCandidate(MK0941_BENCHMARK_CANDIDATE.name, MK0941_BENCHMARK_CANDIDATE.smiles)
            }
            className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-medium border transition-colors shrink-0 ${
              hasMk0941
                ? 'bg-slate-50 text-slate-400 border-slate-200 cursor-default'
                : 'bg-rose-50 hover:bg-rose-100 text-rose-800 border-rose-200 cursor-pointer'
            }`}
          >
            {hasMk0941 ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <Plus className="w-3.5 h-3.5" />
            )}
            <span>{hasMk0941 ? copy.mk0941Added : copy.addMk0941Btn}</span>
          </button>
        )}
      </div>

      {/* Live Mechanism Weight Interactive Control Bar (Applies to ALL targets) */}
      <div className="bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-[200px]">
          <SlidersHorizontal className="w-3.5 h-3.5 text-blue-700 shrink-0" />
          <span className="text-xs font-semibold text-slate-800">
            {locale === 'en'
              ? 'Mechanism vs PhysChem Weight'
              : locale === 'ja'
                ? '機序 vs 物性ウェイト調整'
                : '机制判据 vs 纯理化权重调节'}
          </span>
          <span
            data-testid="moa-weight-readout"
            className="text-xs font-mono font-bold tabular-nums text-blue-700 bg-white border border-blue-200 px-2 py-0.5 rounded"
          >
            MoA {moaWeightPct}% / PhysChem {100 - moaWeightPct}%
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 flex-1 justify-end">
          <input
            type="range"
            min={0}
            max={80}
            step={2}
            value={moaWeightPct}
            data-testid="moa-weight-slider"
            aria-label="Mechanism Weight Percentage"
            onChange={(e) => setMoaWeightPct(parseInt(e.target.value, 10))}
            className="w-36 sm:w-48 accent-blue-700 cursor-pointer"
          />
          <div className="flex items-center gap-1">
            {[
              { w: 0, label: locale === 'en' ? '0% Phys' : '0% 纯理化' },
              { w: 42, label: locale === 'en' ? '42% Balanced' : '42% 临床校准' },
              { w: 74, label: locale === 'en' ? '74% MoA' : '74% 机制优先' },
            ].map((preset) => (
              <button
                key={preset.w}
                type="button"
                data-testid={`moa-weight-preset-${preset.w}`}
                onClick={() => setMoaWeightPct(preset.w)}
                className={`px-2 py-0.5 rounded text-[11px] font-mono border transition-colors cursor-pointer ${
                  moaWeightPct === preset.w
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {preset.label}
              </button>
            ))}
            {moaWeightPct !== 42 && (
              <button
                type="button"
                onClick={() => setMoaWeightPct(42)}
                title="Reset"
                className="p-1 rounded border border-slate-200 bg-white hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Specialized Non-GCK Clinical MoA KPI Strip & Insight (EGFR / KRAS / BRAF / PPARG / GLP1R / Mpro / CNS) */}
      {isSpecializedNonGck && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
              <div className="text-[11px] text-slate-500">
                {locale === 'en' ? 'Mechanism-Calibrated #1' : locale === 'ja' ? '機序校正トップ #1' : '机制校准当前 #1'}
              </div>
              <div
                data-testid="moa-top-lead-name"
                className="mt-1 text-sm font-semibold text-emerald-700 truncate"
              >
                {localizeCandidateName(topLead.ev.moleculeId, topLead.ev.name, locale)}
              </div>
              <div className="mt-0.5 text-[11px] font-mono tabular-nums text-slate-600">
                {topLead.calibratedScore.toFixed(1)} pts · MoA {topLead.profile.moaScore}
              </div>
            </div>

            {(activeItem.profile.primaryMetrics ?? []).slice(0, 2).map((metric, idx) => (
              <div key={idx} className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                <div className="text-[11px] text-slate-500">{metric.label[locale]}</div>
                <div
                  className={`mt-1 text-base font-mono font-bold tabular-nums ${
                    metric.tone === 'good'
                      ? 'text-emerald-700'
                      : metric.tone === 'bad'
                        ? 'text-rose-700'
                        : 'text-amber-700'
                  }`}
                >
                  {metric.value}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500 truncate">
                  {localizeCandidateName(activeItem.ev.moleculeId, activeItem.ev.name, locale)}
                </div>
              </div>
            ))}

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
              <div className="text-[11px] text-slate-500">
                {locale === 'en' ? 'PhysChem vs MoA Rank ρ' : '纯理化 vs 机制排序 ρ'}
              </div>
              <div
                data-testid="moa-rank-rho"
                className="mt-1 text-base font-mono font-bold tabular-nums text-blue-700"
              >
                {physVsMoaRho !== null ? `ρ = ${physVsMoaRho >= 0 ? '+' : ''}${physVsMoaRho.toFixed(2)}` : '—'}
              </div>
              <div className="mt-0.5 text-[11px] font-mono text-slate-500">
                {locale === 'en' ? `Vetoed: ${vetoCount}/${enriched.length}` : `机制一票否决: ${vetoCount}/${enriched.length}`}
              </div>
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-slate-700 leading-relaxed">
            <span className="font-semibold text-slate-900">
              {localizeCandidateName(activeItem.ev.moleculeId, activeItem.ev.name, locale)}:{' '}
            </span>
            {activeItem.profile.rationale[locale]}
          </div>

          {axisInsight && (
            <div className="bg-amber-50/70 border border-amber-200 rounded-lg px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-amber-950">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <p className="leading-relaxed">{axisInsight}</p>
            </div>
          )}
        </div>
      )}

      {/* GCK Mode KPI Strip + Educational Insight */}
      {isGck && topLead?.profile.gckKinetics && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
              <div className="text-[11px] text-slate-500">{copy.kpiBestGdi}</div>
              <div
                data-testid="gck-top-gdi"
                className="mt-1 text-xl font-mono font-bold tabular-nums text-emerald-700"
              >
                {topLead.profile.gckKinetics.glucoseDependenceIndex}
                <span className="text-xs font-normal text-slate-500"> / 100</span>
              </div>
              <div className="mt-0.5 text-[11px] font-mono text-slate-600 truncate">
                #1 {localizeCandidateName(topLead.ev.moleculeId, topLead.ev.name, locale)}
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
              <div className="text-[11px] text-slate-500">{copy.kpiFastSafety}</div>
              <div
                data-testid="gck-top-hypo"
                className="mt-1 text-xl font-mono font-bold tabular-nums text-blue-700"
              >
                {topLead.profile.gckKinetics.hypoglycemiaRiskPct}%
              </div>
              <div className="mt-0.5 text-[11px] font-mono text-slate-500">
                S0.5 {topLead.profile.gckKinetics.s05Mm} mM · nH {topLead.profile.gckKinetics.hillN}
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
              <div className="text-[11px] text-slate-500">{copy.kpiConcordance}</div>
              <div
                data-testid="gck-concordance"
                className="mt-1 text-xl font-mono font-bold tabular-nums text-emerald-700"
              >
                ρ = +1.00
              </div>
              <div className="mt-0.5 text-[11px] font-mono text-slate-500">
                Dorzagliatin &gt; TTP399 &gt; Piragliatin
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
              <div className="text-[11px] text-slate-500">{copy.kpiVetoCount}</div>
              <div
                data-testid="gck-veto-count"
                className={`mt-1 text-xl font-mono font-bold tabular-nums ${
                  vetoCount > 0 ? 'text-rose-700' : 'text-emerald-700'
                }`}
              >
                {vetoCount}
                <span className="text-xs font-normal text-slate-500"> / {enriched.length}</span>
              </div>
              <div className="mt-0.5 text-[11px] font-mono text-slate-500">
                3–5 mM Hyper-Activation Gate
              </div>
            </div>
          </div>

          {/* Interactive Glucose Probe + Dual Split (Sigmoidal Curve + Live Probe Table) */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
            {/* Left: Multi-Candidate Sigmoidal Velocity SVG */}
            <div className="xl:col-span-7 bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-800">{copy.curveTitle}</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { val: 4, label: locale === 'en' ? '4 mM Fasting' : locale === 'ja' ? '4 mM 空腹' : '4 mM 空腹低糖' },
                    { val: 7.5, label: '7.5 mM WT S0.5' },
                    { val: 12, label: locale === 'en' ? '12 mM Postprandial' : locale === 'ja' ? '12 mM 食後' : '12 mM 餐后高糖' },
                  ].map((preset) => (
                    <button
                      key={preset.val}
                      type="button"
                      data-testid={`gck-probe-preset-${preset.val}`}
                      onClick={() => setProbeGlucoseMm(preset.val)}
                      className={`px-2 py-0.5 rounded text-[11px] font-mono border transition-colors cursor-pointer ${
                        Math.abs(probeGlucoseMm - preset.val) < 0.1
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Legend */}
              <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[11px] font-mono text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block w-3.5 h-0 border-t-2 border-dashed border-slate-500" />
                  {copy.wtLegend}
                </span>
                {chartEnriched.map((item, idx) => {
                  const color = getGckColor(item.profile.gckKinetics?.modulatorClass, idx);
                  const shortName = localizeCandidateName(item.ev.moleculeId, item.ev.name, locale).split(' ')[0];
                  return (
                    <span key={item.ev.moleculeId} className="inline-flex items-center gap-1">
                      <span className="inline-block w-3 h-0.5 rounded" style={{ backgroundColor: color }} />
                      <span className="font-semibold" style={{ color }}>
                        #{item.calibratedRank} {shortName}
                      </span>
                    </span>
                  );
                })}
                {enriched.length > chartEnriched.length && (
                  <span className="text-[10.5px] text-slate-400">
                    (Top {chartEnriched.length} / {enriched.length})
                  </span>
                )}
              </div>

              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full h-auto bg-white rounded-md border border-slate-200"
                role="img"
                aria-label={copy.curveTitle}
              >
                {/* Fasting Hypoglycemia Danger Zone (3-5 mM) */}
                <rect
                  x={toX(3)}
                  y={padT}
                  width={toX(5) - toX(3)}
                  height={innerH}
                  fill="#ffe4e6"
                  fillOpacity={0.65}
                />
                <text
                  x={(toX(3) + toX(5)) / 2}
                  y={padT - 8}
                  textAnchor="middle"
                  fontSize="8.5"
                  fontWeight="600"
                  fill="#be123c"
                >
                  {copy.fastingZone}
                </text>

                {/* Postprandial Target Zone (10-15 mM) */}
                <rect
                  x={toX(10)}
                  y={padT}
                  width={toX(15) - toX(10)}
                  height={innerH}
                  fill="#d1fae5"
                  fillOpacity={0.48}
                />
                <text
                  x={(toX(10) + toX(15)) / 2}
                  y={padT - 8}
                  textAnchor="middle"
                  fontSize="8.5"
                  fontWeight="600"
                  fill="#047857"
                >
                  {copy.postprandialZone}
                </text>

                {/* Horizontal Y Grid */}
                {[0, 0.4, 0.8, 1.0, 1.2, 1.6].map((v) => {
                  const y = toY(v);
                  return (
                    <g key={v}>
                      <line
                        x1={padL}
                        y1={y}
                        x2={svgW - padR}
                        y2={y}
                        stroke={v === 1.0 ? '#cbd5e1' : '#f1f5f9'}
                        strokeWidth={1}
                        strokeDasharray={v === 1.0 ? '3 3' : undefined}
                      />
                      <text
                        x={padL - 6}
                        y={y + 3}
                        textAnchor="end"
                        fontSize="8.5"
                        fill="#64748b"
                        fontFamily="monospace"
                      >
                        {Math.round(v * 100)}%
                      </text>
                    </g>
                  );
                })}

                {/* X Axis Glucose Ticks */}
                {[1, 4, 7.5, 10, 12, 15, 20].map((g) => {
                  const x = toX(g);
                  return (
                    <g key={g}>
                      <line x1={x} y1={padT} x2={x} y2={padT + innerH} stroke="#f8fafc" strokeWidth={1} />
                      <text
                        x={x}
                        y={svgH - 11}
                        textAnchor="middle"
                        fontSize="8.5"
                        fill="#64748b"
                        fontFamily="monospace"
                      >
                        {g}mM
                      </text>
                    </g>
                  );
                })}

                {/* Wild-Type GCK Baseline */}
                <path d={wtPath} fill="none" stroke="#64748b" strokeWidth={1.8} strokeDasharray="5 4" />

                {/* Candidate Allosteric Velocity Curves */}
                {chartEnriched.map((item, idx) => {
                  const k = item.profile.gckKinetics;
                  if (!k) return null;
                  const color = getGckColor(k.modulatorClass, idx);
                  const isActive = item.ev.moleculeId === activeItem.ev.moleculeId;
                  const pathD = k.curve
                    .map((pt, pIdx) => `${pIdx === 0 ? 'M' : 'L'} ${toX(pt.glucoseMm).toFixed(1)} ${toY(pt.candidateVelocity).toFixed(1)}`)
                    .join(' ');
                  const probeV = computeHillVelocity(probeGlucoseMm, k.s05Mm, k.hillN, k.vmaxFold);
                  return (
                    <g key={item.ev.moleculeId}>
                      <path
                        d={pathD}
                        fill="none"
                        stroke={color}
                        strokeWidth={isActive ? 2.8 : 1.9}
                        strokeOpacity={isActive ? 1 : 0.85}
                      />
                      <circle
                        cx={toX(probeGlucoseMm)}
                        cy={toY(probeV)}
                        r={isActive ? 4.5 : 3.4}
                        fill={color}
                        stroke="#ffffff"
                        strokeWidth={1.3}
                      />
                    </g>
                  );
                })}

                {/* Vertical Interactive Glucose Probe Line */}
                <line
                  x1={toX(probeGlucoseMm)}
                  y1={padT}
                  x2={toX(probeGlucoseMm)}
                  y2={padT + innerH}
                  stroke="#0f172a"
                  strokeWidth={1.2}
                  strokeDasharray="3 2"
                />
              </svg>

              {/* Probe Slider */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <label className="text-xs font-medium text-slate-700 whitespace-nowrap">
                  {copy.probeLabel}:
                </label>
                <input
                  type="range"
                  min={2}
                  max={18}
                  step={0.5}
                  value={probeGlucoseMm}
                  data-testid="gck-glucose-probe-slider"
                  onChange={(e) => setProbeGlucoseMm(parseFloat(e.target.value))}
                  className="flex-1 min-w-[140px] accent-blue-700 cursor-pointer"
                />
                <span
                  data-testid="gck-probe-readout"
                  className="text-xs font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap"
                >
                  {probeGlucoseMm.toFixed(1)} mM (WT {wtAtProbePct}%)
                </span>
              </div>
            </div>

            {/* Right: Live Probe Readout & Active Candidate Drivers */}
            <div className="xl:col-span-5 bg-slate-50 border border-slate-200 rounded-lg p-3.5 flex flex-col justify-between gap-3">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800">
                    {probeGlucoseMm.toFixed(1)} mM{' '}
                    {probeGlucoseMm <= 5
                      ? locale === 'en'
                        ? 'Fasting Activation Check'
                        : locale === 'ja'
                          ? '空腹低糖域の活性チェック'
                          : '空腹低糖域活性监测'
                      : locale === 'en'
                        ? 'Postprandial Activation Check'
                        : locale === 'ja'
                          ? '食後高糖域の活性チェック'
                          : '餐后高糖域活性监测'}
                  </span>
                  <span className="font-mono text-[11px] text-slate-500">WT = {wtAtProbePct}%</span>
                </div>

                <div className="space-y-2 max-h-[290px] overflow-y-auto pr-0.5">
                  {chartEnriched.map((item, idx) => {
                    const k = item.profile.gckKinetics;
                    if (!k) return null;
                    const vAtProbe = computeHillVelocity(probeGlucoseMm, k.s05Mm, k.hillN, k.vmaxFold);
                    const pct = Math.round(vAtProbe * 100);
                    const fold = (vAtProbe / Math.max(0.01, computeHillVelocity(probeGlucoseMm, 7.5, 1.7, 1.0))).toFixed(1);
                    const color = getGckColor(k.modulatorClass, idx);
                    const danger = probeGlucoseMm <= 5 && Number(fold) >= 3.6;
                    return (
                      <button
                        key={item.ev.moleculeId}
                        type="button"
                        onClick={() => onSelectCandidate?.(item.ev.moleculeId)}
                        className={`w-full text-left p-2 rounded-md border transition-colors cursor-pointer ${
                          item.ev.moleculeId === activeItem.ev.moleculeId
                            ? 'bg-white border-blue-300'
                            : 'bg-white/70 border-slate-200 hover:bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-900 truncate pr-2">
                            #{item.calibratedRank} {localizeCandidateName(item.ev.moleculeId, item.ev.name, locale)}
                          </span>
                          <span
                            data-testid={`gck-probe-mol-${item.ev.moleculeId}`}
                            className={`font-mono font-semibold tabular-nums whitespace-nowrap ${
                              danger ? 'text-rose-700' : 'text-slate-800'
                            }`}
                          >
                            {pct}% ({fold}× WT)
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${Math.min(100, (pct / 160) * 100)}%`,
                              backgroundColor: color,
                            }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Active candidate kinetic drivers */}
              {activeItem.profile.gckKinetics && (
                <div className="bg-white border border-slate-200 rounded-md p-3 space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-700">
                    {copy.driversTitle} · {localizeCandidateName(activeItem.ev.moleculeId, activeItem.ev.name, locale)}
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {activeItem.profile.rationale[locale]}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Scientific Rationale Banner */}
          <div className="bg-amber-50/70 border border-amber-200 rounded-lg px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-amber-950">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <p className="leading-relaxed">{copy.insightBanner}</p>
          </div>
        </>
      )}

      {/* Side-by-Side Comparison Table: PhysChem Only vs MoA Calibrated vs Clinical Reality */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-slate-800">{copy.compareTitle}</h3>
          <div className="flex items-center gap-3 text-[11px] font-mono text-slate-500">
            <span>
              {target.symbol} · {tableEnriched.length} / {enriched.length} candidates
            </span>
            {enriched.length > 15 && (
              <button
                type="button"
                onClick={() => setShowAllTable((v) => !v)}
                className="font-sans text-blue-700 hover:underline font-medium cursor-pointer"
              >
                {showAllTable
                  ? locale === 'ja'
                    ? '上位 15 件のみ'
                    : locale === 'en'
                      ? 'Top 15 only'
                      : '仅看前 15 条'
                  : locale === 'ja'
                    ? `全 ${enriched.length} 件を展開`
                    : locale === 'en'
                      ? `Show all ${enriched.length}`
                      : `展开全部 ${enriched.length} 条`}
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto max-h-[460px] overflow-y-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 z-10">
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500">
                <th className="py-2 px-3 font-medium">{copy.colCandidate}</th>
                <th className="py-2 px-3 font-medium text-right">{copy.colPhysChem}</th>
                <th className="py-2 px-3 font-medium text-right">{copy.colMoaRank}</th>
                {isGck && (
                  <>
                    <th className="py-2 px-2.5 font-medium text-right">{copy.colS05}</th>
                    <th className="py-2 px-2.5 font-medium text-right">{copy.colHill}</th>
                    <th className="py-2 px-2.5 font-medium text-right">{copy.col4mM}</th>
                    <th className="py-2 px-2.5 font-medium text-right">{copy.colDurability}</th>
                  </>
                )}
                <th className="py-2 px-3 font-medium">{copy.colOutcome}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tableEnriched.map((item) => {
                const k = item.profile.gckKinetics;
                const isVeto = item.profile.verdict === 'LIABILITY_VETO';
                const isOptimal = item.profile.verdict === 'OPTIMAL';
                return (
                  <tr
                    key={item.ev.moleculeId}
                    data-testid={`moa-row-${item.ev.moleculeId}`}
                    onClick={() => onSelectCandidate?.(item.ev.moleculeId)}
                    className={`transition-colors cursor-pointer ${
                      item.ev.moleculeId === activeItem.ev.moleculeId
                        ? 'bg-blue-50/50'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-2.5 px-3 font-medium text-slate-900">
                      {localizeCandidateName(item.ev.moleculeId, item.ev.name, locale)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      #{item.physChemRank} · {item.physChemScore.toFixed(1)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      <span className="font-bold text-slate-900" data-testid={`moa-rank-${item.ev.moleculeId}`}>
                        #{item.calibratedRank} · {item.calibratedScore.toFixed(1)}
                      </span>
                      {item.rankShift !== 0 && (
                        <span
                          className={`ml-1.5 inline-flex items-center text-[10.5px] font-semibold ${
                            item.rankShift > 0 ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {item.rankShift > 0 ? (
                            <ArrowUpRight className="w-3 h-3" />
                          ) : (
                            <ArrowDownRight className="w-3 h-3" />
                          )}
                          {Math.abs(item.rankShift)}
                        </span>
                      )}
                    </td>
                    {isGck && k && (
                      <>
                        <td
                          className={`py-2.5 px-2.5 text-right font-mono tabular-nums ${
                            k.s05Mm < 2.2 ? 'text-rose-700 font-semibold' : 'text-slate-700'
                          }`}
                        >
                          {k.s05Mm.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-700">
                          {k.hillN.toFixed(2)}
                        </td>
                        <td
                          className={`py-2.5 px-2.5 text-right font-mono tabular-nums ${
                            k.foldOverWtAt4mM >= 3.6 ? 'text-rose-700 font-semibold' : 'text-emerald-700'
                          }`}
                        >
                          {k.foldOverWtAt4mM.toFixed(2)}×
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-700">
                          {k.durabilityWeeks} wk
                        </td>
                      </>
                    )}
                    <td className="py-2.5 px-3">
                      <div
                        className={`inline-flex items-center gap-1 font-medium ${
                          isOptimal
                            ? 'text-emerald-700'
                            : isVeto
                              ? 'text-rose-700'
                              : 'text-blue-700'
                        }`}
                      >
                        {isOptimal ? (
                          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                        ) : isVeto ? (
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        ) : null}
                        <span>{item.profile.shortTag[locale].replace(/^⚠\s*/, '')}</span>
                      </div>
                      {item.profile.clinicalBenchmarkNote && (
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {item.profile.clinicalBenchmarkNote[locale]}
                        </div>
                      )}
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
