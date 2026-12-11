import React, { useMemo, useState } from 'react';
import { Cloud, Database, GitCompare, HardDrive, RotateCcw, Save, Trash2 } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { ADVANCED_TRANSLATIONS } from '../i18n/advancedTranslations';
import {
  compareResearchRuns,
  type SavedResearchRun,
} from '../scientific/historyService';
import type { User } from '../firebase';

interface ResearchHistoryViewProps {
  savedRuns: SavedResearchRun[];
  user: User | null;
  onSignInGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSaveCurrentRun: () => Promise<void>;
  isSavingRun: boolean;
  saveFeedback: string | null;
  onRestoreRun: (run: SavedResearchRun) => void;
  onDeleteRun: (run: SavedResearchRun) => Promise<void>;
}

export const ResearchHistoryView: React.FC<ResearchHistoryViewProps> = ({
  savedRuns,
  user,
  onSignInGoogle,
  onSignOut,
  onSaveCurrentRun,
  isSavingRun,
  saveFeedback,
  onRestoreRun,
  onDeleteRun,
}) => {
  const { locale } = useI18n();
  const adv = ADVANCED_TRANSLATIONS[locale];
  const h = adv.history;

  const [compareAId, setCompareAId] = useState<string>(savedRuns[1]?.id ?? savedRuns[0]?.id ?? '');
  const [compareBId, setCompareBId] = useState<string>(savedRuns[0]?.id ?? '');

  const effectiveAId = savedRuns.some((r) => r.id === compareAId)
    ? compareAId
    : savedRuns[1]?.id ?? savedRuns[0]?.id ?? '';
  const effectiveBId = savedRuns.some((r) => r.id === compareBId)
    ? compareBId
    : savedRuns[0]?.id ?? '';

  const comparison = useMemo(() => {
    if (!effectiveAId || !effectiveBId || effectiveAId === effectiveBId) return null;
    const runA = savedRuns.find((r) => r.id === effectiveAId);
    const runB = savedRuns.find((r) => r.id === effectiveBId);
    if (!runA || !runB) return null;
    return compareResearchRuns(runA, runB);
  }, [savedRuns, effectiveAId, effectiveBId]);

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
                          {run.createdAtIso.slice(0, 16).replace('T', ' ')} · {run.candidateCount} mols ·{' '}
                          {run.hasAiReport ? h.aiReportBadge : h.noAiReportBadge}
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

      {/* Side-by-Side Comparison Matrix */}
      <section
        aria-label={h.compareTitle}
        className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
      >
        <div className="flex items-start gap-2.5">
          <GitCompare className="w-4 h-4 text-blue-700 mt-0.5 shrink-0" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">{h.compareTitle}</h2>
            <p className="text-xs text-slate-500 mt-0.5">{h.compareSubtitle}</p>
          </div>
        </div>

        {!comparison ? (
          <div className="py-8 text-center text-xs text-slate-500 border border-slate-100 rounded-md">
            {h.selectTwoPrompt}
          </div>
        ) : (
          <div className="space-y-5">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500">
                    <th className="py-2 pr-3">{h.metricLabel}</th>
                    <th className="py-2 px-3">
                      {h.runALabel}: <span className="font-mono text-slate-900">{comparison.runA.researchId} ({comparison.runA.targetSymbol})</span>
                    </th>
                    <th className="py-2 px-3">
                      {h.runBLabel}: <span className="font-mono text-slate-900">{comparison.runB.researchId} ({comparison.runB.targetSymbol})</span>
                    </th>
                    <th className="py-2 pl-3 text-right">{h.deltaLabel}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="py-2.5 pr-3 text-slate-600">{h.topCandidateRow}</td>
                    <td className="py-2.5 px-3 font-medium text-slate-900">{comparison.runA.topCandidateName}</td>
                    <td className="py-2.5 px-3 font-medium text-slate-900">{comparison.runB.topCandidateName}</td>
                    <td className="py-2.5 pl-3 text-right text-slate-400">—</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 text-slate-600">{h.topScoreRow}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">{comparison.runA.topCandidateScore.toFixed(1)}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">{comparison.runB.topCandidateScore.toFixed(1)}</td>
                    <td className="py-2.5 pl-3 text-right">{formatDelta(comparison.deltaTopScore)}</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 text-slate-600">{h.meanLogSRow}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">{comparison.runA.meanLogS.toFixed(2)}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">{comparison.runB.meanLogS.toFixed(2)}</td>
                    <td className="py-2.5 pl-3 text-right">{formatDelta(comparison.deltaMeanLogS)}</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 text-slate-600">{h.meanToxRow}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">{(comparison.runA.meanToxRisk * 100).toFixed(1)}%</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">{(comparison.runB.meanToxRisk * 100).toFixed(1)}%</td>
                    <td className="py-2.5 pl-3 text-right">
                      {formatDelta(Math.round(comparison.deltaMeanToxRisk * 1000) / 10, '%', true)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 text-slate-600">{h.bestDockingRow}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">{comparison.runA.bestDockingKcal.toFixed(2)}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">{comparison.runB.bestDockingKcal.toFixed(2)}</td>
                    <td className="py-2.5 pl-3 text-right">
                      {formatDelta(comparison.deltaBestDockingKcal, ' kcal/mol', true)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 text-slate-600">{h.candidateCountRow}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">{comparison.runA.candidateCount}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">{comparison.runB.candidateCount}</td>
                    <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-slate-600">
                      {comparison.runB.candidateCount - comparison.runA.candidateCount >= 0 ? '+' : ''}
                      {comparison.runB.candidateCount - comparison.runA.candidateCount}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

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
          </div>
        )}
      </section>
    </div>
  );
};
