import React, { useMemo } from 'react';
import { Flame, ShieldCheck, ArrowRight } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V18_TRANSLATIONS } from '../i18n/v18Translations';
import { analyzeCypSoftSpots } from '../scientific/medicinalChemistry';

interface CypSoftSpotCardProps {
  smiles: string;
  moleculeName: string;
  onInspectAnalog: (smiles: string, name: string) => void;
}

export const CypSoftSpotCard: React.FC<CypSoftSpotCardProps> = ({
  smiles,
  moleculeName,
  onInspectAnalog,
}) => {
  const { locale } = useI18n();
  const copy = V18_TRANSLATIONS[locale].cyp;

  const profile = useMemo(() => analyzeCypSoftSpots(smiles), [smiles]);
  if (!profile) return null;

  const stabColor =
    profile.overallMetabolicStability === 'STABLE'
      ? 'text-emerald-700'
      : profile.overallMetabolicStability === 'MODERATE'
        ? 'text-amber-700'
        : 'text-rose-700';

  return (
    <section
      aria-label={copy.title}
      data-testid="cyp-softspot-card"
      className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
    >
      <div className="space-y-1 border-b border-slate-100 pb-4">
        <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
          <Flame className="w-4 h-4 text-amber-600 shrink-0" />
          <span>{copy.title}</span>
        </h2>
        <p className="text-xs text-slate-500 leading-relaxed">{copy.subtitle}</p>
      </div>

      {/* 3 KPI Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
          <div className="text-[11px] text-slate-500">{copy.stabilityLabel}</div>
          <div className={`text-base font-semibold mt-0.5 ${stabColor}`}>
            {copy.stabilityTiers[profile.overallMetabolicStability]}
          </div>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
          <div className="text-[11px] text-slate-500">{copy.clearanceLabel}</div>
          <div className="text-base font-semibold text-slate-900 mt-0.5">
            {copy.clearanceTiers[profile.estimatedClearanceLevel]}
          </div>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
          <div className="text-[11px] text-slate-500">{copy.softSpotsLabel}</div>
          <div className="text-base font-mono font-bold tabular-nums text-slate-900 mt-0.5">
            {profile.softSpotCount}
          </div>
        </div>
      </div>

      {profile.sites.length === 0 ? (
        <div className="flex items-center gap-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md p-3">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>{copy.noSoftSpots}</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {profile.sites.map((site) => {
            const labelInfo = copy.siteLabels[site.id];
            return (
              <div
                key={site.id}
                className="border border-slate-200 rounded-md p-3.5 bg-slate-50/40 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-slate-900">
                    {labelInfo.name}
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] font-mono">
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                      {site.isoform}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded border font-semibold ${
                        site.liability === 'HIGH'
                          ? 'bg-rose-50 text-rose-800 border-rose-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {site.motifSmiles}
                    </span>
                  </div>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  {labelInfo.strategy}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
                  <span className="text-[11px] font-mono font-semibold text-emerald-700">
                    {copy.halfLifeGainPrefix} +{site.halfLifeGainHours.toFixed(1)} h
                  </span>
                  {site.blockedAnalogSmiles && (
                    <button
                      type="button"
                      data-testid={`cyp-block-btn-${site.id}`}
                      onClick={() =>
                        onInspectAnalog(
                          site.blockedAnalogSmiles!,
                          `${moleculeName.split(' ')[0]}-${site.blockedAnalogSuffix}`
                        )
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
                    >
                      <span>{copy.inspectBlockedBtn}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
