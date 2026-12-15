import React, { useMemo, useState } from 'react';
import { Download, Factory, FileCode2, FileText } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V116_COPY } from '../i18n/v116Translations';
import { generateProcessChemAndRfq } from '../scientific/v116Engine';

interface ProcessChemRfqCardProps {
  smiles: string;
  moleculeName: string;
  targetSymbol?: string;
}

export const ProcessChemRfqCard: React.FC<ProcessChemRfqCardProps> = ({
  smiles,
  moleculeName,
  targetSymbol,
}) => {
  const { locale } = useI18n();
  const copy = V116_COPY[locale].processChemRfq;

  const [showRfqPreview, setShowRfqPreview] = useState(false);

  const report = useMemo(
    () => generateProcessChemAndRfq(smiles, moleculeName, targetSymbol),
    [smiles, moleculeName, targetSymbol]
  );

  if (!report) return null;

  const safeFileBase = moleculeName.replace(/[^A-Za-z0-9_-]+/g, '_').slice(0, 48) || 'compound';

  const handleExportMd = () => {
    const blob = new Blob([report.rfqMarkdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CRO-RFQ-${safeFileBase}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    const payload = {
      candidateName: report.candidateName,
      canonicalSmiles: report.canonicalSmiles,
      formula: report.formula,
      molecularWeight: report.molecularWeight,
      stepCount: report.stepCount,
      overallYieldPct: report.overallYieldPct,
      totalPmi: report.totalPmi,
      croGramLeadTimeWeeks: report.croGramLeadTimeWeeks,
      croGramQuoteUsd: report.croGramQuoteUsd,
      gmpKgCogUsdRange: report.gmpKgCogUsdRange,
      steps: report.steps,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CRO-RFQ-${safeFileBase}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const greenLabel =
    report.greenChemRating === 'GREEN_OPTIMAL'
      ? `● ${copy.greenOptimal}`
      : report.greenChemRating === 'MODERATE_SOLVENT'
        ? `▲ ${copy.greenModerate}`
        : `✖ ${copy.greenHighWaste}`;

  const greenTone =
    report.greenChemRating === 'GREEN_OPTIMAL'
      ? 'text-emerald-700'
      : report.greenChemRating === 'MODERATE_SOLVENT'
        ? 'text-amber-700'
        : 'text-rose-700';

  return (
    <section
      id="sec-process-rfq"
      data-testid="process-chem-rfq-card"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Factory className="w-4 h-4 text-blue-700" />
            <h2 className="text-sm font-bold text-slate-900">{copy.title}</h2>
          </div>
          <p className="text-xs text-slate-600">{copy.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="export-rfq-md-btn"
            onClick={handleExportMd}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{copy.exportMdBtn}</span>
          </button>
          <button
            type="button"
            data-testid="export-rfq-json-btn"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileCode2 className="w-3.5 h-3.5" />
            <span>{copy.exportJsonBtn}</span>
          </button>
        </div>
      </div>

      {/* 4 Process Chemistry & CoG KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiStepsYield}</div>
          <div className="mt-1 font-mono font-bold tabular-nums text-lg text-slate-900">
            {report.stepCount} stp · {report.overallYieldPct}%
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 font-mono">
            SA {report.saScore}/10 · {report.buildingBlockAvailabilityPct}% In-Stock
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiPmi}</div>
          <div className="mt-1 font-mono font-bold tabular-nums text-lg text-slate-900">
            {report.totalPmi} <span className="text-xs font-normal text-slate-500">kg/kg</span>
          </div>
          <div className={`text-[11px] font-medium mt-0.5 ${greenTone}`}>{greenLabel}</div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{copy.kpiCroQuote}</div>
          <div className="mt-1 font-mono font-bold tabular-nums text-lg text-slate-900">
            ${report.croGramQuoteUsd.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 font-mono">
            ~{report.croGramLeadTimeWeeks} wks (1.0 g)
          </div>
        </div>

        <div className="bg-blue-50/50 border border-blue-200 rounded-lg p-3.5">
          <div className="text-[11px] text-blue-800 font-medium">{copy.kpiGmpCog}</div>
          <div className="mt-1 font-mono font-bold tabular-nums text-lg text-blue-900">
            ${report.gmpKgCogUsdRange[0].toLocaleString()}–${report.gmpKgCogUsdRange[1].toLocaleString()}
          </div>
          <div className="text-[11px] text-blue-700 mt-0.5 font-mono">USD / kg (10 kg scale)</div>
        </div>
      </div>

      {/* Step-by-Step Process Route Table */}
      <div className="space-y-2">
        <h3 className="text-xs font-semibold text-slate-900">{copy.tableTitle}</h3>
        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table data-testid="process-steps-table" className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-600">
                <th className="py-2 px-3 font-semibold whitespace-nowrap">{copy.colStep}</th>
                <th className="py-2 px-3 font-semibold whitespace-nowrap">{copy.colReaction}</th>
                <th className="py-2 px-3 font-semibold whitespace-nowrap">{copy.colConditions}</th>
                <th className="py-2 px-3 text-right font-semibold whitespace-nowrap">{copy.colYield}</th>
                <th className="py-2 px-3 text-right font-semibold whitespace-nowrap">{copy.colPmi}</th>
                <th className="py-2 px-3 font-semibold whitespace-nowrap">{copy.colSource}</th>
                <th className="py-2 px-3 font-semibold whitespace-nowrap">{copy.colHazard}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {report.steps.map((st) => (
                <tr key={st.stepNumber} className="hover:bg-slate-50/70">
                  <td className="py-2 px-3 font-mono font-bold text-slate-700 whitespace-nowrap">
                    S{st.stepNumber}
                  </td>
                  <td className="py-2 px-3">
                    <div className="font-semibold text-slate-900">{st.reactionType}</div>
                    <div className="text-[10px] text-slate-500">{st.transformation}</div>
                  </td>
                  <td className="py-2 px-3 font-mono text-[11px] text-slate-700">
                    {st.reagentsAndConditions}
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-emerald-700 whitespace-nowrap">
                    {st.stepYieldPct}%
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                    {st.stepPmi}
                  </td>
                  <td className="py-2 px-3 text-[11px] text-slate-700 whitespace-nowrap">
                    {st.buildingBlockSource}
                  </td>
                  <td className="py-2 px-3 text-[11px] text-slate-600">
                    {st.processHazardFlag}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Collapsible Standard CRO RFQ Preview */}
      <div className="border-t border-slate-100 pt-3">
        <button
          type="button"
          data-testid="toggle-rfq-preview-btn"
          aria-expanded={showRfqPreview}
          onClick={() => setShowRfqPreview((v) => !v)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-blue-700 cursor-pointer"
        >
          <FileText className="w-3.5 h-3.5 text-blue-700" />
          <span>
            {copy.previewRfqBtn} ({showRfqPreview ? '−' : '+'})
          </span>
        </button>

        {showRfqPreview && (
          <pre
            data-testid="rfq-markdown-preview"
            className="mt-2.5 p-3.5 rounded-lg bg-slate-900 text-slate-100 text-[11px] font-mono leading-relaxed whitespace-pre-wrap overflow-x-auto max-h-[300px]"
          >
            {report.rfqMarkdown}
          </pre>
        )}
      </div>
    </section>
  );
};
