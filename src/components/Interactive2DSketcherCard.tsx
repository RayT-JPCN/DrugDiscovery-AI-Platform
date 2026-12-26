import React, { useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Redo2, RotateCcw, Sparkles, Trash2, Undo2 } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { analyzeMolecule } from '../scientific/smiles';
import {
  applySketcherEdit,
  evaluateSketcherComparison,
  SKETCHER_RGROUP_OPTIONS,
  type SketcherEditAction,
  type SketcherElement,
  type SketcherRadarAxis,
} from '../scientific/interactiveSketcher';
import type { ProteinTarget } from '../scientific/types';
import { Molecule2DViewer } from './Molecule2DViewer';

interface Interactive2DSketcherCardProps {
  parentSmiles: string;
  parentName: string;
  activeTarget: ProteinTarget;
  onAddToPool: (name: string, smiles: string) => string | null;
  onSyncExplorer?: (name: string, smiles: string) => void;
}

const ELEMENTS: SketcherElement[] = ['C', 'N', 'O', 'F', 'Cl', 'S'];

function buildRadarPolygon(axes: SketcherRadarAxis[], field: 'parentNorm' | 'editedNorm', cx: number, cy: number, radius: number): string {
  return axes
    .map((axis, idx) => {
      const angle = (Math.PI * 2 * idx) / axes.length - Math.PI / 2;
      const r = (axis[field] / 100) * radius;
      const x = cx + Math.cos(angle) * r;
      const y = cy + Math.sin(angle) * r;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

export const Interactive2DSketcherCard: React.FC<Interactive2DSketcherCardProps> = ({
  parentSmiles,
  parentName,
  activeTarget,
  onAddToPool,
  onSyncExplorer,
}) => {
  const { locale } = useI18n();
  const isEn = locale === 'en';

  const [currentSmiles, setCurrentSmiles] = useState(parentSmiles);
  const [editHistory, setEditHistory] = useState<Array<{ smiles: string; tag: string }>>([]);
  const [redoStack, setRedoStack] = useState<Array<{ smiles: string; tag: string }>>([]);
  const [selectedAtomId, setSelectedAtomId] = useState<number | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [addedNotice, setAddedNotice] = useState<string | null>(null);
  const lastSyncedSmilesRef = React.useRef<string | null>(null);

  useEffect(() => {
    setCurrentSmiles(parentSmiles);
    setEditHistory([]);
    setRedoStack([]);
    setSelectedAtomId(null);
    setEditError(null);
    if (lastSyncedSmilesRef.current === parentSmiles) {
      lastSyncedSmilesRef.current = null;
    } else {
      setAddedNotice(null);
    }
  }, [parentSmiles]);

  const parsedCurrent = useMemo(() => {
    const res = analyzeMolecule(currentSmiles);
    return res.success ? res : null;
  }, [currentSmiles]);

  // Auto-select first editable aromatic/aliphatic carbon if none selected
  const effectiveAtomId = useMemo(() => {
    if (!parsedCurrent) return null;
    if (selectedAtomId !== null && parsedCurrent.graph.atoms.some((a) => a.id === selectedAtomId)) {
      return selectedAtomId;
    }
    const candidateAtom =
      parsedCurrent.graph.atoms.find((a) => a.element === 'C' && a.implicitH > 0) ??
      parsedCurrent.graph.atoms[0];
    return candidateAtom ? candidateAtom.id : null;
  }, [parsedCurrent, selectedAtomId]);

  const activeAtom = useMemo(
    () => parsedCurrent?.graph.atoms.find((a) => a.id === effectiveAtomId) ?? null,
    [parsedCurrent, effectiveAtomId]
  );

  const comparison = useMemo(
    () =>
      evaluateSketcherComparison(
        parentSmiles,
        currentSmiles,
        activeTarget,
        parentName,
        `${parentName} [Edited]`
      ),
    [parentSmiles, currentSmiles, activeTarget, parentName]
  );

  const handleAction = (action: SketcherEditAction) => {
    if (effectiveAtomId === null) return;
    setEditError(null);
    setAddedNotice(null);
    const res = applySketcherEdit(currentSmiles, effectiveAtomId, action);
    if (!res.success || !res.nextSmiles) {
      setEditError(res.error ?? (isEn ? 'Valence constraint prevented this edit.' : '该原子价键已饱和，无法执行此结构微调。'));
      return;
    }
    setEditHistory((prev) => [...prev.slice(-14), { smiles: currentSmiles, tag: res.actionTag ?? 'Edit' }]);
    setRedoStack([]);
    setCurrentSmiles(res.nextSmiles);
    if (action.kind === 'delete_atom') {
      setSelectedAtomId(null);
    }
  };

  const handleUndo = () => {
    if (editHistory.length === 0) return;
    const prev = editHistory[editHistory.length - 1];
    setEditHistory((h) => h.slice(0, -1));
    setRedoStack((r) => [...r.slice(-14), { smiles: currentSmiles, tag: prev.tag }]);
    setCurrentSmiles(prev.smiles);
    setEditError(null);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setEditHistory((h) => [...h.slice(-14), { smiles: currentSmiles, tag: next.tag }]);
    setCurrentSmiles(next.smiles);
    setEditError(null);
  };

  const handleReset = () => {
    setCurrentSmiles(parentSmiles);
    setEditHistory([]);
    setRedoStack([]);
    setSelectedAtomId(null);
    setEditError(null);
    setAddedNotice(null);
  };

  const editedDisplayName = useMemo(() => {
    if (editHistory.length === 0) return parentName;
    const lastTag = editHistory[editHistory.length - 1]?.tag ?? 'Mod';
    return `${parentName.replace(/\s*\[.*\]$/, '')} [${lastTag}]`;
  }, [parentName, editHistory]);

  const handleAddToPool = () => {
    const err = onAddToPool(editedDisplayName, currentSmiles);
    if (err) {
      setAddedNotice(`✖ ${err}`);
    } else {
      setAddedNotice(
        isEn
          ? `Added "${editedDisplayName}" to active candidate pool.`
          : `已将微调分子「${editedDisplayName}」加入工作台候选池！`
      );
      if (onSyncExplorer) {
        lastSyncedSmilesRef.current = currentSmiles;
        onSyncExplorer(editedDisplayName, currentSmiles);
      }
    }
  };

  const fmtDelta = (val: number, digits = 1, invertGood = false) => {
    const good = invertGood ? val <= 0 : val >= 0;
    const sign = val >= 0 ? '+' : '';
    return {
      text: `${sign}${val.toFixed(digits)}`,
      cls:
        Math.abs(val) < 0.001
          ? 'text-slate-500'
          : good
            ? 'text-emerald-700 font-semibold'
            : 'text-rose-700 font-semibold',
    };
  };

  return (
    <section
      data-testid="interactive-2d-sketcher"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Pencil className="w-4 h-4 text-blue-700 shrink-0" />
            <h2 className="text-base font-bold text-slate-900">
              {isEn
                ? 'Interactive 2D Molecule Sketcher & Live Property Radar'
                : '交互式 2D 分子结构微调画板 · 实时打分雷达'}
            </h2>
            <span className="text-[11px] font-mono text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">
              {activeTarget.symbol}
            </span>
          </div>
          <p className="text-xs text-slate-600">
            {isEn
              ? 'Click any atom on the 2D canvas to swap elements, attach medicinal-chemistry R-groups, or prune terminal atoms with instant target-aware MPO / MoA / ESOL / Tox21 re-scoring.'
              : '直接点击 2D 画布中的任意原子，即可替换元素、挂载常见药物化学 R 基团或删除端基原子；每次微调实时重算 MPO、靶点 MoA、水溶性、毒理与雷达对比。'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="sketcher-undo-btn"
            disabled={editHistory.length === 0}
            onClick={handleUndo}
            className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 disabled:opacity-40 border border-slate-300 rounded-md cursor-pointer whitespace-nowrap"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span>{isEn ? 'Undo' : '撤销'}</span>
          </button>
          <button
            type="button"
            data-testid="sketcher-redo-btn"
            disabled={redoStack.length === 0}
            onClick={handleRedo}
            className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 disabled:opacity-40 border border-slate-300 rounded-md cursor-pointer whitespace-nowrap"
          >
            <Redo2 className="w-3.5 h-3.5" />
            <span>{isEn ? 'Redo' : '重做'}</span>
          </button>
          <button
            type="button"
            data-testid="sketcher-reset-btn"
            disabled={editHistory.length === 0}
            onClick={handleReset}
            className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 disabled:opacity-40 border border-slate-300 rounded-md cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{isEn ? 'Reset' : '还原母核'}</span>
          </button>
          <button
            type="button"
            data-testid="sketcher-add-pool-btn"
            onClick={handleAddToPool}
            className="h-8 px-3 inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isEn ? 'Add to Pool' : '加入候选池'}</span>
          </button>
        </div>
      </div>

      {/* Main Split: Interactive 2D Canvas + Edit Controls | Live Radar & Deltas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Interactive 2D Canvas & Atom Toolbars (7 cols) */}
        <div className="lg:col-span-7 space-y-3">
          {parsedCurrent && (
            <Molecule2DViewer
              graph={parsedCurrent.graph}
              title={editedDisplayName}
              formula={parsedCurrent.descriptors.formula}
              heightClass="h-[300px]"
              interactiveEditMode
              selectedAtomId={effectiveAtomId}
              onSelectAtom={(id) => {
                setSelectedAtomId(id);
                setEditError(null);
              }}
            />
          )}

          {/* Selected Atom Status + Element Swap + Delete */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-700">
                  {isEn ? 'Selected Atom:' : '当前选中原子：'}
                </span>
                {activeAtom ? (
                  <span
                    data-testid="sketcher-selected-atom-badge"
                    className="font-mono font-semibold text-blue-800 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded"
                  >
                    #{activeAtom.id} ({activeAtom.element}
                    {activeAtom.aromatic ? '·arom' : ''}, H:{activeAtom.implicitH})
                  </span>
                ) : (
                  <span className="text-slate-500">{isEn ? 'Click an atom above' : '点击上方任意原子'}</span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-slate-500">{isEn ? 'Swap Element:' : '替换元素：'}</span>
                {ELEMENTS.map((el) => (
                  <button
                    key={el}
                    type="button"
                    data-testid={`sketcher-element-${el}`}
                    onClick={() => handleAction({ kind: 'replace_element', element: el })}
                    className={`h-7 px-2 font-mono text-xs font-semibold rounded border cursor-pointer transition-colors ${
                      activeAtom?.element === el
                        ? 'bg-blue-700 text-white border-blue-700'
                        : 'bg-white text-slate-800 border-slate-300 hover:bg-blue-50 hover:border-blue-400'
                    }`}
                  >
                    {el}
                  </button>
                ))}
                <button
                  type="button"
                  data-testid="sketcher-delete-atom-btn"
                  onClick={() => handleAction({ kind: 'delete_atom' })}
                  title={isEn ? 'Delete terminal atom' : '删除端基原子'}
                  className="h-7 px-2 inline-flex items-center gap-1 text-[11px] font-medium bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>{isEn ? 'Del' : '删端基'}</span>
                </button>
              </div>
            </div>

            {/* R-Group Palette */}
            <div className="pt-2 border-t border-slate-200 space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                <Sparkles className="w-3.5 h-3.5 text-teal-600" />
                <span>
                  {isEn
                    ? 'Attach Medicinal-Chemistry R-Group to Selected Atom:'
                    : '在选中原子处一键挂载药化 R 基团：'}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                {SKETCHER_RGROUP_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`sketcher-rgroup-${opt.id}`}
                    onClick={() => handleAction({ kind: 'attach_rgroup', rgroup: opt.id })}
                    className="text-left px-2 py-1.5 rounded bg-white hover:bg-teal-50 border border-slate-200 hover:border-teal-400 transition-colors cursor-pointer"
                  >
                    <div className="text-xs font-mono font-bold text-slate-900">{opt.symbol}</div>
                    <div className="text-[10px] text-slate-500 truncate">
                      {isEn ? opt.hintEn : opt.hintZh}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div
              data-testid="sketcher-live-smiles"
              className="text-[11px] font-mono text-slate-600 bg-white border border-slate-200 rounded px-2.5 py-1.5 break-all"
            >
              <span className="font-semibold text-slate-800 mr-1.5">SMILES:</span>
              {currentSmiles}
            </div>
          </div>

          {editError && (
            <div role="alert" className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-md px-3 py-2">
              ✖ {editError}
            </div>
          )}
          {addedNotice && (
            <div
              data-testid="sketcher-added-notice"
              role="status"
              className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md px-3 py-2"
            >
              ● {addedNotice}
            </div>
          )}
        </div>

        {/* Right: Live 5-Axis SVG Property Radar & Before-vs-After Metric Deltas (5 cols) */}
        <div className="lg:col-span-5 space-y-3">
          {comparison && (
            <div className="bg-slate-50/70 border border-slate-200 rounded-lg p-4 space-y-3.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-900">
                  {isEn ? 'Live Property Radar (Before vs After)' : '实时药化性质雷达（修改前 vs 修改后）'}
                </h3>
                <div className="flex items-center gap-3 text-[10px]">
                  <span className="inline-flex items-center gap-1 text-slate-500">
                    <span className="w-2.5 h-0.5 bg-slate-400 inline-block" />
                    {isEn ? 'Parent' : '母核'}
                  </span>
                  <span className="inline-flex items-center gap-1 text-blue-700 font-semibold">
                    <span className="w-2.5 h-1 bg-blue-600 inline-block rounded-xs" />
                    {isEn ? 'Edited' : '微调后'}
                  </span>
                </div>
              </div>

              {/* Crisp 5-Axis SVG Radar */}
              <div className="flex justify-center">
                <svg
                  data-testid="sketcher-live-radar"
                  viewBox="0 0 260 220"
                  className="w-full max-w-[260px] h-[200px]"
                  role="img"
                  aria-label="Live Property Radar"
                >
                  {[25, 50, 75, 100].map((pct) => {
                    const pts = comparison.radarAxes
                      .map((_, idx) => {
                        const a = (Math.PI * 2 * idx) / comparison.radarAxes.length - Math.PI / 2;
                        const r = (pct / 100) * 76;
                        return `${(130 + Math.cos(a) * r).toFixed(1)},${(112 + Math.sin(a) * r).toFixed(1)}`;
                      })
                      .join(' ');
                    return (
                      <polygon
                        key={pct}
                        points={pts}
                        fill="none"
                        stroke="#e2e8f0"
                        strokeWidth={pct === 100 ? 1.2 : 0.8}
                      />
                    );
                  })}
                  {comparison.radarAxes.map((axis, idx) => {
                    const a = (Math.PI * 2 * idx) / comparison.radarAxes.length - Math.PI / 2;
                    const x2 = 130 + Math.cos(a) * 76;
                    const y2 = 112 + Math.sin(a) * 76;
                    const lx = 130 + Math.cos(a) * 95;
                    const ly = 112 + Math.sin(a) * 93;
                    return (
                      <g key={axis.key}>
                        <line x1={130} y1={112} x2={x2} y2={y2} stroke="#cbd5e1" strokeWidth={0.8} />
                        <text
                          x={lx}
                          y={ly}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          className="fill-slate-600 text-[9.5px] font-medium"
                        >
                          {isEn ? axis.labelEn : axis.labelZh}
                        </text>
                      </g>
                    );
                  })}
                  {/* Parent Baseline Polygon */}
                  <polygon
                    points={buildRadarPolygon(comparison.radarAxes, 'parentNorm', 130, 112, 76)}
                    fill="rgba(148, 163, 184, 0.16)"
                    stroke="#64748b"
                    strokeWidth={1.5}
                    strokeDasharray="4 3"
                  />
                  {/* Edited Polygon */}
                  <polygon
                    points={buildRadarPolygon(comparison.radarAxes, 'editedNorm', 130, 112, 76)}
                    fill="rgba(37, 99, 235, 0.22)"
                    stroke="#1d4ed8"
                    strokeWidth={2}
                  />
                </svg>
              </div>

              {/* Delta Matrix */}
              <div
                data-testid="sketcher-delta-metrics"
                className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums"
              >
                {[
                  {
                    label: isEn ? 'Composite MPO' : '综合评分 MPO',
                    val: comparison.editedEval.compositeScore.toFixed(1),
                    delta: fmtDelta(comparison.deltaScore, 1),
                  },
                  {
                    label: isEn ? `${activeTarget.symbol} MoA` : `${activeTarget.symbol} 机制分`,
                    val: (comparison.editedEval.mechanismProfile?.moaScore ?? comparison.editedEval.compositeScore).toFixed(1),
                    delta: fmtDelta(comparison.deltaMoaScore, 1),
                  },
                  {
                    label: 'ESOL LogS',
                    val: comparison.editedEval.esol.logS.toFixed(2),
                    delta: fmtDelta(comparison.deltaLogS, 2),
                  },
                  {
                    label: 'Tox21 Risk',
                    val: `${(comparison.editedEval.tox21.overallRiskScore * 100).toFixed(1)}%`,
                    delta: fmtDelta(comparison.deltaToxPct, 1, true),
                  },
                  {
                    label: 'MW / cLogP',
                    val: `${comparison.editedEval.descriptors.molecularWeight.toFixed(0)} / ${comparison.editedEval.descriptors.logP.toFixed(2)}`,
                    delta: fmtDelta(comparison.deltaLogP, 2, true),
                  },
                  {
                    label: 'QED / Ro5',
                    val: `${comparison.editedEval.descriptors.qedEstimate.toFixed(3)} · ${comparison.editedEval.descriptors.lipinski.violations}v`,
                    delta: fmtDelta(comparison.deltaQed, 3),
                  },
                ].map((m) => (
                  <div
                    key={m.label}
                    className="bg-white border border-slate-200 rounded-md px-2.5 py-2 space-y-0.5"
                  >
                    <div className="font-sans text-[10.5px] text-slate-500">{m.label}</div>
                    <div className="flex items-baseline justify-between gap-1">
                      <span className="font-bold text-slate-900">{m.val}</span>
                      <span className={`text-[11px] ${m.delta.cls}`}>{m.delta.text}</span>
                    </div>
                  </div>
                ))}
              </div>

              {comparison.editedGckFold4mM !== null && (
                <div
                  data-testid="sketcher-gck-fold-banner"
                  className="rounded-md border border-teal-200 bg-teal-50/70 px-3 py-2 flex items-center justify-between text-xs"
                >
                  <span className="font-medium text-teal-900">
                    {isEn ? 'GCK 4 mM Basal Fold Activation' : 'GCK 4 mM 低糖基础激活倍数'}
                  </span>
                  <span className="font-mono font-bold text-teal-800">
                    {comparison.editedGckFold4mM.toFixed(2)}×{' '}
                    {comparison.deltaGckFold4mM !== null && (
                      <span
                        className={
                          comparison.deltaGckFold4mM <= 0 ? 'text-emerald-700' : 'text-amber-700'
                        }
                      >
                        ({comparison.deltaGckFold4mM >= 0 ? '+' : ''}
                        {comparison.deltaGckFold4mM.toFixed(2)}×)
                      </span>
                    )}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
