import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  Crosshair,
  ExternalLink,
  Layers,
  Loader2,
  PlusCircle,
  RefreshCw,
  Search,
  Sparkles,
  Wrench,
} from 'lucide-react';
import {
  diagnosePocketInteractions,
  generatePocketRepairAnalogs,
  type PocketInteractionDiagnostic,
  type PocketRepairAnalog,
  type ResolvedProteinStructure,
} from '../scientific/v133Engine';
import { Molecule2DViewer } from './Molecule2DViewer';
import { analyzeMolecule } from '../scientific/smiles';

interface LiveStructurePocketRepairCardProps {
  defaultTargetSymbol: string;
  activeLigandName: string;
  activeLigandSmiles: string;
  baselineDockingKcal: number;
  onAddCandidate?: (name: string, smiles: string) => string | null;
  onLoadLivePdbIntoViewport?: (payload: {
    pdbId: string | null;
    uniprotId: string | null;
    targetSymbol: string;
  }) => Promise<void> | void;
  onFocusResidue?: (diag: PocketInteractionDiagnostic) => void;
  focusedResidueId?: string | null;
  locale: 'zh' | 'ja' | 'en';
}

export const LiveStructurePocketRepairCard: React.FC<LiveStructurePocketRepairCardProps> = ({
  defaultTargetSymbol,
  activeLigandName,
  activeLigandSmiles,
  baselineDockingKcal,
  onAddCandidate,
  onLoadLivePdbIntoViewport,
  onFocusResidue,
  focusedResidueId,
  locale,
}) => {
  const isEn = locale === 'en';
  const [isLoadingInto3d, setIsLoadingInto3d] = useState(false);
  const [targetInput, setTargetInput] = useState(
    defaultTargetSymbol.split(/\s+/)[0].replace(/[^A-Za-z0-9_-]/g, '') || 'GCK'
  );
  const [resolved, setResolved] = useState<ResolvedProteinStructure | null>(null);
  const [isResolving, setIsResolving] = useState(false);
  const [resolveError, setResolveError] = useState<string | null>(null);

  const [repairAnalogs, setRepairAnalogs] = useState<PocketRepairAnalog[]>([]);
  const [isRepairing, setIsRepairing] = useState(false);
  const [adoptedMap, setAdoptedMap] = useState<Record<string, boolean>>({});
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const effectiveSymbol = resolved?.targetSymbol || targetInput || 'GCK';

  const diagnostics: PocketInteractionDiagnostic[] = useMemo(
    () => diagnosePocketInteractions(activeLigandSmiles, effectiveSymbol),
    [activeLigandSmiles, effectiveSymbol]
  );

  const fetchLiveStructure = async (symbol: string, refresh = false) => {
    const clean = symbol.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24);
    if (!clean) return;
    setIsResolving(true);
    setResolveError(null);
    try {
      const resp = await fetch(
        `/api/structure/resolve?target=${encodeURIComponent(clean)}${refresh ? '&refresh=1' : ''}`
      );
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = (await resp.json()) as ResolvedProteinStructure;
      setResolved(data);
    } catch (err) {
      setResolveError(
        err instanceof Error ? err.message : isEn ? 'Structure lookup failed' : '结构解析失败'
      );
    } finally {
      setIsResolving(false);
    }
  };

  useEffect(() => {
    const cleanDefault =
      defaultTargetSymbol.split(/\s+/)[0].replace(/[^A-Za-z0-9_-]/g, '') || 'GCK';
    setTargetInput(cleanDefault);
    void fetchLiveStructure(cleanDefault, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultTargetSymbol]);

  const handleRunPocketRepair = async () => {
    setIsRepairing(true);
    setToastMsg(null);
    try {
      const resp = await fetch('/api/docking/pocket-repair', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetSymbol: effectiveSymbol,
          smiles: activeLigandSmiles,
          moleculeName: activeLigandName,
          baselineDockingKcal,
        }),
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = (await resp.json()) as { analogs: PocketRepairAnalog[] };
      setRepairAnalogs(data.analogs ?? []);
      setToastMsg(
        isEn
          ? `Generated ${(data.analogs ?? []).length} pocket-guided 3D repair analogs for ${effectiveSymbol}.`
          : `已针对 ${effectiveSymbol} 口袋空间冲突与氢键缺失生成 ${(data.analogs ?? []).length} 个 3D 定向修补分子。`
      );
    } catch {
      const local = generatePocketRepairAnalogs(
        activeLigandSmiles,
        activeLigandName,
        effectiveSymbol,
        baselineDockingKcal
      );
      setRepairAnalogs(local);
      setToastMsg(
        isEn
          ? `Generated ${local.length} pocket-guided 3D repair analogs via deterministic engine.`
          : `已通过本地 3D 口袋修补引擎生成 ${local.length} 个定向优化结构。`
      );
    } finally {
      setIsRepairing(false);
    }
  };

  const handleAdoptAnalog = (analog: PocketRepairAnalog) => {
    if (!onAddCandidate) return;
    const err = onAddCandidate(analog.name, analog.smiles);
    if (!err) {
      setAdoptedMap((prev) => ({ ...prev, [analog.id]: true }));
      setToastMsg(
        isEn
          ? `Added "${analog.name}" into active workspace candidate pool.`
          : `已将「${analog.name}」一键纳入当前研究工作台候选池！`
      );
    } else {
      setToastMsg(err);
    }
  };

  const clashCount = diagnostics.filter((d) => d.severity === 'clash').length;
  const warnCount = diagnostics.filter((d) => d.severity === 'warning').length;

  return (
    <section
      data-testid="live-structure-pocket-repair-card"
      className="rounded-xl border border-sky-200 bg-white p-5 shadow-xs space-y-4"
    >
      {/* Header & Arbitrary Target Lookup Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
        <div className="flex items-start gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-600 text-white">
            <Box className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">
              {isEn
                ? 'Arbitrary-Target Live Structure Resolver (RCSB PDB / AlphaFold DB) & Pocket-Guided 3D Repair'
                : '任意靶点实测 3D 结构直连（RCSB PDB / AlphaFold DB）& 口袋冲突定向修补'}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              {isEn
                ? 'Resolve crystal or AlphaFold structures for any discovered target (e.g. WEE1, NLRP3, RIPK1), audit steric clashes/missing H-bonds, and generate repaired analogs back into the workspace.'
                : '支持对任意新发现靶点（如 WEE1、NLRP3、RIPK1 或自定义基因）实时拉取 RCSB 晶体/AlphaFold 结构，诊断残基冲突并一键生成 3D 修补改构体回流工作台。'}
            </p>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void fetchLiveStructure(targetInput, false);
          }}
          className="flex flex-wrap items-center gap-2"
        >
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              data-testid="live-structure-target-input"
              value={targetInput}
              onChange={(e) => setTargetInput(e.target.value.toUpperCase())}
              placeholder="WEE1 / NLRP3 / GCK"
              aria-label="Target gene symbol"
              className="w-36 pl-8 pr-2.5 py-1.5 text-xs font-mono bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:bg-white focus:border-sky-500"
            />
          </div>
          <button
            type="submit"
            data-testid="resolve-live-structure-btn"
            disabled={isResolving}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:bg-slate-400 text-xs font-semibold text-white cursor-pointer"
          >
            {isResolving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            {isEn ? 'Resolve Live 3D' : '拉取 RCSB / AlphaFold 结构'}
          </button>
          <div className="flex items-center gap-1">
            {['WEE1', 'NLRP3', 'RIPK1'].map((sym) => (
              <button
                key={sym}
                type="button"
                onClick={() => {
                  setTargetInput(sym);
                  void fetchLiveStructure(sym, false);
                }}
                className="px-2 py-1 rounded border border-slate-200 bg-slate-50 hover:bg-sky-50 hover:border-sky-300 text-[11px] font-mono text-slate-700 cursor-pointer"
              >
                {sym}
              </button>
            ))}
          </div>
        </form>
      </div>

      {/* Resolved Live Structure Metadata Banner */}
      {resolveError && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          {resolveError}
        </div>
      )}

      {resolved && (
        <div
          data-testid="resolved-structure-banner"
          className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
        >
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm font-bold text-slate-900">
                {resolved.targetSymbol}
              </span>
              {resolved.uniprotId && (
                <span className="rounded bg-white border border-slate-200 px-2 py-0.5 font-mono text-[11px] text-slate-700">
                  UniProt {resolved.uniprotId}
                </span>
              )}
              {resolved.pdbId && (
                <span className="rounded bg-sky-100 border border-sky-200 px-2 py-0.5 font-mono text-[11px] font-semibold text-sky-900">
                  PDB {resolved.pdbId}
                  {resolved.resolutionAngstrom ? ` · ${resolved.resolutionAngstrom} Å` : ''}
                </span>
              )}
              {resolved.alphafoldId && (
                <span className="rounded bg-indigo-50 border border-indigo-200 px-2 py-0.5 font-mono text-[11px] text-indigo-800">
                  {resolved.alphafoldId}
                  {resolved.plddtMean ? ` · pLDDT ${resolved.plddtMean}` : ''}
                </span>
              )}
              <span className="rounded bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-800">
                {resolved.sourceMode === 'rcsb-live'
                  ? isEn
                    ? 'RCSB Live'
                    : 'RCSB 实时联网'
                  : resolved.sourceMode === 'alphafold-live'
                    ? 'AlphaFold Live'
                    : isEn
                      ? 'Curated Fallback'
                      : '本地权威兜底'}
                {resolved.cacheHit ? ' · LRU HIT' : ''}
              </span>
            </div>
            <p className="text-xs text-slate-700 font-medium">{resolved.title}</p>
            <p className="text-[11px] text-slate-500">
              {isEn ? resolved.pocketSummaryEn : resolved.pocketSummaryZh}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onLoadLivePdbIntoViewport && (resolved.pdbId || resolved.uniprotId) && (
              <button
                type="button"
                data-testid="load-live-3d-into-viewport-btn"
                disabled={isLoadingInto3d}
                onClick={async () => {
                  setIsLoadingInto3d(true);
                  try {
                    await onLoadLivePdbIntoViewport({
                      pdbId: resolved.pdbId,
                      uniprotId: resolved.uniprotId,
                      targetSymbol: resolved.targetSymbol,
                    });
                  } finally {
                    setIsLoadingInto3d(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                {isLoadingInto3d ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Layers className="w-3.5 h-3.5 text-sky-400" />
                )}
                {isEn ? 'Load Real 3D Into Viewport' : '载入实测 3D 晶体至上方画布'}
              </button>
            )}
            {resolved.rcsbUrl && (
              <a
                href={resolved.rcsbUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700"
              >
                RCSB PDB
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
            {resolved.alphafoldUrl && (
              <a
                href={resolved.alphafoldUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700"
              >
                AlphaFold DB
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </div>
      )}

      {/* Residue-Level Pocket Interaction & Clash Audit */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
            <span>
              {isEn
                ? `Residue-Level Pocket Diagnostics (${activeLigandName} @ ${effectiveSymbol})`
                : `残基级口袋相互作用与空间冲突诊断（${activeLigandName} @ ${effectiveSymbol}）`}
            </span>
            {clashCount > 0 && (
              <span className="rounded bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-800">
                {clashCount} {isEn ? 'Steric Clash' : '处空间位阻'}
              </span>
            )}
            {warnCount > 0 && (
              <span className="rounded bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                {warnCount} {isEn ? 'Optimization Opportunity' : '处可优化锚点'}
              </span>
            )}
          </div>

          <button
            type="button"
            data-testid="run-pocket-repair-btn"
            disabled={isRepairing}
            onClick={handleRunPocketRepair}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 disabled:bg-slate-400 px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
          >
            {isRepairing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Wrench className="w-3.5 h-3.5" />
            )}
            {isEn
              ? 'Generate Pocket-Guided 3D Repairs'
              : '一键发起口袋冲突 3D 定向修补'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2.5">
          {diagnostics.map((d) => {
            const isFocused = focusedResidueId === d.id;
            const cls =
              d.severity === 'clash'
                ? 'border-rose-200 bg-rose-50/70 hover:border-rose-400'
                : d.severity === 'warning'
                  ? 'border-amber-200 bg-amber-50/70 hover:border-amber-400'
                  : 'border-emerald-200 bg-emerald-50/60 hover:border-emerald-400';
            const badgeCls =
              d.severity === 'clash'
                ? 'bg-rose-100 text-rose-800'
                : d.severity === 'warning'
                  ? 'bg-amber-100 text-amber-900'
                  : 'bg-emerald-100 text-emerald-800';
            return (
              <button
                key={d.id}
                type="button"
                data-testid={`pocket-diag-card-${d.id}`}
                onClick={() => onFocusResidue?.(d)}
                className={`text-left rounded-lg border p-3 space-y-1.5 transition-all cursor-pointer ${cls} ${
                  isFocused ? 'ring-2 ring-sky-500 border-sky-500' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono text-xs font-bold text-slate-900 truncate">
                    {d.residue}
                  </span>
                  <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold shrink-0 ${badgeCls}`}>
                    {d.interactionType} · {d.distanceAngstrom} Å
                  </span>
                </div>
                <p className="text-[11px] text-slate-700 leading-relaxed">
                  {isEn ? d.suggestionEn : d.suggestionZh}
                </p>
                {onFocusResidue && (
                  <div className="pt-0.5 inline-flex items-center gap-1 text-[10px] font-semibold text-sky-700">
                    <Crosshair className="w-3 h-3" />
                    <span>{isEn ? 'Focus in 3D Viewport' : '点击定位至 3D 口袋残基'}</span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Pocket-Guided 3D Repair Results */}
      {toastMsg && (
        <div className="flex items-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs text-indigo-900">
          <Sparkles className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {repairAnalogs.length > 0 && (
        <div data-testid="pocket-repair-results" className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
          {repairAnalogs.map((analog) => {
            const parsed = analyzeMolecule(analog.smiles);
            const isAdopted = Boolean(adoptedMap[analog.id]);
            return (
              <div
                key={analog.id}
                data-testid="pocket-repair-analog-card"
                className="rounded-xl border border-indigo-200 bg-slate-50/50 p-3.5 space-y-2.5 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-slate-900">{analog.name}</div>
                      <div className="text-[10.5px] font-mono text-indigo-700">
                        {analog.targetResidue}
                      </div>
                    </div>
                    <span className="rounded bg-emerald-100 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-800 shrink-0">
                      {analog.repairedDockingKcal} ({analog.deltaDockingKcal} kcal/mol)
                    </span>
                  </div>

                  <div className="text-[11px] font-semibold text-slate-800">
                    {isEn ? analog.repairActionEn : analog.repairActionZh}
                  </div>

                  {parsed.success && (
                    <div className="rounded-lg border border-slate-200 bg-white p-1.5">
                      <Molecule2DViewer graph={parsed.graph} heightClass="h-28" compact />
                    </div>
                  )}

                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    {isEn ? analog.rationaleEn : analog.rationaleZh}
                  </p>
                </div>

                <div className="space-y-2 pt-2 border-t border-slate-200">
                  <div className="flex items-center justify-between text-[10.5px] font-mono text-slate-500">
                    <span>MW {analog.mw}</span>
                    <span>cLogP {analog.logP}</span>
                    <span>TPSA {analog.tpsa}</span>
                    <span>SA {analog.saScore}</span>
                  </div>
                  {onAddCandidate && (
                    <button
                      type="button"
                      disabled={isAdopted}
                      onClick={() => handleAdoptAnalog(analog)}
                      className={`w-full inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                        isAdopted
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          : 'bg-slate-900 hover:bg-indigo-700 text-white'
                      }`}
                    >
                      {isAdopted ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {isEn ? 'Added to Workspace' : '已纳入研究工作台'}
                        </>
                      ) : (
                        <>
                          <PlusCircle className="w-3.5 h-3.5" />
                          {isEn ? 'Add Repaired Analog to Workspace' : '一键纳入研究工作台'}
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {clashCount === 0 && repairAnalogs.length === 0 && (
        <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
          <AlertTriangle className="w-3.5 h-3.5 text-sky-600 shrink-0" />
          <span>
            {isEn
              ? 'Tip: Click "Generate Pocket-Guided 3D Repairs" to explore solvent-front and hinge-optimized analogs even without hard clashes.'
              : '提示：即使当前无严重位阻冲突，仍可点击「一键发起口袋冲突 3D 定向修补」探索更优的溶剂前沿极性延伸与铰链氢键改构体。'}
          </span>
        </div>
      )}
    </section>
  );
};
