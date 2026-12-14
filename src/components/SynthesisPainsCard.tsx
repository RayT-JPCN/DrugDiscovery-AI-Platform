import React, { useMemo } from 'react';
import { AlertTriangle, CheckCircle2, Download, FlaskConical, ShieldCheck } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V17_TRANSLATIONS } from '../i18n/v17Translations';
import { computeSynthesisAndPains } from '../scientific/dmtaEngine';
import { exportSingleMoleculeSdf } from '../scientific/chemExport';

interface SynthesisPainsCardProps {
  smiles: string;
  name: string;
}

export const SynthesisPainsCard: React.FC<SynthesisPainsCardProps> = ({ smiles, name }) => {
  const { locale } = useI18n();
  const syn = V17_TRANSLATIONS[locale].synthesis;

  const profile = useMemo(() => computeSynthesisAndPains(smiles), [smiles]);
  if (!profile) return null;

  const handleExportSdf = () => {
    const sdf = exportSingleMoleculeSdf(smiles, name);
    if (!sdf) return;
    const blob = new Blob([sdf], { type: 'chemical/x-mdl-sdfile;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeName = name.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 40) || 'molecule';
    a.download = `${safeName}.sdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const saColor =
    profile.saTier === 'EASY'
      ? 'text-emerald-700'
      : profile.saTier === 'MODERATE'
        ? 'text-amber-700'
        : 'text-rose-700';

  return (
    <section
      aria-label={syn.title}
      data-testid="synthesis-pains-card"
      className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="space-y-1 max-w-2xl">
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <FlaskConical className="w-4 h-4 text-blue-600 shrink-0" />
            <span>{syn.title}</span>
          </h2>
          <p className="text-xs text-slate-500 leading-relaxed">{syn.subtitle}</p>
        </div>

        <button
          type="button"
          data-testid="explorer-export-sdf-btn"
          onClick={handleExportSdf}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          {syn.exportSdfBtn}
        </button>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
          <div className="text-[11px] text-slate-500">{syn.saScoreLabel}</div>
          <div className="flex items-baseline gap-2 mt-1">
            <span className={`text-lg font-mono font-bold tabular-nums ${saColor}`}>
              {profile.saScore.toFixed(2)}
            </span>
            <span className="text-[11px] text-slate-600">/ 10 · {syn.tiers[profile.saTier]}</span>
          </div>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
          <div className="text-[11px] text-slate-500">{syn.fsp3Label}</div>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-lg font-mono font-bold tabular-nums text-slate-900">
              {profile.fsp3.toFixed(2)}
            </span>
            <span className="text-[11px] text-slate-500">
              {profile.stereocenters > 0 ? `${profile.stereocenters} chiral` : 'achiral'}
            </span>
          </div>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
          <div className="text-[11px] text-slate-500">{syn.stepsLabel}</div>
          <div className="text-lg font-mono font-bold tabular-nums text-blue-700 mt-1">
            ~{profile.estimatedStepCount} steps
          </div>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
          <div className="text-[11px] text-slate-500">{syn.painsLabel}</div>
          <div className="mt-1.5 flex items-center gap-1.5 font-semibold">
            {profile.painsPassed ? (
              <span className="inline-flex items-center gap-1 text-emerald-700">
                <ShieldCheck className="w-4 h-4" />
                {syn.painsPass}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-rose-700">
                <AlertTriangle className="w-4 h-4" />
                {syn.painsWarn} ({profile.painsAlerts.length})
              </span>
            )}
          </div>
        </div>
      </div>

      {/* PAINS Alerts & Retrosynthesis Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-md p-4 space-y-2.5">
          <h3 className="text-xs font-semibold text-slate-900">{syn.alertsTitle}</h3>
          {profile.painsAlerts.length === 0 ? (
            <div className="flex items-start gap-2 text-xs text-emerald-700 bg-emerald-50/70 border border-emerald-200 rounded p-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{syn.noAlerts}</span>
            </div>
          ) : (
            <ul className="space-y-2">
              {profile.painsAlerts.map((alert) => (
                <li
                  key={alert.id}
                  className={`text-xs rounded border p-2.5 space-y-0.5 ${
                    alert.severity === 'high'
                      ? 'bg-rose-50 border-rose-200 text-rose-900'
                      : 'bg-amber-50 border-amber-200 text-amber-900'
                  }`}
                >
                  <div className="font-semibold">{syn.alertNames[alert.id]}</div>
                  <div className="font-mono text-[11px] opacity-80">{alert.motif}</div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="lg:col-span-7 bg-slate-50 border border-slate-200 rounded-md p-4 space-y-2.5">
          <h3 className="text-xs font-semibold text-slate-900">{syn.retroTitle}</h3>
          <div className="space-y-2">
            {profile.retrosynthesisSteps.map((step) => (
              <div
                key={step.stepNumber}
                className="bg-white border border-slate-200 rounded p-3 text-xs space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">
                    Step {step.stepNumber} · {syn.reactionNames[step.reactionId]}
                  </span>
                  <span className="font-mono text-[11px] text-emerald-700 font-semibold">
                    {syn.yieldLabel} ~{step.estimatedYieldPct}%
                  </span>
                </div>
                <div className="text-[11px] text-slate-600">
                  <span className="font-mono text-blue-700">{step.disconnectionBond}</span> —{' '}
                  {step.commercialPrecursors}
                </div>
                <div className="font-mono text-[11px] text-slate-500">{step.reagents}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
