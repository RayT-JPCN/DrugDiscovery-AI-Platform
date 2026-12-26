import React, { useEffect, useMemo, useState } from 'react';
import { Flame, FlaskConical, Grid3X3, Plus, Sparkles } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import type { CandidateEvaluation } from '../scientific/types';
import {
  analyzeMmpActivityCliffsAndSar,
  loadStoredWetLabTags,
  mergeStoredWetLabTags,
  type WetLabAssayRecord,
} from '../scientific/v135Engine';

interface MmpActivityCliffSarCardProps {
  evaluations: CandidateEvaluation[];
  activeMoleculeId: string;
  onSelectCandidate?: (moleculeId: string) => void;
}

export const MmpActivityCliffSarCard: React.FC<MmpActivityCliffSarCardProps> = ({
  evaluations,
  activeMoleculeId,
  onSelectCandidate,
}) => {
  const { locale } = useI18n();
  const isEn = locale === 'en';
  const [wetLabRecords, setWetLabRecords] = useState<WetLabAssayRecord[]>(() =>
    loadStoredWetLabTags()
  );
  const [selectedMolForAssay, setSelectedMolForAssay] = useState<string>(
    activeMoleculeId || evaluations[0]?.moleculeId || ''
  );
  const [ic50Input, setIc50Input] = useState<string>('24');
  const [saveBanner, setSaveBanner] = useState<string | null>(null);

  useEffect(() => {
    setWetLabRecords(loadStoredWetLabTags());
  }, [evaluations.length]);

  useEffect(() => {
    if (activeMoleculeId) setSelectedMolForAssay(activeMoleculeId);
  }, [activeMoleculeId]);

  const report = useMemo(
    () => analyzeMmpActivityCliffsAndSar(evaluations, wetLabRecords),
    [evaluations, wetLabRecords]
  );

  const handleSaveWetLabPoint = (e: React.FormEvent) => {
    e.preventDefault();
    const targetEv =
      evaluations.find((ev) => ev.moleculeId === selectedMolForAssay) ?? evaluations[0];
    const ic50 = Number(ic50Input);
    if (!targetEv || !Number.isFinite(ic50) || ic50 <= 0) return;

    const merged = mergeStoredWetLabTags([
      {
        moleculeName: targetEv.name,
        smiles: targetEv.smiles,
        measuredIc50Nm: ic50,
        source: 'manual',
        updatedAtIso: new Date().toISOString(),
      },
    ]);
    setWetLabRecords(merged);
    setSaveBanner(
      isEn
        ? `Saved wet-lab IC50 = ${ic50} nM for ${targetEv.name}; SAR matrix & residuals recalibrated.`
        : `已写入 ${targetEv.name} 湿实验实测 IC50 = ${ic50} nM，MMP 活性悬崖与残差校准已同步刷新。`
    );
  };

  const cellLookup = useMemo(() => {
    const map = new Map<string, (typeof report.matrixCells)[number]>();
    for (const c of report.matrixCells) {
      map.set(`${c.r1}|||${c.r2}`, c);
    }
    return map;
  }, [report.matrixCells]);

  // SVG Scatter geometry (Predicted vs Observed pIC50)
  const svgW = 340;
  const svgH = 210;
  const padL = 36;
  const padR = 14;
  const padT = 14;
  const padB = 28;
  const minVal = 4.5;
  const maxVal = 9.5;
  const toX = (v: number) =>
    padL + ((Math.max(minVal, Math.min(maxVal, v)) - minVal) / (maxVal - minVal)) * (svgW - padL - padR);
  const toY = (v: number) =>
    svgH -
    padB -
    ((Math.max(minVal, Math.min(maxVal, v)) - minVal) / (maxVal - minVal)) * (svgH - padT - padB);

  return (
    <section
      data-testid="mmp-sar-matrix-card"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-5 shadow-xs"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Grid3X3 className="w-4 h-4 text-indigo-700" />
            <h2 className="text-sm font-bold text-slate-900">
              {isEn
                ? 'Wet-Lab Closed-Loop MMP Activity Cliffs & R-Group SAR Matrix'
                : '湿实验闭环：配对分子对（MMP）活性悬崖与 R 基团构效矩阵'}
            </h2>
            <span className="rounded bg-indigo-50 border border-indigo-200 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-indigo-800">
              {report.cliffCount} {isEn ? 'Activity Cliffs' : '处活性悬崖'}
            </span>
            <span className="rounded bg-emerald-50 border border-emerald-200 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-emerald-800">
              {report.wetLabMatchedCount} {isEn ? 'Wet-Lab Anchors' : '条湿实验实测锚点'}
            </span>
          </div>
          <p className="text-xs text-slate-600">
            {isEn
              ? 'Automatically pairs structural analogs, flags sharp ΔpIC50 / ΔLogS activity cliffs, maps R1 × R2 substituent potency, and calibrates predicted vs. wet-lab residuals.'
              : '自动配对结构近似分子对（MMP），识别微小改构引发活性/溶解度剧变的活性悬崖，并联动 SDF 导入或手录的实测 IC50 生成 R1×R2 构效热力图与残差校准散点图。'}
          </p>
        </div>

        {/* Quick Wet-Lab IC50 Injection Bar */}
        <form onSubmit={handleSaveWetLabPoint} className="flex flex-wrap items-center gap-2">
          <select
            aria-label={isEn ? 'Select candidate for wet-lab IC50' : '选择录入湿实验 IC50 的分子'}
            data-testid="wetlab-mol-select"
            value={selectedMolForAssay}
            onChange={(e) => setSelectedMolForAssay(e.target.value)}
            className="h-8 px-2 text-xs bg-white border border-slate-300 rounded-md text-slate-800 max-w-[180px]"
          >
            {evaluations.map((ev) => (
              <option key={ev.moleculeId} value={ev.moleculeId}>
                {ev.name}
              </option>
            ))}
          </select>
          <div className="inline-flex items-center border border-slate-300 rounded-md bg-white overflow-hidden h-8">
            <span className="px-2 text-[11px] font-mono text-slate-500 bg-slate-50 border-r border-slate-200 h-full inline-flex items-center">
              IC50 (nM)
            </span>
            <input
              type="number"
              min={0.1}
              max={1000000}
              step="any"
              data-testid="wetlab-ic50-input"
              value={ic50Input}
              onChange={(e) => setIc50Input(e.target.value)}
              className="w-20 px-2 text-xs font-mono text-slate-900 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            data-testid="wetlab-save-btn"
            className="h-8 px-3 rounded-md bg-indigo-700 hover:bg-indigo-800 text-xs font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isEn ? 'Log IC50' : '写入实测校准'}</span>
          </button>
        </form>
      </div>

      {saveBanner && (
        <div
          data-testid="wetlab-save-banner"
          className="text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-md px-3 py-2 flex items-center gap-1.5"
        >
          <FlaskConical className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
          <span>{saveBanner}</span>
        </div>
      )}

      {/* Top Row: R-Group SAR Matrix Heatmap + Residual Calibration Scatter */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* R1 x R2 Matrix */}
        <div className="lg:col-span-7 space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-slate-900">
              {isEn ? 'R1 × R2 Substituent SAR Heatmap (pIC50 / LogS)' : 'R1 × R2 取代基构效矩阵热力图（pIC50 / LogS）'}
            </h3>
            <span className="text-[11px] font-mono text-slate-500">
              {report.r1Labels.length} R1 × {report.r2Labels.length} R2
            </span>
          </div>
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-2 px-2.5 font-semibold">R1 \ R2</th>
                  {report.r2Labels.map((r2) => (
                    <th key={r2} className="py-2 px-2.5 font-mono font-semibold text-center">
                      {r2}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.r1Labels.map((r1) => (
                  <tr key={r1}>
                    <td className="py-2 px-2.5 font-mono font-semibold text-slate-800 bg-slate-50/70 whitespace-nowrap">
                      {r1}
                    </td>
                    {report.r2Labels.map((r2) => {
                      const cell = cellLookup.get(`${r1}|||${r2}`);
                      if (!cell) {
                        return (
                          <td
                            key={r2}
                            className="py-2 px-2 text-center text-slate-300 font-mono bg-white"
                          >
                            —
                          </td>
                        );
                      }
                      const tone =
                        cell.avgPic50 >= 7.2
                          ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                          : cell.avgPic50 >= 6.4
                            ? 'bg-sky-50 text-sky-900 border-sky-200'
                            : 'bg-amber-50 text-amber-900 border-amber-200';
                      return (
                        <td key={r2} className="p-1.5 text-center">
                          <div className={`rounded border px-2 py-1.5 ${tone}`}>
                            <div className="font-mono font-bold text-xs tabular-nums">
                              pIC50 {cell.avgPic50.toFixed(2)}
                              {cell.hasWetLab ? ' ★' : ''}
                            </div>
                            <div className="text-[10px] font-mono opacity-80">
                              LogS {cell.avgLogS.toFixed(1)} · n={cell.count}
                            </div>
                            <div className="text-[10px] truncate max-w-[120px] mx-auto opacity-75">
                              {cell.bestCandidateName.split('(')[0].trim()}
                            </div>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Residual Calibration Scatter SVG */}
        <div className="lg:col-span-5 bg-slate-50/70 border border-slate-200 rounded-lg p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-slate-900">
              {isEn ? 'Predicted vs. Observed pIC50 Calibration' : '实测 vs 预测 pIC50 残差校准图'}
            </h3>
            <span
              data-testid="sar-calibration-metrics"
              className="text-[10.5px] font-mono text-slate-600"
            >
              MAE {report.maePic50} · RMSE {report.rmsePic50} · r={report.pearsonR}
            </span>
          </div>

          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full h-auto bg-white border border-slate-200 rounded"
            role="img"
            aria-label={isEn ? 'Predicted vs Observed pIC50 Scatter Plot' : '实测与预测 pIC50 散点校准图'}
          >
            {/* ±0.5 log tolerance band */}
            <polygon
              points={`${toX(5.0)},${toY(4.5)} ${toX(9.5)},${toY(9.0)} ${toX(9.0)},${toY(9.5)} ${toX(4.5)},${toY(5.0)}`}
              fill="#ecfdf5"
              opacity={0.9}
            />
            {/* Grid ticks */}
            {[5, 6, 7, 8, 9].map((tick) => (
              <g key={tick}>
                <line
                  x1={padL}
                  y1={toY(tick)}
                  x2={svgW - padR}
                  y2={toY(tick)}
                  stroke="#f1f5f9"
                  strokeWidth={1}
                />
                <line
                  x1={toX(tick)}
                  y1={padT}
                  x2={toX(tick)}
                  y2={svgH - padB}
                  stroke="#f1f5f9"
                  strokeWidth={1}
                />
                <text
                  x={padL - 6}
                  y={toY(tick) + 3}
                  textAnchor="end"
                  fontSize="9"
                  fill="#64748b"
                  fontFamily="monospace"
                >
                  {tick}
                </text>
                <text
                  x={toX(tick)}
                  y={svgH - padB + 12}
                  textAnchor="middle"
                  fontSize="9"
                  fill="#64748b"
                  fontFamily="monospace"
                >
                  {tick}
                </text>
              </g>
            ))}
            {/* y = x ideal line */}
            <line
              x1={toX(minVal)}
              y1={toY(minVal)}
              x2={toX(maxVal)}
              y2={toY(maxVal)}
              stroke="#10b981"
              strokeWidth={1.2}
              strokeDasharray="4 3"
            />
            {/* Scatter points */}
            {report.calibrationPoints.map((pt) => {
              const cx = toX(pt.predictedPic50);
              const cy = toY(pt.observedPic50);
              const isWet = pt.source === 'wetlab';
              return (
                <g key={pt.moleculeId}>
                  <line
                    x1={cx}
                    y1={toY(pt.predictedPic50)}
                    x2={cx}
                    y2={cy}
                    stroke={isWet ? '#4f46e5' : '#94a3b8'}
                    strokeWidth={1}
                    strokeDasharray="2 2"
                  />
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isWet ? 5.2 : 4}
                    fill={isWet ? '#4f46e5' : '#0284c7'}
                    stroke="#ffffff"
                    strokeWidth={1.5}
                  />
                  <title>
                    {`${pt.name}: Pred ${pt.predictedPic50} vs Obs ${pt.observedPic50} (Δ ${pt.residualPic50})`}
                  </title>
                </g>
              );
            })}
            <text
              x={(padL + svgW - padR) / 2}
              y={svgH - 4}
              textAnchor="middle"
              fontSize="9"
              fill="#475569"
            >
              {isEn ? 'Predicted pIC50' : '计算预测 pIC50'}
            </text>
          </svg>
          <div className="flex items-center justify-between text-[10.5px] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 inline-block" />
              {isEn ? 'Wet-Lab IC50 Anchor' : '湿实验实测锚点'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-600 inline-block" />
              {isEn ? 'Predicted Baseline' : '计算基线参考点'}
            </span>
          </div>
        </div>
      </div>

      {/* Bottom: Matched Molecular Pair Activity Cliff Leaderboard */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-rose-600" />
            <span>
              {isEn
                ? 'Matched Molecular Pair (MMP) Activity Cliff Ranking'
                : '配对分子对（MMP）活性悬崖排行榜（按结构微调收益降序）'}
            </span>
          </h3>
          <span className="text-[11px] text-slate-500">
            {isEn ? 'Click any candidate to inspect' : '点击分子名称可切换上方详情'}
          </span>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500">
                <th className="py-2 px-3">{isEn ? 'Matched Pair (A → B)' : '配对分子对（A → B）'}</th>
                <th className="py-2 px-3">{isEn ? 'R-Group Delta' : '取代基结构差异'}</th>
                <th className="py-2 px-2 text-right">Tanimoto</th>
                <th className="py-2 px-2 text-right">ΔpIC50</th>
                <th className="py-2 px-2 text-right">ΔLogS</th>
                <th className="py-2 px-2 text-right">ΔMPO</th>
                <th className="py-2 px-3 text-right">{isEn ? 'Cliff Flag' : '活性悬崖判级'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {report.pairs.slice(0, 6).map((pair) => (
                <tr key={pair.id} className="hover:bg-slate-50">
                  <td className="py-2 px-3">
                    <div className="flex flex-wrap items-center gap-1 text-[11.5px]">
                      <button
                        type="button"
                        onClick={() => onSelectCandidate?.(pair.molAId)}
                        className="font-semibold text-slate-800 hover:text-blue-700 hover:underline cursor-pointer"
                      >
                        {pair.molAName.split('(')[0].trim()}
                      </button>
                      <span className="text-slate-400">→</span>
                      <button
                        type="button"
                        onClick={() => onSelectCandidate?.(pair.molBId)}
                        className="font-semibold text-slate-800 hover:text-blue-700 hover:underline cursor-pointer"
                      >
                        {pair.molBName.split('(')[0].trim()}
                      </button>
                    </div>
                  </td>
                  <td className="py-2 px-3 font-mono text-[11px] text-slate-600">
                    {pair.transformationLabel}
                  </td>
                  <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-700">
                    {pair.tanimoto.toFixed(2)}
                  </td>
                  <td
                    className={`py-2 px-2 text-right font-mono font-bold tabular-nums ${
                      pair.deltaPic50 >= 0.4
                        ? 'text-emerald-700'
                        : pair.deltaPic50 <= -0.4
                          ? 'text-rose-700'
                          : 'text-slate-600'
                    }`}
                  >
                    {pair.deltaPic50 > 0 ? `+${pair.deltaPic50.toFixed(2)}` : pair.deltaPic50.toFixed(2)}
                  </td>
                  <td
                    className={`py-2 px-2 text-right font-mono tabular-nums ${
                      pair.deltaLogS >= 0.5
                        ? 'text-emerald-700'
                        : pair.deltaLogS <= -0.5
                          ? 'text-rose-700'
                          : 'text-slate-600'
                    }`}
                  >
                    {pair.deltaLogS > 0 ? `+${pair.deltaLogS.toFixed(2)}` : pair.deltaLogS.toFixed(2)}
                  </td>
                  <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-700">
                    {pair.deltaMpo > 0 ? `+${pair.deltaMpo.toFixed(1)}` : pair.deltaMpo.toFixed(1)}
                  </td>
                  <td className="py-2 px-3 text-right">
                    {pair.isActivityCliff ? (
                      <span className="inline-flex items-center gap-1 rounded bg-rose-50 border border-rose-200 px-2 py-0.5 text-[10.5px] font-semibold text-rose-800">
                        <Sparkles className="w-3 h-3" />
                        {isEn ? `CLIFF (${pair.cliffScore})` : `活性悬崖 · ${pair.cliffScore}`}
                      </span>
                    ) : (
                      <span className="inline-flex rounded bg-slate-100 px-2 py-0.5 text-[10.5px] font-mono text-slate-600">
                        {isEn ? 'Smooth SAR' : '平滑构效'}
                      </span>
                    )}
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
