import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bot,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Compass,
  Dna,
  Download,
  FileDown,
  FileSpreadsheet,
  Filter,
  FlaskConical,
  LayoutGrid,
  Minimize2,
  Pencil,
  Plus,
  Presentation,
  Save,
  Scissors,
  Search,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { MAX_WORKSPACE_CANDIDATES } from '../scientific/batchImport';
import {
  buildCandidatesSubsetCsv,
  buildEvaluationLookup,
  computeCandidateFilterCounts,
  filterCandidatesByTriage,
  keepTopNCandidates,
  pruneHighRiskOrVetoCandidates,
  removeSelectedCandidates,
  type CandidateQuickFilter,
} from '../scientific/batchTriage';
import { exportCandidatesSdf } from '../scientific/chemExport';
import { useI18n } from '../i18n/I18nContext';
import { ADVANCED_TRANSLATIONS } from '../i18n/advancedTranslations';
import { V117_COPY } from '../i18n/v117Translations';
import { V122_COPY } from '../i18n/v122Translations';
import { V124_COPY } from '../i18n/v124Translations';
import {
  buildSessionSnapshotJson,
  parseAndValidateSessionSnapshot,
  type ResearchSessionSnapshot,
} from '../scientific/v122Engine';
import type { VhtsInputCompound, VhtsScreeningResult } from '../scientific/v117Engine';
import { BatchImportPanel } from './BatchImportPanel';
import { CustomTargetOnboardingModal } from './CustomTargetOnboardingModal';
import { LibrarySanitizerModal } from './LibrarySanitizerModal';
import { LiveBiomedLookup } from './LiveBiomedLookup';
import { LiveBioDatabasesCard } from './LiveBioDatabasesCard';
import { MoaLeadOptimizerCard } from './MoaLeadOptimizerCard';
import { MultiMoleculeCompareModal } from './MultiMoleculeCompareModal';
import { TargetMechanismKineticsCard } from './TargetMechanismKineticsCard';
import { VhtsFunnelCard, type LiftedVhtsSession } from './VhtsFunnelCard';
import type { CopilotAction } from '../scientific/medchemCopilotEngine';
import {
  applyMultiAxisCandidateFilter,
  DEFAULT_MULTI_AXIS_FILTER,
  isMultiAxisFilterActive,
  type MultiAxisFilterCriteria,
} from '../scientific/candidateFilterEngine';
import { downloadResearchDossierXlsx } from '../scientific/xlsxExport';
import type { WetLabMeasurement } from '../scientific/dmtaEngine';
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
import type { TppRuleProfile } from '../scientific/v130PortfolioElnEngine';
import { TppRuleProfileBar } from './TppRuleProfileBar';

interface ResearchWorkspaceProps {
  selectedTarget: ProteinTarget;
  customTargets: ProteinTarget[];
  onChangeTarget: (targetId: string) => void;
  onLoadLiveTarget: (target: ProteinTarget) => void;
  candidates: CandidateInputItem[];
  onAddCandidate: (name: string, smiles: string) => string | null;
  onBatchImportCandidates: (items: CandidateInputItem[]) => void;
  onReplaceCandidates?: (items: CandidateInputItem[], reasonLabel?: string) => void;
  onRemoveCandidate: (id: string) => void;
  researchGoal: string;
  onChangeResearchGoal: (goal: string) => void;
  tasks: ResearchTaskFlags;
  onToggleTask: (key: keyof ResearchTaskFlags) => void;
  onRunWorkflow: () => void;
  isRunning: boolean;
  batchProgress?: { completed: number; total: number; stage: string } | null;
  onCancelWorkflow?: () => void;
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
  onRestoreSessionSnapshot?: (snapshot: ResearchSessionSnapshot) => void;
  vhtsSession?: LiftedVhtsSession | null;
  onRunVhtsScreening?: (payload: {
    source: 'builtin' | 'custom';
    compounds: VhtsInputCompound[];
    autoSync: boolean;
    syncLimit: number;
    syncMode: 'replace' | 'append';
  }) => { result: VhtsScreeningResult; durationMs: number; syncedCount: number };
  onRestoreDefaultCandidates?: () => void;
  wetLabMeasurements?: WetLabMeasurement[];
  viewDensity?: 'concise' | 'expert';
  onToggleViewDensity?: () => void;
  onOpenBoardroomDeck?: () => void;
  onOpenCopilot?: () => void;
  onOpenGuidedTour?: () => void;
  copilotCommand?: { id: number; action: CopilotAction } | null;
  activeTppProfile?: TppRuleProfile;
  customTppProfiles?: TppRuleProfile[];
  onSelectTppProfile?: (profileId: string) => void;
  onSaveCustomTppProfile?: (profile: TppRuleProfile) => void;
}

export const ResearchWorkspace: React.FC<ResearchWorkspaceProps> = ({
  selectedTarget,
  customTargets,
  onChangeTarget,
  onLoadLiveTarget,
  candidates,
  onAddCandidate,
  onBatchImportCandidates,
  onReplaceCandidates,
  onRemoveCandidate,
  researchGoal,
  onChangeResearchGoal,
  tasks,
  onToggleTask,
  onRunWorkflow,
  isRunning,
  batchProgress,
  onCancelWorkflow,
  onSaveRun,
  isSavingRun,
  saveFeedback,
  currentRun,
  onNavigateTab,
  onInspectMolecule,
  onPinMolecule,
  pinnedSmilesSet,
  onRestoreSessionSnapshot,
  vhtsSession,
  onRunVhtsScreening,
  onRestoreDefaultCandidates,
  wetLabMeasurements = [],
  viewDensity = 'expert',
  onToggleViewDensity,
  onOpenBoardroomDeck,
  onOpenCopilot,
  onOpenGuidedTour,
  copilotCommand,
  activeTppProfile,
  customTppProfiles = [],
  onSelectTppProfile,
  onSaveCustomTppProfile,
}) => {
  const { locale, t } = useI18n();
  const adv = ADVANCED_TRANSLATIONS[locale];
  const v117Vhts = V117_COPY[locale].vhtsFunnel;
  const v122Sar = V122_COPY[locale].sarAndArchive;
  const [newName, setNewName] = useState('');
  const [newSmiles, setNewSmiles] = useState('');
  const [addError, setAddError] = useState<string | null>(null);
  const [showFullSeq, setShowFullSeq] = useState(false);
  const [snapshotNotice, setSnapshotNotice] = useState<{ kind: 'ok' | 'err'; msg: string } | null>(null);
  const [candidateSearch, setCandidateSearch] = useState('');
  const [candidateFilter, setCandidateFilter] = useState<CandidateQuickFilter>('ALL');
  const [selectedCandidateIds, setSelectedCandidateIds] = useState<Set<string>>(() => new Set());
  const [candidatePageSize, setCandidatePageSize] = useState<'all' | 25 | 50 | 100>('all');
  const [candidatePage, setCandidatePage] = useState(1);
  const [rankingPageSize, setRankingPageSize] = useState<25 | 50 | 100 | 'all'>(25);
  const [rankingPage, setRankingPage] = useState(1);
  const [customTargetModalOpen, setCustomTargetModalOpen] = useState(false);
  const [multiFilterOpen, setMultiFilterOpen] = useState(false);
  const [multiFilter, setMultiFilter] = useState<MultiAxisFilterCriteria>(DEFAULT_MULTI_AXIS_FILTER);
  const [multiCompareOpen, setMultiCompareOpen] = useState(false);
  const [sanitizerOpen, setSanitizerOpen] = useState(false);
  const [expandConciseExtras, setExpandConciseExtras] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!copilotCommand) return;
    const { action } = copilotCommand;
    if (action.type === 'apply_filter') {
      setMultiFilter((prev) => ({ ...prev, ...action.criteria }));
      setMultiFilterOpen(true);
      setCandidatePage(1);
      setSnapshotNotice({
        kind: 'ok',
        msg: locale === 'en' ? `Copilot applied filter: ${action.label}` : `AI 副驾驶已执行筛选：${action.label}`,
      });
    } else if (action.type === 'reset_filter') {
      setMultiFilter(DEFAULT_MULTI_AXIS_FILTER);
      setCandidatePage(1);
    } else if (action.type === 'open_compare') {
      if (action.moleculeIds && action.moleculeIds.length >= 2) {
        setSelectedCandidateIds(new Set(action.moleculeIds));
      }
      setMultiCompareOpen(true);
    } else if (action.type === 'open_sanitizer') {
      setSanitizerOpen(true);
    }
  }, [copilotCommand, locale]);

  const evaluationLookup = useMemo(
    () => buildEvaluationLookup(currentRun.evaluations),
    [currentRun.evaluations]
  );

  const filterCounts = useMemo(
    () => computeCandidateFilterCounts(candidates, currentRun.evaluations),
    [candidates, currentRun.evaluations]
  );

  const baseFilteredCandidates = useMemo(
    () =>
      filterCandidatesByTriage(
        candidates,
        currentRun.evaluations,
        candidateFilter,
        candidateSearch,
        (item) => localizeCandidateName(item.id, item.name, locale)
      ),
    [candidates, currentRun.evaluations, candidateFilter, candidateSearch, locale]
  );

  const multiFilterActive = useMemo(() => isMultiAxisFilterActive(multiFilter), [multiFilter]);

  const filteredCandidates = useMemo(
    () => applyMultiAxisCandidateFilter(baseFilteredCandidates, multiFilter),
    [baseFilteredCandidates, multiFilter]
  );

  const activeSelectedIds = useMemo(() => {
    const valid = new Set(candidates.map((c) => c.id));
    const next = new Set<string>();
    for (const id of selectedCandidateIds) {
      if (valid.has(id)) next.add(id);
    }
    return next;
  }, [candidates, selectedCandidateIds]);

  const comparedEvaluations = useMemo(() => {
    if (activeSelectedIds.size >= 2) {
      return candidates
        .filter((c) => activeSelectedIds.has(c.id))
        .map((c) => evaluationLookup.get(c.id))
        .filter((ev): ev is NonNullable<typeof ev> => Boolean(ev))
        .slice(0, 5);
    }
    const fromFiltered = filteredCandidates
      .map((entry) => entry.evaluation)
      .filter((ev): ev is NonNullable<typeof ev> => Boolean(ev))
      .slice(0, 3);
    return fromFiltered.length >= 2 ? fromFiltered : currentRun.evaluations.slice(0, 3);
  }, [activeSelectedIds, candidates, evaluationLookup, filteredCandidates, currentRun.evaluations]);

  const toggleSelectCandidate = (id: string) => {
    setSelectedCandidateIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleToggleSelectAllFiltered = () => {
    const filteredIds = filteredCandidates.map((e) => e.item.id);
    const allSelected =
      filteredIds.length > 0 && filteredIds.every((id) => activeSelectedIds.has(id));
    setSelectedCandidateIds((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        filteredIds.forEach((id) => next.delete(id));
      } else {
        filteredIds.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  const handleBulkPruneHighRisk = () => {
    if (!onReplaceCandidates) return;
    const { next: kept, removedCount } = pruneHighRiskOrVetoCandidates(
      candidates,
      currentRun.evaluations
    );
    if (removedCount === 0) {
      setSnapshotNotice({
        kind: 'ok',
        msg: locale === 'en' ? 'No high-risk or mechanism-vetoed candidates to remove.' : '当前列表无高风险或机制否决分子可剔除。',
      });
      return;
    }
    onReplaceCandidates(kept, `Pruned ${removedCount} high-risk/vetoed`);
    setSelectedCandidateIds(new Set());
    setCandidateFilter('ALL');
    setSnapshotNotice({
      kind: 'ok',
      msg:
        locale === 'en'
          ? `Removed ${removedCount} high-risk/vetoed candidates (${kept.length} remaining).`
          : `已一键剔除 ${removedCount} 条高风险/过激否决分子，剩余 ${kept.length} 条。`,
    });
  };

  const handleBulkKeepTop30 = () => {
    if (!onReplaceCandidates) return;
    const { next: kept, removedCount } = keepTopNCandidates(candidates, currentRun.evaluations, 30);
    if (removedCount === 0) return;
    onReplaceCandidates(kept, `Kept Top ${kept.length}`);
    setSelectedCandidateIds(new Set());
    setCandidateFilter('ALL');
    setSnapshotNotice({
      kind: 'ok',
      msg:
        locale === 'en'
          ? `Retained Top ${kept.length} ranked candidates (trimmed ${removedCount}).`
          : `已仅保留排名前 ${kept.length} 条候选分子（精简 ${removedCount} 条）。`,
    });
  };

  const handleBulkRemoveSelected = () => {
    if (!onReplaceCandidates || activeSelectedIds.size === 0) return;
    const { next: kept, removedCount } = removeSelectedCandidates(candidates, activeSelectedIds);
    onReplaceCandidates(kept, `Removed ${removedCount} selected`);
    setSelectedCandidateIds(new Set());
    setSnapshotNotice({
      kind: 'ok',
      msg:
        locale === 'en'
          ? `Removed ${removedCount} selected candidates (${kept.length} remaining).`
          : `已删除所选 ${removedCount} 条候选分子，剩余 ${kept.length} 条。`,
    });
  };

  const triggerDownloadText = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const getExportSubset = (): CandidateInputItem[] => {
    if (activeSelectedIds.size > 0) {
      return candidates.filter((c) => activeSelectedIds.has(c.id));
    }
    return filteredCandidates.map((e) => e.item);
  };

  const handleExportSubsetCsv = () => {
    const subset = getExportSubset();
    const csv = buildCandidatesSubsetCsv(subset, currentRun.evaluations, selectedTarget.symbol);
    const slug = selectedTarget.symbol.replace(/[^a-zA-Z0-9_-]+/g, '_');
    triggerDownloadText(csv, `${slug}_candidates_${subset.length}.csv`, 'text/csv;charset=utf-8');
    setSnapshotNotice({
      kind: 'ok',
      msg:
        locale === 'en'
          ? `Exported ${subset.length} candidates to CSV.`
          : `已导出 ${subset.length} 条候选分子 CSV 列表。`,
    });
  };

  const handleExportSubsetSdf = () => {
    const subset = getExportSubset();
    const subsetEvals = subset
      .map((c) => evaluationLookup.get(c.id))
      .filter((ev): ev is NonNullable<typeof ev> => Boolean(ev));
    if (subsetEvals.length === 0) {
      setSnapshotNotice({
        kind: 'err',
        msg: locale === 'en' ? 'Run evaluation first to generate 3D-ready SDF coordinates.' : '请先运行评估工作流以生成可导出的 SDF 分子数据。',
      });
      return;
    }
    const sdf = exportCandidatesSdf(subsetEvals, selectedTarget);
    const slug = selectedTarget.symbol.replace(/[^a-zA-Z0-9_-]+/g, '_');
    triggerDownloadText(sdf, `${slug}_candidates_${subsetEvals.length}.sdf`, 'chemical/x-mdl-sdfile;charset=utf-8');
    setSnapshotNotice({
      kind: 'ok',
      msg:
        locale === 'en'
          ? `Exported ${subsetEvals.length} evaluated candidates to SDF.`
          : `已导出 ${subsetEvals.length} 条候选分子至标准 SDF 结构文件。`,
    });
  };

  const candidateTotalPages =
    candidatePageSize === 'all'
      ? 1
      : Math.max(1, Math.ceil(filteredCandidates.length / candidatePageSize));
  const safeCandidatePage = Math.min(candidatePage, candidateTotalPages);
  const visibleCandidates = useMemo(() => {
    if (candidatePageSize === 'all') return filteredCandidates;
    const start = (safeCandidatePage - 1) * candidatePageSize;
    return filteredCandidates.slice(start, start + candidatePageSize);
  }, [filteredCandidates, candidatePageSize, safeCandidatePage]);

  const rankingTotalPages =
    rankingPageSize === 'all'
      ? 1
      : Math.max(1, Math.ceil(currentRun.evaluations.length / rankingPageSize));
  const safeRankingPage = Math.min(rankingPage, rankingTotalPages);
  const visibleEvaluations = useMemo(() => {
    if (rankingPageSize === 'all') return currentRun.evaluations;
    const start = (safeRankingPage - 1) * rankingPageSize;
    return currentRun.evaluations.slice(start, start + rankingPageSize);
  }, [currentRun.evaluations, rankingPageSize, safeRankingPage]);

  const handleExportSessionJson = () => {
    const json = buildSessionSnapshotJson({
      target: selectedTarget,
      researchGoal,
      candidates,
      tasks,
    });
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${currentRun.researchId}_${selectedTarget.symbol.replace(/[^a-zA-Z0-9_-]+/g, '_')}_session.json`;
    a.click();
    URL.revokeObjectURL(url);
    setSnapshotNotice({ kind: 'ok', msg: v122Sar.exportSuccess });
  };

  const handleImportSessionFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    const res = parseAndValidateSessionSnapshot(text);
    if (!res.ok) {
      setSnapshotNotice({ kind: 'err', msg: res.error });
      return;
    }
    if (onRestoreSessionSnapshot) {
      onRestoreSessionSnapshot(res.snapshot);
      setSnapshotNotice({
        kind: 'ok',
        msg: `${v122Sar.importSuccessPrefix}${res.snapshot.target.symbol} (${res.snapshot.candidates.length})`,
      });
    }
  };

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
            <div
              data-testid="workspace-candidate-count"
              className="font-mono font-semibold text-sm tabular-nums text-slate-900 flex items-center gap-1.5"
            >
              <span>
                {candidates.length} {t.workspace.candidateUnit}
              </span>
              {currentRun.vhtsSummary && (
                <span
                  data-testid="workspace-vhts-badge"
                  className="text-[10px] px-1.5 py-0.5 rounded bg-blue-50 border border-blue-200 text-blue-800 font-semibold"
                >
                  {v117Vhts.vhtsBadgePrefix} {currentRun.vhtsSummary.totalInputCount}→
                  {currentRun.vhtsSummary.syncedCount}
                </span>
              )}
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
          <button
            type="button"
            data-testid="export-xlsx-dossier-btn"
            onClick={() => {
              const filename = downloadResearchDossierXlsx({
                run: currentRun,
                researchGoal,
                wetLabMeasurements,
              });
              setSnapshotNotice({
                kind: 'ok',
                msg:
                  locale === 'en'
                    ? `Exported multi-sheet Excel dossier (${filename})`
                    : `已导出多工作表 Excel 科研包：${filename}`,
              });
            }}
            className="h-9 px-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
            <span>{locale === 'en' ? 'Excel (.xlsx)' : '导出 Excel (.xlsx)'}</span>
          </button>
          {onOpenBoardroomDeck && (
            <button
              type="button"
              data-testid="open-boardroom-deck-btn"
              onClick={onOpenBoardroomDeck}
              className="h-9 px-3 inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors cursor-pointer whitespace-nowrap"
            >
              <Presentation className="w-3.5 h-3.5 text-sky-400" />
              <span>{locale === 'en' ? 'Boardroom PDF' : '立项 PPT / PDF'}</span>
            </button>
          )}
          {onToggleViewDensity && (
            <button
              type="button"
              onClick={onToggleViewDensity}
              className="md:hidden h-9 px-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-md cursor-pointer whitespace-nowrap"
            >
              {viewDensity === 'concise' ? <Minimize2 className="w-3.5 h-3.5" /> : <LayoutGrid className="w-3.5 h-3.5" />}
              <span>{viewDensity === 'concise' ? '精简视图' : '专家视图'}</span>
            </button>
          )}
          <button
            type="button"
            data-testid="session-export-json-btn"
            onClick={handleExportSessionJson}
            className="h-9 px-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-slate-600" />
            <span>{v122Sar.exportSessionBtn}</span>
          </button>
          <button
            type="button"
            data-testid="session-import-json-btn"
            onClick={() => fileInputRef.current?.click()}
            className="h-9 px-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md transition-colors cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5 text-slate-600" />
            <span>{v122Sar.importSessionBtn}</span>
          </button>
          <input
            ref={fileInputRef}
            data-testid="session-import-json-input"
            type="file"
            accept="application/json,.json"
            onChange={handleImportSessionFile}
            className="hidden"
          />
        </div>
      </div>

      {snapshotNotice && (
        <div
          role="status"
          data-testid="session-snapshot-notice"
          className={`text-xs font-medium rounded-md px-3.5 py-2 flex items-center justify-between gap-3 border ${
            snapshotNotice.kind === 'ok'
              ? 'text-blue-800 bg-blue-50 border-blue-200'
              : 'text-rose-800 bg-rose-50 border-rose-200'
          }`}
        >
          <span>{snapshotNotice.kind === 'ok' ? '● ' : '✖ '}{snapshotNotice.msg}</span>
          <button
            type="button"
            onClick={() => setSnapshotNotice(null)}
            className="text-xs underline cursor-pointer shrink-0"
          >
            ×
          </button>
        </div>
      )}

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

      {/* v1.30.0: Custom Corporate TPP Rule Engine & Live Compliance Strip */}
      {activeTppProfile && onSelectTppProfile && onSaveCustomTppProfile && (
        <TppRuleProfileBar
          evaluations={currentRun.evaluations}
          activeProfile={activeTppProfile}
          customProfiles={customTppProfiles}
          onSelectProfile={onSelectTppProfile}
          onSaveCustomProfile={onSaveCustomTppProfile}
        />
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
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="target-select"
                  className="block text-xs font-medium text-slate-700"
                >
                  {t.workspace.selectTargetLabel}
                </label>
                <button
                  type="button"
                  data-testid="custom-target-open-btn"
                  onClick={() => setCustomTargetModalOpen(true)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:text-blue-800 hover:underline cursor-pointer"
                >
                  <Dna className="w-3 h-3" />
                  <span>{locale === 'en' ? '+ New Custom Target' : '+ 自定义新靶点建项'}</span>
                </button>
              </div>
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
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-slate-900">
                  {t.workspace.sec02Title}
                </h2>
                {currentRun.vhtsSummary && onRestoreDefaultCandidates && (
                  <button
                    type="button"
                    data-testid="workspace-restore-default-btn"
                    onClick={onRestoreDefaultCandidates}
                    className="text-[11px] font-medium text-blue-700 hover:underline cursor-pointer"
                  >
                    {v117Vhts.restoreDefaultBtn}
                  </button>
                )}
              </div>
              <span
                data-testid="candidate-list-capacity"
                className="text-xs font-mono tabular-nums text-slate-500"
              >
                {candidates.length} / {MAX_WORKSPACE_CANDIDATES}
              </span>
            </div>

            {/* Quick-Filter Triage Bar & Bulk Actions */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Candidate quick filters">
                {(
                  [
                    {
                      key: 'ALL' as const,
                      label: locale === 'en' ? 'All' : locale === 'ja' ? '全て' : '全部',
                      count: filterCounts.ALL,
                    },
                    {
                      key: 'LOW_RISK' as const,
                      label: locale === 'en' ? 'Low Risk' : locale === 'ja' ? '低リスク' : '低风险',
                      count: filterCounts.LOW_RISK,
                    },
                    {
                      key: 'MOA_OPTIMAL' as const,
                      label: locale === 'en' ? 'MoA Pass' : locale === 'ja' ? '機序適合' : '机制通过',
                      count: filterCounts.MOA_OPTIMAL,
                    },
                    {
                      key: 'LIPINSKI_ZERO' as const,
                      label: 'Lipinski 0',
                      count: filterCounts.LIPINSKI_ZERO,
                    },
                    {
                      key: 'HIGH_RISK_OR_VETO' as const,
                      label: locale === 'en' ? 'High Risk/Veto' : locale === 'ja' ? '高リスク/棄却' : '高风险/过激',
                      count: filterCounts.HIGH_RISK_OR_VETO,
                    },
                  ] as const
                ).map((tab) => {
                  const active = candidateFilter === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      data-testid={`candidate-filter-${tab.key.toLowerCase()}`}
                      onClick={() => {
                        setCandidateFilter(tab.key);
                        setCandidatePage(1);
                      }}
                      className={`px-2 py-1 rounded text-[11px] font-medium border transition-colors cursor-pointer inline-flex items-center gap-1 ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900'
                          : tab.key === 'HIGH_RISK_OR_VETO' && tab.count > 0
                            ? 'bg-rose-50/70 text-rose-700 border-rose-200 hover:bg-rose-100/70'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <span>{tab.label}</span>
                      <span className="font-mono tabular-nums opacity-80">{tab.count}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-1.5 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 text-[11px]">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="select-all-filtered-btn"
                    onClick={handleToggleSelectAllFiltered}
                    className="px-2 py-0.5 rounded border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-medium cursor-pointer"
                  >
                    {filteredCandidates.length > 0 &&
                    filteredCandidates.every((e) => activeSelectedIds.has(e.item.id))
                      ? locale === 'en'
                        ? 'Unselect'
                        : '取消全选'
                      : locale === 'en'
                        ? 'Select Filtered'
                        : '全选当前'}
                  </button>
                  {activeSelectedIds.size > 0 && onReplaceCandidates && (
                    <button
                      type="button"
                      data-testid="remove-selected-candidates-btn"
                      onClick={handleBulkRemoveSelected}
                      className="px-2 py-0.5 rounded border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-medium cursor-pointer"
                    >
                      {locale === 'en'
                        ? `Delete (${activeSelectedIds.size})`
                        : `删除所选 (${activeSelectedIds.size})`}
                    </button>
                  )}
                  {onReplaceCandidates && filterCounts.HIGH_RISK_OR_VETO > 0 && (
                    <button
                      type="button"
                      data-testid="prune-high-risk-btn"
                      onClick={handleBulkPruneHighRisk}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 font-medium cursor-pointer"
                    >
                      <Scissors className="w-3 h-3" />
                      <span>{locale === 'en' ? 'Prune Risk/Veto' : '剔除高风险/过激'}</span>
                    </button>
                  )}
                  {onReplaceCandidates && candidates.length > 30 && (
                    <button
                      type="button"
                      data-testid="keep-top30-btn"
                      onClick={handleBulkKeepTop30}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-800 font-medium cursor-pointer"
                    >
                      <Filter className="w-3 h-3" />
                      <span>{locale === 'en' ? 'Keep Top 30' : '仅留 Top 30'}</span>
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1">
                  {onOpenCopilot && (
                    <button
                      type="button"
                      data-testid="workspace-open-copilot-btn"
                      onClick={onOpenCopilot}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 font-medium cursor-pointer"
                    >
                      <Bot className="w-3 h-3" />
                      <span>{locale === 'en' ? 'Copilot' : 'AI 副驾驶'}</span>
                    </button>
                  )}
                  {onOpenGuidedTour && (
                    <button
                      type="button"
                      data-testid="workspace-guided-tour-btn"
                      onClick={onOpenGuidedTour}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-800 font-medium cursor-pointer"
                    >
                      <Compass className="w-3 h-3" />
                      <span>{locale === 'en' ? '60s Tour' : '60s 导览'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="open-library-sanitizer-btn"
                    onClick={() => setSanitizerOpen(true)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-800 font-medium cursor-pointer"
                  >
                    <FlaskConical className="w-3 h-3" />
                    <span>{locale === 'en' ? 'Sanitize' : '清洗脱盐'}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="multi-axis-filter-toggle"
                    onClick={() => setMultiFilterOpen((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border font-medium cursor-pointer ${
                      multiFilterActive || multiFilterOpen
                        ? 'bg-blue-700 text-white border-blue-700'
                        : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-700'
                    }`}
                  >
                    <SlidersHorizontal className="w-3 h-3" />
                    <span>{locale === 'en' ? 'Funnel' : '多维筛选'}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="open-multi-compare-btn"
                    onClick={() => setMultiCompareOpen(true)}
                    disabled={comparedEvaluations.length < 2}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-blue-200 bg-blue-50 hover:bg-blue-100 disabled:opacity-40 text-blue-800 font-medium cursor-pointer"
                  >
                    <Columns3 className="w-3 h-3" />
                    <span>
                      {locale === 'en'
                        ? `Compare (${activeSelectedIds.size >= 2 ? Math.min(5, activeSelectedIds.size) : comparedEvaluations.length})`
                        : `雷达对比 (${activeSelectedIds.size >= 2 ? Math.min(5, activeSelectedIds.size) : comparedEvaluations.length})`}
                    </span>
                  </button>
                  <button
                    type="button"
                    data-testid="export-filtered-xlsx-btn"
                    onClick={() => {
                      const subset = getExportSubset();
                      const subsetEvals = subset
                        .map((c) => evaluationLookup.get(c.id))
                        .filter((ev): ev is NonNullable<typeof ev> => Boolean(ev));
                      if (subsetEvals.length === 0) return;
                      const fname = downloadResearchDossierXlsx({
                        run: { ...currentRun, evaluations: subsetEvals },
                        researchGoal: `${researchGoal} [Filtered Subset: ${subsetEvals.length}]`,
                        wetLabMeasurements,
                      });
                      setSnapshotNotice({
                        kind: 'ok',
                        msg:
                          locale === 'en'
                            ? `Exported ${subsetEvals.length} filtered candidates (${fname})`
                            : `已导出当前筛选的 ${subsetEvals.length} 条子集 Excel：${fname}`,
                      });
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-medium cursor-pointer"
                    title={locale === 'en' ? 'Export filtered subset to Excel' : '导出当前筛选子集 Excel'}
                  >
                    <FileSpreadsheet className="w-3 h-3" />
                    <span>XLSX</span>
                  </button>
                  <button
                    type="button"
                    data-testid="export-subset-csv-btn"
                    onClick={handleExportSubsetCsv}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-medium cursor-pointer"
                    title={locale === 'en' ? 'Export filtered or selected CSV' : '导出当前筛选/所选子集 CSV'}
                  >
                    <FileDown className="w-3 h-3" />
                    <span>CSV</span>
                  </button>
                  <button
                    type="button"
                    data-testid="export-subset-sdf-btn"
                    onClick={handleExportSubsetSdf}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-medium cursor-pointer"
                    title={locale === 'en' ? 'Export filtered or selected SDF' : '导出当前筛选/所选子集 SDF'}
                  >
                    <Download className="w-3 h-3" />
                    <span>SDF</span>
                  </button>
                </div>
              </div>

              {/* Multi-Axis Quantitative Funnel Filter Panel */}
              {multiFilterOpen && (
                <div
                  data-testid="multi-axis-filter-panel"
                  className="bg-blue-50/40 border border-blue-200 rounded-lg p-3 space-y-2.5 text-[11px]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-blue-950">
                      {locale === 'en'
                        ? `Multi-Axis Funnel (${filteredCandidates.length} / ${candidates.length} matched)`
                        : `多条件组合漏斗筛选（当前命中 ${filteredCandidates.length} / ${candidates.length} 条）`}
                    </span>
                    <button
                      type="button"
                      data-testid="multi-axis-filter-reset"
                      onClick={() => {
                        setMultiFilter(DEFAULT_MULTI_AXIS_FILTER);
                        setCandidatePage(1);
                      }}
                      className="text-blue-700 hover:underline font-medium cursor-pointer"
                    >
                      {locale === 'en' ? 'Reset' : '重置条件'}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-2 font-mono tabular-nums">
                    <label className="space-y-0.5">
                      <div className="flex justify-between text-slate-700">
                        <span>MW ≤</span>
                        <span className="font-semibold text-blue-800">{multiFilter.maxMw} Da</span>
                      </div>
                      <input
                        type="range"
                        data-testid="filter-slider-mw"
                        min={220}
                        max={700}
                        step={10}
                        value={multiFilter.maxMw}
                        onChange={(e) => {
                          setMultiFilter((f) => ({ ...f, maxMw: Number(e.target.value) }));
                          setCandidatePage(1);
                        }}
                        className="w-full accent-blue-700 cursor-pointer"
                      />
                    </label>
                    <label className="space-y-0.5">
                      <div className="flex justify-between text-slate-700">
                        <span>LogS ≥</span>
                        <span className="font-semibold text-blue-800">{multiFilter.minLogS.toFixed(1)}</span>
                      </div>
                      <input
                        type="range"
                        data-testid="filter-slider-logs"
                        min={-7.5}
                        max={-1.0}
                        step={0.5}
                        value={multiFilter.minLogS}
                        onChange={(e) => {
                          setMultiFilter((f) => ({ ...f, minLogS: Number(e.target.value) }));
                          setCandidatePage(1);
                        }}
                        className="w-full accent-blue-700 cursor-pointer"
                      />
                    </label>
                    <label className="space-y-0.5">
                      <div className="flex justify-between text-slate-700">
                        <span>Tox21 ≤</span>
                        <span className="font-semibold text-blue-800">{multiFilter.maxToxPct}%</span>
                      </div>
                      <input
                        type="range"
                        data-testid="filter-slider-tox"
                        min={15}
                        max={100}
                        step={5}
                        value={multiFilter.maxToxPct}
                        onChange={(e) => {
                          setMultiFilter((f) => ({ ...f, maxToxPct: Number(e.target.value) }));
                          setCandidatePage(1);
                        }}
                        className="w-full accent-blue-700 cursor-pointer"
                      />
                    </label>
                    <label className="space-y-0.5">
                      <div className="flex justify-between text-slate-700">
                        <span>MoA ≥</span>
                        <span className="font-semibold text-blue-800">{multiFilter.minMoaScore}</span>
                      </div>
                      <input
                        type="range"
                        data-testid="filter-slider-moa"
                        min={0}
                        max={90}
                        step={5}
                        value={multiFilter.minMoaScore}
                        onChange={(e) => {
                          setMultiFilter((f) => ({ ...f, minMoaScore: Number(e.target.value) }));
                          setCandidatePage(1);
                        }}
                        className="w-full accent-blue-700 cursor-pointer"
                      />
                    </label>
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-blue-200/70">
                    <span className="text-slate-700 font-sans">
                      {locale === 'en' ? 'Max Lipinski Violations:' : 'Lipinski 最大违背数：'}
                    </span>
                    <div className="inline-flex items-center gap-1">
                      {[0, 1, 2, 4].map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => {
                            setMultiFilter((f) => ({ ...f, maxLipinskiViolations: v }));
                            setCandidatePage(1);
                          }}
                          className={`px-2 py-0.5 rounded font-mono border cursor-pointer ${
                            multiFilter.maxLipinskiViolations === v
                              ? 'bg-blue-700 text-white border-blue-700'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {v === 4 ? (locale === 'en' ? 'Any' : '不限') : `≤${v}`}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {candidates.length > 8 && (
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[160px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    data-testid="candidate-list-search"
                    value={candidateSearch}
                    onChange={(e) => {
                      setCandidateSearch(e.target.value);
                      setCandidatePage(1);
                    }}
                    placeholder={
                      locale === 'ja'
                        ? '名称・ID・SMILES で検索...'
                        : locale === 'en'
                          ? 'Filter by name, ID, or SMILES...'
                          : '搜索分子名称、ID 或 SMILES...'
                    }
                    aria-label={
                      locale === 'ja'
                        ? '候補分子を検索'
                        : locale === 'en'
                          ? 'Filter candidate molecules'
                          : '筛选候选分子列表'
                    }
                    className="w-full h-8 pl-8 pr-2.5 text-xs bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-blue-600"
                  />
                </div>
                <select
                  aria-label={
                    locale === 'ja'
                      ? '表示件数'
                      : locale === 'en'
                        ? 'Candidate list display mode'
                        : '候选分子显示模式'
                  }
                  data-testid="candidate-list-viewmode"
                  value={String(candidatePageSize)}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCandidatePageSize(val === 'all' ? 'all' : (Number(val) as 25 | 50 | 100));
                    setCandidatePage(1);
                  }}
                  className="h-8 px-2 text-[11px] font-mono bg-white border border-slate-200 rounded-md text-slate-700"
                >
                  <option value="all">
                    {locale === 'ja'
                      ? `全件表示 (${filteredCandidates.length})`
                      : locale === 'en'
                        ? `Show all (${filteredCandidates.length})`
                        : `全部显示 (${filteredCandidates.length})`}
                  </option>
                  <option value="25">25 / {locale === 'en' ? 'page' : '页'}</option>
                  <option value="50">50 / {locale === 'en' ? 'page' : '页'}</option>
                  <option value="100">100 / {locale === 'en' ? 'page' : '页'}</option>
                </select>
              </div>
            )}

            <ul
              data-testid="candidate-smiles-list"
              className="divide-y divide-slate-100 border border-slate-200 rounded-md overflow-hidden max-h-[420px] overflow-y-auto"
            >
              {visibleCandidates.length === 0 ? (
                <li className="px-3 py-6 text-center text-xs text-slate-500 bg-white">
                  {locale === 'ja'
                    ? '一致する候補分子がありません'
                    : locale === 'en'
                      ? 'No candidate molecules match your filter'
                      : '未找到匹配的候选分子'}
                </li>
              ) : (
                visibleCandidates.map(({ item: c, index, evaluation }) => {
                  const displayName = localizeCandidateName(c.id, c.name, locale);
                  const isChecked = activeSelectedIds.has(c.id);
                  const isVeto = evaluation?.mechanismProfile?.verdict === 'LIABILITY_VETO';
                  return (
                    <li
                      key={c.id}
                      data-testid="candidate-list-item"
                      className={`px-3 py-2 flex items-center justify-between gap-2 transition-colors ${
                        isChecked ? 'bg-blue-50/50' : 'bg-white hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleSelectCandidate(c.id)}
                        aria-label={`Select ${displayName}`}
                        className="rounded border-slate-300 text-blue-700 focus:ring-blue-600 shrink-0 cursor-pointer"
                      />
                      <span className="text-[10.5px] font-mono tabular-nums text-slate-400 w-7 shrink-0 text-right">
                        #{index}
                      </span>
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
                          {evaluation && (
                            <span
                              className={`text-[10.5px] font-mono tabular-nums shrink-0 ${
                                isVeto
                                  ? 'text-rose-600 font-semibold'
                                  : evaluation.compositeScore >= 72
                                    ? 'text-emerald-700 font-semibold'
                                    : 'text-slate-500'
                              }`}
                            >
                              {evaluation.compositeScore.toFixed(1)}
                            </span>
                          )}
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
                })
              )}
            </ul>

            {candidatePageSize !== 'all' && candidateTotalPages > 1 && (
              <div
                data-testid="candidate-list-pagination"
                className="flex items-center justify-between text-[11px] text-slate-600"
              >
                <span className="font-mono tabular-nums">
                  {(safeCandidatePage - 1) * candidatePageSize + 1}–
                  {Math.min(safeCandidatePage * candidatePageSize, filteredCandidates.length)} /{' '}
                  {filteredCandidates.length}
                </span>
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    disabled={safeCandidatePage <= 1}
                    onClick={() => setCandidatePage((p) => Math.max(1, p - 1))}
                    aria-label="Previous candidate page"
                    className="h-7 px-2 inline-flex items-center rounded border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono tabular-nums px-1.5">
                    {safeCandidatePage} / {candidateTotalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safeCandidatePage >= candidateTotalPages}
                    onClick={() => setCandidatePage((p) => Math.min(candidateTotalPages, p + 1))}
                    aria-label="Next candidate page"
                    className="h-7 px-2 inline-flex items-center rounded border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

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

            <div className="pt-2 space-y-2">
              <button
                type="button"
                onClick={onRunWorkflow}
                disabled={isRunning}
                className="w-full h-10 px-4 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 rounded-md transition-colors cursor-pointer"
              >
                {isRunning ? t.workspace.runningWorkflowBtn : t.workspace.runWorkflowBtn}
              </button>
              {isRunning && batchProgress && (
                <div
                  data-testid="workflow-progress-bar"
                  className="bg-slate-50 border border-slate-200 rounded-md p-2.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-[11px] text-slate-700">
                    <span className="font-medium truncate">{batchProgress.stage}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono tabular-nums text-blue-700 font-semibold">
                        {batchProgress.completed} / {batchProgress.total}
                      </span>
                      {onCancelWorkflow && (
                        <button
                          type="button"
                          onClick={onCancelWorkflow}
                          className="inline-flex items-center gap-0.5 text-rose-600 hover:underline cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                          <span>{locale === 'en' ? 'Cancel' : '取消'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-700 rounded-full transition-all duration-150"
                      style={{
                        width: `${Math.min(100, Math.round((batchProgress.completed / Math.max(1, batchProgress.total)) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              )}
              <p className="text-[11px] text-slate-500 leading-relaxed">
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
            id="workspace-agent-trace"
            aria-label={t.workspace.agentTraceAria}
            className="bg-white border border-slate-200 rounded-lg p-5 space-y-4 scroll-mt-24"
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
                  {currentRun.agentLogs.map((log) => {
                    const isVhtsRow = log.agentName === 'vHTS Triage Agent';
                    return (
                      <tr
                        key={log.executionId}
                        data-testid={isVhtsRow ? 'agent-log-vhts' : undefined}
                        className={
                          isVhtsRow ? 'bg-blue-50/60 hover:bg-blue-50' : 'hover:bg-slate-50/80'
                        }
                      >
                        <td className="py-2.5 pr-3 whitespace-nowrap">
                          <div
                            className={`font-semibold ${
                              isVhtsRow ? 'text-blue-900' : 'text-slate-900'
                            }`}
                          >
                            {log.agentName}
                          </div>
                          <div className="text-[11px] text-slate-500">{log.roleZh}</div>
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                          {translateExecutionMode(log.executionMode, locale)}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                          {log.toolName}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 max-w-[260px]">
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
                    );
                  })}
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
              <div className="flex flex-wrap items-center gap-3 text-xs font-medium">
                {currentRun.evaluations[0] && (
                  <button
                    type="button"
                    data-testid="workspace-open-sketcher-btn"
                    onClick={() =>
                      onInspectMolecule(
                        currentRun.evaluations[0].smiles,
                        localizeCandidateName(
                          currentRun.evaluations[0].moleculeId,
                          currentRun.evaluations[0].name,
                          locale
                        )
                      )
                    }
                    className="inline-flex items-center gap-1 text-teal-700 hover:underline cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>{locale === 'en' ? '2D Sketcher' : '2D 画板微调'}</span>
                  </button>
                )}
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

            <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-white z-10">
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
                  {visibleEvaluations.map((ev) => {
                    const displayName = localizeCandidateName(ev.moleculeId, ev.name, locale);
                    return (
                      <tr key={ev.moleculeId} data-testid={`workspace-rank-row-${ev.rank}`} className="hover:bg-slate-50">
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
                          {ev.mechanismProfile && (
                            <div
                              className={`text-[11px] font-medium mt-0.5 ${
                                ev.mechanismProfile.verdict === 'OPTIMAL'
                                  ? 'text-emerald-700'
                                  : ev.mechanismProfile.verdict === 'LIABILITY_VETO'
                                    ? 'text-rose-700'
                                    : 'text-blue-700'
                              }`}
                            >
                              {ev.mechanismProfile.shortTag[locale]}
                            </div>
                          )}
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
                        <td className="py-2.5 pl-3 text-right font-mono tabular-nums">
                          <div className="font-semibold text-slate-900">
                            {ev.compositeScore.toFixed(1)}
                          </div>
                          {ev.physChemScore !== undefined && Math.abs(ev.physChemScore - ev.compositeScore) >= 0.2 && (
                            <div className="text-[10.5px] text-slate-400">
                              {V124_COPY[locale].workspace.physChemShort} {ev.physChemScore.toFixed(1)}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {currentRun.evaluations.length > 25 && (
              <div
                data-testid="workspace-ranking-pagination"
                className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs text-slate-600"
              >
                <span className="font-mono tabular-nums text-[11px]">
                  {rankingPageSize === 'all'
                    ? `1–${currentRun.evaluations.length} / ${currentRun.evaluations.length}`
                    : `${(safeRankingPage - 1) * rankingPageSize + 1}–${Math.min(
                        safeRankingPage * rankingPageSize,
                        currentRun.evaluations.length
                      )} / ${currentRun.evaluations.length}`}
                </span>
                <div className="flex items-center gap-2">
                  <select
                    aria-label="Ranking page size"
                    value={String(rankingPageSize)}
                    onChange={(e) => {
                      const v = e.target.value;
                      setRankingPageSize(v === 'all' ? 'all' : (Number(v) as 25 | 50 | 100));
                      setRankingPage(1);
                    }}
                    className="h-7 px-2 text-[11px] font-mono bg-white border border-slate-200 rounded text-slate-700"
                  >
                    <option value="25">25 / {locale === 'en' ? 'page' : '页'}</option>
                    <option value="50">50 / {locale === 'en' ? 'page' : '页'}</option>
                    <option value="100">100 / {locale === 'en' ? 'page' : '页'}</option>
                    <option value="all">
                      {locale === 'ja'
                        ? `全件 (${currentRun.evaluations.length})`
                        : locale === 'en'
                          ? `All (${currentRun.evaluations.length})`
                          : `全部 (${currentRun.evaluations.length})`}
                    </option>
                  </select>
                  {rankingPageSize !== 'all' && rankingTotalPages > 1 && (
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        disabled={safeRankingPage <= 1}
                        onClick={() => setRankingPage((p) => Math.max(1, p - 1))}
                        aria-label="Previous ranking page"
                        className="h-7 px-2 inline-flex items-center rounded border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <span className="font-mono tabular-nums text-[11px] px-1">
                        {safeRankingPage} / {rankingTotalPages}
                      </span>
                      <button
                        type="button"
                        disabled={safeRankingPage >= rankingTotalPages}
                        onClick={() => setRankingPage((p) => Math.min(rankingTotalPages, p + 1))}
                        aria-label="Next ranking page"
                        className="h-7 px-2 inline-flex items-center rounded border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* v1.24.0+: Multi-Target Clinical Mechanism Pharmacology & GCK Kinetics Lab */}
      {currentRun.evaluations.length > 0 &&
        (currentRun.target.symbol.toUpperCase().includes('GCK') ||
          currentRun.evaluations.some(
            (ev) => ev.mechanismProfile && ev.mechanismProfile.mechanismAxisKey !== 'GENERAL_MOA_FITNESS'
          )) && (
          <TargetMechanismKineticsCard
            sectionId="sec-workspace-target-mechanism"
            evaluations={currentRun.evaluations}
            activeEvaluation={currentRun.evaluations[0]}
            target={currentRun.target}
            onAddCandidate={(name, smiles) => {
              onAddCandidate(name, smiles);
            }}
          />
        )}

      {/* Mechanism-Guided 1-Click Molecular Lead Optimizer */}
      {currentRun.evaluations.length > 0 && (
        <MoaLeadOptimizerCard
          evaluations={currentRun.evaluations}
          target={currentRun.target}
          onAddCandidate={(name, smiles) => {
            onAddCandidate(name, smiles);
          }}
        />
      )}

      {/* Secondary Deep-Dive Panels (Collapsed cleanly in Concise Executive View) */}
      {viewDensity === 'concise' && !expandConciseExtras ? (
        <div
          data-testid="concise-mode-banner"
          className="bg-teal-50/70 border border-teal-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
        >
          <div className="text-teal-950">
            <strong className="font-semibold">
              {locale === 'en' ? 'Concise Executive View Active: ' : '当前处于「精简核心视图」：'}
            </strong>
            <span>
              {locale === 'en'
                ? 'Live external databases & 300-SMILES vHTS chemical space map are collapsed for clean scanning.'
                : '已自动折叠实时外部生物数据库与百级分子 vHTS 化学空间聚类图，聚焦核心候选决策。'}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="concise-expand-extras-btn"
              onClick={() => setExpandConciseExtras(true)}
              className="px-3 py-1.5 rounded-md bg-white hover:bg-teal-100 text-teal-800 border border-teal-300 font-semibold cursor-pointer"
            >
              {locale === 'en' ? 'Expand Secondary Panels' : '临时展开扩展模块'}
            </button>
            {onToggleViewDensity && (
              <button
                type="button"
                onClick={onToggleViewDensity}
                className="px-3 py-1.5 rounded-md bg-teal-700 hover:bg-teal-800 text-white font-semibold cursor-pointer"
              >
                {locale === 'en' ? 'Switch to Full Expert' : '切换专家全量视图'}
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Live External Biomedical Databases (AlphaFold DB & PubMed) */}
          <LiveBioDatabasesCard target={selectedTarget} />

          {/* v1.17.0+: Batch Virtual HTS Funnel & 2D Chemical Space Scaffold Map (Bi-directionally Linked) */}
          <VhtsFunnelCard
            target={selectedTarget}
            allTargets={allDropdownTargets}
            onChangeTarget={onChangeTarget}
            vhtsSession={vhtsSession}
            onRunVhtsScreening={onRunVhtsScreening}
            onRestoreDefaultCandidates={onRestoreDefaultCandidates}
            onAddCandidate={onAddCandidate}
            onPinMolecule={onPinMolecule}
            pinnedSmilesSet={pinnedSmilesSet}
          />
        </>
      )}

      {/* Custom Target Onboarding Modal */}
      <CustomTargetOnboardingModal
        isOpen={customTargetModalOpen}
        onClose={() => setCustomTargetModalOpen(false)}
        onCreateTarget={(newTarget) => {
          onLoadLiveTarget(newTarget);
          setSnapshotNotice({
            kind: 'ok',
            msg:
              locale === 'en'
                ? `Created & activated custom target ${newTarget.symbol} (${newTarget.uniprotId} / PDB ${newTarget.pdbId})`
                : `已一键新建并切换至自定义靶点 ${newTarget.symbol}（UniProt ${newTarget.uniprotId} / PDB ${newTarget.pdbId}）`,
          });
        }}
      />

      {/* Side-by-Side Multi-Molecule Radar Comparison Modal */}
      <MultiMoleculeCompareModal
        isOpen={multiCompareOpen}
        onClose={() => setMultiCompareOpen(false)}
        evaluations={comparedEvaluations}
        target={selectedTarget}
        currentRun={currentRun}
        researchGoal={researchGoal}
      />

      {/* v1.27.0: Real Chemical Library Batch Sanitizer (Salt Stripping, Deduplication, PAINS/Brenk) */}
      <LibrarySanitizerModal
        open={sanitizerOpen}
        onClose={() => setSanitizerOpen(false)}
        onImportCleanCandidates={(cleanItems) => {
          onBatchImportCandidates(cleanItems);
          setSnapshotNotice({
            kind: 'ok',
            msg:
              locale === 'en'
                ? `Sanitized & imported ${cleanItems.length} clean molecules into candidate pool.`
                : `已完成脱盐去重并一键导入 ${cleanItems.length} 个洁净候选分子至工作台。`,
          });
        }}
      />
    </div>
  );
};
