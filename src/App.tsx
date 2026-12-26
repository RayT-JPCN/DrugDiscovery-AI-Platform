import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TopBar } from './components/TopBar';
import { CommandPaletteModal } from './components/CommandPaletteModal';
import { ResearchWorkspace } from './components/ResearchWorkspace';
import { MolecularExplorer } from './components/MolecularExplorer';
import { PredictionDashboard } from './components/PredictionDashboard';
import { ResearchReportView } from './components/ResearchReportView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { lazyWithRetry } from './utils/lazyWithRetry';
import { APP_VERSION } from './data/versionNotes';
import { V112_COPY } from './i18n/v112Translations';
import { PinCompareDrawer } from './components/PinCompareDrawer';
import { ExecutiveBriefingDeckModal } from './components/ExecutiveBriefingDeckModal';
import { BoardroomSlideDeckModal } from './components/BoardroomSlideDeckModal';
import { MedChemCopilotDrawer } from './components/MedChemCopilotDrawer';
import { GuidedDiscoveryTourModal } from './components/GuidedDiscoveryTourModal';
import { SharedSnapshotReadOnlyView } from './components/SharedSnapshotReadOnlyView';
import type { CopilotAction } from './scientific/medchemCopilotEngine';
import {
  loadSavedCustomTargets,
  saveCustomTargets,
} from './scientific/customTargetEngine';
import {
  addPinnedMolecule,
  loadPinnedMolecules,
  savePinnedMolecules,
  type PinnedMoleculeItem,
} from './scientific/v116Engine';
import type { ResearchSessionSnapshot } from './scientific/v122Engine';
import {
  loadActiveTppProfileId,
  loadCustomTppProfiles,
  loadElnBatches,
  resolveActiveTppProfile,
  saveActiveTppProfileId,
  saveCustomTppProfiles,
  saveElnBatches,
  type ElnBatchRecord,
  type TppRuleProfile,
} from './scientific/v130PortfolioElnEngine';
import { ROLE_FOCUS_STORAGE_KEY } from './scientific/v120Engine';
import {
  loadGlobalRoleFocus,
  mapGlobalRoleToDashboardPreset,
  saveGlobalRoleFocus,
  type GlobalRoleFocus,
} from './scientific/v133Engine';

// Route-level code splitting with automatic retry against transient JS chunk failures
const MolecularDocking3DView = lazyWithRetry(() =>
  import('./components/MolecularDocking3DView').then((m) => ({ default: m.MolecularDocking3DView }))
);
const ResearchHistoryView = lazyWithRetry(() =>
  import('./components/ResearchHistoryView').then((m) => ({ default: m.ResearchHistoryView }))
);
const PlatformRoadmapView = lazyWithRetry(() =>
  import('./components/PlatformRoadmapView').then((m) => ({ default: m.PlatformRoadmapView }))
);
const ProductPage = lazyWithRetry(() =>
  import('./components/ProductPage').then((m) => ({ default: m.ProductPage }))
);
const AuthAndAuditView = lazyWithRetry(() =>
  import('./components/AuthAndAuditView').then((m) => ({ default: m.AuthAndAuditView }))
);
const DiscoveryAutopilotView = lazyWithRetry(() =>
  import('./components/DiscoveryAutopilotView').then((m) => ({ default: m.DiscoveryAutopilotView }))
);
import type { WhoAmIResponse } from './scientific/accessLogUtils';
import {
  fetchCloudUserProfile,
  fetchWhoAmI,
  getOrCreateVisitorSessionId,
  getStoredGuestLabel,
  recordServerAccessEvent,
  saveCloudAccessLog,
  saveStoredGuestLabel,
  upsertCloudUserProfile,
  type CloudUserProfile,
} from './scientific/accessService';
import {
  DEFAULT_CANDIDATES_BY_TARGET,
  PROTEIN_TARGETS,
  SCIENTIFIC_RAG_CORPUS,
} from './scientific/datasets';
import { analyzeMolecule } from './scientific/smiles';
import {
  evaluateAndRankCandidates,
  retrieveScientificEvidence,
} from './scientific/predictions';
import type { ResearchProjectBundle } from './scientific/leadOptimization';
import { parsePipelineProvenance } from './scientific/v137PlatformUpgrades';
import type { WetLabMeasurement } from './scientific/dmtaEngine';
import {
  MPO_PRESETS,
  applyMpoScoring,
  type MpoConfig,
} from './scientific/medicinalChemistry';
import {
  attachAiReportToCloudRun,
  buildSavedRunFromActive,
  deleteCloudResearchRun,
  deleteLocalRun,
  deleteServerWorkspaceRun,
  listCloudAssayFeedback,
  listCloudResearchRuns,
  listServerWorkspaceRuns,
  loadLocalAssayFeedback,
  loadLocalChatTurns,
  loadLocalSavedRuns,
  saveCloudAssayFeedback,
  saveCloudChatTurn,
  saveCloudResearchRun,
  saveLocalAssayFeedback,
  saveLocalChatTurns,
  saveLocalRun,
  saveServerWorkspaceRun,
  updateCloudRunMetadata,
  updateLocalRunMetadata,
  updateServerWorkspaceRunMetadata,
  type ChatTurn,
  type SavedResearchRun,
} from './scientific/historyService';
import {
  computeRunPersistenceSignature,
  mergeSavedResearchRuns,
  resolveActiveIdentityScope,
  sanitizeRunMetadataPatch,
  type RunMetadataPatch,
} from './scientific/persistenceUtils';
import {
  archiveCloudPipelineCandidate,
  createCloudPipelineCandidate,
  listCloudPipelineCandidates,
  loadLocalPipelineCandidates,
  saveLocalPipelineCandidates,
  updateCloudPipelineCandidate,
} from './scientific/pipelineService';
import {
  evaluateBcsAndFormulation,
  sanitizePipelinePayload,
  type BcsClass,
  type PipelineDecision,
  type PipelineStage,
  type ProgramPipelineCandidate,
} from './scientific/v115Engine';
import { computePkaAndLogDProfile } from './scientific/pkaAllometryAndRateLimit';
import { computeHumanDoseAndTi } from './scientific/clinicalDoseAndSketcher';
import {
  auth,
  onAuthStateChanged,
  signInWithGooglePopup,
  signOutFirebase,
  type User,
} from './firebase';
import { useI18n } from './i18n/I18nContext';
import { ADVANCED_TRANSLATIONS } from './i18n/advancedTranslations';
import { getDefaultResearchGoal } from './i18n/localizedDatasets';
import type { TranslationDictionary } from './i18n/translations';
import { V117_COPY } from './i18n/v117Translations';
import {
  runVirtualHtsFunnel,
  selectVhtsWorkspaceSyncHits,
  type VhtsInputCompound,
  type VhtsScreeningResult,
} from './scientific/v117Engine';
import type {
  AgentExecutionLog,
  CandidateEvaluation,
  CandidateInputItem,
  GeminiResearchReport,
  NavigationTab,
  ProteinTarget,
  ResearchProjectRun,
  ResearchTaskFlags,
  VhtsSyncSummary,
} from './scientific/types';

function buildAgentLogs(
  researchId: string,
  target: ProteinTarget,
  evalCount: number,
  docCount: number,
  hasAiReport: boolean,
  al: TranslationDictionary['agentLogs'],
  timestamp?: string,
  vhtsSummary?: VhtsSyncSummary | null,
  locale: 'zh' | 'ja' | 'en' = 'zh'
): AgentExecutionLog[] {
  const now = timestamp ?? new Date().toISOString();
  const vhtsCopy = V117_COPY[locale].vhtsFunnel;
  const supervisorIn = vhtsSummary
    ? `${al.targetInLabel} ${target.symbol} + vHTS ${vhtsSummary.totalInputCount} → ${evalCount} ${al.candidatesSuffix}`
    : `${al.targetInLabel} ${target.symbol} + ${evalCount} ${al.candidatesSuffix}`;

  const logs: AgentExecutionLog[] = [
    {
      executionId: `EXEC-${researchId.slice(-4)}-01`,
      researchId,
      agentName: 'Supervisor Agent',
      roleZh: al.supervisorRole,
      toolName: 'adk.plan_research_dag',
      executionMode: '编排',
      inputSummary: supervisorIn,
      outputSummary: vhtsSummary
        ? locale === 'en'
          ? `Dispatched vHTS triage (${vhtsSummary.totalInputCount} SMILES → Top ${vhtsSummary.syncedCount}) + 3 parallel & 2 dependent stages`
          : locale === 'ja'
            ? `vHTS 一次選別 (${vhtsSummary.totalInputCount} 件 → Top ${vhtsSummary.syncedCount})＋3 並列・2 依存ステージを編成`
            : `编排 vHTS 初筛（${vhtsSummary.totalInputCount} 条 → Top ${vhtsSummary.syncedCount}）+ 3 个并行子任务与 2 个依赖评估阶段`
        : al.supervisorOut,
      durationMs: 42,
      status: '已完成',
      timestamp: now,
    },
  ];

  if (vhtsSummary) {
    logs.push({
      executionId: `EXEC-${researchId.slice(-4)}-01B`,
      researchId,
      agentName: 'vHTS Triage Agent',
      roleZh: vhtsCopy.vhtsAgentRole,
      toolName: 'vhts_funnel.screen_and_cluster',
      executionMode: '并行执行',
      inputSummary: `${vhtsSummary.totalInputCount} SMILES (${target.symbol})`,
      outputSummary:
        locale === 'en'
          ? `Screened ${vhtsSummary.totalInputCount} → ${vhtsSummary.validCount} valid → ${vhtsSummary.passedCount} passed (${vhtsSummary.clusterCount} clusters) → synced Top ${vhtsSummary.syncedCount} to Workspace`
          : locale === 'ja'
            ? `${vhtsSummary.totalInputCount} 件投入 → 有効 ${vhtsSummary.validCount} → 通過 ${vhtsSummary.passedCount}（${vhtsSummary.clusterCount} 骨格簇）→ Top ${vhtsSummary.syncedCount} 件を同期`
            : `完成 ${vhtsSummary.totalInputCount} 条 SMILES 漏斗初筛 → 有效 ${vhtsSummary.validCount} 条 → 过筛 ${vhtsSummary.passedCount} 条（${vhtsSummary.clusterCount} 个母核簇）→ 同步 Top ${vhtsSummary.syncedCount} 条入池`,
      durationMs: Math.max(12, Math.round(vhtsSummary.durationMs)),
      status: '已完成',
      timestamp: now,
    });
  }

  logs.push(
    {
      executionId: `EXEC-${researchId.slice(-4)}-02`,
      researchId,
      agentName: 'Target Agent',
      roleZh: al.targetRole,
      toolName: 'protein_tool.fetch_uniprot_pdb',
      executionMode: '并行执行',
      inputSummary: `UniProt ${target.uniprotId} / PDB ${target.pdbId}`,
      outputSummary: `${al.targetOutPrefix ? `${al.targetOutPrefix} ` : ''}${target.sequenceLength} ${al.targetOutSuffix}`,
      durationMs: 68,
      status: '已完成',
      timestamp: now,
    },
    {
      executionId: `EXEC-${researchId.slice(-4)}-03`,
      researchId,
      agentName: 'Research Agent',
      roleZh: al.researchRole,
      toolName: 'pubmed_rag.hybrid_retrieve',
      executionMode: '并行执行',
      inputSummary: `${target.symbol} ${al.researchInSuffix}`,
      outputSummary: `${al.researchOutPrefix} ${docCount} ${al.researchOutSuffix}`,
      durationMs: 95,
      status: '已完成',
      timestamp: now,
    },
    {
      executionId: `EXEC-${researchId.slice(-4)}-04`,
      researchId,
      agentName: 'Molecule Agent',
      roleZh: al.moleculeRole,
      toolName: 'rdkit_esol_tox21.batch_predict',
      executionMode: '并行执行',
      inputSummary: `${evalCount} ${al.moleculeInSuffix}`,
      outputSummary: vhtsSummary
        ? locale === 'en'
          ? `Computed descriptors, ESOL, Tox21 & ADMET for ${evalCount} vHTS-synced candidates`
          : locale === 'ja'
            ? `vHTS 同期 ${evalCount} 分子の記述子・ESOL・Tox21・ADMET を算出`
            : `已完成 vHTS 同步的 ${evalCount} 个候选分子描述符、ESOL、Tox21 与 ADMET 计算`
        : al.moleculeOut,
      durationMs: Math.max(96, 70 + evalCount * 11),
      status: '已完成',
      timestamp: now,
    },
    {
      executionId: `EXEC-${researchId.slice(-4)}-05`,
      researchId,
      agentName: 'Evaluation Agent',
      roleZh: al.evalRole,
      toolName: 'evaluation.check_ad_and_rank',
      executionMode: '依赖执行',
      inputSummary: `${al.evalInPrefix ? `${al.evalInPrefix} ` : ''}${evalCount} ${al.evalInSuffix}`,
      outputSummary: vhtsSummary
        ? locale === 'en'
          ? `Completed ${target.symbol} MoA calibration, AD checks & priority ranking across ${evalCount} hits`
          : locale === 'ja'
            ? `${target.symbol} 機序補正・適用域検証と ${evalCount} ヒットの優先順位付け完了`
            : `完成 ${target.symbol} 靶点机制校正、适用域校验与 ${evalCount} 个命中分子优先级排序`
        : al.evalOut,
      durationMs: Math.max(48, 35 + evalCount * 5),
      status: '已完成',
      timestamp: now,
    },
    {
      executionId: `EXEC-${researchId.slice(-4)}-06`,
      researchId,
      agentName: 'Report Agent',
      roleZh: al.reportRole,
      toolName: 'gemini.synthesize_research_report',
      executionMode: '依赖执行',
      inputSummary: `${al.reportInPrefix} ${docCount} ${al.reportInSuffix}`,
      outputSummary: hasAiReport ? al.reportOutDone : al.reportOutPending,
      durationMs: hasAiReport ? 1240 : 18,
      status: hasAiReport ? '已完成' : '待执行',
      timestamp: now,
    }
  );

  return logs;
}

function createInitialRun(
  target: ProteinTarget,
  candidates: CandidateInputItem[],
  tasks: ResearchTaskFlags,
  al: TranslationDictionary['agentLogs'],
  runIndex = 1,
  overrideResearchId?: string,
  overrideAiReport?: GeminiResearchReport | null,
  vhtsSummary?: VhtsSyncSummary | null,
  locale: 'zh' | 'ja' | 'en' = 'zh'
): ResearchProjectRun {
  const researchId = overrideResearchId ?? `RES-2026-${String(runIndex).padStart(4, '0')}`;
  const { evaluations } = evaluateAndRankCandidates(
    candidates,
    target,
    SCIENTIFIC_RAG_CORPUS
  );
  const retrievedDocuments = retrieveScientificEvidence(SCIENTIFIC_RAG_CORPUS, {
    targetId: target.targetId,
    moleculeNames: candidates.map((c) => c.name),
  });
  const createdAt = new Date().toISOString();
  const agentLogs = buildAgentLogs(
    researchId,
    target,
    evaluations.length,
    retrievedDocuments.length,
    Boolean(overrideAiReport),
    al,
    createdAt,
    vhtsSummary,
    locale
  );
  return {
    researchId,
    target,
    tasks,
    evaluations,
    retrievedDocuments,
    agentLogs,
    createdAt,
    aiReport: overrideAiReport ?? null,
    vhtsSummary: vhtsSummary ?? null,
  };
}

export default function App() {
  const { locale, t } = useI18n();
  const adv = ADVANCED_TRANSLATIONS[locale];

  const initialTarget =
    PROTEIN_TARGETS.find((item) => item.targetId === 'TARGET-GCK') ?? PROTEIN_TARGETS[0];

  const [activeTab, setActiveTab] = useState<NavigationTab>('workspace');
  const [discoveryMounted, setDiscoveryMounted] = useState<boolean>(false);
  useEffect(() => {
    if (activeTab === 'discovery' && !discoveryMounted) {
      setDiscoveryMounted(true);
    }
  }, [activeTab, discoveryMounted]);
  const [selectedTarget, setSelectedTarget] = useState<ProteinTarget>(initialTarget);
  const [customTargets, setCustomTargets] = useState<ProteinTarget[]>(() => loadSavedCustomTargets());
  const [viewDensity, setViewDensity] = useState<'concise' | 'expert'>(() => {
    try {
      const saved = window.localStorage.getItem('drugdiscovery_view_density_v2');
      if (saved === 'concise' || saved === 'expert') return saved;
    } catch {
      // ignore storage errors
    }
    return 'concise';
  });
  const [autoArchiveEnabled, setAutoArchiveEnabled] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('drugdiscovery_auto_archive_v1');
      if (saved === 'false') return false;
    } catch {
      // ignore storage errors
    }
    return true;
  });
  const handleToggleAutoArchive = useCallback(() => {
    setAutoArchiveEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('drugdiscovery_auto_archive_v1', String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);
  const [boardroomDeckOpen, setBoardroomDeckOpen] = useState(false);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [guidedTourOpen, setGuidedTourOpen] = useState(false);
  const [copilotCommand, setCopilotCommand] = useState<{ id: number; action: CopilotAction } | null>(null);

  const handleToggleViewDensity = useCallback(() => {
    setViewDensity((prev) => {
      const next = prev === 'concise' ? 'expert' : 'concise';
      try {
        window.localStorage.setItem('drugdiscovery_view_density_v2', next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const [globalRoleFocus, setGlobalRoleFocus] = useState<GlobalRoleFocus>(() =>
    loadGlobalRoleFocus()
  );

  const handleChangeGlobalRoleFocus = useCallback((next: GlobalRoleFocus) => {
    setGlobalRoleFocus(next);
    saveGlobalRoleFocus(next);
    const mapped = mapGlobalRoleToDashboardPreset(next);
    try {
      window.localStorage.setItem(ROLE_FOCUS_STORAGE_KEY, mapped);
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(new CustomEvent('dd:global-role-change', { detail: mapped }));
  }, []);

  useEffect(() => {
    saveCustomTargets(customTargets);
  }, [customTargets]);
  const [candidates, setCandidates] = useState<CandidateInputItem[]>(
    DEFAULT_CANDIDATES_BY_TARGET[initialTarget.targetId]
  );
  const [customGoal, setCustomGoal] = useState<string | null>(null);
  const [tasks, setTasks] = useState<ResearchTaskFlags>({
    molecularProperties: true,
    esolSolubility: true,
    tox21Screening: true,
    admetPrediction: true,
    literatureReview: true,
    candidatePrioritization: true,
  });

  const [runCounter, setRunCounter] = useState(1);
  const [currentRun, setCurrentRun] = useState<ResearchProjectRun>(() =>
    createInitialRun(
      initialTarget,
      DEFAULT_CANDIDATES_BY_TARGET[initialTarget.targetId],
      {
        molecularProperties: true,
        esolSolubility: true,
        tox21Screening: true,
        admetPrediction: true,
        literatureReview: true,
        candidatePrioritization: true,
      },
      t.agentLogs,
      1
    )
  );

  // Cloud Firestore Auth, Visitor IP Tracking & Saved History State
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [userProfile, setUserProfile] = useState<CloudUserProfile | null>(null);
  const [sessionId] = useState<string>(() => getOrCreateVisitorSessionId());
  const [guestLabel, setGuestLabel] = useState<string>(() => getStoredGuestLabel());
  const [visitorInfo, setVisitorInfo] = useState<WhoAmIResponse | null>(null);
  const lastLoggedTabRef = useRef<NavigationTab | null>(null);
  const hasUserModifiedWorkspaceRef = useRef<boolean>(false);
  const lastAutoSavedSignatureRef = useRef<string>('');
  const pendingRestoreTriggerRef = useRef<boolean>(true);
  const [savedRuns, setSavedRuns] = useState<SavedResearchRun[]>(() =>
    loadLocalSavedRuns(resolveActiveIdentityScope(null, getStoredGuestLabel()).localStorageSuffix)
  );
  const [pipelineItems, setPipelineItems] = useState<ProgramPipelineCandidate[]>(() =>
    loadLocalPipelineCandidates()
  );
  const [activeCloudDocId, setActiveCloudDocId] = useState<string | null>(null);
  const [isSavingRun, setIsSavingRun] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [pinnedMolecules, setPinnedMolecules] = useState<PinnedMoleculeItem[]>(() =>
    loadPinnedMolecules()
  );
  const [isCompareDrawerOpen, setIsCompareDrawerOpen] = useState(false);
  const [briefingDeckPayload, setBriefingDeckPayload] = useState<{
    evaluation: CandidateEvaluation;
    target: ProteinTarget;
    diseaseQuery?: string;
    totalCandidates?: number;
  } | null>(null);

  // Lifted vHTS Funnel session state so 300-SMILES runs persist across tabs & sync bi-directionally with target/workspace
  const [vhtsSession, setVhtsSession] = useState<{
    source: 'builtin' | 'custom';
    compounds: VhtsInputCompound[];
    result: VhtsScreeningResult;
    targetId: string;
    durationMs: number;
    syncLimit: number;
    syncMode: 'replace' | 'append';
    syncedToWorkspace: boolean;
  } | null>(null);

  // Workflow, Report & Interactive Scientific Agent Chat State
  const [isRunningWorkflow, setIsRunningWorkflow] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{
    completed: number;
    total: number;
    stage: string;
  } | null>(null);
  const workflowAbortRef = useRef<AbortController | null>(null);
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const [reasoningMode, setReasoningMode] = useState<'standard' | 'deep'>('deep');
  const [mpoConfig, setMpoConfig] = useState<MpoConfig>(() => ({
    ...MPO_PRESETS.oral_peripheral,
    weights: { ...MPO_PRESETS.oral_peripheral.weights },
  }));
  const [wetLabMeasurements, setWetLabMeasurements] = useState<WetLabMeasurement[]>(() =>
    loadLocalAssayFeedback('RES-2026-0001')
  );
  // v1.30.0: Custom Corporate TPP Rule Engine & Structured ELN Wet-Lab Ledger
  const [customTppProfiles, setCustomTppProfiles] = useState<TppRuleProfile[]>(() =>
    loadCustomTppProfiles()
  );
  const [activeTppProfileId, setActiveTppProfileId] = useState<string>(() =>
    loadActiveTppProfileId()
  );
  const activeTppProfile = useMemo(
    () => resolveActiveTppProfile(activeTppProfileId, customTppProfiles),
    [activeTppProfileId, customTppProfiles]
  );
  const [elnBatches, setElnBatches] = useState<ElnBatchRecord[]>(() => loadElnBatches());

  const handleSelectTppProfile = useCallback((profileId: string) => {
    setActiveTppProfileId(profileId);
    saveActiveTppProfileId(profileId);
  }, []);

  const handleSaveCustomTppProfile = useCallback((profile: TppRuleProfile) => {
    setCustomTppProfiles((prev) => {
      const next = [profile, ...prev.filter((p) => p.id !== profile.id)];
      saveCustomTppProfiles(next);
      return next;
    });
    setActiveTppProfileId(profile.id);
    saveActiveTppProfileId(profile.id);
  }, []);

  const handleUpdateElnBatches = useCallback((next: ElnBatchRecord[]) => {
    setElnBatches(next);
    saveElnBatches(next);
  }, []);

  const handleCreateElnBatch = useCallback((batch: ElnBatchRecord) => {
    setElnBatches((prev) => {
      const next = [batch, ...prev];
      saveElnBatches(next);
      return next;
    });
  }, []);
  const [reportError, setReportError] = useState<string | null>(null);
  const [chatTurns, setChatTurns] = useState<ChatTurn[]>(() =>
    loadLocalChatTurns('RES-2026-0001')
  );
  const [isSendingChat, setIsSendingChat] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const [explorerTarget, setExplorerTarget] = useState<{
    smiles: string;
    name: string;
    isDefault: boolean;
    key: number;
  }>({
    smiles: 'CC(=O)OC1=CC=CC=C1C(=O)O',
    name: 'Aspirin',
    isDefault: true,
    key: 0,
  });

  // Detect server-side visitor IP / browser / timestamp and log initial website visit
  useEffect(() => {
    let active = true;
    fetchWhoAmI().then((info) => {
      if (active && info) {
        setVisitorInfo(info);
      }
    });
    lastLoggedTabRef.current = 'workspace';
    void recordServerAccessEvent(
      {
        eventType: 'page_visit',
        tabName: 'workspace',
        locale,
        guestLabel: getStoredGuestLabel(),
        sessionId,
      },
      auth.currentUser
    );
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Record navigation tab switches automatically
  useEffect(() => {
    if (lastLoggedTabRef.current === null || lastLoggedTabRef.current === activeTab) {
      return;
    }
    lastLoggedTabRef.current = activeTab;
    void recordServerAccessEvent(
      {
        eventType: 'tab_switch',
        tabName: activeTab,
        locale,
        guestLabel,
        sessionId,
      },
      user
    ).then((entry) => {
      if (user?.emailVerified && entry) {
        saveCloudAccessLog(user, {
          ip: entry.ip,
          eventType: 'tab_switch',
          tabName: activeTab,
          browser: entry.browser,
          os: entry.os,
          deviceType: entry.deviceType,
          locale,
          sessionId,
        }).catch(() => {});
      }
    });
  }, [activeTab, guestLabel, locale, sessionId, user]);

  const identityScope = useMemo(
    () => resolveActiveIdentityScope(user, guestLabel),
    [user, guestLabel]
  );

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      pendingRestoreTriggerRef.current = true;
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setUserProfile(null);
      }
    });
    return () => unsubscribe();
  }, []);

  // Hydrate saved runs for active identity (Firebase UID or Guest Username) & auto-restore latest previous content
  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;

    const hydrateIdentityContent = async () => {
      const localRuns = loadLocalSavedRuns(identityScope.localStorageSuffix);
      const localPipeline = loadLocalPipelineCandidates();

      let cloudRuns: SavedResearchRun[] = [];
      let serverRuns: SavedResearchRun[] = [];

      if (user?.emailVerified) {
        try {
          const [fetchedCloudRuns, fetchedServerRuns, profile, cloudPipeline] = await Promise.all([
            listCloudResearchRuns(user.uid).catch(() => []),
            listServerWorkspaceRuns(user, '').catch(() => []),
            fetchCloudUserProfile(user).catch(() => null),
            listCloudPipelineCandidates(user).catch(() => []),
          ]);
          if (cancelled) return;
          cloudRuns = fetchedCloudRuns;
          serverRuns = fetchedServerRuns;
          if (profile) setUserProfile(profile);
          setPipelineItems(cloudPipeline.length > 0 ? cloudPipeline : localPipeline);
        } catch {
          if (cancelled) return;
          setPipelineItems(localPipeline);
        }
      } else {
        setPipelineItems(localPipeline);
        if (identityScope.displayUsername) {
          serverRuns = await listServerWorkspaceRuns(null, identityScope.displayUsername).catch(
            () => []
          );
          if (cancelled) return;
        }
      }

      const mergedRuns = mergeSavedResearchRuns(
        mergeSavedResearchRuns(cloudRuns, serverRuns, 100),
        localRuns,
        100
      );
      if (cancelled) return;
      setSavedRuns(mergedRuns);

      // Auto-restore latest saved run when visiting or switching to an identity that has saved history
      const shouldAutoRestore =
        pendingRestoreTriggerRef.current &&
        mergedRuns.length > 0 &&
        (identityScope.isAuthenticated || Boolean(identityScope.displayUsername));

      if (shouldAutoRestore) {
        pendingRestoreTriggerRef.current = false;
        const latest = mergedRuns[0];
        const foundTarget =
          PROTEIN_TARGETS.find((item) => item.targetId === latest.targetId) ??
          customTargets.find((item) => item.targetId === latest.targetId) ??
          PROTEIN_TARGETS[0];
        const restoredCandidates =
          latest.candidates.length > 0
            ? latest.candidates
            : DEFAULT_CANDIDATES_BY_TARGET[foundTarget.targetId] ?? candidates;

        const restoredSig = `${identityScope.scopeKey}::${computeRunPersistenceSignature({
          targetId: foundTarget.targetId,
          candidates: restoredCandidates,
          researchGoal: latest.researchGoal,
          hasAiReport: Boolean(latest.aiReport),
          aiReportGeneratedAt: latest.aiReport?.generatedAt ?? null,
        })}`;
        lastAutoSavedSignatureRef.current = restoredSig;
        hasUserModifiedWorkspaceRef.current = false;

        setSelectedTarget(foundTarget);
        setCandidates(restoredCandidates);
        setCustomGoal(latest.researchGoal || null);
        setActiveCloudDocId(latest.source === 'cloud' ? latest.id : null);
        setCurrentRun(
          createInitialRun(
            foundTarget,
            restoredCandidates,
            tasks,
            t.agentLogs,
            runCounter,
            latest.researchId,
            latest.aiReport ?? null,
            null,
            locale
          )
        );

        const who = identityScope.displayUsername || identityScope.ownerEmail || 'User';
        const restoredMsg =
          locale === 'ja'
            ? `「${who}」の前回研究記録を自動復元しました (${latest.targetSymbol} · ${latest.topCandidateName})`
            : locale === 'en'
              ? `Auto-restored latest session for "${who}" (${latest.targetSymbol} · ${latest.topCandidateName})`
              : `已自动恢复「${who}」的上次研究记录 (${latest.targetSymbol} · ${latest.topCandidateName})`;
        setSaveFeedback(restoredMsg);
        setTimeout(() => setSaveFeedback((curr) => (curr === restoredMsg ? null : curr)), 5000);
      } else {
        pendingRestoreTriggerRef.current = false;
      }
    };

    void hydrateIdentityContent();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, identityScope.scopeKey]);

  // Load persisted local chat turns & DMTA wet-lab assays when active researchId changes
  useEffect(() => {
    setChatTurns(loadLocalChatTurns(currentRun.researchId));
    setWetLabMeasurements(loadLocalAssayFeedback(currentRun.researchId));
    setChatError(null);
  }, [currentRun.researchId]);

  // Sync Cloud Firestore wet-lab assay feedback when restoring a cloud run
  useEffect(() => {
    if (!user || !activeCloudDocId) return;
    listCloudAssayFeedback(activeCloudDocId, user.uid)
      .then((cloudEntries) => {
        if (cloudEntries.length > 0) {
          setWetLabMeasurements(cloudEntries);
          saveLocalAssayFeedback(currentRun.researchId, cloudEntries);
        }
      })
      .catch(() => {
        // non-blocking fallback to local cache
      });
  }, [user, activeCloudDocId, currentRun.researchId]);

  const effectiveResearchGoal =
    customGoal !== null ? customGoal : getDefaultResearchGoal(selectedTarget, locale);

  // Dynamically re-localize agent traces AND apply active MPO multi-parameter ranking across all views
  const localizedRun = useMemo<ResearchProjectRun>(() => {
    const isDefaultOral =
      mpoConfig.profileId === 'oral_peripheral' &&
      mpoConfig.weights.solubility === MPO_PRESETS.oral_peripheral.weights.solubility &&
      mpoConfig.weights.safety === MPO_PRESETS.oral_peripheral.weights.safety &&
      mpoConfig.weights.drugLikeness === MPO_PRESETS.oral_peripheral.weights.drugLikeness &&
      mpoConfig.weights.potency === MPO_PRESETS.oral_peripheral.weights.potency;
    const evaluations = isDefaultOral
      ? currentRun.evaluations
      : applyMpoScoring(currentRun.evaluations, currentRun.target, mpoConfig).reRankedEvaluations;

    return {
      ...currentRun,
      evaluations,
      agentLogs: buildAgentLogs(
        currentRun.researchId,
        currentRun.target,
        evaluations.length,
        currentRun.retrievedDocuments.length,
        Boolean(currentRun.aiReport),
        t.agentLogs,
        currentRun.createdAt,
        currentRun.vhtsSummary,
        locale
      ),
    };
  }, [currentRun, mpoConfig, t.agentLogs, locale]);

  const handleUpdateWetLabMeasurements = useCallback(
    (next: WetLabMeasurement[]) => {
      setWetLabMeasurements(next);
      saveLocalAssayFeedback(currentRun.researchId, next);
      if (user && activeCloudDocId && next.length > 0) {
        const latest = next[next.length - 1];
        saveCloudAssayFeedback(activeCloudDocId, latest).catch(() => {
          // non-blocking cloud sync
        });
      }
    },
    [currentRun.researchId, user, activeCloudDocId]
  );

  const handleCancelWorkflow = useCallback(() => {
    if (workflowAbortRef.current) {
      workflowAbortRef.current.abort();
      workflowAbortRef.current = null;
    }
    setIsRunningWorkflow(false);
    setBatchProgress(null);
  }, []);

  const executeWorkflow = useCallback(
    async (
      targetToRun: ProteinTarget,
      candidatesToRun: CandidateInputItem[],
      tasksToRun: ResearchTaskFlags,
      vhtsSummary?: VhtsSyncSummary | null
    ) => {
      if (workflowAbortRef.current) {
        workflowAbortRef.current.abort();
      }
      const controller = new AbortController();
      workflowAbortRef.current = controller;

      setIsRunningWorkflow(true);
      setReportError(null);
      setActiveCloudDocId(null);
      hasUserModifiedWorkspaceRef.current = true;
      const nextCounter = runCounter + 1;
      setRunCounter(nextCounter);
      const researchId = `RES-2026-${String(nextCounter).padStart(4, '0')}`;

      const totalCount = candidatesToRun.length;
      const showChunkedProgress = totalCount > 25;
      const stageLabels =
        locale === 'en'
          ? [
              'Parsing molecular graphs & descriptors',
              'Running ESOL / Tox21 / Clinical MoA models',
              'Finalizing multi-agent prioritization',
            ]
          : locale === 'ja'
            ? [
                '分子グラフと記述子を解析中',
                'ESOL / Tox21 / 臨床作用機序を算出中',
                'マルチエージェント順位付けを完了中',
              ]
            : [
                '解析分子结构与理化描述符',
                '执行 ESOL / Tox21 / 临床作用机制评估',
                '汇总多代理排序与证据归档',
              ];

      if (showChunkedProgress) {
        setBatchProgress({
          completed: Math.min(totalCount, Math.max(1, Math.round(totalCount * 0.2))),
          total: totalCount,
          stage: stageLabels[0],
        });
        await new Promise((resolve) => window.setTimeout(resolve, 40));
        if (controller.signal.aborted) return;
        setBatchProgress({
          completed: Math.min(totalCount, Math.max(1, Math.round(totalCount * 0.65))),
          total: totalCount,
          stage: stageLabels[1],
        });
      }

      try {
        const isBuiltin = PROTEIN_TARGETS.some((tItem) => tItem.targetId === targetToRun.targetId);
        const resp = await fetch('/api/predictions/run', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            targetId: targetToRun.targetId,
            customTarget: isBuiltin ? undefined : targetToRun,
            candidates: candidatesToRun,
          }),
        });
        if (controller.signal.aborted) return;

        if (showChunkedProgress) {
          setBatchProgress({
            completed: totalCount,
            total: totalCount,
            stage: stageLabels[2],
          });
        }

        if (resp.ok) {
          const data = await resp.json();
          if (controller.signal.aborted) return;
          const createdAt = data.evaluatedAt ?? new Date().toISOString();
          const logs = buildAgentLogs(
            researchId,
            targetToRun,
            data.evaluations.length,
            data.retrievedDocuments.length,
            false,
            t.agentLogs,
            createdAt,
            vhtsSummary,
            locale
          );
          setCurrentRun({
            researchId,
            target: targetToRun,
            tasks: tasksToRun,
            evaluations: data.evaluations,
            retrievedDocuments: data.retrievedDocuments,
            agentLogs: logs,
            createdAt,
            aiReport: null,
            vhtsSummary: vhtsSummary ?? null,
          });
        } else {
          setCurrentRun(
            createInitialRun(
              targetToRun,
              candidatesToRun,
              tasksToRun,
              t.agentLogs,
              nextCounter,
              undefined,
              null,
              vhtsSummary,
              locale
            )
          );
        }
      } catch (err: unknown) {
        if (controller.signal.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
          return;
        }
        setCurrentRun(
          createInitialRun(
            targetToRun,
            candidatesToRun,
            tasksToRun,
            t.agentLogs,
            nextCounter,
            undefined,
            null,
            vhtsSummary,
            locale
          )
        );
      } finally {
        if (workflowAbortRef.current === controller) {
          workflowAbortRef.current = null;
          setIsRunningWorkflow(false);
          setBatchProgress(null);
        }
      }
    },
    [runCounter, t.agentLogs, locale]
  );

  const allAvailableTargets = useMemo(
    () => [...PROTEIN_TARGETS, ...customTargets],
    [customTargets]
  );

  const runVhtsAndOptionallySync = useCallback(
    (params: {
      source: 'builtin' | 'custom';
      compounds: VhtsInputCompound[];
      target: ProteinTarget;
      autoSync: boolean;
      syncLimit: number;
      syncMode: 'replace' | 'append';
      baseCandidates?: CandidateInputItem[];
    }) => {
      const t0 = performance.now();
      const res = runVirtualHtsFunnel(params.compounds, params.target);
      const durationMs = Math.max(18, Math.round(performance.now() - t0));
      const syncedHits = selectVhtsWorkspaceSyncHits(res, params.syncLimit);

      setVhtsSession({
        source: params.source,
        compounds: params.compounds,
        result: res,
        targetId: params.target.targetId,
        durationMs,
        syncLimit: params.syncLimit,
        syncMode: params.syncMode,
        syncedToWorkspace: params.autoSync && syncedHits.length > 0,
      });

      if (params.autoSync && syncedHits.length > 0) {
        const existing = params.baseCandidates ?? candidates;
        let nextCandidates: CandidateInputItem[];
        if (params.syncMode === 'append') {
          const seen = new Set(existing.map((c) => c.smiles));
          const merged = [...existing];
          for (const hit of syncedHits) {
            if (merged.length >= 500) break;
            if (!seen.has(hit.smiles)) {
              seen.add(hit.smiles);
              merged.push(hit);
            }
          }
          nextCandidates = merged;
        } else {
          nextCandidates = syncedHits;
        }

        const vhtsSummary: VhtsSyncSummary = {
          source: params.source,
          targetId: params.target.targetId,
          targetSymbol: params.target.symbol,
          totalInputCount: res.totalInputCount,
          validCount: res.points.length,
          passedCount: res.passedCount,
          clusterCount: res.clusterCount,
          syncedCount: nextCandidates.length,
          syncMode: params.syncMode,
          durationMs,
        };
        setCandidates(nextCandidates);
        void executeWorkflow(params.target, nextCandidates, tasks, vhtsSummary);
      }

      return { result: res, durationMs, syncedCount: syncedHits.length };
    },
    [candidates, executeWorkflow, tasks]
  );

  const handleRestoreDefaultCandidates = () => {
    const presetCandidates =
      DEFAULT_CANDIDATES_BY_TARGET[selectedTarget.targetId] ??
      DEFAULT_CANDIDATES_BY_TARGET['TARGET-GCK'];
    setCandidates(presetCandidates);
    if (vhtsSession) {
      setVhtsSession({ ...vhtsSession, syncedToWorkspace: false });
    }
    void executeWorkflow(selectedTarget, presetCandidates, tasks, null);
  };

  const handleChangeTarget = (targetId: string) => {
    const found = allAvailableTargets.find((tItem) => tItem.targetId === targetId);
    if (!found) return;
    setSelectedTarget(found);
    setCustomGoal(null);

    if (vhtsSession) {
      // Bi-directional linkage: re-screen loaded vHTS library against newly selected target
      const shouldKeepSynced = vhtsSession.syncedToWorkspace || Boolean(currentRun.vhtsSummary);
      const presetCandidates = DEFAULT_CANDIDATES_BY_TARGET[found.targetId] ?? candidates;
      runVhtsAndOptionallySync({
        source: vhtsSession.source,
        compounds: vhtsSession.compounds,
        target: found,
        autoSync: shouldKeepSynced,
        syncLimit: vhtsSession.syncLimit,
        syncMode: vhtsSession.syncMode,
        baseCandidates: presetCandidates,
      });
      if (!shouldKeepSynced) {
        setCandidates(presetCandidates);
        void executeWorkflow(found, presetCandidates, tasks, null);
      }
      return;
    }

    const presetCandidates = DEFAULT_CANDIDATES_BY_TARGET[found.targetId] ?? candidates;
    setCandidates(presetCandidates);
    void executeWorkflow(found, presetCandidates, tasks, null);
  };

  const handleLoadLiveTarget = (liveTarget: ProteinTarget) => {
    setCustomTargets((prev) => [
      liveTarget,
      ...prev.filter((item) => item.targetId !== liveTarget.targetId),
    ]);
    setSelectedTarget(liveTarget);
    setCustomGoal(null);
    if (vhtsSession) {
      const shouldKeepSynced = vhtsSession.syncedToWorkspace || Boolean(currentRun.vhtsSummary);
      runVhtsAndOptionallySync({
        source: vhtsSession.source,
        compounds: vhtsSession.compounds,
        target: liveTarget,
        autoSync: shouldKeepSynced,
        syncLimit: vhtsSession.syncLimit,
        syncMode: vhtsSession.syncMode,
        baseCandidates: candidates,
      });
      if (!shouldKeepSynced) {
        void executeWorkflow(liveTarget, candidates, tasks, null);
      }
      return;
    }
    void executeWorkflow(liveTarget, candidates, tasks, null);
  };

  const handleLoadDiscoveryIntoWorkspace = (
    target: ProteinTarget,
    discoveredCandidates: CandidateInputItem[],
    goal: string
  ) => {
    const isBuiltin = PROTEIN_TARGETS.some((item) => item.targetId === target.targetId);
    if (!isBuiltin) {
      setCustomTargets((prev) => [
        target,
        ...prev.filter((item) => item.targetId !== target.targetId),
      ]);
    }
    setSelectedTarget(target);
    setCandidates(discoveredCandidates);
    setCustomGoal(goal || null);
    setActiveTab('workspace');
    void executeWorkflow(target, discoveredCandidates, tasks);
  };

  const handleLoadPipelineItemToWorkspace = (item: ProgramPipelineCandidate) => {
    const symUpper = item.targetSymbol.trim().toUpperCase();
    const matchedTarget =
      PROTEIN_TARGETS.find((t) => t.symbol.toUpperCase() === symUpper) ??
      customTargets.find((t) => t.symbol.toUpperCase() === symUpper) ??
      null;

    const targetObj: ProteinTarget = matchedTarget ?? {
      targetId: `PIPE-TGT-${symUpper.replace(/[^A-Z0-9_-]/g, '') || 'CUSTOM'}`,
      symbol: symUpper || 'TARGET',
      name: `${item.targetSymbol} (${item.programName})`,
      uniprotId: 'AFDB',
      pdbId: 'AFDB',
      diseaseArea: item.programName.split('·')[0]?.trim() || 'Preclinical Program',
      structureSource: 'AlphaFold DB v4',
      resolutionAngstrom: null,
      pLddtScore: 88.5,
      pathway: `${item.targetSymbol} Preclinical Signaling`,
      sequenceLength: 480,
      sequencePreview:
        'MSGLVPRGSHMGSAAKLVIGDGAVGKTCLLISYTTNAFPGEYIPTVFDNYSANVMVDGKPVNLGLWDTAGQEDYDRLRPLSYPQTDVFLICFSLVSPASFENVRAKWYPEVRHHCPNTPIILVGTKLDLRDDKDTIEKLKEKKLTPITYPQGLAMAKEIGAVKYLECSALTQRGLKTVFDEAIRAVLCPPPVKKRKRKCLLL',
      bindingPocketNote: `Pipeline handoff pocket evaluation for ${item.targetSymbol} (${item.stage} / ${item.decision}).`,
    };

    const prov = parsePipelineProvenance(item);
    const workspacePool: CandidateInputItem[] = [
      {
        id: `PIPE-LEAD-${item.id.slice(-8)}`,
        name: item.moleculeName,
        smiles: item.smiles,
      },
    ];
    if (prov.parentSmiles && prov.parentSmiles !== item.smiles) {
      workspacePool.push({
        id: `PIPE-R0-${item.id.slice(-8)}`,
        name: `${prov.parentName ?? 'Baseline'} [R0 基线]`,
        smiles: prov.parentSmiles,
      });
    }
    const existingDefaults = DEFAULT_CANDIDATES_BY_TARGET[targetObj.targetId] ?? [];
    for (const def of existingDefaults.slice(0, 3)) {
      if (!workspacePool.some((c) => c.smiles === def.smiles)) {
        workspacePool.push(def);
      }
    }

    handleLoadDiscoveryIntoWorkspace(
      targetObj,
      workspacePool,
      `${item.programName} · ${item.moleculeName} (${item.stage}/${item.decision}) 深度湿实验前评估`
    );
  };

  const handleRestoreSessionSnapshot = (snapshot: ResearchSessionSnapshot) => {
    const isBuiltin = PROTEIN_TARGETS.some((item) => item.targetId === snapshot.target.targetId);
    if (!isBuiltin) {
      setCustomTargets((prev) => [
        snapshot.target,
        ...prev.filter((item) => item.targetId !== snapshot.target.targetId),
      ]);
    }
    setSelectedTarget(snapshot.target);
    setCandidates(snapshot.candidates);
    setCustomGoal(snapshot.researchGoal || null);
    setTasks(snapshot.tasks);
    void executeWorkflow(snapshot.target, snapshot.candidates, snapshot.tasks);
  };

  const handleSaveDiscoveryRun = async (
    target: ProteinTarget,
    discoveredCandidates: CandidateInputItem[],
    goal: string
  ) => {
    const isBuiltin = PROTEIN_TARGETS.some((item) => item.targetId === target.targetId);
    if (!isBuiltin) {
      setCustomTargets((prev) => [
        target,
        ...prev.filter((item) => item.targetId !== target.targetId),
      ]);
    }
    const nextCounter = runCounter + 1;
    setRunCounter(nextCounter);
    const discoveryRun = createInitialRun(
      target,
      discoveredCandidates,
      tasks,
      t.agentLogs,
      nextCounter
    );
    try {
      if (user) {
        const record = buildSavedRunFromActive(
          discoveryRun,
          goal,
          locale,
          user.uid,
          'cloud'
        );
        const saved = await saveCloudResearchRun(record);
        setSavedRuns((prev) => [saved, ...prev.filter((r) => r.id !== saved.id)]);
      } else {
        const record = buildSavedRunFromActive(
          discoveryRun,
          goal,
          locale,
          'local-user',
          'local'
        );
        const nextLocal = saveLocalRun(record);
        setSavedRuns(nextLocal);
      }
    } catch {
      const record = buildSavedRunFromActive(
        discoveryRun,
        goal,
        locale,
        'local-user',
        'local'
      );
      const nextLocal = saveLocalRun(record);
      setSavedRuns(nextLocal);
    }
  };

  const handleImportBundle = (bundle: ResearchProjectBundle) => {
    const isBuiltin = PROTEIN_TARGETS.some((item) => item.targetId === bundle.target.targetId);
    if (!isBuiltin) {
      setCustomTargets((prev) => [
        bundle.target,
        ...prev.filter((item) => item.targetId !== bundle.target.targetId),
      ]);
    }
    setSelectedTarget(bundle.target);
    setCandidates(bundle.candidates);
    setCustomGoal(bundle.researchGoal || null);
    setActiveCloudDocId(null);
    const restoredRun = createInitialRun(
      bundle.target,
      bundle.candidates,
      tasks,
      t.agentLogs,
      runCounter + 1,
      bundle.researchId,
      bundle.aiReport ?? null
    );
    setRunCounter((c) => c + 1);
    setCurrentRun(restoredRun);
    if (bundle.chatTurns.length > 0) {
      setChatTurns(bundle.chatTurns);
      saveLocalChatTurns(bundle.researchId, bundle.chatTurns);
    }
    if (bundle.wetLabMeasurements && bundle.wetLabMeasurements.length > 0) {
      setWetLabMeasurements(bundle.wetLabMeasurements);
      saveLocalAssayFeedback(bundle.researchId, bundle.wetLabMeasurements);
    }
    if (bundle.mpoProfileId && MPO_PRESETS[bundle.mpoProfileId]) {
      const preset = MPO_PRESETS[bundle.mpoProfileId];
      setMpoConfig({ ...preset, weights: { ...preset.weights } });
    }
    setActiveTab('workspace');
  };

  const handleAddCandidate = (name: string, smiles: string): string | null => {
    if (!smiles) return t.workspace.errors.emptySmiles;
    const check = analyzeMolecule(smiles, { name: name || undefined });
    if (check.success === false) {
      return check.error;
    }
    if (candidates.length >= 500) {
      return t.workspace.errors.maxCandidates;
    }
    if (candidates.some((c) => c.smiles === check.descriptors.canonicalSmiles)) {
      return t.workspace.errors.duplicateSmiles;
    }
    const newItem: CandidateInputItem = {
      id: check.moleculeId,
      name: name || check.moleculeId,
      smiles: check.descriptors.canonicalSmiles,
    };
    const updated = [...candidates, newItem];
    setCandidates(updated);
    executeWorkflow(selectedTarget, updated, tasks);
    return null;
  };

  const handleBatchImportCandidates = (imported: CandidateInputItem[]) => {
    if (imported.length === 0) return;
    const updated = [...candidates, ...imported].slice(0, 500);
    setCandidates(updated);
    executeWorkflow(selectedTarget, updated, tasks);
  };

  const handleRemoveCandidate = (id: string) => {
    if (candidates.length <= 1) return;
    const updated = candidates.filter((c) => c.id !== id);
    setCandidates(updated);
    executeWorkflow(selectedTarget, updated, tasks);
  };

  const handleReplaceCandidates = (nextCandidates: CandidateInputItem[]) => {
    if (nextCandidates.length === 0) return;
    const bounded = nextCandidates.slice(0, 500);
    setCandidates(bounded);
    void executeWorkflow(selectedTarget, bounded, tasks, currentRun.vhtsSummary);
  };

  const handleToggleTask = (key: keyof ResearchTaskFlags) => {
    setTasks((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleInspectMolecule = (smiles: string, name: string) => {
    setExplorerTarget((prev) => ({ smiles, name, isDefault: false, key: prev.key + 1 }));
    setActiveTab('explorer');
  };

  const handleSignInGoogle = async () => {
    try {
      const signedInUser = await signInWithGooglePopup();
      if (signedInUser) {
        const entry = await recordServerAccessEvent(
          {
            eventType: 'login',
            tabName: activeTab,
            locale,
            sessionId,
          },
          signedInUser
        );
        const detectedIp = entry?.ip ?? visitorInfo?.ip ?? 'unknown';
        if (signedInUser.emailVerified) {
          upsertCloudUserProfile(signedInUser, detectedIp)
            .then((profile) => {
              if (profile) setUserProfile(profile);
            })
            .catch(() => {});
          saveCloudAccessLog(signedInUser, {
            ip: detectedIp,
            eventType: 'login',
            tabName: activeTab,
            browser: entry?.browser ?? visitorInfo?.browser ?? 'Unknown',
            os: entry?.os ?? visitorInfo?.os ?? 'Unknown',
            deviceType: entry?.deviceType ?? visitorInfo?.deviceType ?? 'unknown',
            locale,
            sessionId,
          }).catch(() => {});
        }
      }
    } catch {
      // popup closed or blocked
    }
  };

  const handleSignOut = async () => {
    const currentUser = user;
    try {
      const entry = await recordServerAccessEvent(
        {
          eventType: 'logout',
          tabName: activeTab,
          locale,
          sessionId,
        },
        currentUser
      );
      if (currentUser?.emailVerified) {
        await saveCloudAccessLog(currentUser, {
          ip: entry?.ip ?? visitorInfo?.ip ?? 'unknown',
          eventType: 'logout',
          tabName: activeTab,
          browser: entry?.browser ?? visitorInfo?.browser ?? 'Unknown',
          os: entry?.os ?? visitorInfo?.os ?? 'Unknown',
          deviceType: entry?.deviceType ?? visitorInfo?.deviceType ?? 'unknown',
          locale,
          sessionId,
        }).catch(() => {});
      }
      await signOutFirebase();
      setUserProfile(null);
    } catch {
      // ignore
    }
  };

  const handleSaveGuestLabel = (nextLabel: string) => {
    const saved = saveStoredGuestLabel(nextLabel);
    pendingRestoreTriggerRef.current = true;
    setGuestLabel(saved);
    void recordServerAccessEvent(
      {
        eventType: 'page_visit',
        tabName: activeTab,
        locale,
        guestLabel: saved,
        sessionId,
      },
      user
    );
  };

  const persistWorkspaceRun = useCallback(
    async (
      runToPersist: ResearchProjectRun,
      goalText: string,
      options: { manual: boolean }
    ) => {
      if (runToPersist.evaluations.length === 0) return;

      const rawSig = computeRunPersistenceSignature({
        targetId: runToPersist.target.targetId,
        candidates: runToPersist.evaluations.map((e) => ({ name: e.name, smiles: e.smiles })),
        researchGoal: goalText,
        hasAiReport: Boolean(runToPersist.aiReport),
        aiReportGeneratedAt: runToPersist.aiReport?.generatedAt ?? null,
        vhtsInputCount: runToPersist.vhtsSummary?.totalInputCount ?? null,
        vhtsSyncedCount: runToPersist.vhtsSummary?.syncedCount ?? null,
      });
      const scopedSig = `${identityScope.scopeKey}::${rawSig}`;
      if (!options.manual && scopedSig === lastAutoSavedSignatureRef.current) {
        return;
      }

      if (options.manual) {
        setIsSavingRun(true);
        setSaveFeedback(null);
      }

      const ownerMeta = {
        ownerEmail: identityScope.ownerEmail,
        ownerDisplayName: identityScope.displayUsername || null,
      };

      try {
        let primarySaved: SavedResearchRun;

        if (user?.emailVerified) {
          const cloudRecord = buildSavedRunFromActive(
            runToPersist,
            goalText,
            locale,
            user.uid,
            'cloud',
            undefined,
            ownerMeta
          );
          try {
            primarySaved = await saveCloudResearchRun(cloudRecord);
            setActiveCloudDocId(primarySaved.id);
          } catch {
            primarySaved = { ...cloudRecord, source: 'local' };
          }

          // Mirror to server persistent DB so Admin Console unifies Firestore + Server DB
          const serverMirrored = await saveServerWorkspaceRun(
            primarySaved,
            user,
            '',
            rawSig
          );
          if (primarySaved.source !== 'cloud' && serverMirrored) {
            primarySaved = serverMirrored;
          }
          saveLocalRun(primarySaved, identityScope.localStorageSuffix);
        } else if (identityScope.displayUsername) {
          const serverRecord = buildSavedRunFromActive(
            runToPersist,
            goalText,
            locale,
            `guest_${identityScope.localStorageSuffix}`,
            'server',
            undefined,
            ownerMeta
          );
          const savedToServer = await saveServerWorkspaceRun(
            serverRecord,
            null,
            identityScope.displayUsername,
            rawSig
          );
          primarySaved = savedToServer ?? { ...serverRecord, source: 'local' };
          saveLocalRun(primarySaved, identityScope.localStorageSuffix);
        } else {
          const localRecord = buildSavedRunFromActive(
            runToPersist,
            goalText,
            locale,
            'local-user',
            'local',
            undefined,
            ownerMeta
          );
          primarySaved = localRecord;
          saveLocalRun(primarySaved, identityScope.localStorageSuffix);
        }

        lastAutoSavedSignatureRef.current = scopedSig;
        setSavedRuns((prev) => mergeSavedResearchRuns([primarySaved], prev, 100));

        const toast =
          primarySaved.source === 'cloud'
            ? options.manual
              ? adv.auth.savedCloudToast
              : locale === 'ja'
                ? 'クラウドDBへ自動保存しました'
                : locale === 'en'
                  ? 'Auto-saved to Cloud Firestore'
                  : '已自动保存至云端数据库'
            : primarySaved.source === 'server'
              ? locale === 'ja'
                ? `データベースに自動保存しました (${identityScope.displayUsername})`
                : locale === 'en'
                  ? `Auto-saved to database (${identityScope.displayUsername})`
                  : `结果已自动保存至数据库 (${identityScope.displayUsername})`
              : options.manual
                ? adv.auth.savedLocalToast
                : locale === 'ja'
                  ? 'ローカル履歴に自動保存しました'
                  : locale === 'en'
                    ? 'Auto-saved to local history'
                    : '结果已自动保存至本地缓存';

        setSaveFeedback(toast);
        setTimeout(() => setSaveFeedback((curr) => (curr === toast ? null : curr)), 4000);
      } finally {
        if (options.manual) {
          setIsSavingRun(false);
        }
      }
    },
    [adv.auth.savedCloudToast, adv.auth.savedLocalToast, identityScope, locale, user]
  );

  // Debounced automatic persistence whenever user completes a workflow run or AI report
  useEffect(() => {
    if (!authReady || isRunningWorkflow || !hasUserModifiedWorkspaceRef.current) {
      return;
    }
    const timer = window.setTimeout(() => {
      void persistWorkspaceRun(localizedRun, effectiveResearchGoal, { manual: false });
    }, 450);
    return () => window.clearTimeout(timer);
  }, [
    authReady,
    isRunningWorkflow,
    localizedRun,
    effectiveResearchGoal,
    persistWorkspaceRun,
  ]);

  const handleSaveCurrentRun = async () => {
    hasUserModifiedWorkspaceRef.current = true;
    await persistWorkspaceRun(localizedRun, effectiveResearchGoal, { manual: true });
  };

  const handleRestoreRun = (saved: SavedResearchRun) => {
    const foundTarget =
      allAvailableTargets.find((item) => item.targetId === saved.targetId) ?? PROTEIN_TARGETS[0];
    const restoredCandidates =
      saved.candidates.length > 0
        ? saved.candidates
        : DEFAULT_CANDIDATES_BY_TARGET[foundTarget.targetId] ?? candidates;
    const restoredSig = `${identityScope.scopeKey}::${computeRunPersistenceSignature({
      targetId: foundTarget.targetId,
      candidates: restoredCandidates,
      researchGoal: saved.researchGoal,
      hasAiReport: Boolean(saved.aiReport),
      aiReportGeneratedAt: saved.aiReport?.generatedAt ?? null,
    })}`;
    lastAutoSavedSignatureRef.current = restoredSig;
    hasUserModifiedWorkspaceRef.current = false;

    setSelectedTarget(foundTarget);
    setCandidates(restoredCandidates);
    setCustomGoal(saved.researchGoal);
    setActiveCloudDocId(saved.source === 'cloud' ? saved.id : null);
    setCurrentRun(
      createInitialRun(
        foundTarget,
        restoredCandidates,
        tasks,
        t.agentLogs,
        runCounter,
        saved.researchId,
        saved.aiReport ?? null,
        null,
        locale
      )
    );
    setActiveTab('workspace');
  };

  const handleDeleteRun = async (saved: SavedResearchRun) => {
    if (saved.source === 'cloud' && user) {
      await deleteCloudResearchRun(saved.id).catch(() => {});
    }
    if (saved.source === 'server' || saved.source === 'cloud') {
      await deleteServerWorkspaceRun(saved.id, user, identityScope.displayUsername).catch(() => {});
    }
    deleteLocalRun(saved.id, identityScope.localStorageSuffix);
    setSavedRuns((prev) => prev.filter((r) => r.id !== saved.id));
  };

  const handleUpdateRunMetadata = async (saved: SavedResearchRun, patch: RunMetadataPatch) => {
    const clean = sanitizeRunMetadataPatch(patch);
    const nowIso = new Date().toISOString();
    setSavedRuns((prev) =>
      prev.map((r) => (r.id === saved.id ? { ...r, ...clean, updatedAtIso: nowIso } : r))
    );
    updateLocalRunMetadata(saved.id, clean, identityScope.localStorageSuffix);
    if (saved.source === 'cloud' && user?.emailVerified) {
      await updateCloudRunMetadata(saved.id, clean).catch(() => {});
    }
    if (saved.source === 'server' || saved.source === 'cloud' || identityScope.displayUsername) {
      await updateServerWorkspaceRunMetadata(
        saved.id,
        clean,
        user,
        identityScope.displayUsername
      ).catch(() => {});
    }
  };

  const handleGenerateAiReport = async () => {
    setIsGeneratingReport(true);
    setReportError(null);
    try {
      const isBuiltin = PROTEIN_TARGETS.some((item) => item.targetId === currentRun.target.targetId);
      const resp = await fetch('/api/agent/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetId: currentRun.target.targetId,
          customTarget: isBuiltin ? undefined : currentRun.target,
          researchGoal: effectiveResearchGoal,
          locale,
          reasoningMode,
          mpoProfileId: mpoConfig.profileId,
          wetLabMeasurements,
          candidates: localizedRun.evaluations.map((e) => ({
            id: e.moleculeId,
            name: e.name,
            smiles: e.smiles,
          })),
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.report) {
        const fallbackErr =
          locale === 'ja'
            ? `AI レポート生成に失敗しました (HTTP ${resp.status})`
            : locale === 'en'
              ? `AI report generation failed (HTTP ${resp.status})`
              : `AI 报告生成失败 (HTTP ${resp.status})`;
        setReportError(data.error ?? fallbackErr);
        return;
      }
      const report = data.report as GeminiResearchReport;
      setCurrentRun((prev) => ({
        ...prev,
        aiReport: report,
        agentLogs: buildAgentLogs(
          prev.researchId,
          prev.target,
          prev.evaluations.length,
          prev.retrievedDocuments.length,
          true,
          t.agentLogs,
          prev.createdAt,
          prev.vhtsSummary,
          locale
        ),
      }));

      // Mark modified so auto-save persists the AI report into DB even if not yet saved
      hasUserModifiedWorkspaceRef.current = true;

      // If this run is already synced in Cloud Firestore, attach the report automatically
      if (user && activeCloudDocId) {
        attachAiReportToCloudRun(activeCloudDocId, report).catch(() => {
          // non-blocking sync update
        });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setReportError(
        locale === 'ja'
          ? `サーバー側 Gemini Scientific Agent へ接続できませんでした：${msg}`
          : locale === 'en'
            ? `Failed to reach server Gemini Scientific Agent: ${msg}`
            : `无法连接服务端 Gemini Scientific Agent 接口：${msg}`
      );
    } finally {
      setIsGeneratingReport(false);
    }
  };

  const handleSendChatMessage = async (message: string) => {
    const runId = currentRun.researchId;
    const userTurn: ChatTurn = {
      id: `MSG-${Date.now().toString(36)}-u`,
      runId,
      role: 'user',
      content: message,
      citedDocIds: [],
      modelName: 'user',
      createdAtIso: new Date().toISOString(),
    };

    const nextTurns = [...chatTurns, userTurn];
    setChatTurns(nextTurns);
    saveLocalChatTurns(runId, nextTurns);
    setIsSendingChat(true);
    setChatError(null);

    if (user && activeCloudDocId) {
      saveCloudChatTurn({ ...userTurn, runId: activeCloudDocId }).catch(() => {});
    }

    try {
      const isBuiltin = PROTEIN_TARGETS.some((item) => item.targetId === currentRun.target.targetId);
      const resp = await fetch('/api/agent/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetId: currentRun.target.targetId,
          customTarget: isBuiltin ? undefined : currentRun.target,
          researchGoal: effectiveResearchGoal,
          locale,
          message,
          history: chatTurns.slice(-8).map((turn) => ({
            role: turn.role,
            content: turn.content,
          })),
          candidates: currentRun.evaluations.map((e) => ({
            id: e.moleculeId,
            name: e.name,
            smiles: e.smiles,
          })),
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.reply) {
        setChatError(data.error ?? `Scientific Agent error (HTTP ${resp.status})`);
        return;
      }

      const assistantTurn: ChatTurn = {
        id: `MSG-${Date.now().toString(36)}-a`,
        runId,
        role: 'assistant',
        content: String(data.reply),
        citedDocIds: Array.isArray(data.citedDocumentIds) ? data.citedDocumentIds : [],
        modelName: String(data.modelName ?? 'gemini-4-hydrogen'),
        createdAtIso: String(data.timestamp ?? new Date().toISOString()),
      };
      const updatedTurns = [...nextTurns, assistantTurn];
      setChatTurns(updatedTurns);
      saveLocalChatTurns(runId, updatedTurns);

      if (user && activeCloudDocId) {
        saveCloudChatTurn({ ...assistantTurn, runId: activeCloudDocId }).catch(() => {});
      }
    } catch (err: unknown) {
      setChatError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsSendingChat(false);
    }
  };

  const handleClearChat = () => {
    setChatTurns([]);
    saveLocalChatTurns(currentRun.researchId, []);
    setChatError(null);
  };

  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handlePromoteToPipeline = async (payload: {
    programName: string;
    targetSymbol: string;
    moleculeName: string;
    smiles: string;
    mpoScore: number;
    fihDoseMg: number;
    logD74: number;
    bcsClass: BcsClass;
    reviewNote: string;
  }) => {
    const clean = sanitizePipelinePayload({
      ...payload,
      stage: 'HIT',
      decision: 'PENDING',
    });
    if (user?.emailVerified) {
      try {
        const created = await createCloudPipelineCandidate(user, clean);
        setPipelineItems((prev) => [created, ...prev]);
        return;
      } catch {
        // Fallback to local state if Firestore write fails
      }
    }
    const now = new Date().toISOString();
    const localItem: ProgramPipelineCandidate = {
      id: `PIPE_LOCAL_${Date.now().toString(36)}`,
      ownerId: user?.uid ?? 'local',
      ...clean,
      reviewerEmail: user?.email ?? 'demo@wangcai-studio.local',
      status: 'active',
      storageMode: 'local',
      createdAtIso: now,
      updatedAtIso: now,
    };
    setPipelineItems((prev) => {
      const next = [localItem, ...prev];
      saveLocalPipelineCandidates(next);
      return next;
    });
  };

  const handlePromoteActiveRunLead = async () => {
    const top = localizedRun.evaluations[0];
    if (!top) return;
    const pka = computePkaAndLogDProfile(top.smiles, top.descriptors);
    const dose = computeHumanDoseAndTi(top, localizedRun.target, null);
    const bcs = evaluateBcsAndFormulation(top, localizedRun.target);
    await handlePromoteToPipeline({
      programName: `${localizedRun.target.symbol} · ${localizedRun.researchId}`,
      targetSymbol: localizedRun.target.symbol,
      moleculeName: top.name,
      smiles: top.smiles,
      mpoScore: top.compositeScore,
      fihDoseMg: dose.predictedDailyDoseQdMg,
      logD74: pka.logD74,
      bcsClass: bcs.bcsClass,
      reviewNote: `Promoted from active workspace (${localizedRun.target.symbol}), BCS ${bcs.bcsClass}, FIH QD ${dose.predictedDailyDoseQdMg} mg.`,
    });
  };

  const handleUpdatePipelineItem = async (
    itemId: string,
    patch: {
      stage: PipelineStage;
      decision: PipelineDecision;
      reviewNote: string;
      programName: string;
    }
  ) => {
    const targetItem = pipelineItems.find((it) => it.id === itemId);
    if (user?.emailVerified && targetItem?.storageMode === 'cloud') {
      try {
        await updateCloudPipelineCandidate(itemId, patch);
      } catch {
        // Non-blocking fallback
      }
    }
    const now = new Date().toISOString();
    setPipelineItems((prev) => {
      const next = prev.map((it) =>
        it.id === itemId
          ? {
              ...it,
              stage: patch.stage,
              decision: patch.decision,
              reviewNote: patch.reviewNote.trim().slice(0, 600),
              programName: patch.programName.trim().slice(0, 100) || it.programName,
              updatedAtIso: now,
            }
          : it
      );
      if (!user) saveLocalPipelineCandidates(next);
      return next;
    });
  };

  const handleArchivePipelineItem = async (itemId: string) => {
    const targetItem = pipelineItems.find((it) => it.id === itemId);
    if (user?.emailVerified && targetItem?.storageMode === 'cloud') {
      try {
        await archiveCloudPipelineCandidate(itemId);
      } catch {
        // Non-blocking fallback
      }
    }
    setPipelineItems((prev) => {
      const next = prev.map((it) =>
        it.id === itemId ? { ...it, status: 'archived' as const } : it
      );
      if (!user) saveLocalPipelineCandidates(next);
      return next;
    });
  };

  const handleQuickRunFromTopBar = () => {
    setActiveTab('workspace');
    executeWorkflow(selectedTarget, candidates, tasks);
  };

  const handlePinMolecule = useCallback(
    (payload: { name: string; smiles: string; sourceLabel: string; targetSymbol: string }) => {
      setPinnedMolecules((prev) => {
        const next = addPinnedMolecule(prev, payload);
        savePinnedMolecules(next);
        return next;
      });
    },
    []
  );

  const handleRemovePinned = useCallback((id: string) => {
    setPinnedMolecules((prev) => {
      const next = prev.filter((item) => item.id !== id);
      savePinnedMolecules(next);
      return next;
    });
  }, []);

  const handleClearPinned = useCallback(() => {
    setPinnedMolecules([]);
    savePinnedMolecules([]);
    setIsCompareDrawerOpen(false);
  }, []);

  const pinnedSmilesSet = useMemo(
    () => new Set(pinnedMolecules.map((item) => item.smiles)),
    [pinnedMolecules]
  );

  const explorerInitialName = explorerTarget.isDefault
    ? locale === 'ja'
      ? 'Aspirin (アスピリン)'
      : locale === 'en'
        ? 'Aspirin'
        : 'Aspirin (阿司匹林)'
    : explorerTarget.name;

  const lazyFallback = (
    <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-slate-500 animate-pulse">
      {V112_COPY[locale].predTabs.loadingModule}
    </div>
  );

  const [activeShareId, setActiveShareId] = useState<string | null>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const raw = params.get('share')?.trim() ?? '';
      return /^SHR-[a-fA-F0-9]{8,24}$/.test(raw) ? raw : null;
    } catch {
      return null;
    }
  });

  const handleOpenSharePreview = useCallback((shareId: string) => {
    setActiveShareId(shareId);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('share', shareId);
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore history restrictions
    }
  }, []);

  const handleExitShareMode = useCallback(() => {
    setActiveShareId(null);
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('share');
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore history restrictions
    }
  }, []);

  if (activeShareId) {
    return (
      <SharedSnapshotReadOnlyView
        shareId={activeShareId}
        onExitShareMode={handleExitShareMode}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onQuickRun={handleQuickRunFromTopBar}
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
        isRunning={isRunningWorkflow}
        user={user}
        guestLabel={guestLabel}
        onSignInGoogle={handleSignInGoogle}
        savedRunCount={savedRuns.length}
        viewDensity={viewDensity}
        onToggleViewDensity={handleToggleViewDensity}
        globalRoleFocus={globalRoleFocus}
        onChangeGlobalRoleFocus={handleChangeGlobalRoleFocus}
        onOpenCopilot={() => setCopilotOpen(true)}
        onOpenGuidedTour={() => setGuidedTourOpen(true)}
      />

      <CommandPaletteModal
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        targets={allAvailableTargets}
        selectedTargetId={selectedTarget.targetId}
        evaluations={localizedRun.evaluations}
        onSelectTab={setActiveTab}
        onSelectTarget={handleChangeTarget}
        onInspectMolecule={handleInspectMolecule}
      />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <ErrorBoundary
          resetKey={activeTab}
          inline
          onFallbackHome={() => setActiveTab('workspace')}
        >
        {activeTab === 'workspace' && (
          <ResearchWorkspace
            selectedTarget={selectedTarget}
            customTargets={customTargets}
            onChangeTarget={handleChangeTarget}
            onLoadLiveTarget={handleLoadLiveTarget}
            candidates={candidates}
            onAddCandidate={handleAddCandidate}
            onBatchImportCandidates={handleBatchImportCandidates}
            onRemoveCandidate={handleRemoveCandidate}
            onReplaceCandidates={handleReplaceCandidates}
            researchGoal={effectiveResearchGoal}
            onChangeResearchGoal={setCustomGoal}
            tasks={tasks}
            onToggleTask={handleToggleTask}
            onRunWorkflow={() =>
              executeWorkflow(selectedTarget, candidates, tasks, currentRun.vhtsSummary)
            }
            isRunning={isRunningWorkflow}
            batchProgress={batchProgress}
            onCancelWorkflow={handleCancelWorkflow}
            onSaveRun={handleSaveCurrentRun}
            isSavingRun={isSavingRun}
            saveFeedback={saveFeedback}
            currentRun={localizedRun}
            onNavigateTab={setActiveTab}
            onInspectMolecule={handleInspectMolecule}
            onPinMolecule={handlePinMolecule}
            pinnedSmilesSet={pinnedSmilesSet}
            onRestoreSessionSnapshot={handleRestoreSessionSnapshot}
            vhtsSession={vhtsSession}
            onRunVhtsScreening={(payload) =>
              runVhtsAndOptionallySync({
                ...payload,
                target: selectedTarget,
              })
            }
            onRestoreDefaultCandidates={handleRestoreDefaultCandidates}
            wetLabMeasurements={wetLabMeasurements}
            viewDensity={viewDensity}
            onToggleViewDensity={handleToggleViewDensity}
            onOpenBoardroomDeck={() => setBoardroomDeckOpen(true)}
            onOpenCopilot={() => setCopilotOpen(true)}
            onOpenGuidedTour={() => setGuidedTourOpen(true)}
            copilotCommand={copilotCommand}
            activeTppProfile={activeTppProfile}
            customTppProfiles={customTppProfiles}
            onSelectTppProfile={handleSelectTppProfile}
            onSaveCustomTppProfile={handleSaveCustomTppProfile}
          />
        )}

        {(discoveryMounted || activeTab === 'discovery') && (
          <div className={activeTab === 'discovery' ? '' : 'hidden'}>
            <Suspense fallback={lazyFallback}>
              <DiscoveryAutopilotView
                onLoadIntoWorkspace={handleLoadDiscoveryIntoWorkspace}
                onSaveDiscoveryRun={handleSaveDiscoveryRun}
                autoArchiveEnabled={autoArchiveEnabled}
                onToggleAutoArchive={handleToggleAutoArchive}
                onPromoteToPipeline={async (payload) => {
                  await handlePromoteToPipeline(payload);
                  setActiveTab('history');
                }}
                onPinMolecule={handlePinMolecule}
                pinnedSmilesSet={pinnedSmilesSet}
                onOpenBriefingDeck={(payload) => setBriefingDeckPayload(payload)}
                activeTppProfile={activeTppProfile}
                elnBatches={elnBatches}
                onCreateElnBatch={handleCreateElnBatch}
              />
            </Suspense>
          </div>
        )}

        {activeTab === 'explorer' && (
          <MolecularExplorer
            key={`${explorerTarget.key}-${explorerTarget.isDefault ? locale : 'custom'}`}
            initialSmiles={explorerTarget.smiles}
            initialName={explorerInitialName}
            activeTarget={selectedTarget}
            onAddToWorkspace={handleAddCandidate}
            onPinMolecule={handlePinMolecule}
            pinnedSmilesSet={pinnedSmilesSet}
          />
        )}

        {activeTab === 'predictions' && (
          <PredictionDashboard
            currentRun={localizedRun}
            availableTargets={allAvailableTargets}
            mpoConfig={mpoConfig}
            onChangeMpo={setMpoConfig}
            wetLabMeasurements={wetLabMeasurements}
            onUpdateWetLabMeasurements={handleUpdateWetLabMeasurements}
            onInspectMolecule={handleInspectMolecule}
            onAddCandidate={handleAddCandidate}
            onPinMolecule={handlePinMolecule}
            pinnedSmilesSet={pinnedSmilesSet}
            onOpenBriefingDeck={(evaluation) =>
              setBriefingDeckPayload({
                evaluation,
                target: localizedRun.target,
                diseaseQuery: effectiveResearchGoal,
                totalCandidates: localizedRun.evaluations.length,
              })
            }
            viewDensity={viewDensity}
            onToggleViewDensity={handleToggleViewDensity}
            onOpenBoardroomDeck={() => setBoardroomDeckOpen(true)}
            activeTppProfile={activeTppProfile}
            customTppProfiles={customTppProfiles}
            onSelectTppProfile={handleSelectTppProfile}
            onSaveCustomTppProfile={handleSaveCustomTppProfile}
            elnBatches={elnBatches}
            onUpdateElnBatches={handleUpdateElnBatches}
            onSyncElnMeasurementToQsar={(measurement) => {
              const merged = [
                measurement,
                ...wetLabMeasurements.filter((m) => m.moleculeId !== measurement.moleculeId),
              ];
              handleUpdateWetLabMeasurements(merged);
            }}
          />
        )}

        {activeTab === 'docking' && (
          <Suspense fallback={lazyFallback}>
            <MolecularDocking3DView
              currentRun={localizedRun}
              onAddCandidate={handleAddCandidate}
            />
          </Suspense>
        )}

        {activeTab === 'report' && (
          <ResearchReportView
            currentRun={localizedRun}
            researchGoal={effectiveResearchGoal}
            reasoningMode={reasoningMode}
            onChangeReasoningMode={setReasoningMode}
            mpoConfig={mpoConfig}
            wetLabMeasurements={wetLabMeasurements}
            onGenerateAiReport={handleGenerateAiReport}
            isGeneratingReport={isGeneratingReport}
            reportError={reportError}
            chatTurns={chatTurns}
            isSendingChat={isSendingChat}
            chatError={chatError}
            onSendChatMessage={handleSendChatMessage}
            onClearChat={handleClearChat}
          />
        )}

        {activeTab === 'history' && (
          <Suspense fallback={lazyFallback}>
            <ResearchHistoryView
              currentRun={localizedRun}
              researchGoal={effectiveResearchGoal}
              chatTurns={chatTurns}
              savedRuns={savedRuns}
              user={user}
              onSignInGoogle={handleSignInGoogle}
              onSignOut={handleSignOut}
              onSaveCurrentRun={handleSaveCurrentRun}
              isSavingRun={isSavingRun}
              saveFeedback={saveFeedback}
              onRestoreRun={handleRestoreRun}
              onDeleteRun={handleDeleteRun}
              onUpdateRunMetadata={handleUpdateRunMetadata}
              onImportBundle={handleImportBundle}
              pipelineItems={pipelineItems}
              onPromoteActiveLead={handlePromoteActiveRunLead}
              onUpdatePipelineItem={handleUpdatePipelineItem}
              onArchivePipelineItem={handleArchivePipelineItem}
              onLoadPipelineToWorkspace={handleLoadPipelineItemToWorkspace}
              guestLabel={guestLabel}
              wetLabMeasurements={wetLabMeasurements}
              onPreviewShareId={handleOpenSharePreview}
              isAdmin={Boolean(user?.emailVerified && user.email?.toLowerCase() === 'kandodotang@gmail.com')}
            />
          </Suspense>
        )}

        {activeTab === 'platform' && (
          <Suspense fallback={lazyFallback}>
            <PlatformRoadmapView currentRun={localizedRun} />
          </Suspense>
        )}

        {activeTab === 'product' && (
          <Suspense fallback={lazyFallback}>
            <ProductPage onNavigateTab={setActiveTab} />
          </Suspense>
        )}

        {activeTab === 'auth' && (
          <Suspense fallback={lazyFallback}>
            <AuthAndAuditView
              locale={locale}
              user={user}
              userProfile={userProfile}
              visitorInfo={visitorInfo}
              sessionId={sessionId}
              guestLabel={guestLabel}
              onSignInGoogle={handleSignInGoogle}
              onSignOut={handleSignOut}
              onSaveGuestLabel={handleSaveGuestLabel}
              onGoToWorkspace={() => setActiveTab('workspace')}
              onInspectSavedRun={handleRestoreRun}
            />
          </Suspense>
        )}
        </ErrorBoundary>
      </main>

      <footer className="border-t border-slate-200 bg-white mt-8">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-slate-500">
          <span className="inline-flex items-center gap-2">
            <span className="font-semibold text-slate-700">{t.brandName}</span>
            <span aria-hidden="true">·</span>
            <span>{t.footer.subtitle}</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              data-testid="app-version-label"
              onClick={() => setActiveTab('product')}
              className="font-mono font-semibold text-blue-700 hover:underline cursor-pointer"
            >
              {APP_VERSION}
            </button>
          </span>
          <span>{t.footer.disclaimer}</span>
        </div>
      </footer>
      <PinCompareDrawer
        items={pinnedMolecules}
        activeTarget={selectedTarget}
        isOpen={isCompareDrawerOpen}
        onToggleOpen={setIsCompareDrawerOpen}
        onRemoveItem={handleRemovePinned}
        onClearAll={handleClearPinned}
        onPromoteToPipeline={handlePromoteToPipeline}
      />
      <ExecutiveBriefingDeckModal
        isOpen={Boolean(briefingDeckPayload)}
        onClose={() => setBriefingDeckPayload(null)}
        evaluation={briefingDeckPayload?.evaluation ?? null}
        target={briefingDeckPayload?.target ?? localizedRun.target}
        diseaseQuery={briefingDeckPayload?.diseaseQuery}
        totalCandidates={briefingDeckPayload?.totalCandidates ?? localizedRun.evaluations.length}
      />
      <BoardroomSlideDeckModal
        isOpen={boardroomDeckOpen}
        onClose={() => setBoardroomDeckOpen(false)}
        currentRun={localizedRun}
        researchGoal={effectiveResearchGoal}
      />
      <GuidedDiscoveryTourModal
        open={guidedTourOpen}
        onClose={() => setGuidedTourOpen(false)}
        onNavigateTab={setActiveTab}
      />
      <MedChemCopilotDrawer
        isOpen={copilotOpen}
        onClose={() => setCopilotOpen(false)}
        currentRun={localizedRun}
        availableTargets={allAvailableTargets}
        onExecuteAction={(action) => {
          if (
            action.type === 'apply_filter' ||
            action.type === 'reset_filter' ||
            action.type === 'open_compare' ||
            action.type === 'open_sanitizer'
          ) {
            setActiveTab('workspace');
            setCopilotCommand({ id: Date.now(), action });
            if (action.type === 'open_compare' || action.type === 'open_sanitizer') {
              setCopilotOpen(false);
            }
            return locale === 'en' ? `Executed: ${action.label}` : `已执行工作台指令：${action.label}`;
          }
          if (action.type === 'switch_target') {
            const match = allAvailableTargets.find(
              (tItem) => tItem.symbol.toLowerCase() === action.targetSymbol.toLowerCase()
            );
            if (match) {
              handleChangeTarget(match.targetId);
              setActiveTab('workspace');
              return locale === 'en'
                ? `Switched active target to ${match.symbol}`
                : `已切换当前靶点为 ${match.symbol} 并完成重算`;
            }
          }
          if (action.type === 'open_docking') {
            setActiveTab('docking');
            setCopilotOpen(false);
            return locale === 'en' ? 'Opened 3D Molecular Docking' : '已跳转 3D 分子对接实验室';
          }
          if (action.type === 'open_sketcher') {
            const targetMol =
              localizedRun.evaluations.find((e) => e.moleculeId === action.moleculeId) ??
              localizedRun.evaluations[0];
            if (targetMol) {
              handleInspectMolecule(targetMol.smiles, targetMol.name);
            } else {
              setActiveTab('explorer');
            }
            setCopilotOpen(false);
            return locale === 'en' ? 'Opened 2D Molecular Sketcher' : '已在 2D 分子画板载入该分子';
          }
          if (action.type === 'open_boardroom') {
            setBoardroomDeckOpen(true);
            setCopilotOpen(false);
            return locale === 'en' ? 'Opened 5-Slide Boardroom Deck' : '已打开 5 页立项汇报 PPT/PDF';
          }
          if (action.type === 'open_pareto') {
            setActiveTab('predictions');
            setCopilotOpen(false);
            window.setTimeout(() => {
              document.getElementById('pareto-mmp-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 180);
            return locale === 'en' ? 'Opened Pareto Frontier & MMP ΔΔG' : '已定位至帕累托前沿与 MMP ΔΔG 模块';
          }
          if (action.type === 'open_dmta_kanban') {
            setActiveTab('history');
            setCopilotOpen(false);
            window.setTimeout(() => {
              document.getElementById('dmta-kanban-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 220);
            return locale === 'en' ? 'Opened DMTA Collaboration Kanban' : '已定位至 DMTA 团队协作看板';
          }
          return action.label;
        }}
      />
    </div>
  );
}
