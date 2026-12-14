import React from 'react';
import { RotateCcw, Sliders } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V18_TRANSLATIONS } from '../i18n/v18Translations';
import {
  MPO_PRESETS,
  type MpoConfig,
  type MpoProfileId,
  type MpoWeights,
} from '../scientific/medicinalChemistry';

interface MpoOptimizerCardProps {
  mpoConfig: MpoConfig;
  onChangeMpo: (next: MpoConfig) => void;
}

const PROFILE_ORDER: MpoProfileId[] = [
  'oral_peripheral',
  'cns_penetrant',
  'covalent_kinase',
  'safety_first',
];

export const MpoOptimizerCard: React.FC<MpoOptimizerCardProps> = ({
  mpoConfig,
  onChangeMpo,
}) => {
  const { locale } = useI18n();
  const m = V18_TRANSLATIONS[locale].mpo;

  const handleSelectPreset = (profileId: MpoProfileId) => {
    const preset = MPO_PRESETS[profileId];
    onChangeMpo({
      ...preset,
      weights: { ...preset.weights },
    });
  };

  const handleWeightChange = (key: keyof MpoWeights, value: number) => {
    onChangeMpo({
      ...mpoConfig,
      weights: {
        ...mpoConfig.weights,
        [key]: value,
      },
    });
  };

  const totalW = Math.max(
    1,
    mpoConfig.weights.solubility +
      mpoConfig.weights.safety +
      mpoConfig.weights.drugLikeness +
      mpoConfig.weights.potency
  );
  const pctOf = (w: number) => Math.round((w / totalW) * 100);

  return (
    <section
      aria-label={m.title}
      data-testid="mpo-optimizer-card"
      className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="space-y-1 max-w-2xl">
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <Sliders className="w-4 h-4 text-blue-600 shrink-0" />
            <span>{m.title}</span>
          </h2>
          <p className="text-xs text-slate-500 leading-relaxed">{m.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="px-2.5 py-1 rounded bg-blue-50 border border-blue-200 text-blue-800 font-semibold text-[11px]">
            {m.activeProfileBadge}: {m.presets[mpoConfig.profileId].label}
          </span>
          {mpoConfig.preferBbbPenetration && (
            <span className="px-2 py-1 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-medium">
              {m.bbbPreferred}
            </span>
          )}
          {mpoConfig.tolerateCovalentWarhead && (
            <span className="px-2 py-1 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-medium">
              {m.covalentTolerated}
            </span>
          )}
          <button
            type="button"
            onClick={() => handleSelectPreset(mpoConfig.profileId)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            {m.resetBtn}
          </button>
        </div>
      </div>

      {/* Indication Presets */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {PROFILE_ORDER.map((id) => {
          const active = mpoConfig.profileId === id;
          return (
            <button
              key={id}
              type="button"
              data-testid={`mpo-preset-${id}`}
              onClick={() => handleSelectPreset(id)}
              className={`text-left p-3 rounded-md border transition-colors cursor-pointer ${
                active
                  ? 'border-blue-600 bg-blue-50/60'
                  : 'border-slate-200 bg-slate-50/40 hover:bg-slate-50'
              }`}
            >
              <div
                className={`text-xs font-semibold ${
                  active ? 'text-blue-800' : 'text-slate-900'
                }`}
              >
                {m.presets[id].label}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                {m.presets[id].hint}
              </div>
            </button>
          );
        })}
      </div>

      {/* 4D Weight Sliders */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
        {(
          [
            ['solubility', m.weightSol],
            ['safety', m.weightSaf],
            ['drugLikeness', m.weightDrug],
            ['potency', m.weightPot],
          ] as [keyof MpoWeights, string][]
        ).map(([key, label]) => (
          <div key={key} className="space-y-1.5 bg-slate-50 border border-slate-200 rounded-md p-3">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor={`mpo-slider-${key}`} className="font-medium text-slate-700">
                {label}
              </label>
              <span className="font-mono font-semibold text-blue-700 tabular-nums">
                {pctOf(mpoConfig.weights[key])}%
              </span>
            </div>
            <input
              id={`mpo-slider-${key}`}
              data-testid={`mpo-slider-${key}`}
              type="range"
              min={5}
              max={60}
              step={5}
              value={mpoConfig.weights[key]}
              onChange={(e) => handleWeightChange(key, Number(e.target.value))}
              className="w-full accent-blue-600 cursor-pointer"
            />
          </div>
        ))}
      </div>
    </section>
  );
};
