import { useCallback, useEffect, useMemo, useState } from 'react';
import { TopBar } from './components/TopBar';
import { ResearchWorkspace } from './components/ResearchWorkspace';
import { MolecularExplorer } from './components/MolecularExplorer';
import { PredictionDashboard } from './components/PredictionDashboard';
import { MolecularDocking3DView } from './components/MolecularDocking3DView';
import { ResearchReportView } from './components/ResearchReportView';
import { ResearchHistoryView } from './components/ResearchHistoryView';
import { PlatformRoadmapView } from './components/PlatformRoadmapView';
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
import {
  attachAiReportToCloudRun,
  buildSavedRunFromActive,
  deleteCloudResearchRun,
  deleteLocalRun,
  listCloudResearchRuns,
  loadLocalChatTurns,
  loadLocalSavedRuns,
  saveCloudChatTurn,
  saveCloudResearchRun,
  saveLocalChatTurns,
  saveLocalRun,
  type ChatTurn,
  type SavedResearchRun,
} from './scientific/historyService';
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

  const [activeTab, setActiveTab] = useState<NavigationTab>('workspace');
  const [selectedTarget, setSelectedTarget] = useState<ProteinTarget>(PROTEIN_TARGETS[0]);
  const [candidates, setCandidates] = useState<CandidateInputItem[]>(
    DEFAULT_CANDIDATES_BY_TARGET[PROTEIN_TARGETS[0].targetId]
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
      PROTEIN_TARGETS[0],
      DEFAULT_CANDIDATES_BY_TARGET[PROTEIN_TARGETS[0].targetId],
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

  // Cloud Firestore Auth & Saved History State
  const [user, setUser] = useState<User | null>(null);
  const [savedRuns, setSavedRuns] = useState<SavedResearchRun[]>(() => loadLocalSavedRuns());
  const [activeCloudDocId, setActiveCloudDocId] = useState<string | null>(null);
  const [isSavingRun, setIsSavingRun] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  // Workflow, Report & Interactive Scientific Agent Chat State
  const [isRunningWorkflow, setIsRunningWorkflow] = useState(false);
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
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

  // Subscribe to Firebase Auth & sync Firestore research history
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      const localRuns = loadLocalSavedRuns();
      if (nextUser) {
        try {
          const cloudRuns = await listCloudResearchRuns(nextUser.uid);
          const cloudIds = new Set(cloudRuns.map((r) => r.id));
          setSavedRuns([...cloudRuns, ...localRuns.filter((r) => !cloudIds.has(r.id))]);
        } catch {
          setSavedRuns(localRuns);
        }
      } else {
        setSavedRuns(localRuns);
      }
    });
    return () => unsubscribe();
  }, []);

  // Load persisted local chat turns when active researchId changes
  useEffect(() => {
    setChatTurns(loadLocalChatTurns(currentRun.researchId));
    setChatError(null);
  }, [currentRun.researchId]);

  const effectiveResearchGoal =
    customGoal !== null ? customGoal : getDefaultResearchGoal(selectedTarget, locale);

  // Dynamically re-localize agent trace entries when language switches
  const localizedRun = useMemo<ResearchProjectRun>(
    () => ({
      ...currentRun,
      agentLogs: buildAgentLogs(
        currentRun.researchId,
        currentRun.target,
        currentRun.evaluations.length,
        currentRun.retrievedDocuments.length,
        Boolean(currentRun.aiReport),
        t.agentLogs,
        currentRun.createdAt
      ),
    }),
    [currentRun, t.agentLogs]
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
        const resp = await fetch('/api/predictions/run', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            targetId: targetToRun.targetId,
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

  const handleChangeTarget = (targetId: string) => {
    const found = PROTEIN_TARGETS.find((tItem) => tItem.targetId === targetId);
    if (!found) return;
    const presetCandidates = DEFAULT_CANDIDATES_BY_TARGET[found.targetId] ?? [];
    setSelectedTarget(found);
    setCandidates(presetCandidates);
    setCustomGoal(null);
    executeWorkflow(found, presetCandidates, tasks);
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
      await signInWithGooglePopup();
    } catch {
      // popup closed or blocked
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutFirebase();
    } catch {
      // ignore
    }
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
      PROTEIN_TARGETS.find((item) => item.targetId === saved.targetId) ?? PROTEIN_TARGETS[0];
    const restoredCandidates =
      saved.candidates.length > 0
        ? saved.candidates
        : DEFAULT_CANDIDATES_BY_TARGET[foundTarget.targetId];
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
      const resp = await fetch('/api/agent/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetId: currentRun.target.targetId,
          researchGoal: effectiveResearchGoal,
          locale,
          candidates: currentRun.evaluations.map((e) => ({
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
      const resp = await fetch('/api/agent/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetId: currentRun.target.targetId,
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

  const handleQuickRunFromTopBar = () => {
    setActiveTab('workspace');
    executeWorkflow(selectedTarget, candidates, tasks);
  };

  const explorerInitialName = explorerTarget.isDefault
    ? locale === 'ja'
      ? 'Aspirin (アスピリン)'
      : locale === 'en'
        ? 'Aspirin'
        : 'Aspirin (阿司匹林)'
    : explorerTarget.name;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onQuickRun={handleQuickRunFromTopBar}
        isRunning={isRunningWorkflow}
        user={user}
        onSignInGoogle={handleSignInGoogle}
        savedRunCount={savedRuns.length}
      />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {activeTab === 'workspace' && (
          <ResearchWorkspace
            selectedTarget={selectedTarget}
            onChangeTarget={handleChangeTarget}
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
          />
        )}

        {activeTab === 'explorer' && (
          <MolecularExplorer
            key={`${explorerTarget.key}-${explorerTarget.isDefault ? locale : 'custom'}`}
            initialSmiles={explorerTarget.smiles}
            initialName={explorerInitialName}
            onAddToWorkspace={handleAddCandidate}
          />
        )}

        {activeTab === 'predictions' && (
          <PredictionDashboard
            currentRun={localizedRun}
            onInspectMolecule={handleInspectMolecule}
          />
        )}

        {activeTab === 'docking' && (
          <MolecularDocking3DView currentRun={localizedRun} />
        )}

        {activeTab === 'report' && (
          <ResearchReportView
            currentRun={localizedRun}
            researchGoal={effectiveResearchGoal}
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
          <ResearchHistoryView
            savedRuns={savedRuns}
            user={user}
            onSignInGoogle={handleSignInGoogle}
            onSignOut={handleSignOut}
            onSaveCurrentRun={handleSaveCurrentRun}
            isSavingRun={isSavingRun}
            saveFeedback={saveFeedback}
            onRestoreRun={handleRestoreRun}
            onDeleteRun={handleDeleteRun}
          />
        )}

        {activeTab === 'platform' && (
          <PlatformRoadmapView currentRun={localizedRun} />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-8">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-slate-500">
          <span className="inline-flex items-center gap-2">
            <span className="font-semibold text-slate-700">{t.brandName}</span>
            <span aria-hidden="true">·</span>
            <span>{t.footer.subtitle}</span>
          </span>
          <span>{t.footer.disclaimer}</span>
        </div>
      </footer>
    </div>
  );
}
