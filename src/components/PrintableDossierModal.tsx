import React, { useEffect, useMemo } from 'react';
import { Download, FileCheck2, Printer, X } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V121_COPY } from '../i18n/v121Translations';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';
import {
  buildExecutivePrintableDossierData,
  buildStandaloneHtmlDossier,
} from '../scientific/v121Engine';
import { Molecule2DViewer } from './Molecule2DViewer';

interface PrintableDossierModalProps {
  isOpen: boolean;
  onClose: () => void;
  evaluation: CandidateEvaluation | null;
  target: ProteinTarget;
  researchGoal?: string;
}

export const PrintableDossierModal: React.FC<PrintableDossierModalProps> = ({
  isOpen,
  onClose,
  evaluation,
  target,
  researchGoal = '',
}) => {
  const { locale } = useI18n();
  const copy = V121_COPY[locale].dossierAndPortfolio;

  const data = useMemo(() => {
    if (!isOpen || !evaluation) return null;
    return buildExecutivePrintableDossierData(evaluation, target, researchGoal);
  }, [isOpen, evaluation, target, researchGoal]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen || !data || !evaluation) return null;

  const handlePrintPdf = () => {
    document.body.classList.add('printing-dossier');
    window.print();
    setTimeout(() => {
      document.body.classList.remove('printing-dossier');
    }, 500);
  };

  const handleDownloadHtml = () => {
    const html = buildStandaloneHtmlDossier(data);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${data.targetSymbol}_${data.moleculeName.replace(/[^a-zA-Z0-9_-]+/g, '_')}_PreIND_Dossier.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const verdictCls =
    data.boardVerdict === 'GO_TO_IND'
      ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
      : data.boardVerdict === 'CONDITIONAL_OPTIMIZE'
        ? 'text-amber-800 bg-amber-50 border-amber-200'
        : 'text-rose-700 bg-rose-50 border-rose-200';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={copy.modalTitle}
      data-testid="printable-dossier-modal"
      className="dossier-print-overlay fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      <div className="dossier-print-container w-full max-w-5xl bg-white rounded-xl shadow-2xl border border-slate-300 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Modal Chrome (Hidden on Print) */}
        <div className="no-print bg-slate-900 text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <FileCheck2 className="w-4 h-4 text-sky-400 shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold tracking-tight truncate">{copy.modalTitle}</div>
              <div className="text-[11px] font-mono text-slate-300 truncate">
                {data.moleculeName} · {data.targetSymbol} · {data.generatedDate} · {data.platformVersion}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="dossier-download-html-btn"
              onClick={handleDownloadHtml}
              className="px-3 py-1.5 rounded-md text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{copy.downloadHtmlBtn}</span>
            </button>
            <button
              type="button"
              data-testid="dossier-print-pdf-btn"
              onClick={handlePrintPdf}
              className="px-3.5 py-1.5 rounded-md text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{copy.printPdfBtn}</span>
            </button>
            <button
              type="button"
              data-testid="dossier-close-btn"
              onClick={onClose}
              aria-label={copy.closeBtn}
              className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Document Body */}
        <div className="dossier-print-sheet p-6 sm:p-8 overflow-y-auto space-y-6 bg-white text-slate-900">
          {/* Report Header Sheet */}
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b-2 border-slate-900 pb-4">
            <div className="space-y-1.5 min-w-0 flex-1">
              <div className="text-[11px] font-mono text-slate-500">
                WANGCAI STUDIO · DRUGDISCOVERY AI PLATFORM {data.platformVersion} · {data.generatedDate}
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                {data.moleculeName}
              </h1>
              <div className="text-xs text-slate-600">
                Target: <strong className="font-mono text-slate-900">{data.targetSymbol}</strong> · {data.diseaseArea}
              </div>
              <div className="text-[11px] font-mono text-slate-500 break-all">
                SMILES: {data.smiles}
              </div>
            </div>
            <div className="flex flex-col items-end gap-2 shrink-0">
              <div className={`px-3 py-1 rounded border font-mono text-xs font-bold ${verdictCls}`}>
                {data.boardVerdict.replace(/_/g, ' ')}
              </div>
              <div className="w-44">
                <Molecule2DViewer
                  graph={evaluation.graph}
                  title={data.moleculeName}
                  heightClass="h-[110px]"
                  compact
                />
              </div>
            </div>
          </div>

          {/* 01. Core Lead & Commercial Value */}
          <div className="space-y-2.5">
            <h2 className="text-xs font-bold text-blue-800 uppercase tracking-wide border-b border-slate-200 pb-1">
              {copy.secCore}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                <div className="text-[11px] text-slate-500">Composite MPO Score</div>
                <div className="mt-0.5 text-base font-mono font-bold tabular-nums">
                  {data.compositeScore} / 100
                </div>
                <div className="text-[11px] font-mono text-slate-500">
                  MW {data.mw} · cLogP {data.cLogP}
                </div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                <div className="text-[11px] text-slate-500">FIH Daily Dose & TI</div>
                <div className="mt-0.5 text-base font-mono font-bold tabular-nums">
                  {data.fihDoseMg} mg QD
                </div>
                <div className="text-[11px] font-mono text-slate-500">
                  Safety TI {data.tiFold}× · LogS {data.logS}
                </div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                <div className="text-[11px] text-slate-500">Phase II Base eNPV</div>
                <div className="mt-0.5 text-base font-mono font-bold tabular-nums text-blue-700">
                  ${data.phase2.baseEnpvUsdM}M
                </div>
                <div className="text-[11px] font-mono text-slate-500">
                  Cum. PoS {data.phase2.cumulativePosPct}%
                </div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                <div className="text-[11px] text-slate-500">Docking & Polarity</div>
                <div className="mt-0.5 text-base font-mono font-bold tabular-nums">
                  {data.dockingKcal} kcal/mol
                </div>
                <div className="text-[11px] font-mono text-slate-500">
                  TPSA {data.tpsa} Å²
                </div>
              </div>
            </div>
          </div>

          {/* 02. Clinical Pharmacology */}
          <div className="space-y-2">
            <h2 className="text-xs font-bold text-blue-800 uppercase tracking-wide border-b border-slate-200 pb-1">
              {copy.secClinPharm}
            </h2>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500">
                  <th className="py-2 px-3">Domain</th>
                  <th className="py-2 px-3">Key Metrics</th>
                  <th className="py-2 px-3">Clinical Interpretation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="py-2 px-3 font-semibold">PBPK & CNS-MPO</td>
                  <td className="py-2 px-3 font-mono tabular-nums">
                    CNS-MPO {data.pbpk.cnsMpoScore.toFixed(2)}/6.0 · Kp,uu {data.pbpk.kpuuBrain.toFixed(2)} · Vss {data.pbpk.vssLKg.toFixed(2)} L/kg
                  </td>
                  <td className="py-2 px-3 text-slate-600">
                    {data.pbpk.cnsMpoBand.replace(/_/g, ' ')} · Phospholipidosis {data.pbpk.phospholipidosisFlag}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 px-3 font-semibold">Food Effect & Special Pop</td>
                  <td className="py-2 px-3 font-mono tabular-nums">
                    {data.foodPop.bcsClass} · Fed AUC {data.foodPop.fedAucRatio.toFixed(2)}× · fm {Math.round(data.foodPop.fmHepaticFraction * 100)}% / fe {Math.round(data.foodPop.feRenalFraction * 100)}%
                  </td>
                  <td className="py-2 px-3 text-slate-600">
                    {data.foodPop.foodDirective.replace(/_/g, ' ')}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 px-3 font-semibold">Clinical DDI & PPI</td>
                  <td className="py-2 px-3 font-mono tabular-nums">
                    PPI Drop -{data.ddi.ppiExposureDropPct}% · TDI Alerts {data.ddi.tdiStructuralAlerts.length}
                  </td>
                  <td className="py-2 px-3 text-slate-600">
                    {data.ddi.fdaDdiVerdict.replace(/_/g, ' ')}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* 03. Translational Toxicology & Compliance */}
          <div className="space-y-2">
            <h2 className="text-xs font-bold text-blue-800 uppercase tracking-wide border-b border-slate-200 pb-1">
              {copy.secToxCompliance}
            </h2>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500">
                  <th className="py-2 px-3">Regulatory Pillar</th>
                  <th className="py-2 px-3">Quantitative Readout</th>
                  <th className="py-2 px-3">Compliance Verdict</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="py-2 px-3 font-semibold">Reactive Metabolite & iDILI</td>
                  <td className="py-2 px-3 font-mono tabular-nums">
                    iDILI {data.dili.idiliRiskScore}/100 · BSEP {data.dili.bsepIc50Um} µM · Burden {data.dili.dailyCovalentBurdenMg} mg/d
                  </td>
                  <td className="py-2 px-3 font-mono text-[11px] font-semibold">
                    {data.dili.idiliVerdict.replace(/_/g, ' ')}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 px-3 font-semibold">ICH M7 & Nitrosamines</td>
                  <td className="py-2 px-3 font-mono tabular-nums">
                    {data.ichM7.cpcaCategory} · AI {data.ichM7.acceptableIntakeNgDay} ng/d · Limit {data.ichM7.apiLimitPpm} ppm
                  </td>
                  <td className="py-2 px-3 font-mono text-[11px] font-semibold">
                    {data.ichM7.complianceVerdict.replace(/_/g, ' ')}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 px-3 font-semibold">ICH S10 Phototoxicity</td>
                  <td className="py-2 px-3 font-mono tabular-nums">
                    λmax {data.s10s5.peakUvNm} nm · MEC {data.s10s5.mecAt290To700LmolCm.toLocaleString()} L/mol·cm
                  </td>
                  <td className="py-2 px-3 font-mono text-[11px] font-semibold">
                    {data.s10s5.phototoxVerdict.replace(/_/g, ' ')}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 px-3 font-semibold">ICH S5 Repro & EFD</td>
                  <td className="py-2 px-3 font-mono tabular-nums">
                    Placental F/M {data.s10s5.placentalTransferRatio} · WOCBP Washout {data.s10s5.wocbpContraceptionDays}d
                  </td>
                  <td className="py-2 px-3 font-mono text-[11px] font-semibold">
                    EFD {data.s10s5.efdRiskBand}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* 04. CDx & Draft Label */}
          <div className="space-y-2">
            <h2 className="text-xs font-bold text-blue-800 uppercase tracking-wide border-b border-slate-200 pb-1">
              {copy.secCdxCommercial}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1">
                <div className="font-semibold text-slate-900">
                  CDx Biomarker: {data.cdx.biomarkerName}
                </div>
                <div className="font-mono text-[11px] text-slate-700">
                  Target N={data.cdx.targetEnrolledN} → Screen {data.cdx.totalScreenedN} pts ({data.cdx.screenFailureRatePct}% fail) · ${data.cdx.diagnosticBudgetUsdK}K budget · {data.cdx.estimatedEnrollmentMonths} mo
                </div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1">
                <div className="font-semibold text-slate-900">Draft FDA / NMPA Label Guidance</div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  {data.foodPop.draftFdaLabel}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
