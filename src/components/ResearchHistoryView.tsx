import React, { useMemo, useRef, useState } from 'react';
import {
  Cloud,
  Database,
  Download,
  FileJson,
  FileText,
  GitCompare,
  HardDrive,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { ADVANCED_TRANSLATIONS } from '../i18n/advancedTranslations';
import { ANALYTICS_TRANSLATIONS } from '../i18n/analyticsTranslations';
import { V14_TRANSLATIONS } from '../i18n/v14Translations';
import {
  buildComparisonMarkdown,
  buildSavedRunFromActive,
  compareResearchRuns,
  type ChatTurn,
  type SavedResearchRun,
} from '../scientific/historyService';
import {
  parseResearchBundle,
  serializeResearchBundle,
  type ResearchProjectBundle,
} from '../scientific/leadOptimization';
import { ProgramPipelineCard } from './ProgramPipelineCard';
import type {
  PipelineDecision,
  PipelineStage,
  ProgramPipelineCandidate,
} from '../scientific/v115Engine';
import type { ResearchProjectRun } from '../scientific/types';
import type { User } from '../firebase';

interface ResearchHistoryViewProps {
  currentRun?: ResearchProjectRun;
  researchGoal?: string;
  chatTurns?: ChatTurn[];
  savedRuns: SavedResearchRun[];
  user: User | null;
  onSignInGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSaveCurrentRun: () => Promise<void>;
  isSavingRun: boolean;
  saveFeedback: string | null;
  onRestoreRun: (run: SavedResearchRun) => void;
  onDeleteRun: (run: SavedResearchRun) => Promise<void>;
  onImportBundle?: (bundle: ResearchProjectBundle) => void;
  pipelineItems?: ProgramPipelineCandidate[];
  onPromoteActiveLead?: () => Promise<void>;
  onUpdatePipelineItem?: (
    itemId: string,
    patch: {
      stage: PipelineStage;
      decision: PipelineDecision;
      reviewNote: string;
      programName: string;
    }
  ) => Promise<void>;
  onArchivePipelineItem?: (itemId: string) => Promise<void>;
}

const LIVE_RUN_ID = '__LIVE_CURRENT_RUN__';

export const ResearchHistoryView: React.FC<ResearchHistoryViewProps> = ({
  currentRun,
  researchGoal,
  chatTurns = [],
  savedRuns,
  user,
  onSignInGoogle,
  onSignOut,
  onSaveCurrentRun,
  isSavingRun,
  saveFeedback,
  onRestoreRun,
  onDeleteRun,
  onImportBundle,
  pipelineItems = [],
  onPromoteActiveLead,
  onUpdatePipelineItem,
  onArchivePipelineItem,
}) => {
  const { locale } = useI18n();
  const adv = ADVANCED_TRANSLATIONS[locale];
  const h = adv.history;
  const hd = ANALYTICS_TRANSLATIONS[locale].historyDiff;
  const ep = V14_TRANSLATIONS[locale].exportPrint;
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [bundleStatus, setBundleStatus] = useState<{ ok: boolean; msg: string } | null>(null);

  // Build an ephemeral comparable snapshot from the active workspace run so even 1 saved run can be compared immediately
  const liveSnapshot = useMemo<SavedResearchRun | null>(() => {
    if (!currentRun) return null;
    return buildSavedRunFromActive(
      currentRun,
      researchGoal ?? '',
      locale,
      user?.uid ?? 'local',
      'local',
      LIVE_RUN_ID
    );
  }, [currentRun, researchGoal, locale, user?.uid]);

  const comparablePool = useMemo<SavedResearchRun[]>(() => {
    if (!liveSnapshot) return savedRuns;
    return [liveSnapshot, ...savedRuns];
  }, [liveSnapshot, savedRuns]);

  const [compareAId, setCompareAId] = useState<string>(savedRuns[0]?.id ?? '');
  const [compareBId, setCompareBId] = useState<string>(
    savedRuns.length >= 2 ? savedRuns[1].id : LIVE_RUN_ID
  );

  const effectiveAId = comparablePool.some((r) => r.id === compareAId)
    ? compareAId
    : savedRuns[0]?.id ?? comparablePool[0]?.id ?? '';
  const effectiveBId =
    comparablePool.some((r) => r.id === compareBId) && compareBId !== effectiveAId
      ? compareBId
      : comparablePool.find((r) => r.id !== effectiveAId)?.id ?? '';

  const comparison = useMemo(() => {
    if (!effectiveAId || !effectiveBId || effectiveAId === effectiveBId) return null;
    const runA = comparablePool.find((r) => r.id === effectiveAId);
    const runB = comparablePool.find((r) => r.id === effectiveBId);
    if (!runA || !runB) return null;
    return compareResearchRuns(runA, runB);
  }, [comparablePool, effectiveAId, effectiveBId]);

  const formatDelta = (val: number, suffix = '', invertGood = false) => {
    const sign = val > 0 ? '+' : '';
    const isPositiveGood = invertGood ? val < 0 : val > 0;
    const color =
      val === 0
        ? 'text-slate-500'
        : isPositiveGood
          ? 'text-emerald-700 font-semibold'
          : 'text-rose-700 font-semibold';
    return (
      <span className={`font-mono tabular-nums ${color}`}>
        {sign}
        {val}
        {suffix}
      </span>
    );
  };

  const handleExportComparisonMd = () => {
    if (!comparison) return;
    const md = buildComparisonMarkdown(comparison);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `comparison_${comparison.runA.targetSymbol}_vs_${comparison.runB.targetSymbol}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const formatRunOptionLabel = (run: SavedResearchRun) => {
    const prefix = run.id === LIVE_RUN_ID ? `[${hd.currentRunTag}] ` : '';
    return `${prefix}${run.researchId} · ${run.targetSymbol} (${run.topCandidateScore.toFixed(1)})`;
  };

  const handleExportCurrentBundle = () => {
    if (!currentRun) return;
    const json = serializeResearchBundle({
      researchId: currentRun.researchId,
      locale,
      target: currentRun.target,
      researchGoal: researchGoal ?? '',
      candidates: currentRun.evaluations.map((e) => ({
        id: e.moleculeId,
        name: e.name,
        smiles: e.smiles,
      })),
      aiReport: currentRun.aiReport,
      chatTurns,
    });
    const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${currentRun.researchId}_${currentRun.target.symbol}_bundle.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseResearchBundle(text);
      if (parsed.ok === false) {
        setBundleStatus({ ok: false, msg: `${ep.importErrorPrefix}${parsed.error}` });
        return;
      }
      onImportBundle?.(parsed.bundle);
      setBundleStatus({
        ok: true,
        msg: `${ep.importSuccessPrefix}${parsed.bundle.researchId} (${parsed.bundle.target.symbol}, ${parsed.bundle.candidates.length} mols)`,
      });
    } catch {
      setBundleStatus({ ok: false, msg: `${ep.importErrorPrefix}Unable to read file.` });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1.5 max-w-3xl">
          <p className="text-xs font-medium text-slate-500">{h.kicker}</p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {h.title}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">{h.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {user ? (
            <button
              type="button"
              onClick={onSignOut}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md cursor-pointer whitespace-nowrap"
            >
              {adv.auth.signOut}
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignInGoogle}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Cloud className="w-3.5 h-3.5 text-blue-700" />
              <span>{adv.auth.signInGoogle}</span>
            </button>
          )}

          <button
            type="button"
            data-testid="save-run-history-btn"
            onClick={onSaveCurrentRun}
            disabled={isSavingRun}
            className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isSavingRun ? adv.auth.savingRunBtn : h.saveCurrentBtn}</span>
          </button>
        </div>
      </div>

      {/* v1.15.0: Cloud Program Pipeline Workspace (Hit -> Lead -> PCC -> Pre-IND) */}
      {onUpdatePipelineItem && onArchivePipelineItem && (
        <ProgramPipelineCard
          items={pipelineItems}
          user={user}
          onSignInGoogle={onSignInGoogle}
          onPromoteActiveLead={onPromoteActiveLead}
          onUpdateItem={onUpdatePipelineItem}
          onArchiveItem={onArchivePipelineItem}
        />
      )}

      {/* Cloud Persistence Info Bar */}
      <section className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <Database className="w-4 h-4 text-blue-700 mt-0.5 shrink-0" />
          <div className="space-y-0.5 text-xs">
            <div className="font-semibold text-slate-900">
              {user ? `${h.signedInAs} ${user.displayName || user.email}` : h.syncNoticeTitle}
            </div>
            <p className="text-slate-500">{h.syncNoticeDesc}</p>
          </div>
        </div>
        {saveFeedback && (
          <div
            role="status"
            className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md px-3 py-1.5 shrink-0"
          >
            ● {saveFeedback}
          </div>
        )}
      </section>

      {/* Standardized JSON Project Bundle Export / Import Bar */}
      <section
        data-testid="project-bundle-section"
        className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
      >
        <div className="flex items-start gap-3">
          <FileJson className="w-4 h-4 text-blue-700 mt-0.5 shrink-0" />
          <div className="space-y-0.5 text-xs">
            <div className="font-semibold text-slate-900">{ep.bundleTitle}</div>
            <p className="text-slate-500">{ep.bundleSubtitle}</p>
            {bundleStatus && (
              <p
                role={bundleStatus.ok ? 'status' : 'alert'}
                className={`pt-1 font-medium ${bundleStatus.ok ? 'text-emerald-700' : 'text-rose-700'}`}
              >
                {bundleStatus.ok ? '● ' : '✖ '}
                {bundleStatus.msg}
              </p>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="export-json-bundle-history-btn"
            onClick={handleExportCurrentBundle}
            disabled={!currentRun}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{ep.exportBundleBtn}</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            data-testid="import-json-bundle-btn"
            onClick={() => fileInputRef.current?.click()}
            className="px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{ep.importBundleBtn}</span>
          </button>
        </div>
      </section>

      {/* Saved Runs Table */}
      <section
        aria-label={h.savedRunsTitle}
        className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
      >
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">
            {h.savedRunsTitle} ({savedRuns.length})
          </h2>
          <span className="text-xs text-slate-500 font-mono">
            {user ? adv.auth.cloudConnected : adv.auth.localOnly}
          </span>
        </div>

        {savedRuns.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-md">
            {h.emptyRuns}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500">
                  <th className="py-2 pr-3">{h.colRunTarget}</th>
                  <th className="py-2 px-3">{h.colTopCand}</th>
                  <th className="py-2 px-3 text-right">{h.colScore}</th>
                  <th className="py-2 px-3 text-right">{h.colMeanLogS}</th>
                  <th className="py-2 px-3 text-right">{h.colBestDg}</th>
                  <th className="py-2 px-3">{h.colStorage}</th>
                  <th className="py-2 pl-3 text-right">{h.colActions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {savedRuns.map((run) => {
                  const isA = run.id === effectiveAId;
                  const isB = run.id === effectiveBId;
                  return (
                    <tr key={run.id} className="hover:bg-slate-50">
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-semibold text-slate-900">
                            {run.researchId}
                          </span>
                          <span className="font-mono text-blue-700 font-medium">
                            {run.targetSymbol}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                          {run.createdAtIso.slice(0, 16).replace('T', ' ')} · {run.candidateCount}{' '}
                          mols · {run.hasAiReport ? h.aiReportBadge : h.noAiReportBadge}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-medium text-slate-900">{run.topCandidateName}</div>
                        <div className="text-[11px] text-slate-500 line-clamp-1 max-w-[260px]">
                          {run.researchGoal}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                        {run.topCandidateScore.toFixed(1)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                        {run.meanLogS.toFixed(2)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800">
                        {run.bestDockingKcal.toFixed(2)}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-600">
                          {run.source === 'cloud' ? (
                            <Cloud className="w-3 h-3 text-blue-600" />
                          ) : (
                            <HardDrive className="w-3 h-3 text-slate-400" />
                          )}
                          <span>{run.source === 'cloud' ? h.sourceCloud : h.sourceLocal}</span>
                        </span>
                      </td>
                      <td className="py-3 pl-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setCompareAId(run.id)}
                            className={`px-2 py-1 text-[11px] font-medium rounded border cursor-pointer ${
                              isA
                                ? 'bg-blue-700 text-white border-blue-700'
                                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            A
                          </button>
                          <button
                            type="button"
                            onClick={() => setCompareBId(run.id)}
                            className={`px-2 py-1 text-[11px] font-medium rounded border cursor-pointer ${
                              isB
                                ? 'bg-indigo-700 text-white border-indigo-700'
                                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            B
                          </button>
                          <button
                            type="button"
                            onClick={() => onRestoreRun(run)}
                            className="px-2.5 py-1 text-[11px] font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded inline-flex items-center gap-1 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>{h.restoreBtn}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteRun(run)}
                            aria-label={`${h.deleteBtn} ${run.researchId}`}
                            className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Side-by-Side Comparison Matrix + Rank Shifts + Cross-Target & Report Diff */}
      <section
        aria-label={h.compareTitle}
        data-testid="history-comparison-section"
        className="bg-white border border-slate-200 rounded-lg p-5 space-y-5"
      >
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-start gap-2.5">
            <GitCompare className="w-4 h-4 text-blue-700 mt-0.5 shrink-0" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">{h.compareTitle}</h2>
              <p className="text-xs text-slate-500 mt-0.5">{h.compareSubtitle}</p>
            </div>
          </div>

          {comparablePool.length >= 2 && (
            <div className="flex flex-wrap items-end gap-2.5 shrink-0">
              <div className="space-y-1">
                <label htmlFor="compare-select-a" className="block text-[11px] text-slate-500">
                  {hd.selectRunALabel}
                </label>
                <select
                  id="compare-select-a"
                  data-testid="compare-select-a"
                  value={effectiveAId}
                  onChange={(e) => setCompareAId(e.target.value)}
                  className="h-8 px-2.5 text-xs bg-white border border-slate-300 rounded text-slate-900 focus:outline-none focus:border-blue-600"
                >
                  {comparablePool.map((r) => (
                    <option key={r.id} value={r.id}>
                      {formatRunOptionLabel(r)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="compare-select-b" className="block text-[11px] text-slate-500">
                  {hd.selectRunBLabel}
                </label>
                <select
                  id="compare-select-b"
                  data-testid="compare-select-b"
                  value={effectiveBId}
                  onChange={(e) => setCompareBId(e.target.value)}
                  className="h-8 px-2.5 text-xs bg-white border border-slate-300 rounded text-slate-900 focus:outline-none focus:border-blue-600"
                >
                  {comparablePool.map((r) => (
                    <option key={r.id} value={r.id}>
                      {formatRunOptionLabel(r)}
                    </option>
                  ))}
                </select>
              </div>
              {comparison && (
                <button
                  type="button"
                  data-testid="export-comparison-md-btn"
                  onClick={handleExportComparisonMd}
                  className="h-8 px-3 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{hd.exportDiffBtn}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {!comparison ? (
          <div className="py-8 text-center text-xs text-slate-500 border border-slate-100 rounded-md">
            {h.selectTwoPrompt}
          </div>
        ) : (
          <div className="space-y-6">
            {/* Core Metric Delta Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500">
                    <th className="py-2 pr-3">{h.metricLabel}</th>
                    <th className="py-2 px-3">
                      {h.runALabel}:{' '}
                      <span className="font-mono text-slate-900">
                        {comparison.runA.id === LIVE_RUN_ID ? `[${hd.currentRunTag}] ` : ''}
                        {comparison.runA.researchId} ({comparison.runA.targetSymbol})
                      </span>
                    </th>
                    <th className="py-2 px-3">
                      {h.runBLabel}:{' '}
                      <span className="font-mono text-slate-900">
                        {comparison.runB.id === LIVE_RUN_ID ? `[${hd.currentRunTag}] ` : ''}
                        {comparison.runB.researchId} ({comparison.runB.targetSymbol})
                      </span>
                    </th>
                    <th className="py-2 pl-3 text-right">{h.deltaLabel}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="py-2.5 pr-3 text-slate-600">{h.topCandidateRow}</td>
                    <td className="py-2.5 px-3 font-medium text-slate-900">
                      {comparison.runA.topCandidateName}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-900">
                      {comparison.runB.topCandidateName}
                    </td>
                    <td className="py-2.5 pl-3 text-right text-slate-400">—</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 text-slate-600">{h.topScoreRow}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">
                      {comparison.runA.topCandidateScore.toFixed(1)}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">
                      {comparison.runB.topCandidateScore.toFixed(1)}
                    </td>
                    <td className="py-2.5 pl-3 text-right">
                      {formatDelta(comparison.deltaTopScore)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 text-slate-600">{h.meanLogSRow}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">
                      {comparison.runA.meanLogS.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">
                      {comparison.runB.meanLogS.toFixed(2)}
                    </td>
                    <td className="py-2.5 pl-3 text-right">
                      {formatDelta(comparison.deltaMeanLogS)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 text-slate-600">{h.meanToxRow}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">
                      {(comparison.runA.meanToxRisk * 100).toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">
                      {(comparison.runB.meanToxRisk * 100).toFixed(1)}%
                    </td>
                    <td className="py-2.5 pl-3 text-right">
                      {formatDelta(Math.round(comparison.deltaMeanToxRisk * 1000) / 10, '%', true)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 text-slate-600">{h.bestDockingRow}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">
                      {comparison.runA.bestDockingKcal.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">
                      {comparison.runB.bestDockingKcal.toFixed(2)}
                    </td>
                    <td className="py-2.5 pl-3 text-right">
                      {formatDelta(comparison.deltaBestDockingKcal, ' kcal/mol', true)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 text-slate-600">{h.candidateCountRow}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">
                      {comparison.runA.candidateCount}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">
                      {comparison.runB.candidateCount}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-slate-600">
                      {comparison.runB.candidateCount - comparison.runA.candidateCount >= 0
                        ? '+'
                        : ''}
                      {comparison.runB.candidateCount - comparison.runA.candidateCount}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Candidate Overlap Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-2 border-t border-slate-100">
              <div className="bg-slate-50 border border-slate-200 rounded p-3">
                <div className="text-slate-500">{h.sharedMols}</div>
                <div className="text-lg font-mono font-bold tabular-nums text-slate-900 mt-0.5">
                  {comparison.sharedSmiles.length}
                </div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded p-3">
                <div className="text-slate-500">{h.onlyInA}</div>
                <div className="text-lg font-mono font-bold tabular-nums text-slate-900 mt-0.5">
                  {comparison.onlyInASmiles.length}
                </div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded p-3">
                <div className="text-slate-500">{h.onlyInB}</div>
                <div className="text-lg font-mono font-bold tabular-nums text-slate-900 mt-0.5">
                  {comparison.onlyInBSmiles.length}
                </div>
              </div>
            </div>

            {/* Shared Candidate Rank-Shift Table OR Cross-Target Side-by-Side Top-3 */}
            {comparison.candidateRankDiffs.length > 0 && (
              <div className="space-y-2.5 pt-3 border-t border-slate-100">
                <div>
                  <h3 className="text-xs font-semibold text-slate-900">{hd.rankShiftTitle}</h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">{hd.rankShiftSubtitle}</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-[11px] text-slate-500">
                        <th className="py-2 pr-3">{hd.colMolecule}</th>
                        <th className="py-2 px-2 text-right">{hd.colRankA}</th>
                        <th className="py-2 px-2 text-right">{hd.colRankB}</th>
                        <th className="py-2 px-2 text-right">{hd.colRankShift}</th>
                        <th className="py-2 px-2 text-right">{hd.colScoreDelta}</th>
                        <th className="py-2 px-2 text-right">{hd.colLogSDelta}</th>
                        <th className="py-2 pl-2 text-right">{hd.colDockDelta}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {comparison.candidateRankDiffs.map((cd) => (
                        <tr key={cd.smiles}>
                          <td className="py-2 pr-3 font-medium text-slate-900">{cd.name}</td>
                          <td className="py-2 px-2 text-right font-mono text-slate-600">
                            #{cd.rankA}
                          </td>
                          <td className="py-2 px-2 text-right font-mono font-semibold text-slate-900">
                            #{cd.rankB}
                          </td>
                          <td className="py-2 px-2 text-right">{formatDelta(cd.rankShift)}</td>
                          <td className="py-2 px-2 text-right">{formatDelta(cd.deltaScore)}</td>
                          <td className="py-2 px-2 text-right">{formatDelta(cd.deltaLogS)}</td>
                          <td className="py-2 pl-2 text-right">
                            {formatDelta(cd.deltaDocking, '', true)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {comparison.isCrossTarget && (
              <div
                data-testid="cross-target-lead-diff"
                className="space-y-2.5 pt-3 border-t border-slate-100"
              >
                <div>
                  <h3 className="text-xs font-semibold text-slate-900">{hd.crossTargetTitle}</h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">{hd.crossTargetSubtitle}</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[
                    { label: h.runALabel, run: comparison.runA },
                    { label: h.runBLabel, run: comparison.runB },
                  ].map(({ label, run }) => (
                    <div
                      key={run.id}
                      className="border border-slate-200 rounded-md p-3 space-y-2 bg-slate-50/60"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-900">
                          {label} · <span className="font-mono text-blue-700">{run.targetSymbol}</span>
                        </span>
                        <span className="font-mono text-[11px] text-slate-500">
                          {run.researchId}
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {run.evaluationSummaries.slice(0, 3).map((ev) => (
                          <div
                            key={ev.moleculeId}
                            className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded px-2.5 py-1.5 text-xs"
                          >
                            <div className="min-w-0 truncate">
                              <span className="font-mono font-semibold text-slate-500 mr-1.5">
                                #{ev.rank}
                              </span>
                              <span className="font-medium text-slate-900">{ev.name}</span>
                            </div>
                            <div className="font-mono text-[11px] text-slate-700 shrink-0 tabular-nums">
                              {ev.compositeScore.toFixed(1)} · {ev.dockingAffinityKcal.toFixed(1)}{' '}
                              kcal/mol
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Gemini AI Report & RAG Evidence Coverage Diff */}
            <div className="space-y-3 pt-3 border-t border-slate-100">
              <div className="flex items-center gap-2">
                <FileText className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                <h3 className="text-xs font-semibold text-slate-900">{hd.reportDiffTitle}</h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                {[
                  { label: h.runALabel, run: comparison.runA },
                  { label: h.runBLabel, run: comparison.runB },
                ].map(({ label, run }) => (
                  <div
                    key={run.id}
                    className="border border-slate-200 rounded-md p-3 space-y-1.5 bg-white"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">
                        {label} ({run.targetSymbol})
                      </span>
                      <span
                        className={`text-[11px] font-medium ${
                          run.aiReport ? 'text-emerald-700' : 'text-slate-400'
                        }`}
                      >
                        {run.aiReport ? `● ${hd.reportAvailable}` : `○ ${hd.reportMissing}`}
                      </span>
                    </div>
                    {run.aiReport ? (
                      <p className="text-[11px] text-slate-600 leading-relaxed line-clamp-4">
                        {run.aiReport.executiveSummary}
                      </p>
                    ) : (
                      <p className="text-[11px] text-slate-400 italic">{run.researchGoal}</p>
                    )}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px] font-mono">
                <div className="bg-slate-50 border border-slate-200 rounded px-3 py-2">
                  <span className="text-slate-500 font-sans">{hd.sharedDocsLabel}: </span>
                  <span className="text-slate-900">
                    {comparison.sharedDocIds.join(', ') || '—'}
                  </span>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded px-3 py-2">
                  <span className="text-slate-500 font-sans">{hd.onlyADocsLabel}: </span>
                  <span className="text-slate-900">
                    {comparison.onlyInADocIds.join(', ') || '—'}
                  </span>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded px-3 py-2">
                  <span className="text-slate-500 font-sans">{hd.onlyBDocsLabel}: </span>
                  <span className="text-slate-900">
                    {comparison.onlyInBDocIds.join(', ') || '—'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
