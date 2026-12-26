import React, { useMemo } from 'react';
import { AlertTriangle, ArrowDown, ArrowUp, CheckCircle2, Scale } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { buildRankingConsistencyReport } from '../scientific/v129ReliabilityEngine';
import type { CandidateEvaluation } from '../scientific/types';

interface RankingConsistencyPanelProps {
  evaluations: CandidateEvaluation[];
  targetSymbol: string;
  selectedMoleculeId?: string;
  onSelectMolecule?: (molId: string) => void;
}

export const RankingConsistencyPanel: React.FC<RankingConsistencyPanelProps> = ({
  evaluations,
  targetSymbol,
  selectedMoleculeId,
  onSelectMolecule,
}) => {
  const { locale } = useI18n();
  const isEn = locale === 'en';

  const report = useMemo(
    () => buildRankingConsistencyReport(evaluations, targetSymbol),
    [evaluations, targetSymbol]
  );

  if (report.rows.length === 0) return null;

  return (
    <section
      id="sec-ranking-consistency"
      data-testid="ranking-consistency-panel"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 scroll-mt-20"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Scale className="w-4 h-4 text-indigo-700" />
            <h2 className="text-sm font-bold text-slate-900">
              {isEn
                ? 'Ranking Consistency & Inversion Audit (Pure PhysChem vs MoA vs Clinical Outcome)'
                : '排序一致性与倒挂佐证面板（纯理化排序 / 机制校正排序 / 已知临床结局）'}
            </h2>
            {report.invertedCount > 0 && (
              <span
                data-testid="ranking-inversion-count-badge"
                className="px-2 py-0.5 rounded bg-rose-50 text-rose-800 border border-rose-200 text-[11px] font-semibold"
              >
                {isEn
                  ? `${report.invertedCount} Rank Inversion(s)`
                  : `检出 ${report.invertedCount} 个排序倒挂分子`}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-600">
            {isEn ? report.headlineEn : report.headlineZh}
          </p>
        </div>

        {report.physChemClinicalRho !== null && report.moaClinicalRho !== null && (
          <div className="flex items-center gap-2 shrink-0 text-xs font-mono">
            <span className="px-2.5 py-1 rounded-md bg-slate-100 border border-slate-200 text-slate-700">
              {isEn ? 'PhysChem ρ' : '纯理化一致性 ρ'} = {report.physChemClinicalRho.toFixed(2)}
            </span>
            <span className="text-slate-400">→</span>
            <span className="px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">
              {isEn ? 'MoA-Calibrated ρ' : '机制校正一致性 ρ'} = {report.moaClinicalRho.toFixed(2)}
            </span>
          </div>
        )}
      </div>

      <div className="overflow-x-auto border border-slate-200 rounded-lg">
        <table className="w-full min-w-[840px] text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-600">
              <th className="py-2.5 px-3 font-semibold">
                {isEn ? 'Candidate Molecule' : '候选分子'}
              </th>
              <th className="py-2.5 px-3 font-semibold">
                {isEn ? '1. Pure PhysChem Rank' : '① 纯理化排序'}
              </th>
              <th className="py-2.5 px-3 font-semibold">
                {isEn ? '2. MoA-Calibrated Rank' : '② 机制校正排序'}
              </th>
              <th className="py-2.5 px-3 font-semibold">
                {isEn ? '3. Known Clinical Outcome' : '③ 已知临床结局'}
              </th>
              <th className="py-2.5 px-3 font-semibold">
                {isEn ? 'Inversion Rationale' : '倒挂原因与药化佐证'}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {report.rows.map((row) => {
              const isSelected = selectedMoleculeId === row.moleculeId;
              const rowBg = row.isInverted
                ? row.inversionDirection === 'DEMOTED'
                  ? 'bg-rose-50/40 hover:bg-rose-50/70'
                  : 'bg-emerald-50/35 hover:bg-emerald-50/65'
                : 'hover:bg-slate-50';
              return (
                <tr
                  key={row.moleculeId}
                  data-testid={`consistency-row-${row.moleculeId}`}
                  onClick={() => onSelectMolecule?.(row.moleculeId)}
                  className={`${rowBg} ${isSelected ? 'ring-1 ring-inset ring-blue-400' : ''} transition-colors cursor-pointer`}
                >
                  <td className="py-2.5 px-3">
                    <div className="font-semibold text-slate-900">{row.name}</div>
                    {row.isInverted && (
                      <span
                        className={`mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                          row.inversionDirection === 'DEMOTED'
                            ? 'bg-rose-100 text-rose-800 border-rose-200'
                            : 'bg-emerald-100 text-emerald-800 border-emerald-200'
                        }`}
                      >
                        {row.inversionDirection === 'DEMOTED' ? (
                          <AlertTriangle className="w-2.5 h-2.5" />
                        ) : (
                          <CheckCircle2 className="w-2.5 h-2.5" />
                        )}
                        {row.inversionDirection === 'DEMOTED'
                          ? isEn
                            ? `Inverted Demotion (${row.rankShift})`
                            : `倒挂拦截 (${row.rankShift})`
                          : isEn
                            ? `MoA Promotion (+${row.rankShift})`
                            : `机制纠偏 (+${row.rankShift})`}
                      </span>
                    )}
                  </td>

                  <td className="py-2.5 px-3 font-mono tabular-nums">
                    <span className="font-bold text-slate-700">#{row.purePhysChemRank}</span>
                    <span className="text-slate-500 ml-1.5">({row.purePhysChemScore})</span>
                  </td>

                  <td className="py-2.5 px-3 font-mono tabular-nums">
                    <span className="inline-flex items-center gap-1 font-bold text-slate-900">
                      #{row.moaCalibratedRank}
                      <span className="text-slate-500 font-normal">({row.moaCalibratedScore})</span>
                      {row.rankShift > 0 && (
                        <span className="inline-flex items-center text-emerald-700 text-[11px]">
                          <ArrowUp className="w-3 h-3" />+{row.rankShift}
                        </span>
                      )}
                      {row.rankShift < 0 && (
                        <span className="inline-flex items-center text-rose-700 text-[11px]">
                          <ArrowDown className="w-3 h-3" />
                          {row.rankShift}
                        </span>
                      )}
                    </span>
                  </td>

                  <td className="py-2.5 px-3">
                    {row.clinicalBenchmark ? (
                      <div className="space-y-0.5">
                        <span
                          className={`inline-block px-2 py-0.5 rounded border text-[10px] font-semibold ${
                            row.clinicalBenchmark.outcomeType === 'approved'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : row.clinicalBenchmark.outcomeType === 'phase2_positive'
                                ? 'bg-blue-50 text-blue-800 border-blue-200'
                                : 'bg-rose-50 text-rose-800 border-rose-200'
                          }`}
                        >
                          {isEn
                            ? row.clinicalBenchmark.statusLabelEn
                            : row.clinicalBenchmark.statusLabelZh}
                        </span>
                        <div className="text-[11px] text-slate-600">
                          {isEn ? row.clinicalBenchmark.keyDriverEn : row.clinicalBenchmark.keyDriverZh}
                        </div>
                      </div>
                    ) : (
                      <span className="text-slate-400">
                        {isEn ? 'Preclinical / Novel Candidate' : '临床前 / 新设计候选'}
                      </span>
                    )}
                  </td>

                  <td className="py-2.5 px-3 text-[11px] text-slate-700 max-w-xs leading-relaxed">
                    {isEn ? row.explanationEn : row.explanationZh}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
};
