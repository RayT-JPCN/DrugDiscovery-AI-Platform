import React, { useMemo, useState } from 'react';
import { Copy, Check, Pencil, Pin, Plus, RotateCcw, Sparkles, Trash2, Undo2 } from 'lucide-react';
import { analyzeMolecule, tanimotoSimilarity } from '../scientific/smiles';
import { predictEsolSolubility, predictTox21 } from '../scientific/predictions';
import {
  applyFragmentModification,
  computeAtomRiskAnnotations,
  FRAGMENT_PALETTE,
  type AtomRiskCategory,
  type FragmentPaletteItem,
} from '../scientific/clinicalDoseAndSketcher';
import {
  mutateAtomInGraphToSmiles,
  type AtomMutationAction,
} from '../scientific/v117Engine';
import { Molecule2DViewer } from './Molecule2DViewer';
import { MorganFingerprintBar } from './ScientificCharts';
import { LeadOptimizationPanel } from './LeadOptimizationPanel';
import { BeamSearchOptimizerCard } from './BeamSearchOptimizerCard';
import { SynthesisPainsCard } from './SynthesisPainsCard';
import { CypSoftSpotCard } from './CypSoftSpotCard';
import { BioisostereHopCard } from './BioisostereHopCard';
import { SarRGroupWorkbenchCard } from './SarRGroupWorkbenchCard';
import { FtoPatentScannerCard } from './FtoPatentScannerCard';
import { ProcessChemRfqCard } from './ProcessChemRfqCard';
import { StereochemistryLabCard } from './StereochemistryLabCard';
import { CovalentWarheadLabCard } from './CovalentWarheadLabCard';
import { VisualFragmentBuilderCard } from './VisualFragmentBuilderCard';
import { Interactive2DSketcherCard } from './Interactive2DSketcherCard';
import { LiveSimilarityLookupCard } from './LiveSimilarityLookupCard';
import { RetrosynthesisTreeCard } from './RetrosynthesisTreeCard';
import { useI18n } from '../i18n/I18nContext';
import { getLocalizedPresets } from '../i18n/localizedDatasets';
import { V111_COPY } from '../i18n/v111Translations';
import { V112_COPY } from '../i18n/v112Translations';
import { V116_COPY } from '../i18n/v116Translations';
import { V117_COPY } from '../i18n/v117Translations';
import {
  translateApplicabilityDomain,
  translateRiskLevel,
  translateSolubilityClass,
} from '../i18n/translations';
import type { MoleculeAnalysisResult, ProteinTarget } from '../scientific/types';

interface MolecularExplorerProps {
  initialSmiles: string;
  initialName: string;
  activeTarget: ProteinTarget;
  onAddToWorkspace: (name: string, smiles: string) => string | null;
  onPinMolecule?: (item: {
    name: string;
    smiles: string;
    sourceLabel: string;
    targetSymbol: string;
  }) => void;
  pinnedSmilesSet?: Set<string>;
}

export const MolecularExplorer: React.FC<MolecularExplorerProps> = ({
  initialSmiles,
  initialName,
  activeTarget,
  onAddToWorkspace,
  onPinMolecule,
  pinnedSmilesSet,
}) => {
  const { locale, t } = useI18n();
  const v111 = V111_COPY[locale];
  const v116Compare = V116_COPY[locale].compareAndFocus;
  const v117Editor = V117_COPY[locale].atomEditor;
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

  // v1.17.0: Interactive 2D Atom Click-Editor state
  const [atomEditMode, setAtomEditMode] = useState(false);
  const [selectedAtomId, setSelectedAtomId] = useState<number | null>(null);

  // v1.11.0: 2D Atom Risk Layer Toggles & Interactive Fragment Sketcher History
  const [riskLayers, setRiskLayers] = useState<Record<AtomRiskCategory, boolean>>({
    pains: true,
    cyp: true,
    herg: true,
  });
  const [fragmentHistory, setFragmentHistory] = useState<
    Array<{ smiles: string; name: string; applied: string }>
  >([]);
  const [fragmentRedoStack, setFragmentRedoStack] = useState<
    Array<{ smiles: string; name: string; applied: string }>
  >([]);
  const [baselineSnapshot, setBaselineSnapshot] = useState<{
    mw: number;
    logP: number;
    logS: number;
    tpsa: number;
    qed: number;
    smiles: string;
    name: string;
  } | null>(() => {
    const res = analyzeMolecule(initialSmiles, { name: initialName });
    if (!res.success) return null;
    const esol = predictEsolSolubility(res.descriptors);
    return {
      mw: res.descriptors.molecularWeight,
      logP: res.descriptors.logP,
      logS: esol.logS,
      tpsa: res.descriptors.tpsa,
      qed: res.descriptors.qedEstimate,
      smiles: initialSmiles,
      name: initialName,
    };
  });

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
    setFragmentHistory([]);
    setFragmentRedoStack([]);
    const parsed = analyzeMolecule(preset.smiles, { name: preset.name });
    if (parsed.success) {
      const esol = predictEsolSolubility(parsed.descriptors);
      setBaselineSnapshot({
        mw: parsed.descriptors.molecularWeight,
        logP: parsed.descriptors.logP,
        logS: esol.logS,
        tpsa: parsed.descriptors.tpsa,
        qed: parsed.descriptors.qedEstimate,
        smiles: preset.smiles,
        name: preset.name,
      });
    }
    runAnalysis(preset.smiles, preset.name);
  };

  const quickPredictions = useMemo(() => {
    if (!analysis) return null;
    const esol = predictEsolSolubility(analysis.descriptors);
    const tox21 = predictTox21(analysis.descriptors);
    return { esol, tox21 };
  }, [analysis]);

  const atomRiskMap = useMemo(() => {
    if (!analysis) return null;
    return computeAtomRiskAnnotations(
      analysis.graph,
      analysis.descriptors.canonicalSmiles,
      analysis.descriptors.logP
    );
  }, [analysis]);

  const handleApplyFragment = (frag: FragmentPaletteItem) => {
    if (!analysis) return;
    setErrorMsg(null);
    const mod = applyFragmentModification(smilesInput || analysis.descriptors.canonicalSmiles, frag.id);
    if (!mod.success || !mod.analysis) {
      setErrorMsg(mod.error ?? 'Fragment attachment failed');
      return;
    }
    const baseName = molName.trim() || analysis.name || 'Molecule';
    const nextName = `${baseName.replace(/\s*\[.*\]$/, '')} [${frag.symbol}]`;
    setFragmentHistory((prev) => [
      ...prev.slice(-9),
      { smiles: smilesInput, name: molName, applied: frag.symbol },
    ]);
    setSmilesInput(mod.nextSmiles);
    setMolName(nextName);
    setAnalysis({ ...mod.analysis, name: nextName });
  };

  const handleUndoFragment = () => {
    if (fragmentHistory.length === 0) return;
    const prev = fragmentHistory[fragmentHistory.length - 1];
    setFragmentHistory((h) => h.slice(0, -1));
    setFragmentRedoStack((r) => [...r.slice(-9), { smiles: smilesInput, name: molName, applied: prev.applied }]);
    setSmilesInput(prev.smiles);
    setMolName(prev.name);
    const parsed = analyzeMolecule(prev.smiles, { name: prev.name });
    if (parsed.success) {
      setAnalysis(parsed);
    }
  };

  const handleRedoFragment = () => {
    if (fragmentRedoStack.length === 0) return;
    const next = fragmentRedoStack[fragmentRedoStack.length - 1];
    setFragmentRedoStack((r) => r.slice(0, -1));
    setFragmentHistory((h) => [...h.slice(-9), { smiles: smilesInput, name: molName, applied: next.applied }]);
    setSmilesInput(next.smiles);
    setMolName(next.name);
    const parsed = analyzeMolecule(next.smiles, { name: next.name });
    if (parsed.success) {
      setAnalysis(parsed);
    }
  };

  const handleVisualBuilderAttach = (
    nextSmiles: string,
    nextName: string,
    nextAnalysis: MoleculeAnalysisResult,
    tag: string
  ) => {
    setErrorMsg(null);
    setFragmentHistory((prev) => [...prev.slice(-9), { smiles: smilesInput, name: molName, applied: tag }]);
    setFragmentRedoStack([]);
    setSmilesInput(nextSmiles);
    setMolName(nextName);
    setAnalysis({ ...nextAnalysis, name: nextName });
  };

  const handleAtomMutation = (action: AtomMutationAction, badgeLabel: string) => {
    if (!analysis || selectedAtomId === null) return;
    setErrorMsg(null);
    const res = mutateAtomInGraphToSmiles(
      analysis.descriptors.canonicalSmiles,
      selectedAtomId,
      action
    );
    if (!res.success || !res.nextSmiles) {
      setErrorMsg(res.error ?? 'Atom mutation failed');
      return;
    }
    const parsed = analyzeMolecule(res.nextSmiles);
    if (!parsed.success) {
      setErrorMsg(parsed.error);
      return;
    }
    const baseName = molName.trim() || analysis.name || 'Molecule';
    const nextName = `${baseName.replace(/\s*\[.*\]$/, '')} [${badgeLabel}]`;
    setFragmentHistory((prev) => [
      ...prev.slice(-9),
      { smiles: smilesInput, name: molName, applied: badgeLabel },
    ]);
    setFragmentRedoStack([]);
    setSmilesInput(parsed.descriptors.canonicalSmiles);
    setMolName(nextName);
    setAnalysis({ ...parsed, name: nextName });
    if (action.kind === 'delete') {
      setSelectedAtomId(null);
    }
  };

  const handleResetToParent = () => {
    if (!baselineSnapshot) return;
    setFragmentHistory([]);
    setFragmentRedoStack([]);
    setSelectedAtomId(null);
    setSmilesInput(baselineSnapshot.smiles);
    setMolName(baselineSnapshot.name);
    const parsed = analyzeMolecule(baselineSnapshot.smiles, { name: baselineSnapshot.name });
    if (parsed.success) {
      setAnalysis(parsed);
    }
  };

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
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onPinMolecule && (
              <button
                type="button"
                data-testid="pin-molecule-btn"
                onClick={() =>
                  onPinMolecule({
                    name: displayAnalysisName || analysis.moleculeId,
                    smiles: analysis.descriptors.canonicalSmiles,
                    sourceLabel: 'Explorer',
                    targetSymbol: activeTarget.symbol,
                  })
                }
                className={`px-3.5 py-2 text-xs font-medium border rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                  pinnedSmilesSet?.has(analysis.descriptors.canonicalSmiles)
                    ? 'bg-blue-50 text-blue-800 border-blue-300'
                    : 'bg-white text-slate-700 hover:bg-slate-50 border-slate-300'
                }`}
              >
                <Pin className="w-3.5 h-3.5" />
                <span>
                  {pinnedSmilesSet?.has(analysis.descriptors.canonicalSmiles)
                    ? v116Compare.pinnedBtn
                    : v116Compare.pinBtn}
                </span>
              </button>
            )}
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

      {analysis && (
        <Interactive2DSketcherCard
          parentSmiles={analysis.descriptors.canonicalSmiles}
          parentName={displayAnalysisName || analysis.moleculeId}
          activeTarget={activeTarget}
          onAddToPool={onAddToWorkspace}
          onSyncExplorer={(nextName, nextSmiles) => {
            setMolName(nextName);
            setSmilesInput(nextSmiles);
            const parsed = analyzeMolecule(nextSmiles, { name: nextName });
            if (parsed.success) {
              setAnalysis(parsed);
            }
          }}
        />
      )}

      {analysis && (
        <LiveSimilarityLookupCard
          smiles={analysis.descriptors.canonicalSmiles}
          moleculeName={displayAnalysisName || analysis.moleculeId}
          onAddAnalogToPool={(name, smiles) => {
            onAddToWorkspace(name, smiles);
          }}
        />
      )}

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

              {/* v1.11.0: 2D Atom Risk Highlighting Layer Toggles */}
              {atomRiskMap && (
                <div
                  data-testid="atom-risk-toolbar"
                  className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-md px-3 py-2"
                >
                  <span className="text-[11px] font-semibold text-slate-700">
                    {v111.sketcher.riskHighlightTitle}
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        {
                          key: 'pains' as const,
                          label: v111.sketcher.togglePains,
                          count: atomRiskMap.counts.pains,
                          activeCls: 'bg-rose-50 text-rose-800 border-rose-300',
                        },
                        {
                          key: 'cyp' as const,
                          label: v111.sketcher.toggleCyp,
                          count: atomRiskMap.counts.cyp,
                          activeCls: 'bg-amber-50 text-amber-800 border-amber-300',
                        },
                        {
                          key: 'herg' as const,
                          label: v111.sketcher.toggleHerg,
                          count: atomRiskMap.counts.herg,
                          activeCls: 'bg-violet-50 text-violet-800 border-violet-300',
                        },
                      ]
                    ).map((layer) => (
                      <button
                        key={layer.key}
                        type="button"
                        data-testid={`risk-toggle-${layer.key}`}
                        onClick={() =>
                          setRiskLayers((prev) => ({ ...prev, [layer.key]: !prev[layer.key] }))
                        }
                        className={`px-2 py-0.5 text-[11px] font-medium rounded border transition-colors cursor-pointer ${
                          riskLayers[layer.key]
                            ? layer.activeCls
                            : 'bg-white text-slate-400 border-slate-200 line-through'
                        }`}
                      >
                        {layer.label} ({layer.count})
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* v1.17.0: Interactive 2D Atom Click-Editor Toolbar */}
              <div
                data-testid="atom-editor-toolbar"
                className="bg-slate-50 border border-slate-200 rounded-md px-3 py-2 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    data-testid="atom-edit-mode-toggle"
                    onClick={() => {
                      setAtomEditMode((prev) => {
                        const next = !prev;
                        if (!next) setSelectedAtomId(null);
                        return next;
                      });
                    }}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded border transition-colors cursor-pointer ${
                      atomEditMode
                        ? 'bg-blue-700 text-white border-blue-700'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>{atomEditMode ? v117Editor.modeToggleOn : v117Editor.modeToggleOff}</span>
                  </button>

                  {atomEditMode && (
                    <div className="flex items-center gap-2 text-[11px] font-mono text-slate-600">
                      {selectedAtomId !== null && analysis.graph.atoms[selectedAtomId] ? (
                        <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200 font-semibold">
                          {v117Editor.selectedAtomLabel}: #{selectedAtomId} (
                          {analysis.graph.atoms[selectedAtomId].element}, H:
                          {analysis.graph.atoms[selectedAtomId].implicitH})
                        </span>
                      ) : (
                        <span className="font-sans text-slate-500">
                          {v117Editor.promptSelectAtom}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {atomEditMode && selectedAtomId !== null && analysis.graph.atoms[selectedAtomId] && (
                  <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-slate-200 text-[11px]">
                    <span className="font-semibold text-slate-600">{v117Editor.replaceLabel}:</span>
                    {(['C', 'N', 'O', 'F', 'Cl', 'S'] as const).map((el) => (
                      <button
                        key={el}
                        type="button"
                        data-testid={`atom-action-${el}`}
                        onClick={() =>
                          handleAtomMutation({ kind: 'replace', element: el }, `→${el}`)
                        }
                        className="px-2 py-0.5 font-mono font-semibold bg-white hover:bg-blue-50 text-slate-800 border border-slate-300 hover:border-blue-400 rounded cursor-pointer"
                      >
                        {el}
                      </button>
                    ))}

                    <span className="font-semibold text-slate-600 ml-1">
                      {v117Editor.attachLabel}:
                    </span>
                    {(
                      [
                        { key: 'CH3' as const, label: '-CH3' },
                        { key: 'OH' as const, label: '-OH' },
                        { key: 'F' as const, label: '-F' },
                        { key: 'NH2' as const, label: '-NH2' },
                        { key: 'CN' as const, label: '-CN' },
                      ]
                    ).map((grp) => (
                      <button
                        key={grp.key}
                        type="button"
                        data-testid={`atom-action-attach-${grp.key}`}
                        onClick={() =>
                          handleAtomMutation({ kind: 'attach', group: grp.key }, grp.label)
                        }
                        className="px-2 py-0.5 font-mono font-semibold bg-white hover:bg-teal-50 text-teal-900 border border-slate-300 hover:border-teal-400 rounded cursor-pointer"
                      >
                        {grp.label}
                      </button>
                    ))}

                    <button
                      type="button"
                      data-testid="atom-action-delete"
                      onClick={() => handleAtomMutation({ kind: 'delete' }, '-Atom')}
                      className="inline-flex items-center gap-1 px-2 py-0.5 font-medium bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 rounded cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>{v117Editor.deleteAtomBtn}</span>
                    </button>

                    {fragmentHistory.length > 0 && (
                      <button
                        type="button"
                        data-testid="atom-action-undo"
                        onClick={handleUndoFragment}
                        className="inline-flex items-center gap-1 px-2 py-0.5 font-medium bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded cursor-pointer"
                      >
                        <Undo2 className="w-3 h-3" />
                        <span>{v117Editor.undoBtn}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              <Molecule2DViewer
                graph={analysis.graph}
                title={displayAnalysisName}
                formula={analysis.descriptors.formula}
                heightClass="h-[360px]"
                atomHighlights={atomRiskMap?.atomRisks}
                activeRiskLayers={riskLayers}
                interactiveEditMode={atomEditMode}
                selectedAtomId={selectedAtomId}
                onSelectAtom={(atomId) => setSelectedAtomId(atomId)}
              />

              {/* Flagged Motif Legend */}
              {atomRiskMap && atomRiskMap.summaries.length > 0 ? (
                <div className="flex flex-wrap gap-2 text-[11px]">
                  {atomRiskMap.summaries.map((s) => (
                    <span
                      key={s.category}
                      className={`px-2 py-0.5 rounded border font-medium ${
                        s.category === 'pains'
                          ? 'bg-rose-50 text-rose-800 border-rose-200'
                          : s.category === 'cyp'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-violet-50 text-violet-800 border-violet-200'
                      }`}
                    >
                      {s.category.toUpperCase()}: {s.motif}
                    </span>
                  ))}
                </div>
              ) : (
                <div className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-2.5 py-1.5">
                  ✓ {v111.sketcher.noRisksDetected}
                </div>
              )}

              {/* v1.11.0: Interactive MedChem Fragment Sketcher Bar */}
              <div
                data-testid="fragment-sketcher-bar"
                className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-teal-600" />
                    <span className="text-xs font-semibold text-slate-900">
                      {v111.sketcher.fragmentBarTitle}
                    </span>
                  </div>
                  {fragmentHistory.length > 0 && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        data-testid="fragment-undo-btn"
                        onClick={handleUndoFragment}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded cursor-pointer"
                      >
                        <Undo2 className="w-3 h-3" />
                        {v111.sketcher.undoBtn}
                      </button>
                      <button
                        type="button"
                        data-testid="fragment-reset-btn"
                        onClick={handleResetToParent}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        {v111.sketcher.resetParentBtn}
                      </button>
                    </div>
                  )}
                </div>
                <p className="text-[11px] text-slate-600">{v111.sketcher.fragmentBarSubtitle}</p>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {FRAGMENT_PALETTE.map((frag) => {
                    const hint =
                      locale === 'ja'
                        ? frag.effectHintJa
                        : locale === 'en'
                          ? frag.effectHintEn
                          : frag.effectHintZh;
                    return (
                      <button
                        key={frag.id}
                        type="button"
                        data-testid={`frag-btn-${frag.id}`}
                        onClick={() => handleApplyFragment(frag)}
                        className="text-left px-2.5 py-2 rounded-md bg-white hover:bg-teal-50 border border-slate-200 hover:border-teal-300 transition-colors cursor-pointer"
                      >
                        <div className="text-xs font-mono font-bold text-slate-900">
                          {frag.symbol}
                        </div>
                        <div className="text-[10px] text-slate-500 truncate mt-0.5">{hint}</div>
                      </button>
                    );
                  })}
                </div>

                {fragmentHistory.length > 0 && baselineSnapshot && (
                  <div
                    data-testid="fragment-delta-strip"
                    className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 text-[11px] font-mono"
                  >
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-teal-800 font-semibold">
                        {v111.sketcher.appliedPrefix}: {fragmentHistory.map((h) => h.applied).join(' → ')}
                      </span>
                      <span className="text-slate-700">
                        {v111.sketcher.deltaMw}:{' '}
                        {analysis.descriptors.molecularWeight - baselineSnapshot.mw >= 0 ? '+' : ''}
                        {(analysis.descriptors.molecularWeight - baselineSnapshot.mw).toFixed(1)} Da
                      </span>
                      <span className="text-slate-700">
                        {v111.sketcher.deltaLogP}:{' '}
                        {analysis.descriptors.logP - baselineSnapshot.logP >= 0 ? '+' : ''}
                        {(analysis.descriptors.logP - baselineSnapshot.logP).toFixed(2)}
                      </span>
                      <span className="text-slate-700">
                        {v111.sketcher.deltaLogS}:{' '}
                        {quickPredictions.esol.logS - baselineSnapshot.logS >= 0 ? '+' : ''}
                        {(quickPredictions.esol.logS - baselineSnapshot.logS).toFixed(2)}
                      </span>
                    </div>
                    <button
                      type="button"
                      data-testid="fragment-add-candidate-btn"
                      onClick={handleAddWorkspace}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-teal-700 hover:bg-teal-800 text-white font-sans text-[11px] font-semibold transition-colors cursor-pointer shrink-0"
                    >
                      <Plus className="w-3 h-3" />
                      {V112_COPY[locale].candidateLoop.addFragmentBtn}
                    </button>
                  </div>
                )}
              </div>

              <MorganFingerprintBar onBits={analysis.descriptors.morganOnBits} />

              <div className="text-[11px] font-mono text-slate-500 bg-slate-50 border border-slate-200 rounded p-2.5">
                <span className="text-slate-700 font-semibold">{t.explorer.firstBitsLabel}</span>
                {analysis.descriptors.morganOnBits.slice(0, 20).join(', ')}
                {analysis.descriptors.morganOnBits.length > 20 ? ' ...' : ''}
              </div>
            </section>

            {/* v1.19.0: Visual MedChem Fragment Builder (Click-to-Attach + Undo/Redo + Deltas) */}
            {quickPredictions && (
              <VisualFragmentBuilderCard
                currentSmiles={smilesInput || analysis.descriptors.canonicalSmiles}
                currentName={molName || analysis.name || 'Molecule'}
                baselineSnapshot={baselineSnapshot}
                currentAnalysis={analysis}
                currentLogS={quickPredictions.esol.logS}
                canUndo={fragmentHistory.length > 0}
                canRedo={fragmentRedoStack.length > 0}
                historyCount={fragmentHistory.length}
                onAttachResult={handleVisualBuilderAttach}
                onUndo={handleUndoFragment}
                onRedo={handleRedoFragment}
                onReset={handleResetToParent}
                onPinVariant={
                  onPinMolecule
                    ? () =>
                        onPinMolecule({
                          name: molName || analysis.name || 'Molecule',
                          smiles: analysis.descriptors.canonicalSmiles,
                          sourceLabel: 'Visual Fragment Builder',
                          targetSymbol: activeTarget.symbol,
                        })
                    : undefined
                }
                isPinned={Boolean(pinnedSmilesSet?.has(analysis.descriptors.canonicalSmiles))}
              />
            )}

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

      {analysis && (
        <StereochemistryLabCard
          smiles={analysis.descriptors.canonicalSmiles}
          moleculeName={displayAnalysisName}
          target={activeTarget}
        />
      )}

      {analysis && (
        <CovalentWarheadLabCard
          smiles={analysis.descriptors.canonicalSmiles}
          moleculeName={displayAnalysisName}
          target={activeTarget}
          onApplyWarheadSwap={(nextName, nextSmiles) => {
            setSmilesInput(nextSmiles);
            setMolName(nextName);
            runAnalysis(nextSmiles, nextName);
          }}
        />
      )}

      {analysis && (
        <SarRGroupWorkbenchCard
          parentSmiles={analysis.descriptors.canonicalSmiles}
          parentName={displayAnalysisName}
          target={activeTarget}
          onApplyToEditor={(nextName, nextSmiles) => {
            setSmilesInput(nextSmiles);
            setMolName(nextName);
            runAnalysis(nextSmiles, nextName);
          }}
          onAddToPool={onAddToWorkspace}
        />
      )}

      {analysis && (
        <FtoPatentScannerCard
          smiles={analysis.descriptors.canonicalSmiles}
          moleculeName={displayAnalysisName}
          target={activeTarget}
          onApplyHop={(nextName, nextSmiles) => {
            setSmilesInput(nextSmiles);
            setMolName(nextName);
            runAnalysis(nextSmiles, nextName);
          }}
          onPinMolecule={onPinMolecule}
        />
      )}

      {analysis && (
        <ProcessChemRfqCard
          smiles={analysis.descriptors.canonicalSmiles}
          moleculeName={displayAnalysisName}
          targetSymbol={activeTarget.symbol}
        />
      )}

      {analysis && (
        <RetrosynthesisTreeCard
          smiles={analysis.descriptors.canonicalSmiles}
          moleculeName={displayAnalysisName}
          targetSymbol={activeTarget.symbol}
        />
      )}

      {analysis && (
        <SynthesisPainsCard
          smiles={analysis.descriptors.canonicalSmiles}
          name={displayAnalysisName}
        />
      )}

      {analysis && (
        <CypSoftSpotCard
          smiles={analysis.descriptors.canonicalSmiles}
          moleculeName={displayAnalysisName}
          onInspectAnalog={(analogSmiles, analogName) => {
            setSmilesInput(analogSmiles);
            setMolName(analogName);
            runAnalysis(analogSmiles, analogName);
          }}
        />
      )}

      {analysis && (
        <BioisostereHopCard
          smiles={analysis.descriptors.canonicalSmiles}
          moleculeName={displayAnalysisName}
          target={activeTarget}
          onInspectAnalog={(analogSmiles, analogName) => {
            setSmilesInput(analogSmiles);
            setMolName(analogName);
            runAnalysis(analogSmiles, analogName);
          }}
          onAddToWorkspace={(analogSmiles, analogName) => {
            const err = onAddToWorkspace(analogName, analogSmiles);
            setAddedFeedback(err ?? `${analogName} ✓`);
          }}
        />
      )}

      {analysis && (
        <LeadOptimizationPanel
          parentSmiles={analysis.descriptors.canonicalSmiles}
          parentName={displayAnalysisName}
          activeTarget={activeTarget}
          onInspectAnalog={(analogSmiles, analogName) => {
            setSmilesInput(analogSmiles);
            setMolName(analogName);
            runAnalysis(analogSmiles, analogName);
          }}
          onAddToWorkspace={onAddToWorkspace}
        />
      )}

      {analysis && (
        <BeamSearchOptimizerCard
          parentSmiles={analysis.descriptors.canonicalSmiles}
          parentName={displayAnalysisName}
          activeTarget={activeTarget}
          onInspectAnalog={(analogSmiles, analogName) => {
            setSmilesInput(analogSmiles);
            setMolName(analogName);
            runAnalysis(analogSmiles, analogName);
          }}
          onAddToWorkspace={(analogSmiles, analogName) => {
            const err = onAddToWorkspace(analogName, analogSmiles);
            setAddedFeedback(err ?? `${analogName} ✓`);
          }}
        />
      )}
    </div>
  );
};
