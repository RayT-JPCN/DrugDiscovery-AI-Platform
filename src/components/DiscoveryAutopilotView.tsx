import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  Atom,
  CheckCircle2,
  Compass,
  Dna,
  FileCheck2,
  FlaskConical,
  Loader2,
  Pin,
  Play,
  Presentation,
  Rocket,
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
import { SectionTocNavigator, type TocSectionItem } from './SectionTocNavigator';
import {
  isDisciplineVisible,
  ROLE_FOCUS_STORAGE_KEY,
  type RoleFocusPreset,
} from '../scientific/v120Engine';
import {
  CURATED_DISEASE_PRESETS,
  runAutomatedDryLabAutopilot,
  targetCandidateToProteinTarget,
  validateDeNovoCandidates,
  type DeNovoValidatedCandidate,
  type DiscoveredTargetCandidate,
  type DiscoveryModality,
  type ExecutiveDryLabDossier,
} from '../scientific/discoveryEngine';
import type { MultiRoundEvolutionResult } from '../scientific/v114Engine';
import { evaluateBcsAndFormulation, type BcsClass } from '../scientific/v115Engine';
import type { CandidateEvaluation, CandidateInputItem, ProteinTarget } from '../scientific/types';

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
  modelName?: string | null;
  aiNotice?: string | null;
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
}) => {
  const { locale } = useI18n();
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
  const [inspectedMoleculeId, setInspectedMoleculeId] = useState<string | null>(null);

  const [loadedToast, setLoadedToast] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  const selectedTarget = useMemo(
    () => targets.find((t) => t.targetId === selectedTargetId) ?? targets[0] ?? null,
    [targets, selectedTargetId]
  );

  const inspectedSummary = useMemo(() => {
    if (!dossier) return null;
    return (
      dossier.rankedCandidates.find((c) => c.evaluation.moleculeId === inspectedMoleculeId) ??
      dossier.lead
    );
  }, [dossier, inspectedMoleculeId]);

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
      }),
    });
    const data = (await resp.json()) as DeNovoApiResponse;
    if (!resp.ok || !Array.isArray(data.candidates) || data.candidates.length === 0) {
      throw new Error(data.error || 'De novo generation failed');
    }
    if (data.sourceMode === 'gemini-live') {
      setSourceBadgeMode('gemini-live');
    }
    if (data.aiNotice) {
      setAiNotice(data.aiNotice);
    }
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
    setInspectedMoleculeId(result.lead.evaluation.moleculeId);
    return result;
  };

  const handleAdoptEvolvedLead = (evolvedName: string, evolvedSmiles: string) => {
    if (!selectedTarget) return;
    const validated = validateDeNovoCandidates([
      {
        name: evolvedName,
        smiles: evolvedSmiles,
        designRationale: 'Adopted from Multi-Round AI Lead Evolution (R1-R3)',
        mechanismHypothesis: 'Liability-remediated optimized lead',
        scaffoldClass: 'Evolved Lead Series',
      },
    ]);
    if (validated.length === 0) return;
    const merged = [
      validated[0],
      ...deNovoCandidates.filter((c) => c.canonicalSmiles !== validated[0].canonicalSmiles),
    ].slice(0, 8);
    setDeNovoCandidates(merged);
    const proteinTarget = targetCandidateToProteinTarget(selectedTarget);
    const updatedDossier = runAutomatedDryLabAutopilot(proteinTarget, merged, modality);
    setDossier(updatedDossier);
    setInspectedMoleculeId(updatedDossier.lead.evaluation.moleculeId);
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

          {sourceBadgeMode && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-[11px] font-medium text-teal-300 shrink-0">
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {sourceBadgeMode === 'gemini-live' ? copy.sourceAiBadge : copy.sourceLiveDbBadge}
              </span>
            </div>
          )}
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
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 border border-slate-600 text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              <Target className="w-3.5 h-3.5 text-teal-300" />
              <span className="truncate">{copy.discoverTargetsBtn}</span>
            </button>
          </div>
        </div>

        {/* Primary 1-Click End-to-End Dry-Lab Autopilot CTA */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <button
            type="button"
            data-testid="run-full-autopilot-btn"
            disabled={isBusy}
            onClick={() => void handleRunFullAutopilot()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-teal-500 hover:bg-teal-400 disabled:opacity-60 text-slate-950 text-sm font-bold transition-colors cursor-pointer shadow-sm"
          >
            {isBusy ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Play className="w-4 h-4 fill-current" />
            )}
            <span>{isBusy ? copy.runningAutopilot : copy.runFullAutopilotBtn}</span>
          </button>

          {aiNotice && (
            <p className="text-[11px] text-amber-300/90 max-w-xl">{aiNotice}</p>
          )}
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

            {selectedTarget && (
              <button
                type="button"
                data-testid="generate-denovo-btn"
                disabled={isBusy}
                onClick={() => void handleGenerateDeNovoOnly()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <Atom className="w-3.5 h-3.5 text-teal-300" />
                <span>
                  {copy.generateDeNovoBtn} ({selectedTarget.symbol})
                </span>
              </button>
            )}
          </div>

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

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {deNovoCandidates.map((cand, idx) => {
              const parsedMol = analyzeMolecule(cand.smiles, { name: cand.name });
              return (
                <div
                  key={cand.canonicalSmiles}
                  data-testid={`denovo-card-${idx}`}
                  className="border border-slate-200 rounded-xl p-4 bg-slate-50/40 space-y-3"
                >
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

                    <span
                      className={`shrink-0 px-2 py-0.5 rounded border text-[11px] font-semibold ${ftoClass(
                        cand.novelty.ftoStatus
                      )}`}
                    >
                      {copy.noveltyLabel} {cand.novelty.noveltyScorePct}% ·{' '}
                      {ftoLabel(cand.novelty.ftoStatus)}
                    </span>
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
                      <div className="text-[11px] text-slate-600">
                        <span className="font-semibold text-slate-700">{copy.nearestDrugLabel}:</span>{' '}
                        <span className="font-mono">
                          {cand.novelty.nearestApprovedDrug} (Tanimoto {cand.novelty.maxTanimoto})
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-700 leading-relaxed">
                        {cand.designRationale}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Stage 3-5 Results: Executive Dry-Lab Go/No-Go Dossier + SafetyScreen-8 + Synthesis */}
      {dossier && inspectedSummary && (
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
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-[11px] font-mono uppercase tracking-wider text-slate-600">
                  {copy.dossierTitle} · Target {dossier.target.symbol} ({dossier.target.uniprotId})
                </div>
                <h2 className="text-lg font-bold text-slate-900">
                  {dossier.verdict === 'GO'
                    ? copy.verdictGo
                    : dossier.verdict === 'CONDITIONAL_GO'
                      ? copy.verdictConditional
                      : copy.verdictNoGo}
                </h2>
                <p className="text-xs text-slate-700">
                  #1 Lead: <span className="font-bold">{dossier.lead.evaluation.name}</span> ·{' '}
                  <span className="font-mono">{dossier.lead.evaluation.smiles}</span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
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
              </div>
            </div>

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
                  {dossier.lead.evaluation.compositeScore.toFixed(1)}
                </div>
              </div>
              <div className="bg-white/90 border border-slate-200 rounded-lg p-3">
                <div className="text-[10px] text-slate-500">Docking ΔG / AF3 ipTM</div>
                <div className="text-base font-bold font-mono tabular-nums text-indigo-700">
                  {dossier.lead.dockingAffinityKcal.toFixed(1)} · {dossier.lead.af3IpTm.toFixed(2)}
                </div>
              </div>
              <div className="bg-white/90 border border-slate-200 rounded-lg p-3">
                <div className="text-[10px] text-slate-500">FIH QD Dose / TI</div>
                <div className="text-base font-bold font-mono tabular-nums text-slate-900">
                  {dossier.lead.humanDose.predictedDailyDoseQdMg} mg ·{' '}
                  {dossier.lead.humanDose.therapeuticIndexFold}×
                </div>
              </div>
              <div className="bg-white/90 border border-slate-200 rounded-lg p-3">
                <div className="text-[10px] text-slate-500">LogD7.4 / pH 7.4</div>
                <div className="text-base font-bold font-mono tabular-nums text-teal-700">
                  {dossier.lead.pka.logD74.toFixed(2)} ({dossier.lead.pka.ionClass})
                </div>
              </div>
              <div className="bg-white/90 border border-slate-200 rounded-lg p-3">
                <div className="text-[10px] text-slate-500">TPP Gates / FTO</div>
                <div className="text-base font-bold font-mono tabular-nums text-slate-900">
                  {dossier.lead.tppPassedGates}/{dossier.lead.tppTotalGates} ·{' '}
                  {dossier.lead.novelty.noveltyScorePct}%
                </div>
              </div>
              <div className="bg-white/90 border border-slate-200 rounded-lg p-3">
                <div className="text-[10px] text-slate-500">SafetyScreen-8 / Steps</div>
                <div className="text-base font-bold font-mono tabular-nums text-emerald-700">
                  {dossier.lead.offTarget.cleanTargetsCount}/8 · {dossier.lead.synthesis.stepCount} stp
                </div>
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

          {/* Ranked De Novo Dry-Lab Comparison Table */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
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
                    <th className="py-2.5 px-3 text-right">FTO Novelty</th>
                    <th className="py-2.5 px-3 text-center">SafetyScreen-8</th>
                    <th className="py-2.5 px-3 text-center">TPP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dossier.rankedCandidates.map((item, idx) => {
                    const isActive = item.evaluation.moleculeId === inspectedSummary.evaluation.moleculeId;
                    return (
                      <tr
                        key={item.evaluation.moleculeId}
                        onClick={() => setInspectedMoleculeId(item.evaluation.moleculeId)}
                        className={`cursor-pointer transition-colors ${
                          isActive ? 'bg-teal-50/60' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-2.5 px-3 font-mono font-bold text-slate-700">#{idx + 1}</td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900">{item.evaluation.name}</div>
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
                          {item.offTarget.cleanTargetsCount}/8 ({item.offTarget.panelVerdict})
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

          {onPromoteToPipeline && (
            <div className="flex justify-end">
              <button
                type="button"
                data-testid="discovery-promote-pipeline-btn"
                onClick={() => {
                  const bcs = evaluateBcsAndFormulation(inspectedSummary.evaluation, dossier.target);
                  void onPromoteToPipeline({
                    programName: `${diseaseQuery.slice(0, 48) || dossier.target.diseaseArea} · ${dossier.target.symbol}`,
                    targetSymbol: dossier.target.symbol,
                    moleculeName: inspectedSummary.evaluation.name,
                    smiles: inspectedSummary.evaluation.smiles,
                    mpoScore: inspectedSummary.evaluation.compositeScore,
                    fihDoseMg: inspectedSummary.humanDose.predictedDailyDoseQdMg,
                    logD74: inspectedSummary.pka.logD74,
                    bcsClass: bcs.bcsClass,
                    reviewNote: `AI Discovery Dossier (${dossier.verdict}) · SafetyScreen-8 ${inspectedSummary.offTarget.cleanTargetsCount}/8 · FTO ${inspectedSummary.novelty.noveltyScorePct}%`,
                  });
                }}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white transition-colors cursor-pointer"
              >
                <Rocket className="w-3.5 h-3.5" />
                <span>推入云端研发管线 (Hit → Lead → Pre-IND)</span>
              </button>
            </div>
          )}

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
