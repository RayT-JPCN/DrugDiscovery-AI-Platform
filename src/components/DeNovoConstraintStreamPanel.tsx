import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Lock,
  Play,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  Square,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_MEDCHEM_CONSTRAINTS,
  type ConstraintCheckReport,
  type MedChemHardConstraints,
} from '../scientific/v132Engine';
import {
  nextExplorationSeed,
  normalizeDeNovoSeed,
} from '../scientific/deNovoDeterminism';
import type {
  DeNovoValidatedCandidate,
  DiscoveredTargetCandidate,
  DiscoveryModality,
} from '../scientific/discoveryEngine';

export interface StreamedDeNovoResult {
  sourceMode: 'gemini-live' | 'live-db-deterministic';
  isFallbackTemplate: boolean;
  fallbackCount: number;
  modelName: string | null;
  aiNotice: string | null;
  seed?: number;
  deterministicMode?: boolean;
  seedFingerprint?: string;
  reproducedFromSeedCache?: boolean;
  constraints: MedChemHardConstraints;
  candidates: Array<DeNovoValidatedCandidate & { constraintReport?: ConstraintCheckReport }>;
}

interface DeNovoConstraintStreamPanelProps {
  selectedTarget: DiscoveredTargetCandidate | null;
  modality: DiscoveryModality;
  locale: 'zh' | 'ja' | 'en';
  constraints: MedChemHardConstraints;
  onChangeConstraints: (next: MedChemHardConstraints) => void;
  seed: number;
  deterministicMode: boolean;
  onChangeSeed: (next: number) => void;
  onToggleDeterministicMode: (next: boolean) => void;
  lastSeedFingerprint?: string | null;
  lastSeedReplayHit?: boolean;
  anchorLigandSmiles?: string[];
  onStreamCompleted: (result: StreamedDeNovoResult) => void;
}

export const DeNovoConstraintStreamPanel: React.FC<DeNovoConstraintStreamPanelProps> = ({
  selectedTarget,
  modality,
  locale,
  constraints,
  onChangeConstraints,
  seed,
  deterministicMode,
  onChangeSeed,
  onToggleDeterministicMode,
  lastSeedFingerprint = null,
  lastSeedReplayHit = false,
  anchorLigandSmiles = [],
  onStreamCompleted,
}) => {
  const isEn = locale === 'en';
  const [expanded, setExpanded] = useState(true);
  const [streaming, setStreaming] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [streamLogs, setStreamLogs] = useState<string[]>([]);
  const [streamedCount, setStreamedCount] = useState(0);
  const [repairNotice, setRepairNotice] = useState<string | null>(null);
  const [streamError, setStreamError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const applyPreset = (preset: DiscoveryModality) => {
    onChangeConstraints({
      ...DEFAULT_MEDCHEM_CONSTRAINTS[preset],
      scaffoldLockSmiles: constraints.scaffoldLockSmiles,
    });
  };

  const stopStream = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setStreaming(false);
    setStreamLogs((prev) => [
      ...prev,
      isEn ? 'Stream aborted by user.' : '用户已主动中止本次流式生成。',
    ]);
  };

  const runStreamingDeNovo = async () => {
    if (!selectedTarget) return;
    if (abortRef.current) abortRef.current.abort();

    const controller = new AbortController();
    abortRef.current = controller;

    setStreaming(true);
    setProgressPct(5);
    setStreamLogs([
      isEn
        ? `Connecting SSE stream for ${selectedTarget.symbol}...`
        : `正在建立 ${selectedTarget.symbol} 的 SSE 实时流式通道...`,
    ]);
    setStreamedCount(0);
    setRepairNotice(null);
    setStreamError(null);

    try {
      const resp = await fetch('/api/discovery/de-novo/stream', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
        },
        body: JSON.stringify({
          targetSymbol: selectedTarget.symbol,
          targetName: selectedTarget.name,
          diseaseArea: selectedTarget.diseaseArea,
          bindingPocketNote: selectedTarget.bindingPocketNote,
          modality,
          locale,
          constraints,
          anchorLigandSmiles,
          seed: normalizeDeNovoSeed(seed),
          deterministicMode,
        }),
        signal: controller.signal,
      });

      if (!resp.ok || !resp.body) {
        throw new Error(`SSE HTTP ${resp.status}`);
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      const processEventBlock = (block: string) => {
        const lines = block.split('\n');
        let eventType = 'message';
        const dataParts: string[] = [];
        for (const line of lines) {
          if (line.startsWith('event:')) {
            eventType = line.slice(6).trim();
          } else if (line.startsWith('data:')) {
            dataParts.push(line.slice(5).trim());
          }
        }
        if (dataParts.length === 0) return;
        const payload = JSON.parse(dataParts.join('\n')) as Record<string, unknown>;

        if (eventType === 'progress') {
          const pct = Number(payload.pct ?? 0);
          const msg = String(payload.message ?? '');
          if (Number.isFinite(pct)) setProgressPct(pct);
          if (msg) setStreamLogs((prev) => [...prev.slice(-6), msg]);
        } else if (eventType === 'repair') {
          const msg = String(payload.message ?? '');
          setRepairNotice(msg);
          if (msg) setStreamLogs((prev) => [...prev.slice(-6), `⚠ ${msg}`]);
        } else if (eventType === 'candidate') {
          setStreamedCount((c) => c + 1);
          const cand = payload.candidate as
            | (DeNovoValidatedCandidate & { constraintReport?: ConstraintCheckReport })
            | undefined;
          if (cand) {
            const passText = cand.constraintReport
              ? `${cand.constraintReport.passCount}/${cand.constraintReport.totalChecks}`
              : 'OK';
            setStreamLogs((prev) => [
              ...prev.slice(-6),
              `✓ ${cand.name} (${passText})`,
            ]);
          }
        } else if (eventType === 'complete') {
          setProgressPct(100);
          const result = payload as unknown as StreamedDeNovoResult;
          onStreamCompleted(result);
        } else if (eventType === 'error') {
          setStreamError(String(payload.error ?? 'Unknown stream error'));
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let idx = buffer.indexOf('\n\n');
        while (idx !== -1) {
          const block = buffer.slice(0, idx).trim();
          buffer = buffer.slice(idx + 2);
          if (block) {
            try {
              processEventBlock(block);
            } catch {
              // skip malformed partial frame
            }
          }
          idx = buffer.indexOf('\n\n');
        }
      }
    } catch (err: unknown) {
      if ((err as { name?: string })?.name !== 'AbortError') {
        setStreamError(err instanceof Error ? err.message : String(err));
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900 text-white">
            <SlidersHorizontal className="h-4 w-4" />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-slate-900">
              {isEn
                ? 'Stage 2 MedChem Hard Constraints & SSE Streaming Engine'
                : 'Stage 2 药化硬约束面板 & SSE 实时流式 De Novo 引擎'}
            </h4>
            <p className="text-xs text-slate-500">
              {isEn
                ? 'Lock core scaffold, enforce MW/cLogP/TPSA & PAINS/hERG boxes, stream molecules live with abort/retry'
                : '支持母核锁定（Scaffold Lock）+ 理化窗 + hERG/PAINS 零容忍，逐分子流式推送并支持随时中止/单步重试'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            {expanded
              ? isEn
                ? 'Hide Constraints'
                : '收起约束参数'
              : isEn
                ? 'Configure Constraints'
                : '展开约束参数'}
          </button>

          {streaming ? (
            <button
              type="button"
              onClick={stopStream}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              {isEn ? 'Abort Stream' : '中止流式生成'}
            </button>
          ) : (
            <button
              type="button"
              data-testid="run-sse-denovo-btn"
              onClick={() => void runStreamingDeNovo()}
              disabled={!selectedTarget}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-50"
            >
              <Zap className="h-3.5 w-3.5" />
              {streamLogs.length > 0
                ? isEn
                  ? 'Retry SSE Constrained De Novo'
                  : '单步重试 · 流式约束生成'
                : isEn
                  ? 'Run SSE Constrained De Novo'
                  : '启动 SSE 流式约束生成'}
            </button>
          )}
        </div>
      </div>

      {/* Deterministic Seed & Reproducibility Lock Bar */}
      <div
        data-testid="denovo-seed-control-bar"
        className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2 text-xs"
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex items-center gap-1.5 font-medium text-slate-700">
            <Lock className="h-3.5 w-3.5 text-indigo-600" />
            <span>{isEn ? 'Random Seed:' : '固定随机种子 Seed:'}</span>
            <input
              type="number"
              data-testid="denovo-seed-input"
              min={1}
              max={2147483647}
              value={seed}
              onChange={(e) => onChangeSeed(normalizeDeNovoSeed(e.target.value))}
              className="w-24 rounded-md border border-slate-300 bg-white px-2 py-0.5 font-mono text-xs font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </label>
          <button
            type="button"
            data-testid="denovo-roll-seed-btn"
            onClick={() => onChangeSeed(nextExplorationSeed(seed))}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50"
          >
            <RotateCcw className="h-3 w-3" />
            {isEn ? 'Next Seed' : '切换探索种子'}
          </button>
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-slate-700">
            <input
              type="checkbox"
              data-testid="denovo-deterministic-toggle"
              checked={deterministicMode}
              onChange={(e) => onToggleDeterministicMode(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600"
            />
            <span>
              {isEn
                ? 'Deterministic Lock (Bit-exact replay)'
                : '确定性锁定（同种子稳定复现历史头号分子）'}
            </span>
          </label>
        </div>

        <div
          data-testid="denovo-seed-badge"
          className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[11px] ${
            lastSeedReplayHit
              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
              : 'border-slate-200 bg-white text-slate-600'
          }`}
        >
          <span>{lastSeedFingerprint || `SEED-${normalizeDeNovoSeed(seed)}`}</span>
          {lastSeedReplayHit && (
            <span className="font-sans font-semibold text-emerald-700">
              {isEn ? '· Exact Replay HIT' : '· 确定性复现命中'}
            </span>
          )}
        </div>
      </div>

      {expanded && (
        <div className="mt-3 space-y-3 border-t border-slate-100 pt-3">
          {/* Quick Presets */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-medium text-slate-500">
              {isEn ? 'Constraint Preset:' : '快速约束模板：'}
            </span>
            <button
              type="button"
              onClick={() => applyPreset('oral_fic')}
              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50"
            >
              {isEn ? 'Oral FIC (MW≤480)' : '口服 FIC（MW≤480）'}
            </button>
            <button
              type="button"
              onClick={() => applyPreset('cns_bic')}
              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50"
            >
              {isEn ? 'CNS Penetrant (MW≤420, TPSA≤85)' : 'CNS 透脑（MW≤420, TPSA≤85）'}
            </button>
            <button
              type="button"
              onClick={() => applyPreset('selective_kinase')}
              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50"
            >
              {isEn ? 'Selective Kinase (MW≤500)' : '高选择性激酶（MW≤500）'}
            </button>
          </div>

          {/* Scaffold Lock + Numerical Windows */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-5">
            <label className="block lg:col-span-2">
              <span className="mb-1 flex items-center gap-1 text-xs font-medium text-slate-700">
                <Lock className="h-3 w-3 text-indigo-600" />
                {isEn ? 'Scaffold Lock SMILES (Optional)' : '母核锁定 SMILES（可选，保持核心骨架）'}
              </span>
              <input
                type="text"
                value={constraints.scaffoldLockSmiles}
                onChange={(e) =>
                  onChangeConstraints({ ...constraints, scaffoldLockSmiles: e.target.value })
                }
                placeholder="e.g. c1ccc(NC(=O)c2ccncc2)cc1"
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-700">
                {isEn ? `Max MW (${constraints.maxMw} Da)` : `分子量上限 (${constraints.maxMw} Da)`}
              </span>
              <input
                type="range"
                min={280}
                max={600}
                step={10}
                value={constraints.maxMw}
                onChange={(e) =>
                  onChangeConstraints({ ...constraints, maxMw: Number(e.target.value) })
                }
                className="w-full accent-indigo-600"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-700">
                {isEn
                  ? `cLogP (${constraints.minLogP} ~ ${constraints.maxLogP})`
                  : `cLogP 窗 (${constraints.minLogP} ~ ${constraints.maxLogP})`}
              </span>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  step={0.2}
                  min={-1}
                  max={5}
                  value={constraints.minLogP}
                  onChange={(e) =>
                    onChangeConstraints({ ...constraints, minLogP: Number(e.target.value) })
                  }
                  aria-label="Min cLogP"
                  className="w-1/2 rounded-md border border-slate-300 px-2 py-1 text-xs"
                />
                <input
                  type="number"
                  step={0.2}
                  min={0}
                  max={6}
                  value={constraints.maxLogP}
                  onChange={(e) =>
                    onChangeConstraints({ ...constraints, maxLogP: Number(e.target.value) })
                  }
                  aria-label="Max cLogP"
                  className="w-1/2 rounded-md border border-slate-300 px-2 py-1 text-xs"
                />
              </div>
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-700">
                {isEn ? `Max TPSA (${constraints.maxTpsa} Å²)` : `TPSA 上限 (${constraints.maxTpsa} Å²)`}
              </span>
              <input
                type="range"
                min={50}
                max={150}
                step={5}
                value={constraints.maxTpsa}
                onChange={(e) =>
                  onChangeConstraints({ ...constraints, maxTpsa: Number(e.target.value) })
                }
                className="w-full accent-indigo-600"
              />
            </label>
          </div>

          {/* Hard Exclusion Toggles */}
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-slate-700">
              <input
                type="checkbox"
                checked={constraints.avoidPains}
                onChange={(e) =>
                  onChangeConstraints({ ...constraints, avoidPains: e.target.checked })
                }
                className="rounded border-slate-300 text-indigo-600"
              />
              {isEn ? 'Zero PAINS Alerts' : '零 PAINS 假阳性警示'}
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-slate-700">
              <input
                type="checkbox"
                checked={constraints.avoidHergRisk}
                onChange={(e) =>
                  onChangeConstraints({ ...constraints, avoidHergRisk: e.target.checked })
                }
                className="rounded border-slate-300 text-indigo-600"
              />
              {isEn ? 'Exclude hERG ALERT' : '避让 hERG 心脏毒性 ALERT'}
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-slate-700">
              <input
                type="checkbox"
                checked={constraints.avoidReactiveGroups}
                onChange={(e) =>
                  onChangeConstraints({ ...constraints, avoidReactiveGroups: e.target.checked })
                }
                className="rounded border-slate-300 text-indigo-600"
              />
              {isEn ? 'Exclude Reactive Warheads' : '避让反应性/非特异性共价基团'}
            </label>
            {constraints.scaffoldLockSmiles && (
              <button
                type="button"
                onClick={() => onChangeConstraints({ ...constraints, scaffoldLockSmiles: '' })}
                className="inline-flex items-center gap-1 text-slate-500 hover:text-rose-600"
              >
                <RotateCcw className="h-3 w-3" />
                {isEn ? 'Clear Lock' : '解除母核锁定'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Live SSE Progress & Logs */}
      {(streaming || streamLogs.length > 0 || streamError) && (
        <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50/90 p-3">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
              {streaming ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" />
              ) : streamError ? (
                <ShieldAlert className="h-3.5 w-3.5 text-rose-600" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              )}
              {streaming
                ? isEn
                  ? `Streaming Live (${progressPct}%) · ${streamedCount} molecules arrived`
                  : `SSE 实时推流中 (${progressPct}%) · 已到达 ${streamedCount} 个候选分子`
                : isEn
                  ? `Stream Complete (${progressPct}%)`
                  : `流式生成已完成 (${progressPct}%)`}
            </span>
            <span className="font-mono text-[11px] text-slate-500">{progressPct}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className={`h-full transition-all duration-300 ${
                streamError ? 'bg-rose-500' : progressPct >= 100 ? 'bg-emerald-500' : 'bg-indigo-600'
              }`}
              style={{ width: `${Math.max(4, Math.min(100, progressPct))}%` }}
            />
          </div>

          {repairNotice && (
            <div className="mt-2 flex items-start gap-1.5 rounded border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-900">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
              <span>{repairNotice}</span>
            </div>
          )}

          {streamError && (
            <div className="mt-2 flex items-center justify-between gap-2 rounded border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-800">
              <span>{streamError}</span>
              <button
                type="button"
                onClick={() => void runStreamingDeNovo()}
                className="inline-flex items-center gap-1 rounded bg-rose-600 px-2 py-0.5 font-semibold text-white hover:bg-rose-700"
              >
                <Play className="h-3 w-3" />
                {isEn ? 'Retry' : '重试'}
              </button>
            </div>
          )}

          <ul className="mt-2 space-y-1 font-mono text-[11px] text-slate-600">
            {streamLogs.map((log, i) => (
              <li key={`${i}-${log.slice(0, 12)}`}>{log}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
