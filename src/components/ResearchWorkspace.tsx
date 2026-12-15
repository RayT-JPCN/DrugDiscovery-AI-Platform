import React, { useState } from 'react';
import { ArrowRight, Plus, Save, Trash2 } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { ADVANCED_TRANSLATIONS } from '../i18n/advancedTranslations';
import { BatchImportPanel } from './BatchImportPanel';
import { LiveBiomedLookup } from './LiveBiomedLookup';
import { VhtsFunnelCard } from './VhtsFunnelCard';
import {
  getLocalizedTarget,
  getLocalizedTargets,
  localizeCandidateName,
} from '../i18n/localizedDatasets';
import {
  translateAgentStatus,
  translateExecutionMode,
  translatePriorityTier,
  translateRiskLevel,
} from '../i18n/translations';
import type {
  CandidateInputItem,
  NavigationTab,
  ProteinTarget,
  ResearchProjectRun,
  ResearchTaskFlags,
} from '../scientific/types';

interface ResearchWorkspaceProps {
  selectedTarget: ProteinTarget;
  customTargets: ProteinTarget[];
  onChangeTarget: (targetId: string) => void;
  onLoadLiveTarget: (target: ProteinTarget) => void;
  candidates: CandidateInputItem[];
  onAddCandidate: (name: string, smiles: string) => string | null;
  onBatchImportCandidates: (items: CandidateInputItem[]) => void;
  onRemoveCandidate: (id: string) => void;
  researchGoal: string;
  onChangeResearchGoal: (goal: string) => void;
  tasks: ResearchTaskFlags;
  onToggleTask: (key: keyof ResearchTaskFlags) => void;
  onRunWorkflow: () => void;
  isRunning: boolean;
  onSaveRun: () => Promise<void>;
  isSavingRun: boolean;
  saveFeedback: string | null;
  currentRun: ResearchProjectRun;
  onNavigateTab: (tab: NavigationTab) => void;
  onInspectMolecule: (smiles: string, name: string) => void;
  onPinMolecule?: (item: {
    name: string;
    smiles: string;
    sourceLabel: string;
    targetSymbol: string;
  }) => void;
  pinnedSmilesSet?: Set<string>;
}

export const ResearchWorkspace: React.FC<ResearchWorkspaceProps> = ({
  selectedTarget,
  customTargets,
  onChangeTarget,
  onLoadLiveTarget,
  candidates,
  onAddCandidate,
  onBatchImportCandidates,
  onRemoveCandidate,
  researchGoal,
  onChangeResearchGoal,
  tasks,
  onToggleTask,
  onRunWorkflow,
  isRunning,
  onSaveRun,
  isSavingRun,
  saveFeedback,
  currentRun,
  onNavigateTab,
  onInspectMolecule,
  onPinMolecule,
  pinnedSmilesSet,
}) => {
  const { locale, t } = useI18n();
  const adv = ADVANCED_TRANSLATIONS[locale];
  const [newName, setNewName] = useState('');
  const [newSmiles, setNewSmiles] = useState('');
  const [addError, setAddError] = useState<string | null>(null);
  const [showFullSeq, setShowFullSeq] = useState(false);

  const localizedTargets = getLocalizedTargets(locale);
  const allDropdownTargets = [...localizedTargets, ...customTargets];
  const locTarget = getLocalizedTarget(selectedTarget, locale);

  const taskLabels: { key: keyof ResearchTaskFlags; label: string; engine: string }[] = [
    { key: 'molecularProperties', label: t.workspace.tasks.molecularProperties, engine: 'RDKit Engine' },
    { key: 'esolSolubility', label: t.workspace.tasks.esolSolubility, engine: 'Random Forest' },
    { key: 'tox21Screening', label: t.workspace.tasks.tox21Screening, engine: 'GraphConv GNN' },
    { key: 'admetPrediction', label: t.workspace.tasks.admetPrediction, engine: 'BOILED-Egg' },
    { key: 'literatureReview', label: t.workspace.tasks.literatureReview, engine: 'PubMed / ChEMBL' },
    { key: 'candidatePrioritization', label: t.workspace.tasks.candidatePrioritization, engine: 'Evaluation Agent' },
  ];

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const err = onAddCandidate(newName.trim(), newSmiles.trim());
    if (err) {
      setAddError(err);
      return;
    }
    setAddError(null);
    setNewName('');
    setNewSmiles('');
  };

  return (
    <div className="space-y-6">
      {/* Workspace Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1.5 max-w-3xl">
          <p className="text-xs font-medium text-slate-500">
            {t.workspace.kickerPrefix}{' '}
            <span className="font-mono text-slate-700">{currentRun.researchId}</span>{' '}
            {t.workspace.kickerSuffix}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {t.workspace.title}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            {t.workspace.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 shrink-0">
          <div>
            <div className="text-slate-400">{t.workspace.currentTarget}</div>
            <div className="font-mono font-semibold text-sm text-slate-900">
              {locTarget.symbol}
            </div>
          </div>
          <div className="h-7 w-px bg-slate-200" aria-hidden="true" />
          <div>
            <div className="text-slate-400">{t.workspace.candidateCount}</div>
            <div className="font-mono font-semibold text-sm tabular-nums text-slate-900">
              {candidates.length} {t.workspace.candidateUnit}
            </div>
          </div>
          <div className="h-7 w-px bg-slate-200" aria-hidden="true" />
          <div>
            <div className="text-slate-400">{t.workspace.paperCount}</div>
            <div className="font-mono font-semibold text-sm tabular-nums text-slate-900">
              {currentRun.retrievedDocuments.length} {t.workspace.paperUnit}
            </div>
          </div>
          <button
            type="button"
            data-testid="workspace-save-run-btn"
            onClick={onSaveRun}
            disabled={isSavingRun}
            className="h-9 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md transition-colors cursor-pointer whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5 text-blue-700" />
            <span>{isSavingRun ? adv.auth.savingRunBtn : adv.auth.saveRunBtn}</span>
          </button>
        </div>
      </div>

      {saveFeedback && (
        <div
          role="status"
          className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md px-3.5 py-2 flex items-center justify-between gap-3"
        >
          <span>● {saveFeedback}</span>
          <button
            type="button"
            onClick={() => onNavigateTab('history')}
            className="text-blue-700 hover:underline cursor-pointer whitespace-nowrap"
          >
            {adv.nav.history} →
          </button>
        </div>
      )}

      {/* Asymmetric Split Scientific Console */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Control & Parameter Column */}
        <section
          aria-label={t.workspace.configAria}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-lg divide-y divide-slate-200"
        >
          {/* Step 1: Target Selection */}
          <div className="p-5 space-y-3">
            <div className="flex items-baseline justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                {t.workspace.sec01Title}
              </h2>
              <span className="text-xs font-mono text-slate-500">
                UniProt {locTarget.uniprotId}
              </span>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="target-select"
                className="block text-xs font-medium text-slate-700"
              >
                {t.workspace.selectTargetLabel}
              </label>
              <select
                id="target-select"
                value={locTarget.targetId}
                onChange={(e) => onChangeTarget(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
              >
                {allDropdownTargets.map((item) => (
                  <option key={item.targetId} value={item.targetId}>
                    {item.symbol} — {item.diseaseArea}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="research-goal-input"
                className="block text-xs font-medium text-slate-700"
              >
                {t.workspace.researchGoalLabel}
              </label>
              <textarea
                id="research-goal-input"
                rows={2}
                value={researchGoal}
                onChange={(e) => onChangeResearchGoal(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 resize-none"
                placeholder={t.workspace.researchGoalPlaceholder}
              />
            </div>
          </div>

          {/* Step 2: Candidate Molecules Batch */}
          <div className="p-5 space-y-3">
            <div className="flex items-baseline justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                {t.workspace.sec02Title}
              </h2>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {candidates.length} / 20
              </span>
            </div>

            <ul className="divide-y divide-slate-100 border border-slate-200 rounded-md overflow-hidden">
              {candidates.map((c) => {
                const displayName = localizeCandidateName(c.id, c.name, locale);
                return (
                  <li
                    key={c.id}
                    className="px-3 py-2.5 flex items-center justify-between gap-3 bg-white hover:bg-slate-50 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onInspectMolecule(c.smiles, displayName)}
                          className="text-xs font-semibold text-slate-900 hover:text-blue-700 truncate cursor-pointer text-left"
                          title={t.workspace.inspectTooltip}
                        >
                          {displayName}
                        </button>
                        <span className="text-[11px] font-mono text-slate-400 shrink-0">
                          {c.id}
                        </span>
                      </div>
                      <p className="text-[11px] font-mono text-slate-500 truncate mt-0.5">
                        {c.smiles}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveCandidate(c.id)}
                      disabled={candidates.length <= 1}
                      aria-label={`${t.workspace.removeCandidatePrefix} ${displayName}`}
                      className="p-1.5 text-slate-400 hover:text-rose-600 disabled:opacity-30 rounded cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>

            <form onSubmit={handleAdd} className="space-y-2 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <div className="sm:col-span-5">
                  <label htmlFor="new-mol-name" className="sr-only">
                    {t.workspace.molNameSr}
                  </label>
                  <input
                    id="new-mol-name"
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder={t.workspace.molNamePlaceholder}
                    className="w-full h-9 px-2.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div className="sm:col-span-7">
                  <label htmlFor="new-mol-smiles" className="sr-only">
                    {t.workspace.smilesSr}
                  </label>
                  <input
                    id="new-mol-smiles"
                    type="text"
                    value={newSmiles}
                    onChange={(e) => setNewSmiles(e.target.value)}
                    placeholder={t.workspace.smilesPlaceholder}
                    className="w-full h-9 px-2.5 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>
              {addError && (
                <p role="alert" className="text-xs text-rose-600">
                  ✖ {addError}
                </p>
              )}
              <button
                type="submit"
                className="w-full h-9 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-300 rounded-md transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t.workspace.addCandidateBtn}</span>
              </button>
            </form>

            <div className="pt-1 space-y-2.5">
              <BatchImportPanel
                existingCandidates={candidates}
                onImportCandidates={onBatchImportCandidates}
              />
              <LiveBiomedLookup
                onAddCandidate={onAddCandidate}
                onInspectMolecule={onInspectMolecule}
                onLoadLiveTarget={onLoadLiveTarget}
              />
            </div>
          </div>

          {/* Step 3: Task Selection & Execute */}
          <div className="p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">
              {t.workspace.sec03Title}
            </h2>
            <div className="space-y-2">
              {taskLabels.map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between gap-2 text-xs text-slate-700 cursor-pointer py-0.5"
                >
                  <span className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={tasks[item.key]}
                      onChange={() => onToggleTask(item.key)}
                      className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                    />
                    <span>{item.label}</span>
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">
                    {item.engine}
                  </span>
                </label>
              ))}
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={onRunWorkflow}
                disabled={isRunning}
                className="w-full h-10 px-4 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 rounded-md transition-colors cursor-pointer"
              >
                {isRunning ? t.workspace.runningWorkflowBtn : t.workspace.runWorkflowBtn}
              </button>
              <p className="mt-2 text-[11px] text-slate-500 leading-relaxed">
                {t.workspace.scopeNotice}
              </p>
            </div>
          </div>
        </section>

        {/* Right Main Stage */}
        <div className="lg:col-span-7 space-y-6">
          {/* Protein Analysis Service Card */}
          <section
            aria-label={t.workspace.targetCardAria}
            className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {locTarget.symbol} — {locTarget.name}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  {locTarget.diseaseArea} · {locTarget.pathway}
                </p>
              </div>
              <span className="text-xs font-mono text-slate-600">
                {locTarget.structureSource} · PDB {locTarget.pdbId}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <div className="text-[11px] text-slate-500">UniProt ID</div>
                <div className="text-sm font-mono font-semibold text-slate-900 mt-0.5">
                  {locTarget.uniprotId}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">{t.workspace.resolutionLabel}</div>
                <div className="text-sm font-mono font-semibold tabular-nums text-slate-900 mt-0.5">
                  {locTarget.resolutionAngstrom ? `${locTarget.resolutionAngstrom} Å` : t.workspace.predictedModel}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">AlphaFold pLDDT</div>
                <div className="text-sm font-mono font-semibold tabular-nums text-slate-900 mt-0.5">
                  {locTarget.pLddtScore}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">{t.workspace.seqLengthLabel}</div>
                <div className="text-sm font-mono font-semibold tabular-nums text-slate-900 mt-0.5">
                  {locTarget.sequenceLength} aa
                </div>
              </div>
            </div>

            <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-md p-3 space-y-1.5">
              <div>
                <span className="font-semibold text-slate-800">{t.workspace.bindingPocketLabel}</span>
                <span>{locTarget.bindingPocketNote}</span>
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-800">{t.workspace.fastaLabel}</span>
                  <button
                    type="button"
                    onClick={() => setShowFullSeq((v) => !v)}
                    className="text-blue-700 hover:underline cursor-pointer"
                  >
                    {showFullSeq ? t.workspace.collapseSeq : t.workspace.expandSeq}
                  </button>
                </div>
                <p className="font-mono text-[11px] text-slate-600 break-all mt-1 leading-relaxed">
                  {showFullSeq
                    ? locTarget.sequencePreview
                    : `${locTarget.sequencePreview.slice(0, 144)}...`}
                </p>
              </div>
            </div>
          </section>

          {/* Multi-Agent Execution Trace */}
          <section
            aria-label={t.workspace.agentTraceAria}
            className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {t.workspace.agentTraceTitle}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t.workspace.agentTraceSubtitle}
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {t.workspace.totalDuration}{' '}
                {currentRun.agentLogs.reduce((sum, l) => sum + l.durationMs, 0)} ms
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-medium text-slate-500">
                    <th className="py-2 pr-3">{t.workspace.colAgentRole}</th>
                    <th className="py-2 px-3">{t.workspace.colMode}</th>
                    <th className="py-2 px-3">{t.workspace.colTool}</th>
                    <th className="py-2 px-3">{t.workspace.colOutput}</th>
                    <th className="py-2 pl-3 text-right">{t.workspace.colStatusDuration}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {currentRun.agentLogs.map((log) => (
                    <tr key={log.executionId} className="hover:bg-slate-50/80">
                      <td className="py-2.5 pr-3 whitespace-nowrap">
                        <div className="font-semibold text-slate-900">{log.agentName}</div>
                        <div className="text-[11px] text-slate-500">{log.roleZh}</div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                        {translateExecutionMode(log.executionMode, locale)}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                        {log.toolName}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 max-w-[240px]">
                        {log.outputSummary}
                      </td>
                      <td className="py-2.5 pl-3 text-right whitespace-nowrap font-mono tabular-nums">
                        <span
                          className={
                            log.status === '已完成'
                              ? 'text-emerald-700'
                              : log.status === '告警'
                                ? 'text-amber-700'
                                : 'text-blue-700'
                          }
                        >
                          {log.status === '已完成' ? '● ' : log.status === '告警' ? '▲ ' : '○ '}
                          {translateAgentStatus(log.status, locale)}
                        </span>
                        <span className="text-slate-400 ml-2">{log.durationMs}ms</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Top Candidate Prioritization Snapshot */}
          <section
            aria-label={t.workspace.rankingAria}
            className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {t.workspace.rankingTitle}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t.workspace.rankingSubtitle}
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => onNavigateTab('predictions')}
                  className="inline-flex items-center gap-1 text-blue-700 hover:underline cursor-pointer"
                >
                  <span>{t.workspace.goPredictions}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('report')}
                  className="inline-flex items-center gap-1 text-blue-700 hover:underline cursor-pointer"
                >
                  <span>{t.workspace.goReport}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-medium text-slate-500">
                    <th className="py-2 pr-3">{t.workspace.colRank}</th>
                    <th className="py-2 px-3">{t.workspace.colCandidate}</th>
                    <th className="py-2 px-3 text-right">{t.workspace.colMw}</th>
                    <th className="py-2 px-3 text-right">{t.workspace.colEsol}</th>
                    <th className="py-2 px-3">{t.workspace.colTox21}</th>
                    <th className="py-2 pl-3 text-right">{t.workspace.colPriority}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {currentRun.evaluations.map((ev) => {
                    const displayName = localizeCandidateName(ev.moleculeId, ev.name, locale);
                    return (
                      <tr key={ev.moleculeId} className="hover:bg-slate-50">
                        <td className="py-2.5 pr-3 font-mono font-semibold text-slate-900 tabular-nums">
                          #{ev.rank}
                        </td>
                        <td className="py-2.5 px-3">
                          <button
                            type="button"
                            onClick={() => onInspectMolecule(ev.smiles, displayName)}
                            className="font-medium text-slate-900 hover:text-blue-700 cursor-pointer text-left"
                          >
                            {displayName}
                          </button>
                          <div className="text-[11px] text-slate-500">
                            {translatePriorityTier(ev.priorityTier, locale)} · Lipinski {ev.descriptors.lipinski.violations}{' '}
                            {t.workspace.violationsText}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                          {ev.descriptors.molecularWeight.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                          {ev.esol.logS.toFixed(2)} ± {ev.esol.uncertainty.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span
                            className={
                              ev.tox21.overallRiskLevel === '低风险'
                                ? 'text-emerald-700 font-medium'
                                : ev.tox21.overallRiskLevel === '中等关注'
                                  ? 'text-amber-700 font-medium'
                                  : 'text-rose-700 font-medium'
                            }
                          >
                            {ev.tox21.overallRiskLevel === '低风险'
                              ? '● '
                              : ev.tox21.overallRiskLevel === '中等关注'
                                ? '▲ '
                                : '✖ '}
                            {translateRiskLevel(ev.tox21.overallRiskLevel, locale)}
                          </span>
                        </td>
                        <td className="py-2.5 pl-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                          {ev.compositeScore.toFixed(1)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>

      {/* v1.17.0: Batch Virtual HTS Funnel & 2D Chemical Space Scaffold Map */}
      <VhtsFunnelCard
        target={selectedTarget}
        onAddCandidate={onAddCandidate}
        onPinMolecule={onPinMolecule}
        pinnedSmilesSet={pinnedSmilesSet}
      />
    </div>
  );
};
