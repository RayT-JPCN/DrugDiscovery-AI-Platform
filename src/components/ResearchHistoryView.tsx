import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Cloud,
  Copy,
  Database,
  Download,
  ExternalLink,
  FileJson,
  FileSpreadsheet,
  FileText,
  Folder,
  GitCompare,
  HardDrive,
  Link2,
  MessageSquare,
  RotateCcw,
  Save,
  Search,
  Share2,
  ShieldOff,
  Star,
  Trash2,
  Upload,
  X,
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
import type { RunMetadataPatch } from '../scientific/persistenceUtils';
import {
  parseResearchBundle,
  serializeResearchBundle,
  type ResearchProjectBundle,
} from '../scientific/leadOptimization';
import { ProgramPipelineCard } from './ProgramPipelineCard';
import { PortfolioMatrixCard } from './PortfolioMatrixCard';
import { PortfolioHeadToHeadCard } from './PortfolioHeadToHeadCard';
import { DmtaCollaborationKanbanCard } from './DmtaCollaborationKanbanCard';
import { PortfolioDecisionCockpitCard } from './PortfolioDecisionCockpitCard';
import type {
  PipelineDecision,
  PipelineStage,
  ProgramPipelineCandidate,
} from '../scientific/v115Engine';
import type { ResearchProjectRun } from '../scientific/types';
import type { WetLabMeasurement } from '../scientific/dmtaEngine';
import { downloadResearchDossierXlsx } from '../scientific/xlsxExport';
import type { GovernanceDecision, PublicShareSnapshot } from '../scientific/shareSnapshot';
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
  onUpdateRunMetadata?: (run: SavedResearchRun, patch: RunMetadataPatch) => Promise<void>;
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
  onLoadPipelineToWorkspace?: (item: ProgramPipelineCandidate) => void;
  guestLabel?: string;
  wetLabMeasurements?: WetLabMeasurement[];
  onPreviewShareId?: (shareId: string) => void;
  isAdmin?: boolean;
}

const LIVE_RUN_ID = '__LIVE_CURRENT_RUN__';
const FOLDER_PRESETS = ['GCK-Lead-Opt', 'Oncology-Kinase', 'vHTS-Screening', 'Pre-IND-Dossier'];

interface ShareLinkListItem extends PublicShareSnapshot {
  runId?: string;
  revokedAtIso?: string | null;
}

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
  onUpdateRunMetadata,
  onImportBundle,
  pipelineItems = [],
  onPromoteActiveLead,
  onUpdatePipelineItem,
  onArchivePipelineItem,
  onLoadPipelineToWorkspace,
  guestLabel = '',
  wetLabMeasurements = [],
  onPreviewShareId,
  isAdmin = false,
}) => {
  const { locale } = useI18n();
  const adv = ADVANCED_TRANSLATIONS[locale];
  const h = adv.history;
  const hd = ANALYTICS_TRANSLATIONS[locale].historyDiff;
  const ep = V14_TRANSLATIONS[locale].exportPrint;
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [bundleStatus, setBundleStatus] = useState<{ ok: boolean; msg: string } | null>(null);

  // Project Folders, Starred Runs, Review Notes & Search State
  const [historySearch, setHistorySearch] = useState('');
  const [starredOnly, setStarredOnly] = useState(false);
  const [folderFilter, setFolderFilter] = useState<string>('ALL');
  const [editingMetaRunId, setEditingMetaRunId] = useState<string | null>(null);
  const [folderDraft, setFolderDraft] = useState('');
  const [tagsDraft, setTagsDraft] = useState('');
  const [noteDraft, setNoteDraft] = useState('');
  const [decisionDraft, setDecisionDraft] = useState<GovernanceDecision>('PENDING');
  const [rationaleDraft, setRationaleDraft] = useState('');
  const [isSavingMeta, setIsSavingMeta] = useState(false);
  const [showAllRankDiffs, setShowAllRankDiffs] = useState(false);

  // Revocable Read-Only Share Links State
  const [shareLinks, setShareLinks] = useState<ShareLinkListItem[]>([]);
  const [shareTargetRunId, setShareTargetRunId] = useState<string>(LIVE_RUN_ID);
  const [shareDecisionDraft, setShareDecisionDraft] = useState<GovernanceDecision>('GO');
  const [shareRationaleDraft, setShareRationaleDraft] = useState<string>('');
  const [shareRedactedDraft, setShareRedactedDraft] = useState<boolean>(true);
  const [shareWatermarkDraft, setShareWatermarkDraft] = useState<string>(
    'CONFIDENTIAL · BD DUE DILIGENCE'
  );
  const [shareExpiryDaysDraft, setShareExpiryDaysDraft] = useState<number>(7);
  const [isCreatingShare, setIsCreatingShare] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [copiedShareId, setCopiedShareId] = useState<string | null>(null);

  const buildShareAuthHeaders = useCallback(async () => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };
    if (user) {
      try {
        const token = await user.getIdToken();
        if (token) headers.Authorization = `Bearer ${token}`;
      } catch {
        // fallback
      }
    }
    return headers;
  }, [user]);

  const loadShareLinks = useCallback(async () => {
    try {
      const headers = await buildShareAuthHeaders();
      const qs = !user && guestLabel.trim() ? `?username=${encodeURIComponent(guestLabel.trim())}` : '';
      const resp = await fetch(`/api/shares${qs}`, { headers });
      if (!resp.ok) return;
      const data = (await resp.json()) as { shares?: ShareLinkListItem[] };
      if (Array.isArray(data.shares)) {
        setShareLinks(data.shares);
      }
    } catch {
      // non-fatal
    }
  }, [buildShareAuthHeaders, user, guestLabel]);

  useEffect(() => {
    void loadShareLinks();
  }, [loadShareLinks]);

  const availableFolders = useMemo(() => {
    const set = new Set<string>();
    for (const run of savedRuns) {
      if (run.projectFolder && run.projectFolder.trim()) {
        set.add(run.projectFolder.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [savedRuns]);

  const starredCount = useMemo(
    () => savedRuns.filter((run) => Boolean(run.isStarred)).length,
    [savedRuns]
  );

  const filteredSavedRuns = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return savedRuns.filter((run) => {
      if (starredOnly && !run.isStarred) return false;
      if (folderFilter !== 'ALL') {
        if (folderFilter === '__UNFILED__') {
          if (run.projectFolder && run.projectFolder.trim()) return false;
        } else if ((run.projectFolder ?? '').trim() !== folderFilter) {
          return false;
        }
      }
      if (!q) return true;
      return (
        run.researchId.toLowerCase().includes(q) ||
        run.targetSymbol.toLowerCase().includes(q) ||
        run.topCandidateName.toLowerCase().includes(q) ||
        run.researchGoal.toLowerCase().includes(q) ||
        (run.projectFolder ?? '').toLowerCase().includes(q) ||
        (run.reviewNote ?? '').toLowerCase().includes(q) ||
        (run.decisionRationale ?? '').toLowerCase().includes(q) ||
        (run.tags ?? []).some((tag) => tag.toLowerCase().includes(q))
      );
    });
  }, [savedRuns, historySearch, starredOnly, folderFilter]);

  const openMetaEditor = (run: SavedResearchRun) => {
    if (editingMetaRunId === run.id) {
      setEditingMetaRunId(null);
      return;
    }
    setEditingMetaRunId(run.id);
    setFolderDraft(run.projectFolder ?? '');
    setTagsDraft((run.tags ?? []).join(', '));
    setNoteDraft(run.reviewNote ?? '');
    setDecisionDraft(run.governanceDecision ?? 'PENDING');
    setRationaleDraft(run.decisionRationale ?? '');
  };

  const handleSaveMeta = async (run: SavedResearchRun) => {
    if (!onUpdateRunMetadata) return;
    setIsSavingMeta(true);
    try {
      const parsedTags = tagsDraft
        .split(/[,，\s]+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 8);
      await onUpdateRunMetadata(run, {
        projectFolder: folderDraft.trim(),
        tags: parsedTags,
        reviewNote: noteDraft.trim(),
        governanceDecision: decisionDraft,
        decisionRationale: rationaleDraft.trim(),
        decisionBy: user?.displayName || user?.email || guestLabel.trim() || 'Researcher',
        decisionUpdatedAtIso: new Date().toISOString(),
      });
      setEditingMetaRunId(null);
    } finally {
      setIsSavingMeta(false);
    }
  };

  const handleToggleStar = async (run: SavedResearchRun) => {
    if (!onUpdateRunMetadata) return;
    await onUpdateRunMetadata(run, { isStarred: !run.isStarred });
  };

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

      {/* v1.30.0: Cross-Target Portfolio Head-to-Head Matrix (2-4 target programs side by side) */}
      <PortfolioHeadToHeadCard savedRuns={savedRuns} currentRun={currentRun} />

      {/* v1.15.0: Cloud Program Pipeline Workspace (Hit -> Lead -> PCC -> Pre-IND) */}
      {onUpdatePipelineItem && onArchivePipelineItem && (
        <ProgramPipelineCard
          items={pipelineItems}
          user={user}
          onSignInGoogle={onSignInGoogle}
          onPromoteActiveLead={onPromoteActiveLead}
          onLoadToWorkspace={onLoadPipelineToWorkspace}
          onUpdateItem={onUpdatePipelineItem}
          onArchiveItem={onArchivePipelineItem}
        />
      )}

      {/* v1.27.0: Collaborative Molecule Tags, Threaded Review Comments & DMTA Kanban */}
      {currentRun && (
        <DmtaCollaborationKanbanCard
          user={user}
          isAdmin={isAdmin}
          currentRun={currentRun}
        />
      )}

      {/* v1.21.0: Cross-Project Portfolio Bubble Matrix (TPP Readiness vs Clinical Risk vs eNPV) */}
      <PortfolioMatrixCard
        currentRun={currentRun}
        savedRuns={savedRuns}
        pipelineItems={pipelineItems}
      />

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

      {/* v1.32.0 + v1.33.0: Cross-Program Portfolio Decision Cockpit (Persistent Governance & Audit Trail) */}
      <PortfolioDecisionCockpitCard
        runs={
          savedRuns.length > 0
            ? savedRuns
            : currentRun
              ? [
                  buildSavedRunFromActive(
                    currentRun,
                    researchGoal ?? '',
                    locale,
                    user?.uid ?? 'guest',
                    'local'
                  ),
                ]
              : []
        }
        locale={locale}
        reviewerLabel={user?.email || user?.displayName || guestLabel || 'Lead Researcher'}
        onUpdateRunMetadata={onUpdateRunMetadata}
      />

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
          {currentRun && (
            <button
              type="button"
              data-testid="history-export-xlsx-btn"
              onClick={() => {
                const filename = downloadResearchDossierXlsx({
                  run: currentRun,
                  researchGoal: researchGoal ?? '',
                  wetLabMeasurements,
                  governanceDecision: shareDecisionDraft,
                  decisionRationale: shareRationaleDraft,
                });
                setBundleStatus({
                  ok: true,
                  msg:
                    locale === 'en'
                      ? `Exported multi-sheet Excel dossier (${filename})`
                      : `已导出多工作表 Excel 研发包：${filename}`,
                });
              }}
              className="px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>{locale === 'en' ? 'Export Excel (.xlsx)' : '导出多表 Excel (.xlsx)'}</span>
            </button>
          )}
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

      {/* Revocable Read-Only Share Links & Go / Hold / Kill Executive Snapshot Bar */}
      <section
        data-testid="share-links-manager"
        className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Share2 className="w-4 h-4 text-blue-700 shrink-0" />
              <span>
                {locale === 'en'
                  ? 'Revocable Read-Only Share Snapshots & Decision Gate'
                  : '只读科研审评分享链接与 Go / Hold / Kill 决策门控'}
              </span>
            </h2>
            <p className="text-xs text-slate-500">
              {locale === 'en'
                ? 'Generate PII-free read-only review links for leadership or collaborators, stamped with Go/Hold/Kill decision rationale. Revoke external access instantly at any time.'
                : '一键生成脱敏只读审评快照链接（不含个人邮箱与内部凭据），附带 Go / Hold / Kill 决议结论；支持随时一键撤销链接访问权限。'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 bg-slate-50 border border-slate-200 rounded-md p-3 items-end">
          <div className="lg:col-span-3 space-y-1">
            <label htmlFor="share-run-select" className="block text-[11px] font-medium text-slate-600">
              {locale === 'en' ? 'Snapshot Source Run' : '选择分享的研究记录'}
            </label>
            <select
              id="share-run-select"
              data-testid="share-run-select"
              value={shareTargetRunId}
              onChange={(e) => setShareTargetRunId(e.target.value)}
              className="w-full h-8 px-2 text-xs bg-white border border-slate-300 rounded text-slate-800"
            >
              {liveSnapshot && (
                <option value={LIVE_RUN_ID}>
                  [Live] {liveSnapshot.researchId} · {liveSnapshot.targetSymbol}
                </option>
              )}
              {savedRuns.slice(0, 25).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.researchId} · {r.targetSymbol} ({r.topCandidateName.slice(0, 14)})
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2 space-y-1">
            <label htmlFor="share-decision-select" className="block text-[11px] font-medium text-slate-600">
              {locale === 'en' ? 'Decision Gate' : '项目决议门控'}
            </label>
            <select
              id="share-decision-select"
              data-testid="share-decision-select"
              value={shareDecisionDraft}
              onChange={(e) => setShareDecisionDraft(e.target.value as GovernanceDecision)}
              className="w-full h-8 px-2 text-xs font-mono font-semibold bg-white border border-slate-300 rounded text-slate-900"
            >
              <option value="GO">GO · 批准推进</option>
              <option value="HOLD">HOLD · 暂缓优化</option>
              <option value="KILL">KILL · 终止淘汰</option>
              <option value="PENDING">PENDING · 待审评</option>
            </select>
          </div>

          <div className="lg:col-span-5 space-y-1">
            <label htmlFor="share-rationale-input" className="block text-[11px] font-medium text-slate-600">
              {locale === 'en' ? 'Decision Rationale (optional)' : '决议说明（将展示在只读审评页）'}
            </label>
            <input
              id="share-rationale-input"
              data-testid="share-rationale-input"
              type="text"
              maxLength={600}
              value={shareRationaleDraft}
              onChange={(e) => setShareRationaleDraft(e.target.value)}
              placeholder={
                locale === 'en'
                  ? 'e.g. Glucose-dependent Hill nH confirmed; approved for wet-lab.'
                  : '例如：低糖 4 mM 窗口安全，批准推进湿实验验证'
              }
              className="w-full h-8 px-2.5 text-xs bg-white border border-slate-300 rounded text-slate-900"
            />
          </div>

          <div className="lg:col-span-2">
            <button
              type="button"
              data-testid="create-share-link-btn"
              disabled={isCreatingShare || (!liveSnapshot && savedRuns.length === 0)}
              onClick={async () => {
                const sourceRun =
                  shareTargetRunId === LIVE_RUN_ID
                    ? liveSnapshot
                    : savedRuns.find((r) => r.id === shareTargetRunId) ?? liveSnapshot;
                if (!sourceRun) return;
                setIsCreatingShare(true);
                setShareFeedback(null);
                try {
                  const headers = await buildShareAuthHeaders();
                  const resp = await fetch('/api/shares', {
                    method: 'POST',
                    headers,
                    body: JSON.stringify({
                      username: user ? undefined : guestLabel.trim() || 'researcher',
                      run: sourceRun,
                      governanceDecision: shareDecisionDraft,
                      decisionRationale: shareRationaleDraft.trim(),
                      redactedSmiles: shareRedactedDraft,
                      watermarkText: shareWatermarkDraft.trim(),
                      expiresInDays: shareExpiryDaysDraft > 0 ? shareExpiryDaysDraft : null,
                    }),
                  });
                  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
                  const data = (await resp.json()) as {
                    shareId: string;
                    snapshot: PublicShareSnapshot;
                  };
                  setShareLinks((prev) => [
                    { ...data.snapshot, runId: sourceRun.id, revokedAtIso: null },
                    ...prev.filter((s) => s.shareId !== data.shareId),
                  ]);
                  setShareFeedback(
                    locale === 'en'
                      ? `Created revocable ${data.snapshot.redactedSmiles ? 'redacted BD ' : ''}read-only link ${data.shareId}`
                      : `已生成${data.snapshot.redactedSmiles ? '脱敏 BD ' : ''}可撤销只读审评链接：${data.shareId}`
                  );
                } catch {
                  setShareFeedback(
                    locale === 'en'
                      ? 'Failed to create share link.'
                      : '生成分享链接失败，请稍后重试。'
                  );
                } finally {
                  setIsCreatingShare(false);
                }
              }}
              className="w-full h-8 px-3 rounded bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>{isCreatingShare ? '...' : locale === 'en' ? 'Create Link' : '生成只读链接'}</span>
            </button>
          </div>
        </div>

        {/* v1.34.0 BD Data Room Controls: Structure Redaction, Diagonal Watermark & Expiry */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center bg-slate-50 border border-slate-200 rounded-md px-3 py-2.5">
          <label className="lg:col-span-4 inline-flex items-center gap-2 text-xs text-slate-800 cursor-pointer select-none">
            <input
              type="checkbox"
              data-testid="share-redacted-toggle"
              checked={shareRedactedDraft}
              onChange={(e) => setShareRedactedDraft(e.target.checked)}
              className="w-3.5 h-3.5 rounded border-slate-300 text-amber-600 focus:ring-amber-500"
            />
            <span className="font-medium">
              {locale === 'en'
                ? 'BD Redacted Mode (mask SMILES server-side)'
                : 'BD 脱敏数据室（服务端隐藏 SMILES 结构）'}
            </span>
          </label>

          <div className="lg:col-span-5 flex items-center gap-2">
            <label
              htmlFor="share-watermark-input"
              className="text-[11px] font-medium text-slate-600 shrink-0"
            >
              {locale === 'en' ? 'Watermark' : '只读水印'}
            </label>
            <input
              id="share-watermark-input"
              data-testid="share-watermark-input"
              type="text"
              maxLength={80}
              value={shareWatermarkDraft}
              onChange={(e) => setShareWatermarkDraft(e.target.value)}
              placeholder="CONFIDENTIAL · BD DUE DILIGENCE"
              className="flex-1 h-7 px-2 text-[11px] font-mono bg-white border border-slate-300 rounded text-slate-800"
            />
          </div>

          <div className="lg:col-span-3 flex items-center gap-2">
            <label
              htmlFor="share-expiry-select"
              className="text-[11px] font-medium text-slate-600 shrink-0"
            >
              {locale === 'en' ? 'Expiry' : '有效期'}
            </label>
            <select
              id="share-expiry-select"
              data-testid="share-expiry-select"
              value={shareExpiryDaysDraft}
              onChange={(e) => setShareExpiryDaysDraft(Number(e.target.value))}
              className="flex-1 h-7 px-2 text-[11px] bg-white border border-slate-300 rounded text-slate-800"
            >
              <option value={7}>{locale === 'en' ? '7 days' : '7 天后自动失效'}</option>
              <option value={30}>{locale === 'en' ? '30 days' : '30 天后自动失效'}</option>
              <option value={0}>{locale === 'en' ? 'No expiry' : '长期有效（可随时撤销）'}</option>
            </select>
          </div>
        </div>

        {shareFeedback && (
          <div
            role="status"
            data-testid="share-feedback-banner"
            className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded px-3 py-2"
          >
            ● {shareFeedback}
          </div>
        )}

        {shareLinks.length > 0 && (
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-md overflow-hidden">
            {shareLinks.slice(0, 8).map((item) => {
              const shareUrl = `${window.location.origin}${window.location.pathname}?share=${item.shareId}`;
              return (
                <div
                  key={item.shareId}
                  data-testid={`share-link-row-${item.shareId}`}
                  className="px-3.5 py-2.5 bg-white flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-semibold text-slate-900">{item.shareId}</span>
                      <span className="font-mono text-blue-700">{item.targetSymbol}</span>
                      <span
                        className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded border ${
                          item.governanceDecision === 'GO'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : item.governanceDecision === 'HOLD'
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : item.governanceDecision === 'KILL'
                                ? 'bg-rose-50 text-rose-800 border-rose-200'
                                : 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {item.governanceDecision}
                      </span>
                      <span
                        className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                          item.active
                            ? 'bg-blue-50 text-blue-700 border-blue-200'
                            : 'bg-slate-100 text-slate-500 border-slate-200 line-through'
                        }`}
                      >
                        {item.active
                          ? locale === 'en'
                            ? 'ACTIVE'
                            : '生效中'
                          : locale === 'en'
                            ? 'REVOKED'
                            : '已撤销'}
                      </span>
                      {item.redactedSmiles && (
                        <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded border bg-amber-50 text-amber-800 border-amber-200">
                          {locale === 'en' ? 'BD REDACTED' : 'BD 脱敏'}
                        </span>
                      )}
                      {item.expiresAtIso && (
                        <span className="text-[10px] font-mono text-slate-500">
                          {locale === 'en' ? 'Exp:' : '有效期至'} {item.expiresAtIso.slice(0, 10)}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 truncate max-w-[460px]">
                      {shareUrl}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(shareUrl);
                        setCopiedShareId(item.shareId);
                        setTimeout(() => setCopiedShareId(null), 1800);
                      }}
                      className="px-2 py-1 rounded border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-medium text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>
                        {copiedShareId === item.shareId
                          ? locale === 'en'
                            ? 'Copied'
                            : '已复制'
                          : locale === 'en'
                            ? 'Copy'
                            : '复制'}
                      </span>
                    </button>
                    {onPreviewShareId && (
                      <button
                        type="button"
                        data-testid="preview-share-link-btn"
                        onClick={() => onPreviewShareId(item.shareId)}
                        className="px-2 py-1 rounded border border-blue-200 bg-blue-50 hover:bg-blue-100 text-[11px] font-medium text-blue-800 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>{locale === 'en' ? 'Preview' : '打开只读页'}</span>
                      </button>
                    )}
                    {item.active && (
                      <button
                        type="button"
                        data-testid="revoke-share-link-btn"
                        onClick={async () => {
                          try {
                            const headers = await buildShareAuthHeaders();
                            const qs =
                              !user && guestLabel.trim()
                                ? `?username=${encodeURIComponent(guestLabel.trim())}`
                                : '';
                            const resp = await fetch(
                              `/api/shares/${encodeURIComponent(item.shareId)}${qs}`,
                              { method: 'DELETE', headers }
                            );
                            if (resp.ok) {
                              setShareLinks((prev) =>
                                prev.map((s) =>
                                  s.shareId === item.shareId
                                    ? { ...s, active: false, revokedAtIso: new Date().toISOString() }
                                    : s
                                )
                              );
                              setShareFeedback(
                                locale === 'en'
                                  ? `Revoked share link ${item.shareId}`
                                  : `已撤销只读分享链接：${item.shareId}`
                              );
                            }
                          } catch {
                            // ignore
                          }
                        }}
                        className="px-2 py-1 rounded border border-rose-200 bg-rose-50 hover:bg-rose-100 text-[11px] font-medium text-rose-700 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ShieldOff className="w-3 h-3" />
                        <span>{locale === 'en' ? 'Revoke' : '撤销'}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Saved Runs Table with Project Folders, Starred Runs & Review Notes */}
      <section
        aria-label={h.savedRunsTitle}
        className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-baseline gap-2.5">
            <h2 className="text-base font-semibold text-slate-900">
              {h.savedRunsTitle} ({filteredSavedRuns.length}/{savedRuns.length})
            </h2>
            <span className="text-xs text-slate-500 font-mono">
              {user ? adv.auth.cloudConnected : adv.auth.localOnly}
            </span>
          </div>

          {savedRuns.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  data-testid="history-search-input"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder={
                    locale === 'en'
                      ? 'Search run, folder, tag, note...'
                      : locale === 'ja'
                        ? '記録・フォルダ・メモを検索...'
                        : '搜索记录、文件夹、标签或备注...'
                  }
                  className="w-full h-8 pl-8 pr-3 text-xs bg-white border border-slate-300 rounded text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
                />
              </div>

              <button
                type="button"
                data-testid="history-starred-filter-btn"
                onClick={() => setStarredOnly((v) => !v)}
                className={`h-8 px-2.5 text-xs font-medium rounded border inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  starredOnly
                    ? 'bg-amber-50 text-amber-800 border-amber-300'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                <Star className={`w-3.5 h-3.5 ${starredOnly ? 'fill-amber-400 text-amber-500' : 'text-slate-400'}`} />
                <span>
                  {locale === 'en' ? 'Starred' : locale === 'ja' ? 'スター付き' : '仅看星标'}
                </span>
                <span className="font-mono text-[11px] tabular-nums">({starredCount})</span>
              </button>

              <select
                data-testid="history-folder-filter"
                value={folderFilter}
                onChange={(e) => setFolderFilter(e.target.value)}
                aria-label={locale === 'en' ? 'Filter by folder' : '按项目文件夹筛选'}
                className="h-8 px-2.5 text-xs bg-white border border-slate-300 rounded text-slate-700 focus:outline-none focus:border-blue-600"
              >
                <option value="ALL">
                  {locale === 'en' ? 'All Project Folders' : locale === 'ja' ? '全フォルダ' : '全部项目文件夹'}
                </option>
                {availableFolders.map((folder) => (
                  <option key={folder} value={folder}>
                    {folder}
                  </option>
                ))}
                <option value="__UNFILED__">
                  {locale === 'en' ? 'Unfiled Runs' : locale === 'ja' ? '未分類' : '未归档文件夹'}
                </option>
              </select>
            </div>
          )}
        </div>

        {savedRuns.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-md">
            {h.emptyRuns}
          </div>
        ) : filteredSavedRuns.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-md">
            {locale === 'en'
              ? 'No saved runs match the current folder/star filter.'
              : locale === 'ja'
                ? '現在のフィルタ条件に一致する記録はありません。'
                : '当前文件夹或星标筛选条件下无匹配的研究记录。'}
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
                {filteredSavedRuns.map((run) => {
                  const isA = run.id === effectiveAId;
                  const isB = run.id === effectiveBId;
                  const isEditingMeta = editingMetaRunId === run.id;
                  return (
                    <React.Fragment key={run.id}>
                      <tr className="hover:bg-slate-50">
                        <td className="py-3 pr-3">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {onUpdateRunMetadata && (
                              <button
                                type="button"
                                data-testid={`history-star-btn-${run.id}`}
                                onClick={() => void handleToggleStar(run)}
                                aria-label={
                                  run.isStarred
                                    ? `Unstar ${run.researchId}`
                                    : `Star ${run.researchId}`
                                }
                                className="p-0.5 text-slate-400 hover:text-amber-500 cursor-pointer"
                              >
                                <Star
                                  className={`w-3.5 h-3.5 ${
                                    run.isStarred ? 'fill-amber-400 text-amber-500' : ''
                                  }`}
                                />
                              </button>
                            )}
                            <span className="font-mono font-semibold text-slate-900">
                              {run.researchId}
                            </span>
                            <span className="font-mono text-blue-700 font-medium">
                              {run.targetSymbol}
                            </span>
                            {run.projectFolder && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-medium bg-slate-100 text-slate-700 border border-slate-200 rounded">
                                <Folder className="w-2.5 h-2.5 text-slate-500" />
                                {run.projectFolder}
                              </span>
                            )}
                            {run.governanceDecision && run.governanceDecision !== 'PENDING' && (
                              <span
                                data-testid={`history-decision-badge-${run.id}`}
                                className={`px-1.5 py-0.5 text-[10px] font-mono font-bold rounded border ${
                                  run.governanceDecision === 'GO'
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    : run.governanceDecision === 'HOLD'
                                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                                      : 'bg-rose-50 text-rose-800 border-rose-200'
                                }`}
                              >
                                {run.governanceDecision}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                            {run.createdAtIso.slice(0, 16).replace('T', ' ')} · {run.candidateCount}{' '}
                            mols · {run.hasAiReport ? h.aiReportBadge : h.noAiReportBadge}
                          </div>
                          {run.tags && run.tags.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {run.tags.map((tag) => (
                                <span
                                  key={tag}
                                  className="px-1.5 py-0.5 text-[10px] font-mono bg-blue-50 text-blue-700 border border-blue-100 rounded"
                                >
                                  #{tag}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-medium text-slate-900">{run.topCandidateName}</div>
                          <div className="text-[11px] text-slate-500 line-clamp-1 max-w-[260px]">
                            {run.researchGoal}
                          </div>
                          {run.reviewNote && (
                            <div className="mt-1 inline-flex items-start gap-1 text-[11px] text-slate-700 bg-amber-50/70 border border-amber-200/80 rounded px-2 py-0.5 max-w-[280px]">
                              <MessageSquare className="w-3 h-3 text-amber-600 shrink-0 mt-0.5" />
                              <span className="line-clamp-2">{run.reviewNote}</span>
                            </div>
                          )}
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
                            ) : run.source === 'server' ? (
                              <Database className="w-3 h-3 text-teal-600" />
                            ) : (
                              <HardDrive className="w-3 h-3 text-slate-400" />
                            )}
                            <span>
                              {run.source === 'cloud'
                                ? h.sourceCloud
                                : run.source === 'server'
                                  ? locale === 'en'
                                    ? 'Server DB'
                                    : locale === 'ja'
                                      ? 'サーバーDB'
                                      : '服务端数据库'
                                  : h.sourceLocal}
                            </span>
                          </span>
                        </td>
                        <td className="py-3 pl-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {onUpdateRunMetadata && (
                              <button
                                type="button"
                                data-testid={`history-edit-meta-btn-${run.id}`}
                                onClick={() => openMetaEditor(run)}
                                className={`px-2 py-1 text-[11px] font-medium rounded border inline-flex items-center gap-1 cursor-pointer ${
                                  isEditingMeta
                                    ? 'bg-slate-900 text-white border-slate-900'
                                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                                }`}
                              >
                                <Folder className="w-3 h-3" />
                                <span>
                                  {locale === 'en'
                                    ? 'Tag / Note'
                                    : locale === 'ja'
                                      ? '分類・メモ'
                                      : '标注 / 文件夹'}
                                </span>
                              </button>
                            )}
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
                      {isEditingMeta && onUpdateRunMetadata && (
                        <tr className="bg-slate-50/90">
                          <td colSpan={7} className="px-4 py-3 border-t border-slate-200">
                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
                              <div className="lg:col-span-4 space-y-1.5">
                                <label
                                  htmlFor={`folder-input-${run.id}`}
                                  className="block text-[11px] font-semibold text-slate-700"
                                >
                                  {locale === 'en'
                                    ? 'Project Folder'
                                    : locale === 'ja'
                                      ? 'プロジェクトフォルダ'
                                      : '项目文件夹归档'}
                                </label>
                                <input
                                  id={`folder-input-${run.id}`}
                                  data-testid="history-meta-folder-input"
                                  type="text"
                                  maxLength={60}
                                  value={folderDraft}
                                  onChange={(e) => setFolderDraft(e.target.value)}
                                  placeholder="e.g. GCK-Lead-Opt"
                                  className="w-full h-8 px-2.5 text-xs bg-white border border-slate-300 rounded text-slate-900 focus:outline-none focus:border-blue-600"
                                />
                                <div className="flex flex-wrap gap-1">
                                  {FOLDER_PRESETS.map((preset) => (
                                    <button
                                      key={preset}
                                      type="button"
                                      onClick={() => setFolderDraft(preset)}
                                      className="px-1.5 py-0.5 text-[10px] font-mono bg-white hover:bg-blue-50 text-slate-600 hover:text-blue-700 border border-slate-200 rounded cursor-pointer"
                                    >
                                      {preset}
                                    </button>
                                  ))}
                                </div>
                              </div>

                              <div className="lg:col-span-3 space-y-1.5">
                                <label
                                  htmlFor={`tags-input-${run.id}`}
                                  className="block text-[11px] font-semibold text-slate-700"
                                >
                                  {locale === 'en'
                                    ? 'Tags (comma-separated)'
                                    : locale === 'ja'
                                      ? 'タグ (カンマ区切り)'
                                      : '标签（逗号分隔，最多 8 个）'}
                                </label>
                                <input
                                  id={`tags-input-${run.id}`}
                                  data-testid="history-meta-tags-input"
                                  type="text"
                                  value={tagsDraft}
                                  onChange={(e) => setTagsDraft(e.target.value)}
                                  placeholder="GCK, low-hypoglycemia, R2"
                                  className="w-full h-8 px-2.5 text-xs bg-white border border-slate-300 rounded text-slate-900 focus:outline-none focus:border-blue-600"
                                />
                              </div>

                              <div className="lg:col-span-5 space-y-1.5">
                                <label
                                  htmlFor={`note-input-${run.id}`}
                                  className="block text-[11px] font-semibold text-slate-700"
                                >
                                  {locale === 'en'
                                    ? 'Review Note'
                                    : locale === 'ja'
                                      ? 'レビューメモ'
                                      : '审评备注'}
                                </label>
                                <div className="flex items-start gap-2">
                                  <input
                                    id={`note-input-${run.id}`}
                                    data-testid="history-meta-note-input"
                                    type="text"
                                    maxLength={600}
                                    value={noteDraft}
                                    onChange={(e) => setNoteDraft(e.target.value)}
                                    placeholder={
                                      locale === 'en'
                                        ? 'e.g. Verified glucose-dependent activation; advance to wet-lab.'
                                        : '例如：确认低糖窗口安全，推进湿实验验证...'
                                    }
                                    className="flex-1 h-8 px-2.5 text-xs bg-white border border-slate-300 rounded text-slate-900 focus:outline-none focus:border-blue-600"
                                  />
                                  <button
                                    type="button"
                                    data-testid="history-meta-save-btn"
                                    disabled={isSavingMeta}
                                    onClick={() => void handleSaveMeta(run)}
                                    className="h-8 px-3 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded inline-flex items-center gap-1 cursor-pointer shrink-0"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                    <span>{locale === 'en' ? 'Save' : '保存'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingMetaRunId(null)}
                                    aria-label="Cancel metadata edit"
                                    className="h-8 px-2 text-slate-500 hover:text-slate-800 bg-white border border-slate-300 rounded cursor-pointer shrink-0"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>

                              {/* Go / Hold / Kill Governance Decision Gate Row */}
                              <div className="lg:col-span-4 space-y-1.5">
                                <label
                                  htmlFor={`decision-select-${run.id}`}
                                  className="block text-[11px] font-semibold text-slate-700"
                                >
                                  {locale === 'en'
                                    ? 'Go / Hold / Kill Decision Gate'
                                    : 'Go / Hold / Kill 项目推进决议'}
                                </label>
                                <select
                                  id={`decision-select-${run.id}`}
                                  data-testid="history-meta-decision-select"
                                  value={decisionDraft}
                                  onChange={(e) => setDecisionDraft(e.target.value as GovernanceDecision)}
                                  className="w-full h-8 px-2.5 text-xs font-mono font-semibold bg-white border border-slate-300 rounded text-slate-900"
                                >
                                  <option value="PENDING">PENDING · 待审评</option>
                                  <option value="GO">GO · 批准推进湿实验</option>
                                  <option value="HOLD">HOLD · 暂缓需定向改构</option>
                                  <option value="KILL">KILL · 临床机制否决终止</option>
                                </select>
                              </div>
                              <div className="lg:col-span-8 space-y-1.5">
                                <label
                                  htmlFor={`rationale-input-${run.id}`}
                                  className="block text-[11px] font-semibold text-slate-700"
                                >
                                  {locale === 'en'
                                    ? 'Decision Gate Rationale'
                                    : '决议门控理由（归档留痕）'}
                                </label>
                                <input
                                  id={`rationale-input-${run.id}`}
                                  data-testid="history-meta-rationale-input"
                                  type="text"
                                  maxLength={600}
                                  value={rationaleDraft}
                                  onChange={(e) => setRationaleDraft(e.target.value)}
                                  placeholder={
                                    locale === 'en'
                                      ? 'Record scientific justification for GO / HOLD / KILL decision...'
                                      : '记录批准、暂缓或终止该项目的核心科学依据...'
                                  }
                                  className="w-full h-8 px-2.5 text-xs bg-white border border-slate-300 rounded text-slate-900 focus:outline-none focus:border-blue-600"
                                />
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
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
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-semibold text-slate-900">
                      {hd.rankShiftTitle} ({comparison.candidateRankDiffs.length})
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">{hd.rankShiftSubtitle}</p>
                  </div>
                  {comparison.candidateRankDiffs.length > 25 && (
                    <button
                      type="button"
                      onClick={() => setShowAllRankDiffs((v) => !v)}
                      className="px-2.5 py-1 text-[11px] font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded cursor-pointer"
                    >
                      {showAllRankDiffs
                        ? locale === 'en'
                          ? 'Show Top 25'
                          : '仅看 Top 25'
                        : locale === 'en'
                          ? `Show All (${comparison.candidateRankDiffs.length})`
                          : `展开全部 (${comparison.candidateRankDiffs.length})`}
                    </button>
                  )}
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
                      {(showAllRankDiffs
                        ? comparison.candidateRankDiffs
                        : comparison.candidateRankDiffs.slice(0, 25)
                      ).map((cd) => (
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
