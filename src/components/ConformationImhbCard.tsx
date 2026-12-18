import React, { useMemo, useState } from 'react';
import { Compass } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V123_COPY } from '../i18n/v123Translations';
import {
  evaluateConformationAndImhb,
  type DielectricMedium,
} from '../scientific/v123Engine';
import type { CandidateEvaluation } from '../scientific/types';

interface ConformationImhbCardProps {
  sectionId?: string;
  evaluation: CandidateEvaluation;
}

export const ConformationImhbCard: React.FC<ConformationImhbCardProps> = ({
  sectionId,
  evaluation,
}) => {
  const { locale } = useI18n();
  const copy = V123_COPY[locale].conformation;

  const [medium, setMedium] = useState<DielectricMedium>('membrane');

  const res = useMemo(
    () => evaluateConformationAndImhb(evaluation, medium),
    [evaluation, medium]
  );

  const maxBar = Math.max(140, res.exposedTpsaA2 * 1.15);
  const waterPct = Math.min(100, (res.exposedTpsaA2 / maxBar) * 100);
  const memPct = Math.min(100, (res.shieldedEtpsaA2 / maxBar) * 100);

  const strainBadge =
    res.strainBand === 'LOW_STRAIN'
      ? { text: '● LOW STRAIN (<3.0)', cls: 'text-emerald-700' }
      : res.strainBand === 'MODERATE_STRAIN'
        ? { text: '▲ MODERATE STRAIN', cls: 'text-amber-700' }
        : { text: '✖ HIGH STRAIN (>4.6)', cls: 'text-rose-700' };

  const permBadge =
    res.permeabilityClass === 'HIGH_CHAMELEON'
      ? { text: '● CHAMELEON ORAL', cls: 'text-blue-700' }
      : res.permeabilityClass === 'BALANCED_ORAL'
        ? { text: '● BALANCED ORAL', cls: 'text-emerald-700' }
        : { text: '▲ POLARITY LIMITED', cls: 'text-amber-700' };

  return (
    <section
      id={sectionId}
      data-testid="conformation-imhb-card"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-5 scroll-mt-32"
    >
      {/* Header + Dielectric Medium Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-blue-700 shrink-0" />
            <h2 className="text-base font-semibold text-slate-900">{copy.title}</h2>
          </div>
          <p className="text-xs text-slate-500">{copy.subtitle}</p>
        </div>

        <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg shrink-0 self-start">
          <button
            type="button"
            data-testid="imhb-medium-water"
            onClick={() => setMedium('water')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              medium === 'water'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {copy.mediumWater}
          </button>
          <button
            type="button"
            data-testid="imhb-medium-membrane"
            onClick={() => setMedium('membrane')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              medium === 'membrane'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {copy.mediumMembrane}
          </button>
        </div>
      </div>

      {/* 4 KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiDisplayTpsa}</div>
          <div
            data-testid="imhb-display-tpsa"
            className="mt-1 text-xl font-mono font-bold tabular-nums text-blue-700"
          >
            {res.activeDisplayTpsaA2}{' '}
            <span className="text-xs font-normal text-slate-500">Å²</span>
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-slate-500">
            {medium === 'water' ? 'ε = 78.4 (Aqueous)' : 'ε = 4.8 (Lipid Core)'}
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiDeltaTpsa}</div>
          <div
            data-testid="imhb-delta-tpsa"
            className="mt-1 text-xl font-mono font-bold tabular-nums text-emerald-700"
          >
            -{res.tpsaDeltaA2}{' '}
            <span className="text-xs font-normal text-slate-500">Å²</span>
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-slate-500">
            {res.imhbCount} IMHB Ring(s) Detected
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiChameleon}</div>
          <div
            data-testid="imhb-chameleon-index"
            className="mt-1 text-xl font-mono font-bold tabular-nums text-slate-900"
          >
            {res.chameleonicityIndex}
            <span className="text-xs font-normal text-slate-500"> / 100</span>
          </div>
          <div className={`mt-0.5 text-[11px] font-mono font-semibold ${permBadge.cls}`}>
            {permBadge.text}
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiStrain}</div>
          <div
            data-testid="imhb-strain-energy"
            className="mt-1 text-xl font-mono font-bold tabular-nums text-slate-900"
          >
            {res.torsionalStrainKcalMol}{' '}
            <span className="text-xs font-normal text-slate-500">kcal/mol</span>
          </div>
          <div className={`mt-0.5 text-[11px] font-mono font-semibold ${strainBadge.cls}`}>
            {strainBadge.text}
          </div>
        </div>
      </div>

      {/* Polarity Collapse Visual + IMHB Motifs + Torsional Strain Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-6 bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-4">
          {/* Exposed vs Shielded Polarity Bars */}
          <div className="space-y-2.5">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700">{copy.waterLabel}</span>
                <span className="font-mono font-semibold text-slate-800">
                  {res.exposedTpsaA2} Å²
                </span>
              </div>
              <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    medium === 'water' ? 'bg-blue-600' : 'bg-slate-400'
                  }`}
                  style={{ width: `${waterPct}%` }}
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700">{copy.membraneLabel}</span>
                <span className="font-mono font-semibold text-emerald-700">
                  {res.shieldedEtpsaA2} Å² (-{res.tpsaDeltaA2} Å²)
                </span>
              </div>
              <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    medium === 'membrane' ? 'bg-emerald-600' : 'bg-emerald-400'
                  }`}
                  style={{ width: `${memPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* IMHB Motifs */}
          <div className="pt-2 border-t border-slate-200 space-y-2">
            <div className="text-xs font-semibold text-slate-800">{copy.imhbSectionTitle}</div>
            {res.imhbMotifs.length === 0 ? (
              <p className="text-xs text-slate-500">{copy.noImhbText}</p>
            ) : (
              <ul className="space-y-1.5">
                {res.imhbMotifs.map((m) => (
                  <li
                    key={m.id}
                    className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-md px-3 py-2 text-xs"
                  >
                    <span className="text-slate-700">{m.label[locale]}</span>
                    <span className="font-mono font-semibold text-emerald-700 whitespace-nowrap shrink-0">
                      -{m.tpsaShieldingA2} Å²
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="lg:col-span-6 bg-slate-50 border border-slate-200 rounded-lg p-4 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-800">{copy.strainSectionTitle}</div>
            <ul className="space-y-1.5 text-xs text-slate-700 leading-relaxed list-disc pl-4">
              {res.strainDrivers[locale].map((dLine, i) => (
                <li key={i}>{dLine}</li>
              ))}
            </ul>
          </div>

          <div className="pt-3 border-t border-slate-200 space-y-2">
            <div className="text-xs font-semibold text-slate-800">{copy.guidanceTitle}</div>
            <ul className="space-y-1.5 text-xs text-slate-700 leading-relaxed list-disc pl-4">
              {res.guidance[locale].map((gLine, i) => (
                <li key={i}>{gLine}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
};
