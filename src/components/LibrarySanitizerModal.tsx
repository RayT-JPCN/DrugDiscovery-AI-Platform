import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  SAMPLE_DIRTY_CHEMICAL_LIBRARY,
  sanitizeChemicalLibrary,
} from '../scientific/librarySanitizerEngine';
import type { CandidateInputItem } from '../scientific/types';
import { useI18n } from '../i18n/I18nContext';

interface LibrarySanitizerModalProps {
  open: boolean;
  onClose: () => void;
  onImportCleanCandidates: (items: CandidateInputItem[]) => void;
}

export const LibrarySanitizerModal: React.FC<LibrarySanitizerModalProps> = ({
  open,
  onClose,
  onImportCleanCandidates,
}) => {
  const { locale } = useI18n();
  const isEn = locale === 'en';

  const [rawText, setRawText] = useState(SAMPLE_DIRTY_CHEMICAL_LIBRARY);
  const [excludePains, setExcludePains] = useState(true);
  const [hasRun, setHasRun] = useState(true);

  const report = useMemo(() => {
    if (!hasRun) return null;
    return sanitizeChemicalLibrary(rawText);
  }, [rawText, hasRun]);

  if (!open) return null;

  const candidatesToImport = report
    ? excludePains
      ? report.readyCandidatesAlertFree
      : report.readyCandidatesAllValid
    : [];

  return (
    <div
      data-testid="library-sanitizer-modal"
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-700">
              <FlaskConical className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {isEn
                  ? 'Chemical Library Batch Sanitizer (Salt Stripping · Deduplication · PAINS/Brenk)'
                  : '真实化学库批量清洗标准化管线（脱盐 · 去重 · PAINS / Brenk 警示过滤）'}
              </h3>
              <p className="text-xs text-slate-500">
                {isEn
                  ? 'Paste raw CSV/TSV/SMILES lists containing HCl/TFA/Na+ salts, duplicates, or reactive alerts to clean before screening.'
                  : '粘贴含盐/溶剂（.Cl / .TFA / .[Na+] / .O）、重复结构或高危反应基团的原始库，一键生成清洗报告并导入干净候选池。'}
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="sanitizer-close-btn"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <label className="text-xs font-semibold text-slate-700">
                {isEn ? 'Raw Compound Library (Name,SMILES or SMILES per line)' : '原始化合物库输入（每行 Name,SMILES 或纯 SMILES）'}
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="sanitizer-sample-btn"
                  onClick={() => {
                    setRawText(SAMPLE_DIRTY_CHEMICAL_LIBRARY);
                    setHasRun(true);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3 h-3 text-teal-600" />
                  <span>{isEn ? 'Load Dirty Sample Library' : '载入含盐/PAINS 示例脏库'}</span>
                </button>
                <button
                  type="button"
                  data-testid="sanitizer-run-btn"
                  onClick={() => setHasRun(true)}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-md text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white transition-colors cursor-pointer"
                >
                  <span>{isEn ? 'Run Sanitizer' : '执行清洗校验'}</span>
                </button>
              </div>
            </div>
            <textarea
              data-testid="sanitizer-textarea"
              rows={5}
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value);
                setHasRun(true);
              }}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-slate-50/50 text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
            />
          </div>

          {report && (
            <>
              {/* Before / After Summary Cards */}
              <div
                data-testid="sanitizer-summary-stats"
                className="grid grid-cols-2 sm:grid-cols-5 gap-2.5"
              >
                <div className="p-3 rounded-lg border border-slate-200 bg-slate-50">
                  <div className="text-[11px] text-slate-500">{isEn ? 'Raw Input' : '原始条数'}</div>
                  <div className="text-lg font-bold font-mono text-slate-900">{report.totalRawRows}</div>
                </div>
                <div className="p-3 rounded-lg border border-teal-200 bg-teal-50/60">
                  <div className="text-[11px] text-teal-700">{isEn ? 'Salts Stripped' : '自动脱盐/溶剂'}</div>
                  <div className="text-lg font-bold font-mono text-teal-800">{report.saltsStrippedCount}</div>
                </div>
                <div className="p-3 rounded-lg border border-indigo-200 bg-indigo-50/60">
                  <div className="text-[11px] text-indigo-700">{isEn ? 'Duplicates Cut' : '规范去重剔除'}</div>
                  <div className="text-lg font-bold font-mono text-indigo-800">{report.duplicatesRemovedCount}</div>
                </div>
                <div className="p-3 rounded-lg border border-amber-200 bg-amber-50/60">
                  <div className="text-[11px] text-amber-800">{isEn ? 'PAINS/Brenk' : 'PAINS/Brenk 警示'}</div>
                  <div className="text-lg font-bold font-mono text-amber-800">{report.painsAlertCount}</div>
                </div>
                <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50/70">
                  <div className="text-[11px] text-emerald-700">{isEn ? 'Clean Ready' : '纯净可入池'}</div>
                  <div className="text-lg font-bold font-mono text-emerald-800">{report.cleanAlertFreeCount}</div>
                </div>
              </div>

              {/* Detailed Table */}
              <div className="border border-slate-200 rounded-lg overflow-x-auto max-h-60 overflow-y-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                    <tr>
                      <th className="py-2 px-3">#</th>
                      <th className="py-2 px-3">{isEn ? 'Compound' : '分子名称'}</th>
                      <th className="py-2 px-3">{isEn ? 'Cleaning Status' : '清洗动作与警示'}</th>
                      <th className="py-2 px-3">{isEn ? 'Standardized SMILES' : '标准化母核 SMILES'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {report.rows.map((row) => (
                      <tr key={`${row.rowIndex}-${row.name}`} className="hover:bg-slate-50/70">
                        <td className="py-2 px-3 font-mono text-slate-400">{row.rowIndex}</td>
                        <td className="py-2 px-3 font-semibold text-slate-900 whitespace-nowrap">
                          {row.name}
                        </td>
                        <td className="py-2 px-3">
                          <div className="flex flex-wrap gap-1">
                            {!row.isValid && (
                              <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-semibold">
                                {isEn ? 'Invalid SMILES' : '无效 SMILES'}
                              </span>
                            )}
                            {row.saltStripped && (
                              <span className="px-1.5 py-0.5 rounded bg-teal-100 text-teal-800 text-[10px] font-semibold">
                                {isEn
                                  ? `Stripped: ${row.strippedFragments.join(', ')}`
                                  : `已脱盐: ${row.strippedFragments.join(', ')}`}
                              </span>
                            )}
                            {row.isDuplicate && (
                              <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-semibold">
                                {isEn
                                  ? `Duplicate of ${row.duplicateOfName}`
                                  : `重复（同 ${row.duplicateOfName}）`}
                              </span>
                            )}
                            {row.alerts.map((a) => (
                              <span
                                key={a.ruleId}
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-semibold"
                              >
                                <AlertTriangle className="w-2.5 h-2.5" />
                                {a.category}: {isEn ? a.nameEn : a.nameZh}
                              </span>
                            ))}
                            {row.isValid && !row.isDuplicate && row.alerts.length === 0 && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-semibold">
                                <CheckCircle2 className="w-2.5 h-2.5" />
                                {isEn ? 'Clean Pass' : '洁净通过'}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2 px-3 font-mono text-[11px] text-slate-600 max-w-[240px] truncate">
                          {row.cleanedSmiles}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={excludePains}
              onChange={(e) => setExcludePains(e.target.checked)}
              className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
            />
            <span className="font-medium">
              {isEn
                ? 'Exclude PAINS / Brenk structural alerts on import'
                : '导入时自动剔除 PAINS / Brenk 高危反应结构'}
            </span>
          </label>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              {isEn ? 'Cancel' : '取消'}
            </button>
            <button
              type="button"
              data-testid="sanitizer-import-clean-btn"
              disabled={candidatesToImport.length === 0}
              onClick={() => {
                onImportCleanCandidates(candidatesToImport);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-40 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>
                {isEn
                  ? `Import ${candidatesToImport.length} Clean Molecules`
                  : `一键导入 ${candidatesToImport.length} 个洁净分子`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
