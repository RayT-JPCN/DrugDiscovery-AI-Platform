import React, { useMemo, useState } from 'react';
import { Download, Layers, Pin, Presentation } from 'lucide-react';
import { AdmetRadarChart, EsolSolubilityChart } from './ScientificCharts';
import { ParetoFrontCard, TanimotoSarCard } from './AnalyticsVisualizations';
import { SelectivityMatrixCard } from './SelectivityMatrixCard';
import { InferenceDiagnosticsCard } from './InferenceDiagnosticsCard';
import { ActiveLearningCard } from './ActiveLearningCard';
import { PkPdSimulatorCard } from './PkPdSimulatorCard';
import { WetLabCalibrationCard } from './WetLabCalibrationCard';
import { MpoOptimizerCard } from './MpoOptimizerCard';
import { MmpActivityCliffCard } from './MmpActivityCliffCard';
import { SafetyPharmacologyCard } from './SafetyPharmacologyCard';
import { HumanDoseCard } from './HumanDoseCard';
import { PkaLogDAllometryCard } from './PkaLogDAllometryCard';
import { OffTargetSynthesisCard } from './OffTargetSynthesisCard';
import { ModalityLabCard } from './ModalityLabCard';
import { ComboAndBenchmarkCard } from './ComboAndBenchmarkCard';
import { ResistanceAndParalogLabCard } from './ResistanceAndParalogLabCard';
import { BcsFormulationCard } from './BcsFormulationCard';
import { PopPkPhase1Card } from './PopPkPhase1Card';
import { ProcessChemRfqCard } from './ProcessChemRfqCard';
import { IndGlpToxGanttCard } from './IndGlpToxGanttCard';
import { StereochemistryLabCard } from './StereochemistryLabCard';
import { CovalentWarheadLabCard } from './CovalentWarheadLabCard';
import { OnTargetSafetyCard } from './OnTargetSafetyCard';
import { ClinicalDdiLabCard } from './ClinicalDdiLabCard';
import { SaltFormulationDegradationCard } from './SaltFormulationDegradationCard';
import { Phase2TrialPosEnpvCard } from './Phase2TrialPosEnpvCard';
import { SectionTocNavigator, type TocSectionItem } from './SectionTocNavigator';
import { ChemblBioactivityCard } from './ChemblBioactivityCard';
import { TppComplianceCard } from './TppComplianceCard';
import { Molecule2DViewer } from './Molecule2DViewer';
import { useI18n } from '../i18n/I18nContext';
import { V111_COPY } from '../i18n/v111Translations';
import { V112_COPY } from '../i18n/v112Translations';
import { V116_COPY } from '../i18n/v116Translations';
import { V118_COPY } from '../i18n/v118Translations';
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
}

type SortKey = 'rank' | 'mw' | 'logS' | 'tox' | 'qed';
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
}) => {
  const { locale, t } = useI18n();
  const v112Tabs = V112_COPY[locale].predTabs;
  const v116Focus = V116_COPY[locale].compareAndFocus;
  const v118Briefing = V118_COPY[locale].briefingDeck;
  const [selectedMolId, setSelectedMolId] = useState<string>(
    currentRun.evaluations[0]?.moleculeId ?? ''
  );
  const [sortBy, setSortBy] = useState<SortKey>('rank');
  const [sectionGroup, setSectionGroup] = useState<PredictionSectionGroup>('all');
  const [stagePreset, setStagePreset] = useState<DiscoveryStagePreset>('all');

  const showCore =
    stagePreset === 'all'
      ? sectionGroup === 'all' || sectionGroup === 'core'
      : stagePreset === 'hit' || stagePreset === 'lead';
  const showClinical =
    stagePreset === 'all'
      ? sectionGroup === 'all' || sectionGroup === 'clinical'
      : stagePreset === 'pcc';
  const showSafety =
    stagePreset === 'all'
      ? sectionGroup === 'all' || sectionGroup === 'core' || sectionGroup === 'clinical'
      : stagePreset === 'lead' || stagePreset === 'pcc';
  const showSar =
    stagePreset === 'all'
      ? sectionGroup === 'all' || sectionGroup === 'sar'
      : stagePreset === 'lead';
  const showWetLab =
    stagePreset === 'all'
      ? sectionGroup === 'all' || sectionGroup === 'wetlab'
      : stagePreset === 'pcc';
  const showOffTargetModality =
    stagePreset === 'all'
      ? sectionGroup === 'all' || sectionGroup === 'core'
      : stagePreset === 'hit';

  const [activeTocId, setActiveTocId] = useState<string | null>(null);

  const jumpToSection = (sectionId: string) => {
    setActiveTocId(sectionId);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const tocItems = useMemo<TocSectionItem[]>(() => {
    const raw: Array<TocSectionItem & { visible: boolean }> = [
      { id: 'sec-core-ml', label: v116Focus.tocCore, group: 'core', keywords: 'esol tox21 admet mpo', visible: showCore },
      { id: 'sec-sar-mmp', label: v116Focus.tocSar, group: 'core', keywords: 'sar mmp cliff pareto tanimoto', visible: showSar },
      { id: 'sec-batch-table', label: v116Focus.tocBatch, group: 'core', keywords: 'matrix rank table', visible: true },
      { id: 'sec-pk-clinical', label: v116Focus.tocPkClinical, group: 'dmpk', keywords: 'pk pd fih dose allometry herg', visible: showClinical },
      {
        id: 'sec-ddi-lab',
        label: locale === 'en' ? 'Clinical DDI & Transporters' : locale === 'ja' ? '臨床DDI・トランスポーター' : '临床 DDI 与转运体',
        group: 'dmpk',
        keywords: 'ddi cyp3a4 cyp2d6 p-gp bcrp oatp ppi midazolam warfarin',
        visible: showClinical,
      },
      { id: 'sec-resistance', label: v116Focus.tocResistance, group: 'dmpk', keywords: 'mutation resistance paralog selectivity', visible: showClinical },
      {
        id: 'sec-covalent-lab',
        label: locale === 'en' ? 'Covalent Kinetics' : locale === 'ja' ? '共有結合弾頭' : '共价弹头动力学',
        group: 'dmpk',
        keywords: 'covalent warhead kinact ki gsh',
        visible: showClinical,
      },
      {
        id: 'sec-ontarget-safety',
        label: locale === 'en' ? 'On-Target Safety' : locale === 'ja' ? 'オンターゲット毒性' : '靶点内源毒性',
        group: 'dmpk',
        keywords: 'organ gtex pli gwas safety genetic',
        visible: showClinical,
      },
      { id: 'sec-bcs', label: v116Focus.tocBcs, group: 'cmc', keywords: 'bcs formulation oral bioavailability', visible: showClinical },
      {
        id: 'sec-salt-cmc',
        label: locale === 'en' ? 'Salt, FaSSIF & Degradation' : locale === 'ja' ? '塩型・溶出・強制分解' : '盐型溶出与强制降解',
        group: 'cmc',
        keywords: 'salt cocrystal fassif fessif food ich q1a stability degradation',
        visible: showClinical,
      },
      { id: 'sec-process-rfq', label: v116Focus.tocProcessRfq, group: 'cmc', keywords: 'process pmi cro rfq gmp', visible: showClinical },
      {
        id: 'sec-stereo-lab',
        label: locale === 'en' ? 'Stereochemistry' : locale === 'ja' ? '立体化学・キラル' : '手性立体化学',
        group: 'cmc',
        keywords: 'chiral enantiomer racemization atropisomer',
        visible: showClinical,
      },
      { id: 'sec-poppk-phase1', label: v116Focus.tocPopPk, group: 'clinical', keywords: 'phase 1 boin 3+3 poppk mabel rp2d', visible: showClinical },
      {
        id: 'sec-phase2-enpv',
        label: locale === 'en' ? 'Phase II PoC & eNPV' : locale === 'ja' ? 'Phase II 症例数・eNPV' : 'Phase II 样本量与 eNPV',
        group: 'clinical',
        keywords: 'phase 2 poc sample size power biomarker cdx pos loa rnpv enpv',
        visible: showClinical,
      },
      {
        id: 'sec-ind-glp',
        label: locale === 'en' ? 'IND GLP & Gantt' : locale === 'ja' ? 'GLP 毒性・日程' : 'IND 毒理与甘特图',
        group: 'clinical',
        keywords: 'ind glp noael hed gantt budget',
        visible: showClinical,
      },
      { id: 'sec-wetlab', label: v116Focus.tocWetLab, group: 'clinical', keywords: 'wetlab tpp benchmark combo', visible: showWetLab },
    ];
    return raw.filter((item) => item.visible);
  }, [locale, v116Focus, showCore, showClinical, showSar, showWetLab]);

  const benchmarks = useMemo(() => getLocalizedBenchmarks(locale), [locale]);

  const activeEval = useMemo(() => {
    return (
      currentRun.evaluations.find((e) => e.moleculeId === selectedMolId) ??
      currentRun.evaluations[0] ??
      null
    );
  }, [currentRun.evaluations, selectedMolId]);

  const sortedEvaluations = useMemo(() => {
    const copy = [...currentRun.evaluations];
    copy.sort((a, b) => {
      if (sortBy === 'rank') return a.rank - b.rank;
      if (sortBy === 'mw') return a.descriptors.molecularWeight - b.descriptors.molecularWeight;
      if (sortBy === 'logS') return b.esol.logS - a.esol.logS;
      if (sortBy === 'tox') return a.tox21.overallRiskScore - b.tox21.overallRiskScore;
      return b.descriptors.qedEstimate - a.descriptors.qedEstimate;
    });
    return copy;
  }, [currentRun.evaluations, sortBy]);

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
    a.download = `${currentRun.researchId}_${currentRun.target.symbol}_full_matrix.csv`;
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
                    setStagePreset(presetKey);
                    setSectionGroup('all');
                  }}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                    active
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
              const active = stagePreset === 'all' && sectionGroup === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`pred-subtab-${key}`}
                  onClick={() => {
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

        {/* v1.19.0: Sticky Collapsible Section Outline & Keyword Navigator */}
      </div>

      <SectionTocNavigator
        items={tocItems}
        activeId={activeTocId}
        onJump={jumpToSection}
      />

      {/* Model Registry Provenance Strip */}
      {showCore && (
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
      {showCore && (
        <MpoOptimizerCard mpoConfig={mpoConfig} onChangeMpo={onChangeMpo} />
      )}

      {/* Main Split: ESOL Uncertainty Scale + Active Molecule ADMET Radar & Tox21 Matrix */}
      {showCore && (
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
      {showCore && (
        <InferenceDiagnosticsCard
          evaluation={activeEval}
          target={currentRun.target}
        />
      )}

      {/* Preclinical Oral PK/PD Plasma Curve & 24h Target Occupancy Simulator */}
      {showClinical && (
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

      {/* Preclinical Cardiac Safety (hERG), CYP DDI Inhibition & P-gp Efflux */}
      {showSafety && (
        <SafetyPharmacologyCard
          evaluation={activeEval}
          target={currentRun.target}
          wetLabOverride={
            wetLabMeasurements.find((m) => m.moleculeId === activeEval.moleculeId) ?? null
          }
        />
      )}

      {/* FIH Human Dose Prediction & Therapeutic Index (TI) Translation */}
      {showClinical && (
        <HumanDoseCard
          evaluations={currentRun.evaluations}
          target={currentRun.target}
          wetLabMeasurements={wetLabMeasurements}
          selectedMoleculeId={activeEval.moleculeId}
          onSelectMolecule={setSelectedMolId}
        />
      )}

      {/* Physiological pH 7.4 Ionization (pKa / LogD7.4) & Cross-Species Allometric PK */}
      {showClinical && (
        <PkaLogDAllometryCard
          evaluation={activeEval}
          target={currentRun.target}
          wetLab={
            wetLabMeasurements.find((m) => m.moleculeId === activeEval.moleculeId) ?? null
          }
        />
      )}

      {/* v1.16.0: Phase I Dose Escalation (BOIN / 3+3) & PopPK Monte Carlo Simulator */}
      {showClinical && (
        <PopPkPhase1Card
          candidate={activeEval}
          target={currentRun.target}
        />
      )}

      {/* Multi-Objective Pareto Front & Morgan Tanimoto SAR Matrix */}
      {showSar && (
        <div id="sec-sar-mmp" className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start scroll-mt-20">
          <div className="xl:col-span-6">
            <ParetoFrontCard
              evaluations={currentRun.evaluations}
              selectedId={activeEval.moleculeId}
              onSelect={setSelectedMolId}
            />
          </div>
          <div className="xl:col-span-6">
            <TanimotoSarCard
              evaluations={currentRun.evaluations}
              onSelectMolecule={setSelectedMolId}
            />
          </div>
        </div>
      )}

      {/* Matched Molecular Pairs (MMP) & Activity Cliff (SALI) Analyzer */}
      {showSar && (
        <MmpActivityCliffCard
          evaluations={currentRun.evaluations}
          target={currentRun.target}
          onSelectMolecule={setSelectedMolId}
        />
      )}

      {/* Bayesian Active Learning & Expected Information Gain (EI / UCB) */}
      {(showSar || showWetLab) && (
        <ActiveLearningCard
          evaluations={currentRun.evaluations}
          target={currentRun.target}
          selectedMoleculeId={activeEval.moleculeId}
          onSelectMolecule={setSelectedMolId}
        />
      )}

      {/* DMTA Wet-Lab Assay Feedback & Online Bayesian Calibration */}
      {showWetLab && (
        <div id="sec-wetlab" className="scroll-mt-20">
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
      {showWetLab && (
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
      {showSar && (
        <SelectivityMatrixCard
          evaluations={currentRun.evaluations}
          primaryTarget={currentRun.target}
          availableTargets={availableTargets}
          selectedMoleculeId={activeEval.moleculeId}
          onSelectMolecule={setSelectedMolId}
        />
      )}

      {/* Target Product Profile (TPP) Go/No-Go Compliance Matrix & Veto Attribution */}
      {showWetLab && (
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
      {showOffTargetModality && (
        <OffTargetSynthesisCard
          evaluation={activeEval}
          moleculeDisplayName={activeLocName}
        />
      )}

      {/* v1.14.0: Next-Gen Modality Dry-Lab (PROTAC Degrader & ADC Payload-Linker) */}
      {showOffTargetModality && (
        <ModalityLabCard evaluations={currentRun.evaluations} />
      )}

      {/* v1.15.0: Clinical Resistance Mutation & Paralog Isoform Selectivity Lab */}
      {showClinical && (
        <div id="sec-resistance" className="scroll-mt-20">
          <ResistanceAndParalogLabCard
            candidate={activeEval}
            target={currentRun.target}
          />
        </div>
      )}

      {/* v1.15.0: BCS Biopharmaceutics & CMC Formulation Strategy Advisor */}
      {showClinical && (
        <div id="sec-bcs" className="scroll-mt-20">
          <BcsFormulationCard
            candidate={activeEval}
            target={currentRun.target}
          />
        </div>
      )}

      {/* v1.16.0: Process Chemistry Scale-Up Route, PMI Green Metrics & CRO Synthesis RFQ */}
      {showClinical && (
        <ProcessChemRfqCard
          smiles={activeEval.smiles}
          moleculeName={activeLocName}
          targetSymbol={currentRun.target.symbol}
        />
      )}

      {/* v1.17.0: IND-Enabling 28-Day GLP Toxicology, Critical-Path Gantt & Budget Planner */}
      {showClinical && (
        <IndGlpToxGanttCard
          candidate={activeEval}
          target={currentRun.target}
        />
      )}

      {/* v1.17.0: Stereochemistry Audit, Chiral Switch & Atropisomer Lab */}
      {showClinical && (
        <StereochemistryLabCard
          smiles={activeEval.smiles}
          moleculeName={activeLocName}
          target={currentRun.target}
        />
      )}

      {/* v1.18.0: Covalent Warhead Kinetics (k_inact / K_I) & Reversible-Covalent Lab */}
      {showClinical && (
        <CovalentWarheadLabCard
          smiles={activeEval.smiles}
          moleculeName={activeLocName}
          target={currentRun.target}
        />
      )}

      {/* v1.18.0: On-Target Safety, Organ Expression Atlas & Human Genetic Evidence */}
      {showClinical && <OnTargetSafetyCard target={currentRun.target} />}

      {/* v1.19.0: Clinical DDI (CYP Inhibition/TDI/Induction + Transporters + Co-Medications) */}
      {showClinical && (
        <ClinicalDdiLabCard
          sectionId="sec-ddi-lab"
          evaluation={activeEval}
          target={currentRun.target}
        />
      )}

      {/* v1.19.0: CMC Salt/Co-Crystal Screening, FaSSIF Food Effect & Forced Degradation */}
      {showClinical && (
        <SaltFormulationDegradationCard
          sectionId="sec-salt-cmc"
          evaluation={activeEval}
          target={currentRun.target}
        />
      )}

      {/* v1.19.0: Phase II PoC Sample Size, Biomarker Stratification & PoS / eNPV */}
      {showClinical && (
        <Phase2TrialPosEnpvCard
          sectionId="sec-phase2-enpv"
          evaluation={activeEval}
          target={currentRun.target}
        />
      )}

      {/* v1.14.0: Combination Therapy Synergy/DDI & Batch Wet-Lab CSV Parity Benchmark */}
      {showWetLab && (
        <ComboAndBenchmarkCard
          evaluations={currentRun.evaluations}
          target={currentRun.target}
        />
      )}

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
                ['logS', t.predictions.sortLogS],
                ['tox', t.predictions.sortTox],
                ['qed', t.predictions.sortQed],
                ['mw', t.predictions.sortMw],
              ] as [SortKey, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setSortBy(key)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                  sortBy === key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] text-slate-500">
                <th className="py-2.5 pr-3">{t.workspace.colRank}</th>
                <th className="py-2.5 px-3">{t.workspace.colCandidate}</th>
                <th className="py-2.5 px-3 text-right">{t.workspace.colMw}</th>
                <th className="py-2.5 px-3 text-right">cLogP</th>
                <th className="py-2.5 px-3 text-right">TPSA (Å²)</th>
                <th className="py-2.5 px-3 text-right">{t.workspace.colEsol}</th>
                <th className="py-2.5 px-3 text-right">{t.workspace.colTox21}</th>
                <th className="py-2.5 px-3 text-right">QED</th>
                <th className="py-2.5 px-3">{t.predictions.colAd}</th>
                <th className="py-2.5 pl-3 text-right">{t.predictions.colScore}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedEvaluations.map((ev) => {
                const isSelected = ev.moleculeId === activeEval.moleculeId;
                const locName = localizeCandidateName(ev.moleculeId, ev.name, locale);
                return (
                  <tr
                    key={ev.moleculeId}
                    onClick={() => setSelectedMolId(ev.moleculeId)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-blue-50/50' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-2.5 pr-3 font-mono font-semibold tabular-nums text-slate-900">
                      #{ev.rank}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-900">{locName}</div>
                      <div className="text-[11px] font-mono text-slate-400">
                        {ev.descriptors.formula} · Lipinski {ev.descriptors.lipinski.violations} {t.workspace.violationsText}
                      </div>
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
      </section>
    </div>
  );
};
