import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Download, FileCheck2, Layers, Pin, Presentation, ShieldCheck, Star } from 'lucide-react';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import { AdmetRadarChart, EsolSolubilityChart } from './ScientificCharts';
import { TanimotoSarCard } from './AnalyticsVisualizations';
import { RankingConsistencyPanel } from './RankingConsistencyPanel';
import { ReproducibilityTrustBar } from './ReproducibilityTrustBar';
import { TppRuleProfileBar } from './TppRuleProfileBar';
import type { ElnBatchRecord, TppRuleProfile } from '../scientific/v130PortfolioElnEngine';
import {
  buildStandardizedExportFilename,
  runCrossTargetConsistencyAudit,
  type CrossTargetConsistencyReport,
} from '../scientific/v129ReliabilityEngine';
import { exportEnrichedLibrarySdf } from '../scientific/sdfInteropEngine';
import { APP_VERSION } from '../data/versionNotes';
import { MoleculeReviewThreadCard } from './MoleculeReviewThreadCard';
import {
  computeOffTargetSafetyPanel,
  computeSafetyStarRating,
} from '../scientific/discoveryEngine';
import { RoleFocusBar } from './RoleFocusBar';
import { SectionTocNavigator, type TocSectionItem } from './SectionTocNavigator';
import { ROLE_FOCUS_STORAGE_KEY, type RoleFocusPreset } from '../scientific/v120Engine';
import { matchesDashboardCardQuery } from '../scientific/v123Engine';
import {
  loadPinnedDashboardModules,
  PINNABLE_DASHBOARD_MODULES,
  savePinnedDashboardModules,
  togglePinnedModule,
  type PinnableDashboardModuleId,
} from '../scientific/dashboardPreferences';
import { Molecule2DViewer } from './Molecule2DViewer';

// v1.32.0: On-demand code-splitting for heavy secondary scientific modules (slashes initial JS bundle)
const ParetoMmpAnalyzerCard = lazyWithRetry(() => import('./ParetoMmpAnalyzerCard').then((m) => ({ default: m.ParetoMmpAnalyzerCard })));
const SelectivityMatrixCard = lazyWithRetry(() => import('./SelectivityMatrixCard').then((m) => ({ default: m.SelectivityMatrixCard })));
const InferenceDiagnosticsCard = lazyWithRetry(() => import('./InferenceDiagnosticsCard').then((m) => ({ default: m.InferenceDiagnosticsCard })));
const ActiveLearningCard = lazyWithRetry(() => import('./ActiveLearningCard').then((m) => ({ default: m.ActiveLearningCard })));
const PkPdSimulatorCard = lazyWithRetry(() => import('./PkPdSimulatorCard').then((m) => ({ default: m.PkPdSimulatorCard })));
const WetLabCalibrationCard = lazyWithRetry(() => import('./WetLabCalibrationCard').then((m) => ({ default: m.WetLabCalibrationCard })));
const WetLabBatchCalibrationCard = lazyWithRetry(() => import('./WetLabBatchCalibrationCard').then((m) => ({ default: m.WetLabBatchCalibrationCard })));
const ElnExperimentLedgerCard = lazyWithRetry(() => import('./ElnExperimentLedgerCard').then((m) => ({ default: m.ElnExperimentLedgerCard })));
const DmtaClosedLoopLineageCard = lazyWithRetry(() => import('./DmtaClosedLoopLineageCard').then((m) => ({ default: m.DmtaClosedLoopLineageCard })));
const MpoOptimizerCard = lazyWithRetry(() => import('./MpoOptimizerCard').then((m) => ({ default: m.MpoOptimizerCard })));
const SafetyPharmacologyCard = lazyWithRetry(() => import('./SafetyPharmacologyCard').then((m) => ({ default: m.SafetyPharmacologyCard })));
const HumanDoseCard = lazyWithRetry(() => import('./HumanDoseCard').then((m) => ({ default: m.HumanDoseCard })));
const PkaLogDAllometryCard = lazyWithRetry(() => import('./PkaLogDAllometryCard').then((m) => ({ default: m.PkaLogDAllometryCard })));
const OffTargetSynthesisCard = lazyWithRetry(() => import('./OffTargetSynthesisCard').then((m) => ({ default: m.OffTargetSynthesisCard })));
const ComboAndBenchmarkCard = lazyWithRetry(() => import('./ComboAndBenchmarkCard').then((m) => ({ default: m.ComboAndBenchmarkCard })));
const ResistanceAndParalogLabCard = lazyWithRetry(() => import('./ResistanceAndParalogLabCard').then((m) => ({ default: m.ResistanceAndParalogLabCard })));
const BcsFormulationCard = lazyWithRetry(() => import('./BcsFormulationCard').then((m) => ({ default: m.BcsFormulationCard })));
const PopPkPhase1Card = lazyWithRetry(() => import('./PopPkPhase1Card').then((m) => ({ default: m.PopPkPhase1Card })));
const ProcessChemRfqCard = lazyWithRetry(() => import('./ProcessChemRfqCard').then((m) => ({ default: m.ProcessChemRfqCard })));
const IndGlpToxGanttCard = lazyWithRetry(() => import('./IndGlpToxGanttCard').then((m) => ({ default: m.IndGlpToxGanttCard })));
const StereochemistryLabCard = lazyWithRetry(() => import('./StereochemistryLabCard').then((m) => ({ default: m.StereochemistryLabCard })));
const CovalentWarheadLabCard = lazyWithRetry(() => import('./CovalentWarheadLabCard').then((m) => ({ default: m.CovalentWarheadLabCard })));
const OnTargetSafetyCard = lazyWithRetry(() => import('./OnTargetSafetyCard').then((m) => ({ default: m.OnTargetSafetyCard })));
const ClinicalDdiLabCard = lazyWithRetry(() => import('./ClinicalDdiLabCard').then((m) => ({ default: m.ClinicalDdiLabCard })));
const SaltFormulationDegradationCard = lazyWithRetry(() => import('./SaltFormulationDegradationCard').then((m) => ({ default: m.SaltFormulationDegradationCard })));
const Phase2TrialPosEnpvCard = lazyWithRetry(() => import('./Phase2TrialPosEnpvCard').then((m) => ({ default: m.Phase2TrialPosEnpvCard })));
const PbpkTissueCnsCard = lazyWithRetry(() => import('./PbpkTissueCnsCard').then((m) => ({ default: m.PbpkTissueCnsCard })));
const IchM7NitrosamineCard = lazyWithRetry(() => import('./IchM7NitrosamineCard').then((m) => ({ default: m.IchM7NitrosamineCard })));
const ReactiveMetaboliteDiliCard = lazyWithRetry(() => import('./ReactiveMetaboliteDiliCard').then((m) => ({ default: m.ReactiveMetaboliteDiliCard })));
const FoodEffectSpecialPopCard = lazyWithRetry(() => import('./FoodEffectSpecialPopCard').then((m) => ({ default: m.FoodEffectSpecialPopCard })));
const IchS10S5SafetyCard = lazyWithRetry(() => import('./IchS10S5SafetyCard').then((m) => ({ default: m.IchS10S5SafetyCard })));
const CdxScreeningFunnelCard = lazyWithRetry(() => import('./CdxScreeningFunnelCard').then((m) => ({ default: m.CdxScreeningFunnelCard })));
const ModalityDesignLabCard = lazyWithRetry(() => import('./ModalityDesignLabCard').then((m) => ({ default: m.ModalityDesignLabCard })));
const SteadyStatePkCard = lazyWithRetry(() => import('./SteadyStatePkCard').then((m) => ({ default: m.SteadyStatePkCard })));
const GlobalRegulatoryCard = lazyWithRetry(() => import('./GlobalRegulatoryCard').then((m) => ({ default: m.GlobalRegulatoryCard })));
const SarActivityCliffCard = lazyWithRetry(() => import('./SarActivityCliffCard').then((m) => ({ default: m.SarActivityCliffCard })));
const ClinicalEfficacyWaterfallCard = lazyWithRetry(() => import('./ClinicalEfficacyWaterfallCard').then((m) => ({ default: m.ClinicalEfficacyWaterfallCard })));
const CommercialAccessCard = lazyWithRetry(() => import('./CommercialAccessCard').then((m) => ({ default: m.CommercialAccessCard })));
const ConformationImhbCard = lazyWithRetry(() => import('./ConformationImhbCard').then((m) => ({ default: m.ConformationImhbCard })));
const TargetMechanismKineticsCard = lazyWithRetry(() => import('./TargetMechanismKineticsCard').then((m) => ({ default: m.TargetMechanismKineticsCard })));
const MoaLeadOptimizerCard = lazyWithRetry(() => import('./MoaLeadOptimizerCard').then((m) => ({ default: m.MoaLeadOptimizerCard })));
const PrintableDossierModal = lazyWithRetry(() => import('./PrintableDossierModal').then((m) => ({ default: m.PrintableDossierModal })));
const ChemblBioactivityCard = lazyWithRetry(() => import('./ChemblBioactivityCard').then((m) => ({ default: m.ChemblBioactivityCard })));
const TppComplianceCard = lazyWithRetry(() => import('./TppComplianceCard').then((m) => ({ default: m.TppComplianceCard })));
const MmpActivityCliffSarCard = lazyWithRetry(() => import('./MmpActivityCliffSarCard').then((m) => ({ default: m.MmpActivityCliffSarCard })));
const DmpkSomPkSimulatorCard = lazyWithRetry(() => import('./DmpkSomPkSimulatorCard').then((m) => ({ default: m.DmpkSomPkSimulatorCard })));
const LivePubChemFtoCard = lazyWithRetry(() => import('./LivePubChemFtoCard').then((m) => ({ default: m.LivePubChemFtoCard })));
import { useI18n } from '../i18n/I18nContext';
import { V111_COPY } from '../i18n/v111Translations';
import { V112_COPY } from '../i18n/v112Translations';
import { V116_COPY } from '../i18n/v116Translations';
import { V118_COPY } from '../i18n/v118Translations';
import { V121_COPY } from '../i18n/v121Translations';
import { V122_COPY } from '../i18n/v122Translations';
import { V123_COPY } from '../i18n/v123Translations';
import { V124_COPY } from '../i18n/v124Translations';
import { getLocalizedBenchmarks, localizeCandidateName } from '../i18n/localizedDatasets';
import {
  translateApplicabilityDomain,
  translateCypRisk,
  translateGiAbsorption,
  translateRiskLevel,
  translateStructuralAlert,
  translateToxAlertReason,
  translateToxEndpointLabel,
} from '../i18n/translations';
import { buildCandidateMatrixCsv } from '../scientific/clinicalDoseAndSketcher';
import type { WetLabMeasurement } from '../scientific/dmtaEngine';
import type { MpoConfig } from '../scientific/medicinalChemistry';
import type { CandidateEvaluation, ProteinTarget, ResearchProjectRun } from '../scientific/types';

interface PredictionDashboardProps {
  currentRun: ResearchProjectRun;
  availableTargets: ProteinTarget[];
  mpoConfig: MpoConfig;
  onChangeMpo: (next: MpoConfig) => void;
  wetLabMeasurements: WetLabMeasurement[];
  onUpdateWetLabMeasurements: (next: WetLabMeasurement[]) => void;
  onInspectMolecule: (smiles: string, name: string) => void;
  onAddCandidate?: (name: string, smiles: string) => string | null;
  onPinMolecule?: (item: {
    name: string;
    smiles: string;
    sourceLabel: string;
    targetSymbol: string;
  }) => void;
  pinnedSmilesSet?: Set<string>;
  onOpenBriefingDeck?: (evaluation: CandidateEvaluation) => void;
  viewDensity?: 'concise' | 'expert';
  onToggleViewDensity?: () => void;
  onOpenBoardroomDeck?: () => void;
  activeTppProfile?: TppRuleProfile;
  customTppProfiles?: TppRuleProfile[];
  onSelectTppProfile?: (profileId: string) => void;
  onSaveCustomTppProfile?: (profile: TppRuleProfile) => void;
  elnBatches?: ElnBatchRecord[];
  onUpdateElnBatches?: (next: ElnBatchRecord[]) => void;
  onSyncElnMeasurementToQsar?: (measurement: WetLabMeasurement) => void;
}

type SortKey = 'rank' | 'safety_first' | 'mw' | 'logS' | 'tox' | 'qed';
type PredictionSectionGroup = 'all' | 'core' | 'clinical' | 'sar' | 'wetlab';
type DiscoveryStagePreset = 'all' | 'hit' | 'lead' | 'pcc';

export const PredictionDashboard: React.FC<PredictionDashboardProps> = ({
  currentRun,
  availableTargets,
  mpoConfig,
  onChangeMpo,
  wetLabMeasurements,
  onUpdateWetLabMeasurements,
  onInspectMolecule,
  onAddCandidate,
  onPinMolecule,
  pinnedSmilesSet,
  onOpenBriefingDeck,
  viewDensity = 'expert',
  onToggleViewDensity,
  onOpenBoardroomDeck,
  activeTppProfile,
  customTppProfiles = [],
  onSelectTppProfile,
  onSaveCustomTppProfile,
  elnBatches = [],
  onUpdateElnBatches,
  onSyncElnMeasurementToQsar,
}) => {
  const { locale, t } = useI18n();
  const v112Tabs = V112_COPY[locale].predTabs;
  const v116Focus = V116_COPY[locale].compareAndFocus;
  const v118Briefing = V118_COPY[locale].briefingDeck;
  const v121Dossier = V121_COPY[locale].dossierAndPortfolio;
  const [dossierOpen, setDossierOpen] = useState<boolean>(false);
  const [consistencyAudit, setConsistencyAudit] = useState<CrossTargetConsistencyReport | null>(null);
  const [selectedMolId, setSelectedMolId] = useState<string>(
    currentRun.evaluations[0]?.moleculeId ?? ''
  );
  const [sortBy, setSortBy] = useState<SortKey>('rank');
  const [sectionGroup, setSectionGroup] = useState<PredictionSectionGroup>('all');
  const [stagePreset, setStagePreset] = useState<DiscoveryStagePreset>('all');
  const [roleFocus, setRoleFocus] = useState<RoleFocusPreset>(() => {
    try {
      const saved = window.localStorage.getItem(ROLE_FOCUS_STORAGE_KEY) as RoleFocusPreset | null;
      if (saved && ['all', 'medchem', 'dmpk', 'cmc', 'clinical'].includes(saved)) return saved;
    } catch {
      // ignore storage access errors
    }
    return 'all';
  });

  const handleRoleFocusChange = (next: RoleFocusPreset) => {
    setRoleFocus(next);
    setStagePreset('all');
    setSectionGroup('all');
    try {
      window.localStorage.setItem(ROLE_FOCUS_STORAGE_KEY, next);
    } catch {
      // ignore storage access errors
    }
  };

  useEffect(() => {
    const onGlobalRole = (ev: Event) => {
      const detail = (ev as CustomEvent<RoleFocusPreset>).detail;
      if (detail && ['all', 'medchem', 'dmpk', 'cmc', 'clinical'].includes(detail)) {
        setRoleFocus(detail);
        setStagePreset('all');
        setSectionGroup('all');
      }
    };
    window.addEventListener('dd:global-role-change', onGlobalRole);
    return () => window.removeEventListener('dd:global-role-change', onGlobalRole);
  }, []);

  const baseCore =
    stagePreset === 'all'
      ? sectionGroup === 'all' || sectionGroup === 'core'
      : stagePreset === 'hit' || stagePreset === 'lead';
  const baseClinical =
    stagePreset === 'all'
      ? sectionGroup === 'all' || sectionGroup === 'clinical'
      : stagePreset === 'pcc';
  const baseSafety =
    stagePreset === 'all'
      ? sectionGroup === 'all' || sectionGroup === 'core' || sectionGroup === 'clinical'
      : stagePreset === 'lead' || stagePreset === 'pcc';
  const baseSar =
    stagePreset === 'all'
      ? sectionGroup === 'all' || sectionGroup === 'sar'
      : stagePreset === 'lead';
  const baseWetLab =
    stagePreset === 'all'
      ? sectionGroup === 'all' || sectionGroup === 'wetlab'
      : stagePreset === 'pcc';
  const baseOffTargetModality =
    stagePreset === 'all'
      ? sectionGroup === 'all' || sectionGroup === 'core'
      : stagePreset === 'hit';

  // Discipline-scoped visibility gates (when roleFocus !== 'all', focus strictly on that role)
  const showCore = roleFocus === 'all' ? baseCore : roleFocus === 'medchem';
  const showSar = roleFocus === 'all' ? baseSar : roleFocus === 'medchem';
  const showOffTargetModality = roleFocus === 'all' ? baseOffTargetModality : roleFocus === 'medchem';
  const showDmpk = roleFocus === 'all' ? baseClinical : roleFocus === 'dmpk';
  const showSafety = roleFocus === 'all' ? baseSafety : roleFocus === 'dmpk';
  const showCmc = roleFocus === 'all' ? baseClinical : roleFocus === 'cmc';
  const showClinicalTranslational = roleFocus === 'all' ? baseClinical : roleFocus === 'clinical';
  const showWetLab = roleFocus === 'all' ? baseWetLab : roleFocus === 'clinical';

  const [activeTocId, setActiveTocId] = useState<string | null>(null);
  const [cardSearchQuery, setCardSearchQuery] = useState<string>('');
  const [pinnedModules, setPinnedModules] = useState<PinnableDashboardModuleId[]>(() =>
    loadPinnedDashboardModules()
  );
  const [pinnedOnly, setPinnedOnly] = useState<boolean>(false);

  const handleTogglePinModule = (id: PinnableDashboardModuleId) => {
    setPinnedModules((prev) => {
      const next = togglePinnedModule(prev, id);
      savePinnedDashboardModules(next);
      return next;
    });
  };

  const matchCard = (gate: boolean, keywords: string): boolean =>
    gate && matchesDashboardCardQuery(cardSearchQuery, keywords);

  const isConcise = viewDensity === 'concise';
  const expertOnly = (gate: boolean, keywords: string): boolean =>
    !pinnedOnly && !isConcise && matchCard(gate, keywords);

  const pinGate = (id: PinnableDashboardModuleId, gate: boolean) =>
    pinnedOnly ? pinnedModules.includes(id) : gate;

  const visCore = matchCard(pinGate('coreMl', showCore), 'esol tox21 admet mpo radar descriptors solubility core 核心 溶解度 毒性 类药性');
  const visTargetMoa = matchCard(pinGate('targetMoa', showCore || showClinicalTranslational), 'gck glucose dependence hill s0.5 hypoglycemia moa mechanism durability dorzagliatin piragliatin mk-0941 葡萄糖依赖 低血糖 变构 动力学 机制');
  const visConformation = expertOnly(showCore, 'conformation strain imhb intramolecular hydrogen bond etpsa chameleonicity permeability 构象 张力 分子内氢键 变色龙 渗透性 配座');
  const visSar = matchCard(pinGate('paretoMmp', showSar), 'sar pareto tanimoto selectivity mmp 构效 帕累托 选择性');
  const visSarCliff = expertOnly(showSar, 'sar activity cliff sali tanimoto mmp 活性悬崖 构效悬崖');
  const visOffTarget = expertOnly(showOffTargetModality, 'off-target safetyscreen retrosynthesis synthesis 脱靶 逆合成');
  const visModality = expertOnly(showOffTargetModality, 'protac bro5 adc dar crbn vhl abbvie mps modality 新分子形态 降解剂 载荷');
  const visPkPd = matchCard(pinGate('pkPd', showDmpk), 'pk pd oral plasma occupancy dose allometry pka logd herg 药代 剂量 异速');
  const visSteadyPk = expertOnly(showDmpk, 'steady state pk qd bid qw loading dose missed ic90 稳态 多剂量 漏服 负荷剂量');
  const visPbpk = expertOnly(showDmpk, 'pbpk tissue kp kpuu brain cns mpo 组织分布 透脑');
  const visSafety = matchCard(pinGate('safety', showSafety), 'herg safety pharmacology cyp pgp cardiac 心脏安全 药理');
  const visIchS10 = expertOnly(showSafety, 'ich s10 s5 phototoxicity reproductive efd 光毒 生殖');
  const visResistance = expertOnly(showDmpk, 'resistance mutation paralog 耐药 突变 亚型');
  const visCovalent = expertOnly(showDmpk, 'covalent warhead kinact ki gsh 共价 弹头');
  const visOnTarget = expertOnly(showDmpk, 'on-target organ gtex genetic safety 靶点内源毒性');
  const visDdi = expertOnly(showDmpk, 'ddi cyp3a4 cyp2d6 transporter p-gp oatp 药物相互作用 转运体');
  const visDili = expertOnly(showDmpk, 'reactive metabolite dili bsep gsh hepatotoxicity 反应代谢物 肝毒');
  const visBcs = expertOnly(showCmc, 'bcs formulation oral bioavailability 制剂 生物药剂');
  const visProcess = expertOnly(showCmc, 'process chemistry pmi cro rfq gmp 工艺 放大 报价');
  const visStereo = expertOnly(showCmc, 'stereochemistry chiral enantiomer atropisomer 手性 立体化学');
  const visSaltCmc = expertOnly(showCmc, 'salt cocrystal fassif degradation ich q1a 盐型 溶出 降解');
  const visIchM7 = expertOnly(showCmc, 'ich m7 nitrosamine ndsri cpca mutagenic 亚硝胺 基因毒');
  const visPopPk = expertOnly(showClinicalTranslational, 'phase 1 boin 3+3 poppk mabel rp2d 一期 剂量爬坡');
  const visIndGlp = expertOnly(showClinicalTranslational, 'ind glp tox noael hed gantt 毒理 甘特图');
  const visFoodPop = expertOnly(showClinicalTranslational, 'food effect fed fasted renal hepatic child pugh 食物效应 肝肾调量');
  const visCdx = expertOnly(showClinicalTranslational, 'cdx companion diagnostic ngs ctdna screening funnel 伴随诊断 筛查漏斗');
  const visEfficacy = expertOnly(showClinicalTranslational, 'efficacy waterfall kaplan meier km pfs orr dcr recist hba1c viral cohort 疗效 瀑布图 生存曲线 临床转化 队列');
  const visGlobalReg = expertOnly(showClinicalTranslational, 'fda fast track btd orphan nmpa ema prime patent cliff competitor 监管 加速审评 竞争格局 专利悬崖');
  const visCommercial = expertOnly(showClinicalTranslational, 'commercial pricing market access nrdl us eu5 peak sales loe revenue 商业 定价 医保 峰值销售 营收');
  const visPhase2 = expertOnly(showClinicalTranslational, 'phase 2 poc sample size power pos enpv 二期 样本量 净现值');
  const visWetLab = matchCard(pinGate('wetLabBatch', showWetLab), 'wetlab calibration chembl tpp combo benchmark batch 湿实验 校准 联合 回灌');
  const visActiveLearn = expertOnly(showSar || showWetLab, 'active learning bayesian acquisition 主动学习 贝叶斯');

  const matchingCardCount = [
    visCore,
    visTargetMoa,
    visConformation,
    visSar,
    visSarCliff,
    visOffTarget,
    visModality,
    visPkPd,
    visSteadyPk,
    visPbpk,
    visSafety,
    visIchS10,
    visResistance,
    visCovalent,
    visOnTarget,
    visDdi,
    visDili,
    visBcs,
    visProcess,
    visStereo,
    visSaltCmc,
    visIchM7,
    visPopPk,
    visIndGlp,
    visFoodPop,
    visCdx,
    visEfficacy,
    visGlobalReg,
    visCommercial,
    visPhase2,
    visWetLab,
    visActiveLearn,
  ].filter(Boolean).length;

  const jumpToSection = (sectionId: string) => {
    setActiveTocId(sectionId);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const tocItems = useMemo<TocSectionItem[]>(() => {
    const raw: Array<TocSectionItem & { visible: boolean }> = [
      { id: 'sec-core-ml', label: v116Focus.tocCore, group: 'core', keywords: 'esol tox21 admet mpo', visible: visCore },
      { id: 'sec-target-mechanism', label: V124_COPY[locale].toc.mechanismKinetics, group: 'core', keywords: 'gck glucose dependence hill s0.5 hypoglycemia moa', visible: visTargetMoa },
      { id: 'sec-conformation-imhb', label: V123_COPY[locale].toc.conformation, group: 'core', keywords: 'conformation strain imhb etpsa chameleonicity', visible: visConformation },
      { id: 'sec-sar-mmp', label: v116Focus.tocSar, group: 'core', keywords: 'sar pareto tanimoto', visible: visSar },
      { id: 'sec-sar-cliff', label: V122_COPY[locale].toc.sarCliff, group: 'core', keywords: 'sar activity cliff sali tanimoto', visible: visSarCliff },
      { id: 'sec-modality-design', label: V122_COPY[locale].toc.modality, group: 'core', keywords: 'protac bro5 adc dar crbn vhl abbvie mps', visible: visModality },
      { id: 'sec-batch-table', label: v116Focus.tocBatch, group: 'core', keywords: 'matrix rank table', visible: true },
      { id: 'sec-pk-clinical', label: v116Focus.tocPkClinical, group: 'dmpk', keywords: 'pk pd fih dose allometry herg', visible: visPkPd },
      { id: 'sec-steady-pk', label: V122_COPY[locale].toc.steadyPk, group: 'dmpk', keywords: 'steady state pk qd bid qw loading dose missed ic90', visible: visSteadyPk },
      {
        id: 'sec-pbpk-tissue',
        label: locale === 'en' ? 'PBPK Tissue & CNS-MPO' : locale === 'ja' ? 'PBPK組織分布・CNS-MPO' : 'PBPK 组织分布与透脑',
        group: 'dmpk',
        keywords: 'pbpk tissue kp kpuu brain cns mpo vss tumor phospholipidosis',
        visible: visPbpk,
      },
      {
        id: 'sec-ddi-lab',
        label: locale === 'en' ? 'Clinical DDI & Transporters' : locale === 'ja' ? '臨床DDI・トランスポーター' : '临床 DDI 与转运体',
        group: 'dmpk',
        keywords: 'ddi cyp3a4 cyp2d6 p-gp bcrp oatp ppi midazolam warfarin',
        visible: visDdi,
      },
      {
        id: 'sec-reactive-dili',
        label: locale === 'en' ? 'Reactive Metabolite & iDILI' : locale === 'ja' ? '反応性代謝物・iDILI' : '反应代谢物与肝毒 DILI',
        group: 'dmpk',
        keywords: 'gsh kcn reactive metabolite dili bsep rule of two hepatotoxicity',
        visible: visDili,
      },
      { id: 'sec-resistance', label: v116Focus.tocResistance, group: 'dmpk', keywords: 'mutation resistance paralog selectivity', visible: visResistance },
      {
        id: 'sec-covalent-lab',
        label: locale === 'en' ? 'Covalent Kinetics' : locale === 'ja' ? '共有結合弾頭' : '共价弹头动力学',
        group: 'dmpk',
        keywords: 'covalent warhead kinact ki gsh',
        visible: visCovalent,
      },
      {
        id: 'sec-ontarget-safety',
        label: locale === 'en' ? 'On-Target Safety' : locale === 'ja' ? 'オンターゲット毒性' : '靶点内源毒性',
        group: 'dmpk',
        keywords: 'organ gtex pli gwas safety genetic',
        visible: visOnTarget,
      },
      { id: 'sec-bcs', label: v116Focus.tocBcs, group: 'cmc', keywords: 'bcs formulation oral bioavailability', visible: visBcs },
      {
        id: 'sec-salt-cmc',
        label: locale === 'en' ? 'Salt, FaSSIF & Degradation' : locale === 'ja' ? '塩型・溶出・強制分解' : '盐型溶出与强制降解',
        group: 'cmc',
        keywords: 'salt cocrystal fassif fessif food ich q1a stability degradation',
        visible: visSaltCmc,
      },
      {
        id: 'sec-ich-m7',
        label: locale === 'en' ? 'ICH M7 & Nitrosamine' : locale === 'ja' ? 'ICH M7・ニトロソアミン' : 'ICH M7 与亚硝胺',
        group: 'cmc',
        keywords: 'ich m7 nitrosamine ndsri cpca ppm purge mutagenic',
        visible: visIchM7,
      },
      { id: 'sec-process-rfq', label: v116Focus.tocProcessRfq, group: 'cmc', keywords: 'process pmi cro rfq gmp', visible: visProcess },
      {
        id: 'sec-stereo-lab',
        label: locale === 'en' ? 'Stereochemistry' : locale === 'ja' ? '立体化学・キラル' : '手性立体化学',
        group: 'cmc',
        keywords: 'chiral enantiomer racemization atropisomer',
        visible: visStereo,
      },
      {
        id: 'sec-ich-s10-s5',
        label: locale === 'en' ? 'ICH S10 / S5 Safety' : locale === 'ja' ? 'ICH S10 光毒・S5 生殖' : 'ICH S10 光毒与 S5 生殖',
        group: 'dmpk',
        keywords: 'ich s10 phototoxicity uv mec 3t3 nru s5 efd placental contraception',
        visible: visIchS10,
      },
      { id: 'sec-poppk-phase1', label: v116Focus.tocPopPk, group: 'clinical', keywords: 'phase 1 boin 3+3 poppk mabel rp2d', visible: visPopPk },
      {
        id: 'sec-clinical-efficacy',
        label: V123_COPY[locale].toc.efficacy,
        group: 'clinical',
        keywords: 'efficacy waterfall kaplan meier pfs orr dcr recist hba1c',
        visible: visEfficacy,
      },
      {
        id: 'sec-food-pop',
        label: locale === 'en' ? 'Food & Renal/Hepatic' : locale === 'ja' ? '食事効果・肝腎障害' : '食物效应与肝肾调量',
        group: 'clinical',
        keywords: 'food effect fed fasted child pugh hepatic renal egfr label',
        visible: visFoodPop,
      },
      {
        id: 'sec-cdx-funnel',
        label: locale === 'en' ? 'CDx Screening Funnel' : locale === 'ja' ? 'CDx 患者選抜' : 'CDx 伴随诊断漏斗',
        group: 'clinical',
        keywords: 'cdx companion diagnostic ngs ctdna screening funnel biomarker enrollment',
        visible: visCdx,
      },
      {
        id: 'sec-global-reg',
        label: V122_COPY[locale].toc.regulatory,
        group: 'clinical',
        keywords: 'fda fast track btd orphan nmpa ema prime patent cliff competitor',
        visible: visGlobalReg,
      },
      {
        id: 'sec-commercial-access',
        label: V123_COPY[locale].toc.commercial,
        group: 'clinical',
        keywords: 'commercial pricing nrdl market access peak sales loe revenue',
        visible: visCommercial,
      },
      {
        id: 'sec-phase2-enpv',
        label: locale === 'en' ? 'Phase II PoC & eNPV' : locale === 'ja' ? 'Phase II 症例数・eNPV' : 'Phase II 样本量与 eNPV',
        group: 'clinical',
        keywords: 'phase 2 poc sample size power biomarker cdx pos loa rnpv enpv',
        visible: visPhase2,
      },
      {
        id: 'sec-ind-glp',
        label: locale === 'en' ? 'IND GLP & Gantt' : locale === 'ja' ? 'GLP 毒性・日程' : 'IND 毒理与甘特图',
        group: 'clinical',
        keywords: 'ind glp noael hed gantt budget',
        visible: visIndGlp,
      },
      { id: 'sec-wetlab', label: v116Focus.tocWetLab, group: 'clinical', keywords: 'wetlab tpp benchmark combo', visible: visWetLab },
    ];
    return raw.filter((item) => item.visible);
  }, [
    locale,
    v116Focus,
    visCore,
    visConformation,
    visSar,
    visSarCliff,
    visModality,
    visPkPd,
    visSteadyPk,
    visPbpk,
    visDdi,
    visDili,
    visResistance,
    visCovalent,
    visOnTarget,
    visBcs,
    visSaltCmc,
    visIchM7,
    visProcess,
    visStereo,
    visIchS10,
    visPopPk,
    visEfficacy,
    visFoodPop,
    visCdx,
    visGlobalReg,
    visCommercial,
    visPhase2,
    visIndGlp,
    visWetLab,
  ]);

  const benchmarks = useMemo(() => getLocalizedBenchmarks(locale), [locale]);

  const activeEval = useMemo(() => {
    return (
      currentRun.evaluations.find((e) => e.moleculeId === selectedMolId) ??
      currentRun.evaluations[0] ??
      null
    );
  }, [currentRun.evaluations, selectedMolId]);

  const [batchPageSize, setBatchPageSize] = useState<8 | 20 | 50 | 'all'>(8);
  const [batchPage, setBatchPage] = useState(1);
  const [compactBatchRows, setCompactBatchRows] = useState<boolean>(false);

  const safetyRatingByMolId = useMemo(() => {
    const map = new Map<string, ReturnType<typeof computeSafetyStarRating>>();
    for (const ev of currentRun.evaluations) {
      const panel = computeOffTargetSafetyPanel(ev.smiles, ev.descriptors, ev.tox21);
      map.set(ev.moleculeId, computeSafetyStarRating(panel));
    }
    return map;
  }, [currentRun.evaluations]);

  const sortedEvaluations = useMemo(() => {
    const copy = [...currentRun.evaluations];
    copy.sort((a, b) => {
      if (sortBy === 'safety_first') {
        const rA = safetyRatingByMolId.get(a.moleculeId);
        const rB = safetyRatingByMolId.get(b.moleculeId);
        const scoreA =
          a.compositeScore * 0.45 +
          ((8 - (rA?.alertCount ?? 0)) / 8) * 45 +
          (1 - a.tox21.overallRiskScore) * 10 -
          (rA?.highRiskCount ?? 0) * 7;
        const scoreB =
          b.compositeScore * 0.45 +
          ((8 - (rB?.alertCount ?? 0)) / 8) * 45 +
          (1 - b.tox21.overallRiskScore) * 10 -
          (rB?.highRiskCount ?? 0) * 7;
        if (Math.abs(scoreB - scoreA) > 1.2) return scoreB - scoreA;
        return (rA?.alertCount ?? 0) - (rB?.alertCount ?? 0);
      }
      if (sortBy === 'rank') return a.rank - b.rank;
      if (sortBy === 'mw') return a.descriptors.molecularWeight - b.descriptors.molecularWeight;
      if (sortBy === 'logS') return b.esol.logS - a.esol.logS;
      if (sortBy === 'tox') return a.tox21.overallRiskScore - b.tox21.overallRiskScore;
      return b.descriptors.qedEstimate - a.descriptors.qedEstimate;
    });
    return copy;
  }, [currentRun.evaluations, sortBy, safetyRatingByMolId]);

  const batchTotalPages =
    batchPageSize === 'all'
      ? 1
      : Math.max(1, Math.ceil(sortedEvaluations.length / batchPageSize));
  const safeBatchPage = Math.min(batchPage, batchTotalPages);
  const visibleBatchEvaluations = useMemo(() => {
    if (batchPageSize === 'all') return sortedEvaluations;
    const start = (safeBatchPage - 1) * batchPageSize;
    return sortedEvaluations.slice(start, start + batchPageSize);
  }, [sortedEvaluations, batchPageSize, safeBatchPage]);

  const handleExportCsv = () => {
    const localizedEvaluations = currentRun.evaluations.map((e) => ({
      ...e,
      name: localizeCandidateName(e.moleculeId, e.name, locale),
    }));
    const csv = buildCandidateMatrixCsv(
      localizedEvaluations,
      currentRun.target,
      wetLabMeasurements
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = buildStandardizedExportFilename(
      currentRun.target.symbol,
      'Predictions_Matrix',
      'csv'
    );
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportEnrichedSdf = () => {
    const res = exportEnrichedLibrarySdf({
      evaluations: currentRun.evaluations,
      target: currentRun.target,
      appVersion: APP_VERSION,
    });
    const blob = new Blob([res.content], { type: 'chemical/x-mdl-sdfile;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = res.filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!activeEval) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-sm text-slate-600">
        {t.predictions.emptyState}
      </div>
    );
  }

  const activeLocName = localizeCandidateName(activeEval.moleculeId, activeEval.name, locale);

  return (
    <Suspense
      fallback={
        <div className="space-y-4 py-6">
          <div className="h-24 rounded-xl border border-slate-200 bg-slate-100/80 animate-pulse" />
          <div className="h-48 rounded-xl border border-slate-200 bg-slate-100/60 animate-pulse" />
        </div>
      }
    >
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1.5 max-w-3xl">
          <p className="text-xs font-medium text-slate-500">
            {t.predictions.kickerPrefix}{' '}
            <span className="font-mono text-slate-800">{currentRun.target.symbol}</span>{' '}
            {t.predictions.kickerSuffix}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {t.predictions.title}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            {t.predictions.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto shrink-0">
          <button
            type="button"
            data-testid="export-enriched-sdf-btn"
            onClick={handleExportEnrichedSdf}
            className="px-3 py-2 text-xs font-semibold text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>
              {locale === 'en' ? 'Export Maestro/ChemDraw .sdf' : '导出 Maestro/ChemDraw .sdf'}
            </span>
          </button>
          <button
            type="button"
            data-testid="open-printable-dossier-btn"
            onClick={() => setDossierOpen(true)}
            className="px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
          >
            <FileCheck2 className="w-3.5 h-3.5" />
            <span>{v121Dossier.openDossierBtn}</span>
          </button>
          {onOpenBriefingDeck && (
            <button
              type="button"
              data-testid="open-briefing-deck-btn"
              onClick={() => onOpenBriefingDeck(activeEval)}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
            >
              <Presentation className="w-3.5 h-3.5 text-sky-400" />
              <span>{v118Briefing.openDeckBtn}</span>
            </button>
          )}
          {onOpenBoardroomDeck && (
            <button
              type="button"
              data-testid="predictions-open-boardroom-btn"
              onClick={onOpenBoardroomDeck}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
            >
              <Presentation className="w-3.5 h-3.5" />
              <span>{locale === 'en' ? '5-Slide PDF Deck' : '立项 5 页 PPT/PDF'}</span>
            </button>
          )}
          <button
            type="button"
            data-testid="predictions-consistency-audit-btn"
            onClick={() =>
              setConsistencyAudit((prev) =>
                prev ? null : runCrossTargetConsistencyAudit(currentRun, availableTargets)
              )
            }
            className="px-3.5 py-2 text-xs font-semibold text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
            <span>{locale === 'en' ? 'Cross-Target Audit' : '跨靶点一致性校验'}</span>
          </button>
          <button
            type="button"
            data-testid="export-matrix-csv-btn"
            onClick={handleExportCsv}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{V111_COPY[locale].chembl.exportFullMatrixBtn}</span>
          </button>
        </div>
      </div>

      {/* v1.31.0 (#11): Instant Inline Cross-Target Mechanism Consistency Audit Card */}
      {consistencyAudit && (
        <section
          data-testid="predictions-consistency-audit-result"
          className="rounded-xl bg-white border border-indigo-200 p-4 space-y-2.5 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-bold text-slate-900 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-indigo-600" />
              <span>
                {locale === 'en'
                  ? `Cross-Target Mechanism Consistency Audit (${consistencyAudit.overallStatus})`
                  : `跨靶点机制终点一致性校验（${consistencyAudit.overallStatus}）`}
              </span>
            </div>
            <span className="text-[11px] text-slate-600">
              {locale === 'en' ? consistencyAudit.summaryEn : consistencyAudit.summaryZh}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            {consistencyAudit.findings.map((f, fIdx) => (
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
        </section>
      )}

      {/* v1.29.0 + v1.30.0: Official PNG/PDF/Bundle Export + Reproducibility Manifest (with active TPP Rule Stamp) + Confidence Badges */}
      <ReproducibilityTrustBar
        target={currentRun.target}
        evaluations={currentRun.evaluations}
        stageSlug="Predictions"
        stageDisplayLabel={isConcise ? 'Predictions (Summary)' : 'Predictions (Full Expert)'}
        titleForExport={`${currentRun.target.symbol} — 候选分子性质预测与机制排序摘要`}
        tppRuleProfile={
          activeTppProfile
            ? {
                id: activeTppProfile.id,
                name: locale === 'en' ? activeTppProfile.nameEn : activeTppProfile.nameZh,
                version: activeTppProfile.version,
              }
            : undefined
        }
        onOpenPdfPrint={() => setDossierOpen(true)}
      />

      {/* v1.30.0: Compact TPP Corporate Rule Switcher synced with Reproducibility Manifest */}
      {activeTppProfile && onSelectTppProfile && onSaveCustomTppProfile && (
        <TppRuleProfileBar
          evaluations={currentRun.evaluations}
          activeProfile={activeTppProfile}
          customProfiles={customTppProfiles}
          onSelectProfile={onSelectTppProfile}
          onSaveCustomProfile={onSaveCustomTppProfile}
          compact
        />
      )}

      {/* v1.29.0: Side-by-Side Ranking Consistency & Inversion Panel (Pure PhysChem vs MoA vs Clinical) */}
      <RankingConsistencyPanel
        evaluations={currentRun.evaluations}
        targetSymbol={currentRun.target.symbol}
        selectedMoleculeId={activeEval.moleculeId}
        onSelectMolecule={setSelectedMolId}
      />

      {isConcise && (
        <div
          data-testid="predictions-concise-banner"
          className="bg-teal-50/70 border border-teal-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
        >
          <span className="text-teal-950">
            <strong className="font-semibold">
              {locale === 'en' ? 'Concise Executive View: ' : '精简核心视图已开启：'}
            </strong>
            {locale === 'en'
              ? 'Showing 6 essential decision modules (Core ML, MoA Kinetics, SAR, Safety, PK/Dose, Wet-Lab) instead of all 32 expert modules.'
              : '仅聚焦 6 个核心立项决策模块（核心预测、靶点机制、构效 SAR、心脏安全、药代剂量与湿实验校准），隐藏其余 26 个细分专家模块。'}
          </span>
          {onToggleViewDensity && (
            <button
              type="button"
              onClick={onToggleViewDensity}
              className="px-3 py-1.5 rounded-md bg-teal-700 hover:bg-teal-800 text-white font-semibold cursor-pointer whitespace-nowrap"
            >
              {locale === 'en' ? 'Show All 32 Expert Modules' : '展开全部 32 个专家模块'}
            </button>
          )}
        </div>
      )}

      {/* Stage Presets + Grouped Domain Sub-Tab Switcher + Quick Section Jump TOC */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          {/* Discovery Stage Presets (v1.16.0) */}
          <div
            data-testid="stage-preset-bar"
            className="flex flex-wrap items-center gap-1.5"
          >
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 mr-1">
              <Layers className="w-3.5 h-3.5 text-slate-400" />
              {v116Focus.stagePresetLabel}:
            </span>
            {(
              [
                ['all', v116Focus.presetAll],
                ['hit', v116Focus.presetHit],
                ['lead', v116Focus.presetLead],
                ['pcc', v116Focus.presetPcc],
              ] as [DiscoveryStagePreset, string][]
            ).map(([presetKey, label]) => {
              const active = stagePreset === presetKey;
              return (
                <button
                  key={presetKey}
                  type="button"
                  data-testid={`stage-preset-${presetKey}`}
                  onClick={() => {
                    setRoleFocus('all');
                    setStagePreset(presetKey);
                    setSectionGroup('all');
                  }}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                    active && roleFocus === 'all'
                      ? 'bg-blue-700 text-white border-blue-700'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* Domain Sub-Tab Switcher */}
          <div
            data-testid="prediction-subtabs"
            role="tablist"
            aria-label={t.predictions.title}
            className="flex flex-wrap items-center gap-1 bg-slate-50 border border-slate-200 rounded-lg p-1"
          >
            {(
              [
                ['all', v112Tabs.groupAll],
                ['core', v112Tabs.groupCore],
                ['clinical', v112Tabs.groupClinical],
                ['sar', v112Tabs.groupSar],
                ['wetlab', v112Tabs.groupWetLab],
              ] as [PredictionSectionGroup, string][]
            ).map(([key, label]) => {
              const active = roleFocus === 'all' && stagePreset === 'all' && sectionGroup === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`pred-subtab-${key}`}
                  onClick={() => {
                    setRoleFocus('all');
                    setStagePreset('all');
                    setSectionGroup(key);
                  }}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* v1.28.0: Customizable Pinned Modules Deck & Focus Mode Switcher */}
        <div
          data-testid="pinned-modules-bar"
          className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 mr-1">
              <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
              {locale === 'en' ? 'My Pinned Deck:' : '我的置顶看板：'}
            </span>
            {PINNABLE_DASHBOARD_MODULES.map((mod) => {
              const isPinned = pinnedModules.includes(mod.id);
              return (
                <button
                  key={mod.id}
                  type="button"
                  data-testid={`pin-module-${mod.id}`}
                  onClick={() => handleTogglePinModule(mod.id)}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
                    isPinned
                      ? 'bg-amber-50 border-amber-300 text-amber-900'
                      : 'bg-white border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  <Star
                    className={`w-3 h-3 ${
                      isPinned ? 'text-amber-500 fill-amber-400' : 'text-slate-300'
                    }`}
                  />
                  <span>{locale === 'en' ? mod.labelEn : mod.labelZh}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="toggle-pinned-only-btn"
              onClick={() => setPinnedOnly((p) => !p)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer transition-colors ${
                pinnedOnly
                  ? 'bg-amber-600 text-white border-amber-600'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <Pin className="w-3 h-3" />
              <span>
                {pinnedOnly
                  ? locale === 'en'
                    ? `Pinned Only (${pinnedModules.length})`
                    : `仅看置顶 (${pinnedModules.length})`
                  : locale === 'en'
                  ? `Focus Pinned (${pinnedModules.length})`
                  : `切换仅看置顶 (${pinnedModules.length})`}
              </span>
            </button>
            {onToggleViewDensity && (
              <button
                type="button"
                data-testid="dashboard-density-switch-btn"
                onClick={onToggleViewDensity}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer transition-colors ${
                  isConcise
                    ? 'bg-teal-700 text-white border-teal-700'
                    : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                }`}
              >
                {isConcise
                  ? locale === 'en'
                    ? 'Core Focus Mode'
                    : '核心聚焦模式'
                  : locale === 'en'
                  ? 'Full Expert Mode'
                  : '全景专家模式'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* v1.20.0 + v1.23.0: Role / Discipline Focus & Quick Keyword Filter */}
      <RoleFocusBar
        value={roleFocus}
        onChange={handleRoleFocusChange}
        counts={{ all: 22, medchem: 5, dmpk: 8, cmc: 5, clinical: 6 }}
        searchQuery={cardSearchQuery}
        onSearchChange={setCardSearchQuery}
        matchingCount={matchingCardCount}
      />

      <SectionTocNavigator
        items={tocItems}
        activeId={activeTocId}
        onJump={jumpToSection}
      />

      {cardSearchQuery.trim() !== '' && matchingCardCount === 0 && (
        <div
          data-testid="dashboard-card-search-empty"
          className="bg-slate-50 border border-slate-200 rounded-xl p-6 text-center space-y-2.5"
        >
          <p className="text-sm text-slate-600">{V123_COPY[locale].dashboardFilter.noMatchHint}</p>
          <button
            type="button"
            onClick={() => {
              setCardSearchQuery('');
              handleRoleFocusChange('all');
            }}
            className="px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md cursor-pointer"
          >
            {V123_COPY[locale].dashboardFilter.resetFilterBtn}
          </button>
        </div>
      )}

      {/* v1.24.0: Target-Specific Mechanism Pharmacology & GCK Glucose-Dependence Kinetics Lab */}
      {visTargetMoa && (
        <div className="space-y-6">
          <TargetMechanismKineticsCard
            sectionId="sec-target-mechanism"
            evaluations={currentRun.evaluations}
            activeEvaluation={activeEval}
            target={currentRun.target}
            onSelectCandidate={setSelectedMolId}
            onAddCandidate={
              onAddCandidate
                ? (name, smiles) => {
                    onAddCandidate(name, smiles);
                  }
                : undefined
            }
          />
          <MoaLeadOptimizerCard
            evaluations={currentRun.evaluations}
            target={currentRun.target}
            onAddCandidate={
              onAddCandidate
                ? (name, smiles) => {
                    onAddCandidate(name, smiles);
                  }
                : undefined
            }
          />
        </div>
      )}

      {/* Model Registry Provenance Strip */}
      {visCore && (
      <section id="sec-core-ml" aria-label={t.predictions.registryAria} className="grid grid-cols-1 md:grid-cols-3 gap-4 scroll-mt-20">
        {benchmarks.map((m) => (
          <div
            key={m.modelName}
            className="bg-white border border-slate-200 rounded-lg p-4 space-y-2"
          >
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-xs font-mono font-semibold text-slate-900 truncate">
                {m.modelName}
              </h2>
              <span className="text-[11px] font-mono text-slate-500 shrink-0">
                {m.version}
              </span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-mono font-bold tabular-nums text-slate-900">
                {m.primaryMetricValue}
              </span>
              <span className="text-xs text-slate-500">{m.primaryMetricLabel}</span>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              {m.task} · {m.dataset} · {m.split}
            </p>
            <p className="text-[11px] font-mono text-slate-400">
              {m.secondaryMetric}
            </p>
          </div>
        ))}
      </section>
      )}

      {/* Indication-Driven MPO Multi-Parameter Weight Optimizer */}
      {visCore && (
        <MpoOptimizerCard mpoConfig={mpoConfig} onChangeMpo={onChangeMpo} />
      )}

      {/* Main Split: ESOL Uncertainty Scale + Active Molecule ADMET Radar & Tox21 Matrix */}
      {visCore && (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: ESOL Solubility Scale (5 cols) */}
        <section
          aria-label={t.predictions.esolAria}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-4"
        >
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {t.predictions.esolTitle}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {t.predictions.esolSubtitle}
            </p>
          </div>

          <EsolSolubilityChart
            evaluations={currentRun.evaluations}
            selectedId={activeEval.moleculeId}
            onSelect={setSelectedMolId}
          />

          <div className="pt-3 border-t border-slate-100 grid grid-cols-2 gap-4 text-xs">
            <div>
              <div className="text-slate-500">{t.predictions.solubilityConverted}</div>
              <div className="font-mono font-semibold tabular-nums text-slate-900 mt-0.5">
                {activeEval.esol.solubilityMgL >= 1000
                  ? `${(activeEval.esol.solubilityMgL / 1000).toFixed(2)} g/L`
                  : `${activeEval.esol.solubilityMgL.toFixed(2)} mg/L`}
              </div>
            </div>
            <div>
              <div className="text-slate-500">{t.predictions.nearestTanimotoLabel}</div>
              <div className="font-mono font-semibold tabular-nums text-slate-900 mt-0.5">
                {activeEval.esol.nearestTanimoto.toFixed(3)} · {translateApplicabilityDomain(activeEval.esol.applicabilityDomain, locale)}
              </div>
            </div>
          </div>
        </section>

        {/* Right: Active Molecule ADMET Radar + Tox21 Endpoints (7 cols) */}
        <section
          aria-label={t.predictions.detailAria}
          className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 space-y-5"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                #{activeEval.rank} {activeLocName} — {t.predictions.detailSuffix}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {t.predictions.giLabel}{translateGiAbsorption(activeEval.admet.giAbsorption, locale)} · {t.predictions.bbbLabel}{activeEval.admet.bbbPermeant ? t.predictions.bbbYes : t.predictions.bbbNo} · {t.predictions.cypLabel}{translateCypRisk(activeEval.admet.cyp3a4Risk, locale)} · {t.predictions.veberLabel}{activeEval.admet.veberCompliant ? t.predictions.veberOk : t.predictions.veberOver}
              </p>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              {onPinMolecule && (
                <button
                  type="button"
                  data-testid="pin-active-prediction-btn"
                  onClick={() =>
                    onPinMolecule({
                      name: activeLocName,
                      smiles: activeEval.smiles,
                      sourceLabel: 'Predictions',
                      targetSymbol: currentRun.target.symbol,
                    })
                  }
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    pinnedSmilesSet?.has(activeEval.smiles)
                      ? 'bg-blue-50 text-blue-800 border-blue-300'
                      : 'bg-white text-slate-700 hover:bg-slate-50 border-slate-300'
                  }`}
                >
                  <Pin className="w-3 h-3" />
                  <span>
                    {pinnedSmilesSet?.has(activeEval.smiles)
                      ? v116Focus.pinnedBtn
                      : v116Focus.pinBtn}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onInspectMolecule(activeEval.smiles, activeLocName)}
                className="text-xs font-medium text-blue-700 hover:underline cursor-pointer whitespace-nowrap"
              >
                {t.predictions.inspectInExplorer}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
            <div className="md:col-span-7">
              <AdmetRadarChart
                primary={activeEval}
                comparison={currentRun.evaluations[0]}
              />
            </div>
            <div className="md:col-span-5 space-y-3">
              <Molecule2DViewer
                graph={activeEval.graph}
                title={activeLocName}
                heightClass="h-[190px]"
                compact
              />
              <div className="text-xs space-y-1.5 bg-slate-50 border border-slate-200 rounded p-3">
                <div className="font-semibold text-slate-800">
                  {t.predictions.alertsDetected} ({activeEval.tox21.structuralAlerts.length})
                </div>
                {activeEval.tox21.structuralAlerts.length === 0 ? (
                  <p className="text-emerald-700">{t.predictions.noAlerts}</p>
                ) : (
                  <ul className="space-y-1 text-amber-800">
                    {activeEval.tox21.structuralAlerts.map((alert) => (
                      <li key={alert}>▲ {translateStructuralAlert(alert, locale)}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>

          {/* Tox21 6-Endpoint Screening Table */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-900">
                {t.predictions.toxTableTitlePrefix} ±{(activeEval.tox21.uncertainty * 100).toFixed(1)}%)
              </h3>
              <span className="text-[11px] font-mono text-slate-500">
                {activeEval.tox21.modelName} {activeEval.tox21.modelVersion}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500">
                    <th className="py-2 pr-3">{t.predictions.colEndpoint}</th>
                    <th className="py-2 px-3 text-right">{t.predictions.colProb}</th>
                    <th className="py-2 px-3">{t.predictions.colLevel}</th>
                    <th className="py-2 pl-3">{t.predictions.colMechanism}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeEval.tox21.endpoints.map((ep) => (
                    <tr key={ep.endpoint}>
                      <td className="py-2 pr-3 whitespace-nowrap">
                        <span className="font-mono font-semibold text-slate-900">
                          {ep.endpoint}
                        </span>
                        <span className="text-slate-500 ml-1.5">
                          {translateToxEndpointLabel(ep.endpoint, ep.label, locale)}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-800">
                        {(ep.probability * 100).toFixed(1)}%
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        <span
                          className={
                            ep.riskLevel === '低风险'
                              ? 'text-emerald-700 font-medium'
                              : ep.riskLevel === '中等关注'
                                ? 'text-amber-700 font-medium'
                                : 'text-rose-700 font-medium'
                          }
                        >
                          {ep.riskLevel === '低风险'
                            ? '● '
                            : ep.riskLevel === '中等关注'
                              ? '▲ '
                              : '✖ '}
                          {translateRiskLevel(ep.riskLevel, locale)}
                        </span>
                      </td>
                      <td className="py-2 pl-3 text-slate-600">
                        {translateToxAlertReason(ep.alertReason, locale)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>
      )}

      {/* Calibrated Confidence, XAI Score Attribution & Counterfactual Sensitivity */}
      {visCore && (
        <InferenceDiagnosticsCard
          evaluation={activeEval}
          target={currentRun.target}
        />
      )}

      {/* v1.23.0: 3D Conformational Strain Energy, IMHB & Chameleonic Permeability Lab */}
      {visConformation && (
        <ConformationImhbCard
          sectionId="sec-conformation-imhb"
          evaluation={activeEval}
        />
      )}

      {/* Preclinical Oral PK/PD Plasma Curve & 24h Target Occupancy Simulator */}
      {visPkPd && (
        <div id="sec-pk-clinical" className="scroll-mt-20">
          <PkPdSimulatorCard
            evaluation={activeEval}
            target={currentRun.target}
            wetLabMeasurement={
              wetLabMeasurements.find((m) => m.moleculeId === activeEval.moleculeId) ?? null
            }
          />
        </div>
      )}

      {/* v1.20.0: Multi-Organ PBPK Tissue Partitioning (Kp / Kp,uu) & CNS-MPO Lab */}
      {visPbpk && (
        <PbpkTissueCnsCard
          sectionId="sec-pbpk-tissue"
          evaluation={activeEval}
          target={currentRun.target}
        />
      )}

      {/* Preclinical Cardiac Safety (hERG), CYP DDI Inhibition & P-gp Efflux */}
      {visSafety && (
        <div id="sec-safety-pharm" className="scroll-mt-20">
          <SafetyPharmacologyCard
            evaluation={activeEval}
            target={currentRun.target}
            wetLabOverride={
              wetLabMeasurements.find((m) => m.moleculeId === activeEval.moleculeId) ?? null
            }
          />
        </div>
      )}

      {/* FIH Human Dose Prediction & Therapeutic Index (TI) Translation */}
      {visPkPd && (
        <HumanDoseCard
          evaluations={currentRun.evaluations}
          target={currentRun.target}
          wetLabMeasurements={wetLabMeasurements}
          selectedMoleculeId={activeEval.moleculeId}
          onSelectMolecule={setSelectedMolId}
        />
      )}

      {/* Physiological pH 7.4 Ionization (pKa / LogD7.4) & Cross-Species Allometric PK */}
      {visPkPd && (
        <PkaLogDAllometryCard
          evaluation={activeEval}
          target={currentRun.target}
          wetLab={
            wetLabMeasurements.find((m) => m.moleculeId === activeEval.moleculeId) ?? null
          }
        />
      )}

      {/* v1.16.0: Phase I Dose Escalation (BOIN / 3+3) & PopPK Monte Carlo Simulator */}
      {visPopPk && (
        <PopPkPhase1Card
          candidate={activeEval}
          target={currentRun.target}
        />
      )}

      {/* v1.23.0: Virtual Patient Cohort Clinical Efficacy Waterfall & Kaplan-Meier Simulator */}
      {visEfficacy && (
        <ClinicalEfficacyWaterfallCard
          sectionId="sec-clinical-efficacy"
          evaluation={activeEval}
          target={currentRun.target}
        />
      )}

      {/* v1.27.0 + v1.28.0: Consolidated Multi-Objective Pareto Frontier & MMP ΔΔG Analyzer + Tanimoto SAR Matrix */}
      {visSar && (
        <div id="sec-sar-mmp" className="space-y-6 scroll-mt-20">
          <ParetoMmpAnalyzerCard
            evaluations={currentRun.evaluations}
            target={currentRun.target}
            onSelectMolecule={setSelectedMolId}
            onAddToPool={
              onAddCandidate
                ? (name, smiles) => {
                    onAddCandidate(name, smiles);
                  }
                : undefined
            }
          />
          <TanimotoSarCard
            evaluations={currentRun.evaluations}
            onSelectMolecule={setSelectedMolId}
          />
        </div>
      )}

      {/* Bayesian Active Learning & Expected Information Gain (EI / UCB) */}
      {visActiveLearn && (
        <ActiveLearningCard
          evaluations={currentRun.evaluations}
          target={currentRun.target}
          selectedMoleculeId={activeEval.moleculeId}
          onSelectMolecule={setSelectedMolId}
        />
      )}

      {/* v1.28.0: CRO Wet-Lab Batch Import & QSAR Self-Calibration Loop + Single-Point DMTA Feedback */}
      {visWetLab && (
        <div id="sec-wetlab" className="space-y-6 scroll-mt-20">
          {onUpdateElnBatches && (
            <ElnExperimentLedgerCard
              target={currentRun.target}
              evaluations={currentRun.evaluations}
              batches={elnBatches}
              onUpdateBatches={onUpdateElnBatches}
              onSyncMeasurementToQsar={onSyncElnMeasurementToQsar}
            />
          )}
          <WetLabBatchCalibrationCard
            sectionId="sec-wetlab-batch"
            evaluations={currentRun.evaluations}
            target={currentRun.target}
            wetLabMeasurements={wetLabMeasurements}
            onUpdateWetLabMeasurements={onUpdateWetLabMeasurements}
          />
          <WetLabCalibrationCard
            evaluations={currentRun.evaluations}
            target={currentRun.target}
            selectedMoleculeId={activeEval.moleculeId}
            onSelectMolecule={setSelectedMolId}
            measurements={wetLabMeasurements}
            onUpdateMeasurements={onUpdateWetLabMeasurements}
          />
        </div>
      )}

      {/* Live EBI ChEMBL Experimental Bioactivity (IC50/Ki) Lookup */}
      {visWetLab && (
        <ChemblBioactivityCard
          target={currentRun.target}
          activeMoleculeId={activeEval.moleculeId}
          activeMoleculeName={activeLocName}
          wetLabMeasurements={wetLabMeasurements}
          onUpdateWetLabMeasurements={onUpdateWetLabMeasurements}
          onInspectMolecule={onInspectMolecule}
          onAddCandidate={onAddCandidate}
        />
      )}

      {/* Multi-Target Cross-Selectivity Matrix */}
      {visSar && (
        <SelectivityMatrixCard
          evaluations={currentRun.evaluations}
          primaryTarget={currentRun.target}
          availableTargets={availableTargets}
          selectedMoleculeId={activeEval.moleculeId}
          onSelectMolecule={setSelectedMolId}
        />
      )}

      {/* Target Product Profile (TPP) Go/No-Go Compliance Matrix & Veto Attribution */}
      {visWetLab && (
        <TppComplianceCard
          evaluations={currentRun.evaluations}
          target={currentRun.target}
          mpoConfig={mpoConfig}
          wetLabMeasurements={wetLabMeasurements}
          selectedMoleculeId={activeEval.moleculeId}
          onSelectMolecule={setSelectedMolId}
        />
      )}

      {/* Virtual Off-Target SafetyScreen-8 & Retrosynthetic Feasibility */}
      {visOffTarget && (
        <OffTargetSynthesisCard
          evaluation={activeEval}
          moleculeDisplayName={activeLocName}
        />
      )}

      {/* v1.15.0: Clinical Resistance Mutation & Paralog Isoform Selectivity Lab */}
      {visResistance && (
        <div id="sec-resistance" className="scroll-mt-20">
          <ResistanceAndParalogLabCard
            candidate={activeEval}
            target={currentRun.target}
          />
        </div>
      )}

      {/* v1.15.0: BCS Biopharmaceutics & CMC Formulation Strategy Advisor */}
      {visBcs && (
        <div id="sec-bcs" className="scroll-mt-20">
          <BcsFormulationCard
            candidate={activeEval}
            target={currentRun.target}
          />
        </div>
      )}

      {/* v1.16.0: Process Chemistry Scale-Up Route, PMI Green Metrics & CRO Synthesis RFQ */}
      {visProcess && (
        <ProcessChemRfqCard
          smiles={activeEval.smiles}
          moleculeName={activeLocName}
          targetSymbol={currentRun.target.symbol}
        />
      )}

      {/* v1.17.0: IND-Enabling 28-Day GLP Toxicology, Critical-Path Gantt & Budget Planner */}
      {visIndGlp && (
        <IndGlpToxGanttCard
          candidate={activeEval}
          target={currentRun.target}
        />
      )}

      {/* v1.17.0: Stereochemistry Audit, Chiral Switch & Atropisomer Lab */}
      {visStereo && (
        <StereochemistryLabCard
          smiles={activeEval.smiles}
          moleculeName={activeLocName}
          target={currentRun.target}
        />
      )}

      {/* v1.18.0: Covalent Warhead Kinetics (k_inact / K_I) & Reversible-Covalent Lab */}
      {visCovalent && (
        <CovalentWarheadLabCard
          smiles={activeEval.smiles}
          moleculeName={activeLocName}
          target={currentRun.target}
        />
      )}

      {/* v1.18.0: On-Target Safety, Organ Expression Atlas & Human Genetic Evidence */}
      {visOnTarget && <OnTargetSafetyCard target={currentRun.target} />}

      {/* v1.19.0: Clinical DDI (CYP Inhibition/TDI/Induction + Transporters + Co-Medications) */}
      {visDdi && (
        <ClinicalDdiLabCard
          sectionId="sec-ddi-lab"
          evaluation={activeEval}
          target={currentRun.target}
        />
      )}

      {/* v1.20.0: Reactive Metabolite (GSH Trapping) & Idiosyncratic DILI (DILI-Sim / BSEP) */}
      {visDili && (
        <ReactiveMetaboliteDiliCard
          sectionId="sec-reactive-dili"
          evaluation={activeEval}
          target={currentRun.target}
        />
      )}

      {/* v1.19.0: CMC Salt/Co-Crystal Screening, FaSSIF Food Effect & Forced Degradation */}
      {visSaltCmc && (
        <SaltFormulationDegradationCard
          sectionId="sec-salt-cmc"
          evaluation={activeEval}
          target={currentRun.target}
        />
      )}

      {/* v1.20.0: ICH M7 Mutagenic Impurity & Nitrosamine (NDSRI / CPCA) Compliance Lab */}
      {visIchM7 && (
        <IchM7NitrosamineCard
          sectionId="sec-ich-m7"
          evaluation={activeEval}
          target={currentRun.target}
        />
      )}

      {/* Unified Next-Gen Modality Lab (bRo5 PROTAC Degrader & ADC Linker-Payload) */}
      {visModality && (
        <ModalityDesignLabCard
          sectionId="sec-modality-design"
          evaluation={activeEval}
          target={currentRun.target}
        />
      )}

      {/* Unified Batch SAR Activity Cliff (SALI) Analyzer */}
      {visSarCliff && (
        <SarActivityCliffCard
          sectionId="sec-sar-cliff"
          evaluations={currentRun.evaluations}
        />
      )}

      {/* v1.22.0: Multi-Dose Steady-State PK & Missed-Dose Simulator */}
      {visSteadyPk && (
        <SteadyStatePkCard
          sectionId="sec-steady-pk"
          evaluation={activeEval}
          target={currentRun.target}
        />
      )}

      {/* v1.21.0: ICH S10 Phototoxicity & ICH S5 Reproductive/EFD Safety Lab */}
      {visIchS10 && (
        <IchS10S5SafetyCard
          sectionId="sec-ich-s10-s5"
          evaluation={activeEval}
          target={currentRun.target}
        />
      )}

      {/* v1.21.0: Clinical Pharmacology Food Effect & Special Populations Dosing Lab */}
      {visFoodPop && (
        <FoodEffectSpecialPopCard
          sectionId="sec-food-pop"
          evaluation={activeEval}
          target={currentRun.target}
        />
      )}

      {/* v1.21.0: Companion Diagnostics (CDx) & Patient Stratification Screening Funnel */}
      {visCdx && (
        <CdxScreeningFunnelCard
          sectionId="sec-cdx-funnel"
          evaluation={activeEval}
          target={currentRun.target}
        />
      )}

      {/* v1.22.0: Global Competitive Landscape & FDA/NMPA/EMA Accelerated Pathways */}
      {visGlobalReg && (
        <GlobalRegulatoryCard
          sectionId="sec-global-reg"
          evaluation={activeEval}
          target={currentRun.target}
        />
      )}

      {/* v1.23.0: Global Market Access, Net Pricing & 10-Year Peak Sales / LoE Model */}
      {visCommercial && (
        <CommercialAccessCard
          sectionId="sec-commercial-access"
          evaluation={activeEval}
          target={currentRun.target}
        />
      )}

      {/* v1.19.0: Phase II PoC Sample Size, Biomarker Stratification & PoS / eNPV */}
      {visPhase2 && (
        <Phase2TrialPosEnpvCard
          sectionId="sec-phase2-enpv"
          evaluation={activeEval}
          target={currentRun.target}
        />
      )}

      {/* v1.14.0: Combination Therapy Synergy/DDI & Batch Wet-Lab CSV Parity Benchmark */}
      {visWetLab && (
        <ComboAndBenchmarkCard
          evaluations={currentRun.evaluations}
          target={currentRun.target}
        />
      )}

      {/* v1.32.0: Closed-Loop DMTA Wet-Lab Residual Evolution & Lineage Tree */}
      <DmtaClosedLoopLineageCard
        target={currentRun.target}
        evaluations={currentRun.evaluations}
        wetLabMeasurements={wetLabMeasurements}
        onUpdateWetLabMeasurements={onUpdateWetLabMeasurements}
        onAddCandidate={onAddCandidate}
        locale={locale}
      />

      {/* v1.35.0: Wet-Lab Closed-Loop MMP Activity Cliffs, DMPK SoM/PK Simulator & Live PubChem FTO */}
      <Suspense fallback={null}>
        <MmpActivityCliffSarCard
          evaluations={currentRun.evaluations}
          activeMoleculeId={activeEval.moleculeId}
          onSelectCandidate={setSelectedMolId}
        />
        <DmpkSomPkSimulatorCard
          evaluation={activeEval}
          onAddCandidate={
            onAddCandidate
              ? (name, smiles) => {
                  onAddCandidate(name, smiles);
                }
              : undefined
          }
        />
        <LivePubChemFtoCard
          evaluation={activeEval}
          targetSymbol={currentRun.target.symbol}
          onAddCandidate={
            onAddCandidate
              ? (name, smiles) => {
                  onAddCandidate(name, smiles);
                }
              : undefined
          }
        />
      </Suspense>

      {/* v1.34.0: Molecule-Level Team Review Thread (Firestore + LocalStorage Persisted) */}
      <MoleculeReviewThreadCard
        targetSymbol={currentRun.target.symbol}
        moleculeName={activeLocName}
        smiles={activeEval.smiles}
        mpoScore={activeEval.compositeScore}
        locale={locale}
      />

      {/* Full Batch Comparison Matrix */}
      <section
        id="sec-batch-table"
        aria-label={t.predictions.batchAria}
        className="bg-white border border-slate-200 rounded-lg p-5 space-y-4 scroll-mt-20"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {t.predictions.batchTitle}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {t.predictions.batchSubtitle}
            </p>
          </div>
          <div
            role="group"
            aria-label={t.predictions.sortAria}
            className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md"
          >
            {(
              [
                ['rank', t.predictions.sortRank],
                ['safety_first', locale === 'en' ? 'Safety-First ★' : '安全性优先 ★'],
                ['logS', t.predictions.sortLogS],
                ['tox', t.predictions.sortTox],
                ['qed', t.predictions.sortQed],
                ['mw', t.predictions.sortMw],
              ] as [SortKey, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                data-testid={key === 'safety_first' ? 'predictions-safety-first-btn' : undefined}
                onClick={() => setSortBy(key)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                  sortBy === key
                    ? key === 'safety_first'
                      ? 'bg-emerald-700 text-white shadow-xs'
                      : 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* v1.31.0 (#16c): High-ALERT Warning Banner if #1 Ranked Candidate Has >=4/8 SafetyScreen Alerts */}
        {(() => {
          const topEv = sortedEvaluations[0];
          const topRating = topEv ? safetyRatingByMolId.get(topEv.moleculeId) : undefined;
          if (!topEv || !topRating || !topRating.highAlertWarning) return null;
          return (
            <div
              data-testid="predictions-lead-high-alert-warning"
              className="rounded-lg bg-rose-600 text-white px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-amber-200" />
                <span>
                  {locale === 'en'
                    ? `#1 Candidate (${localizeCandidateName(topEv.moleculeId, topEv.name, locale)}) triggers ${topRating.alertCount}/8 SafetyScreen-8 alerts (${topRating.highRiskCount} HIGH).`
                    : `高脱靶风险警示：当前 #1 候选（${localizeCandidateName(topEv.moleculeId, topEv.name, locale)}）存在 ${topRating.alertCount}/8 项 SafetyScreen-8 告警（${topRating.highRiskCount} 项高危）。`}
                </span>
              </div>
              {sortBy !== 'safety_first' && (
                <button
                  type="button"
                  onClick={() => setSortBy('safety_first')}
                  className="px-2.5 py-1 rounded bg-white text-rose-800 hover:bg-rose-50 font-bold text-[11px] cursor-pointer"
                >
                  {locale === 'en' ? 'Switch to Safety-First' : '切换安全性优先排序'}
                </button>
              )}
            </div>
          );
        })()}

        <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 bg-white z-10">
              <tr className="border-b border-slate-200 text-[11px] text-slate-500">
                <th className="py-2.5 pr-3">{t.workspace.colRank}</th>
                <th className="py-2.5 px-3">{t.workspace.colCandidate}</th>
                <th className="py-2.5 px-3 text-right">{t.workspace.colMw}</th>
                <th className="py-2.5 px-3 text-right">cLogP</th>
                <th className="py-2.5 px-3 text-right">TPSA (Å²)</th>
                <th className="py-2.5 px-3 text-right">{t.workspace.colEsol}</th>
                <th className="py-2.5 px-3 text-right">{t.workspace.colTox21}</th>
                <th className="py-2.5 px-3 text-center">SafetyScreen-8 ★</th>
                <th className="py-2.5 px-3 text-right">QED</th>
                <th className="py-2.5 px-3">{t.predictions.colAd}</th>
                <th className="py-2.5 pl-3 text-right">{t.predictions.colScore}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleBatchEvaluations.map((ev, rowIdx) => {
                const isSelected = ev.moleculeId === activeEval.moleculeId;
                const locName = localizeCandidateName(ev.moleculeId, ev.name, locale);
                const sRating = safetyRatingByMolId.get(ev.moleculeId);
                return (
                  <tr
                    key={ev.moleculeId}
                    onClick={() => setSelectedMolId(ev.moleculeId)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-blue-50/50' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className={`${compactBatchRows ? 'py-1.5' : 'py-2.5'} pr-3 font-mono font-semibold tabular-nums text-slate-900`}>
                      #{sortBy === 'safety_first' ? rowIdx + 1 : ev.rank}
                    </td>
                    <td className={`${compactBatchRows ? 'py-1.5' : 'py-2.5'} px-3`}>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-medium text-slate-900">{locName}</span>
                        {sRating?.highAlertWarning && (
                          <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-300 text-[9.5px] font-bold">
                            ⚠ {sRating.alertCount}/8 ALERT
                          </span>
                        )}
                      </div>
                      {!compactBatchRows && (
                        <div className="text-[11px] font-mono text-slate-400">
                          {ev.descriptors.formula} · Lipinski {ev.descriptors.lipinski.violations} {t.workspace.violationsText}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {ev.descriptors.molecularWeight.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {ev.descriptors.logP.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {ev.descriptors.tpsa.toFixed(1)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {ev.esol.logS.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      <span
                        className={
                          ev.tox21.overallRiskLevel === '低风险'
                            ? 'text-emerald-700'
                            : ev.tox21.overallRiskLevel === '中等关注'
                              ? 'text-amber-700'
                              : 'text-rose-700'
                        }
                      >
                        {(ev.tox21.overallRiskScore * 100).toFixed(1)}%
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono whitespace-nowrap">
                      {sRating ? (
                        <div>
                          <div className="text-amber-500 text-[11px] leading-none">
                            {'★'.repeat(sRating.stars)}
                            {'☆'.repeat(5 - sRating.stars)}
                          </div>
                          <div
                            className={`text-[10px] font-semibold mt-0.5 ${
                              sRating.highAlertWarning ? 'text-rose-700' : 'text-emerald-700'
                            }`}
                          >
                            {8 - sRating.alertCount}/8 ({sRating.alertCount} ALERT)
                          </div>
                        </div>
                      ) : (
                        '-'
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {ev.descriptors.qedEstimate.toFixed(3)}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                      {translateApplicabilityDomain(ev.esol.applicabilityDomain, locale)}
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

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs text-slate-600">
          <div className="flex items-center gap-3">
            <span className="font-mono tabular-nums text-[11px]">
              {batchPageSize === 'all'
                ? `1–${sortedEvaluations.length} / ${sortedEvaluations.length}`
                : `${(safeBatchPage - 1) * batchPageSize + 1}–${Math.min(
                    safeBatchPage * batchPageSize,
                    sortedEvaluations.length
                  )} / ${sortedEvaluations.length}`}
            </span>
            <button
              type="button"
              data-testid="toggle-compact-batch-btn"
              onClick={() => setCompactBatchRows((v) => !v)}
              className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              {compactBatchRows
                ? locale === 'en'
                  ? 'Compact View: ON'
                  : '摘要精简视图：开'
                : locale === 'en'
                  ? 'Detail View'
                  : '标准详细视图'}
            </button>
          </div>
          <div className="flex items-center gap-2">
            <select
              aria-label="Batch matrix page size"
              data-testid="batch-page-size-select"
              value={String(batchPageSize)}
              onChange={(e) => {
                const v = e.target.value;
                setBatchPageSize(v === 'all' ? 'all' : (Number(v) as 8 | 20 | 50));
                setBatchPage(1);
              }}
              className="h-7 px-2 text-[11px] font-mono bg-white border border-slate-200 rounded text-slate-700"
            >
              <option value="8">8 / {locale === 'en' ? 'page' : '页'}</option>
              <option value="20">20 / {locale === 'en' ? 'page' : '页'}</option>
              <option value="50">50 / {locale === 'en' ? 'page' : '页'}</option>
              <option value="all">
                {locale === 'ja'
                  ? `全件 (${sortedEvaluations.length})`
                  : locale === 'en'
                    ? `All (${sortedEvaluations.length})`
                    : `全部 (${sortedEvaluations.length})`}
              </option>
            </select>
            {batchPageSize !== 'all' && batchTotalPages > 1 && (
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  disabled={safeBatchPage <= 1}
                  onClick={() => setBatchPage((p) => Math.max(1, p - 1))}
                  className="h-7 px-2 rounded border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  ←
                </button>
                <span className="font-mono tabular-nums text-[11px] px-1">
                  {safeBatchPage} / {batchTotalPages}
                </span>
                <button
                  type="button"
                  disabled={safeBatchPage >= batchTotalPages}
                  onClick={() => setBatchPage((p) => Math.min(batchTotalPages, p + 1))}
                  className="h-7 px-2 rounded border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  →
                </button>
              </div>
            )}
          </div>
        </div>
      </section>
      {/* v1.21.0: Printable Executive PDF Dossier Modal */}
      {dossierOpen && (
        <PrintableDossierModal
          isOpen={dossierOpen}
          onClose={() => setDossierOpen(false)}
          evaluation={activeEval}
          target={currentRun.target}
        />
      )}
    </div>
    </Suspense>
  );
};
