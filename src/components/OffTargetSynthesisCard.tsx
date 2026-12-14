import React, { useMemo } from 'react';
import { FlaskConical, ShieldAlert, ShieldCheck, Wrench } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V113_COPY } from '../i18n/v113Translations';
import {
  computeOffTargetSafetyPanel,
  computeSynthesisFeasibility,
  type OffTargetSafetyPanelResult,
  type SynthesisFeasibilityResult,
} from '../scientific/discoveryEngine';
import type { CandidateEvaluation } from '../scientific/types';

interface OffTargetSynthesisCardProps {
  evaluation: CandidateEvaluation;
  moleculeDisplayName: string;
  precomputedOffTarget?: OffTargetSafetyPanelResult;
  precomputedSynthesis?: SynthesisFeasibilityResult;
}

export const OffTargetSynthesisCard: React.FC<OffTargetSynthesisCardProps> = ({
  evaluation,
  moleculeDisplayName,
  precomputedOffTarget,
  precomputedSynthesis,
}) => {
  const { locale } = useI18n();
  const copy = V113_COPY[locale].safetyAndSynth;

  const offTarget = useMemo(
    () =>
      precomputedOffTarget ??
      computeOffTargetSafetyPanel(evaluation.smiles, evaluation.descriptors, evaluation.tox21),
    [precomputedOffTarget, evaluation.smiles, evaluation.descriptors, evaluation.tox21]
  );

  const synthesis = useMemo(
    () =>
      precomputedSynthesis ??
      computeSynthesisFeasibility(evaluation.smiles, evaluation.descriptors),
    [precomputedSynthesis, evaluation.smiles, evaluation.descriptors]
  );

  const verdictBadgeClass =
    offTarget.panelVerdict === 'PASS'
      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
      : offTarget.panelVerdict === 'WATCH'
        ? 'bg-amber-50 text-amber-800 border-amber-200'
        : 'bg-rose-50 text-rose-800 border-rose-200';

  const verdictLabel =
    offTarget.panelVerdict === 'PASS'
      ? copy.panelPass
      : offTarget.panelVerdict === 'WATCH'
        ? copy.panelWatch
        : copy.panelAlert;

  return (
    <section
      data-testid="offtarget-synthesis-card"
      aria-label={copy.title}
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-teal-700" />
            <h2 className="text-base font-semibold text-slate-900">{copy.title}</h2>
            <span className="text-xs font-mono text-slate-500">· {moleculeDisplayName}</span>
          </div>
          <p className="text-xs text-slate-500">{copy.subtitle}</p>
        </div>
        <span
          data-testid="offtarget-panel-verdict"
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-semibold shrink-0 ${verdictBadgeClass}`}
        >
          {offTarget.panelVerdict === 'PASS' ? (
            <ShieldCheck className="w-3.5 h-3.5" />
          ) : (
            <ShieldAlert className="w-3.5 h-3.5" />
          )}
          {verdictLabel} ({offTarget.cleanTargetsCount}/8 {copy.cleanRatioSuffix})
        </span>
      </div>

      {/* Main Split: Left SafetyScreen-8 Table | Right Retrosynthesis & Building Blocks */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left: Off-Target SafetyScreen-8 */}
        <div className="xl:col-span-7 space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
            <ShieldAlert className="w-3.5 h-3.5 text-indigo-600" />
            <span>{copy.panelTitle}</span>
          </div>
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table
              data-testid="offtarget-safety-table"
              className="w-full text-left border-collapse text-xs"
            >
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="py-2 px-3">{copy.colTarget}</th>
                  <th className="py-2 px-3">{copy.colOrgan}</th>
                  <th className="py-2 px-3 text-right">{copy.colIc50}</th>
                  <th className="py-2 px-3 text-center">{copy.colRisk}</th>
                  <th className="py-2 px-3">{copy.colDriver}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {offTarget.hits.map((hit) => {
                  const pillClass =
                    hit.riskBand === 'LOW'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : hit.riskBand === 'MODERATE'
                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                        : 'bg-rose-50 text-rose-800 border-rose-200';
                  return (
                    <tr key={hit.targetCode} className="hover:bg-slate-50/70">
                      <td className="py-2 px-3 whitespace-nowrap">
                        <div className="font-mono font-semibold text-slate-900">{hit.targetCode}</div>
                        <div className="text-[10px] text-slate-500">{hit.targetName}</div>
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap text-slate-700">{hit.organSystem}</td>
                      <td className="py-2 px-3 whitespace-nowrap text-right font-mono tabular-nums font-semibold text-slate-900">
                        {hit.predictedIc50uM.toFixed(2)}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap text-center">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded border text-[10px] font-semibold font-mono ${pillClass}`}
                        >
                          {hit.riskBand} ({hit.riskScore})
                        </span>
                      </td>
                      <td className="py-2 px-3 text-[11px] text-slate-600">{hit.structuralDriver}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: Retrosynthetic Feasibility & Building Blocks */}
        <div className="xl:col-span-5 space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
            <Wrench className="w-3.5 h-3.5 text-teal-600" />
            <span>{copy.synthTitle}</span>
          </div>

          {/* 4 Compact Synthesis KPI Tiles */}
          <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-2 gap-2.5">
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
              <div className="text-[11px] text-slate-500">{copy.stepsLabel}</div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                {synthesis.stepCount} steps
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
              <div className="text-[11px] text-slate-500">{copy.yieldLabel}</div>
              <div className="text-lg font-bold font-mono tabular-nums text-teal-700 mt-0.5">
                ~{synthesis.overallYieldPct}%
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
              <div className="text-[11px] text-slate-500">{copy.costLabel}</div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                ${synthesis.estimatedCostPerGramUsd}
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
              <div className="text-[11px] text-slate-500">{copy.saLabel}</div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                {synthesis.saScore.toFixed(2)} / 10
              </div>
            </div>
          </div>

          {/* Commercial Building Blocks */}
          <div className="bg-slate-50/70 border border-slate-200 rounded-lg p-3 space-y-2">
            <div className="text-[11px] font-semibold text-slate-700">{copy.blocksTitle}</div>
            <div className="flex flex-wrap gap-1.5">
              {synthesis.buildingBlocks.map((bb, idx) => (
                <span
                  key={idx}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-medium ${
                    bb.availability === 'In-Stock'
                      ? 'bg-white border-emerald-200 text-emerald-800'
                      : 'bg-amber-50 border-amber-200 text-amber-800'
                  }`}
                >
                  <span>{bb.name}</span>
                  <span className="text-[10px] opacity-80">
                    · {bb.availability === 'In-Stock' ? copy.inStockBadge : copy.customBadge}
                  </span>
                </span>
              ))}
            </div>
          </div>

          {/* Step-by-Step Retrosynthetic Route */}
          <div className="border border-slate-200 rounded-lg p-3 space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700">
              <FlaskConical className="w-3.5 h-3.5 text-teal-600" />
              <span>{copy.routeTitle}</span>
            </div>
            <ol className="space-y-2">
              {synthesis.steps.map((st) => (
                <li
                  key={st.stepNumber}
                  className="text-xs border-l-2 border-teal-500 pl-2.5 py-0.5 space-y-0.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">
                      {st.stepNumber}. {st.reactionType}
                    </span>
                    <span className="font-mono text-[11px] text-teal-700 font-semibold tabular-nums shrink-0">
                      {st.estimatedYieldPct}%
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-600">{st.reagents}</div>
                  <div className="text-[11px] text-slate-500">{st.riskNote}</div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
};
