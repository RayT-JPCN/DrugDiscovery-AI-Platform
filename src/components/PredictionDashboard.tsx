import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { AdmetRadarChart, EsolSolubilityChart } from './ScientificCharts';
import { Molecule2DViewer } from './Molecule2DViewer';
import { useI18n } from '../i18n/I18nContext';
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
import type { ResearchProjectRun } from '../scientific/types';

interface PredictionDashboardProps {
  currentRun: ResearchProjectRun;
  onInspectMolecule: (smiles: string, name: string) => void;
}

type SortKey = 'rank' | 'mw' | 'logS' | 'tox' | 'qed';

export const PredictionDashboard: React.FC<PredictionDashboardProps> = ({
  currentRun,
  onInspectMolecule,
}) => {
  const { locale, t } = useI18n();
  const [selectedMolId, setSelectedMolId] = useState<string>(
    currentRun.evaluations[0]?.moleculeId ?? ''
  );
  const [sortBy, setSortBy] = useState<SortKey>('rank');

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
    const header = [
      'Rank',
      'MoleculeID',
      'Name',
      'SMILES',
      'MW_Da',
      'cLogP',
      'TPSA',
      'LipinskiViolations',
      'QED',
      'ESOL_LogS',
      'ESOL_Uncertainty',
      'ApplicabilityDomain',
      'Tox21_Risk',
      'GI_Absorption',
      'BBB_Permeant',
      'CompositeScore',
      'ModelVersion',
    ];
    const rows = currentRun.evaluations.map((e) => {
      const locName = localizeCandidateName(e.moleculeId, e.name, locale);
      return [
        e.rank,
        e.moleculeId,
        `"${locName.replace(/"/g, '""')}"`,
        `"${e.smiles}"`,
        e.descriptors.molecularWeight,
        e.descriptors.logP,
        e.descriptors.tpsa,
        e.descriptors.lipinski.violations,
        e.descriptors.qedEstimate,
        e.esol.logS,
        e.esol.uncertainty,
        `"${translateApplicabilityDomain(e.esol.applicabilityDomain, locale)}"`,
        e.tox21.overallRiskScore,
        `"${translateGiAbsorption(e.admet.giAbsorption, locale)}"`,
        e.admet.bbbPermeant ? 'Yes' : 'No',
        e.compositeScore,
        `${e.esol.modelVersion}/${e.tox21.modelVersion}`,
      ];
    });
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${currentRun.researchId}_${currentRun.target.symbol}_predictions.csv`;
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

        <button
          type="button"
          onClick={handleExportCsv}
          className="px-4 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md inline-flex items-center gap-1.5 cursor-pointer self-start lg:self-auto whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{t.predictions.exportCsvBtn}</span>
        </button>
      </div>

      {/* Model Registry Provenance Strip */}
      <section aria-label={t.predictions.registryAria} className="grid grid-cols-1 md:grid-cols-3 gap-4">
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

      {/* Main Split: ESOL Uncertainty Scale + Active Molecule ADMET Radar & Tox21 Matrix */}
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
            <button
              type="button"
              onClick={() => onInspectMolecule(activeEval.smiles, activeLocName)}
              className="text-xs font-medium text-blue-700 hover:underline cursor-pointer whitespace-nowrap"
            >
              {t.predictions.inspectInExplorer}
            </button>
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

      {/* Full Batch Comparison Matrix */}
      <section
        aria-label={t.predictions.batchAria}
        className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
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
