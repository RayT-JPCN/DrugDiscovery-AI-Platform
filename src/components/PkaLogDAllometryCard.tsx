import React, { useMemo } from 'react';
import { Activity, Droplets, Scale } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V112_COPY } from '../i18n/v112Translations';
import { localizeCandidateName } from '../i18n/localizedDatasets';
import {
  computeCrossSpeciesPk,
  computePkaAndLogDProfile,
  type SpeciesPkRow,
} from '../scientific/pkaAllometryAndRateLimit';
import type { WetLabMeasurement } from '../scientific/dmtaEngine';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';

interface PkaLogDAllometryCardProps {
  evaluation: CandidateEvaluation;
  target: ProteinTarget;
  wetLab: WetLabMeasurement | null;
}

export const PkaLogDAllometryCard: React.FC<PkaLogDAllometryCardProps> = ({
  evaluation,
  target,
  wetLab,
}) => {
  const { locale } = useI18n();
  const copy = V112_COPY[locale].pkaAllometry;
  const locName = localizeCandidateName(evaluation.moleculeId, evaluation.name, locale);

  const profile = useMemo(
    () => computePkaAndLogDProfile(evaluation.smiles, evaluation.descriptors),
    [evaluation.smiles, evaluation.descriptors]
  );

  const speciesRows = useMemo<SpeciesPkRow[]>(
    () => computeCrossSpeciesPk(evaluation, target, wetLab),
    [evaluation, target, wetLab]
  );

  // SVG chart geometry for pH 1..12 LogD curve
  const width = 460;
  const height = 160;
  const padL = 36;
  const padR = 16;
  const padT = 16;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const yMin = Math.min(-2, Math.floor(Math.min(...profile.curve.map((p) => p.logD)) - 0.5));
  const yMax = Math.max(5, Math.ceil(Math.max(...profile.curve.map((p) => p.logD)) + 0.5));

  const xScale = (ph: number) => padL + ((ph - 1) / 11) * plotW;
  const yScale = (logD: number) =>
    padT + ((yMax - logD) / Math.max(1, yMax - yMin)) * plotH;

  const polylinePoints = profile.curve
    .map((pt) => `${xScale(pt.ph).toFixed(1)},${yScale(pt.logD).toFixed(1)}`)
    .join(' ');

  const ph74X = xScale(7.4);
  const ph74Y = yScale(profile.logD74);

  const permBadge =
    profile.permeabilityFlag === 'OPTIMAL'
      ? { label: copy.permOptimal, cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' }
      : profile.permeabilityFlag === 'HIGH_LIPOPHILICITY'
        ? { label: copy.permHighLip, cls: 'bg-amber-50 text-amber-800 border-amber-200' }
        : { label: copy.permLowIon, cls: 'bg-rose-50 text-rose-800 border-rose-200' };

  const speciesName = (id: SpeciesPkRow['speciesId']): string => {
    if (id === 'mouse') return copy.speciesMouse;
    if (id === 'rat') return copy.speciesRat;
    if (id === 'dog') return copy.speciesDog;
    return copy.speciesHuman;
  };

  return (
    <section
      data-testid="pka-allometry-card"
      aria-label={copy.title}
      className="bg-white border border-slate-200 rounded-lg p-5 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Droplets className="w-4 h-4 text-sky-700" />
            <h2 className="text-base font-semibold text-slate-900">{copy.title}</h2>
            <span className="text-xs font-mono text-slate-500">· {locName}</span>
          </div>
          <p className="text-xs text-slate-500">{copy.subtitle}</p>
        </div>

        <span
          className={`inline-flex items-center px-2.5 py-1 text-xs font-semibold rounded border self-start shrink-0 ${permBadge.cls}`}
        >
          {permBadge.label}
        </span>
      </div>

      {/* 5 Physiological Ionization KPI Tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
          <div className="text-[11px] text-slate-500">{copy.ionClassLabel}</div>
          <div
            data-testid="pka-ion-class"
            className="text-base font-mono font-bold text-slate-900 mt-1"
          >
            {profile.ionClass}
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
          <div className="text-[11px] text-slate-500">{copy.logD74Label}</div>
          <div
            data-testid="pka-logd74-value"
            className="text-xl font-mono font-bold tabular-nums text-sky-800 mt-0.5"
          >
            {profile.logD74.toFixed(2)}
          </div>
          <div className="text-[10px] font-mono text-slate-400">
            cLogP {profile.logP.toFixed(2)}
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
          <div className="text-[11px] text-slate-500">{copy.logD20Label}</div>
          <div className="text-xl font-mono font-bold tabular-nums text-slate-900 mt-0.5">
            {profile.logD20.toFixed(2)}
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
          <div className="text-[11px] text-slate-500">{copy.netChargeLabel}</div>
          <div className="text-xl font-mono font-bold tabular-nums text-slate-900 mt-0.5">
            {profile.netChargeAt74}
            <span className="ml-1.5 text-xs font-normal text-slate-500">
              ({profile.ionizedFraction74Pct.toFixed(1)}%)
            </span>
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 col-span-2 sm:col-span-1">
          <div className="text-[11px] text-slate-500">{copy.pkaRangeLabel}</div>
          <div className="text-sm font-mono font-bold tabular-nums text-slate-900 mt-1">
            A: {profile.strongestAcidPka ?? '—'} · B: {profile.strongestBasePka ?? '—'}
          </div>
        </div>
      </div>

      {/* Ionizable Motifs Strip */}
      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        {profile.ionizableMotifs.map((motif) => (
          <span
            key={motif}
            className="px-2 py-0.5 rounded bg-sky-50 text-sky-900 border border-sky-200 font-mono"
          >
            {motif}
          </span>
        ))}
      </div>

      {/* Bottom Split: pH 1-12 LogD Curve + Cross-Species Allometric PK Table */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: LogD vs pH Curve */}
        <div className="xl:col-span-5 bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
            <Activity className="w-3.5 h-3.5 text-sky-700" />
            <span>{copy.curveTitle}</span>
          </div>

          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-auto block"
            role="img"
            aria-label={copy.curveTitle}
          >
            {/* Horizontal grid lines */}
            {[yMin, Math.round((yMin + yMax) / 2), yMax].map((tick) => {
              const y = yScale(tick);
              return (
                <g key={tick}>
                  <line
                    x1={padL}
                    x2={width - padR}
                    y1={y}
                    y2={y}
                    stroke="#E2E8F0"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={padL - 6}
                    y={y + 3}
                    textAnchor="end"
                    fontSize="10"
                    fill="#64748B"
                    fontFamily="monospace"
                  >
                    {tick}
                  </text>
                </g>
              );
            })}

            {/* Physiological pH 7.4 vertical marker */}
            <line
              x1={ph74X}
              x2={ph74X}
              y1={padT}
              y2={height - padB}
              stroke="#E11D48"
              strokeWidth="1.2"
              strokeDasharray="4 3"
            />
            <text
              x={ph74X + 4}
              y={padT + 10}
              fontSize="9.5"
              fill="#BE123C"
              fontFamily="monospace"
              fontWeight="bold"
            >
              pH 7.4 ({profile.logD74.toFixed(2)})
            </text>

            {/* LogD Curve */}
            <polyline
              fill="none"
              stroke="#0284C7"
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeLinecap="round"
              points={polylinePoints}
            />

            {/* Highlighted pH 7.4 point */}
            <circle cx={ph74X} cy={ph74Y} r="4.5" fill="#E11D48" stroke="#FFFFFF" strokeWidth="1.5" />

            {/* X-axis pH labels */}
            {[1, 3, 5, 7, 9, 12].map((ph) => (
              <text
                key={ph}
                x={xScale(ph)}
                y={height - 8}
                textAnchor="middle"
                fontSize="10"
                fill="#64748B"
                fontFamily="monospace"
              >
                pH {ph}
              </text>
            ))}
          </svg>
        </div>

        {/* Right: Cross-Species Allometric PK Scaling Table */}
        <div className="xl:col-span-7 border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center gap-1.5 text-xs font-semibold text-slate-900">
            <Scale className="w-3.5 h-3.5 text-teal-700" />
            <span>{copy.speciesTitle}</span>
          </div>
          <div className="overflow-x-auto">
            <table
              data-testid="allometric-pk-table"
              className="w-full text-left border-collapse text-xs"
            >
              <thead>
                <tr className="border-b border-slate-200 bg-white text-[11px] text-slate-500">
                  <th className="py-2 px-3">{copy.colSpecies}</th>
                  <th className="py-2 px-3 text-right">{copy.colWeight}</th>
                  <th className="py-2 px-3 text-right">{copy.colCl}</th>
                  <th className="py-2 px-3 text-right">{copy.colVd}</th>
                  <th className="py-2 px-3 text-right">{copy.colHalfLife}</th>
                  <th className="py-2 px-3 text-right">{copy.colBioavail}</th>
                  <th className="py-2 px-3 text-right">{copy.colHed}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {speciesRows.map((row) => (
                  <tr
                    key={row.speciesId}
                    className={
                      row.speciesId === 'human'
                        ? 'bg-teal-50/60 font-semibold text-slate-900'
                        : 'hover:bg-slate-50 text-slate-700'
                    }
                  >
                    <td className="py-2.5 px-3 whitespace-nowrap">{speciesName(row.speciesId)}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {row.bodyWeightKg}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {row.clMlMinKg.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {row.vdLKg.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {row.halfLifeH.toFixed(1)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {row.oralBioavailabilityPct.toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {row.equivalentDoseMgKg.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
};
