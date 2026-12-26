import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  GitBranch,
  Loader2,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Square,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V114_COPY } from '../i18n/v114Translations';
import { V115_COPY } from '../i18n/v115Translations';
import type { DiscoveryModality, DryLabCandidateSummary } from '../scientific/discoveryEngine';
import type { ProteinTarget } from '../scientific/types';
import {
  buildDeterministicEvolutionFallback,
  diagnoseLeadBottlenecks,
  evaluateEvolutionTrajectory,
  type EvolutionCandidateInput,
  type MultiRoundEvolutionResult,
} from '../scientific/v114Engine';
import type { CircuitBreakerSnapshot } from '../scientific/v135Engine';

interface LeadEvolutionPanelProps {
  target: ProteinTarget;
  lead: DryLabCandidateSummary;
  modality: DiscoveryModality;
  evolution: MultiRoundEvolutionResult | null;
  onEvolutionComplete: (result: MultiRoundEvolutionResult) => void;
  onAdoptEvolvedLead: (name: string, smiles: string, round?: number) => void;
}

type EvolutionSourceMode =
  | 'gemini-live'
  | 'deterministic-fallback'
  | 'timeout-fallback'
  | 'circuit-open-fallback'
  | 'client-safety-fallback';

interface EvolveApiResponse {
  sourceMode: Exclude<EvolutionSourceMode, 'client-safety-fallback'>;
  fallbackReason?: string | null;
  modelName?: string | null;
  aiNotice?: string | null;
  cacheHit?: boolean;
  elapsedMs?: number;
  circuitBreaker?: CircuitBreakerSnapshot;
  rounds: EvolutionCandidateInput[];
  error?: string;
}

const CLIENT_HARD_TIMEOUT_MS = 24_000;

export const LeadEvolutionPanel: React.FC<LeadEvolutionPanelProps> = ({
  target,
  lead,
  modality,
  evolution,
  onEvolutionComplete,
  onAdoptEvolvedLead,
}) => {
  const { locale } = useI18n();
  const isEn = locale === 'en';
  const copy = V114_COPY[locale].evolution;
  const v115Sar = V115_COPY[locale].sarWorkbench;

  const [isRunning, setIsRunning] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [lastElapsedMs, setLastElapsedMs] = useState<number | null>(null);
  const [lastCacheHit, setLastCacheHit] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sourceMode, setSourceMode] = useState<EvolutionSourceMode | null>(null);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [breakerState, setBreakerState] = useState<CircuitBreakerSnapshot | null>(null);
  const [resettingBreaker, setResettingBreaker] = useState(false);
  const [adoptedToast, setAdoptedToast] = useState(false);
  const [adoptedRound, setAdoptedRound] = useState<number | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const abortReasonRef = useRef<'user' | 'timeout' | null>(null);

  const bottlenecks = useMemo(
    () => diagnoseLeadBottlenecks(lead, modality),
    [lead, modality]
  );

  // Live elapsed timer while an evolution request is in flight
  useEffect(() => {
    if (!isRunning) return;
    const started = Date.now();
    setElapsedSec(0);
    const id = setInterval(() => {
      setElapsedSec((Date.now() - started) / 1000);
    }, 100);
    return () => clearInterval(id);
  }, [isRunning]);

  // Abort any in-flight request on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const runLocalSafetyFallback = (reasonText: string, startedMs: number) => {
    const localRounds = buildDeterministicEvolutionFallback(
      lead.evaluation.name,
      lead.evaluation.smiles,
      bottlenecks,
      locale
    );
    const traj = evaluateEvolutionTrajectory(target, lead, localRounds, modality);
    setSourceMode('client-safety-fallback');
    setLastCacheHit(false);
    setLastElapsedMs(Date.now() - startedMs);
    setAiNotice(reasonText);
    setErrorMsg(null);
    onEvolutionComplete(traj);
  };

  const handleAbortAndFallback = () => {
    if (!abortRef.current) return;
    abortReasonRef.current = 'user';
    abortRef.current.abort();
  };

  const handleResetCircuitBreaker = async () => {
    setResettingBreaker(true);
    try {
      const resp = await fetch('/api/system/circuit-breakers/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ serviceId: 'gemini-evolve' }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as { breaker?: CircuitBreakerSnapshot };
        if (data.breaker) {
          setBreakerState(data.breaker);
          setAiNotice(
            isEn
              ? 'Evolution circuit breaker reset to CLOSED. Next run will probe live Gemini.'
              : '已重置进化器熔断状态为 CLOSED，下次运行将重新探测云端模型。'
          );
        }
      }
    } finally {
      setResettingBreaker(false);
    }
  };

  const handleRunEvolution = async (mode: 'auto' | 'deterministic_fast' = 'auto') => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;
    abortReasonRef.current = null;

    const startedMs = Date.now();
    setIsRunning(true);
    setErrorMsg(null);
    setAiNotice(null);

    const clientTimer = setTimeout(() => {
      abortReasonRef.current = 'timeout';
      controller.abort();
    }, CLIENT_HARD_TIMEOUT_MS);

    try {
      const resp = await fetch('/api/discovery/evolve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          targetSymbol: target.symbol,
          targetName: target.name,
          parentName: lead.evaluation.name,
          parentSmiles: lead.evaluation.smiles,
          modality,
          bottlenecks,
          locale,
          mode,
          seed: 42,
        }),
      });
      const data = (await resp.json()) as EvolveApiResponse;
      if (!resp.ok || !Array.isArray(data.rounds) || data.rounds.length === 0) {
        throw new Error(data.error || `Evolution HTTP ${resp.status}`);
      }
      setSourceMode(data.sourceMode);
      setLastCacheHit(Boolean(data.cacheHit));
      setLastElapsedMs(
        typeof data.elapsedMs === 'number' ? data.elapsedMs : Date.now() - startedMs
      );
      if (data.circuitBreaker) {
        setBreakerState(data.circuitBreaker);
      }
      if (data.aiNotice) {
        setAiNotice(data.aiNotice);
      }
      const traj = evaluateEvolutionTrajectory(target, lead, data.rounds, modality);
      onEvolutionComplete(traj);
    } catch (err: unknown) {
      const isAbort =
        (err instanceof Error && err.name === 'AbortError') ||
        abortReasonRef.current !== null;
      const reason = abortReasonRef.current;

      if (isAbort && reason === 'user') {
        runLocalSafetyFallback(
          isEn
            ? 'Aborted live cloud wait and immediately completed R1→R3 via local deterministic MedChem fallback.'
            : '已主动中止云端等待，并即时通过本地确定性母核改构引擎完成 R1→R3 进化输出。',
          startedMs
        );
      } else if (isAbort && reason === 'timeout') {
        runLocalSafetyFallback(
          isEn
            ? `Client safety guard triggered at ${Math.round(CLIENT_HARD_TIMEOUT_MS / 1000)}s: seamlessly switched to local deterministic R1→R3 evolution so your workflow never stalls.`
            : `前端 ${Math.round(CLIENT_HARD_TIMEOUT_MS / 1000)}s 防卡死超时保护已触发：已自动切换本地确定性母核改构引擎完成 R1→R3 进化，杜绝无限等待。`,
          startedMs
        );
      } else {
        const msg = err instanceof Error ? err.message : 'Evolution network error';
        runLocalSafetyFallback(
          isEn
            ? `Upstream evolution request failed (${msg.slice(0, 90)}); seamlessly completed via local deterministic MedChem fallback.`
            : `云端进化接口暂不可用（${msg.slice(0, 80)}），已自动启用本地确定性母核改构引擎完成 R1→R3 进化。`,
          startedMs
        );
      }
    } finally {
      clearTimeout(clientTimer);
      abortRef.current = null;
      abortReasonRef.current = null;
      setIsRunning(false);
    }
  };

  const handleAdopt = () => {
    if (!evolution) return;
    onAdoptEvolvedLead(
      evolution.bestSnapshot.name,
      evolution.bestSnapshot.smiles,
      evolution.bestSnapshot.round
    );
    setAdoptedToast(true);
    setTimeout(() => setAdoptedToast(false), 3200);
  };

  const sourceLabel = useMemo(() => {
    if (!sourceMode) return null;
    switch (sourceMode) {
      case 'gemini-live':
        return lastCacheHit
          ? isEn
            ? 'Gemini Live (Replay Cache HIT)'
            : 'Gemini AI 实时改构（确定性缓存命中）'
          : copy.sourceLive;
      case 'timeout-fallback':
        return isEn
          ? 'Timeout Auto-Fallback (Parent-Preserving MedChem)'
          : '超时自动平滑降级（母核药化引擎）';
      case 'circuit-open-fallback':
        return isEn
          ? 'Circuit-Breaker Fast Fallback (<20ms)'
          : '熔断快速降级（毫秒级防卡死）';
      case 'client-safety-fallback':
        return isEn
          ? 'Client Safety-Net Fallback (Local Deterministic)'
          : '前端防卡死安全网（本地确定性引擎）';
      default:
        return copy.sourceFallback;
    }
  }, [sourceMode, lastCacheHit, isEn, copy.sourceLive, copy.sourceFallback]);

  // Compute SVG polyline coordinates for MPO score (0-100) & SafetyScreen-8 clean count (0-8)
  const chartW = 540;
  const chartH = 152;
  const padX = 44;
  const padY = 20;
  const innerW = chartW - padX * 2;
  const innerH = chartH - padY * 2;

  const points = evolution?.rounds ?? [];
  const xFor = (idx: number) =>
    points.length <= 1 ? padX : padX + (idx / (points.length - 1)) * innerW;
  const yMpo = (score: number) => padY + innerH - ((Math.max(40, Math.min(100, score)) - 40) / 60) * innerH;
  const ySafety = (clean: number) => padY + innerH - (Math.max(0, Math.min(8, clean)) / 8) * innerH;

  const mpoPath = points.map((p, i) => `${xFor(i).toFixed(1)},${yMpo(p.mpoScore).toFixed(1)}`).join(' ');
  const safetyPath = points
    .map((p, i) => `${xFor(i).toFixed(1)},${ySafety(p.offTargetCleanCount).toFixed(1)}`)
    .join(' ');

  return (
    <section
      data-testid="lead-evolution-panel"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <GitBranch className="w-4 h-4 text-indigo-700" />
            <h3 className="text-sm font-bold text-slate-900">{copy.title}</h3>
            {breakerState && (
              <span
                data-testid="evolution-breaker-pill"
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                  breakerState.state === 'OPEN'
                    ? 'border-rose-300 bg-rose-50 text-rose-700'
                    : breakerState.state === 'HALF_OPEN'
                      ? 'border-amber-300 bg-amber-50 text-amber-800'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                }`}
              >
                <ShieldAlert className="w-3 h-3" />
                <span>
                  CB: {breakerState.state}
                  {breakerState.consecutiveFailures > 0
                    ? ` (fail ${breakerState.consecutiveFailures})`
                    : ''}
                </span>
              </span>
            )}
          </div>
          <p className="text-xs text-slate-600 mt-1">{copy.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isRunning ? (
            <>
              <span
                data-testid="evolution-elapsed-timer"
                className="font-mono text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg px-2.5 py-1.5 tabular-nums"
              >
                {elapsedSec.toFixed(1)}s / 18s
              </span>
              <button
                type="button"
                data-testid="abort-evolution-btn"
                onClick={handleAbortAndFallback}
                className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white transition-colors whitespace-nowrap cursor-pointer"
              >
                <Square className="w-3 h-3 fill-current" />
                <span>{isEn ? 'Abort & Fast Fallback' : '中止并极速降级'}</span>
              </button>
            </>
          ) : (
            <>
              {breakerState?.state === 'OPEN' && (
                <button
                  type="button"
                  data-testid="reset-evolution-breaker-btn"
                  onClick={() => void handleResetCircuitBreaker()}
                  disabled={resettingBreaker}
                  className="inline-flex items-center justify-center gap-1 h-9 px-2.5 rounded-lg text-xs font-semibold border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-800 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Reset Breaker' : '重置熔断探测'}</span>
                </button>
              )}
              <button
                type="button"
                data-testid="run-evolution-fast-btn"
                onClick={() => void handleRunEvolution('deterministic_fast')}
                className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-lg text-xs font-semibold border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5 text-amber-600" />
                <span>{isEn ? 'Fast Deterministic (<0.1s)' : '极速确定性进化'}</span>
              </button>
              <button
                type="button"
                data-testid="run-evolution-btn"
                onClick={() => void handleRunEvolution('auto')}
                disabled={isRunning}
                className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-lg text-xs font-semibold bg-indigo-700 hover:bg-indigo-800 disabled:bg-indigo-400 text-white transition-colors whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{copy.runBtn}</span>
              </button>
            </>
          )}
          {isRunning && (
            <div className="inline-flex items-center gap-1.5 text-xs text-slate-600">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600" />
              <span>{copy.runningBtn}</span>
            </div>
          )}
        </div>
      </div>

      {/* Diagnosed Bottlenecks */}
      <div className="space-y-2">
        <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          {copy.bottlenecksTitle} ({bottlenecks.length})
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {bottlenecks.map((b) => (
            <div
              key={b.code}
              className={`rounded-lg border px-3 py-2 text-xs ${
                b.severity === 'HIGH'
                  ? 'bg-rose-50/70 border-rose-200 text-rose-950'
                  : 'bg-amber-50/70 border-amber-200 text-amber-950'
              }`}
            >
              <div className="flex items-center justify-between gap-2 font-semibold">
                <span className="inline-flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>{b.metricSummary}</span>
                </span>
                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-white/80 border border-current/20">
                  {b.code}
                </span>
              </div>
              <p className="text-[11px] opacity-90 mt-1 leading-relaxed">
                {b.remediationDirective}
              </p>
            </div>
          ))}
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          {errorMsg}
        </div>
      )}

      {aiNotice && (
        <div
          data-testid="evolution-fallback-notice"
          className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900"
        >
          {aiNotice}
        </div>
      )}

      {/* Evolution Trajectory & Lineage Cards */}
      {evolution && (
        <div className="space-y-4 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-800">
              <TrendingUp className="w-4 h-4 text-emerald-700" />
              <span>{copy.trajectoryTitle}</span>
              {sourceLabel && (
                <span
                  data-testid="evolution-resilience-badge"
                  className={`text-[10px] font-medium px-2 py-0.5 rounded border ${
                    sourceMode === 'gemini-live'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : sourceMode === 'circuit-open-fallback' || sourceMode === 'timeout-fallback'
                        ? 'bg-amber-50 text-amber-900 border-amber-200'
                        : 'bg-slate-100 text-slate-700 border-slate-200'
                  }`}
                >
                  {sourceLabel}
                  {lastElapsedMs !== null ? ` · ${lastElapsedMs < 1000 ? `${lastElapsedMs}ms` : `${(lastElapsedMs / 1000).toFixed(1)}s`}` : ''}
                </span>
              )}
            </div>

            {evolution.bestSnapshot.round > 0 && (
              <button
                type="button"
                data-testid="adopt-evolved-lead-btn"
                onClick={handleAdopt}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{adoptedToast ? copy.adoptedToast : copy.adoptBestBtn}</span>
              </button>
            )}
          </div>

          {/* Summary KPI Gains */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5">
              <div className="text-[11px] text-slate-500">{copy.mpoGainLabel}</div>
              <div
                className={`text-base font-bold font-mono tabular-nums ${
                  evolution.mpoGain >= 0 ? 'text-emerald-700' : 'text-slate-800'
                }`}
              >
                {evolution.mpoGain >= 0 ? '+' : ''}
                {evolution.mpoGain.toFixed(1)} pts
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5">
              <div className="text-[11px] text-slate-500">{copy.fihReductionLabel}</div>
              <div
                className={`text-base font-bold font-mono tabular-nums ${
                  evolution.fihDoseReductionPct > 0 ? 'text-emerald-700' : 'text-slate-800'
                }`}
              >
                {evolution.fihDoseReductionPct > 0 ? `-${evolution.fihDoseReductionPct}%` : `${evolution.fihDoseReductionPct}%`}
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5">
              <div className="text-[11px] text-slate-500">{copy.safetyGainLabel}</div>
              <div
                className={`text-base font-bold font-mono tabular-nums ${
                  evolution.safetyGainCount >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {evolution.safetyGainCount >= 0 ? '+' : ''}
                {evolution.safetyGainCount} / 8
              </div>
            </div>
          </div>

          {/* SVG Multi-Round Convergence Trajectory Chart */}
          {points.length >= 2 && (
            <div
              data-testid="evolution-trajectory-chart"
              className="bg-slate-50 border border-slate-200 rounded-lg p-3 overflow-x-auto"
            >
              <div className="flex items-center justify-between text-[11px] text-slate-600 mb-1.5">
                <span className="font-semibold text-slate-800">R0 → R{points.length - 1} KPI Trajectory</span>
                <span className="inline-flex items-center gap-3">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-0.5 bg-indigo-600 inline-block" /> MPO Score (40–100)
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-0.5 bg-emerald-600 inline-block" /> SafetyScreen-8 Clean (0–8)
                  </span>
                </span>
              </div>
              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                className="w-full max-w-[620px] h-[152px] mx-auto"
                role="img"
                aria-label={copy.trajectoryTitle}
              >
                {[40, 60, 80, 100].map((v) => {
                  const y = yMpo(v);
                  return (
                    <g key={v}>
                      <line x1={padX} y1={y} x2={chartW - padX} y2={y} stroke="#E2E8F0" strokeDasharray="3 3" />
                      <text x={padX - 6} y={y + 3} textAnchor="end" fontSize="9" fill="#64748B">
                        {v}
                      </text>
                    </g>
                  );
                })}
                <polyline fill="none" stroke="#4F46E5" strokeWidth="2.5" points={mpoPath} />
                <polyline fill="none" stroke="#059669" strokeWidth="2" strokeDasharray="5 3" points={safetyPath} />
                {points.map((p, i) => {
                  const cx = xFor(i);
                  const ym = yMpo(p.mpoScore);
                  const ys = ySafety(p.offTargetCleanCount);
                  return (
                    <g key={`pt-${p.round}`}>
                      <circle cx={cx} cy={ym} r="4.5" fill="#4F46E5" stroke="#FFFFFF" strokeWidth="1.5" />
                      <text x={cx} y={ym - 8} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#312E81">
                        {p.mpoScore.toFixed(1)}
                      </text>
                      <circle cx={cx} cy={ys} r="3.5" fill="#059669" stroke="#FFFFFF" strokeWidth="1.5" />
                      <text x={cx} y={chartH - 4} textAnchor="middle" fontSize="10" fontWeight="600" fill="#334155">
                        R{p.round} ({p.offTargetCleanCount}/8)
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          )}

          {/* Round-by-Round Lineage Table */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {points.map((snap) => {
              const isBest = snap.smiles === evolution.bestSnapshot.smiles;
              return (
                <div
                  key={`round-${snap.round}-${snap.smiles}`}
                  className={`rounded-lg border p-3 text-xs space-y-1.5 ${
                    isBest
                      ? 'bg-emerald-50/60 border-emerald-300'
                      : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-bold text-slate-900 flex items-center gap-1.5">
                      <span className="px-1.5 py-0.5 rounded bg-slate-900 text-white font-mono text-[10px]">
                        R{snap.round}
                      </span>
                      <span>{snap.name}</span>
                      {isBest && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-700 text-white">
                          BEST
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-[11px] font-semibold text-indigo-700">
                      MPO {snap.mpoScore.toFixed(1)}
                    </span>
                  </div>
                  <div className="font-mono text-[10px] text-slate-500 break-all">{snap.smiles}</div>
                  <p className="text-[11px] text-slate-700 leading-relaxed">
                    <ArrowRight className="w-3 h-3 inline mr-1 text-indigo-600" />
                    {snap.editRationale}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap gap-2 font-mono text-[10px] text-slate-700">
                      <span>Safety: {snap.offTargetCleanCount}/{snap.offTargetTotal}</span>
                      <span>· FIH: {snap.fihDailyDoseMg} mg</span>
                      <span>· LogD7.4: {snap.logD74.toFixed(2)}</span>
                      <span>· ΔG: {snap.dockingKcal.toFixed(1)}</span>
                      <span>· FTO: {snap.ftoNoveltyPct}%</span>
                    </div>
                    {snap.round > 0 && (
                      <button
                        type="button"
                        data-testid={`adopt-round-btn-${snap.round}`}
                        onClick={() => {
                          onAdoptEvolvedLead(snap.name, snap.smiles, snap.round);
                          setAdoptedRound(snap.round);
                          setTimeout(() => setAdoptedRound(null), 2600);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 transition-colors cursor-pointer"
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        <span>
                          {adoptedRound === snap.round
                            ? `${v115Sar.adoptedRoundToast} R${snap.round}`
                            : `${v115Sar.adoptRoundBtn} (R${snap.round})`}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
