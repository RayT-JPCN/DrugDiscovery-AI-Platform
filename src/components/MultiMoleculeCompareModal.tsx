import React, { useEffect, useMemo } from 'react';
import { Columns3, FileSpreadsheet, X } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { localizeCandidateName } from '../i18n/localizedDatasets';
import { analyzeMolecule } from '../scientific/smiles';
import { buildMultiMoleculeRadarBundle } from '../scientific/candidateFilterEngine';
import { downloadResearchDossierXlsx } from '../scientific/xlsxExport';
import type { CandidateEvaluation, ProteinTarget, ResearchProjectRun } from '../scientific/types';
import { Molecule2DViewer } from './Molecule2DViewer';

interface MultiMoleculeCompareModalProps {
  isOpen: boolean;
  onClose: () => void;
  evaluations: CandidateEvaluation[];
  target: ProteinTarget;
  currentRun: ResearchProjectRun;
  researchGoal: string;
}

export const MultiMoleculeCompareModal: React.FC<MultiMoleculeCompareModalProps> = ({
  isOpen,
  onClose,
  evaluations,
  target,
  currentRun,
  researchGoal,
}) => {
  const { locale } = useI18n();
  const isEn = locale === 'en';

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const compared = useMemo(() => evaluations.slice(0, 5), [evaluations]);
  const radar = useMemo(() => buildMultiMoleculeRadarBundle(compared), [compared]);

  if (!isOpen || compared.length === 0) return null;

  const hasGckKinetics = compared.some((e) => Boolean(e.mechanismProfile?.gckKinetics));

  const handleExportCompareXlsx = () => {
    downloadResearchDossierXlsx({
      run: {
        ...currentRun,
        evaluations: compared,
      },
      researchGoal: `${researchGoal} [Side-by-Side Comparison: ${compared.length} molecules]`,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Multi-Molecule Comparison Matrix' : '多分子横向雷达对比矩阵'}
      data-testid="multi-molecule-compare-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      <div className="w-full max-w-6xl bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="bg-slate-900 text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Columns3 className="w-4 h-4 text-sky-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm font-bold truncate">
                {isEn
                  ? `Side-by-Side Candidate Comparison (${compared.length} Molecules · ${target.symbol})`
                  : `多分子横向雷达对比与指标矩阵（已选 ${compared.length} 个分子 · ${target.symbol}）`}
              </h2>
              <p className="text-[11px] text-slate-300 truncate">
                {isEn
                  ? 'Overlay 5-axis MPO / Target MoA / ESOL / Tox21 / QED profiles and export directly to Excel.'
                  : '同步叠加 MPO 综合分、靶点机制 MoA、水溶性、毒理安全与类药性雷达图，绿色高亮单项最优分子。'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="multi-compare-export-xlsx-btn"
              onClick={handleExportCompareXlsx}
              className="h-8 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-100 bg-emerald-800 hover:bg-emerald-700 border border-emerald-600 rounded-md cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>{isEn ? 'Export Compare (.xlsx)' : '导出对比表 (.xlsx)'}</span>
            </button>
            <button
              type="button"
              data-testid="multi-compare-close-btn"
              onClick={onClose}
              aria-label="Close"
              className="h-8 w-8 inline-flex items-center justify-center rounded-md bg-slate-800 hover:bg-rose-700 text-slate-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Top Split: Multi-Series SVG Radar + 2D Structure Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Overlaid Radar */}
            <div className="lg:col-span-4 bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
              <h3 className="text-xs font-bold text-slate-900">
                {isEn ? '5-Axis Multi-Molecule Radar' : '五维综合能力叠加雷达图'}
              </h3>
              <svg
                data-testid="multi-compare-radar-svg"
                viewBox="0 0 300 256"
                className="w-full h-[230px]"
                role="img"
                aria-label="Multi-Molecule Radar Chart"
              >
                {[25, 50, 75, 100].map((pct) => {
                  const pts = radar.axes
                    .map((_, idx) => {
                      const a = (Math.PI * 2 * idx) / radar.axes.length - Math.PI / 2;
                      const r = (pct / 100) * 86;
                      return `${(150 + Math.cos(a) * r).toFixed(1)},${(128 + Math.sin(a) * r).toFixed(1)}`;
                    })
                    .join(' ');
                  return (
                    <polygon
                      key={pct}
                      points={pts}
                      fill="none"
                      stroke="#cbd5e1"
                      strokeWidth={pct === 100 ? 1.2 : 0.7}
                    />
                  );
                })}
                {radar.axes.map((axis, idx) => {
                  const a = (Math.PI * 2 * idx) / radar.axes.length - Math.PI / 2;
                  const x2 = 150 + Math.cos(a) * 86;
                  const y2 = 128 + Math.sin(a) * 86;
                  const lx = 150 + Math.cos(a) * 108;
                  const ly = 128 + Math.sin(a) * 105;
                  return (
                    <g key={axis.key}>
                      <line x1={150} y1={128} x2={x2} y2={y2} stroke="#cbd5e1" strokeWidth={0.8} />
                      <text
                        x={lx}
                        y={ly}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        className="fill-slate-700 text-[10px] font-medium"
                      >
                        {isEn ? axis.labelEn : axis.labelZh}
                      </text>
                    </g>
                  );
                })}
                {radar.series.map((s) => (
                  <polygon
                    key={s.moleculeId}
                    points={s.polygonPoints}
                    fill={`${s.color}24`}
                    stroke={s.color}
                    strokeWidth={2}
                  />
                ))}
              </svg>

              {/* Color Legend */}
              <div className="space-y-1.5 pt-1 border-t border-slate-200">
                {radar.series.map((s) => (
                  <div key={s.moleculeId} className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: s.color }}
                      />
                      <span className="font-medium text-slate-800 truncate">
                        {localizeCandidateName(s.moleculeId, s.name, locale)}
                      </span>
                    </span>
                    <span className="font-mono text-slate-500 shrink-0">MPO {s.scores[0]}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* 2D Structure Grid */}
            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {compared.map((ev, idx) => {
                const parsed = analyzeMolecule(ev.smiles);
                const seriesColor = radar.series[idx]?.color ?? '#2563EB';
                const displayName = localizeCandidateName(ev.moleculeId, ev.name, locale);
                return (
                  <div
                    key={ev.moleculeId}
                    className="border border-slate-200 rounded-lg p-3 bg-white space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: seriesColor }}
                        />
                        <span className="text-xs font-bold text-slate-900 truncate">
                          #{ev.rank} {displayName}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono font-semibold text-blue-700 shrink-0">
                        {ev.compositeScore.toFixed(1)}
                      </span>
                    </div>
                    <div className="border border-slate-100 rounded bg-slate-50/40 overflow-hidden">
                      {parsed.success ? (
                        <Molecule2DViewer
                          graph={parsed.graph}
                          heightClass="h-[118px]"
                          compact
                          formula={ev.descriptors.formula}
                        />
                      ) : (
                        <div className="h-[118px] flex items-center justify-center text-xs text-slate-400">
                          2D
                        </div>
                      )}
                    </div>
                    <div className="text-[10px] font-mono text-slate-500 truncate">{ev.smiles}</div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Quantitative Comparison Table */}
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-600">
                  <th className="py-2.5 px-3 font-semibold">{isEn ? 'Property / Metric' : '核心评价指标'}</th>
                  {compared.map((ev, idx) => (
                    <th key={ev.moleculeId} className="py-2.5 px-3 text-right font-semibold text-slate-900">
                      <span
                        className="inline-block w-2 h-2 rounded-full mr-1.5"
                        style={{ backgroundColor: radar.series[idx]?.color ?? '#2563EB' }}
                      />
                      {localizeCandidateName(ev.moleculeId, ev.name, locale)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                <tr>
                  <td className="py-2 px-3 font-sans font-medium text-slate-600">
                    {isEn ? 'Composite MPO Score' : '综合优先度评分 (MPO)'}
                  </td>
                  {compared.map((ev) => (
                    <td
                      key={ev.moleculeId}
                      className={`py-2 px-3 text-right ${
                        radar.bestByMetric.mpoId === ev.moleculeId
                          ? 'text-emerald-700 font-bold bg-emerald-50/50'
                          : 'text-slate-800'
                      }`}
                    >
                      {ev.compositeScore.toFixed(1)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2 px-3 font-sans font-medium text-slate-600">
                    {isEn ? `${target.symbol} Mechanism (MoA)` : `${target.symbol} 靶点机制分 (MoA)`}
                  </td>
                  {compared.map((ev) => {
                    const moa = ev.mechanismProfile?.moaScore ?? ev.compositeScore;
                    const verdict = ev.mechanismProfile?.verdict ?? 'MODERATE';
                    return (
                      <td
                        key={ev.moleculeId}
                        className={`py-2 px-3 text-right ${
                          verdict === 'LIABILITY_VETO'
                            ? 'text-rose-700 font-bold bg-rose-50/40'
                            : radar.bestByMetric.moaId === ev.moleculeId
                              ? 'text-emerald-700 font-bold bg-emerald-50/50'
                              : 'text-slate-800'
                        }`}
                      >
                        {moa.toFixed(1)} ({verdict})
                      </td>
                    );
                  })}
                </tr>
                {hasGckKinetics && (
                  <tr>
                    <td className="py-2 px-3 font-sans font-medium text-slate-600">
                      {isEn ? 'GCK 4 mM Basal Fold / Hill n' : 'GCK 4 mM 低糖激活 / Hill n'}
                    </td>
                    {compared.map((ev) => {
                      const k = ev.mechanismProfile?.gckKinetics;
                      return (
                        <td key={ev.moleculeId} className="py-2 px-3 text-right text-slate-800">
                          {k ? `${k.foldOverWtAt4mM.toFixed(2)}× / n=${k.hillN.toFixed(2)}` : '—'}
                        </td>
                      );
                    })}
                  </tr>
                )}
                <tr>
                  <td className="py-2 px-3 font-sans font-medium text-slate-600">ESOL LogS (mol/L)</td>
                  {compared.map((ev) => (
                    <td
                      key={ev.moleculeId}
                      className={`py-2 px-3 text-right ${
                        radar.bestByMetric.logSId === ev.moleculeId
                          ? 'text-emerald-700 font-bold bg-emerald-50/50'
                          : 'text-slate-800'
                      }`}
                    >
                      {ev.esol.logS.toFixed(2)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2 px-3 font-sans font-medium text-slate-600">Tox21 Risk (%)</td>
                  {compared.map((ev) => (
                    <td
                      key={ev.moleculeId}
                      className={`py-2 px-3 text-right ${
                        radar.bestByMetric.lowToxId === ev.moleculeId
                          ? 'text-emerald-700 font-bold bg-emerald-50/50'
                          : ev.tox21.overallRiskScore >= 0.5
                            ? 'text-rose-700'
                            : 'text-slate-800'
                      }`}
                    >
                      {(ev.tox21.overallRiskScore * 100).toFixed(1)}%
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2 px-3 font-sans font-medium text-slate-600">MW (Da) / cLogP / TPSA</td>
                  {compared.map((ev) => (
                    <td key={ev.moleculeId} className="py-2 px-3 text-right text-slate-700">
                      {ev.descriptors.molecularWeight.toFixed(1)} / {ev.descriptors.logP.toFixed(2)} /{' '}
                      {ev.descriptors.tpsa.toFixed(0)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2 px-3 font-sans font-medium text-slate-600">QED / Lipinski Ro5</td>
                  {compared.map((ev) => (
                    <td
                      key={ev.moleculeId}
                      className={`py-2 px-3 text-right ${
                        radar.bestByMetric.qedId === ev.moleculeId
                          ? 'text-emerald-700 font-bold bg-emerald-50/50'
                          : 'text-slate-800'
                      }`}
                    >
                      {ev.descriptors.qedEstimate.toFixed(3)} · {ev.descriptors.lipinski.violations}v
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
