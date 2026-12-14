import React, { useMemo, useState } from 'react';
import { Activity } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V17_TRANSLATIONS } from '../i18n/v17Translations';
import { V18_TRANSLATIONS } from '../i18n/v18Translations';
import { localizeCandidateName } from '../i18n/localizedDatasets';
import {
  simulateOralPkPd,
  type DosingRegimen,
  type WetLabMeasurement,
} from '../scientific/dmtaEngine';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';

interface PkPdSimulatorCardProps {
  evaluation: CandidateEvaluation;
  target: ProteinTarget;
  wetLabMeasurement?: WetLabMeasurement | null;
}

const DOSE_OPTIONS = [25, 50, 100, 200] as const;

export const PkPdSimulatorCard: React.FC<PkPdSimulatorCardProps> = ({
  evaluation,
  target,
  wetLabMeasurement,
}) => {
  const { locale } = useI18n();
  const pk = V17_TRANSLATIONS[locale].pkpd;
  const syncCopy = V18_TRANSLATIONS[locale].dmtaSync;

  const [doseMg, setDoseMg] = useState<number>(50);
  const [regimen, setRegimen] = useState<DosingRegimen>('QD');

  const sim = useMemo(
    () => simulateOralPkPd(evaluation, target, doseMg, regimen, wetLabMeasurement),
    [evaluation, target, doseMg, regimen, wetLabMeasurement]
  );

  // SVG chart geometry
  const W = 680;
  const H = 210;
  const padL = 48;
  const padR = 46;
  const padT = 18;
  const padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const maxConc = Math.max(sim.cMaxFreeNm * 1.15, sim.ic90Nm * 1.2, 50);

  const xOf = (h: number) => padL + (h / 24) * plotW;
  const yConcOf = (c: number) => padT + plotH - Math.min(1, c / maxConc) * plotH;
  const yOccOf = (occ: number) => padT + plotH - Math.min(100, Math.max(0, occ)) / 100 * plotH;

  const concPath = sim.curve
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'}${xOf(pt.hour).toFixed(1)},${yConcOf(pt.freeConcNm).toFixed(1)}`)
    .join(' ');

  const occPath = sim.curve
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'}${xOf(pt.hour).toFixed(1)},${yOccOf(pt.targetOccupancyPct).toFixed(1)}`)
    .join(' ');

  const ic90Y = yConcOf(sim.ic90Nm);

  const verdictStyle =
    sim.windowVerdict === 'OPTIMAL'
      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
      : sim.windowVerdict === 'NARROW_WINDOW'
        ? 'bg-rose-50 text-rose-800 border-rose-200'
        : 'bg-amber-50 text-amber-800 border-amber-200';

  const displayName = localizeCandidateName(evaluation.moleculeId, evaluation.name, locale);

  return (
    <section
      aria-label={pk.title}
      data-testid="pkpd-simulator-card"
      className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="space-y-1 max-w-2xl">
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <Activity className="w-4 h-4 text-blue-600 shrink-0" />
            <span>
              {pk.title} — <span className="text-blue-700">{displayName}</span>
            </span>
          </h2>
          <p className="text-xs text-slate-500 leading-relaxed">{pk.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md">
            {DOSE_OPTIONS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDoseMg(d)}
                className={`px-2 py-1 rounded font-mono text-[11px] font-medium cursor-pointer transition-colors ${
                  doseMg === d
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {d} mg
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md">
            {(['QD', 'BID'] as DosingRegimen[]).map((reg) => (
              <button
                key={reg}
                type="button"
                onClick={() => setRegimen(reg)}
                className={`px-2.5 py-1 rounded font-mono text-[11px] font-semibold cursor-pointer transition-colors ${
                  regimen === reg
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {reg}
              </button>
            ))}
          </div>

          <span className={`px-2.5 py-1 rounded-md border font-semibold text-[11px] ${verdictStyle}`}>
            {pk.verdicts[sim.windowVerdict]}
          </span>
          {sim.isWetLabCalibrated && (
            <span
              data-testid="pkpd-wetlab-badge"
              className="px-2.5 py-1 rounded-md border border-blue-200 bg-blue-50 text-blue-800 font-semibold text-[11px]"
            >
              ✓ {syncCopy.pkpdCalibratedBadge}
            </span>
          )}
        </div>
      </div>

      {/* 6 PK/PD Metric Tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
        <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
          <div className="text-[11px] text-slate-500">{pk.fOralLabel}</div>
          <div className="text-base font-mono font-bold tabular-nums text-slate-900 mt-0.5">
            {sim.oralBioavailabilityPct}%
          </div>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
          <div className="text-[11px] text-slate-500">{pk.halfLifeLabel}</div>
          <div className="text-base font-mono font-bold tabular-nums text-slate-900 mt-0.5">
            {sim.halfLifeHours.toFixed(1)} h
          </div>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
          <div className="text-[11px] text-slate-500">{pk.cMaxLabel}</div>
          <div className="text-base font-mono font-bold tabular-nums text-blue-700 mt-0.5">
            {sim.cMaxFreeNm.toFixed(0)} nM
          </div>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
          <div className="text-[11px] text-slate-500">{pk.hoursIc90Label}</div>
          <div className="text-base font-mono font-bold tabular-nums text-slate-900 mt-0.5">
            {sim.hoursAboveIc90} / 24 h
          </div>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
          <div className="text-[11px] text-slate-500">{pk.meanOccLabel}</div>
          <div className="text-base font-mono font-bold tabular-nums text-emerald-700 mt-0.5">
            {sim.meanTargetOccupancyPct.toFixed(1)}%
          </div>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
          <div className="text-[11px] text-slate-500">{pk.safetyMarginLabel}</div>
          <div
            className={`text-base font-mono font-bold tabular-nums mt-0.5 ${
              sim.safetyMarginFold >= 5
                ? 'text-emerald-700'
                : sim.safetyMarginFold >= 3
                  ? 'text-amber-700'
                  : 'text-rose-700'
            }`}
          >
            {sim.safetyMarginFold.toFixed(1)}×
          </div>
        </div>
      </div>

      {/* Dual-Axis 24h PK/PD SVG Chart */}
      <div className="bg-slate-50/70 border border-slate-200 rounded-md p-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 mb-2">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-blue-600 inline-block" />
              {pk.curveLegendConc}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-emerald-600 inline-block" />
              {pk.curveLegendOcc}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 border-t border-dashed border-amber-600 inline-block" />
              {pk.curveLegendIc90} ({sim.ic90Nm.toFixed(0)} nM)
            </span>
          </div>
          <span className="font-mono text-slate-500">
            Ki {sim.estimatedKiNm.toFixed(1)} nM · fu {sim.freeFractionPct.toFixed(1)}%
          </span>
        </div>

        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-auto max-h-56"
          role="img"
          aria-label={pk.title}
        >
          {/* Horizontal grid lines */}
          {[0, 25, 50, 75, 100].map((pct) => {
            const y = yOccOf(pct);
            return (
              <g key={pct}>
                <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#e2e8f0" strokeWidth={1} />
                <text
                  x={W - padR + 6}
                  y={y + 3}
                  fontSize="9"
                  fill="#059669"
                  fontFamily="monospace"
                >
                  {pct}%
                </text>
              </g>
            );
          })}

          {/* Left axis concentration ticks */}
          {[0, 0.5, 1].map((frac) => {
            const val = maxConc * frac;
            const y = yConcOf(val);
            return (
              <text
                key={frac}
                x={padL - 6}
                y={y + 3}
                textAnchor="end"
                fontSize="9"
                fill="#1d4ed8"
                fontFamily="monospace"
              >
                {Math.round(val)}
              </text>
            );
          })}

          {/* X-axis hours */}
          {[0, 4, 8, 12, 16, 20, 24].map((h) => (
            <text
              key={h}
              x={xOf(h)}
              y={H - 8}
              textAnchor="middle"
              fontSize="9.5"
              fill="#64748b"
              fontFamily="monospace"
            >
              {h}h
            </text>
          ))}

          {/* IC90 threshold dashed line */}
          <line
            x1={padL}
            y1={ic90Y}
            x2={W - padR}
            y2={ic90Y}
            stroke="#d97706"
            strokeWidth={1.2}
            strokeDasharray="4 3"
          />

          {/* Free concentration curve (blue) */}
          <path d={concPath} fill="none" stroke="#2563eb" strokeWidth={2.2} />

          {/* Target Occupancy curve (emerald) */}
          <path d={occPath} fill="none" stroke="#059669" strokeWidth={2} strokeDasharray="6 2" />
        </svg>
      </div>
    </section>
  );
};
