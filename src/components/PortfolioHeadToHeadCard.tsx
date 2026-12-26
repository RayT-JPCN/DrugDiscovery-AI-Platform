import React, { useMemo, useState } from 'react';
import { Award, CheckSquare, Download, Layers, Square, TrendingUp } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import type { SavedResearchRun } from '../scientific/historyService';
import type { ResearchProjectRun } from '../scientific/types';
import {
  buildPortfolioComparisonCsv,
  buildPortfolioHeadToHeadMatrix,
  type PortfolioProgramRow,
} from '../scientific/v130PortfolioElnEngine';
import { buildStandardizedExportFilename } from '../scientific/v129ReliabilityEngine';

interface PortfolioHeadToHeadCardProps {
  savedRuns: SavedResearchRun[];
  currentRun?: ResearchProjectRun;
}

export const PortfolioHeadToHeadCard: React.FC<PortfolioHeadToHeadCardProps> = ({
  savedRuns,
  currentRun,
}) => {
  const { locale } = useI18n();
  const isEn = locale === 'en';

  const allPrograms = useMemo(
    () => buildPortfolioHeadToHeadMatrix(savedRuns, currentRun),
    [savedRuns, currentRun]
  );

  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    allPrograms.slice(0, 3).map((p) => p.programId)
  );
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const effectiveSelectedIds = useMemo(() => {
    const valid = selectedIds.filter((id) => allPrograms.some((p) => p.programId === id));
    if (valid.length >= 2) return valid.slice(0, 4);
    return allPrograms.slice(0, Math.min(3, allPrograms.length)).map((p) => p.programId);
  }, [selectedIds, allPrograms]);

  const comparedRows: PortfolioProgramRow[] = useMemo(
    () => allPrograms.filter((p) => effectiveSelectedIds.includes(p.programId)),
    [allPrograms, effectiveSelectedIds]
  );

  const topWinner = comparedRows[0] ?? null;

  const toggleProgram = (programId: string) => {
    setSelectedIds((prev) => {
      const base = prev.length > 0 ? prev : effectiveSelectedIds;
      if (base.includes(programId)) {
        if (base.length <= 2) return base; // keep at least 2 compared
        return base.filter((id) => id !== programId);
      }
      if (base.length >= 4) {
        return [...base.slice(1), programId];
      }
      return [...base, programId];
    });
  };

  const handleExportCsv = () => {
    const csv = buildPortfolioComparisonCsv(comparedRows);
    const filename = buildStandardizedExportFilename('Portfolio', 'HeadToHead_Matrix', 'csv');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setExportNotice(
      isEn ? `Exported ${filename}` : `已导出管线对比表 ${filename}`
    );
    window.setTimeout(() => setExportNotice(null), 3500);
  };

  if (allPrograms.length === 0) return null;

  return (
    <section
      data-testid="portfolio-head-to-head-card"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Layers className="w-4 h-4 text-indigo-700 shrink-0" />
            <h2 className="text-sm font-bold text-slate-900">
              {isEn
                ? 'Cross-Target Portfolio Head-to-Head Matrix'
                : '跨靶点多项目管线对比矩阵（立项优先级比选）'}
            </h2>
            <span className="px-2 py-0.5 text-[10px] font-mono font-semibold bg-indigo-50 text-indigo-800 border border-indigo-200 rounded">
              {comparedRows.length} {isEn ? 'Programs Selected' : '个管线并排比选'}
            </span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            {isEn
              ? 'Select 2–4 active, archived, or benchmark target programs to compare Lead MPO, FTO tier, docking affinity, wet-lab budget/timeline, and Go/No-Go priority side by side.'
              : '勾选 2–4 个当前活跃、历史归档或标杆靶点项目，并排横向比对先导 MPO、对接亲和力、水溶/毒性、FTO 风险与湿实验预算周期，辅助立项资源分配。'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {exportNotice && (
            <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded">
              {exportNotice}
            </span>
          )}
          <button
            type="button"
            data-testid="portfolio-export-csv-btn"
            onClick={handleExportCsv}
            className="h-8 px-3 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isEn ? 'Export Portfolio CSV' : '导出管线对比 CSV'}</span>
          </button>
        </div>
      </div>

      {/* Program Picker Chips (2-4 programs) */}
      <div className="flex flex-wrap items-center gap-2 p-3 rounded-lg bg-slate-50 border border-slate-200">
        <span className="text-[11px] font-semibold text-slate-600 mr-1">
          {isEn ? 'Compare (2–4):' : '选择比选项目（2–4 个）：'}
        </span>
        {allPrograms.slice(0, 8).map((prog) => {
          const checked = effectiveSelectedIds.includes(prog.programId);
          return (
            <button
              key={prog.programId}
              type="button"
              data-testid={`portfolio-toggle-${prog.targetSymbol}`}
              onClick={() => toggleProgram(prog.programId)}
              className={`px-2.5 py-1 text-xs rounded-md border inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                checked
                  ? 'bg-indigo-600 text-white border-indigo-600 font-semibold'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
              }`}
            >
              {checked ? <CheckSquare className="w-3.5 h-3.5" /> : <Square className="w-3.5 h-3.5" />}
              <span>{prog.targetSymbol}</span>
              <span className="text-[10px] opacity-80 font-mono">
                ({prog.sourceLabel === 'LIVE' ? (isEn ? 'LIVE' : '当前') : prog.sourceLabel === 'SAVED' ? (isEn ? 'ARCH' : '归档') : (isEn ? 'REF' : '标杆')})
              </span>
            </button>
          );
        })}
      </div>

      {/* Top Portfolio Priority Callout */}
      {topWinner && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-start gap-2">
            <Award className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-emerald-950">
                {isEn ? 'Top Portfolio Priority: ' : '当前管线优先推进建议：'}
                {topWinner.targetSymbol} · {topWinner.leadName}
              </span>
              <span className="ml-2 font-mono font-bold text-emerald-800">
                ({isEn ? 'Priority' : '立项综合分'} {topWinner.portfolioPriorityScore.toFixed(1)}/100)
              </span>
              <p className="text-emerald-900/90 mt-0.5">
                {isEn ? topWinner.recommendationEn : topWinner.recommendationZh}
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 text-[11px] font-mono font-bold bg-white text-emerald-800 border border-emerald-300 rounded shrink-0 self-start sm:self-center">
            {topWinner.governanceDecision} · {topWinner.estimatedBudgetUsd}
          </span>
        </div>
      )}

      {/* Head-to-Head Matrix Table */}
      <div className="overflow-x-auto border border-slate-200 rounded-lg">
        <table className="w-full min-w-[820px] text-xs text-left">
          <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
            <tr>
              <th className="py-2.5 px-3 font-semibold">{isEn ? 'Target Program' : '靶点项目 / 来源'}</th>
              <th className="py-2.5 px-2.5 font-semibold">{isEn ? 'Lead Candidate' : '头号先导分子'}</th>
              <th className="py-2.5 px-2.5 font-semibold">{isEn ? 'Priority / MPO' : '立项优先分 / MPO'}</th>
              <th className="py-2.5 px-2.5 font-semibold">{isEn ? 'Docking / LogS' : 'Vina ΔG / 均 LogS'}</th>
              <th className="py-2.5 px-2.5 font-semibold">{isEn ? 'Tox21 / FTO' : 'Tox21 / FTO 风险'}</th>
              <th className="py-2.5 px-2.5 font-semibold">{isEn ? 'Wet-Lab Cycle & Budget' : '湿实验周期 / 预算'}</th>
              <th className="py-2.5 px-3 font-semibold">{isEn ? 'Decision Gate' : '立项决议'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {comparedRows.map((row, idx) => (
              <tr
                key={row.programId}
                className={idx === 0 ? 'bg-emerald-50/30 hover:bg-emerald-50/50' : 'hover:bg-slate-50/70'}
              >
                <td className="py-2.5 px-3">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-slate-900">{row.targetSymbol}</span>
                    <span
                      className={`px-1.5 py-0.5 text-[10px] font-mono rounded border ${
                        row.sourceLabel === 'LIVE'
                          ? 'bg-sky-50 text-sky-800 border-sky-200'
                          : row.sourceLabel === 'SAVED'
                            ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                            : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {row.sourceLabel}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5 truncate max-w-[190px]">
                    {row.indication}
                  </div>
                </td>
                <td className="py-2.5 px-2.5 font-semibold text-slate-800">
                  <div>{row.leadName}</div>
                  <div className="text-[11px] font-normal text-slate-500">
                    {row.candidateCount} {isEn ? 'candidates' : '个候选'}
                  </div>
                </td>
                <td className="py-2.5 px-2.5 font-mono">
                  <div className="inline-flex items-center gap-1 font-bold text-slate-900">
                    <TrendingUp className="w-3 h-3 text-emerald-600" />
                    <span>{row.portfolioPriorityScore.toFixed(1)}</span>
                  </div>
                  <div className="text-[11px] text-slate-500">MPO {row.leadScore.toFixed(1)}</div>
                </td>
                <td className="py-2.5 px-2.5 font-mono text-slate-700">
                  <div>{row.bestDockingKcal.toFixed(2)} kcal/mol</div>
                  <div className="text-[11px] text-slate-500">LogS {row.meanLogS.toFixed(2)}</div>
                </td>
                <td className="py-2.5 px-2.5">
                  <div className="font-mono text-slate-800">Tox {row.meanToxPct}%</div>
                  <span
                    className={`inline-block mt-0.5 px-1.5 py-0.5 text-[10px] font-mono font-semibold rounded border ${
                      row.ftoRiskTier === 'LOW'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : row.ftoRiskTier === 'MODERATE'
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-rose-50 text-rose-800 border-rose-200'
                    }`}
                  >
                    FTO {row.ftoRiskTier}
                  </span>
                </td>
                <td className="py-2.5 px-2.5 text-slate-700">
                  <div className="font-mono font-semibold">
                    ~{row.estimatedWetLabWeeks} {isEn ? 'wks' : '周'}
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono">{row.estimatedBudgetUsd}</div>
                </td>
                <td className="py-2.5 px-3">
                  <span
                    className={`px-2 py-0.5 text-[10px] font-mono font-bold rounded border ${
                      row.governanceDecision === 'GO'
                        ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                        : row.governanceDecision === 'KILL'
                          ? 'bg-rose-100 text-rose-900 border-rose-300'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}
                  >
                    {row.governanceDecision}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};
