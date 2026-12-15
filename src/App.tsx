import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TopBar } from './components/TopBar';
import { CommandPaletteModal } from './components/CommandPaletteModal';
import { ResearchWorkspace } from './components/ResearchWorkspace';
import { MolecularExplorer } from './components/MolecularExplorer';
import { PredictionDashboard } from './components/PredictionDashboard';
import { ResearchReportView } from './components/ResearchReportView';
import { APP_VERSION } from './data/versionNotes';
import { V112_COPY } from './i18n/v112Translations';
import { PinCompareDrawer } from './components/PinCompareDrawer';
import { ExecutiveBriefingDeckModal } from './components/ExecutiveBriefingDeckModal';
import {
  addPinnedMolecule,
  loadPinnedMolecules,
  savePinnedMolecules,
  type PinnedMoleculeItem,
} from './scientific/v116Engine';

// Route-level code splitting for Three.js 3D Docking & secondary operational consoles
const MolecularDocking3DView = lazy(() =>
  import('./components/MolecularDocking3DView').then((m) => ({ default: m.MolecularDocking3DView }))
);
const ResearchHistoryView = lazy(() =>
  import('./components/ResearchHistoryView').then((m) => ({ default: m.ResearchHistoryView }))
);
const PlatformRoadmapView = lazy(() =>
  import('./components/PlatformRoadmapView').then((m) => ({ default: m.PlatformRoadmapView }))
);
const ProductPage = lazy(() =>
  import('./components/ProductPage').then((m) => ({ default: m.ProductPage }))
);
const AuthAndAuditView = lazy(() =>
  import('./components/AuthAndAuditView').then((m) => ({ default: m.AuthAndAuditView }))
);
const DiscoveryAutopilotView = lazy(() =>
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
  listCloudAssayFeedback,
  listCloudResearchRuns,
  loadLocalAssayFeedback,
  loadLocalChatTurns,
  loadLocalSavedRuns,
  saveCloudAssayFeedback,
  saveCloudChatTurn,
  saveCloudResearchRun,
  saveLocalAssayFeedback,
  saveLocalChatTurns,
  saveLocalRun,
  type ChatTurn,
  type SavedResearchRun,
} from './scientific/historyService';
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
import type {
  AgentExecutionLog,
  CandidateEvaluation,
  CandidateInputItem,
  GeminiResearchReport,
  NavigationTab,
  ProteinTarget,
  ResearchProjectRun,
  ResearchTaskFlags,
} from './scientific/types';

function buildAgentLogs(
  researchId: string,
  target: ProteinTarget,
  evalCount: number,
  docCount: number,
  hasAiReport: boolean,
  al: TranslationDictionary['agentLogs'],
  timestamp?: string
): AgentExecutionLog[] {
  const now = timestamp ?? new Date().toISOString();
  return [
    {
      executionId: `EXEC-${researchId.slice(-4)}-01`,
      researchId,
      agentName: 'Supervisor Agent',
      roleZh: al.supervisorRole,
      toolName: 'adk.plan_research_dag',
      executionMode: '编排',
      inputSummary: `${al.targetInLabel} ${target.symbol} + ${evalCount} ${al.candidatesSuffix}`,
      outputSummary: al.supervisorOut,
      durationMs: 42,
      status: '已完成',
      timestamp: now,
    },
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
      outputSummary: al.moleculeOut,
      durationMs: 114,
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
      outputSummary: al.evalOut,
      durationMs: 53,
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
    },
  ];
}

function createInitialRun(
  target: ProteinTarget,
  candidates: CandidateInputItem[],
  tasks: ResearchTaskFlags,
  al: TranslationDictionary['agentLogs'],
  runIndex = 1,
  overrideResearchId?: string,
  overrideAiReport?: GeminiResearchReport | null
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
    createdAt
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
  };
}

export default function App() {
  const { locale, t } = useI18n();
  const adv = ADVANCED_TRANSLATIONS[locale];

  const initialTarget =
    PROTEIN_TARGETS.find((item) => item.targetId === 'TARGET-GCK') ?? PROTEIN_TARGETS[0];

  const [activeTab, setActiveTab] = useState<NavigationTab>('workspace');
  const [selectedTarget, setSelectedTarget] = useState<ProteinTarget>(initialTarget);
  const [customTargets, setCustomTargets] = useState<ProteinTarget[]>([]);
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
  const [userProfile, setUserProfile] = useState<CloudUserProfile | null>(null);
  const [sessionId] = useState<string>(() => getOrCreateVisitorSessionId());
  const [guestLabel, setGuestLabel] = useState<string>(() => getStoredGuestLabel());
  const [visitorInfo, setVisitorInfo] = useState<WhoAmIResponse | null>(null);
  const lastLoggedTabRef = useRef<NavigationTab | null>(null);
  const [savedRuns, setSavedRuns] = useState<SavedResearchRun[]>(() => loadLocalSavedRuns());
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

  // Workflow, Report & Interactive Scientific Agent Chat State
  const [isRunningWorkflow, setIsRunningWorkflow] = useState(false);
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const [reasoningMode, setReasoningMode] = useState<'standard' | 'deep'>('deep');
  const [mpoConfig, setMpoConfig] = useState<MpoConfig>(() => ({
    ...MPO_PRESETS.oral_peripheral,
    weights: { ...MPO_PRESETS.oral_peripheral.weights },
  }));
  const [wetLabMeasurements, setWetLabMeasurements] = useState<WetLabMeasurement[]>(() =>
    loadLocalAssayFeedback('RES-2026-0001')
  );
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

  // Subscribe to Firebase Auth & sync Firestore research history + researcher profile
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      const localRuns = loadLocalSavedRuns();
      const localPipeline = loadLocalPipelineCandidates();
      if (nextUser) {
        try {
          const [cloudRuns, profile, cloudPipeline] = await Promise.all([
            listCloudResearchRuns(nextUser.uid),
            fetchCloudUserProfile(nextUser).catch(() => null),
            listCloudPipelineCandidates(nextUser).catch(() => []),
          ]);
          if (profile) setUserProfile(profile);
          const cloudIds = new Set(cloudRuns.map((r) => r.id));
          setSavedRuns([...cloudRuns, ...localRuns.filter((r) => !cloudIds.has(r.id))]);
          if (cloudPipeline.length > 0) {
            setPipelineItems(cloudPipeline);
          } else {
            setPipelineItems(localPipeline);
          }
        } catch {
          setSavedRuns(localRuns);
          setPipelineItems(localPipeline);
        }
      } else {
        setUserProfile(null);
        setSavedRuns(localRuns);
        setPipelineItems(localPipeline);
      }
    });
    return () => unsubscribe();
  }, []);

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
        currentRun.createdAt
      ),
    };
  }, [currentRun, mpoConfig, t.agentLogs]);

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

  const executeWorkflow = useCallback(
    async (
      targetToRun: ProteinTarget,
      candidatesToRun: CandidateInputItem[],
      tasksToRun: ResearchTaskFlags
    ) => {
      setIsRunningWorkflow(true);
      setReportError(null);
      setActiveCloudDocId(null);
      const nextCounter = runCounter + 1;
      setRunCounter(nextCounter);
      const researchId = `RES-2026-${String(nextCounter).padStart(4, '0')}`;

      try {
        const isBuiltin = PROTEIN_TARGETS.some((tItem) => tItem.targetId === targetToRun.targetId);
        const resp = await fetch('/api/predictions/run', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            targetId: targetToRun.targetId,
            customTarget: isBuiltin ? undefined : targetToRun,
            candidates: candidatesToRun,
          }),
        });
        if (resp.ok) {
          const data = await resp.json();
          const createdAt = data.evaluatedAt ?? new Date().toISOString();
          const logs = buildAgentLogs(
            researchId,
            targetToRun,
            data.evaluations.length,
            data.retrievedDocuments.length,
            false,
            t.agentLogs,
            createdAt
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
          });
        } else {
          setCurrentRun(
            createInitialRun(targetToRun, candidatesToRun, tasksToRun, t.agentLogs, nextCounter)
          );
        }
      } catch {
        setCurrentRun(
          createInitialRun(targetToRun, candidatesToRun, tasksToRun, t.agentLogs, nextCounter)
        );
      } finally {
        setIsRunningWorkflow(false);
      }
    },
    [runCounter, t.agentLogs]
  );

  const allAvailableTargets = useMemo(
    () => [...PROTEIN_TARGETS, ...customTargets],
    [customTargets]
  );

  const handleChangeTarget = (targetId: string) => {
    const found = allAvailableTargets.find((tItem) => tItem.targetId === targetId);
    if (!found) return;
    const presetCandidates = DEFAULT_CANDIDATES_BY_TARGET[found.targetId] ?? candidates;
    setSelectedTarget(found);
    setCandidates(presetCandidates);
    setCustomGoal(null);
    executeWorkflow(found, presetCandidates, tasks);
  };

  const handleLoadLiveTarget = (liveTarget: ProteinTarget) => {
    setCustomTargets((prev) => [
      liveTarget,
      ...prev.filter((item) => item.targetId !== liveTarget.targetId),
    ]);
    setSelectedTarget(liveTarget);
    setCustomGoal(null);
    executeWorkflow(liveTarget, candidates, tasks);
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
    if (candidates.length >= 20) {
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
    const updated = [...candidates, ...imported].slice(0, 20);
    setCandidates(updated);
    executeWorkflow(selectedTarget, updated, tasks);
  };

  const handleRemoveCandidate = (id: string) => {
    if (candidates.length <= 1) return;
    const updated = candidates.filter((c) => c.id !== id);
    setCandidates(updated);
    executeWorkflow(selectedTarget, updated, tasks);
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

  const handleSaveCurrentRun = async () => {
    setIsSavingRun(true);
    setSaveFeedback(null);
    try {
      if (user) {
        const record = buildSavedRunFromActive(
          localizedRun,
          effectiveResearchGoal,
          locale,
          user.uid,
          'cloud'
        );
        const saved = await saveCloudResearchRun(record);
        setActiveCloudDocId(saved.id);
        setSavedRuns((prev) => [saved, ...prev.filter((r) => r.id !== saved.id)]);
        setSaveFeedback(adv.auth.savedCloudToast);
      } else {
        const record = buildSavedRunFromActive(
          localizedRun,
          effectiveResearchGoal,
          locale,
          'local-user',
          'local'
        );
        const nextLocal = saveLocalRun(record);
        setSavedRuns(nextLocal);
        setSaveFeedback(adv.auth.savedLocalToast);
      }
      setTimeout(() => setSaveFeedback(null), 4000);
    } catch {
      // Fallback to local archive if Firestore write throws
      const record = buildSavedRunFromActive(
        localizedRun,
        effectiveResearchGoal,
        locale,
        'local-user',
        'local'
      );
      const nextLocal = saveLocalRun(record);
      setSavedRuns(nextLocal);
      setSaveFeedback(adv.auth.savedLocalToast);
      setTimeout(() => setSaveFeedback(null), 4000);
    } finally {
      setIsSavingRun(false);
    }
  };

  const handleRestoreRun = (saved: SavedResearchRun) => {
    const foundTarget =
      allAvailableTargets.find((item) => item.targetId === saved.targetId) ?? PROTEIN_TARGETS[0];
    const restoredCandidates =
      saved.candidates.length > 0
        ? saved.candidates
        : DEFAULT_CANDIDATES_BY_TARGET[foundTarget.targetId] ?? candidates;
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
        saved.aiReport ?? null
      )
    );
    setActiveTab('workspace');
  };

  const handleDeleteRun = async (saved: SavedResearchRun) => {
    if (saved.source === 'cloud' && user) {
      await deleteCloudResearchRun(saved.id);
      setSavedRuns((prev) => prev.filter((r) => r.id !== saved.id));
    } else {
      const nextLocal = deleteLocalRun(saved.id);
      setSavedRuns((prev) => {
        const cloudOnly = prev.filter((r) => r.source === 'cloud');
        return [...cloudOnly, ...nextLocal];
      });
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
          prev.createdAt
        ),
      }));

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

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onQuickRun={handleQuickRunFromTopBar}
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
        isRunning={isRunningWorkflow}
        user={user}
        onSignInGoogle={handleSignInGoogle}
        savedRunCount={savedRuns.length}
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
            researchGoal={effectiveResearchGoal}
            onChangeResearchGoal={setCustomGoal}
            tasks={tasks}
            onToggleTask={handleToggleTask}
            onRunWorkflow={() => executeWorkflow(selectedTarget, candidates, tasks)}
            isRunning={isRunningWorkflow}
            onSaveRun={handleSaveCurrentRun}
            isSavingRun={isSavingRun}
            saveFeedback={saveFeedback}
            currentRun={localizedRun}
            onNavigateTab={setActiveTab}
            onInspectMolecule={handleInspectMolecule}
            onPinMolecule={handlePinMolecule}
            pinnedSmilesSet={pinnedSmilesSet}
          />
        )}

        {activeTab === 'discovery' && (
          <Suspense fallback={lazyFallback}>
            <DiscoveryAutopilotView
              onLoadIntoWorkspace={handleLoadDiscoveryIntoWorkspace}
              onSaveDiscoveryRun={handleSaveDiscoveryRun}
              onPromoteToPipeline={async (payload) => {
                await handlePromoteToPipeline(payload);
                setActiveTab('history');
              }}
              onPinMolecule={handlePinMolecule}
              pinnedSmilesSet={pinnedSmilesSet}
              onOpenBriefingDeck={(payload) => setBriefingDeckPayload(payload)}
            />
          </Suspense>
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
          />
        )}

        {activeTab === 'docking' && (
          <Suspense fallback={lazyFallback}>
            <MolecularDocking3DView currentRun={localizedRun} />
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
              onImportBundle={handleImportBundle}
              pipelineItems={pipelineItems}
              onPromoteActiveLead={handlePromoteActiveRunLead}
              onUpdatePipelineItem={handleUpdatePipelineItem}
              onArchivePipelineItem={handleArchivePipelineItem}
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
            />
          </Suspense>
        )}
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
    </div>
  );
}
