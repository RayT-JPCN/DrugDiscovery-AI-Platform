import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  GitBranch,
  Loader2,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V114_COPY } from '../i18n/v114Translations';
import { V115_COPY } from '../i18n/v115Translations';
import type { DiscoveryModality, DryLabCandidateSummary } from '../scientific/discoveryEngine';
import type { ProteinTarget } from '../scientific/types';
import {
  diagnoseLeadBottlenecks,
  evaluateEvolutionTrajectory,
  type EvolutionCandidateInput,
  type MultiRoundEvolutionResult,
} from '../scientific/v114Engine';

interface LeadEvolutionPanelProps {
  target: ProteinTarget;
  lead: DryLabCandidateSummary;
  modality: DiscoveryModality;
  evolution: MultiRoundEvolutionResult | null;
  onEvolutionComplete: (result: MultiRoundEvolutionResult) => void;
  onAdoptEvolvedLead: (name: string, smiles: string) => void;
}

interface EvolveApiResponse {
  sourceMode: 'gemini-live' | 'deterministic-fallback';
  modelName?: string | null;
  aiNotice?: string | null;
  rounds: EvolutionCandidateInput[];
  error?: string;
}

export const LeadEvolutionPanel: React.FC<LeadEvolutionPanelProps> = ({
  target,
  lead,
  modality,
  evolution,
  onEvolutionComplete,
  onAdoptEvolvedLead,
}) => {
  const { locale } = useI18n();
  const copy = V114_COPY[locale].evolution;
  const v115Sar = V115_COPY[locale].sarWorkbench;

  const [isRunning, setIsRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sourceMode, setSourceMode] = useState<'gemini-live' | 'deterministic-fallback' | null>(null);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [adoptedToast, setAdoptedToast] = useState(false);
  const [adoptedRound, setAdoptedRound] = useState<number | null>(null);

  const bottlenecks = useMemo(
    () => diagnoseLeadBottlenecks(lead, modality),
    [lead, modality]
  );

  const handleRunEvolution = async () => {
    setIsRunning(true);
    setErrorMsg(null);
    setAiNotice(null);
    try {
      const resp = await fetch('/api/discovery/evolve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetSymbol: target.symbol,
          targetName: target.name,
          parentName: lead.evaluation.name,
          parentSmiles: lead.evaluation.smiles,
          modality,
          bottlenecks,
          locale,
        }),
      });
      const data = (await resp.json()) as EvolveApiResponse;
      if (!resp.ok || !Array.isArray(data.rounds)) {
        throw new Error(data.error || 'Multi-round evolution request failed');
      }
      setSourceMode(data.sourceMode);
      if (data.aiNotice) setAiNotice(data.aiNotice);
      const traj = evaluateEvolutionTrajectory(target, lead, data.rounds, modality);
      onEvolutionComplete(traj);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Evolution failed');
    } finally {
      setIsRunning(false);
    }
  };

  const handleAdopt = () => {
    if (!evolution) return;
    onAdoptEvolvedLead(evolution.bestSnapshot.name, evolution.bestSnapshot.smiles);
    setAdoptedToast(true);
    setTimeout(() => setAdoptedToast(false), 3200);
  };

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
  const yMpo = (score: number) => padY + innerH - (Math.max(40, Math.min(100, score)) - 40) / 60 * innerH;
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
          <div className="flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-indigo-700" />
            <h3 className="text-sm font-bold text-slate-900">{copy.title}</h3>
          </div>
          <p className="text-xs text-slate-600 mt-1">{copy.subtitle}</p>
        </div>

        <button
          type="button"
          data-testid="run-evolution-btn"
          onClick={handleRunEvolution}
          disabled={isRunning}
          className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-lg text-xs font-semibold bg-indigo-700 hover:bg-indigo-800 disabled:bg-indigo-400 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {isRunning ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Sparkles className="w-3.5 h-3.5" />
          )}
          <span>{isRunning ? copy.runningBtn : copy.runBtn}</span>
        </button>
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
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
          {aiNotice}
        </div>
      )}

      {/* Evolution Trajectory & Lineage Cards */}
      {evolution && (
        <div className="space-y-4 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
              <TrendingUp className="w-4 h-4 text-emerald-700" />
              <span>{copy.trajectoryTitle}</span>
              {sourceMode && (
                <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                  {sourceMode === 'gemini-live' ? copy.sourceLive : copy.sourceFallback}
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
                          onAdoptEvolvedLead(snap.name, snap.smiles);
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
