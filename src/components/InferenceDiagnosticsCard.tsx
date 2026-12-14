import React, { useMemo } from 'react';
import { BrainCircuit, ShieldAlert, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V15_TRANSLATIONS } from '../i18n/v15Translations';
import { localizeCandidateName } from '../i18n/localizedDatasets';
import {
  computeComplexInference,
  computeCounterfactualSensitivity,
  computeScoreAttribution,
} from '../scientific/inferenceEngine';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';

interface InferenceDiagnosticsCardProps {
  evaluation: CandidateEvaluation;
  target: ProteinTarget;
}

export const InferenceDiagnosticsCard: React.FC<InferenceDiagnosticsCardProps> = ({
  evaluation,
  target,
}) => {
  const { locale } = useI18n();
  const copy = V15_TRANSLATIONS[locale].xaiDiagnostics;
  const locName = localizeCandidateName(evaluation.moleculeId, evaluation.name, locale);

  const complexInference = useMemo(
    () => computeComplexInference(evaluation, target),
    [evaluation, target]
  );

  const attribution = useMemo(
    () => computeScoreAttribution(evaluation, complexInference),
    [evaluation, complexInference]
  );

  const sensitivity = useMemo(
    () => computeCounterfactualSensitivity(evaluation, complexInference),
    [evaluation, complexInference]
  );

  const maxAbsContribution = useMemo(() => {
    const vals = attribution.factors.map((f) => Math.abs(f.contribution));
    return Math.max(8, ...vals);
  }, [attribution.factors]);

  const pillars = [
    { key: 'structural', label: copy.pillars.structural, value: complexInference.confidenceBreakdown.structuralPct },
    { key: 'chemicalDomain', label: copy.pillars.chemicalDomain, value: complexInference.confidenceBreakdown.chemicalDomainPct },
    { key: 'thermodynamic', label: copy.pillars.thermodynamic, value: complexInference.confidenceBreakdown.thermodynamicPct },
    { key: 'safetyCertainty', label: copy.pillars.safetyCertainty, value: complexInference.confidenceBreakdown.safetyCertaintyPct },
  ];

  return (
    <section
      aria-label={copy.sectionTitle}
      data-testid="inference-diagnostics-card"
      className="bg-white border border-slate-200 rounded-lg p-5 space-y-5"
    >
      {/* Header + Calibrated Confidence KPI Strip */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="space-y-1 max-w-3xl">
          <div className="flex items-center gap-2">
            <BrainCircuit className="w-4 h-4 text-blue-700 shrink-0" />
            <h2 className="text-base font-semibold text-slate-900">
              {copy.sectionTitle} — <span className="text-blue-700">{locName}</span>
            </h2>
          </div>
          <p className="text-xs text-slate-500 leading-relaxed">{copy.sectionSubtitle}</p>
        </div>

        <div className="grid grid-cols-3 gap-3 shrink-0 text-xs bg-slate-50 border border-slate-200 rounded-md px-3.5 py-2.5">
          <div>
            <div className="text-[11px] text-slate-500">{copy.calibratedConfLabel}</div>
            <div className="text-lg font-mono font-bold tabular-nums text-slate-900">
              {complexInference.calibratedConfidencePct}%
            </div>
          </div>
          <div className="border-l border-slate-200 pl-3">
            <div className="text-[11px] text-slate-500">{copy.conformalLogSLabel}</div>
            <div className="text-xs font-mono font-semibold tabular-nums text-slate-900 mt-1">
              [{complexInference.conformalLogS90[0].toFixed(2)}, {complexInference.conformalLogS90[1].toFixed(2)}]
            </div>
          </div>
          <div className="border-l border-slate-200 pl-3">
            <div className="text-[11px] text-slate-500">{copy.conformalAffinityLabel}</div>
            <div className="text-xs font-mono font-semibold tabular-nums text-blue-700 mt-1">
              [{complexInference.conformalAffinity90[0].toFixed(2)}, {complexInference.conformalAffinity90[1].toFixed(2)}]
            </div>
          </div>
        </div>
      </div>

      {/* 4 Calibrated Confidence Pillars + Guardrail Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3">
          {pillars.map((p) => (
            <div key={p.key} className="bg-slate-50 border border-slate-200 rounded-md p-3 space-y-1.5">
              <div className="text-[11px] text-slate-500 truncate">{p.label}</div>
              <div className="text-sm font-mono font-bold tabular-nums text-slate-900">
                {p.value}%
              </div>
              <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    p.value >= 75
                      ? 'bg-emerald-600'
                      : p.value >= 55
                        ? 'bg-blue-600'
                        : 'bg-amber-500'
                  }`}
                  style={{ width: `${Math.min(100, Math.max(8, p.value))}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="lg:col-span-5 flex flex-wrap gap-2">
          {complexInference.guardrails.map((gId) => {
            const g = copy.guardrails[gId];
            const toneClass =
              g.tone === 'good'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : g.tone === 'warn'
                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : 'bg-rose-50 text-rose-800 border-rose-200';
            return (
              <div
                key={gId}
                data-testid={`guardrail-${gId}`}
                className={`text-[11px] font-medium px-2.5 py-1.5 rounded border inline-flex items-center gap-1.5 ${toneClass}`}
              >
                {g.tone === 'good' ? (
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{g.label}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Split: SHAP-Like Score Attribution (left) + Counterfactual Sensitivity (right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 pt-2 border-t border-slate-100">
        {/* Left: Score Attribution Diverging Bars */}
        <div className="xl:col-span-7 space-y-3" data-testid="xai-attribution-panel">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold text-slate-900">{copy.attributionTitle}</h3>
              <p className="text-[11px] text-slate-500 mt-0.5">{copy.attributionSubtitle}</p>
            </div>
            <span className="text-xs font-mono font-semibold tabular-nums text-slate-900">
              50.0 → {attribution.compositeScore.toFixed(1)}
            </span>
          </div>

          <div className="space-y-2.5">
            {attribution.factors.map((f) => {
              const isPos = f.contribution >= 0;
              const widthPct = Math.min(48, (Math.abs(f.contribution) / maxAbsContribution) * 48);
              return (
                <div key={f.factorId} className="grid grid-cols-12 items-center gap-2 text-xs">
                  <div className="col-span-4 min-w-0">
                    <div className="font-medium text-slate-800 truncate">
                      {copy.factors[f.factorId]}
                    </div>
                    <div className="text-[10px] font-mono text-slate-400 truncate">
                      {f.detailValue}
                    </div>
                  </div>
                  <div className="col-span-6 relative h-5 bg-slate-100 rounded overflow-hidden">
                    <div
                      className="absolute top-0 bottom-0 left-1/2 w-px bg-slate-400/70"
                      aria-hidden="true"
                    />
                    <div
                      className={`absolute top-1 bottom-1 rounded-xs ${
                        isPos ? 'bg-emerald-600' : 'bg-rose-500'
                      }`}
                      style={
                        isPos
                          ? { left: '50%', width: `${widthPct}%` }
                          : { right: '50%', width: `${widthPct}%` }
                      }
                    />
                  </div>
                  <div className="col-span-2 text-right font-mono font-semibold tabular-nums">
                    <span className={isPos ? 'text-emerald-700' : 'text-rose-700'}>
                      {isPos ? '+' : ''}
                      {f.contribution.toFixed(1)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Counterfactual Sensitivity Ranking */}
        <div className="xl:col-span-5 space-y-3" data-testid="counterfactual-sensitivity-panel">
          <div className="flex items-start gap-2">
            <SlidersHorizontal className="w-3.5 h-3.5 text-blue-700 mt-0.5 shrink-0" />
            <div>
              <h3 className="text-xs font-semibold text-slate-900">{copy.counterfactualTitle}</h3>
              <p className="text-[11px] text-slate-500 mt-0.5">{copy.counterfactualSubtitle}</p>
            </div>
          </div>

          <div className="space-y-2">
            {sensitivity.map((item) => {
              const lever = copy.levers[item.leverId];
              const isTop = item.priorityRank === 1;
              return (
                <div
                  key={item.leverId}
                  className={`rounded-md border p-3 space-y-1 text-xs ${
                    isTop
                      ? 'bg-blue-50/60 border-blue-200'
                      : 'bg-slate-50/60 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                      <span>{lever.label}</span>
                      {isTop && (
                        <span className="text-[10px] font-medium text-blue-800 bg-blue-100 border border-blue-200 px-1.5 py-0.5 rounded">
                          {copy.topBottleneckBadge}
                        </span>
                      )}
                    </div>
                    <span className="font-mono font-semibold tabular-nums text-emerald-700 shrink-0">
                      +{item.projectedScoreGain.toFixed(1)}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">{lever.action}</p>
                  <div className="text-[10px] font-mono text-slate-400">
                    {copy.projectedScorePrefix}: {evaluation.compositeScore.toFixed(1)} →{' '}
                    <span className="text-slate-700 font-semibold">
                      {item.projectedNewScore.toFixed(1)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
