import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  CheckCircle2,
  FileUp,
  Filter,
  Layers,
  Link2,
  Pin,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V117_COPY } from '../i18n/v117Translations';
import type { ProteinTarget } from '../scientific/types';
import {
  formatVhtsLibraryAsSmilesText,
  generateCuratedVhtsLibrary,
  parseCustomVhtsText,
  runVirtualHtsFunnel,
  type VhtsChemicalSpacePoint,
  type VhtsInputCompound,
  type VhtsScreeningResult,
} from '../scientific/v117Engine';

export interface LiftedVhtsSession {
  source: 'builtin' | 'custom';
  compounds: VhtsInputCompound[];
  result: VhtsScreeningResult;
  targetId: string;
  durationMs: number;
  syncLimit: number;
  syncMode: 'replace' | 'append';
  syncedToWorkspace: boolean;
}

interface VhtsFunnelCardProps {
  target: ProteinTarget;
  allTargets?: ProteinTarget[];
  onChangeTarget?: (targetId: string) => void;
  vhtsSession?: LiftedVhtsSession | null;
  onRunVhtsScreening?: (payload: {
    source: 'builtin' | 'custom';
    compounds: VhtsInputCompound[];
    autoSync: boolean;
    syncLimit: number;
    syncMode: 'replace' | 'append';
  }) => { result: VhtsScreeningResult; durationMs: number; syncedCount: number };
  onRestoreDefaultCandidates?: () => void;
  onAddCandidate: (name: string, smiles: string) => string | null;
  onPinMolecule?: (item: {
    name: string;
    smiles: string;
    sourceLabel: string;
    targetSymbol: string;
  }) => void;
  pinnedSmilesSet?: Set<string>;
}

export const VhtsFunnelCard: React.FC<VhtsFunnelCardProps> = ({
  target,
  allTargets,
  onChangeTarget,
  vhtsSession,
  onRunVhtsScreening,
  onRestoreDefaultCandidates,
  onAddCandidate,
  onPinMolecule,
  pinnedSmilesSet,
}) => {
  const { locale } = useI18n();
  const copy = V117_COPY[locale].vhtsFunnel;

  const [localResult, setLocalResult] = useState<VhtsScreeningResult | null>(null);
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [customText, setCustomText] = useState('');
  const [autoSync, setAutoSync] = useState(true);
  const [syncLimit, setSyncLimit] = useState<number>(vhtsSession?.syncLimit ?? 12);
  const [syncMode, setSyncMode] = useState<'replace' | 'append'>(
    vhtsSession?.syncMode ?? 'replace'
  );
  const [selectedPoint, setSelectedPoint] = useState<VhtsChemicalSpacePoint | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const result = vhtsSession?.result ?? localResult;
  const activeSelectedPoint =
    selectedPoint && result?.points.some((p) => p.id === selectedPoint.id)
      ? selectedPoint
      : (result?.topClusterHits[0] ?? result?.points[0] ?? null);

  const parsedCustomPreview = useMemo(
    () => (customText.trim() ? parseCustomVhtsText(customText) : []),
    [customText]
  );

  const executeVhts = (source: 'builtin' | 'custom', compounds: VhtsInputCompound[]) => {
    if (compounds.length === 0) return;
    if (onRunVhtsScreening) {
      const outcome = onRunVhtsScreening({
        source,
        compounds,
        autoSync,
        syncLimit,
        syncMode,
      });
      setSelectedPoint(outcome.result.topClusterHits[0] ?? outcome.result.points[0] ?? null);
      setToastMsg(null);
      return;
    }
    const res = runVirtualHtsFunnel(compounds, target);
    setLocalResult(res);
    setSelectedPoint(res.topClusterHits[0] ?? res.points[0] ?? null);
    setToastMsg(null);
  };

  const handleRunBuiltin = () => {
    const library = generateCuratedVhtsLibrary(120);
    executeVhts('builtin', library);
  };

  const handleRunCustom = () => {
    const parsed = parseCustomVhtsText(customText);
    if (parsed.length === 0) return;
    executeVhts('custom', parsed);
  };

  const handleSyncNow = () => {
    if (!vhtsSession || !onRunVhtsScreening) return;
    const outcome = onRunVhtsScreening({
      source: vhtsSession.source,
      compounds: vhtsSession.compounds,
      autoSync: true,
      syncLimit,
      syncMode,
    });
    setSelectedPoint(outcome.result.topClusterHits[0] ?? outcome.result.points[0] ?? null);
    setToastMsg(
      locale === 'en'
        ? `Synced Top ${outcome.syncedCount} hits to Workspace, Ranking & Agent Trace`
        : locale === 'ja'
          ? `Top ${outcome.syncedCount} 件をワークスペース・順位・実行トレースへ同期しました`
          : `已同步 Top ${outcome.syncedCount} 条代表命中分子至上方工作台、排序与执行追踪`
    );
    setTimeout(() => setToastMsg(null), 3200);
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    setCustomText(text);
    setShowCustomInput(true);
  };

  const handleLoadSample300 = () => {
    const sample = generateCuratedVhtsLibrary(300);
    setCustomText(formatVhtsLibraryAsSmilesText(sample));
    setShowCustomInput(true);
  };

  const handleJumpToWorkspace = () => {
    const el = document.getElementById('workspace-agent-trace');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const clusterLegend = useMemo(() => {
    if (!result) return [];
    const map = new Map<string, { color: string; total: number; passed: number }>();
    for (const pt of result.points) {
      const prev = map.get(pt.scaffoldCluster) ?? {
        color: pt.clusterColor,
        total: 0,
        passed: 0,
      };
      prev.total += 1;
      if (pt.passedAllGates) prev.passed += 1;
      map.set(pt.scaffoldCluster, prev);
    }
    return Array.from(map.entries()).map(([name, info]) => ({ name, ...info }));
  }, [result]);

  const handleImportHit = (hit: VhtsChemicalSpacePoint) => {
    const err = onAddCandidate(hit.name, hit.smiles);
    setToastMsg(err ? `✖ ${err}` : `${hit.name} — ${copy.importedToast}`);
    setTimeout(() => setToastMsg(null), 2800);
  };

  const needsManualSync =
    Boolean(vhtsSession) &&
    (!vhtsSession!.syncedToWorkspace ||
      vhtsSession!.syncLimit !== syncLimit ||
      vhtsSession!.syncMode !== syncMode);

  return (
    <section
      id="sec-vhts-funnel"
      data-testid="vhts-funnel-card"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-5 scroll-mt-24"
    >
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Filter className="w-4 h-4 text-blue-700 shrink-0" />
            <h2 className="text-base font-bold text-slate-900">{copy.title}</h2>
            <span
              data-testid="vhts-linked-target-pill"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-[11px] font-mono font-semibold text-blue-800"
            >
              <Link2 className="w-3 h-3 shrink-0" />
              <span>
                {copy.linkedTargetLabel}: {target.symbol}
              </span>
            </span>
          </div>
          <p className="text-xs text-slate-600">{copy.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {allTargets && allTargets.length > 0 && onChangeTarget && (
            <select
              aria-label={copy.linkedTargetLabel}
              data-testid="vhts-target-select"
              value={target.targetId}
              onChange={(e) => onChangeTarget(e.target.value)}
              className="h-9 px-2.5 rounded-lg text-xs font-medium bg-white border border-slate-300 text-slate-800 focus:outline-none focus:border-blue-600 cursor-pointer"
            >
              {allTargets.map((item) => (
                <option key={item.targetId} value={item.targetId}>
                  {item.symbol}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            data-testid="vhts-custom-toggle-btn"
            onClick={() => setShowCustomInput((v) => !v)}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-medium bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{copy.customToggleBtn}</span>
          </button>
          <button
            type="button"
            data-testid="run-vhts-btn"
            onClick={handleRunBuiltin}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg text-xs font-semibold bg-blue-700 hover:bg-blue-800 text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{copy.runBuiltinBtn}</span>
          </button>
        </div>
      </div>

      {/* Workspace Auto-Sync Control Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 text-xs">
        <label className="inline-flex items-center gap-2 text-slate-800 font-medium cursor-pointer">
          <input
            type="checkbox"
            data-testid="vhts-autosync-checkbox"
            checked={autoSync}
            onChange={(e) => setAutoSync(e.target.checked)}
            className="rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer"
          />
          <span>{copy.autoSyncLabel}</span>
        </label>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] text-slate-500">{copy.syncLimitLabel}</span>
          <select
            aria-label={copy.syncLimitLabel}
            data-testid="vhts-sync-limit-select"
            value={syncLimit}
            onChange={(e) => setSyncLimit(Number(e.target.value))}
            className="h-7 px-2 rounded border border-slate-300 bg-white text-xs font-mono text-slate-800"
          >
            <option value={8}>Top 8</option>
            <option value={12}>Top 12</option>
            <option value={20}>Top 20</option>
            <option value={50}>Top 50</option>
            <option value={100}>Top 100</option>
            <option value={300}>Top 300</option>
            <option value={500}>
              {locale === 'ja' ? '全件同期 (≤500)' : locale === 'en' ? 'All (≤500)' : '全部同步 (≤500)'}
            </option>
          </select>

          <select
            aria-label="Sync mode"
            data-testid="vhts-sync-mode-select"
            value={syncMode}
            onChange={(e) => setSyncMode(e.target.value as 'replace' | 'append')}
            className="h-7 px-2 rounded border border-slate-300 bg-white text-xs text-slate-800"
          >
            <option value="replace">{copy.syncModeReplace}</option>
            <option value="append">{copy.syncModeAppend}</option>
          </select>
        </div>
      </div>

      {showCustomInput && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="vhts-upload-file-btn"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded text-[11px] font-medium bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 cursor-pointer"
              >
                <FileUp className="w-3.5 h-3.5 text-blue-700" />
                <span>{copy.uploadFileBtn}</span>
              </button>
              <input
                ref={fileInputRef}
                data-testid="vhts-upload-file-input"
                type="file"
                accept=".csv,.smi,.txt,.tsv"
                onChange={handleUploadFile}
                className="hidden"
              />
              <button
                type="button"
                data-testid="vhts-load-300-btn"
                onClick={handleLoadSample300}
                className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded text-[11px] font-medium bg-white hover:bg-blue-50 text-blue-800 border border-blue-200 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{copy.loadSample300Btn}</span>
              </button>
            </div>
            <span
              data-testid="vhts-parsed-count"
              className="text-[11px] font-mono font-semibold text-slate-700 tabular-nums"
            >
              {copy.parsedCountPrefix} {parsedCustomPreview.length} / 500 SMILES
            </span>
          </div>

          <textarea
            data-testid="vhts-custom-textarea"
            rows={5}
            value={customText}
            onChange={(e) => setCustomText(e.target.value)}
            placeholder={copy.customPlaceholder}
            className="w-full p-2.5 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              data-testid="run-vhts-custom-btn"
              onClick={handleRunCustom}
              disabled={parsedCustomPreview.length === 0}
              className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-md text-xs font-semibold bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>
                {copy.runCustomBtn}
                {parsedCustomPreview.length > 0 ? ` (${parsedCustomPreview.length})` : ''}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Active Workspace Linkage Confirmation Banner */}
      {vhtsSession && result && (
        <div
          data-testid="vhts-sync-banner"
          className={`rounded-lg border px-3.5 py-2.5 flex flex-col md:flex-row md:items-center justify-between gap-2.5 text-xs ${
            vhtsSession.syncedToWorkspace
              ? 'bg-emerald-50/80 border-emerald-200 text-emerald-950'
              : 'bg-amber-50/80 border-amber-200 text-amber-950'
          }`}
        >
          <div className="flex items-start gap-2">
            <CheckCircle2
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                vhtsSession.syncedToWorkspace ? 'text-emerald-700' : 'text-amber-700'
              }`}
            />
            <div className="leading-relaxed">
              <span className="font-semibold">
                {vhtsSession.syncedToWorkspace
                  ? copy.syncBannerPrefix
                  : `${copy.linkedTargetLabel}: ${result.targetSymbol}`}
              </span>
              <span className="font-mono text-[11px] ml-2">
                {result.targetSymbol} · {result.totalInputCount} → {result.points.length} valid →{' '}
                {result.passedCount} pass ({result.clusterCount} clusters)
                {vhtsSession.syncedToWorkspace
                  ? ` → Top ${Math.min(vhtsSession.syncLimit, result.points.length)}`
                  : ''}
              </span>
              {vhtsSession.syncedToWorkspace && result.passedCount < vhtsSession.syncLimit && (
                <span className="text-[11px] opacity-80">{copy.syncBannerFallbackNote}</span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {needsManualSync && (
              <button
                type="button"
                data-testid="vhts-manual-sync-btn"
                onClick={handleSyncNow}
                className="inline-flex items-center gap-1 h-7 px-2.5 rounded text-[11px] font-semibold bg-blue-700 hover:bg-blue-800 text-white cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>{copy.syncNowBtn}</span>
              </button>
            )}
            {vhtsSession.syncedToWorkspace && (
              <button
                type="button"
                data-testid="vhts-jump-workspace-btn"
                onClick={handleJumpToWorkspace}
                className="inline-flex items-center gap-1 h-7 px-2.5 rounded text-[11px] font-semibold bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer"
              >
                <ArrowUp className="w-3 h-3" />
                <span>{copy.jumpWorkspaceBtn}</span>
              </button>
            )}
            {vhtsSession.syncedToWorkspace && onRestoreDefaultCandidates && (
              <button
                type="button"
                data-testid="vhts-restore-default-btn"
                onClick={onRestoreDefaultCandidates}
                className="inline-flex items-center gap-1 h-7 px-2.5 rounded text-[11px] font-medium bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{copy.restoreDefaultBtn}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {toastMsg && (
        <div
          data-testid="vhts-import-toast"
          className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md px-3.5 py-2 font-medium"
        >
          ✓ {toastMsg}
        </div>
      )}

      {!result ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/70 px-5 py-6 text-center space-y-2">
          <Layers className="w-5 h-5 text-slate-400 mx-auto" />
          <p className="text-xs text-slate-600">
            {target.symbol} · {copy.subtitle}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Funnel + 2D Chemical Space Scatter Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left: 5-Stage Horizontal vHTS Funnel (5 cols) */}
            <div className="lg:col-span-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-slate-800">{copy.funnelTitle}</h3>
                <span className="text-[11px] font-mono font-semibold text-blue-800 whitespace-nowrap">
                  {result.passedCount} / {result.totalInputCount} ({result.clusterCount} clusters)
                </span>
              </div>

              <div data-testid="vhts-funnel-stages" className="space-y-2.5">
                {result.funnelStages.map((st, idx) => {
                  const barColors = [
                    'bg-slate-700',
                    'bg-blue-700',
                    'bg-indigo-600',
                    'bg-teal-600',
                    'bg-emerald-600',
                  ];
                  return (
                    <div
                      key={st.stageIndex}
                      className="rounded-lg border border-slate-200 bg-slate-50/60 p-2.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-900">
                          S{st.stageIndex}. {st.label}
                        </span>
                        <span className="font-mono font-bold text-slate-800 whitespace-nowrap">
                          {st.remainingCount}{' '}
                          <span className="text-[10px] font-normal text-slate-500">
                            ({st.passRatePct}%)
                          </span>
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            barColors[idx % barColors.length]
                          }`}
                          style={{ width: `${Math.max(4, st.passRatePct)}%` }}
                        />
                      </div>
                      <div className="text-[10px] text-slate-500">{st.criterion}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: 2D Chemical Space Scaffold Map (7 cols) */}
            <div className="lg:col-span-7 space-y-2.5">
              <div>
                <h3 className="text-xs font-semibold text-slate-800">{copy.mapTitle}</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">{copy.mapSubtitle}</p>
              </div>

              <div className="border border-slate-200 rounded-lg bg-slate-50/40 p-3 space-y-2.5">
                <svg
                  data-testid="chemical-space-svg"
                  viewBox="0 0 460 240"
                  className="w-full h-[230px] bg-white border border-slate-200 rounded"
                  role="img"
                  aria-label={copy.mapTitle}
                >
                  {/* Gridlines */}
                  {[40, 80, 120, 160, 200].map((gy) => (
                    <line
                      key={`h-${gy}`}
                      x1="36"
                      y1={gy}
                      x2="444"
                      y2={gy}
                      stroke="#F1F5F9"
                      strokeWidth="1"
                    />
                  ))}
                  {[100, 180, 260, 340, 420].map((gx) => (
                    <line
                      key={`v-${gx}`}
                      x1={gx}
                      y1="16"
                      x2={gx}
                      y2="210"
                      stroke="#F1F5F9"
                      strokeWidth="1"
                    />
                  ))}

                  {/* Axes */}
                  <line x1="36" y1="210" x2="444" y2="210" stroke="#94A3B8" strokeWidth="1" />
                  <line x1="36" y1="16" x2="36" y2="210" stroke="#94A3B8" strokeWidth="1" />
                  <text
                    x="240"
                    y="232"
                    textAnchor="middle"
                    fill="#64748B"
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    PC1 (Lipophilicity / MW) →
                  </text>
                  <text
                    x="13"
                    y="115"
                    textAnchor="middle"
                    fill="#64748B"
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                    transform="rotate(-90 13 115)"
                  >
                    PC2 (Polarity / QED) →
                  </text>

                  {/* Points: render eliminated first, then passed hits on top */}
                  {result.points
                    .filter((pt) => !pt.passedAllGates)
                    .map((pt) => {
                      const cx = 42 + (pt.x / 100) * 394;
                      const cy = 204 - (pt.y / 100) * 180;
                      const isSelected = activeSelectedPoint?.id === pt.id;
                      return (
                        <circle
                          key={pt.id}
                          cx={cx}
                          cy={cy}
                          r={isSelected ? 5 : 3.2}
                          fill="#CBD5E1"
                          stroke={isSelected ? '#0F172A' : '#94A3B8'}
                          strokeWidth={isSelected ? 1.5 : 0.6}
                          opacity={0.72}
                          className="cursor-pointer"
                          onMouseEnter={() => setSelectedPoint(pt)}
                          onClick={() => setSelectedPoint(pt)}
                        />
                      );
                    })}
                  {result.points
                    .filter((pt) => pt.passedAllGates)
                    .map((pt) => {
                      const cx = 42 + (pt.x / 100) * 394;
                      const cy = 204 - (pt.y / 100) * 180;
                      const isSelected = activeSelectedPoint?.id === pt.id;
                      return (
                        <circle
                          key={pt.id}
                          cx={cx}
                          cy={cy}
                          r={isSelected ? 6.5 : 4.5}
                          fill={pt.clusterColor}
                          stroke={isSelected ? '#0F172A' : '#FFFFFF'}
                          strokeWidth={isSelected ? 2 : 1}
                          className="cursor-pointer"
                          onMouseEnter={() => setSelectedPoint(pt)}
                          onClick={() => setSelectedPoint(pt)}
                        />
                      );
                    })}
                </svg>

                {/* Scaffold Cluster Legend */}
                <div className="flex flex-wrap gap-2 text-[11px]">
                  {clusterLegend.map((cl) => (
                    <span
                      key={cl.name}
                      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full inline-block shrink-0"
                        style={{ backgroundColor: cl.color }}
                      />
                      <span>{cl.name}</span>
                      <span className="font-mono text-slate-500">
                        ({cl.passed}/{cl.total})
                      </span>
                    </span>
                  ))}
                </div>

                {/* Selected Point Inspector Strip */}
                {activeSelectedPoint && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono bg-white border border-slate-200 rounded px-3 py-1.5 text-slate-700">
                    <span className="font-semibold text-slate-900">
                      {activeSelectedPoint.name} ({activeSelectedPoint.scaffoldCluster})
                    </span>
                    <span>
                      MW {activeSelectedPoint.mw.toFixed(0)} · cLogP{' '}
                      {activeSelectedPoint.logP.toFixed(2)} · LogS{' '}
                      {activeSelectedPoint.logS.toFixed(2)} · MPO{' '}
                      {activeSelectedPoint.mpoScore.toFixed(1)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Top Representative Cluster Hits Table */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-800">{copy.hitsTitle}</h3>
              {vhtsSession && (
                <button
                  type="button"
                  onClick={handleSyncNow}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 hover:underline cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>{copy.syncNowBtn}</span>
                </button>
              )}
            </div>
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-600">
                    <th className="py-2 px-3 font-semibold whitespace-nowrap">{copy.colName}</th>
                    <th className="py-2 px-3 font-semibold whitespace-nowrap">{copy.colCluster}</th>
                    <th className="py-2 px-3 font-semibold whitespace-nowrap">{copy.colMwLogp}</th>
                    <th className="py-2 px-3 font-semibold whitespace-nowrap">{copy.colLogSTox}</th>
                    <th className="py-2 px-3 font-semibold whitespace-nowrap text-right">
                      {copy.colMpo}
                    </th>
                    <th className="py-2 px-3 font-semibold whitespace-nowrap text-right">
                      {copy.colActions}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {result.topClusterHits.map((hit, idx) => {
                    const isPinned = pinnedSmilesSet?.has(hit.smiles) ?? false;
                    return (
                      <tr key={hit.id} className="hover:bg-slate-50/70">
                        <td className="py-2 px-3">
                          <div className="font-semibold text-slate-900">{hit.name}</div>
                          <div className="text-[10px] font-mono text-slate-500 max-w-[220px] truncate">
                            {hit.smiles}
                          </div>
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 text-slate-700">
                            <span
                              className="w-2 h-2 rounded-full inline-block shrink-0"
                              style={{ backgroundColor: hit.clusterColor }}
                            />
                            <span>{hit.scaffoldCluster}</span>
                          </span>
                        </td>
                        <td className="py-2 px-3 font-mono whitespace-nowrap text-slate-700">
                          {hit.mw.toFixed(0)} Da / {hit.logP.toFixed(2)}
                        </td>
                        <td className="py-2 px-3 font-mono whitespace-nowrap text-slate-700">
                          {hit.logS.toFixed(2)} / {hit.toxRiskPct.toFixed(0)}%
                        </td>
                        <td className="py-2 px-3 font-mono font-bold text-right text-blue-800 whitespace-nowrap">
                          {hit.mpoScore.toFixed(1)}
                        </td>
                        <td className="py-2 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              data-testid={`vhts-import-hit-${idx}`}
                              onClick={() => handleImportHit(hit)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold bg-blue-700 hover:bg-blue-800 text-white cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              <span>{copy.importHitBtn}</span>
                            </button>
                            {onPinMolecule && (
                              <button
                                type="button"
                                data-testid={`vhts-pin-hit-${idx}`}
                                onClick={() =>
                                  onPinMolecule({
                                    name: hit.name,
                                    smiles: hit.smiles,
                                    sourceLabel: 'vHTS',
                                    targetSymbol: target.symbol,
                                  })
                                }
                                className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border cursor-pointer ${
                                  isPinned
                                    ? 'bg-blue-50 text-blue-800 border-blue-300'
                                    : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300'
                                }`}
                              >
                                <Pin className="w-3 h-3" />
                                <span>{copy.pinHitBtn}</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
