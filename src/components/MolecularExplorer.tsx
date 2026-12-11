import React, { useMemo, useState } from 'react';
import { Copy, Check, Plus } from 'lucide-react';
import { analyzeMolecule, tanimotoSimilarity } from '../scientific/smiles';
import { predictEsolSolubility, predictTox21 } from '../scientific/predictions';
import { Molecule2DViewer } from './Molecule2DViewer';
import { MorganFingerprintBar } from './ScientificCharts';
import { useI18n } from '../i18n/I18nContext';
import { getLocalizedPresets } from '../i18n/localizedDatasets';
import {
  translateApplicabilityDomain,
  translateRiskLevel,
  translateSolubilityClass,
} from '../i18n/translations';
import type { MoleculeAnalysisResult } from '../scientific/types';

interface MolecularExplorerProps {
  initialSmiles: string;
  initialName: string;
  onAddToWorkspace: (name: string, smiles: string) => string | null;
}

export const MolecularExplorer: React.FC<MolecularExplorerProps> = ({
  initialSmiles,
  initialName,
  onAddToWorkspace,
}) => {
  const { locale, t } = useI18n();
  const presets = useMemo(() => getLocalizedPresets(locale), [locale]);

  const [smilesInput, setSmilesInput] = useState(initialSmiles);
  const [molName, setMolName] = useState(initialName);
  const [analysis, setAnalysis] = useState<MoleculeAnalysisResult | null>(() => {
    const res = analyzeMolecule(initialSmiles, { name: initialName });
    return res.success ? res : null;
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);
  const [addedFeedback, setAddedFeedback] = useState<string | null>(null);

  const runAnalysis = async (smilesToParse: string, nameLabel?: string) => {
    setErrorMsg(null);
    setAddedFeedback(null);
    setIsLoading(true);
    try {
      const resp = await fetch('/api/molecules/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ smiles: smilesToParse, name: nameLabel }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.success) {
        setErrorMsg(data.error ?? t.explorer.parseFailedPrefix);
        setIsLoading(false);
        return;
      }
      setAnalysis(data as MoleculeAnalysisResult);
    } catch {
      const local = analyzeMolecule(smilesToParse, { name: nameLabel });
      if (local.success === false) {
        setErrorMsg(local.error);
      } else {
        setAnalysis(local);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runAnalysis(smilesInput, molName || 'Custom Molecule');
  };

  const handleSelectPreset = (preset: { name: string; smiles: string }) => {
    setSmilesInput(preset.smiles);
    setMolName(preset.name);
    runAnalysis(preset.smiles, preset.name);
  };

  const quickPredictions = useMemo(() => {
    if (!analysis) return null;
    const esol = predictEsolSolubility(analysis.descriptors);
    const tox21 = predictTox21(analysis.descriptors);
    return { esol, tox21 };
  }, [analysis]);

  const similarPresets = useMemo(() => {
    if (!analysis) return [];
    return presets
      .map((p) => {
        const parsed = analyzeMolecule(p.smiles);
        const sim = parsed.success
          ? tanimotoSimilarity(analysis.descriptors.morganOnBits, parsed.descriptors.morganOnBits)
          : 0;
        return { ...p, similarity: sim };
      })
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, 5);
  }, [analysis, presets]);

  const displayAnalysisName = useMemo(() => {
    if (!analysis) return '';
    const matchedPreset = presets.find((p) => p.smiles === smilesInput.trim());
    if (matchedPreset && molName === initialName) {
      return matchedPreset.name;
    }
    return analysis.name ?? analysis.moleculeId;
  }, [analysis, presets, smilesInput, molName, initialName]);

  const handleCopyJson = () => {
    if (!analysis) return;
    navigator.clipboard?.writeText(JSON.stringify(analysis.descriptors, null, 2));
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 1800);
  };

  const handleAddWorkspace = () => {
    if (!analysis) return;
    const err = onAddToWorkspace(
      molName.trim() || analysis.moleculeId,
      analysis.descriptors.canonicalSmiles
    );
    if (err) {
      setAddedFeedback(`✖ ${err}`);
    } else {
      setAddedFeedback(t.explorer.addedSuccess);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1.5 max-w-3xl">
          <p className="text-xs font-medium text-slate-500">
            {t.explorer.kicker} <span className="font-mono">/api/molecules/analyze</span>
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {t.explorer.title}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            {t.explorer.subtitle}
          </p>
        </div>

        {analysis && (
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleAddWorkspace}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t.explorer.addToBatchBtn}</span>
            </button>
            <button
              type="button"
              onClick={handleCopyJson}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {copiedJson ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedJson ? t.explorer.copiedJsonBtn : t.explorer.copyJsonBtn}</span>
            </button>
          </div>
        )}
      </div>

      {/* SMILES Input Workbench */}
      <section
        aria-label={t.explorer.inputAria}
        className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
      >
        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
          <div className="lg:col-span-3 space-y-1.5">
            <label htmlFor="explorer-name" className="block text-xs font-medium text-slate-700">
              {t.explorer.molNameLabel}
            </label>
            <input
              id="explorer-name"
              type="text"
              value={molName}
              onChange={(e) => setMolName(e.target.value)}
              placeholder={t.explorer.molNamePlaceholder}
              className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            />
          </div>
          <div className="lg:col-span-7 space-y-1.5">
            <label htmlFor="explorer-smiles" className="block text-xs font-medium text-slate-700">
              {t.explorer.smilesLabel}
            </label>
            <input
              id="explorer-smiles"
              type="text"
              value={smilesInput}
              onChange={(e) => setSmilesInput(e.target.value)}
              placeholder={t.explorer.smilesPlaceholder}
              className="w-full h-10 px-3 text-sm font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            />
          </div>
          <div className="lg:col-span-2">
            <button
              type="submit"
              disabled={isLoading}
              className="w-full h-10 px-4 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 rounded-md transition-colors cursor-pointer whitespace-nowrap"
            >
              {isLoading ? t.explorer.parsingBtn : t.explorer.parseBtn}
            </button>
          </div>
        </form>

        {errorMsg && (
          <div
            role="alert"
            className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-md px-3.5 py-2.5"
          >
            ✖ {t.explorer.parseFailedPrefix}{errorMsg}
          </div>
        )}
        {addedFeedback && (
          <div className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-md px-3.5 py-2">
            {addedFeedback}
          </div>
        )}

        {/* Preset Molecules Bar */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100">
          <span className="text-xs text-slate-500 mr-1">{t.explorer.presetsLabel}</span>
          {presets.map((preset) => {
            const active = smilesInput.trim() === preset.smiles;
            return (
              <button
                key={preset.smiles}
                type="button"
                onClick={() => handleSelectPreset(preset)}
                className={`px-2.5 py-1 text-xs rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-blue-700 text-white border-blue-700'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {preset.name.split(' ')[0]}
              </button>
            );
          })}
        </div>
      </section>

      {analysis && quickPredictions && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: 2D Structure Canvas + Morgan Fingerprint (7 cols) */}
          <div className="lg:col-span-7 space-y-6">
            <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    {displayAnalysisName} — {t.explorer.topologySuffix}
                  </h2>
                  <p className="text-xs font-mono text-slate-500 break-all mt-0.5">
                    {analysis.descriptors.canonicalSmiles}
                  </p>
                </div>
                <span className="text-xs font-mono text-slate-500">
                  ID: {analysis.moleculeId}
                </span>
              </div>

              <Molecule2DViewer
                graph={analysis.graph}
                title={displayAnalysisName}
                formula={analysis.descriptors.formula}
                heightClass="h-[360px]"
              />

              <MorganFingerprintBar onBits={analysis.descriptors.morganOnBits} />

              <div className="text-[11px] font-mono text-slate-500 bg-slate-50 border border-slate-200 rounded p-2.5">
                <span className="text-slate-700 font-semibold">{t.explorer.firstBitsLabel}</span>
                {analysis.descriptors.morganOnBits.slice(0, 20).join(', ')}
                {analysis.descriptors.morganOnBits.length > 20 ? ' ...' : ''}
              </div>
            </section>

            {/* Tanimoto Similarity against Reference Set */}
            <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <div className="flex items-baseline justify-between">
                <h2 className="text-sm font-semibold text-slate-900">
                  {t.explorer.similarityTitle}
                </h2>
                <span className="text-xs text-slate-500">
                  {t.explorer.similaritySubtitle}
                </span>
              </div>
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500">
                    <th className="py-2 pr-3">{t.explorer.colRefMol}</th>
                    <th className="py-2 px-3">{t.explorer.colCategory}</th>
                    <th className="py-2 pl-3 text-right">{t.explorer.colTanimoto}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {similarPresets.map((item) => (
                    <tr key={item.smiles} className="hover:bg-slate-50">
                      <td className="py-2 pr-3 font-medium text-slate-900">
                        <button
                          type="button"
                          onClick={() => handleSelectPreset(item)}
                          className="hover:text-blue-700 cursor-pointer text-left"
                        >
                          {item.name}
                        </button>
                      </td>
                      <td className="py-2 px-3 text-slate-500">{item.category}</td>
                      <td className="py-2 pl-3 text-right font-mono tabular-nums text-slate-800">
                        {item.similarity.toFixed(3)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>

          {/* Right: Molecular Descriptors + Lipinski Rule of Five + Quick ML Preview (5 cols) */}
          <div className="lg:col-span-5 space-y-6">
            <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
              <h2 className="text-base font-semibold text-slate-900 border-b border-slate-100 pb-3">
                {t.explorer.descriptorsTitle}
              </h2>

              <div className="grid grid-cols-2 gap-x-6 gap-y-4">
                <div>
                  <div className="text-xs text-slate-500">{t.explorer.mwLabel}</div>
                  <div className="mt-1 flex items-baseline">
                    <span className="text-2xl font-mono font-semibold tabular-nums text-slate-900">
                      {analysis.descriptors.molecularWeight.toFixed(2)}
                    </span>
                    <span className="text-xs font-mono text-slate-400 ml-1.5">Da</span>
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">{t.explorer.logpLabel}</div>
                  <div className="mt-1 flex items-baseline">
                    <span className="text-2xl font-mono font-semibold tabular-nums text-slate-900">
                      {analysis.descriptors.logP.toFixed(2)}
                    </span>
                    <span className="text-xs font-mono text-slate-400 ml-1.5">logP</span>
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">{t.explorer.tpsaLabel}</div>
                  <div className="mt-1 flex items-baseline">
                    <span className="text-2xl font-mono font-semibold tabular-nums text-slate-900">
                      {analysis.descriptors.tpsa.toFixed(2)}
                    </span>
                    <span className="text-xs font-mono text-slate-400 ml-1.5">Å²</span>
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">{t.explorer.qedLabel}</div>
                  <div className="mt-1 flex items-baseline">
                    <span className="text-2xl font-mono font-semibold tabular-nums text-slate-900">
                      {analysis.descriptors.qedEstimate.toFixed(3)}
                    </span>
                    <span className="text-xs font-mono text-slate-400 ml-1.5">0–1</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 pt-3 border-t border-slate-100 text-xs">
                <div>
                  <div className="text-slate-500">{t.explorer.hbdLabel}</div>
                  <div className="font-mono font-semibold tabular-nums text-slate-900 mt-0.5">
                    {analysis.descriptors.hBondDonors}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">{t.explorer.hbaLabel}</div>
                  <div className="font-mono font-semibold tabular-nums text-slate-900 mt-0.5">
                    {analysis.descriptors.hBondAcceptors}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">{t.explorer.rbLabel}</div>
                  <div className="font-mono font-semibold tabular-nums text-slate-900 mt-0.5">
                    {analysis.descriptors.rotatableBonds}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">{t.explorer.heavyAtomsLabel}</div>
                  <div className="font-mono font-semibold tabular-nums text-slate-900 mt-0.5">
                    {analysis.descriptors.heavyAtomCount}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">{t.explorer.aromaticRingsLabel}</div>
                  <div className="font-mono font-semibold tabular-nums text-slate-900 mt-0.5">
                    {analysis.descriptors.aromaticRingCount}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Fraction Csp3</div>
                  <div className="font-mono font-semibold tabular-nums text-slate-900 mt-0.5">
                    {analysis.descriptors.fractionCsp3.toFixed(2)}
                  </div>
                </div>
              </div>
            </section>

            {/* Lipinski Rule of Five Table */}
            <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <div className="flex items-baseline justify-between">
                <h2 className="text-sm font-semibold text-slate-900">
                  {t.explorer.lipinskiTitle}
                </h2>
                <span
                  className={`text-xs font-medium ${
                    analysis.descriptors.lipinski.passed
                      ? 'text-emerald-700'
                      : 'text-rose-700'
                  }`}
                >
                  {analysis.descriptors.lipinski.passed ? t.explorer.lipinskiPass : t.explorer.lipinskiFail} ({analysis.descriptors.lipinski.violations} {t.workspace.violationsText})
                </span>
              </div>

              <table className="w-full text-left border-collapse text-xs">
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="py-2 text-slate-600">{t.explorer.ruleMw}</td>
                    <td className="py-2 text-right font-mono tabular-nums text-slate-900">
                      {analysis.descriptors.molecularWeight.toFixed(2)}
                    </td>
                    <td className="py-2 pl-3 text-right font-medium whitespace-nowrap">
                      <span className={analysis.descriptors.lipinski.rules.mwOk ? 'text-emerald-700' : 'text-rose-700'}>
                        {analysis.descriptors.lipinski.rules.mwOk ? t.explorer.rulePass : t.explorer.ruleFail}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 text-slate-600">{t.explorer.ruleLogp}</td>
                    <td className="py-2 text-right font-mono tabular-nums text-slate-900">
                      {analysis.descriptors.logP.toFixed(2)}
                    </td>
                    <td className="py-2 pl-3 text-right font-medium whitespace-nowrap">
                      <span className={analysis.descriptors.lipinski.rules.logpOk ? 'text-emerald-700' : 'text-rose-700'}>
                        {analysis.descriptors.lipinski.rules.logpOk ? t.explorer.rulePass : t.explorer.ruleFail}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 text-slate-600">{t.explorer.ruleHbd}</td>
                    <td className="py-2 text-right font-mono tabular-nums text-slate-900">
                      {analysis.descriptors.hBondDonors}
                    </td>
                    <td className="py-2 pl-3 text-right font-medium whitespace-nowrap">
                      <span className={analysis.descriptors.lipinski.rules.hbdOk ? 'text-emerald-700' : 'text-rose-700'}>
                        {analysis.descriptors.lipinski.rules.hbdOk ? t.explorer.rulePass : t.explorer.ruleFail}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 text-slate-600">{t.explorer.ruleHba}</td>
                    <td className="py-2 text-right font-mono tabular-nums text-slate-900">
                      {analysis.descriptors.hBondAcceptors}
                    </td>
                    <td className="py-2 pl-3 text-right font-medium whitespace-nowrap">
                      <span className={analysis.descriptors.lipinski.rules.hbaOk ? 'text-emerald-700' : 'text-rose-700'}>
                        {analysis.descriptors.lipinski.rules.hbaOk ? t.explorer.rulePass : t.explorer.ruleFail}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </section>

            {/* Quick ESOL & Tox21 Summary */}
            <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <h2 className="text-sm font-semibold text-slate-900">
                {t.explorer.quickPredTitle}
              </h2>
              <div className="divide-y divide-slate-100 text-xs">
                <div className="py-2 flex items-center justify-between gap-2">
                  <span className="text-slate-600">{t.explorer.quickEsol}</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 text-right">
                    {quickPredictions.esol.logS.toFixed(2)} ± {quickPredictions.esol.uncertainty.toFixed(2)} · {translateSolubilityClass(quickPredictions.esol.solubilityClass, locale)}
                  </span>
                </div>
                <div className="py-2 flex items-center justify-between gap-2">
                  <span className="text-slate-600">{t.explorer.quickAd}</span>
                  <span className="font-medium text-slate-800 text-right">
                    {translateApplicabilityDomain(quickPredictions.esol.applicabilityDomain, locale)}
                  </span>
                </div>
                <div className="py-2 flex items-center justify-between gap-2">
                  <span className="text-slate-600">{t.explorer.quickTox21}</span>
                  <span
                    className={`font-mono tabular-nums font-semibold text-right ${
                      quickPredictions.tox21.overallRiskLevel === '低风险'
                        ? 'text-emerald-700'
                        : quickPredictions.tox21.overallRiskLevel === '中等关注'
                          ? 'text-amber-700'
                          : 'text-rose-700'
                    }`}
                  >
                    {(quickPredictions.tox21.overallRiskScore * 100).toFixed(1)}% · {translateRiskLevel(quickPredictions.tox21.overallRiskLevel, locale)}
                  </span>
                </div>
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
