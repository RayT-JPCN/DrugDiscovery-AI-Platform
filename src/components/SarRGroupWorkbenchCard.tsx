import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, FlaskConical, Plus, Sparkles } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V115_COPY } from '../i18n/v115Translations';
import { analyzeMolecule } from '../scientific/smiles';
import {
  applySarTransformAndCompare,
  SAR_RGROUP_TRANSFORMS,
  type SarTransformId,
} from '../scientific/v115Engine';
import { Molecule2DViewer } from './Molecule2DViewer';
import type { ProteinTarget } from '../scientific/types';

interface SarRGroupWorkbenchCardProps {
  parentSmiles: string;
  parentName: string;
  target: ProteinTarget;
  onApplyToEditor: (name: string, smiles: string) => void;
  onAddToPool: (name: string, smiles: string) => string | null;
}

function formatSigned(val: number, unit = '', goodWhenLower = false): { text: string; tone: string } {
  const sign = val > 0 ? '+' : '';
  const good = goodWhenLower ? val < 0 : val > 0;
  const tone =
    Math.abs(val) < 0.01
      ? 'text-slate-600'
      : good
        ? 'text-emerald-700'
        : 'text-rose-700';
  return { text: `${sign}${val}${unit}`, tone };
}

export const SarRGroupWorkbenchCard: React.FC<SarRGroupWorkbenchCardProps> = ({
  parentSmiles,
  parentName,
  target,
  onApplyToEditor,
  onAddToPool,
}) => {
  const { locale } = useI18n();
  const copy = V115_COPY[locale].sarWorkbench;

  const [selectedTransform, setSelectedTransform] = useState<SarTransformId>('fluorine_block');
  const [addedFeedback, setAddedFeedback] = useState(false);

  const comparison = useMemo(
    () => applySarTransformAndCompare(parentSmiles, parentName, selectedTransform, target),
    [parentSmiles, parentName, selectedTransform, target]
  );

  const parentAnalysis = useMemo(() => {
    const res = analyzeMolecule(parentSmiles);
    return res.success ? res : null;
  }, [parentSmiles]);

  const modifiedAnalysis = useMemo(() => {
    if (!comparison) return null;
    const res = analyzeMolecule(comparison.modified.smiles);
    return res.success ? res : null;
  }, [comparison]);

  if (!comparison || !parentAnalysis || !modifiedAnalysis) return null;

  const mpoDelta = formatSigned(comparison.deltaMpo, ' pts');
  const hergDelta = formatSigned(comparison.deltaHergIc50uM, ' µM');
  const logSDelta = formatSigned(comparison.deltaLogS, '');
  const doseDelta = formatSigned(comparison.deltaFihDoseMg, ' mg', true);

  const verdictBadge =
    comparison.overallVerdict === 'IMPROVED'
      ? { label: copy.verdictImproved, cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' }
      : comparison.overallVerdict === 'WORSE'
        ? { label: copy.verdictWorse, cls: 'bg-rose-50 text-rose-800 border-rose-200' }
        : { label: copy.verdictTradeoff, cls: 'bg-amber-50 text-amber-800 border-amber-200' };

  const handleAdd = () => {
    onAddToPool(comparison.modified.name, comparison.modified.smiles);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 2400);
  };

  return (
    <section
      data-testid="sar-rgroup-workbench"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <FlaskConical className="w-4 h-4 text-blue-700" />
            <h2 className="text-sm font-bold text-slate-900">{copy.title}</h2>
          </div>
          <p className="text-xs text-slate-600 mt-1">{copy.subtitle}</p>
        </div>

        <span
          data-testid="sar-verdict-badge"
          className={`inline-flex items-center px-2.5 py-1 rounded-md border text-xs font-semibold shrink-0 ${verdictBadge.cls}`}
        >
          {verdictBadge.label} · Tanimoto {comparison.tanimotoToParent}
        </span>
      </div>

      {/* 8 MedChem R-Group Clickable Buttons */}
      <div className="space-y-2">
        <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          {copy.selectTransformHint}
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {SAR_RGROUP_TRANSFORMS.map((tf) => {
            const active = tf.id === selectedTransform;
            return (
              <button
                key={tf.id}
                type="button"
                data-testid={`sar-tf-${tf.id}`}
                onClick={() => setSelectedTransform(tf.id)}
                className={`text-left px-3 py-2 rounded-lg border text-xs transition-colors cursor-pointer ${
                  active
                    ? 'bg-blue-700 text-white border-blue-700 shadow-xs'
                    : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <div className="font-semibold truncate">{tf.shortLabel}</div>
                <div className={`text-[10px] mt-0.5 line-clamp-1 ${active ? 'text-blue-100' : 'text-slate-500'}`}>
                  {tf.medChemGoal}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Side-by-Side 2D Structure Diff */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="border border-slate-200 rounded-lg p-3 bg-slate-50/60 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700">{copy.parentLabel}</span>
            <span className="font-mono text-[11px] text-slate-500">
              MW {comparison.parent.mw} · MPO {comparison.parent.mpoScore}
            </span>
          </div>
          <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
            <Molecule2DViewer
              graph={parentAnalysis.graph}
              heightClass="h-[170px]"
              compact
              formula={parentAnalysis.descriptors.formula}
            />
          </div>
          <div className="font-mono text-[10px] text-slate-500 break-all">{comparison.parent.smiles}</div>
        </div>

        <div className="border border-blue-200 rounded-lg p-3 bg-blue-50/30 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-blue-900 flex items-center gap-1">
              <ArrowRight className="w-3.5 h-3.5 text-blue-700" />
              <span>{copy.modifiedLabel}</span>
            </span>
            <span className="font-mono text-[11px] font-semibold text-blue-800">
              MW {comparison.modified.mw} · MPO {comparison.modified.mpoScore}
            </span>
          </div>
          <div className="bg-white border border-blue-200 rounded-md overflow-hidden">
            <Molecule2DViewer
              graph={modifiedAnalysis.graph}
              heightClass="h-[170px]"
              compact
              formula={modifiedAnalysis.descriptors.formula}
            />
          </div>
          <div className="font-mono text-[10px] text-blue-900 break-all">{comparison.modified.smiles}</div>
        </div>
      </div>

      {/* Live Quantified Delta KPI Strip */}
      <div
        data-testid="sar-delta-grid"
        className="grid grid-cols-2 sm:grid-cols-5 gap-2.5"
      >
        <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
          <div className="text-[10px] text-slate-500">ΔMPO Score</div>
          <div className={`text-sm font-bold font-mono tabular-nums ${mpoDelta.tone}`}>
            {mpoDelta.text}
          </div>
          <div className="text-[10px] text-slate-500 font-mono">
            {comparison.parent.mpoScore} → {comparison.modified.mpoScore}
          </div>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
          <div className="text-[10px] text-slate-500">ΔhERG IC50</div>
          <div className={`text-sm font-bold font-mono tabular-nums ${hergDelta.tone}`}>
            {hergDelta.text}
          </div>
          <div className="text-[10px] text-slate-500 font-mono">
            {comparison.parent.hergIc50uM} → {comparison.modified.hergIc50uM} µM
          </div>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
          <div className="text-[10px] text-slate-500">ΔESOL LogS</div>
          <div className={`text-sm font-bold font-mono tabular-nums ${logSDelta.tone}`}>
            {logSDelta.text}
          </div>
          <div className="text-[10px] text-slate-500 font-mono">
            {comparison.parent.logS} → {comparison.modified.logS}
          </div>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
          <div className="text-[10px] text-slate-500">ΔLogD7.4</div>
          <div className="text-sm font-bold font-mono tabular-nums text-slate-900">
            {comparison.deltaLogD74 > 0 ? '+' : ''}
            {comparison.deltaLogD74}
          </div>
          <div className="text-[10px] text-slate-500 font-mono">
            {comparison.parent.logD74} → {comparison.modified.logD74}
          </div>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
          <div className="text-[10px] text-slate-500">ΔFIH QD Dose</div>
          <div className={`text-sm font-bold font-mono tabular-nums ${doseDelta.tone}`}>
            {doseDelta.text}
          </div>
          <div className="text-[10px] text-slate-500 font-mono">
            {comparison.parent.fihDailyDoseMg} → {comparison.modified.fihDailyDoseMg} mg
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <p className="text-[11px] text-slate-600">{comparison.transform.medChemGoal}</p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="sar-apply-editor-btn"
            onClick={() => onApplyToEditor(comparison.modified.name, comparison.modified.smiles)}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-semibold bg-blue-700 hover:bg-blue-800 text-white transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{copy.applyToEditorBtn}</span>
          </button>
          <button
            type="button"
            data-testid="sar-add-pool-btn"
            onClick={handleAdd}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-semibold bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 transition-colors cursor-pointer"
          >
            {addedFeedback ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{addedFeedback ? copy.addedToast : copy.addToPoolBtn}</span>
          </button>
        </div>
      </div>
    </section>
  );
};
