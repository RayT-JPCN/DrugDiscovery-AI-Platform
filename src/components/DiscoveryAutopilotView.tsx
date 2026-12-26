import React, { useEffect, useMemo, useState } from 'react';
import { APP_VERSION } from '../data/versionNotes';
import { exportSingleMoleculeSdf } from '../scientific/chemExport';
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  Atom,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Dna,
  FileCheck2,
  FileText,
  FlaskConical,
  Loader2,
  Pin,
  Play,
  Presentation,
  Rocket,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V113_COPY } from '../i18n/v113Translations';
import { V116_COPY } from '../i18n/v116Translations';
import { V118_COPY } from '../i18n/v118Translations';
import { V121_COPY } from '../i18n/v121Translations';
import { V122_COPY } from '../i18n/v122Translations';
import { V123_COPY } from '../i18n/v123Translations';
import { analyzeMolecule } from '../scientific/smiles';
import { Molecule2DViewer } from './Molecule2DViewer';
import { OffTargetSynthesisCard } from './OffTargetSynthesisCard';
import { LeadEvolutionPanel } from './LeadEvolutionPanel';
import { ClinicalTrialsPreIndCard } from './ClinicalTrialsPreIndCard';
import { ResistanceAndParalogLabCard } from './ResistanceAndParalogLabCard';
import { BcsFormulationCard } from './BcsFormulationCard';
import { FtoPatentScannerCard } from './FtoPatentScannerCard';
import { PopPkPhase1Card } from './PopPkPhase1Card';
import { ProcessChemRfqCard } from './ProcessChemRfqCard';
import { IndGlpToxGanttCard } from './IndGlpToxGanttCard';
import { StereochemistryLabCard } from './StereochemistryLabCard';
import { OnTargetSafetyCard } from './OnTargetSafetyCard';
import { ClinicalDdiLabCard } from './ClinicalDdiLabCard';
import { SaltFormulationDegradationCard } from './SaltFormulationDegradationCard';
import { Phase2TrialPosEnpvCard } from './Phase2TrialPosEnpvCard';
import { PbpkTissueCnsCard } from './PbpkTissueCnsCard';
import { IchM7NitrosamineCard } from './IchM7NitrosamineCard';
import { ReactiveMetaboliteDiliCard } from './ReactiveMetaboliteDiliCard';
import { FoodEffectSpecialPopCard } from './FoodEffectSpecialPopCard';
import { IchS10S5SafetyCard } from './IchS10S5SafetyCard';
import { CdxScreeningFunnelCard } from './CdxScreeningFunnelCard';
import { ModalityDesignLabCard } from './ModalityDesignLabCard';
import { SteadyStatePkCard } from './SteadyStatePkCard';
import { GlobalRegulatoryCard } from './GlobalRegulatoryCard';
import { ConformationImhbCard } from './ConformationImhbCard';
import { ClinicalEfficacyWaterfallCard } from './ClinicalEfficacyWaterfallCard';
import { CommercialAccessCard } from './CommercialAccessCard';
import { PrintableDossierModal } from './PrintableDossierModal';
import { RoleFocusBar } from './RoleFocusBar';
import { ReproducibilityTrustBar } from './ReproducibilityTrustBar';
import { RankingConsistencyPanel } from './RankingConsistencyPanel';
import {
  createElnBatchFromWetLabPlan,
  type ElnBatchRecord,
  type TppRuleProfile,
} from '../scientific/v130PortfolioElnEngine';
import { SectionTocNavigator, type TocSectionItem } from './SectionTocNavigator';
import {
  isDisciplineVisible,
  ROLE_FOCUS_STORAGE_KEY,
  type RoleFocusPreset,
} from '../scientific/v120Engine';
import { buildRetrosynthesisPlan } from '../scientific/retrosynthesisTreeEngine';
import { buildCroRfqBriefMarkdown, buildPubChemSearchUrl } from '../scientific/v133Engine';
import {
  analyzeChiralityAndSaBreakdown,
  assessTargetDruggabilityAdvice,
  buildMarkushPatentSearchBrief,
  buildStandardizedExportFilename,
  buildWetLabExperimentDesignPlan,
  runCrossTargetConsistencyAudit,
  type CrossTargetConsistencyReport,
} from '../scientific/v129ReliabilityEngine';
import {
  buildDeterministicRescoreCandidates,
  computeSafetyStarRating,
  computeSynthesisFeasibility,
  CURATED_DISEASE_PRESETS,
  rankDryLabSummaries,
  runAutomatedDryLabAutopilot,
  targetCandidateToProteinTarget,
  validateDeNovoCandidates,
  type DeNovoValidatedCandidate,
  type DiscoveredTargetCandidate,
  type DiscoveryModality,
  type DryLabRankingMode,
  type ExecutiveDryLabDossier,
  type GenerationSourceMode,
} from '../scientific/discoveryEngine';
import type { MultiRoundEvolutionResult } from '../scientific/v114Engine';
import { evaluateBcsAndFormulation, type BcsClass } from '../scientific/v115Engine';
import type { CandidateEvaluation, CandidateInputItem, ProteinTarget } from '../scientific/types';
import { BioAnchorEvidenceCard } from './BioAnchorEvidenceCard';
import {
  DeNovoConstraintStreamPanel,
  type StreamedDeNovoResult,
} from './DeNovoConstraintStreamPanel';
import {
  DEFAULT_MEDCHEM_CONSTRAINTS,
  evaluateMedChemConstraints,
  type BioAnchorBundle,
  type MedChemHardConstraints,
} from '../scientific/v132Engine';
import {
  DEFAULT_DENOVO_SEED,
  normalizeDeNovoSeed,
} from '../scientific/deNovoDeterminism';
import {
  resolvePipelinePromotionPayload,
  type AdoptedEvolutionState,
} from '../scientific/pipelinePromotion';
import {
  clearDiscoverySessionDraft,
  loadDiscoverySessionDraft,
  saveDiscoverySessionDraft,
} from '../scientific/v137PlatformUpgrades';

interface DiscoveryAutopilotViewProps {
  onLoadIntoWorkspace: (
    target: ProteinTarget,
    candidates: CandidateInputItem[],
    researchGoal: string
  ) => void;
  onSaveDiscoveryRun: (
    target: ProteinTarget,
    candidates: CandidateInputItem[],
    researchGoal: string
  ) => Promise<void>;
  onPromoteToPipeline?: (payload: {
    programName: string;
    targetSymbol: string;
    moleculeName: string;
    smiles: string;
    mpoScore: number;
    fihDoseMg: number;
    logD74: number;
    bcsClass: BcsClass;
    reviewNote: string;
  }) => Promise<void>;
  onPinMolecule?: (item: {
    name: string;
    smiles: string;
    sourceLabel: string;
    targetSymbol: string;
  }) => void;
  pinnedSmilesSet?: Set<string>;
  onOpenBriefingDeck?: (payload: {
    evaluation: CandidateEvaluation;
    target: ProteinTarget;
    diseaseQuery?: string;
    totalCandidates?: number;
  }) => void;
  autoArchiveEnabled?: boolean;
  onToggleAutoArchive?: () => void;
  activeTppProfile?: TppRuleProfile;
  elnBatches?: ElnBatchRecord[];
  onCreateElnBatch?: (batch: ElnBatchRecord) => void;
}

type StageState = 'idle' | 'running' | 'done';

interface TargetApiResponse {
  sourceMode: 'gemini-live' | 'live-db-deterministic';
  modelName?: string | null;
  aiNotice?: string | null;
  openTargetsMatchedCount?: number;
  targets: DiscoveredTargetCandidate[];
  error?: string;
}

interface DeNovoApiResponse {
  sourceMode: 'gemini-live' | 'live-db-deterministic';
  isFallbackTemplate?: boolean;
  fallbackCount?: number;
  modelName?: string | null;
  aiNotice?: string | null;
  seed?: number;
  deterministicMode?: boolean;
  seedFingerprint?: string;
  reproducedFromSeedCache?: boolean;
  candidates: DeNovoValidatedCandidate[];
  error?: string;
}

export const DiscoveryAutopilotView: React.FC<DiscoveryAutopilotViewProps> = ({
  onLoadIntoWorkspace,
  onSaveDiscoveryRun,
  onPromoteToPipeline,
  onPinMolecule,
  pinnedSmilesSet,
  onOpenBriefingDeck,
  autoArchiveEnabled = true,
  onToggleAutoArchive,
  activeTppProfile,
  elnBatches = [],
  onCreateElnBatch,
}) => {
  const { locale } = useI18n();
  const [createdElnBatchId, setCreatedElnBatchId] = useState<string | null>(null);
  const copy = V113_COPY[locale].autopilot;
  const v116Focus = V116_COPY[locale].compareAndFocus;
  const v118Briefing = V118_COPY[locale].briefingDeck;

  const [diseaseQuery, setDiseaseQuery] = useState(
    locale === 'en'
      ? CURATED_DISEASE_PRESETS[0].queryEn
      : CURATED_DISEASE_PRESETS[0].queryZh
  );
  const [modality, setModality] = useState<DiscoveryModality>('selective_kinase');

  const [stages, setStages] = useState<[StageState, StageState, StageState, StageState, StageState]>([
    'idle',
    'idle',
    'idle',
    'idle',
    'idle',
  ]);
  const [isBusy, setIsBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sourceBadgeMode, setSourceBadgeMode] = useState<'gemini-live' | 'live-db-deterministic' | null>(null);
  const [aiNotice, setAiNotice] = useState<string | null>(null);

  const [targets, setTargets] = useState<DiscoveredTargetCandidate[]>([]);
  const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null);
  const [deNovoCandidates, setDeNovoCandidates] = useState<DeNovoValidatedCandidate[]>([]);
  const [dossier, setDossier] = useState<ExecutiveDryLabDossier | null>(null);
  const [evolution, setEvolution] = useState<MultiRoundEvolutionResult | null>(null);
  const [adoptedEvolution, setAdoptedEvolution] = useState<AdoptedEvolutionState | null>(null);
  const [promoteBaselineOverride, setPromoteBaselineOverride] = useState<boolean>(false);
  const [lastPromotedNotice, setLastPromotedNotice] = useState<string | null>(null);
  const [inspectedMoleculeId, setInspectedMoleculeId] = useState<string | null>(null);

  const [loadedToast, setLoadedToast] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [autoArchivedNotice, setAutoArchivedNotice] = useState<string | null>(null);
  const [autoArchiveBlockedNotice, setAutoArchiveBlockedNotice] = useState<string | null>(null);
  const [showDeepExpertModules, setShowDeepExpertModules] = useState<boolean>(false);

  // v1.31.0: Execution mode clarity (#17), Fallback provenance (#15a), Rescore-only degraded mode (#15b), Safety-First sort (#16), Inline consistency audit (#11)
  const [executionMode, setExecutionMode] = useState<'step_by_step' | 'full_autopilot'>('step_by_step');
  const [deNovoSourceMode, setDeNovoSourceMode] = useState<GenerationSourceMode | null>(null);
  const [rankingMode, setRankingMode] = useState<DryLabRankingMode>('balanced_mpo');
  const [rescorePanelOpen, setRescorePanelOpen] = useState<boolean>(false);
  const [rescoreSmilesText, setRescoreSmilesText] = useState<string>(
    'CMPD-Ref-01, Cc1cc(C(=O)NC2Cc3ccc(F)cc3OCC2=O)no1\nCMPD-Ref-02, Fc1ccc(CC(=O)N2CCc3cc(c4nnc(C)o4)ccc32)cc1'
  );
  const [consistencyAuditResult, setConsistencyAuditResult] = useState<CrossTargetConsistencyReport | null>(null);
  // v1.32.0: Hard MedChem constraints, SSE streaming, and real-time external bio-anchoring
  const [hardConstraints, setHardConstraints] = useState<MedChemHardConstraints>(
    () => ({ ...DEFAULT_MEDCHEM_CONSTRAINTS.selective_kinase })
  );
  const [bioAnchorBundle, setBioAnchorBundle] = useState<BioAnchorBundle | null>(null);
  const [scaffoldLockToast, setScaffoldLockToast] = useState<string | null>(null);
  const [deNovoSeed, setDeNovoSeed] = useState<number>(DEFAULT_DENOVO_SEED);
  const [deterministicDeNovoMode, setDeterministicDeNovoMode] = useState<boolean>(true);
  const [lastSeedFingerprint, setLastSeedFingerprint] = useState<string | null>(null);
  const [lastSeedReplayHit, setLastSeedReplayHit] = useState<boolean>(false);
  const [restoredFromDraftAt, setRestoredFromDraftAt] = useState<string | null>(null);
  const [sessionHydrated, setSessionHydrated] = useState<boolean>(false);

  // Hydrate Discovery session across full browser reloads (F5)
  useEffect(() => {
    const draft = loadDiscoverySessionDraft();
    if (draft && (draft.targets.length > 0 || draft.deNovoCandidates.length > 0)) {
      setDiseaseQuery(draft.diseaseQuery);
      setModality(draft.modality);
      setStages(draft.stages);
      setSourceBadgeMode(draft.sourceBadgeMode);
      setAiNotice(draft.aiNotice);
      setTargets(draft.targets);
      setSelectedTargetId(draft.selectedTargetId);
      setDeNovoCandidates(draft.deNovoCandidates);
      setDeNovoSourceMode(draft.deNovoSourceMode);
      setDeNovoSeed(draft.deNovoSeed);
      setDeterministicDeNovoMode(draft.deterministicDeNovoMode);
      setLastSeedFingerprint(draft.lastSeedFingerprint);
      setLastSeedReplayHit(draft.lastSeedReplayHit);
      if (draft.hardConstraints) {
        setHardConstraints(draft.hardConstraints);
      }
      setRankingMode(draft.rankingMode);
      setEvolution(draft.evolution);
      setAdoptedEvolution(draft.adoptedEvolution);
      setPromoteBaselineOverride(draft.promoteBaselineOverride);

      if (draft.hasDossier && draft.targets.length > 0 && draft.deNovoCandidates.length > 0) {
        const chosenTarget =
          draft.targets.find((t) => t.targetId === draft.selectedTargetId) ?? draft.targets[0];
        if (chosenTarget) {
          const proteinTarget = targetCandidateToProteinTarget(chosenTarget);
          const rebuilt = runAutomatedDryLabAutopilot(
            proteinTarget,
            draft.deNovoCandidates,
            draft.modality
          );
          setDossier(rebuilt);
          setInspectedMoleculeId(draft.inspectedMoleculeId ?? rebuilt.lead.evaluation.moleculeId);
        }
      } else {
        setInspectedMoleculeId(draft.inspectedMoleculeId);
      }
      setRestoredFromDraftAt(draft.savedAtIso);
    }
    setSessionHydrated(true);
  }, []);

  // Persist Discovery session draft whenever active progress updates
  useEffect(() => {
    if (!sessionHydrated) return;
    if (targets.length === 0 && deNovoCandidates.length === 0 && !dossier && !evolution) return;
    saveDiscoverySessionDraft({
      version: 1,
      savedAtIso: new Date().toISOString(),
      diseaseQuery,
      modality,
      stages,
      sourceBadgeMode,
      aiNotice,
      targets,
      selectedTargetId,
      deNovoCandidates,
      deNovoSourceMode,
      deNovoSeed,
      deterministicDeNovoMode,
      lastSeedFingerprint,
      lastSeedReplayHit,
      hardConstraints,
      rankingMode,
      inspectedMoleculeId,
      evolution,
      adoptedEvolution,
      promoteBaselineOverride,
      hasDossier: Boolean(dossier),
    });
  }, [
    sessionHydrated,
    diseaseQuery,
    modality,
    stages,
    sourceBadgeMode,
    aiNotice,
    targets,
    selectedTargetId,
    deNovoCandidates,
    deNovoSourceMode,
    deNovoSeed,
    deterministicDeNovoMode,
    lastSeedFingerprint,
    lastSeedReplayHit,
    hardConstraints,
    rankingMode,
    inspectedMoleculeId,
    evolution,
    adoptedEvolution,
    promoteBaselineOverride,
    dossier,
  ]);

  const handleResetDiscoverySession = () => {
    clearDiscoverySessionDraft();
    setStages(['idle', 'idle', 'idle', 'idle', 'idle']);
    setTargets([]);
    setSelectedTargetId(null);
    setDeNovoCandidates([]);
    setDossier(null);
    setEvolution(null);
    setAdoptedEvolution(null);
    setPromoteBaselineOverride(false);
    setInspectedMoleculeId(null);
    setSourceBadgeMode(null);
    setDeNovoSourceMode(null);
    setAiNotice(null);
    setErrorMsg(null);
    setAutoArchivedNotice(null);
    setAutoArchiveBlockedNotice(null);
    setLastPromotedNotice(null);
    setRestoredFromDraftAt(null);
  };

  const selectedTarget = useMemo(
    () => targets.find((t) => t.targetId === selectedTargetId) ?? targets[0] ?? null,
    [targets, selectedTargetId]
  );

  const displayedCandidates = useMemo(() => {
    if (!dossier) return [];
    return rankDryLabSummaries(dossier.rankedCandidates, rankingMode);
  }, [dossier, rankingMode]);

  const displayedLead = displayedCandidates[0] ?? dossier?.lead ?? null;

  const inspectedSummary = useMemo(() => {
    if (!dossier || !displayedLead) return null;
    return (
      displayedCandidates.find((c) => c.evaluation.moleculeId === inspectedMoleculeId) ??
      displayedLead
    );
  }, [dossier, displayedCandidates, displayedLead, inspectedMoleculeId]);

  const wetLabDesignPlan = useMemo(
    () => (dossier ? buildWetLabExperimentDesignPlan(dossier) : null),
    [dossier]
  );

  const downloadMarkushBriefFor = (
    targetObj: ProteinTarget,
    molName: string,
    smiles: string,
    maxTanimoto: number,
    nearestDrug: string,
    tag: string
  ) => {
    const md = buildMarkushPatentSearchBrief({
      moleculeName: molName,
      smiles,
      target: targetObj,
      maxTanimoto,
      nearestDrug,
    });
    const filename = buildStandardizedExportFilename(targetObj.symbol, `Markush_Brief_${tag}`, 'md');
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const [activeDiscTocId, setActiveDiscTocId] = useState<string | null>(null);
  const [roleFocus, setRoleFocus] = useState<RoleFocusPreset>(() => {
    try {
      const saved = window.localStorage.getItem(ROLE_FOCUS_STORAGE_KEY) as RoleFocusPreset | null;
      if (saved && ['all', 'medchem', 'dmpk', 'cmc', 'clinical'].includes(saved)) return saved;
    } catch {
      // ignore storage errors
    }
    return 'all';
  });

  const handleRoleFocusChange = (next: RoleFocusPreset) => {
    setRoleFocus(next);
    try {
      window.localStorage.setItem(ROLE_FOCUS_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    const onGlobalRole = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      if (detail && ['all', 'medchem', 'dmpk', 'cmc', 'clinical'].includes(detail)) {
        setRoleFocus(detail as RoleFocusPreset);
      }
    };
    window.addEventListener('dd:global-role-change', onGlobalRole);
    return () => window.removeEventListener('dd:global-role-change', onGlobalRole);
  }, []);

  const discoveryTocItems = useMemo<TocSectionItem[]>(() => {
    const raw: Array<TocSectionItem & { visible: boolean }> = [
      { id: 'sec-disc-evolution', label: locale === 'en' ? 'Lead Evolution' : locale === 'ja' ? 'リード最適化' : '多轮先导进化', group: 'core', keywords: 'evolution r0 r3 analog', visible: isDisciplineVisible(roleFocus, 'medchem') },
      { id: 'sec-disc-modality', label: V122_COPY[locale].toc.modality, group: 'core', keywords: 'protac bro5 adc dar crbn vhl', visible: isDisciplineVisible(roleFocus, 'medchem') },
      { id: 'sec-disc-conformation', label: V123_COPY[locale].toc.conformation, group: 'core', keywords: 'conformation strain imhb chameleonic etpsa permeability', visible: isDisciplineVisible(roleFocus, 'medchem') },
      { id: 'sec-disc-pbpk', label: locale === 'en' ? 'PBPK & CNS-MPO' : locale === 'ja' ? 'PBPK・CNS-MPO' : 'PBPK 组织分布', group: 'dmpk', keywords: 'pbpk tissue kp kpuu brain cns mpo', visible: isDisciplineVisible(roleFocus, 'dmpk') },
      { id: 'sec-disc-steady-pk', label: V122_COPY[locale].toc.steadyPk, group: 'dmpk', keywords: 'steady state pk qd bid qw loading dose missed', visible: isDisciplineVisible(roleFocus, 'dmpk') },
      { id: 'sec-disc-resistance', label: locale === 'en' ? 'Resistance & Paralogs' : locale === 'ja' ? '耐性・パラログ' : '耐药与旁系选择性', group: 'dmpk', keywords: 'mutation resistance paralog', visible: isDisciplineVisible(roleFocus, 'dmpk') },
      { id: 'sec-disc-ddi', label: locale === 'en' ? 'Clinical DDI' : locale === 'ja' ? '臨床DDI' : '临床 DDI 与转运体', group: 'dmpk', keywords: 'ddi cyp p-gp bcrp oatp ppi', visible: isDisciplineVisible(roleFocus, 'dmpk') },
      { id: 'sec-disc-dili', label: locale === 'en' ? 'Reactive Metabolite / DILI' : locale === 'ja' ? '反応性代謝物・DILI' : '反应代谢物与 DILI', group: 'dmpk', keywords: 'gsh reactive metabolite dili bsep', visible: isDisciplineVisible(roleFocus, 'dmpk') },
      { id: 'sec-disc-s10s5', label: locale === 'en' ? 'ICH S10 / S5 Safety' : locale === 'ja' ? 'ICH S10・S5 毒性' : 'ICH S10 光毒与 S5 生殖', group: 'dmpk', keywords: 'phototoxicity uv mec efd placental', visible: isDisciplineVisible(roleFocus, 'dmpk') },
      { id: 'sec-disc-ontarget', label: locale === 'en' ? 'On-Target Safety' : locale === 'ja' ? 'オンターゲット毒性' : '靶点内源毒性', group: 'dmpk', keywords: 'organ safety pli gwas', visible: isDisciplineVisible(roleFocus, 'dmpk') },
      { id: 'sec-disc-bcs', label: locale === 'en' ? 'BCS Formulation' : locale === 'ja' ? 'BCS 製剤' : 'BCS 剂型策略', group: 'cmc', keywords: 'bcs solubility oral', visible: isDisciplineVisible(roleFocus, 'cmc') },
      { id: 'sec-disc-salt', label: locale === 'en' ? 'Salt & Degradation' : locale === 'ja' ? '塩型・強制分解' : '盐型溶出与降解', group: 'cmc', keywords: 'salt fassif fessif degradation ich q1a', visible: isDisciplineVisible(roleFocus, 'cmc') },
      { id: 'sec-disc-m7', label: locale === 'en' ? 'ICH M7 Nitrosamine' : locale === 'ja' ? 'ICH M7・ニトロソアミン' : 'ICH M7 与亚硝胺', group: 'cmc', keywords: 'ich m7 nitrosamine ndsri cpca ppm', visible: isDisciplineVisible(roleFocus, 'cmc') },
      { id: 'sec-disc-food', label: locale === 'en' ? 'Food & Renal/Hepatic' : locale === 'ja' ? '食事効果・肝腎障害' : '食物效应与肝肾调量', group: 'clinical', keywords: 'food effect hepatic renal egfr label', visible: isDisciplineVisible(roleFocus, 'clinical') },
      { id: 'sec-disc-cdx', label: locale === 'en' ? 'CDx Screening Funnel' : locale === 'ja' ? 'CDx 患者選抜' : 'CDx 伴随诊断漏斗', group: 'clinical', keywords: 'cdx ngs ctdna screening funnel enrollment', visible: isDisciplineVisible(roleFocus, 'clinical') },
      { id: 'sec-disc-efficacy', label: V123_COPY[locale].toc.efficacy, group: 'clinical', keywords: 'waterfall recist kaplan meier pfs orr hba1c viral cohort', visible: isDisciplineVisible(roleFocus, 'clinical') },
      { id: 'sec-disc-global-reg', label: V122_COPY[locale].toc.regulatory, group: 'clinical', keywords: 'fda fast track btd orphan nmpa ema prime patent cliff', visible: isDisciplineVisible(roleFocus, 'clinical') },
      { id: 'sec-disc-commercial', label: V123_COPY[locale].toc.commercial, group: 'clinical', keywords: 'market access pricing nrdl eu5 peak sales loe revenue', visible: isDisciplineVisible(roleFocus, 'clinical') },
      { id: 'sec-disc-preind', label: locale === 'en' ? 'ClinicalTrials & Pre-IND' : locale === 'ja' ? '臨床競合・Pre-IND' : '临床竞品与 Pre-IND', group: 'clinical', keywords: 'preind markush trials nct', visible: isDisciplineVisible(roleFocus, 'clinical') },
      { id: 'sec-disc-phase2', label: locale === 'en' ? 'Phase II PoC & eNPV' : locale === 'ja' ? 'Phase II・eNPV' : 'Phase II 与 eNPV', group: 'clinical', keywords: 'phase 2 poc sample size pos rnpv enpv', visible: isDisciplineVisible(roleFocus, 'clinical') },
    ];
    return raw.filter((item) => item.visible);
  }, [locale, roleFocus]);
  const [discDossierOpen, setDiscDossierOpen] = useState<boolean>(false);

  const jumpDiscSection = (id: string) => {
    setActiveDiscTocId(id);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const callDiscoverTargets = async (
    queryText: string,
    mod: DiscoveryModality
  ): Promise<DiscoveredTargetCandidate[]> => {
    const resp = await fetch('/api/discovery/targets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        diseaseQuery: queryText,
        modality: mod,
        locale,
      }),
    });
    const data = (await resp.json()) as TargetApiResponse;
    if (!resp.ok || !Array.isArray(data.targets) || data.targets.length === 0) {
      throw new Error(data.error || 'Target discovery failed');
    }
    setSourceBadgeMode(data.sourceMode);
    setAiNotice(data.aiNotice ?? null);
    setTargets(data.targets);
    setSelectedTargetId(data.targets[0].targetId);
    return data.targets;
  };

  const callGenerateDeNovo = async (
    targetCand: DiscoveredTargetCandidate,
    mod: DiscoveryModality
  ): Promise<DeNovoValidatedCandidate[]> => {
    const normalizedSeed = normalizeDeNovoSeed(deNovoSeed);
    const resp = await fetch('/api/discovery/denovo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        targetSymbol: targetCand.symbol,
        targetName: targetCand.name,
        diseaseArea: targetCand.diseaseArea,
        bindingPocketNote: targetCand.bindingPocketNote,
        modality: mod,
        locale,
        seed: normalizedSeed,
        deterministicMode: deterministicDeNovoMode,
      }),
    });
    const data = (await resp.json()) as DeNovoApiResponse;
    if (!resp.ok || !Array.isArray(data.candidates) || data.candidates.length === 0) {
      throw new Error(data.error || 'De novo generation failed');
    }
    const isFallback =
      Boolean(data.isFallbackTemplate) ||
      data.sourceMode !== 'gemini-live' ||
      data.candidates.some((c) => c.isFallbackTemplate);
    setSourceBadgeMode(data.sourceMode);
    setDeNovoSourceMode(isFallback ? 'template-fallback' : 'gemini-live');
    setAiNotice(data.aiNotice ?? null);
    setLastSeedFingerprint(data.seedFingerprint ?? null);
    setLastSeedReplayHit(Boolean(data.reproducedFromSeedCache));
    setDeNovoCandidates(data.candidates);
    return data.candidates;
  };

  const executeDryLab = (
    targetCand: DiscoveredTargetCandidate,
    cands: DeNovoValidatedCandidate[],
    mod: DiscoveryModality
  ) => {
    const proteinTarget = targetCandidateToProteinTarget(targetCand);
    const result = runAutomatedDryLabAutopilot(proteinTarget, cands, mod);
    setDossier(result);
    setEvolution(null);
    setAdoptedEvolution(null);
    setPromoteBaselineOverride(false);
    setConsistencyAuditResult(null);
    setInspectedMoleculeId(result.lead.evaluation.moleculeId);
    setShowDeepExpertModules(false);

    // v1.31.0 (#15c): Block auto-archiving for fallback templates so non-target-specific templates never pollute Research History
    if (result.hasFallbackTemplates) {
      setAutoArchivedNotice(null);
      setAutoArchiveBlockedNotice(
        locale === 'en'
          ? `Auto-archive blocked for ${result.target.symbol}: candidates contain fallback MedChem templates (not live de novo). Use manual Save to History only if intentionally archiving a baseline.`
          : `已自动阻断归档（${result.target.symbol}）：当前候选包含模板回退分子，系统已拦截自动写入历史对比库，避免污染真实 de novo 成果；如确需留存基线请手动点击「保存至历史」。`
      );
    } else if (autoArchiveEnabled) {
      setAutoArchiveBlockedNotice(null);
      const items: CandidateInputItem[] = result.rankedCandidates.map((c) => ({
        id: c.evaluation.moleculeId,
        name: c.evaluation.name,
        smiles: c.evaluation.smiles,
      }));
      if (result.autoOptimization.improved) {
        items.unshift({
          id: 'DNV-OPT-01',
          name: result.autoOptimization.optimizedName,
          smiles: result.autoOptimization.optimizedSmiles,
        });
      }
      const autoGoal = `[AI Discovery Auto-Archive] ${diseaseQuery.trim()} -> Target ${result.target.symbol} (${result.target.uniprotId})`;
      void onSaveDiscoveryRun(result.target, items.slice(0, 12), autoGoal)
        .then(() => {
          setAutoArchivedNotice(
            locale === 'en'
              ? `Auto-archived ${result.target.symbol} (${items.length} candidates) to Research History.`
              : `已自动归档 ${result.target.symbol}（${items.length} 个候选分子）至历史对比库，防止刷新或切换靶点丢失。`
          );
        })
        .catch(() => {
          // ignore silent background errors; manual save remains available
        });
    } else {
      setAutoArchivedNotice(null);
      setAutoArchiveBlockedNotice(null);
    }

    return result;
  };

  const handleRunDeterministicRescoreOnly = () => {
    if (!selectedTarget) return;
    setErrorMsg(null);
    const parsed = buildDeterministicRescoreCandidates(
      selectedTarget.symbol,
      rescoreSmilesText,
      modality
    );
    if (parsed.length === 0) {
      setErrorMsg(
        locale === 'en'
          ? 'Please enter at least one valid SMILES string (one per line, optional "Name, SMILES").'
          : '请至少输入 1 条有效 SMILES（每行一条，支持「分子名称, SMILES」格式）。'
      );
      return;
    }
    setDeNovoSourceMode('deterministic-rescore');
    setDeNovoCandidates(parsed);
    setStages(['done', 'done', 'running', 'running', 'running']);
    try {
      executeDryLab(selectedTarget, parsed, modality);
      setStages(['done', 'done', 'done', 'done', 'done']);
      setRescorePanelOpen(false);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Deterministic rescore failed');
    }
  };

  const handleResetAllSession = () => {
    setErrorMsg(null);
    setAiNotice(null);
    setSourceBadgeMode(null);
    setDeNovoSourceMode(null);
    setTargets([]);
    setSelectedTargetId(null);
    setDeNovoCandidates([]);
    setDossier(null);
    setEvolution(null);
    setInspectedMoleculeId(null);
    setAutoArchivedNotice(null);
    setAutoArchiveBlockedNotice(null);
    setConsistencyAuditResult(null);
    setShowDeepExpertModules(false);
    setStages(['idle', 'idle', 'idle', 'idle', 'idle']);
  };

  const handleResetStage1 = () => {
    setTargets([]);
    setSelectedTargetId(null);
    setDeNovoCandidates([]);
    setDeNovoSourceMode(null);
    setDossier(null);
    setEvolution(null);
    setAutoArchivedNotice(null);
    setAutoArchiveBlockedNotice(null);
    setConsistencyAuditResult(null);
    setStages(['idle', 'idle', 'idle', 'idle', 'idle']);
  };

  const handleResetStage2 = () => {
    setDeNovoCandidates([]);
    setDeNovoSourceMode(null);
    setDossier(null);
    setEvolution(null);
    setAutoArchivedNotice(null);
    setAutoArchiveBlockedNotice(null);
    setConsistencyAuditResult(null);
    setStages([targets.length > 0 ? 'done' : 'idle', 'idle', 'idle', 'idle', 'idle']);
  };

  const handleResetStage3 = () => {
    setDossier(null);
    setEvolution(null);
    setAutoArchivedNotice(null);
    setAutoArchiveBlockedNotice(null);
    setConsistencyAuditResult(null);
    setShowDeepExpertModules(false);
    setStages([
      targets.length > 0 ? 'done' : 'idle',
      deNovoCandidates.length > 0 ? 'done' : 'idle',
      'idle',
      'idle',
      'idle',
    ]);
  };

  const handleAdoptEvolvedLead = (
    evolvedName: string,
    evolvedSmiles: string,
    adoptedRound?: number
  ) => {
    if (!selectedTarget) return;
    const validated = validateDeNovoCandidates([
      {
        name: evolvedName,
        smiles: evolvedSmiles,
        designRationale: `Adopted from Multi-Round AI Lead Evolution (${adoptedRound ? `R${adoptedRound}` : 'R1-R3'})`,
        mechanismHypothesis: 'Liability-remediated optimized lead',
        scaffoldClass: 'Evolved Lead Series',
      },
    ]);
    if (validated.length === 0) return;
    const adoptedCanon = validated[0].canonicalSmiles;
    const merged = [
      validated[0],
      ...deNovoCandidates.filter((c) => c.canonicalSmiles !== adoptedCanon),
    ].slice(0, 8);
    setDeNovoCandidates(merged);
    const proteinTarget = targetCandidateToProteinTarget(selectedTarget);
    const updatedDossier = runAutomatedDryLabAutopilot(proteinTarget, merged, modality);
    setDossier(updatedDossier);
    // Lock inspectedMoleculeId onto the explicitly adopted evolved molecule (never revert to R0 baseline)
    const adoptedEntry = updatedDossier.rankedCandidates.find(
      (c) => c.evaluation.smiles === adoptedCanon || c.evaluation.name === evolvedName
    );
    setInspectedMoleculeId(
      adoptedEntry?.evaluation.moleculeId ?? updatedDossier.lead.evaluation.moleculeId
    );
    const inferredRound =
      adoptedRound ??
      evolution?.rounds.find((r) => r.round > 0 && r.smiles === adoptedCanon)?.round ??
      evolution?.bestSnapshot.round ??
      1;
    setAdoptedEvolution({
      round: inferredRound,
      name: evolvedName,
      smiles: adoptedCanon,
    });
    setPromoteBaselineOverride(false);
  };

  const handleDiscoverTargetsOnly = async () => {
    const trimmed = diseaseQuery.trim();
    if (!trimmed) {
      setErrorMsg(copy.errorEmptyQuery);
      return;
    }
    setErrorMsg(null);
    setIsBusy(true);
    setDeNovoCandidates([]);
    setDossier(null);
    setStages(['running', 'idle', 'idle', 'idle', 'idle']);
    try {
      await callDiscoverTargets(trimmed, modality);
      setStages(['done', 'idle', 'idle', 'idle', 'idle']);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Discovery request failed');
      setStages(['idle', 'idle', 'idle', 'idle', 'idle']);
    } finally {
      setIsBusy(false);
    }
  };

  const handleGenerateDeNovoOnly = async () => {
    if (!selectedTarget) return;
    setErrorMsg(null);
    setIsBusy(true);
    setDossier(null);
    setStages(['done', 'running', 'idle', 'idle', 'idle']);
    try {
      await callGenerateDeNovo(selectedTarget, modality);
      setStages(['done', 'done', 'idle', 'idle', 'idle']);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'De novo design failed');
      setStages(['done', 'idle', 'idle', 'idle', 'idle']);
    } finally {
      setIsBusy(false);
    }
  };

  const handleRunDryLabOnly = () => {
    if (!selectedTarget || deNovoCandidates.length === 0) return;
    setErrorMsg(null);
    setStages(['done', 'done', 'running', 'running', 'running']);
    try {
      executeDryLab(selectedTarget, deNovoCandidates, modality);
      setStages(['done', 'done', 'done', 'done', 'done']);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Dry-lab execution failed');
    }
  };

  const handleRunFullAutopilot = async () => {
    const trimmed = diseaseQuery.trim();
    if (!trimmed) {
      setErrorMsg(copy.errorEmptyQuery);
      return;
    }
    setErrorMsg(null);
    setIsBusy(true);
    setDossier(null);
    setDeNovoCandidates([]);
    setStages(['running', 'idle', 'idle', 'idle', 'idle']);

    try {
      // Stage 1: Target Discovery
      const foundTargets = await callDiscoverTargets(trimmed, modality);
      const topTarget = foundTargets[0];
      setStages(['done', 'running', 'idle', 'idle', 'idle']);

      // Stage 2: De Novo Targeted Drug Generation + FTO Novelty
      const designed = await callGenerateDeNovo(topTarget, modality);
      setStages(['done', 'done', 'running', 'idle', 'idle']);

      // Stage 3-5: Full In Silico Dry-Lab + Auto Lead Optimization + SafetyScreen-8 & Dossier
      executeDryLab(topTarget, designed, modality);
      setStages(['done', 'done', 'done', 'done', 'done']);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Autopilot pipeline failed');
    } finally {
      setIsBusy(false);
    }
  };

  const buildWorkspacePayload = (): {
    target: ProteinTarget;
    candidates: CandidateInputItem[];
    goal: string;
  } | null => {
    if (!dossier) return null;
    const baseItems: CandidateInputItem[] = dossier.rankedCandidates.map((c) => ({
      id: c.evaluation.moleculeId,
      name: c.evaluation.name,
      smiles: c.evaluation.smiles,
    }));
    if (dossier.autoOptimization.improved) {
      baseItems.unshift({
        id: 'DNV-OPT-01',
        name: dossier.autoOptimization.optimizedName,
        smiles: dossier.autoOptimization.optimizedSmiles,
      });
    }
    const goal = `[AI Discovery Autopilot] ${diseaseQuery.trim()} -> Target ${dossier.target.symbol} (${dossier.target.uniprotId})`;
    return { target: dossier.target, candidates: baseItems.slice(0, 12), goal };
  };

  const handleLoadWorkspaceClick = () => {
    const payload = buildWorkspacePayload();
    if (!payload) return;
    onLoadIntoWorkspace(payload.target, payload.candidates, payload.goal);
    setLoadedToast(true);
    setTimeout(() => setLoadedToast(false), 3500);
  };

  const handleSaveHistoryClick = async () => {
    const payload = buildWorkspacePayload();
    if (!payload) return;
    await onSaveDiscoveryRun(payload.target, payload.candidates, payload.goal);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 3500);
  };

  const stageItems = [
    { idx: 1, title: copy.stage1Title, state: stages[0], icon: Compass },
    { idx: 2, title: copy.stage2Title, state: stages[1], icon: Atom },
    { idx: 3, title: copy.stage3Title, state: stages[2], icon: FlaskConical },
    { idx: 4, title: copy.stage4Title, state: stages[3], icon: TrendingUp },
    { idx: 5, title: copy.stage5Title, state: stages[4], icon: ShieldCheck },
  ];

  const ftoLabel = (status: DeNovoValidatedCandidate['novelty']['ftoStatus']) =>
    status === 'NOVEL_SPACE'
      ? copy.ftoNovel
      : status === 'ANALOG_SPACE'
        ? copy.ftoAnalog
        : copy.ftoCrowded;

  const ftoClass = (status: DeNovoValidatedCandidate['novelty']['ftoStatus']) =>
    status === 'NOVEL_SPACE'
      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
      : status === 'ANALOG_SPACE'
        ? 'bg-amber-50 text-amber-800 border-amber-200'
        : 'bg-rose-50 text-rose-800 border-rose-200';

  return (
    <div data-testid="discovery-autopilot-view" className="space-y-6">
      {/* Hero Mission Brief & Controls */}
      <section className="bg-slate-900 text-white rounded-xl p-6 border border-slate-800 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-teal-500/15 border border-teal-400/30 text-teal-300 text-[11px] font-semibold">
              <Rocket className="w-3.5 h-3.5" />
              <span>{copy.badge}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">{copy.title}</h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{copy.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onToggleAutoArchive && (
              <button
                type="button"
                data-testid="autopilot-auto-archive-toggle"
                onClick={onToggleAutoArchive}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                  autoArchiveEnabled
                    ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300 hover:bg-emerald-500/25'
                    : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                }`}
              >
                <Archive className="w-3.5 h-3.5" />
                <span>
                  {autoArchiveEnabled
                    ? locale === 'en'
                      ? 'Auto-Archive: ON'
                      : '自动归档：已开启'
                    : locale === 'en'
                      ? 'Auto-Archive: OFF'
                      : '自动归档：已关闭'}
                </span>
              </button>
            )}
            <button
              type="button"
              data-testid="autopilot-reset-all-btn"
              onClick={handleResetAllSession}
              disabled={isBusy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 border border-slate-600 text-[11px] font-semibold text-slate-100 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 text-sky-300" />
              <span>{locale === 'en' ? 'New Session / Reset' : '新建会话 / 重置全流程'}</span>
            </button>
            {sourceBadgeMode && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-[11px] font-medium text-teal-300 shrink-0">
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {sourceBadgeMode === 'gemini-live' ? copy.sourceAiBadge : copy.sourceLiveDbBadge}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Curated Disease Preset Chips */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] text-slate-400 font-medium">{copy.presetsLabel}:</span>
          {CURATED_DISEASE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              data-testid={`discovery-preset-${preset.id}`}
              onClick={() => {
                setDiseaseQuery(locale === 'en' ? preset.queryEn : preset.queryZh);
                setModality(preset.modality);
                setErrorMsg(null);
              }}
              className="px-2.5 py-1 rounded-md text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors cursor-pointer"
            >
              {locale === 'zh'
                ? preset.labelZh
                : locale === 'ja'
                  ? preset.labelJa
                  : preset.labelEn}
            </button>
          ))}
        </div>

        {/* Query Input + Modality + Action CTAs */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-6">
            <label
              htmlFor="discovery-disease-input"
              className="block text-[11px] font-medium text-slate-300 mb-1"
            >
              {copy.diseaseInputLabel}
            </label>
            <input
              id="discovery-disease-input"
              data-testid="discovery-disease-input"
              type="text"
              maxLength={200}
              value={diseaseQuery}
              onChange={(e) => setDiseaseQuery(e.target.value)}
              placeholder={copy.diseasePlaceholder}
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-400"
            />
          </div>

          <div className="lg:col-span-3">
            <label
              htmlFor="discovery-modality-select"
              className="block text-[11px] font-medium text-slate-300 mb-1"
            >
              {copy.modalityLabel}
            </label>
            <select
              id="discovery-modality-select"
              data-testid="discovery-modality-select"
              value={modality}
              onChange={(e) => setModality(e.target.value as DiscoveryModality)}
              className="w-full px-3 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white focus:outline-none focus:ring-2 focus:ring-teal-500/40"
            >
              <option value="oral_fic">{copy.modalityOral}</option>
              <option value="cns_bic">{copy.modalityCns}</option>
              <option value="selective_kinase">{copy.modalityKinase}</option>
            </select>
          </div>

          <div className="lg:col-span-3 flex items-end gap-2">
            <button
              type="button"
              data-testid="discover-targets-btn"
              disabled={isBusy}
              onClick={() => void handleDiscoverTargetsOnly()}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg disabled:opacity-50 border text-xs font-semibold transition-colors cursor-pointer ${
                executionMode === 'step_by_step'
                  ? 'bg-teal-500 hover:bg-teal-400 text-slate-950 border-teal-400 shadow-sm'
                  : 'bg-slate-800 hover:bg-slate-700 text-white border-slate-600'
              }`}
            >
              <Target className={`w-3.5 h-3.5 ${executionMode === 'step_by_step' ? 'text-slate-950' : 'text-teal-300'}`} />
              <span className="truncate">
                {locale === 'en' ? '1. Discover Targets (Stage 1 Only)' : '1. 仅挖掘靶点（仅 Stage 1）'}
              </span>
            </button>
          </div>
        </div>

        {/* v1.31.0 (#17): Explicit Step-by-Step vs Full Autopilot Mode Control */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1 border-t border-slate-800/80">
          <div className="flex flex-wrap items-center gap-2.5">
            <div
              data-testid="autopilot-execution-mode-toggle"
              className="inline-flex items-center rounded-lg bg-slate-950 p-0.5 border border-slate-700 text-[11px]"
            >
              <button
                type="button"
                data-testid="mode-step-by-step-btn"
                onClick={() => setExecutionMode('step_by_step')}
                className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                  executionMode === 'step_by_step'
                    ? 'bg-teal-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {locale === 'en' ? 'Step-by-Step (Default)' : '分步可控模式（默认）'}
              </button>
              <button
                type="button"
                data-testid="mode-full-autopilot-btn"
                onClick={() => setExecutionMode('full_autopilot')}
                className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                  executionMode === 'full_autopilot'
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {locale === 'en' ? 'Full Auto (Stage 1→5)' : '全自动模式（Stage 1→5）'}
              </button>
            </div>

            <button
              type="button"
              data-testid="run-full-autopilot-btn"
              disabled={isBusy}
              onClick={() => {
                setExecutionMode('full_autopilot');
                void handleRunFullAutopilot();
              }}
              className={`inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg disabled:opacity-60 text-xs sm:text-sm font-bold transition-colors cursor-pointer shadow-sm ${
                executionMode === 'full_autopilot'
                  ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                  : 'bg-slate-800 hover:bg-slate-700 text-teal-300 border border-teal-500/40'
              }`}
            >
              {isBusy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Play className="w-4 h-4 fill-current" />
              )}
              <span>
                {isBusy
                  ? copy.runningAutopilot
                  : locale === 'en'
                    ? 'Run Full Pipeline (Stage 1→5)'
                    : '一键全流程（自动执行 Stage 1→5）'}
              </span>
            </button>
          </div>

          <div className="text-[11px] text-slate-400 max-w-xl">
            {aiNotice ? (
              <span className="text-amber-300/95">{aiNotice}</span>
            ) : executionMode === 'step_by_step' ? (
              locale === 'en'
                ? 'Step-by-Step active: "Discover Targets" runs Stage 1 only so you can inspect and pick targets before Stage 2.'
                : '当前为分步可控模式：点击「仅挖掘靶点」只执行 Stage 1，便于手动筛选靶点后再进入 Stage 2。'
            ) : (
              locale === 'en'
                ? 'Full Auto runs Stage 1→5 sequentially on the #1 ranked target.'
                : '全自动模式将对首选靶点一次性串联执行 Stage 1→5 完整干实验评估。'
            )}
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-lg bg-rose-950/60 border border-rose-700 px-3.5 py-2.5 text-xs text-rose-200 flex items-center gap-2"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{errorMsg}</span>
          </div>
        )}
      </section>

      {/* Session Persistence Status & Quick Reset Bar */}
      {(targets.length > 0 || deNovoCandidates.length > 0 || dossier) && (
        <div
          data-testid="discovery-session-status-bar"
          className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
        >
          <div className="flex flex-wrap items-center gap-2 text-slate-600">
            <ShieldCheck className="w-3.5 h-3.5 text-teal-600 shrink-0" />
            <span className="font-medium text-slate-800">
              {restoredFromDraftAt
                ? locale === 'en'
                  ? `Session auto-restored after reload (${restoredFromDraftAt.slice(11, 19)} UTC)`
                  : `已自动恢复上次发现会话进度（防刷新丢失 · ${restoredFromDraftAt.slice(11, 19)}）`
                : locale === 'en'
                  ? 'Discovery session auto-saved locally (safe across tab switches & page reloads)'
                  : '发现会话已开启跨刷新自动存档（切页或刷新浏览器均不丢失 Stage 1–5 与进化轨迹）'}
            </span>
          </div>
          <button
            type="button"
            data-testid="discovery-reset-session-btn"
            onClick={handleResetDiscoverySession}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-300 bg-slate-50 hover:bg-rose-50 hover:border-rose-300 hover:text-rose-700 text-slate-700 text-[11px] font-semibold transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>{locale === 'en' ? 'Clear & Start New' : '清空会话新建'}</span>
          </button>
        </div>
      )}

      {/* 5-Stage Autopilot Pipeline Stepper */}
      <section
        data-testid="autopilot-stepper"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5"
      >
        {stageItems.map((st) => {
          const Icon = st.icon;
          const cardClass =
            st.state === 'done'
              ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
              : st.state === 'running'
                ? 'bg-teal-50 border-teal-300 text-teal-950'
                : 'bg-white border-slate-200 text-slate-600';
          return (
            <div
              key={st.idx}
              data-stage-state={st.state}
              className={`rounded-lg border px-3.5 py-3 flex items-center gap-2.5 transition-colors ${cardClass}`}
            >
              <div className="w-7 h-7 rounded-md bg-white border border-slate-200/80 flex items-center justify-center shrink-0">
                {st.state === 'running' ? (
                  <Loader2 className="w-4 h-4 text-teal-600 animate-spin" />
                ) : st.state === 'done' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : (
                  <Icon className="w-3.5 h-3.5 text-slate-400" />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-mono uppercase tracking-wider opacity-70">
                  Stage 0{st.idx} ·{' '}
                  {st.state === 'done'
                    ? copy.statusDone
                    : st.state === 'running'
                      ? copy.statusRunning
                      : copy.statusIdle}
                </div>
                <div className="text-xs font-semibold truncate">{st.title}</div>
              </div>
            </div>
          );
        })}
      </section>

      {/* Stage 1 Results: Ranked Potential Protein Targets */}
      {targets.length > 0 && (
        <section
          data-testid="discovered-targets-section"
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
            <div className="flex items-center gap-2">
              <Dna className="w-4 h-4 text-teal-700" />
              <h2 className="text-base font-semibold text-slate-900">
                {copy.targetsSectionTitle}
              </h2>
              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[11px] font-semibold">
                {targets.length}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="autopilot-reset-stage1-btn"
                onClick={handleResetStage1}
                disabled={isBusy}
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-300 text-slate-600 text-xs font-medium cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{locale === 'en' ? 'Reset Stage 1' : '重置本阶段'}</span>
              </button>
              {selectedTarget && (
                <>
                  <button
                    type="button"
                    data-testid="rescore-only-toggle-btn"
                    disabled={isBusy}
                    onClick={() => setRescorePanelOpen((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                      rescorePanelOpen
                        ? 'bg-indigo-50 border-indigo-400 text-indigo-800'
                        : 'bg-white hover:bg-slate-50 border-slate-300 text-slate-700'
                    }`}
                  >
                    <FlaskConical className="w-3.5 h-3.5 text-indigo-600" />
                    <span>
                      {locale === 'en'
                        ? 'Deterministic Rescore Only (No De Novo)'
                        : '仅用确定性引擎重评分（不生成新分子）'}
                    </span>
                  </button>
                  <button
                    type="button"
                    data-testid="generate-denovo-btn"
                    disabled={isBusy}
                    onClick={() => void handleGenerateDeNovoOnly()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Atom className="w-3.5 h-3.5 text-teal-300" />
                    <span>
                      {copy.generateDeNovoBtn} ({selectedTarget.symbol} · Seed #{deNovoSeed})
                    </span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* v1.31.0 (#15b): Degraded Deterministic Rescore-Only Panel (Docking/ADMET/SafetyScreen/Retrosynthesis without de novo generation) */}
          {selectedTarget && rescorePanelOpen && (
            <div
              data-testid="rescore-only-panel"
              className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-indigo-950">
                    {locale === 'en'
                      ? `Deterministic Rescore-Only Mode for ${selectedTarget.symbol} (Zero AI Template Generation)`
                      : `降级确定性重评分模式（靶点 ${selectedTarget.symbol} · 不生成新分子）`}
                  </div>
                  <p className="text-[11px] text-indigo-800 mt-0.5">
                    {locale === 'en'
                      ? 'Paste your own validated/existing SMILES (one per line, optional "Name, SMILES") to run deterministic docking, ADMET, SafetyScreen-8, and retrosynthesis directly.'
                      : '直接输入已有/文献分子 SMILES（每行一条，支持「名称, SMILES」），跳过生成模型直接运行对接、ADMET、SafetyScreen-8 与逆合成评估。'}
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="rescore-only-run-btn"
                  onClick={handleRunDeterministicRescoreOnly}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-semibold cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>{locale === 'en' ? 'Run Deterministic Scoring' : '立即重评分（Stage 3→5）'}</span>
                </button>
              </div>
              <textarea
                data-testid="rescore-only-smiles-input"
                rows={3}
                value={rescoreSmilesText}
                onChange={(e) => setRescoreSmilesText(e.target.value)}
                className="w-full rounded-lg border border-indigo-300 bg-white px-3 py-2 font-mono text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-400"
              />
            </div>
          )}

          {/* v1.32.0: Live External Bio-Anchoring (ChEMBL + ClinicalTrials + PubMed) & SSE Constraint Panel */}
          {selectedTarget && (
            <div className="space-y-3" data-testid="v132-stage12-upgrade-block">
              <BioAnchorEvidenceCard
                targetSymbol={selectedTarget.symbol}
                locale={locale}
                onBundleLoaded={setBioAnchorBundle}
                onLockScaffold={(smiles, label) => {
                  setHardConstraints((prev) => ({ ...prev, scaffoldLockSmiles: smiles }));
                  setScaffoldLockToast(
                    locale === 'en'
                      ? `Scaffold locked from ${label}`
                      : `已将参照配体 ${label} 设为 Stage 2 锁定母核`
                  );
                }}
              />
              {scaffoldLockToast && (
                <div className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-800">
                  {scaffoldLockToast}
                </div>
              )}
              <DeNovoConstraintStreamPanel
                selectedTarget={selectedTarget}
                modality={modality}
                locale={locale}
                constraints={hardConstraints}
                onChangeConstraints={setHardConstraints}
                seed={deNovoSeed}
                deterministicMode={deterministicDeNovoMode}
                onChangeSeed={(nextSeed) => {
                  setDeNovoSeed(nextSeed);
                  setLastSeedReplayHit(false);
                }}
                onToggleDeterministicMode={setDeterministicDeNovoMode}
                lastSeedFingerprint={lastSeedFingerprint}
                lastSeedReplayHit={lastSeedReplayHit}
                anchorLigandSmiles={(bioAnchorBundle?.ligands ?? []).map((l) => l.smiles)}
                onStreamCompleted={(result: StreamedDeNovoResult) => {
                  setDeNovoCandidates(result.candidates);
                  setSourceBadgeMode(result.sourceMode);
                  setDeNovoSourceMode(result.isFallbackTemplate ? 'template-fallback' : 'gemini-live');
                  setAiNotice(result.aiNotice);
                  setLastSeedFingerprint(result.seedFingerprint ?? null);
                  setLastSeedReplayHit(Boolean(result.reproducedFromSeedCache));
                  setDossier(null);
                  setEvolution(null);
                  setStages(['done', 'done', 'idle', 'idle', 'idle']);
                }}
              />
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {targets.map((tCand) => {
              const isSelected = selectedTarget?.targetId === tCand.targetId;
              return (
                <div
                  key={tCand.targetId}
                  data-testid={`discovered-target-card-${tCand.symbol}`}
                  className={`rounded-xl border p-4 space-y-3 transition-colors ${
                    isSelected
                      ? 'bg-teal-50/40 border-teal-400 ring-1 ring-teal-300/60'
                      : 'bg-slate-50/40 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-bold font-mono text-slate-900">
                          {tCand.symbol}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-mono text-slate-700">
                          UniProt {tCand.uniprotId}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-[10px] font-semibold text-indigo-800">
                          {tCand.pocketType}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] font-semibold text-slate-700">
                          {tCand.competitiveLandscape}
                        </span>
                      </div>
                      <div className="text-xs font-medium text-slate-700 mt-1">{tCand.name}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {tCand.pathway} · {tCand.sequenceLength} aa
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedTargetId(tCand.targetId)}
                      className={`shrink-0 px-2.5 py-1.5 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-teal-700 text-white border-teal-700'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      {isSelected ? copy.selectedTargetBadge : copy.selectTargetBtn}
                    </button>
                  </div>

                  {/* Druggability & Evidence Progress Bars */}
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-slate-500">{copy.druggabilityLabel}</span>
                        <span className="font-mono font-bold text-slate-900">
                          {tCand.druggabilityScore}/100
                        </span>
                      </div>
                      <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-teal-600 rounded-full"
                          style={{ width: `${tCand.druggabilityScore}%` }}
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-slate-500">{copy.evidenceLabel}</span>
                        <span className="font-mono font-bold text-slate-900">
                          {tCand.evidenceScore}/100
                        </span>
                      </div>
                      <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-indigo-600 rounded-full"
                          style={{ width: `${tCand.evidenceScore}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-slate-700 leading-relaxed">{tCand.rationale}</p>
                  <div className="text-[11px] text-slate-500 bg-white border border-slate-200/80 rounded-md px-2.5 py-1.5">
                    {tCand.bindingPocketNote}
                  </div>
                  {(() => {
                    const advice = assessTargetDruggabilityAdvice(tCand);
                    if (!advice.needsDegradation) return null;
                    return (
                      <div
                        data-testid={`target-degradation-advice-${tCand.symbol}`}
                        className="rounded-lg bg-amber-50 border border-amber-300 p-2.5 space-y-1 text-[11px] text-amber-950"
                      >
                        <div className="font-bold text-amber-900 flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span>
                            {locale === 'en'
                              ? `Modality Pivot Advice: ${advice.targetClassLabelEn}`
                              : `弱成药性靶点降级建议：${advice.targetClassLabelZh}`}
                          </span>
                        </div>
                        <p className="text-amber-900 leading-relaxed">
                          {locale === 'en' ? advice.recommendedModalityEn : advice.recommendedModalityZh}
                        </p>
                      </div>
                    );
                  })()}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Stage 2 Results: De Novo Validated Targeted Drug Candidates + FTO Novelty */}
      {deNovoCandidates.length > 0 && (
        <section
          data-testid="denovo-candidates-section"
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
            <div className="flex items-center gap-2">
              <Atom className="w-4 h-4 text-indigo-700" />
              <h2 className="text-base font-semibold text-slate-900">{copy.deNovoSectionTitle}</h2>
              <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200 font-mono text-[11px] font-semibold">
                {deNovoCandidates.length} valid
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="autopilot-reset-stage2-btn"
                onClick={handleResetStage2}
                disabled={isBusy}
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-300 text-slate-600 text-xs font-medium cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{locale === 'en' ? 'Reset Stage 2' : '重置本阶段'}</span>
              </button>
              <button
                type="button"
                data-testid="run-drylab-btn"
                onClick={handleRunDryLabOnly}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <FlaskConical className="w-3.5 h-3.5" />
                <span>{copy.runDryLabBtn}</span>
              </button>
            </div>
          </div>

          {/* v1.31.0 (#15a): Unmissable Banner When Fallback Templates Are Active */}
          {(deNovoSourceMode === 'template-fallback' ||
            deNovoCandidates.some((c) => c.isFallbackTemplate)) && (
            <div
              data-testid="stage2-fallback-alert-banner"
              className="rounded-xl bg-rose-50 border-2 border-rose-400 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-2.5 text-xs text-rose-950">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <div className="font-bold text-rose-900">
                    {locale === 'en'
                      ? '⚠ Fallback Template Mode Active (Not Live Target-Specific De Novo)'
                      : '⚠ 模板回退模式已触发（非实时靶点特异 AI de novo 生成）'}
                  </div>
                  <p className="text-[11px] text-rose-800 leading-relaxed">
                    {locale === 'en'
                      ? `Live generative design was unavailable; displaying target-differentiated MedChem reference templates for ${selectedTarget?.symbol ?? 'target'}. Auto-archiving as de novo output is blocked automatically. You may also switch to Deterministic Rescore-Only mode.`
                      : `因生成模型超时或不可用，当前展示的是针对 ${selectedTarget?.symbol ?? '当前靶点'} 分流的药化参考模板分子（非实时全新生成），请勿直接作为立项/合成依据；系统将自动阻断自动归档以免污染历史库。`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRescorePanelOpen(true)}
                className="shrink-0 px-3 py-1.5 rounded-lg bg-white hover:bg-rose-100 border border-rose-300 text-rose-900 text-[11px] font-semibold cursor-pointer"
              >
                {locale === 'en' ? 'Switch to Rescore-Only' : '切换确定性重评分'}
              </button>
            </div>
          )}

          {/* v1.31.0 (#8): FTO Non-Novelty Disclaimer + Prominent Top-Level Markush Brief CTA */}
          <div
            data-testid="stage2-fto-disclaimer"
            className="text-[11px] text-amber-950 bg-amber-50 border border-amber-300 rounded-lg px-3.5 py-2.5 flex items-center justify-between gap-3 flex-wrap"
          >
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-1.5 py-0.5 rounded bg-amber-200/80 text-amber-950 font-bold text-[10px]">
                {locale === 'en' ? 'Non-Patent Conclusion' : '非专利结论'}
              </span>
              <span>
                <strong>{locale === 'en' ? 'FTO Notice: ' : 'FTO 边界提示：'}</strong>
                {locale === 'en'
                  ? 'Novelty % reflects 2D Tanimoto similarity only — not legal patent novelty clearance.'
                  : '新颖性百分比仅代表 2D Tanimoto 结构相似度初筛，不构成法律意义上的专利新颖性结论；放大或立项前请导出 Markush 检索需求书。'}
              </span>
            </div>
            {selectedTarget && deNovoCandidates[0] && (
              <button
                type="button"
                data-testid="stage2-markush-brief-btn"
                onClick={() =>
                  downloadMarkushBriefFor(
                    targetCandidateToProteinTarget(selectedTarget),
                    deNovoCandidates[0].name,
                    deNovoCandidates[0].smiles,
                    deNovoCandidates[0].novelty.maxTanimoto,
                    deNovoCandidates[0].novelty.nearestApprovedDrug,
                    'Stage2_Lead'
                  )
                }
                className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white text-[11px] font-semibold cursor-pointer shadow-xs"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>
                  {locale === 'en'
                    ? 'Export Markush Search Brief (.md)'
                    : '一键生成 Markush 检索需求书 (.md)'}
                </span>
              </button>
            )}
            <button
              type="button"
              data-testid="discovery-export-sdf-btn"
              onClick={() => {
                const sdfBlocks = deNovoCandidates
                  .map((cand) => exportSingleMoleculeSdf(cand.smiles, cand.name))
                  .filter((b): b is string => Boolean(b));
                if (sdfBlocks.length === 0) return;
                const blob = new Blob([sdfBlocks.join('\n')], {
                  type: 'chemical/x-mdl-sdfile;charset=utf-8',
                });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `${new Date().toISOString().slice(0, 10)}_${selectedTarget?.symbol ?? 'TARGET'}_DeNovo.sdf`;
                a.click();
                URL.revokeObjectURL(url);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-indigo-300 bg-indigo-50 hover:bg-indigo-100 text-xs font-semibold text-indigo-900 cursor-pointer"
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              <span>{locale === 'en' ? 'Export De Novo .sdf' : '导出候选 .sdf 库'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {deNovoCandidates.map((cand, idx) => {
              const parsedMol = analyzeMolecule(cand.smiles, { name: cand.name });
              const chiralSa = analyzeChiralityAndSaBreakdown(cand.smiles, cand.saScore);
              const synthRoute = parsedMol.success
                ? computeSynthesisFeasibility(cand.smiles, parsedMol.descriptors)
                : null;
              const isCardFallback =
                cand.isFallbackTemplate || deNovoSourceMode === 'template-fallback';
              const constraintCheck = evaluateMedChemConstraints(cand.smiles, hardConstraints);
              return (
                <div
                  key={cand.canonicalSmiles}
                  data-testid={`denovo-card-${idx}`}
                  className={`border rounded-xl p-4 space-y-3 ${
                    isCardFallback
                      ? 'border-rose-300 bg-rose-50/25'
                      : 'border-slate-200 bg-slate-50/40'
                  }`}
                >
                  {/* v1.31.0 (#15a): Mandatory Per-Card Fallback Warning Tag */}
                  {isCardFallback && (
                    <div
                      data-testid="fallback-template-warning-badge"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-rose-600 text-white text-[11px] font-bold shadow-xs"
                    >
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {locale === 'en'
                          ? '⚠ Template Fallback (Non-Target-Specific De Novo)'
                          : '⚠ 模板回退生成（非靶点特异 de novo）'}
                      </span>
                    </div>
                  )}

                  {cand.generationSource === 'deterministic-rescore' && (
                    <div
                      data-testid="deterministic-rescore-badge"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-indigo-600 text-white text-[11px] font-bold"
                    >
                      <FlaskConical className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {locale === 'en'
                          ? 'Deterministic Rescore (User SMILES)'
                          : '确定性重评分模式（已有分子直评）'}
                      </span>
                    </div>
                  )}

                  {/* v1.32.0: MedChem Hard Constraint Compliance Pill */}
                  <div className="flex flex-wrap items-center gap-1.5" data-testid="constraint-compliance-row">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold border ${
                        constraintCheck.passed
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-amber-50 border-amber-300 text-amber-900'
                      }`}
                    >
                      {constraintCheck.passed
                        ? locale === 'en'
                          ? `✓ ${constraintCheck.passCount}/${constraintCheck.totalChecks} Hard Constraints Passed`
                          : `✓ ${constraintCheck.passCount}/${constraintCheck.totalChecks} 硬约束全部通过`
                        : locale === 'en'
                          ? `⚠ ${constraintCheck.passCount}/${constraintCheck.totalChecks} Constraints (${constraintCheck.violations.length} alert)`
                          : `⚠ ${constraintCheck.passCount}/${constraintCheck.totalChecks} 项合规（${constraintCheck.violations.length} 项待修补）`}
                    </span>
                    {constraintCheck.violations.slice(0, 2).map((v) => (
                      <span
                        key={v.code}
                        className="px-1.5 py-0.5 rounded bg-rose-50 border border-rose-200 text-[10px] text-rose-700"
                      >
                        {locale === 'en' ? v.labelEn : v.labelZh}
                      </span>
                    ))}
                  </div>

                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900">{cand.name}</h3>
                        <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-medium text-slate-600">
                          {cand.scaffoldClass}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 mt-1 break-all">
                        {cand.canonicalSmiles}
                      </div>
                    </div>

                    <div className="shrink-0 flex flex-col items-end gap-1">
                      <span
                        className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${ftoClass(
                          cand.novelty.ftoStatus
                        )}`}
                      >
                        {copy.noveltyLabel} {cand.novelty.noveltyScorePct}% ·{' '}
                        {ftoLabel(cand.novelty.ftoStatus)}
                      </span>
                      <span
                        data-testid="fto-non-patent-pill"
                        className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[9px] font-bold"
                      >
                        {locale === 'en' ? 'Non-Patent Conclusion' : '非专利结论 · 仅相似度'}
                      </span>
                    </div>
                  </div>

                  {/* 2D Chemical Structure Preview + Key Physicochemical Specs */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                    <div className="sm:col-span-5 bg-white border border-slate-200 rounded-lg p-1.5 flex items-center justify-center">
                      {parsedMol.success ? (
                        <Molecule2DViewer
                          graph={parsedMol.graph}
                          heightClass="h-[144px]"
                          compact
                          title={cand.name}
                        />
                      ) : (
                        <div className="h-[138px] flex items-center justify-center text-xs text-slate-400">
                          2D Preview
                        </div>
                      )}
                    </div>

                    <div className="sm:col-span-7 space-y-2 text-xs">
                      <div className="grid grid-cols-2 gap-2">
                        <div className="bg-white border border-slate-200 rounded-md px-2.5 py-1.5">
                          <div className="text-[10px] text-slate-500">MW / Formula</div>
                          <div className="font-mono font-semibold text-slate-900">
                            {cand.molecularWeight.toFixed(1)} Da · {cand.formula}
                          </div>
                        </div>
                        <div className="bg-white border border-slate-200 rounded-md px-2.5 py-1.5">
                          <div className="text-[10px] text-slate-500">
                            cLogP / QED / {copy.saScoreLabel}
                          </div>
                          <div className="font-mono font-semibold text-slate-900">
                            {cand.logP.toFixed(2)} · {cand.qed.toFixed(2)} · SA {cand.saScore.toFixed(1)}
                          </div>
                        </div>
                      </div>
                      <div className="text-[11px] text-slate-600 flex items-center justify-between gap-2 flex-wrap">
                        <span>
                          <span className="font-semibold text-slate-700">{copy.nearestDrugLabel}:</span>{' '}
                          <span className="font-mono">
                            {cand.novelty.nearestApprovedDrug} (Tanimoto {cand.novelty.maxTanimoto})
                          </span>
                        </span>
                        {selectedTarget && (
                          <button
                            type="button"
                            onClick={() =>
                              downloadMarkushBriefFor(
                                targetCandidateToProteinTarget(selectedTarget),
                                cand.name,
                                cand.smiles,
                                cand.novelty.maxTanimoto,
                                cand.novelty.nearestApprovedDrug,
                                `Cand_${idx + 1}`
                              )
                            }
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-[10px] font-semibold text-indigo-800 cursor-pointer"
                          >
                            <FileText className="w-3 h-3" />
                            <span>{locale === 'en' ? 'Markush Brief' : 'Markush 需求书'}</span>
                          </button>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-700 leading-relaxed">
                        {cand.designRationale}
                      </p>
                    </div>
                  </div>

                  {/* v1.29.0 + v1.31.0 (#10): Chirality Configuration + SA Breakdown + Retrosynthesis Steps & Building-Block Availability */}
                  <div
                    data-testid={`denovo-chirality-sa-${idx}`}
                    className="rounded-lg bg-white border border-slate-200 px-3 py-2.5 space-y-2 text-[11px]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-slate-800">
                        {locale === 'en' ? 'Stereochemistry: ' : '手性构型：'}
                        <span className="font-normal text-slate-700">
                          {locale === 'en'
                            ? chiralSa.stereochemistryLabelEn
                            : chiralSa.stereochemistryLabelZh}
                        </span>
                      </span>
                      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200">
                        {chiralSa.keyDisconnection}
                      </span>
                    </div>
                    <div className="font-mono text-[10px] text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                      <span>SA {chiralSa.saTotal} =</span>
                      <span>Base {chiralSa.baseFragmentPenalty}</span>
                      <span>+ Stereo {chiralSa.stereoPenalty}</span>
                      <span>+ Ring {chiralSa.ringComplexityPenalty}</span>
                      <span>+ Size {chiralSa.sizeHeteroPenalty}</span>
                    </div>

                    {synthRoute && (
                      <div
                        data-testid={`denovo-retrosynthesis-${idx}`}
                        className="pt-1.5 border-t border-slate-100 space-y-1.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
                          <span className="font-semibold text-slate-700">
                            {locale === 'en'
                              ? `Retrosynthesis (${synthRoute.stepCount} steps · ~${synthRoute.overallYieldPct}% yield · ~$${synthRoute.estimatedCostPerGramUsd}/g · ~${Math.max(2, synthRoute.stepCount)}w)`
                              : `逆合成路线（${synthRoute.stepCount} 步 · 总收率 ~${synthRoute.overallYieldPct}% · 预估 $${synthRoute.estimatedCostPerGramUsd}/g · 约 ${Math.max(2, synthRoute.stepCount)} 周）`}
                          </span>
                          <div className="flex flex-wrap items-center gap-1">
                            {synthRoute.buildingBlocks.map((bb, bIdx) => (
                              <a
                                key={`${bb.name}-${bIdx}`}
                                href={buildPubChemSearchUrl(bb.name)}
                                target="_blank"
                                rel="noopener noreferrer"
                                title={locale === 'en' ? 'Search building block on PubChem' : '在 PubChem 检索该起始砌块'}
                                className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border text-[9.5px] font-medium hover:underline ${
                                  bb.availability === 'In-Stock'
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    : 'bg-amber-50 text-amber-800 border-amber-200'
                                }`}
                              >
                                {bb.name} ·{' '}
                                {bb.availability === 'In-Stock'
                                  ? locale === 'en'
                                    ? 'Stock'
                                    : '现货'
                                  : locale === 'en'
                                    ? 'MTO/Custom'
                                    : '定制'}
                              </a>
                            ))}
                            <button
                              type="button"
                              data-testid={`denovo-export-cro-rfq-${idx}`}
                              onClick={() => {
                                const plan = buildRetrosynthesisPlan(cand.smiles, cand.name);
                                const rfq = buildCroRfqBriefMarkdown({
                                  plan,
                                  route: plan.routes[0],
                                  targetSymbol: selectedTarget?.symbol ?? 'TARGET',
                                  appVersion: APP_VERSION,
                                });
                                const blob = new Blob([rfq.content], { type: 'text/markdown;charset=utf-8' });
                                const url = URL.createObjectURL(blob);
                                const a = document.createElement('a');
                                a.href = url;
                                a.download = rfq.filename;
                                a.click();
                                URL.revokeObjectURL(url);
                              }}
                              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-[9.5px] font-semibold text-indigo-800 cursor-pointer"
                            >
                              {locale === 'en' ? 'CRO RFQ (.md)' : '导出 CRO 报价单'}
                            </button>
                          </div>
                        </div>
                        <div className="text-[10px] text-slate-600 font-mono leading-snug">
                          {synthRoute.steps
                            .slice(0, 3)
                            .map((st) => `S${st.stepNumber}: ${st.reactionType} (${st.estimatedYieldPct}%)`)
                            .join(' → ')}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Stage 3-5 Results: Executive Dry-Lab Go/No-Go Dossier + SafetyScreen-8 + Synthesis */}
      {dossier && displayedLead && inspectedSummary && (
        <div data-testid="drylab-dossier-section" className="space-y-5">
          {/* v1.20.0: Role / Discipline Focus Workspace Switcher */}
          <RoleFocusBar
            value={roleFocus}
            onChange={handleRoleFocusChange}
            counts={{ all: 11, medchem: 2, dmpk: 5, cmc: 4, clinical: 3 }}
          />

          {/* v1.19.0: Sticky Collapsible Dossier Outline Navigator */}
          <SectionTocNavigator
            items={discoveryTocItems}
            activeId={activeDiscTocId}
            onJump={jumpDiscSection}
          />

          {/* Verdict Banner + Action Bar */}
          <section
            className={`rounded-xl border p-5 space-y-4 ${
              dossier.verdict === 'GO'
                ? 'bg-emerald-50/70 border-emerald-300'
                : dossier.verdict === 'CONDITIONAL_GO'
                  ? 'bg-amber-50/70 border-amber-300'
                  : 'bg-rose-50/70 border-rose-300'
            }`}
          >
            <div className="flex flex-col gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-slate-600">
                  <span>
                    {copy.dossierTitle} · Target {dossier.target.symbol} ({dossier.target.uniprotId})
                  </span>
                  {dossier.hasFallbackTemplates && (
                    <span className="px-2 py-0.5 rounded bg-rose-600 text-white font-sans font-bold text-[10px]">
                      {locale === 'en' ? '⚠ Template Fallback Run' : '⚠ 模板回退结果（非实时 de novo）'}
                    </span>
                  )}
                </div>
                <h2 className="text-lg font-bold text-slate-900">
                  {dossier.verdict === 'GO'
                    ? copy.verdictGo
                    : dossier.verdict === 'CONDITIONAL_GO'
                      ? copy.verdictConditional
                      : copy.verdictNoGo}
                </h2>
                <p className="text-xs text-slate-700 break-all">
                  #1 Lead ({rankingMode === 'safety_first' ? (locale === 'en' ? 'Safety-First' : '安全性优先') : 'MPO'}):{' '}
                  <span className="font-bold">{displayedLead.evaluation.name}</span> ·{' '}
                  <span className="font-mono">{displayedLead.evaluation.smiles}</span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="stage5-markush-brief-btn"
                  onClick={() =>
                    downloadMarkushBriefFor(
                      dossier.target,
                      displayedLead.evaluation.name,
                      displayedLead.evaluation.smiles,
                      displayedLead.novelty.maxTanimoto,
                      displayedLead.novelty.nearestApprovedDrug,
                      'Stage5_Lead'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>{locale === 'en' ? 'Markush Search Brief' : 'Markush 专利需求书'}</span>
                </button>
                <button
                  type="button"
                  data-testid="quick-consistency-audit-btn"
                  onClick={() => {
                    const report = runCrossTargetConsistencyAudit(
                      {
                        researchId: `DISC-${dossier.target.symbol}`,
                        createdAt: dossier.completedAtIso,
                        target: dossier.target,
                        tasks: {
                          molecularProperties: true,
                          esolSolubility: true,
                          tox21Screening: true,
                          admetPrediction: true,
                          literatureReview: true,
                          candidatePrioritization: true,
                        },
                        evaluations: displayedCandidates.map((c) => c.evaluation),
                        retrievedDocuments: [],
                        agentLogs: [],
                        aiReport: null,
                      },
                      targets.map(targetCandidateToProteinTarget)
                    );
                    setConsistencyAuditResult((prev) => (prev ? null : report));
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-white hover:bg-slate-50 text-indigo-800 border border-indigo-300 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
                  <span>{locale === 'en' ? 'Cross-Target Consistency Audit' : '跨靶点机制一致性校验'}</span>
                </button>
                <button
                  type="button"
                  data-testid="discovery-printable-dossier-btn"
                  onClick={() => setDiscDossierOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <FileCheck2 className="w-3.5 h-3.5 text-sky-400" />
                  <span>{V121_COPY[locale].dossierAndPortfolio.openDossierBtn}</span>
                </button>
                {onOpenBriefingDeck && (
                  <button
                    type="button"
                    data-testid="discovery-briefing-deck-btn"
                    onClick={() =>
                      onOpenBriefingDeck({
                        evaluation: inspectedSummary.evaluation,
                        target: dossier.target,
                        diseaseQuery,
                        totalCandidates: dossier.rankedCandidates.length,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Presentation className="w-3.5 h-3.5" />
                    <span>{v118Briefing.openDeckBtn}</span>
                  </button>
                )}
                {onPinMolecule && (
                  <button
                    type="button"
                    data-testid="discovery-pin-lead-btn"
                    onClick={() =>
                      onPinMolecule({
                        name: inspectedSummary.evaluation.name,
                        smiles: inspectedSummary.evaluation.smiles,
                        sourceLabel: 'AI Discovery',
                        targetSymbol: dossier.target.symbol,
                      })
                    }
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                      pinnedSmilesSet?.has(inspectedSummary.evaluation.smiles)
                        ? 'bg-blue-50 text-blue-800 border-blue-300'
                        : 'bg-white hover:bg-slate-50 text-slate-800 border-slate-300'
                    }`}
                  >
                    <Pin className="w-3.5 h-3.5 text-blue-700" />
                    <span>
                      {pinnedSmilesSet?.has(inspectedSummary.evaluation.smiles)
                        ? v116Focus.pinnedBtn
                        : v116Focus.pinBtn}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  data-testid="load-into-workspace-btn"
                  onClick={handleLoadWorkspaceClick}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <span>{copy.loadWorkspaceBtn}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  data-testid="save-discovery-history-btn"
                  onClick={() => void handleSaveHistoryClick()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Archive className="w-3.5 h-3.5 text-teal-700" />
                  <span>{copy.saveHistoryBtn}</span>
                </button>
                <button
                  type="button"
                  data-testid="autopilot-reset-stage3-btn"
                  onClick={handleResetStage3}
                  className="inline-flex items-center gap-1 px-3 py-2.5 rounded-lg bg-white hover:bg-slate-50 text-slate-600 border border-slate-300 text-xs font-medium transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{locale === 'en' ? 'Reset Stage 3–5' : '重置结题阶段'}</span>
                </button>
              </div>
            </div>

            {/* v1.31.0 (#16c): High-ALERT Lead Crimson Warning Banner */}
            {(() => {
              const leadRating =
                displayedLead.safetyStarRating ?? computeSafetyStarRating(displayedLead.offTarget);
              if (!leadRating.highAlertWarning) return null;
              return (
                <div
                  data-testid="lead-high-alert-warning"
                  className="rounded-xl bg-rose-600 text-white px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs"
                >
                  <div className="flex items-start gap-2.5 text-xs">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-200" />
                    <div>
                      <div className="font-bold">
                        {locale === 'en'
                          ? `HIGH OFF-TARGET ALERT ON #1 LEAD: ${leadRating.alertCount}/8 SafetyScreen-8 alerts (${leadRating.highRiskCount} HIGH)`
                          : `高脱靶风险红标警示：当前 #1 候选存在 ${leadRating.alertCount}/8 项 SafetyScreen-8 脱靶告警（其中 ${leadRating.highRiskCount} 项高危）`}
                      </div>
                      <p className="text-[11px] text-rose-100 mt-0.5">
                        {locale === 'en'
                          ? 'Default MPO score can mask off-target liabilities. Switch to Safety-First Ranking to elevate cleaner clinical backup candidates.'
                          : '默认 MPO 综合分可能低估多靶点脱靶毒性；建议立即切换「安全性优先排序」审视更洁净的临床首选候选。'}
                      </p>
                    </div>
                  </div>
                  {rankingMode !== 'safety_first' && (
                    <button
                      type="button"
                      onClick={() => {
                        setRankingMode('safety_first');
                        const nextList = rankDryLabSummaries(dossier.rankedCandidates, 'safety_first');
                        if (nextList[0]) setInspectedMoleculeId(nextList[0].evaluation.moleculeId);
                      }}
                      className="shrink-0 px-3 py-1.5 rounded-lg bg-white text-rose-800 hover:bg-rose-50 text-xs font-bold cursor-pointer"
                    >
                      {locale === 'en' ? 'Switch to Safety-First' : '一键切换安全性优先排序'}
                    </button>
                  )}
                </div>
              );
            })()}

            {/* v1.31.0 (#15c): Blocked Auto-Archive Warning When Fallback Templates Were Used */}
            {autoArchiveBlockedNotice && (
              <div
                data-testid="auto-archive-blocked-notice"
                className="text-xs font-semibold text-amber-950 bg-amber-50 border border-amber-400 rounded-lg px-3.5 py-2.5 flex items-center gap-2"
              >
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>{autoArchiveBlockedNotice}</span>
              </div>
            )}

            {autoArchivedNotice && (
              <div
                data-testid="autopilot-auto-archived-badge"
                className="text-xs font-semibold text-emerald-800 bg-white/95 border border-emerald-200 rounded-lg px-3 py-2 flex items-center gap-2"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>{autoArchivedNotice}</span>
              </div>
            )}

            {/* v1.31.0 (#11): Inline 1-Click Cross-Target Consistency Audit Card */}
            {consistencyAuditResult && (
              <div
                data-testid="inline-consistency-audit-result"
                className="rounded-xl bg-white border border-indigo-200 p-4 space-y-2.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold text-slate-900 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-indigo-600" />
                    <span>
                      {locale === 'en'
                        ? `Cross-Target Consistency Audit (${consistencyAuditResult.overallStatus})`
                        : `跨靶点机制终点一致性校验（${consistencyAuditResult.overallStatus}）`}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-600">
                    {locale === 'en'
                      ? consistencyAuditResult.summaryEn
                      : consistencyAuditResult.summaryZh}
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                  {consistencyAuditResult.findings.map((f, fIdx) => (
                    <div
                      key={fIdx}
                      className={`rounded-lg border p-2.5 text-[11px] ${
                        f.severity === 'CONFLICT'
                          ? 'bg-rose-50 border-rose-200 text-rose-900'
                          : f.severity === 'WARNING'
                            ? 'bg-amber-50 border-amber-200 text-amber-900'
                            : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      }`}
                    >
                      <div className="font-bold">
                        [{f.severity}] {locale === 'en' ? f.dimensionEn : f.dimensionZh}
                      </div>
                      <p className="mt-0.5 leading-snug">
                        {locale === 'en' ? f.detailEn : f.detailZh}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(loadedToast || savedToast) && (
              <div className="text-xs font-semibold text-emerald-800 bg-white/90 border border-emerald-200 rounded-lg px-3 py-2">
                {loadedToast ? copy.loadedWorkspaceToast : copy.savedHistoryToast}
              </div>
            )}

            {/* Lead 6-KPI Dry-Lab Telemetry Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              <div className="bg-white/90 border border-slate-200 rounded-lg p-3">
                <div className="text-[10px] text-slate-500">MPO Composite</div>
                <div className="text-lg font-bold font-mono tabular-nums text-slate-900">
                  {displayedLead.evaluation.compositeScore.toFixed(1)}
                </div>
              </div>
              <div className="bg-white/90 border border-slate-200 rounded-lg p-3">
                <div className="text-[10px] text-slate-500">Docking ΔG / AF3 ipTM</div>
                <div className="text-base font-bold font-mono tabular-nums text-indigo-700">
                  {displayedLead.dockingAffinityKcal.toFixed(1)} · {displayedLead.af3IpTm.toFixed(2)}
                </div>
              </div>
              <div className="bg-white/90 border border-slate-200 rounded-lg p-3">
                <div className="text-[10px] text-slate-500">FIH QD Dose / TI</div>
                <div className="text-base font-bold font-mono tabular-nums text-slate-900">
                  {displayedLead.humanDose.predictedDailyDoseQdMg} mg ·{' '}
                  {displayedLead.humanDose.therapeuticIndexFold}×
                </div>
              </div>
              <div className="bg-white/90 border border-slate-200 rounded-lg p-3">
                <div className="text-[10px] text-slate-500">LogD7.4 / pH 7.4</div>
                <div className="text-base font-bold font-mono tabular-nums text-teal-700">
                  {displayedLead.pka.logD74.toFixed(2)} ({displayedLead.pka.ionClass})
                </div>
              </div>
              <div className="bg-white/90 border border-slate-200 rounded-lg p-3">
                <div className="text-[10px] text-slate-500 flex items-center justify-between gap-1">
                  <span>TPP / FTO</span>
                  <span className="px-1 rounded bg-amber-100 text-amber-900 text-[9px] font-bold">
                    {locale === 'en' ? 'Non-Patent' : '非专利结论'}
                  </span>
                </div>
                <div className="text-base font-bold font-mono tabular-nums text-slate-900">
                  {displayedLead.tppPassedGates}/{displayedLead.tppTotalGates} ·{' '}
                  {displayedLead.novelty.noveltyScorePct}%
                </div>
              </div>
              <div className="bg-white/90 border border-slate-200 rounded-lg p-3">
                {(() => {
                  const rating =
                    displayedLead.safetyStarRating ??
                    computeSafetyStarRating(displayedLead.offTarget);
                  return (
                    <>
                      <div className="text-[10px] text-slate-500 flex items-center justify-between">
                        <span>SafetyScreen-8</span>
                        <span className="text-amber-500 tracking-tighter">
                          {'★'.repeat(rating.stars)}
                          {'☆'.repeat(5 - rating.stars)}
                        </span>
                      </div>
                      <div
                        className={`text-base font-bold font-mono tabular-nums ${
                          rating.highAlertWarning ? 'text-rose-700' : 'text-emerald-700'
                        }`}
                      >
                        {displayedLead.offTarget.cleanTargetsCount}/8 Clean · {rating.alertCount} ALERT
                      </div>
                    </>
                  );
                })()}
              </div>
            </div>

            {/* Quick Section Jump TOC for Long Dry-Lab Dossier */}
            <div
              data-testid="discovery-stage-toc"
              className="flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-slate-200/80 text-[11px]"
            >
              <span className="font-semibold text-slate-500 mr-1">{v116Focus.jumpTocLabel}:</span>
              {[
                { id: 'sec-disc-evolution', label: 'AI Lead Evolution' },
                { id: 'sec-fto-scanner', label: 'PubChem FTO' },
                { id: 'sec-disc-preind', label: 'Pre-IND & Trials' },
                { id: 'sec-poppk-phase1', label: v116Focus.tocPopPk },
                { id: 'sec-disc-resistance', label: v116Focus.tocResistance },
                { id: 'sec-disc-bcs', label: v116Focus.tocBcs },
                { id: 'sec-process-rfq', label: v116Focus.tocProcessRfq },
                { id: 'sec-ontarget-safety', label: 'On-Target Safety' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    document.getElementById(item.id)?.scrollIntoView({
                      behavior: 'smooth',
                      block: 'start',
                    })
                  }
                  className="px-2 py-0.5 rounded bg-white/90 hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-200 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </section>

          {/* Stage 4: Automated Lead Optimization Before -> After Delta */}
          <section
            data-testid="auto-optimization-card"
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-teal-700" />
                <h3 className="text-sm font-bold text-slate-900">{copy.autoOptTitle}</h3>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-md border text-xs font-semibold ${
                  dossier.autoOptimization.improved
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-slate-100 text-slate-700 border-slate-200'
                }`}
              >
                {dossier.autoOptimization.improved
                  ? `${copy.autoOptImproved} (+${dossier.autoOptimization.scoreDelta.toFixed(1)} pts)`
                  : copy.autoOptMaintained}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-1">
                <div className="text-[11px] font-semibold text-slate-500">Parent De Novo #1</div>
                <div className="font-bold text-slate-900">{dossier.autoOptimization.parentName}</div>
                <div className="font-mono text-[11px] text-slate-500 break-all">
                  {dossier.autoOptimization.parentSmiles}
                </div>
                <div className="flex flex-wrap gap-3 pt-1 font-mono text-slate-700">
                  <span>MPO: {dossier.autoOptimization.parentScore.toFixed(1)}</span>
                  <span>LogS: {dossier.autoOptimization.parentLogS.toFixed(2)}</span>
                  <span>FIH QD: {dossier.autoOptimization.parentFihMg} mg</span>
                </div>
              </div>

              <div className="bg-teal-50/50 border border-teal-200 rounded-lg p-3.5 space-y-1">
                <div className="text-[11px] font-semibold text-teal-700">
                  Auto-Optimized ({dossier.autoOptimization.strategy})
                </div>
                <div className="font-bold text-slate-900">
                  {dossier.autoOptimization.optimizedName}
                </div>
                <div className="font-mono text-[11px] text-slate-600 break-all">
                  {dossier.autoOptimization.optimizedSmiles}
                </div>
                <div className="flex flex-wrap gap-3 pt-1 font-mono font-semibold text-teal-900">
                  <span>MPO: {dossier.autoOptimization.optimizedScore.toFixed(1)}</span>
                  <span>LogS: {dossier.autoOptimization.optimizedLogS.toFixed(2)}</span>
                  <span>FIH QD: {dossier.autoOptimization.optimizedFihMg} mg</span>
                </div>
              </div>
            </div>
          </section>

          {/* Ranked De Novo Dry-Lab Comparison Table with v1.31.0 (#16) Safety-First Sort Toggle */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-bold text-slate-900 flex items-center gap-2">
                <span>
                  {locale === 'en'
                    ? 'Candidate Ranking & SafetyScreen-8 Comparison'
                    : '候选分子综合排序与 SafetyScreen-8 脱靶安全星级对比'}
                </span>
                <span className="text-[10px] font-normal text-slate-500">
                  {locale === 'en'
                    ? '(Default applies off-target ALERT tie-breaker)'
                    : '（默认排序已启用脱靶 ALERT 惩罚与同分决胜规则）'}
                </span>
              </div>
              <div
                data-testid="safety-first-sort-toggle"
                className="inline-flex items-center rounded-lg bg-white p-0.5 border border-slate-300 text-[11px]"
              >
                <button
                  type="button"
                  data-testid="sort-mode-balanced-btn"
                  onClick={() => setRankingMode('balanced_mpo')}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                    rankingMode === 'balanced_mpo'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {locale === 'en' ? 'Balanced MPO' : '综合 MPO（含安全决胜）'}
                </button>
                <button
                  type="button"
                  data-testid="sort-mode-safety-first-btn"
                  onClick={() => {
                    setRankingMode('safety_first');
                    const reordered = rankDryLabSummaries(dossier.rankedCandidates, 'safety_first');
                    if (reordered[0]) setInspectedMoleculeId(reordered[0].evaluation.moleculeId);
                  }}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                    rankingMode === 'safety_first'
                      ? 'bg-emerald-700 text-white'
                      : 'text-slate-600 hover:text-emerald-800'
                  }`}
                >
                  {locale === 'en' ? 'Safety-First (Clinical Priority)' : '安全性优先排序（临床首选）'}
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                    <th className="py-2.5 px-3">#</th>
                    <th className="py-2.5 px-3">De Novo Candidate</th>
                    <th className="py-2.5 px-3 text-right">MPO</th>
                    <th className="py-2.5 px-3 text-right">Docking ΔG</th>
                    <th className="py-2.5 px-3 text-right">LogD7.4</th>
                    <th className="py-2.5 px-3 text-right">FIH QD (mg)</th>
                    <th className="py-2.5 px-3 text-right">FTO (非专利)</th>
                    <th className="py-2.5 px-3 text-center">SafetyScreen-8 ★</th>
                    <th className="py-2.5 px-3 text-center">TPP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {displayedCandidates.map((item, idx) => {
                    const isActive = item.evaluation.moleculeId === inspectedSummary.evaluation.moleculeId;
                    const rating =
                      item.safetyStarRating ?? computeSafetyStarRating(item.offTarget);
                    return (
                      <tr
                        key={item.evaluation.moleculeId}
                        data-testid={`ranked-candidate-row-${idx}`}
                        onClick={() => setInspectedMoleculeId(item.evaluation.moleculeId)}
                        className={`cursor-pointer transition-colors ${
                          isActive ? 'bg-teal-50/60' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-2.5 px-3 font-mono font-bold text-slate-700">#{idx + 1}</td>
                        <td className="py-2.5 px-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-slate-900">{item.evaluation.name}</span>
                            {rating.highAlertWarning && (
                              <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-300 text-[9.5px] font-bold">
                                ⚠ {rating.alertCount}/8 ALERT
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-500">{item.scaffoldClass}</div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 tabular-nums">
                          {item.evaluation.compositeScore.toFixed(1)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-indigo-700 tabular-nums">
                          {item.dockingAffinityKcal.toFixed(1)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-slate-700 tabular-nums">
                          {item.pka.logD74.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-slate-900 tabular-nums">
                          {item.humanDose.predictedDailyDoseQdMg}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                          {item.novelty.noveltyScorePct}%
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono">
                          <div className="text-amber-500 text-[11px] leading-none">
                            {'★'.repeat(rating.stars)}
                            {'☆'.repeat(5 - rating.stars)}
                          </div>
                          <div
                            className={`text-[10px] font-semibold mt-0.5 ${
                              rating.highAlertWarning ? 'text-rose-700' : 'text-emerald-700'
                            }`}
                          >
                            {item.offTarget.cleanTargetsCount}/8 ({rating.alertCount} ALERT)
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono font-semibold">
                          {item.tppPassedGates}/{item.tppTotalGates}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* v1.31.0 (#6): Ranking Consistency & Inversion Panel directly inside Discovery Autopilot */}
          <RankingConsistencyPanel
            evaluations={displayedCandidates.map((c) => c.evaluation)}
            targetSymbol={dossier.target.symbol}
            selectedMoleculeId={inspectedSummary.evaluation.moleculeId}
            onSelectMolecule={(molId) => setInspectedMoleculeId(molId)}
          />

          {/* Deep SafetyScreen-8 + Retrosynthetic Route Card for Inspected Candidate */}
          <OffTargetSynthesisCard
            evaluation={inspectedSummary.evaluation}
            moleculeDisplayName={inspectedSummary.evaluation.name}
            precomputedOffTarget={inspectedSummary.offTarget}
            precomputedSynthesis={inspectedSummary.synthesis}
          />

          {/* v1.14.0: Defect-Driven Multi-Round AI Lead Evolution (R0 -> R3) */}
          <div id="sec-disc-evolution" className="scroll-mt-20">
            <LeadEvolutionPanel
              target={dossier.target}
              lead={dossier.lead}
              modality={modality}
              evolution={evolution}
              onEvolutionComplete={setEvolution}
              onAdoptEvolvedLead={handleAdoptEvolvedLead}
            />
          </div>

          {/* v1.29.0 + v1.30.0: Reproducibility Manifest, Confidence Badges & Standardized {Date}_{Target}_{Stage} Export */}
          <ReproducibilityTrustBar
            target={dossier.target}
            evaluations={dossier.rankedCandidates.map((c) => c.evaluation)}
            stageSlug="Stage5_Autopilot"
            stageDisplayLabel={`AI Discovery Autopilot (${dossier.verdict})`}
            titleForExport={`${dossier.target.symbol} — AI 新药发现结题报告 (${dossier.verdict})`}
            af3IpTm={inspectedSummary.af3IpTm}
            dockingDeltaG={inspectedSummary.dockingAffinityKcal}
            wetLabPlan={wetLabDesignPlan}
            tppRuleProfile={
              activeTppProfile
                ? {
                    id: activeTppProfile.id,
                    name: locale === 'en' ? activeTppProfile.nameEn : activeTppProfile.nameZh,
                    version: activeTppProfile.version,
                  }
                : undefined
            }
            onOpenPdfPrint={() => setDiscDossierOpen(true)}
          />

          {/* v1.29.0 + v1.30.0: Post-GO Wet-Lab Closure Experiment Design Card + 1-Click ELN Batch Creation */}
          {wetLabDesignPlan && (
            <section
              data-testid="wetlab-closure-design-card"
              className="bg-white border border-emerald-200 rounded-xl p-5 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-emerald-100 pb-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <FlaskConical className="w-4 h-4 text-emerald-700" />
                    <h3 className="text-sm font-bold text-slate-900">
                      {locale === 'en'
                        ? `Wet-Lab Closure Experiment Design Card — ${wetLabDesignPlan.moleculeName}`
                        : `湿实验闭环验证设计建议卡（结题 ${dossier.verdict} 落地执行）`}
                    </h3>
                  </div>
                  <p className="text-xs text-slate-600">
                    {locale === 'en'
                      ? wetLabDesignPlan.synthesisSummaryEn
                      : wetLabDesignPlan.synthesisSummaryZh}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] shrink-0">
                  <span className="px-2 py-1 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">
                    ~{wetLabDesignPlan.estimatedTimelineWeeks} {locale === 'en' ? 'wks' : '周'}
                  </span>
                  <span className="px-2 py-1 rounded bg-slate-100 border border-slate-200 text-slate-800 font-semibold">
                    {wetLabDesignPlan.estimatedBudgetUsd}
                  </span>
                  {onCreateElnBatch && (
                    <button
                      type="button"
                      data-testid="wetlab-create-eln-btn"
                      onClick={() => {
                        const batch = createElnBatchFromWetLabPlan(
                          wetLabDesignPlan,
                          dossier.lead.evaluation.smiles,
                          dossier.lead.evaluation.moleculeId,
                          elnBatches
                        );
                        onCreateElnBatch(batch);
                        setCreatedElnBatchId(batch.batchId);
                      }}
                      className="h-7 px-2.5 rounded bg-emerald-700 hover:bg-emerald-800 text-white font-sans font-semibold text-xs inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <span>
                        {createdElnBatchId
                          ? locale === 'en'
                            ? `ELN Created (${createdElnBatchId})`
                            : `已立项 ELN (${createdElnBatchId})`
                          : locale === 'en'
                            ? 'Create ELN Batch'
                            : '一键立项至 ELN 台账'}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2">
                  <div className="font-bold text-slate-900">
                    {locale === 'en' ? '1. First-50mg Synthesis Route' : '① 首合成 50 mg 路线步骤'}
                  </div>
                  <ol className="list-decimal pl-4 space-y-1 text-[11px] text-slate-700">
                    {wetLabDesignPlan.synthesisSteps.map((st, i) => (
                      <li key={i}>{st}</li>
                    ))}
                  </ol>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2">
                  <div className="font-bold text-slate-900">
                    {locale === 'en' ? '2. Critical Tier-1 Validation Assays' : '② 关键验证实验与 Go 门控'}
                  </div>
                  <ul className="space-y-2 text-[11px]">
                    {wetLabDesignPlan.criticalAssays.map((assay, i) => (
                      <li key={i} className="bg-white border border-slate-200/80 rounded p-2 space-y-0.5">
                        <div className="font-semibold text-slate-900">
                          {locale === 'en' ? assay.nameEn : assay.nameZh}
                        </div>
                        <div className="text-slate-600">
                          {locale === 'en' ? assay.protocolEn : assay.protocolZh}
                        </div>
                        <div className="font-mono text-[10px] text-emerald-700 font-semibold">
                          Go Gate: {assay.goCriterion}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2.5">
                  <div className="font-bold text-slate-900">
                    {locale === 'en' ? '3. Positive & Negative Controls' : '③ 阳性 / 阴性对照设计（阴阳对照）'}
                  </div>
                  <div className="bg-emerald-50/70 border border-emerald-200 rounded p-2.5 space-y-1">
                    <div className="text-[10px] font-bold uppercase text-emerald-800">
                      {locale === 'en' ? 'Positive Control' : '阳性对照 (Positive Control)'}
                    </div>
                    <div className="font-semibold text-slate-900 text-[11px]">
                      {wetLabDesignPlan.positiveControl.name}
                    </div>
                    <div className="text-[11px] text-slate-700">
                      {locale === 'en'
                        ? wetLabDesignPlan.positiveControl.roleEn
                        : wetLabDesignPlan.positiveControl.roleZh}
                    </div>
                  </div>
                  <div className="bg-rose-50/70 border border-rose-200 rounded p-2.5 space-y-1">
                    <div className="text-[10px] font-bold uppercase text-rose-800">
                      {locale === 'en' ? 'Negative / Failure Control' : '阴性 / 反面标杆对照 (Negative Control)'}
                    </div>
                    <div className="font-semibold text-slate-900 text-[11px]">
                      {wetLabDesignPlan.negativeControl.name}
                    </div>
                    <div className="text-[11px] text-slate-700">
                      {locale === 'en'
                        ? wetLabDesignPlan.negativeControl.roleEn
                        : wetLabDesignPlan.negativeControl.roleZh}
                    </div>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* v1.16.0: Live PubChem FTO Collision Scanner & De-Collision Scaffold Hop */}
          {isDisciplineVisible(roleFocus, 'cmc') && (
            <FtoPatentScannerCard
              smiles={inspectedSummary.evaluation.smiles}
              moleculeName={inspectedSummary.evaluation.name}
              target={dossier.target}
              onApplyHop={handleAdoptEvolvedLead}
              onPinMolecule={onPinMolecule}
            />
          )}

          {/* v1.29.0: Summary / Full Expert Lazy Disclosure for 18 Secondary CMC/DMPK/Commercial Modules (prevents >165K DOM snapshot bloat) */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-700">
              <strong className="font-semibold text-slate-900">
                {showDeepExpertModules
                  ? locale === 'en'
                    ? 'Full Expert Dossier Expanded (18 Modules)'
                    : '完整专研档案已展开（18 个深度 CMC / DMPK / 临床与商业化模块）'
                  : locale === 'en'
                    ? 'Summary Mode Active — 18 deep translational modules (PBPK, DDI, CMC, ClinicalTrials, Commercial) collapsed to keep page snapshot lightweight.'
                    : '摘要轻量模式已开启：已按需折叠 18 个深度专研模块（PBPK / DDI / 盐型 CMC / 临床与商业化），显著压缩快照体积并提升流畅度。'}
              </strong>
            </div>
            <button
              type="button"
              data-testid="discovery-toggle-deep-modules-btn"
              onClick={() => setShowDeepExpertModules((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              {showDeepExpertModules ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" />
                  <span>{locale === 'en' ? 'Collapse to Summary' : '收起至摘要模式'}</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" />
                  <span>{locale === 'en' ? 'Expand 18 Deep Modules' : '展开全部 18 个深度模块'}</span>
                </>
              )}
            </button>
          </div>

          {showDeepExpertModules && (
            <div className="space-y-5">
          {/* v1.14.0: Live ClinicalTrials.gov v2 Pipeline Intelligence & Pre-IND / Markush Dossier */}
          {isDisciplineVisible(roleFocus, 'clinical') && (
            <div id="sec-disc-preind" className="scroll-mt-20">
              <ClinicalTrialsPreIndCard
                key={dossier.target.targetId}
                target={dossier.target}
                diseaseQuery={diseaseQuery}
                dossier={dossier}
                evolution={evolution}
              />
            </div>
          )}

          {/* v1.16.0: Phase I Dose Escalation (BOIN / 3+3) & PopPK Monte Carlo Simulator */}
          {isDisciplineVisible(roleFocus, 'clinical') && (
            <PopPkPhase1Card
              candidate={inspectedSummary.evaluation}
              target={dossier.target}
            />
          )}

          {/* v1.20.0: Multi-Organ PBPK Tissue Partitioning & CNS-MPO Lab */}
          {isDisciplineVisible(roleFocus, 'dmpk') && (
            <PbpkTissueCnsCard
              sectionId="sec-disc-pbpk"
              evaluation={inspectedSummary.evaluation}
              target={dossier.target}
            />
          )}

          {/* v1.15.0: Clinical Resistance Mutation & Paralog Isoform Selectivity Lab */}
          {isDisciplineVisible(roleFocus, 'dmpk') && (
            <div id="sec-disc-resistance" className="scroll-mt-20">
              <ResistanceAndParalogLabCard
                candidate={inspectedSummary.evaluation}
                target={dossier.target}
              />
            </div>
          )}

          {/* v1.15.0: BCS Biopharmaceutics & CMC Formulation Strategy Advisor */}
          {isDisciplineVisible(roleFocus, 'cmc') && (
            <div id="sec-disc-bcs" className="scroll-mt-20">
              <BcsFormulationCard
                candidate={inspectedSummary.evaluation}
                target={dossier.target}
              />
            </div>
          )}

          {/* v1.16.0: Process Chemistry Scale-Up Route, PMI Green Metrics & CRO Synthesis RFQ */}
          {isDisciplineVisible(roleFocus, 'cmc') && (
            <ProcessChemRfqCard
              smiles={inspectedSummary.evaluation.smiles}
              moleculeName={inspectedSummary.evaluation.name}
              targetSymbol={dossier.target.symbol}
            />
          )}

          {/* v1.17.0: IND-Enabling 28-Day GLP Toxicology, Critical-Path Gantt & Budget Planner */}
          {isDisciplineVisible(roleFocus, 'clinical') && (
            <IndGlpToxGanttCard
              candidate={inspectedSummary.evaluation}
              target={dossier.target}
            />
          )}

          {/* v1.17.0: Stereochemistry Audit, Chiral Switch & Atropisomer Lab */}
          {isDisciplineVisible(roleFocus, 'cmc') && (
            <StereochemistryLabCard
              smiles={inspectedSummary.evaluation.smiles}
              moleculeName={inspectedSummary.evaluation.name}
              target={dossier.target}
            />
          )}

          {/* v1.18.0: On-Target Safety, Organ Expression Atlas & Human Genetic Evidence */}
          {isDisciplineVisible(roleFocus, 'dmpk') && (
            <div id="sec-disc-ontarget" className="scroll-mt-24">
              <OnTargetSafetyCard target={dossier.target} />
            </div>
          )}

          {/* v1.19.0: Clinical DDI & Transporter Risk Simulator */}
          {isDisciplineVisible(roleFocus, 'dmpk') && (
            <ClinicalDdiLabCard
              sectionId="sec-disc-ddi"
              evaluation={inspectedSummary.evaluation}
              target={dossier.target}
            />
          )}

          {/* v1.20.0: Reactive Metabolite (GSH Trapping) & Idiosyncratic DILI (DILI-Sim / BSEP) */}
          {isDisciplineVisible(roleFocus, 'dmpk') && (
            <ReactiveMetaboliteDiliCard
              sectionId="sec-disc-dili"
              evaluation={inspectedSummary.evaluation}
              target={dossier.target}
            />
          )}

          {/* v1.19.0: CMC Salt/Co-Crystal, FaSSIF Food Effect & ICH Q1A Forced Degradation */}
          {isDisciplineVisible(roleFocus, 'cmc') && (
            <SaltFormulationDegradationCard
              sectionId="sec-disc-salt"
              evaluation={inspectedSummary.evaluation}
              target={dossier.target}
            />
          )}

          {/* v1.20.0: ICH M7 Mutagenic Impurity & Nitrosamine (NDSRI / CPCA) Compliance Lab */}
          {isDisciplineVisible(roleFocus, 'cmc') && (
            <IchM7NitrosamineCard
              sectionId="sec-disc-m7"
              evaluation={inspectedSummary.evaluation}
              target={dossier.target}
            />
          )}

          {/* v1.22.0: Next-Gen Modality Lab (bRo5 PROTAC & ADC Payload) */}
          {isDisciplineVisible(roleFocus, 'medchem') && (
            <ModalityDesignLabCard
              sectionId="sec-disc-modality"
              evaluation={inspectedSummary.evaluation}
              target={dossier.target}
            />
          )}

          {/* v1.23.0: 3D Conformational Strain Energy, IMHB & Chameleonic Permeability Lab */}
          {isDisciplineVisible(roleFocus, 'medchem') && (
            <ConformationImhbCard
              sectionId="sec-disc-conformation"
              evaluation={inspectedSummary.evaluation}
            />
          )}

          {/* v1.22.0: Multi-Dose Steady-State PK Simulator */}
          {isDisciplineVisible(roleFocus, 'dmpk') && (
            <SteadyStatePkCard
              sectionId="sec-disc-steady-pk"
              evaluation={inspectedSummary.evaluation}
              target={dossier.target}
            />
          )}

          {/* v1.21.0: ICH S10 Phototoxicity & ICH S5 Reproductive/EFD Safety Lab */}
          {isDisciplineVisible(roleFocus, 'dmpk') && (
            <IchS10S5SafetyCard
              sectionId="sec-disc-s10s5"
              evaluation={inspectedSummary.evaluation}
              target={dossier.target}
            />
          )}

          {/* v1.21.0: Clinical Pharmacology Food Effect & Special Populations Dosing Lab */}
          {isDisciplineVisible(roleFocus, 'clinical') && (
            <FoodEffectSpecialPopCard
              sectionId="sec-disc-food"
              evaluation={inspectedSummary.evaluation}
              target={dossier.target}
            />
          )}

          {/* v1.21.0: Companion Diagnostics (CDx) & Patient Stratification Screening Funnel */}
          {isDisciplineVisible(roleFocus, 'clinical') && (
            <CdxScreeningFunnelCard
              sectionId="sec-disc-cdx"
              evaluation={inspectedSummary.evaluation}
              target={dossier.target}
            />
          )}

          {/* v1.23.0: Virtual Patient Cohort Clinical Efficacy Waterfall & Survival Simulator */}
          {isDisciplineVisible(roleFocus, 'clinical') && (
            <ClinicalEfficacyWaterfallCard
              sectionId="sec-disc-efficacy"
              evaluation={inspectedSummary.evaluation}
              target={dossier.target}
            />
          )}

          {/* v1.22.0: Global Competitive Landscape & FDA/NMPA/EMA Accelerated Pathways */}
          {isDisciplineVisible(roleFocus, 'clinical') && (
            <GlobalRegulatoryCard
              sectionId="sec-disc-global-reg"
              evaluation={inspectedSummary.evaluation}
              target={dossier.target}
            />
          )}

          {/* v1.23.0: Global Market Access, Net Pricing & 10-Year Peak Sales / LoE Model */}
          {isDisciplineVisible(roleFocus, 'clinical') && (
            <CommercialAccessCard
              sectionId="sec-disc-commercial"
              evaluation={inspectedSummary.evaluation}
              target={dossier.target}
            />
          )}

          {/* v1.19.0: Phase II PoC Sample Size, Biomarker Stratification & PoS / eNPV */}
          {isDisciplineVisible(roleFocus, 'clinical') && (
            <Phase2TrialPosEnpvCard
              sectionId="sec-disc-phase2"
              evaluation={inspectedSummary.evaluation}
              target={dossier.target}
            />
          )}

          <PrintableDossierModal
            isOpen={discDossierOpen}
            onClose={() => setDiscDossierOpen(false)}
            evaluation={inspectedSummary.evaluation}
            target={dossier.target}
            researchGoal={diseaseQuery}
          />

            </div>
          )}

          {onPromoteToPipeline && (() => {
            const promotionPreview = resolvePipelinePromotionPayload({
              dossier,
              inspectedSummary,
              diseaseQuery,
              evolution,
              adoptedEvolution,
              forceBaseline: promoteBaselineOverride,
            });
            const hasEvolvedOption = Boolean(
              evolution && (adoptedEvolution?.round || evolution.bestSnapshot.round > 0)
            );
            return (
              <div
                data-testid="discovery-promote-bar"
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-3"
              >
                <div className="space-y-0.5 text-xs">
                  <div className="flex flex-wrap items-center gap-2 font-semibold text-emerald-950">
                    <span>
                      {locale === 'en' ? 'Ready to Promote:' : '待推入管线分子：'}
                    </span>
                    <span
                      data-testid="promote-target-molecule-name"
                      className="font-mono text-emerald-800 bg-white border border-emerald-200 rounded px-2 py-0.5"
                    >
                      {promotionPreview.moleculeName}
                    </span>
                    <span className="font-mono text-[11px] text-slate-600">
                      MPO {promotionPreview.mpoScore.toFixed(1)} · FIH {promotionPreview.fihDoseMg}mg · BCS {promotionPreview.bcsClass}
                    </span>
                  </div>
                  <p className="text-[11px] text-emerald-900/80">
                    {promotionPreview.isEvolved
                      ? locale === 'en'
                        ? 'Evolution lineage & R0→Rk deltas will be automatically recorded into the pipeline review note; Discovery Stage 1–5 stays preserved.'
                        : '已自动锁定进化分子并附带 R0→Rk 进化增益至评审备注；推入管线后本页 Stage 1–5 进度与结果保持不重置。'
                      : locale === 'en'
                        ? 'Promoting current lead molecule into Cloud R&D Pipeline; Discovery Stage 1–5 stays preserved.'
                        : '将当前头号分子推入云端研发管线；推入后本页 Stage 1–5 进度与评估结果保持不重置。'}
                  </p>
                  {lastPromotedNotice && (
                    <div
                      data-testid="promote-success-toast"
                      className="text-[11px] font-semibold text-emerald-700"
                    >
                      ✓ {lastPromotedNotice}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {hasEvolvedOption && (
                    <button
                      type="button"
                      data-testid="toggle-promote-source-btn"
                      onClick={() => setPromoteBaselineOverride((v) => !v)}
                      className="h-9 px-3 rounded-lg text-xs font-medium border border-emerald-300 bg-white hover:bg-emerald-50 text-emerald-900 transition-colors cursor-pointer"
                    >
                      {promoteBaselineOverride
                        ? locale === 'en'
                          ? 'Switch to Evolved Best'
                          : '改推进化最优分子'
                        : locale === 'en'
                          ? 'Use R0 Baseline Instead'
                          : '改推 R0 基线'}
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="discovery-promote-pipeline-btn"
                    onClick={() => {
                      const payload = resolvePipelinePromotionPayload({
                        dossier,
                        inspectedSummary,
                        diseaseQuery,
                        evolution,
                        adoptedEvolution,
                        forceBaseline: promoteBaselineOverride,
                      });
                      setLastPromotedNotice(
                        locale === 'en'
                          ? `Promoted ${payload.moleculeName} to pipeline.`
                          : `已成功推入管线：${payload.moleculeName}`
                      );
                      void onPromoteToPipeline({
                        programName: payload.programName,
                        targetSymbol: payload.targetSymbol,
                        moleculeName: payload.moleculeName,
                        smiles: payload.smiles,
                        mpoScore: payload.mpoScore,
                        fihDoseMg: payload.fihDoseMg,
                        logD74: payload.logD74,
                        bcsClass: payload.bcsClass,
                        reviewNote: payload.reviewNote,
                      });
                    }}
                    className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white transition-colors cursor-pointer"
                  >
                    <Rocket className="w-3.5 h-3.5" />
                    <span>
                      {promotionPreview.isEvolved
                        ? locale === 'en'
                          ? `Promote Evolved R${promotionPreview.promotedRound} to Pipeline`
                          : `推入进化 R${promotionPreview.promotedRound} 至云端管线`
                        : locale === 'en'
                          ? 'Promote to Cloud R&D Pipeline'
                          : '推入云端研发管线 (Hit → Lead → Pre-IND)'}
                    </span>
                  </button>
                </div>
              </div>
            );
          })()}

          {/* Executive 3-Column Strengths / Risks / Wet-Lab Plan */}
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="bg-white border border-emerald-200 rounded-xl p-4 space-y-2">
              <div className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>{copy.strengthsTitle}</span>
              </div>
              <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
                {dossier.keyStrengths.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>

            <div className="bg-white border border-amber-200 rounded-xl p-4 space-y-2">
              <div className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                <span>{copy.risksTitle}</span>
              </div>
              <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
                {dossier.keyRisks.length === 0 ? (
                  <li>No critical dry-lab liabilities identified at triage stage.</li>
                ) : (
                  dossier.keyRisks.map((r, i) => <li key={i}>{r}</li>)
                )}
              </ul>
            </div>

            <div className="bg-white border border-indigo-200 rounded-xl p-4 space-y-2">
              <div className="text-xs font-bold text-indigo-900 flex items-center gap-1.5">
                <FlaskConical className="w-4 h-4 text-indigo-600" />
                <span>{copy.wetLabPlanTitle}</span>
              </div>
              <ol className="space-y-1.5 text-xs text-slate-700 list-decimal pl-4">
                {dossier.recommendedWetLabAssays.map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
              </ol>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
