import React, { useMemo, useState } from 'react';
import { Layers, Pin, Redo2, RotateCcw, Undo2 } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V119_COPY } from '../i18n/v119Translations';
import {
  attachVisualBuilderFragment,
  VISUAL_BUILDER_FRAGMENTS,
  type VisualFragmentGroup,
} from '../scientific/v119Engine';
import type { MoleculeAnalysisResult } from '../scientific/types';

interface VisualFragmentBuilderCardProps {
  currentSmiles: string;
  currentName: string;
  baselineSnapshot: {
    mw: number;
    logP: number;
    logS: number;
    tpsa?: number;
    qed?: number;
    smiles: string;
    name: string;
  } | null;
  currentAnalysis: MoleculeAnalysisResult;
  currentLogS: number;
  canUndo: boolean;
  canRedo: boolean;
  historyCount: number;
  onAttachResult: (nextSmiles: string, nextName: string, nextAnalysis: MoleculeAnalysisResult, tag: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onReset: () => void;
  onPinVariant?: () => void;
  isPinned?: boolean;
}

export const VisualFragmentBuilderCard: React.FC<VisualFragmentBuilderCardProps> = ({
  currentSmiles,
  currentName,
  baselineSnapshot,
  currentAnalysis,
  currentLogS,
  canUndo,
  canRedo,
  historyCount,
  onAttachResult,
  onUndo,
  onRedo,
  onReset,
  onPinVariant,
  isPinned,
}) => {
  const { locale } = useI18n();
  const copy = V119_COPY[locale].fragmentBuilder;
  const [activeGroup, setActiveGroup] = useState<VisualFragmentGroup>('solubility');
  const [attachError, setAttachError] = useState<string | null>(null);

  const groups: Array<{ id: VisualFragmentGroup; label: string }> = [
    { id: 'solubility', label: copy.groupSolubility },
    { id: 'metabolic_shield', label: copy.groupMetabolic },
    { id: 'cns_compact', label: copy.groupCns },
    { id: 'hinge_hbond', label: copy.groupHinge },
  ];

  const visibleFragments = useMemo(
    () => VISUAL_BUILDER_FRAGMENTS.filter((f) => f.group === activeGroup),
    [activeGroup]
  );

  const handleAttach = (fragmentId: string) => {
    setAttachError(null);
    const res = attachVisualBuilderFragment(currentSmiles, fragmentId);
    if (!res.success || !res.nextAnalysis) {
      setAttachError(res.error ?? 'Attachment failed on current scaffold');
      return;
    }
    const baseName = currentName.replace(/\s*\+\s*\[.*\]$/, '').trim() || 'Molecule';
    const nextName = `${baseName} +[${res.fragment.formulaTag}]`;
    onAttachResult(res.nextSmiles, nextName, res.nextAnalysis, res.fragment.formulaTag);
  };

  const deltas = useMemo(() => {
    if (!baselineSnapshot) return null;
    const d = currentAnalysis.descriptors;
    return {
      mw: Number((d.molecularWeight - baselineSnapshot.mw).toFixed(1)),
      logP: Number((d.logP - baselineSnapshot.logP).toFixed(2)),
      logS: Number((currentLogS - baselineSnapshot.logS).toFixed(2)),
      tpsa:
        baselineSnapshot.tpsa !== undefined
          ? Number((d.tpsa - baselineSnapshot.tpsa).toFixed(1))
          : null,
      qed:
        baselineSnapshot.qed !== undefined
          ? Number((d.qedEstimate - baselineSnapshot.qed).toFixed(3))
          : null,
    };
  }, [baselineSnapshot, currentAnalysis, currentLogS]);

  const fmtDelta = (val: number, digits = 1) =>
    `${val >= 0 ? '+' : ''}${val.toFixed(digits)}`;

  return (
    <section
      data-testid="visual-fragment-builder-card"
      className="bg-white border border-slate-200 rounded-xl p-4 space-y-3.5"
    >
      {/* Header + History Controls */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5 border-b border-slate-100 pb-3">
        <div className="space-y-0.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Layers className="w-4 h-4 text-blue-700 shrink-0" />
            <h3 className="text-sm font-bold text-slate-900">{copy.title}</h3>
            {historyCount > 0 && (
              <span className="text-[11px] font-mono text-slate-500 whitespace-nowrap shrink-0">
                · {historyCount} {copy.historySteps}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-600">{copy.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="builder-undo-btn"
            disabled={!canUndo}
            onClick={onUndo}
            className="inline-flex items-center gap-1 h-8 px-2.5 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span>{copy.undoBtn}</span>
          </button>
          <button
            type="button"
            data-testid="builder-redo-btn"
            disabled={!canRedo}
            onClick={onRedo}
            className="inline-flex items-center gap-1 h-8 px-2.5 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
          >
            <Redo2 className="w-3.5 h-3.5" />
            <span>{copy.redoBtn}</span>
          </button>
          <button
            type="button"
            data-testid="builder-reset-btn"
            disabled={!canUndo && !canRedo}
            onClick={onReset}
            className="inline-flex items-center gap-1 h-8 px-2.5 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{copy.resetBtn}</span>
          </button>
          {onPinVariant && (
            <button
              type="button"
              data-testid="builder-pin-btn"
              onClick={onPinVariant}
              className={`inline-flex items-center gap-1 h-8 px-3 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                isPinned
                  ? 'bg-blue-50 border-blue-300 text-blue-800'
                  : 'bg-slate-900 border-slate-900 text-white hover:bg-slate-800'
              }`}
            >
              <Pin className="w-3.5 h-3.5" />
              <span>{isPinned ? copy.pinnedBtn : copy.pinBtn}</span>
            </button>
          )}
        </div>
      </div>

      {/* Category Segmented Bar + Live Delta Strip */}
      <div className="flex flex-col gap-2">
        <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg self-start max-w-full overflow-x-auto">
          {groups.map((g) => (
            <button
              key={g.id}
              type="button"
              data-testid={`builder-group-${g.id}`}
              onClick={() => setActiveGroup(g.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeGroup === g.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>

        {deltas && (
          <div
            data-testid="builder-delta-strip"
            className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[11px] font-mono tabular-nums text-slate-600 bg-slate-50 border border-slate-100 rounded-lg px-3 py-1.5"
          >
            <span className="font-sans text-slate-500">{copy.deltaPreviewTitle}:</span>
            <span>ΔMW {fmtDelta(deltas.mw, 1)}</span>
            <span>ΔcLogP {fmtDelta(deltas.logP, 2)}</span>
            <span className={deltas.logS >= 0 ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>
              ΔLogS {fmtDelta(deltas.logS, 2)}
            </span>
            {deltas.tpsa !== null && <span>ΔTPSA {fmtDelta(deltas.tpsa, 1)}</span>}
            {deltas.qed !== null && (
              <span className={deltas.qed >= 0 ? 'text-emerald-700 font-semibold' : 'text-rose-700'}>
                ΔQED {fmtDelta(deltas.qed, 3)}
              </span>
            )}
          </div>
        )}
      </div>

      {attachError && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          {attachError}
        </div>
      )}

      {/* Click-to-Attach Fragment Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {visibleFragments.map((frag) => {
          const label = locale === 'zh' ? frag.labelZh : locale === 'ja' ? frag.labelJa : frag.labelEn;
          const rationale =
            locale === 'zh' ? frag.rationaleZh : locale === 'ja' ? frag.rationaleJa : frag.rationaleEn;
          return (
            <button
              key={frag.id}
              type="button"
              data-testid={`builder-frag-${frag.id}`}
              onClick={() => handleAttach(frag.id)}
              className="text-left bg-slate-50 hover:bg-blue-50/70 border border-slate-200 hover:border-blue-400 rounded-lg p-3 transition-colors group cursor-pointer"
            >
              <div className="flex items-center justify-between gap-1.5 min-w-0">
                <span className="text-xs font-bold text-slate-900 group-hover:text-blue-800 truncate">
                  + {label}
                </span>
                <span className="text-[10.5px] font-mono text-blue-700 shrink-0">
                  {frag.formulaTag}
                </span>
              </div>
              <div className="mt-1 text-[10px] font-mono text-slate-500 truncate">
                {frag.smilesBranch}
              </div>
              <p className="mt-1.5 text-[11px] text-slate-600 leading-snug line-clamp-2">
                {rationale}
              </p>
            </button>
          );
        })}
      </div>
    </section>
  );
};
