import React, { useMemo, useState } from 'react';
import { Activity, BarChart3, CheckCircle2, FileSpreadsheet, ShieldAlert } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V114_COPY } from '../i18n/v114Translations';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';
import {
  buildSampleWetLabBenchmarkCsv,
  computeWetLabParityBenchmark,
  evaluateCombinationSynergy,
  STANDARD_OF_CARE_PARTNERS,
  type BenchmarkMetric,
} from '../scientific/v114Engine';

interface ComboAndBenchmarkCardProps {
  evaluations: CandidateEvaluation[];
  target: ProteinTarget;
}

export const ComboAndBenchmarkCard: React.FC<ComboAndBenchmarkCardProps> = ({
  evaluations,
  target,
}) => {
  const { locale } = useI18n();
  const copy = V114_COPY[locale].comboBenchmark;

  const [leadIdx, setLeadIdx] = useState(0);
  const [partnerId, setPartnerId] = useState<string>(STANDARD_OF_CARE_PARTNERS[0].id);

  const [metric, setMetric] = useState<BenchmarkMetric>('pIC50');
  const [csvText, setCsvText] = useState<string>(() =>
    buildSampleWetLabBenchmarkCsv(evaluations, target)
  );

  const safeIdx = Math.min(leadIdx, Math.max(0, evaluations.length - 1));
  const activeLead = evaluations[safeIdx];

  const combo = useMemo(
    () => (activeLead ? evaluateCombinationSynergy(activeLead, target, partnerId) : null),
    [activeLead, target, partnerId]
  );

  const benchmark = useMemo(
    () => computeWetLabParityBenchmark(csvText, evaluations, target, metric),
    [csvText, evaluations, target, metric]
  );

  if (!activeLead || !combo) return null;

  const verdictBadge =
    combo.verdict === 'SYNERGISTIC_CLEAN'
      ? { label: copy.verdictClean, cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' }
      : combo.verdict === 'CAUTION_DDI_MONITOR'
        ? { label: copy.verdictMonitor, cls: 'bg-amber-50 text-amber-800 border-amber-200' }
        : { label: copy.verdictAvoid, cls: 'bg-rose-50 text-rose-800 border-rose-200' };

  // Parity SVG Scatter geometry
  const size = 260;
  const pad = 34;
  const inner = size - pad * 2;
  const vals = benchmark.points.flatMap((p) => [p.predicted, p.measured]);
  const minV = vals.length > 0 ? Math.floor(Math.min(...vals) - 0.6) : 0;
  const maxV = vals.length > 0 ? Math.ceil(Math.max(...vals) + 0.6) : 10;
  const span = Math.max(1, maxV - minV);
  const mapX = (v: number) => pad + ((v - minV) / span) * inner;
  const mapY = (v: number) => pad + inner - ((v - minV) / span) * inner;

  const bandShift = (0.5 / span) * inner;

  return (
    <section
      data-testid="combo-benchmark-card"
      className="grid grid-cols-1 xl:grid-cols-2 gap-5"
    >
      {/* Part 1: Combination Therapy Synergy & DDI/QTc Clash Checker */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-blue-700" />
              <h3 className="text-sm font-bold text-slate-900">{copy.comboTitle}</h3>
            </div>
            <p className="text-xs text-slate-600 mt-1">{copy.comboSubtitle}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded-lg p-3">
          <label className="space-y-1 text-xs">
            <span className="font-medium text-slate-600 block">{copy.leadLabel}</span>
            <select
              value={safeIdx}
              onChange={(e) => setLeadIdx(Number(e.target.value))}
              className="w-full h-8 px-2.5 rounded-md border border-slate-300 bg-white text-slate-900 text-xs"
            >
              {evaluations.map((ev, idx) => (
                <option key={ev.moleculeId} value={idx}>
                  #{ev.rank} {ev.name}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-medium text-slate-600 block">{copy.partnerLabel}</span>
            <select
              data-testid="combo-partner-select"
              value={partnerId}
              onChange={(e) => setPartnerId(e.target.value)}
              className="w-full h-8 px-2.5 rounded-md border border-slate-300 bg-white text-slate-900 text-xs"
            >
              {STANDARD_OF_CARE_PARTNERS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-slate-600 font-medium">
            {combo.partner.mechanism}
          </span>
          <span
            data-testid="combo-verdict-badge"
            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border whitespace-nowrap ${verdictBadge.cls}`}
          >
            {verdictBadge.label}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-lg border border-slate-200 p-3">
            <div className="text-[11px] text-slate-500">{copy.synergyScoreLabel}</div>
            <div className="text-base font-bold font-mono tabular-nums text-blue-800">
              {combo.blissSynergyScore} / 100
            </div>
            <div className="text-[10px] text-slate-500">{combo.synergyClass}</div>
          </div>
          <div className="rounded-lg border border-slate-200 p-3">
            <div className="text-[11px] text-slate-500">{copy.cypOverlapLabel}</div>
            <div
              className={`text-base font-bold font-mono tabular-nums ${
                combo.cypDdiOverlapRiskPct >= 75
                  ? 'text-rose-700'
                  : combo.cypDdiOverlapRiskPct >= 50
                    ? 'text-amber-700'
                    : 'text-emerald-700'
              }`}
            >
              {combo.cypDdiOverlapRiskPct}%
            </div>
            <div className="text-[10px] text-slate-500">Tanimoto {combo.structuralTanimoto}</div>
          </div>
          <div className="rounded-lg border border-slate-200 p-3">
            <div className="text-[11px] text-slate-500">{copy.qtcRiskLabel}</div>
            <div
              className={`text-base font-bold font-mono ${
                combo.qtcAdditiveRisk === 'HIGH'
                  ? 'text-rose-700'
                  : combo.qtcAdditiveRisk === 'MODERATE'
                    ? 'text-amber-700'
                    : 'text-emerald-700'
              }`}
            >
              {combo.qtcAdditiveRisk}
            </div>
            <div className="text-[10px] text-slate-500">hERG / QTc axis</div>
          </div>
        </div>

        <ul className="space-y-1.5 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3">
          {combo.rationale.map((r) => (
            <li key={r} className="flex items-start gap-1.5">
              {combo.verdict === 'AVOID_OVERLAPPING_TOX' ? (
                <ShieldAlert className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5 text-blue-700 shrink-0 mt-0.5" />
              )}
              <span>{r}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Part 2: Batch Wet-Lab CSV Parity & Calibration Benchmark */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-emerald-700" />
              <h3 className="text-sm font-bold text-slate-900">{copy.benchTitle}</h3>
            </div>
            <p className="text-xs text-slate-600 mt-1">{copy.benchSubtitle}</p>
          </div>
          <button
            type="button"
            data-testid="load-sample-csv-btn"
            onClick={() => setCsvText(buildSampleWetLabBenchmarkCsv(evaluations, target))}
            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 cursor-pointer shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>{copy.loadSampleBtn}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
          <div className="sm:col-span-6 space-y-2">
            <label className="block text-xs space-y-1">
              <span className="font-medium text-slate-600 block">{copy.metricLabel}</span>
              <select
                data-testid="benchmark-metric-select"
                value={metric}
                onChange={(e) => setMetric(e.target.value as BenchmarkMetric)}
                className="w-full h-8 px-2.5 rounded-md border border-slate-300 bg-white text-slate-900 text-xs"
              >
                <option value="pIC50">Target Potency (pIC50)</option>
                <option value="logS">Aqueous Solubility (ESOL LogS)</option>
                <option value="herg_pIC50">hERG Liability (pIC50)</option>
              </select>
            </label>

            <label className="block text-xs space-y-1">
              <span className="font-medium text-slate-600 block text-[11px]">{copy.csvLabel}</span>
              <textarea
                data-testid="benchmark-csv-textarea"
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                rows={6}
                className="w-full p-2 rounded-md border border-slate-300 bg-slate-50 font-mono text-[10px] text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </label>
          </div>

          <div className="sm:col-span-6 flex flex-col items-center justify-center bg-slate-50 border border-slate-200 rounded-lg p-2.5">
            <div className="text-[10px] font-semibold text-slate-700 mb-1 text-center">
              {copy.parityChartTitle}
            </div>
            {benchmark.error ? (
              <div className="h-[210px] flex items-center justify-center text-xs text-rose-700 px-3 text-center">
                {benchmark.error}
              </div>
            ) : (
              <svg
                data-testid="parity-scatter-svg"
                viewBox={`0 0 ${size} ${size}`}
                className="w-full max-w-[235px] h-[225px]"
                role="img"
                aria-label={copy.parityChartTitle}
              >
                {/* Plot frame */}
                <rect x={pad} y={pad} width={inner} height={inner} fill="#FFFFFF" stroke="#CBD5E1" />
                {/* ±0.5 log shaded corridor around y = x */}
                <polygon
                  points={`${pad},${Math.max(pad, pad + inner - bandShift)} ${Math.min(
                    pad + inner,
                    pad + inner - bandShift
                  )},${pad} ${pad + inner},${pad} ${pad + inner},${Math.min(
                    pad + inner,
                    pad + bandShift
                  )} ${Math.max(pad, pad + bandShift)},${pad + inner} ${pad},${pad + inner}`}
                  fill="rgba(16, 185, 129, 0.12)"
                />
                {/* Diagonal parity line y = x */}
                <line
                  x1={pad}
                  y1={pad + inner}
                  x2={pad + inner}
                  y2={pad}
                  stroke="#059669"
                  strokeWidth="1.5"
                  strokeDasharray="4 3"
                />
                {/* Points */}
                {benchmark.points.map((pt) => (
                  <g key={pt.name}>
                    <circle
                      cx={mapX(pt.measured)}
                      cy={mapY(pt.predicted)}
                      r="4.5"
                      fill={pt.withinHalfLog ? '#059669' : '#D97706'}
                      stroke="#FFFFFF"
                      strokeWidth="1.2"
                    >
                      <title>
                        {pt.name}: Pred {pt.predicted} vs Meas {pt.measured} (Δ {pt.residual})
                      </title>
                    </circle>
                  </g>
                ))}
                {/* Axis labels */}
                <text x={size / 2} y={size - 6} textAnchor="middle" fontSize="9.5" fill="#475569">
                  Measured ({metric})
                </text>
                <text
                  x={11}
                  y={size / 2}
                  textAnchor="middle"
                  fontSize="9.5"
                  fill="#475569"
                  transform={`rotate(-90 11 ${size / 2})`}
                >
                  Predicted ({metric})
                </text>
              </svg>
            )}
          </div>
        </div>

        {/* Regression Metrics Strip */}
        <div className="grid grid-cols-4 gap-2 text-center">
          <div className="rounded-lg bg-slate-50 border border-slate-200 py-2 px-1">
            <div className="text-[10px] text-slate-500">R²</div>
            <div className="text-sm font-bold font-mono text-slate-900">{benchmark.rSquared}</div>
          </div>
          <div className="rounded-lg bg-slate-50 border border-slate-200 py-2 px-1">
            <div className="text-[10px] text-slate-500">RMSE</div>
            <div className="text-sm font-bold font-mono text-slate-900">{benchmark.rmse}</div>
          </div>
          <div className="rounded-lg bg-slate-50 border border-slate-200 py-2 px-1">
            <div className="text-[10px] text-slate-500">Spearman ρ</div>
            <div className="text-sm font-bold font-mono text-slate-900">{benchmark.spearmanRho}</div>
          </div>
          <div className="rounded-lg bg-emerald-50 border border-emerald-200 py-2 px-1">
            <div className="text-[10px] text-emerald-700">{copy.withinHalfLogLabel}</div>
            <div className="text-sm font-bold font-mono text-emerald-800">
              {benchmark.withinHalfLogPct}%
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
