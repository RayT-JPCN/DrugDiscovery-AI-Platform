import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  FlaskConical,
  Plus,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { localizeCandidateName } from '../i18n/localizedDatasets';
import {
  generateMoaGuidedAnalogs,
  type MoaOptimizationReport,
  type OptimizedAnalogCandidate,
} from '../scientific/moaLeadOptimizer';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';

interface MoaLeadOptimizerCardProps {
  evaluations: CandidateEvaluation[];
  target: ProteinTarget;
  onAddCandidate?: (name: string, smiles: string) => void;
}

export const MoaLeadOptimizerCard: React.FC<MoaLeadOptimizerCardProps> = ({
  evaluations,
  target,
  onAddCandidate,
}) => {
  const { locale } = useI18n();

  // Default to the first mechanism-vetoed or caution candidate so researchers can repair a clinical failure immediately
  const defaultParentId = useMemo(() => {
    const veto = evaluations.find((e) => e.mechanismProfile?.verdict === 'LIABILITY_VETO');
    if (veto) return veto.moleculeId;
    const caution = evaluations.find((e) => e.mechanismProfile?.verdict === 'MODERATE');
    if (caution) return caution.moleculeId;
    return evaluations[0]?.moleculeId ?? '';
  }, [evaluations]);

  const [selectedParentId, setSelectedParentId] = useState<string>(defaultParentId);
  const [report, setReport] = useState<MoaOptimizationReport | null>(null);
  const [addedIds, setAddedIds] = useState<Set<string>>(new Set());

  const effectiveParent = useMemo(() => {
    return (
      evaluations.find((e) => e.moleculeId === selectedParentId) ??
      evaluations.find((e) => e.moleculeId === defaultParentId) ??
      evaluations[0] ??
      null
    );
  }, [evaluations, selectedParentId, defaultParentId]);

  const existingSmilesSet = useMemo(
    () => new Set(evaluations.map((e) => e.smiles.trim())),
    [evaluations]
  );

  // Keep report synchronized with active target (clear stale report if target switched)
  const activeReport =
    report && report.targetId === target.targetId ? report : null;

  if (!effectiveParent) return null;

  const handleRunOptimization = () => {
    const generated = generateMoaGuidedAnalogs(effectiveParent, target);
    setReport(generated);
  };

  const handleAddSingle = (analog: OptimizedAnalogCandidate) => {
    if (!onAddCandidate) return;
    const displayName = locale === 'en' ? analog.nameEn : analog.nameZh;
    onAddCandidate(displayName, analog.smiles);
    setAddedIds((prev) => new Set(prev).add(analog.id));
  };

  const handleAddTop3 = () => {
    if (!onAddCandidate || !activeReport) return;
    const nextAdded = new Set(addedIds);
    for (const analog of activeReport.analogs.slice(0, 3)) {
      if (!existingSmilesSet.has(analog.smiles.trim()) && !nextAdded.has(analog.id)) {
        const displayName = locale === 'en' ? analog.nameEn : analog.nameZh;
        onAddCandidate(displayName, analog.smiles);
        nextAdded.add(analog.id);
      }
    }
    setAddedIds(nextAdded);
  };

  const parentVerdict = effectiveParent.mechanismProfile?.verdict ?? 'OPTIMAL';
  const parentMoa = effectiveParent.mechanismProfile?.moaScore ?? 50;

  return (
    <section
      data-testid="moa-lead-optimizer-card"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Wand2 className="w-4 h-4 text-blue-700 shrink-0" />
            <h2 className="text-base font-semibold text-slate-900">
              {locale === 'en'
                ? `MoA-Guided Lead Optimizer (${target.symbol})`
                : locale === 'ja'
                  ? `作用機序主導・ワンクリック分子改構オプティマイザ（${target.symbol}）`
                  : `机制驱动的一键定向分子改构器（${target.symbol}）`}
            </h2>
          </div>
          <p className="text-xs text-slate-500 max-w-3xl">
            {locale === 'en'
              ? 'Select a mechanism-vetoed or suboptimal molecule to generate bioisosteric analogs targeting the clinical mechanism bottleneck, with Before-vs-After ESOL/Tox21/MoA comparison.'
              : '针对被临床机制否决（如低糖过激芳基砜、EGFR 野生型毒性、TZD 心衰风险或 PAINS 警示）或成药性受限的分子，定向生成 6 个生物电子等排改构体并实时评估前后对比，一键回流候选池。'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            aria-label={locale === 'en' ? 'Select parent molecule to optimize' : '选择待改构母核分子'}
            data-testid="moa-optimizer-parent-select"
            value={effectiveParent.moleculeId}
            onChange={(e) => {
              setSelectedParentId(e.target.value);
              setReport(null);
            }}
            className="h-9 px-2.5 text-xs bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:border-blue-600 max-w-[240px]"
          >
            {evaluations.slice(0, 40).map((ev) => {
              const v = ev.mechanismProfile?.verdict;
              const tag =
                v === 'LIABILITY_VETO'
                  ? ' [VETO]'
                  : v === 'MODERATE'
                    ? ' [WARN]'
                    : '';
              return (
                <option key={ev.moleculeId} value={ev.moleculeId}>
                  #{ev.rank} {localizeCandidateName(ev.moleculeId, ev.name, locale)}
                  {tag}
                </option>
              );
            })}
          </select>

          <button
            type="button"
            data-testid="run-moa-optimizer-btn"
            onClick={handleRunOptimization}
            className="h-9 px-3.5 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              {locale === 'en' ? 'Run MoA Lead Repair' : '一键定向改构优化'}
            </span>
          </button>
        </div>
      </div>

      {/* Parent Molecule Quick Status Strip */}
      <div className="bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <span className="text-slate-500">{locale === 'en' ? 'Parent:' : '待改构母核:'}</span>
          <span className="font-semibold text-slate-900">
            {localizeCandidateName(effectiveParent.moleculeId, effectiveParent.name, locale)}
          </span>
          <span
            className={`text-[11px] font-mono px-1.5 py-0.5 rounded border ${
                parentVerdict === 'LIABILITY_VETO'
                  ? 'bg-rose-50 text-rose-700 border-rose-200 font-semibold'
                  : parentVerdict === 'MODERATE'
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
            }`}
          >
            {parentVerdict} · MoA {parentMoa}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums text-[11px] text-slate-600">
          <span>Score {effectiveParent.compositeScore.toFixed(1)}</span>
          <span>LogS {effectiveParent.esol.logS.toFixed(2)}</span>
          <span>Tox21 {(effectiveParent.tox21.overallRiskScore * 100).toFixed(0)}%</span>
          {effectiveParent.mechanismProfile?.gckKinetics && (
            <span className="text-rose-700 font-semibold">
              4mM Fold {effectiveParent.mechanismProfile.gckKinetics.foldOverWtAt4mM.toFixed(2)}×
            </span>
          )}
        </div>
      </div>

      {/* Generated Analogs & Before vs After Results */}
      {activeReport && (
        <div data-testid="moa-optimizer-results" className="space-y-4">
          {/* Diagnosis + Best Analog Before-vs-After KPI Strip */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-5 bg-blue-50/60 border border-blue-200 rounded-lg p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-blue-800">
                  {locale === 'en' ? 'Clinical Mechanism Bottleneck Diagnosis' : '临床机制瓶颈诊断'}
                </div>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white border border-blue-200 text-blue-800">
                  {locale === 'en'
                    ? `${activeReport.scannedSitesCount} sites scanned`
                    : `实算扫描 ${activeReport.scannedSitesCount} 位点`}
                </span>
              </div>
              <div className="text-xs font-semibold text-slate-900">
                {locale === 'en' ? activeReport.bottleneckTitleEn : activeReport.bottleneckTitleZh}
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                {locale === 'en' ? activeReport.bottleneckDetailEn : activeReport.bottleneckDetailZh}
              </p>
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">
                  {locale === 'en'
                    ? `Positive Gain: ${activeReport.positiveGainCount}`
                    : `正向增益: ${activeReport.positiveGainCount}`}
                </span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-sky-50 border border-sky-200 text-sky-800">
                  {locale === 'en'
                    ? `Pareto Trade-off: ${activeReport.paretoTradeoffCount}`
                    : `帕累托权衡: ${activeReport.paretoTradeoffCount}`}
                </span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700">
                  {locale === 'en'
                    ? `Parent-Derived: ${activeReport.parentDerivedCount}/${activeReport.analogs.length}`
                    : `母核衍生: ${activeReport.parentDerivedCount}/${activeReport.analogs.length}`}
                </span>
              </div>
            </div>

            {activeReport.bestAnalog && (
              <div className="lg:col-span-7 bg-emerald-50/50 border border-emerald-200 rounded-lg p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-emerald-950 flex items-center gap-1.5">
                    <FlaskConical className="w-3.5 h-3.5 text-emerald-700" />
                    <span>
                      {locale === 'en' ? 'Top Analog Before vs After' : '最优改构体前后对比'}
                    </span>
                    <span className="font-mono text-[11px] text-emerald-800">
                      ({locale === 'en' ? activeReport.bestAnalog.nameEn : activeReport.bestAnalog.nameZh})
                    </span>
                  </div>
                  {onAddCandidate && (
                    <button
                      type="button"
                      data-testid="optimizer-add-top3-btn"
                      onClick={handleAddTop3}
                      className="px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>{locale === 'en' ? 'Add Top 3 to Pool' : '批量加入最优 3 个'}</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div className="bg-white border border-emerald-100 rounded p-2">
                    <div className="text-[10px] text-slate-500">Composite Score</div>
                    <div className="font-mono font-bold tabular-nums text-slate-900 mt-0.5 flex items-center gap-1">
                      <span className="text-slate-400">
                        {activeReport.parentEvaluation.compositeScore.toFixed(1)}
                      </span>
                      <ArrowRight className="w-3 h-3 text-slate-400" />
                      <span className="text-emerald-700">
                        {activeReport.bestAnalog.evaluation.compositeScore.toFixed(1)}
                      </span>
                    </div>
                    <div className="text-[10px] font-mono text-emerald-700">
                      {activeReport.bestAnalog.deltaCompositeScore >= 0 ? '+' : ''}
                      {activeReport.bestAnalog.deltaCompositeScore.toFixed(1)} pts
                    </div>
                  </div>
                  <div className="bg-white border border-emerald-100 rounded p-2">
                    <div className="text-[10px] text-slate-500">MoA Score</div>
                    <div className="font-mono font-bold tabular-nums text-slate-900 mt-0.5 flex items-center gap-1">
                      <span className="text-slate-400">{parentMoa}</span>
                      <ArrowRight className="w-3 h-3 text-slate-400" />
                      <span className="text-emerald-700">
                        {activeReport.bestAnalog.evaluation.mechanismProfile?.moaScore ?? 50}
                      </span>
                    </div>
                    <div className="text-[10px] font-mono text-emerald-700">
                      {activeReport.bestAnalog.deltaMoaScore >= 0 ? '+' : ''}
                      {activeReport.bestAnalog.deltaMoaScore.toFixed(0)} MoA
                    </div>
                  </div>
                  <div className="bg-white border border-emerald-100 rounded p-2">
                    <div className="text-[10px] text-slate-500">ESOL LogS</div>
                    <div className="font-mono font-bold tabular-nums text-slate-900 mt-0.5 flex items-center gap-1">
                      <span className="text-slate-400">
                        {activeReport.parentEvaluation.esol.logS.toFixed(2)}
                      </span>
                      <ArrowRight className="w-3 h-3 text-slate-400" />
                      <span className="text-blue-700">
                        {activeReport.bestAnalog.evaluation.esol.logS.toFixed(2)}
                      </span>
                    </div>
                    <div className="text-[10px] font-mono text-slate-600">
                      Δ {activeReport.bestAnalog.deltaLogS >= 0 ? '+' : ''}
                      {activeReport.bestAnalog.deltaLogS.toFixed(2)}
                    </div>
                  </div>
                  <div className="bg-white border border-emerald-100 rounded p-2">
                    <div className="text-[10px] text-slate-500">
                      {activeReport.bestAnalog.evaluation.mechanismProfile?.gckKinetics
                        ? '4 mM Activation'
                        : 'Tox21 Risk'}
                    </div>
                    {activeReport.bestAnalog.evaluation.mechanismProfile?.gckKinetics &&
                    activeReport.parentEvaluation.mechanismProfile?.gckKinetics ? (
                      <>
                        <div className="font-mono font-bold tabular-nums text-slate-900 mt-0.5 flex items-center gap-1">
                          <span className="text-rose-600">
                            {activeReport.parentEvaluation.mechanismProfile.gckKinetics.foldOverWtAt4mM.toFixed(
                              1
                            )}
                            ×
                          </span>
                          <ArrowRight className="w-3 h-3 text-slate-400" />
                          <span className="text-emerald-700">
                            {activeReport.bestAnalog.evaluation.mechanismProfile.gckKinetics.foldOverWtAt4mM.toFixed(
                              2
                            )}
                            ×
                          </span>
                        </div>
                        <div className="text-[10px] font-mono text-emerald-700">
                          Hill nH {activeReport.bestAnalog.evaluation.mechanismProfile.gckKinetics.hillN.toFixed(2)}
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="font-mono font-bold tabular-nums text-slate-900 mt-0.5 flex items-center gap-1">
                          <span className="text-slate-400">
                            {(activeReport.parentEvaluation.tox21.overallRiskScore * 100).toFixed(0)}%
                          </span>
                          <ArrowRight className="w-3 h-3 text-slate-400" />
                          <span className="text-emerald-700">
                            {(activeReport.bestAnalog.evaluation.tox21.overallRiskScore * 100).toFixed(0)}%
                          </span>
                        </div>
                        <div className="text-[10px] font-mono text-slate-600">
                          Δ {(activeReport.bestAnalog.deltaToxRisk * 100).toFixed(1)}%
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Ranked Analogs Comparison Table */}
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500">
                  <th className="py-2 px-3">{locale === 'en' ? 'Analog & Strategy' : '定向改构分子与策略'}</th>
                  <th className="py-2 px-2.5 text-right">{locale === 'en' ? 'Score (Δ)' : '综合评分 (Δ)'}</th>
                  <th className="py-2 px-2.5 text-right">{locale === 'en' ? 'MoA (Δ)' : '机制分 (Δ)'}</th>
                  <th className="py-2 px-2.5 text-right">LogS</th>
                  <th className="py-2 px-2.5">{locale === 'en' ? 'MoA Status' : '机制判据'}</th>
                  <th className="py-2 px-3 text-right">{locale === 'en' ? 'Action' : '操作'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {activeReport.analogs.map((analog, idx) => {
                  const alreadyInPool =
                    existingSmilesSet.has(analog.smiles.trim()) || addedIds.has(analog.id);
                  return (
                    <tr key={analog.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 max-w-[340px]">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-slate-900">
                            {locale === 'en' ? analog.nameEn : analog.nameZh}
                          </span>
                          <span
                            className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                              analog.paretoTier === 'POSITIVE_GAIN'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200 font-semibold'
                                : analog.paretoTier === 'PARETO_TRADEOFF'
                                  ? 'bg-sky-50 text-sky-800 border-sky-200'
                                  : 'bg-slate-50 text-slate-600 border-slate-200'
                            }`}
                          >
                            {locale === 'en' ? analog.paretoLabelEn : analog.paretoLabelZh}
                          </span>
                          {analog.isParentDerived && (
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200">
                              {locale === 'en' ? 'Parent-Core' : '母核保真'}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-blue-700 font-medium mt-0.5">
                          {locale === 'en' ? analog.strategyEn : analog.strategyZh}
                        </div>
                        <div className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                          {locale === 'en' ? analog.editSummaryEn : analog.editSummaryZh}
                        </div>
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                        <span className="font-semibold text-slate-900">
                          {analog.evaluation.compositeScore.toFixed(1)}
                        </span>
                        <span
                          className={`ml-1 text-[11px] ${
                            analog.deltaCompositeScore >= 0 ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          ({analog.deltaCompositeScore >= 0 ? '+' : ''}
                          {analog.deltaCompositeScore.toFixed(1)})
                        </span>
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                        <span className="font-semibold text-slate-900">
                          {analog.evaluation.mechanismProfile?.moaScore ?? 50}
                        </span>
                        <span
                          className={`ml-1 text-[11px] ${
                            analog.deltaMoaScore >= 0 ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          ({analog.deltaMoaScore >= 0 ? '+' : ''}
                          {analog.deltaMoaScore.toFixed(0)})
                        </span>
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {analog.evaluation.esol.logS.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-2.5 whitespace-nowrap">
                        <span
                          className={`inline-block text-[10.5px] font-medium px-2 py-0.5 rounded border ${
                            analog.moaRepaired
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-slate-50 text-slate-700 border-slate-200'
                          }`}
                        >
                          {locale === 'en'
                            ? analog.mechanismStatusLabelEn
                            : analog.mechanismStatusLabelZh}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        {onAddCandidate && (
                          <button
                            type="button"
                            data-testid={`optimizer-add-analog-btn-${idx}`}
                            disabled={alreadyInPool}
                            onClick={() => handleAddSingle(analog)}
                            className={`px-2.5 py-1 rounded text-[11px] font-medium inline-flex items-center gap-1 border transition-colors ${
                              alreadyInPool
                                ? 'bg-slate-50 text-slate-400 border-slate-200 cursor-default'
                                : 'bg-blue-50 hover:bg-blue-100 text-blue-800 border-blue-200 cursor-pointer'
                            }`}
                          >
                            {alreadyInPool ? (
                              <>
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                <span>{locale === 'en' ? 'Added' : '已加入'}</span>
                              </>
                            ) : (
                              <>
                                <Plus className="w-3 h-3" />
                                <span>{locale === 'en' ? 'Add to Pool' : '加入候选池'}</span>
                              </>
                            )}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};
