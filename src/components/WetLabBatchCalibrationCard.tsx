import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  FlaskConical,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import {
  buildSampleCroAssayCsv,
  clearStoredCalibrationProfile,
  loadStoredCalibrationProfile,
  parseAndCalibrateWetLabBatch,
  saveStoredCalibrationProfile,
  type StoredCalibrationProfile,
} from '../scientific/wetLabBatchEngine';
import type { WetLabMeasurement } from '../scientific/dmtaEngine';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';

interface WetLabBatchCalibrationCardProps {
  sectionId?: string;
  evaluations: CandidateEvaluation[];
  target: ProteinTarget;
  wetLabMeasurements: WetLabMeasurement[];
  onUpdateWetLabMeasurements: (next: WetLabMeasurement[]) => void;
  onCalibrationApplied?: (profile: StoredCalibrationProfile | null) => void;
}

export const WetLabBatchCalibrationCard: React.FC<WetLabBatchCalibrationCardProps> = ({
  sectionId = 'sec-wetlab-batch',
  evaluations,
  target,
  wetLabMeasurements,
  onUpdateWetLabMeasurements,
  onCalibrationApplied,
}) => {
  const { locale } = useI18n();
  const isEn = locale === 'en';
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [csvText, setCsvText] = useState<string>(() => {
    const saved = loadStoredCalibrationProfile(target.targetId);
    return saved?.rawCsv || buildSampleCroAssayCsv(evaluations);
  });
  const [calibrationActive, setCalibrationActive] = useState<boolean>(() => {
    return Boolean(loadStoredCalibrationProfile(target.targetId));
  });
  const [appliedToast, setAppliedToast] = useState<string | null>(null);

  // Keep sample CSV synced when target switches if no stored profile exists
  useEffect(() => {
    const saved = loadStoredCalibrationProfile(target.targetId);
    if (saved) {
      setCsvText(saved.rawCsv);
      setCalibrationActive(true);
    } else {
      setCsvText(buildSampleCroAssayCsv(evaluations));
      setCalibrationActive(false);
    }
    setAppliedToast(null);
  }, [target.targetId]);

  const result = useMemo(
    () => parseAndCalibrateWetLabBatch(csvText, evaluations),
    [csvText, evaluations]
  );

  const pairedLogSPoints = useMemo(
    () =>
      result.records.filter(
        (r) => r.predictedLogS !== undefined && r.measuredLogS !== undefined
      ),
    [result.records]
  );

  // SVG scatter bounds
  const svgW = 460;
  const svgH = 260;
  const padL = 50;
  const padR = 24;
  const padT = 20;
  const padB = 40;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const domain = useMemo(() => {
    if (pairedLogSPoints.length === 0) return { min: -8, max: -1 };
    const vals = pairedLogSPoints.flatMap((p) => [p.predictedLogS!, p.measuredLogS!]);
    const rawMin = Math.min(...vals);
    const rawMax = Math.max(...vals);
    const pad = Math.max(0.6, (rawMax - rawMin) * 0.2);
    return { min: Number((rawMin - pad).toFixed(1)), max: Number((rawMax + pad).toFixed(1)) };
  }, [pairedLogSPoints]);

  const mapX = (v: number) =>
    padL + ((v - domain.min) / Math.max(0.01, domain.max - domain.min)) * plotW;
  const mapY = (v: number) =>
    padT + plotH - ((v - domain.min) / Math.max(0.01, domain.max - domain.min)) * plotH;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 512 * 1024) {
      setAppliedToast(isEn ? 'File exceeds 512 KB limit.' : '文件超过 512 KB 限制，请精简后重试。');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCsvText(reader.result);
        setAppliedToast(
          isEn
            ? `Loaded ${file.name} (${reader.result.split(/\r?\n/).length} lines).`
            : `已读取 ${file.name}，自动完成 Pred vs Obs 回归分析。`
        );
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleApplyCalibration = () => {
    if (result.matchedCount === 0) return;

    const profile: StoredCalibrationProfile = {
      targetId: target.targetId,
      appliedAtIso: new Date().toISOString(),
      rawCsv: csvText,
      logSBias: result.logSMetrics.meanBias,
      logSSlope: result.logSMetrics.slope,
      logSIntercept: result.logSMetrics.intercept,
      rSquaredLogS: result.logSMetrics.rSquared,
      matchedCount: result.matchedCount,
    };
    saveStoredCalibrationProfile(profile);
    setCalibrationActive(true);
    onCalibrationApplied?.(profile);

    // Also merge matched experimental rows into WetLabMeasurement store for PK/PD & DMTA calibration
    const existingByMol = new Map<string, WetLabMeasurement>();
    for (const m of wetLabMeasurements) {
      existingByMol.set(m.moleculeId, { ...m });
    }
    for (const rec of result.records) {
      if (!rec.matchedMoleculeId) continue;
      const prev = existingByMol.get(rec.matchedMoleculeId);
      const hergToxPct =
        rec.hergIc50Um !== undefined
          ? Math.max(5, Math.min(95, Math.round(100 / (1 + Math.max(0.05, rec.hergIc50Um) / 5))))
          : prev?.measuredToxPct;
      existingByMol.set(rec.matchedMoleculeId, {
        moleculeId: rec.matchedMoleculeId,
        measuredLogS: rec.measuredLogS ?? prev?.measuredLogS ?? null,
        measuredKiNm: rec.ic50Nm ?? prev?.measuredKiNm ?? null,
        measuredToxPct: hergToxPct ?? null,
        measured4mMFold: prev?.measured4mMFold ?? null,
        dmtaRound: (prev?.dmtaRound ?? 0) + 1,
        assayNote: `CRO Batch Calibration (v1.28${rec.clintUlMinMg !== undefined ? `, CLint ${rec.clintUlMinMg} uL/min/mg` : ''})`,
      });
    }
    onUpdateWetLabMeasurements(Array.from(existingByMol.values()));

    setAppliedToast(
      isEn
        ? `Bias calibration applied (${result.logSMetrics.meanBias >= 0 ? '+' : ''}${result.logSMetrics.meanBias.toFixed(2)} LogS) across ${evaluations.length} candidates & synced to PK/PD.`
        : `已完成全池 ${evaluations.length} 个分子残差偏置重校准（LogS 偏移 ${result.logSMetrics.meanBias >= 0 ? '+' : ''}${result.logSMetrics.meanBias.toFixed(2)}），并同步回灌至 PK/PD 实验校准库。`
    );
  };

  const handleResetCalibration = () => {
    clearStoredCalibrationProfile(target.targetId);
    setCalibrationActive(false);
    onCalibrationApplied?.(null);
    setAppliedToast(
      isEn ? 'Calibration profile cleared.' : '已清除该靶点的湿实验偏置校准配置。'
    );
  };

  return (
    <section
      id={sectionId}
      data-testid="wetlab-batch-calibration-card"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-5 scroll-mt-20"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <FlaskConical className="w-4 h-4 text-emerald-700 shrink-0" />
            <h2 className="text-base font-semibold text-slate-900">
              {isEn
                ? 'Wet-Lab Assay Batch Import & QSAR Self-Calibration Loop'
                : '湿实验数据批量回灌与模型自适应重校准闭环（Pred vs Obs）'}
            </h2>
            {calibrationActive && (
              <span
                data-testid="wetlab-calibration-active-badge"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-800"
              >
                <CheckCircle2 className="w-3 h-3" />
                {isEn ? 'Calibrated Active' : '全池校准已生效'}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500">
            {isEn
              ? 'Import CRO assay tables (Measured LogS, IC50 nM, CLint, hERG), inspect Pred vs Obs R²/RMSE, and apply bias correction across all unmeasured pool candidates.'
              : '批量导入 CRO 湿实验回传表（实测 LogS / IC50 / CLint / hERG），自动计算预测与实测相关性并一键修正全池未测分子排序。'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.tsv,.txt"
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-slate-500" />
            {isEn ? 'Upload CSV/TSV' : '上传 CRO 表格'}
          </button>
          <button
            type="button"
            data-testid="wetlab-load-sample-btn"
            onClick={() => {
              setCsvText(buildSampleCroAssayCsv(evaluations));
              setAppliedToast(null);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
            {isEn ? 'Load Sample CRO Batch' : '加载示例 CRO 数据'}
          </button>
          <button
            type="button"
            data-testid="wetlab-apply-calibration-btn"
            onClick={handleApplyCalibration}
            disabled={result.matchedCount === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 text-xs font-semibold text-white cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {isEn ? 'Apply Pool Bias Calibration' : '一键全池重校准'}
          </button>
          {calibrationActive && (
            <button
              type="button"
              onClick={handleResetCalibration}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              {isEn ? 'Reset' : '重置'}
            </button>
          )}
        </div>
      </div>

      {appliedToast && (
        <div
          data-testid="wetlab-calibration-toast"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-900 flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{appliedToast}</span>
        </div>
      )}

      {/* Regression KPIs */}
      <div
        data-testid="wetlab-regression-kpis"
        className="grid grid-cols-2 sm:grid-cols-5 gap-3"
      >
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
          <div className="text-[11px] text-slate-500">
            {isEn ? 'Matched Compounds' : '匹配湿实验分子'}
          </div>
          <div className="text-lg font-mono font-bold text-slate-900 mt-0.5">
            {result.matchedCount} / {evaluations.length}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
          <div className="text-[11px] text-slate-500">LogS R²</div>
          <div className="text-lg font-mono font-bold text-emerald-700 mt-0.5">
            {result.logSMetrics.rSquared.toFixed(2)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
          <div className="text-[11px] text-slate-500">LogS RMSE / MAE</div>
          <div className="text-lg font-mono font-bold text-slate-900 mt-0.5">
            {result.logSMetrics.rmse.toFixed(2)}
            <span className="text-xs font-normal text-slate-400">
              {' '}
              / {result.logSMetrics.mae.toFixed(2)}
            </span>
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
          <div className="text-[11px] text-slate-500">
            {isEn ? 'Systematic Bias (Δ)' : '系统残差偏置 (Δ)'}
          </div>
          <div className="text-lg font-mono font-bold text-blue-700 mt-0.5">
            {result.logSMetrics.meanBias >= 0 ? '+' : ''}
            {result.logSMetrics.meanBias.toFixed(2)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 col-span-2 sm:col-span-1">
          <div className="text-[11px] text-slate-500">Spearman ρ</div>
          <div className="text-lg font-mono font-bold text-indigo-700 mt-0.5">
            {result.logSMetrics.spearmanRho.toFixed(2)}
          </div>
        </div>
      </div>

      {/* Main Split: CSV Input + Pred vs Obs Scatter Plot */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Batch CSV Editor (5 cols) */}
        <div className="lg:col-span-5 space-y-2">
          <label
            htmlFor="wetlab-batch-csv-input"
            className="block text-xs font-semibold text-slate-700"
          >
            {isEn
              ? 'CRO Wet-Lab Batch Table (CSV / TSV)'
              : 'CRO 湿实验回传表（支持直接粘贴 Excel/CSV 行）'}
          </label>
          <textarea
            id="wetlab-batch-csv-input"
            data-testid="wetlab-batch-csv-input"
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            rows={8}
            spellCheck={false}
            className="w-full rounded-lg border border-slate-300 bg-slate-50 p-3 font-mono text-[11px] text-slate-800 focus:bg-white focus:border-emerald-500 focus:outline-none leading-relaxed"
          />
          <p className="text-[11px] text-slate-500">
            {isEn ? result.summaryEn : result.summaryZh}
          </p>
        </div>

        {/* Right: Pred vs Obs SVG Scatter Plot (7 cols) */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-slate-50/40 p-3.5">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-semibold text-slate-800">
              {isEn
                ? 'Predicted vs. Observed ESOL LogS Parity Plot (±0.5 log band)'
                : 'ESOL 水溶性预测值 vs 实测值（Pred vs Obs ±0.5 置信带）'}
            </span>
            <span className="text-[11px] font-mono text-slate-500">
              y = {result.logSMetrics.slope.toFixed(2)}x{' '}
              {result.logSMetrics.intercept >= 0 ? '+' : ''}
              {result.logSMetrics.intercept.toFixed(2)}
            </span>
          </div>

          <div className="overflow-x-auto">
            <svg
              data-testid="wetlab-pred-obs-svg"
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="w-full h-auto min-w-[300px]"
              role="img"
              aria-label="Predicted vs Observed Wet-Lab Parity Plot"
            >
              {/* Grid */}
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const v = domain.min + t * (domain.max - domain.min);
                const x = mapX(v);
                const y = mapY(v);
                return (
                  <g key={t}>
                    <line x1={x} y1={padT} x2={x} y2={padT + plotH} stroke="#e2e8f0" strokeDasharray="3 3" />
                    <line x1={padL} y1={y} x2={padL + plotW} y2={y} stroke="#e2e8f0" strokeDasharray="3 3" />
                    <text x={x} y={padT + plotH + 14} textAnchor="middle" fontSize="9.5" fill="#64748b">
                      {v.toFixed(1)}
                    </text>
                    <text x={padL - 7} y={y + 3} textAnchor="end" fontSize="9.5" fill="#64748b">
                      {v.toFixed(1)}
                    </text>
                  </g>
                );
              })}

              {/* ±0.5 log confidence band along y = x */}
              <polygon
                points={`${mapX(domain.min)},${mapY(Math.min(domain.max, domain.min + 0.5))} ${mapX(Math.max(domain.min, domain.max - 0.5))},${mapY(domain.max)} ${mapX(domain.max)},${mapY(domain.max)} ${mapX(domain.max)},${mapY(Math.max(domain.min, domain.max - 0.5))} ${mapX(Math.min(domain.max, domain.min + 0.5))},${mapY(domain.min)} ${mapX(domain.min)},${mapY(domain.min)}`}
                fill="#10b981"
                fillOpacity="0.09"
              />

              {/* Identity line y = x */}
              <line
                x1={mapX(domain.min)}
                y1={mapY(domain.min)}
                x2={mapX(domain.max)}
                y2={mapY(domain.max)}
                stroke="#0f766e"
                strokeWidth="1.5"
                strokeDasharray="4 3"
              />

              {/* Plot border */}
              <rect
                x={padL}
                y={padT}
                width={plotW}
                height={plotH}
                fill="none"
                stroke="#cbd5e1"
              />

              {/* Data points */}
              {pairedLogSPoints.map((pt) => {
                const cx = mapX(pt.predictedLogS!);
                const cy = mapY(pt.measuredLogS!);
                const residual = Math.abs(pt.measuredLogS! - pt.predictedLogS!);
                const color = residual <= 0.5 ? '#059669' : residual <= 1.0 ? '#d97706' : '#dc2626';
                const flipLeft = cx > padL + plotW - 105;
                return (
                  <g key={`${pt.rowIndex}-${pt.name}`}>
                    <line
                      x1={cx}
                      y1={mapY(pt.predictedLogS!)}
                      x2={cx}
                      y2={cy}
                      stroke={color}
                      strokeOpacity="0.45"
                      strokeDasharray="2 2"
                    />
                    <circle
                      cx={cx}
                      cy={cy}
                      r={5.5}
                      fill={color}
                      stroke="#ffffff"
                      strokeWidth="1.5"
                    />
                    <text
                      x={flipLeft ? cx - 8 : cx + 8}
                      y={cy + 3}
                      textAnchor={flipLeft ? 'end' : 'start'}
                      fontSize="9.5"
                      fontWeight="600"
                      fill="#1e293b"
                    >
                      {pt.name.slice(0, 14)}
                    </text>
                  </g>
                );
              })}

              {/* Axis captions */}
              <text
                x={padL + plotW / 2}
                y={svgH - 6}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="600"
                fill="#334155"
              >
                {isEn ? 'Predicted ESOL LogS' : '模型预测 ESOL LogS'}
              </text>
              <text
                x={14}
                y={padT + plotH / 2}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="600"
                fill="#334155"
                transform={`rotate(-90 14 ${padT + plotH / 2})`}
              >
                {isEn ? 'Observed Wet-Lab LogS' : '湿实验实测 LogS'}
              </text>
            </svg>
          </div>
        </div>
      </div>

      {/* Before vs After Recalibrated Pool Ranking Table */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-slate-800">
            {isEn
              ? 'Full-Pool Bias-Calibrated Re-Ranking Preview (Measured + Unmeasured Candidates)'
              : '全池偏置重校准排序预览（覆盖实测分子与未测分子）'}
          </h3>
          <span className="text-[11px] font-mono text-slate-500">
            Top {Math.min(8, result.calibratedCandidates.length)} / {result.calibratedCandidates.length}
          </span>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table
            data-testid="wetlab-calibrated-table"
            className="w-full text-left border-collapse text-xs"
          >
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-600">
                <th className="py-2 px-3 font-semibold">{isEn ? 'Cal. Rank' : '校准排名'}</th>
                <th className="py-2 px-3 font-semibold">{isEn ? 'Candidate' : '候选分子'}</th>
                <th className="py-2 px-3 font-semibold">{isEn ? 'Source' : '数据来源'}</th>
                <th className="py-2 px-3 font-semibold">{isEn ? 'LogS (Pred → Cal)' : 'LogS (预测 → 校准)'}</th>
                <th className="py-2 px-3 font-semibold">{isEn ? 'IC50 (nM)' : '实测 IC50'}</th>
                <th className="py-2 px-3 font-semibold">{isEn ? 'Score (Before → After)' : '综合分变化'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {result.calibratedCandidates.slice(0, 8).map((row) => (
                <tr key={row.moleculeId} className="hover:bg-slate-50/70">
                  <td className="py-2 px-3 font-mono font-semibold text-slate-900">
                    <span className="inline-flex items-center gap-1">
                      #{row.calibratedRank}
                      {row.rankDelta > 0 && (
                        <span className="inline-flex items-center text-[10px] text-emerald-700 font-semibold">
                          <ArrowUp className="w-3 h-3" />
                          {row.rankDelta}
                        </span>
                      )}
                      {row.rankDelta < 0 && (
                        <span className="inline-flex items-center text-[10px] text-rose-600 font-semibold">
                          <ArrowDown className="w-3 h-3" />
                          {Math.abs(row.rankDelta)}
                        </span>
                      )}
                    </span>
                  </td>
                  <td className="py-2 px-3 font-medium text-slate-900 max-w-[200px] truncate">
                    {row.name}
                  </td>
                  <td className="py-2 px-3">
                    {row.hasExperimentalData ? (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-[10px] font-semibold text-emerald-800">
                        {isEn ? 'Wet-Lab' : '湿实验实测'}
                      </span>
                    ) : (
                      <span className="px-1.5 py-0.5 rounded bg-blue-50 border border-blue-200 text-[10px] font-medium text-blue-700">
                        {isEn ? 'Bias-Calibrated' : '残差外推校准'}
                      </span>
                    )}
                  </td>
                  <td className="py-2 px-3 font-mono text-slate-700">
                    {row.originalLogS.toFixed(2)} →{' '}
                    <span className="font-semibold text-emerald-800">
                      {row.calibratedLogS.toFixed(2)}
                    </span>
                  </td>
                  <td className="py-2 px-3 font-mono text-slate-600">
                    {row.measuredIc50Nm !== undefined ? `${row.measuredIc50Nm} nM` : '—'}
                  </td>
                  <td className="py-2 px-3 font-mono">
                    <span className="text-slate-500">{row.originalScore.toFixed(1)}</span> →{' '}
                    <span className="font-semibold text-slate-900">
                      {row.calibratedScore.toFixed(1)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
