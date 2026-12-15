import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Presentation,
  Printer,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V118_COPY } from '../i18n/v118Translations';
import { analyzeMolecule } from '../scientific/smiles';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';
import {
  buildExecutiveBriefingDeck,
  exportExecutiveBriefingMarkdown,
  type ExecutiveBriefingDeckData,
} from '../scientific/v118Engine';
import { Molecule2DViewer } from './Molecule2DViewer';

interface ExecutiveBriefingDeckModalProps {
  isOpen: boolean;
  onClose: () => void;
  evaluation: CandidateEvaluation | null;
  target: ProteinTarget;
  diseaseQuery?: string;
  totalCandidates?: number;
}

function verdictBannerStyle(verdict: ExecutiveBriefingDeckData['boardVerdict']): string {
  if (verdict.startsWith('GO ')) return 'bg-emerald-950 text-emerald-50 border-emerald-700';
  if (verdict.startsWith('CONDITIONAL')) return 'bg-amber-950 text-amber-50 border-amber-700';
  return 'bg-rose-950 text-rose-50 border-rose-700';
}

export const ExecutiveBriefingDeckModal: React.FC<ExecutiveBriefingDeckModalProps> = ({
  isOpen,
  onClose,
  evaluation,
  target,
  diseaseQuery,
  totalCandidates = 1,
}) => {
  const { locale } = useI18n();
  const copy = V118_COPY[locale].briefingDeck;
  const [slideIdx, setSlideIdx] = useState<number>(0);

  const deck = useMemo(() => {
    if (!isOpen || !evaluation) return null;
    return buildExecutiveBriefingDeck({
      evaluation,
      target,
      diseaseQuery,
      totalCandidates,
    });
  }, [isOpen, evaluation, target, diseaseQuery, totalCandidates]);

  const parsedMol = useMemo(() => {
    if (!deck) return null;
    const res = analyzeMolecule(deck.smiles, { name: deck.moleculeName });
    return res.success ? res : null;
  }, [deck]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') setSlideIdx((s) => Math.min(5, s + 1));
      else if (e.key === 'ArrowLeft') setSlideIdx((s) => Math.max(0, s - 1));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen) setSlideIdx(0);
  }, [isOpen, evaluation?.moleculeId]);

  if (!isOpen || !deck) return null;

  const handleExportMarkdown = () => {
    const md = exportExecutiveBriefingMarkdown(deck);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${deck.targetSymbol}_${deck.moleculeName.replace(/[^a-zA-Z0-9_-]+/g, '_')}_Executive_Deck.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={copy.modalTitle}
      data-testid="briefing-deck-modal"
      className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      <div className="w-full max-w-5xl bg-white rounded-xl shadow-2xl border border-slate-700 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Top Executive Presentation Chrome */}
        <div className="bg-slate-900 text-white px-5 py-3.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <Presentation className="w-4 h-4 text-sky-400 shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold tracking-tight truncate">{copy.modalTitle}</div>
              <div className="text-[11px] font-mono text-slate-300 truncate">
                {deck.moleculeName} · {deck.targetSymbol} · {deck.generatedDate}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="briefing-export-md-btn"
              onClick={handleExportMarkdown}
              className="h-8 px-2.5 text-xs font-medium text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{copy.exportMdBtn}</span>
            </button>
            <button
              type="button"
              data-testid="briefing-print-btn"
              onClick={() => window.print()}
              className="h-8 px-2.5 text-xs font-medium text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{copy.printBtn}</span>
            </button>
            <button
              type="button"
              data-testid="briefing-close-btn"
              onClick={onClose}
              aria-label={copy.closeBtn}
              className="h-8 w-8 inline-flex items-center justify-center rounded-md bg-slate-800 hover:bg-rose-700 text-slate-200 hover:text-white border border-slate-600 cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 6-Slide Pill Navigator Bar */}
        <div className="bg-slate-100 border-b border-slate-200 px-4 py-2 flex items-center gap-1.5 overflow-x-auto">
          {copy.slideLabels.map((label, idx) => (
            <button
              key={label}
              type="button"
              data-testid={`briefing-slide-btn-${idx}`}
              onClick={() => setSlideIdx(idx)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                slideIdx === idx
                  ? 'bg-blue-700 text-white shadow-xs'
                  : 'bg-white text-slate-700 hover:bg-slate-200/70 border border-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Slide Viewport */}
        <div className="flex-1 overflow-y-auto p-6 sm:p-7 bg-white">
          {/* SLIDE 1: Target & Genetics */}
          {slideIdx === 0 && (
            <div data-testid="briefing-slide-0" className="space-y-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 pb-3">
                <div>
                  <div className="text-xs font-mono uppercase tracking-wider text-blue-700 font-semibold">
                    SLIDE 01 / 06 · TARGET BIOLOGY & HUMAN GENETICS
                  </div>
                  <h2 className="text-xl font-bold text-slate-900 mt-0.5">
                    {deck.targetSymbol} — {deck.targetName}
                  </h2>
                </div>
                <span className="px-2.5 py-1 text-xs font-mono font-semibold rounded bg-slate-100 text-slate-800 border border-slate-200">
                  {deck.diseaseArea}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                  <div className="text-[11px] text-slate-500">Human Genetics Tier</div>
                  <div className="text-sm font-bold text-slate-900 mt-1">
                    {deck.onTargetSafety.gwasEvidenceTier}
                  </div>
                  <div className="text-xs font-mono text-teal-700 mt-0.5">
                    Score: {deck.onTargetSafety.geneticSupportScore}/100
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                  <div className="text-[11px] text-slate-500">gnomAD LoF Intolerance</div>
                  <div className="text-xl font-mono font-bold text-slate-900 mt-1">
                    pLI {deck.onTargetSafety.pliScore.toFixed(2)}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    Candidates Screened: {deck.totalCandidatesScreened}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                  <div className="text-[11px] text-slate-500">On-Target Safety Tier</div>
                  <div className="text-xl font-mono font-bold text-slate-900 mt-1">
                    {deck.onTargetSafety.overallOnTargetRisk}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    8-Organ GTEx Profile Active
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {deck.onTargetSafety.organExpression.map((org) => (
                  <div
                    key={org.organ}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 space-y-1"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-slate-800 truncate">{org.organ}</span>
                      <span className="font-mono text-slate-600">{org.expressionScore}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          org.safetyFlag === 'HIGH'
                            ? 'bg-rose-500'
                            : org.safetyFlag === 'MODERATE'
                              ? 'bg-amber-500'
                              : 'bg-teal-500'
                        }`}
                        style={{ width: `${Math.max(6, org.expressionScore)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-lg border border-teal-200 bg-teal-50/60 p-3.5 text-xs text-teal-950 leading-relaxed">
                <strong className="font-semibold">Pre-IND Target Assessment: </strong>
                {deck.onTargetSafety.preIndSummary}
              </div>
            </div>
          )}

          {/* SLIDE 2: Structure, Stereochemistry & FTO */}
          {slideIdx === 1 && (
            <div data-testid="briefing-slide-1" className="space-y-5">
              <div className="border-b border-slate-200 pb-3">
                <div className="text-xs font-mono uppercase tracking-wider text-blue-700 font-semibold">
                  SLIDE 02 / 06 · LEAD STRUCTURE, STEREOCHEMISTRY & PATENT FTO
                </div>
                <h2 className="text-xl font-bold text-slate-900 mt-0.5">
                  {deck.moleculeName} ({deck.formula})
                </h2>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-5 rounded-lg border border-slate-200 bg-slate-50/50 p-3">
                  {parsedMol ? (
                    <Molecule2DViewer
                      graph={parsedMol.graph}
                      title={deck.moleculeName}
                      formula={deck.formula}
                      heightClass="h-[240px]"
                    />
                  ) : (
                    <div className="h-[240px] flex items-center justify-center text-xs font-mono text-slate-500 break-all p-4">
                      {deck.smiles}
                    </div>
                  )}
                </div>

                <div className="lg:col-span-7 space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <div className="text-[11px] text-slate-500">MW</div>
                      <div className="text-base font-mono font-bold text-slate-900 mt-0.5">
                        {deck.mw.toFixed(1)} Da
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <div className="text-[11px] text-slate-500">cLogP</div>
                      <div className="text-base font-mono font-bold text-slate-900 mt-0.5">
                        {deck.logP.toFixed(2)}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <div className="text-[11px] text-slate-500">TPSA</div>
                      <div className="text-base font-mono font-bold text-slate-900 mt-0.5">
                        {deck.tpsa.toFixed(1)} Å²
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <div className="text-[11px] text-slate-500">QED</div>
                      <div className="text-base font-mono font-bold text-blue-700 mt-0.5">
                        {deck.qed.toFixed(3)}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-lg border border-slate-200 p-3.5 space-y-1">
                      <div className="text-xs font-bold text-slate-900">Patent FTO Novelty</div>
                      <div className="text-xl font-mono font-bold text-emerald-700">
                        {deck.ftoNoveltyPct}%{' '}
                        <span className="text-xs font-semibold text-slate-600">({deck.ftoStatus})</span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Nearest Approved Reference: {deck.nearestApprovedDrug}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 p-3.5 space-y-1">
                      <div className="text-xs font-bold text-slate-900">Stereochemistry & Chiral CMC</div>
                      <div className="text-sm font-mono font-bold text-indigo-800">
                        {deck.chiralCenterCount} centers · Racemization: {deck.racemizationRisk}
                      </div>
                      <div className="text-[11px] text-slate-600">
                        Strategy: {deck.recommendedChiralStrategy}
                      </div>
                    </div>
                  </div>

                  <div className="text-[11px] font-mono text-slate-500 bg-slate-50 border border-slate-200 rounded p-2.5 break-all">
                    SMILES: {deck.smiles}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SLIDE 3: Potency, Safety & Resistance */}
          {slideIdx === 2 && (
            <div data-testid="briefing-slide-2" className="space-y-5">
              <div className="border-b border-slate-200 pb-3">
                <div className="text-xs font-mono uppercase tracking-wider text-blue-700 font-semibold">
                  SLIDE 03 / 06 · POTENCY, SAFETY PHARMACOLOGY & RESISTANCE WATCH
                </div>
                <h2 className="text-xl font-bold text-slate-900 mt-0.5">
                  Translational Efficacy & Cardiac / Off-Target Window
                </h2>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <div className="text-[11px] text-slate-500">Estimated Target Ki</div>
                  <div className="text-2xl font-mono font-bold text-blue-700 mt-1">
                    {deck.effectiveKiNm} <span className="text-xs font-normal text-slate-500">nM</span>
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <div className="text-[11px] text-slate-500">Predicted Human QD Dose</div>
                  <div className="text-2xl font-mono font-bold text-slate-900 mt-1">
                    {deck.predictedDailyDoseQdMg}{' '}
                    <span className="text-xs font-normal text-slate-500">mg/day</span>
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <div className="text-[11px] text-slate-500">Therapeutic Index (TI)</div>
                  <div className="text-2xl font-mono font-bold text-emerald-700 mt-1">
                    {deck.therapeuticIndexFold}×
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <div className="text-[11px] text-slate-500">hERG IC50 / Tox21 Risk</div>
                  <div className="text-xl font-mono font-bold text-slate-900 mt-1">
                    {deck.hergIc50Um} µM · {deck.toxRiskPct}%
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-lg border border-slate-200 p-4 space-y-1.5">
                  <div className="text-xs font-bold text-slate-900">
                    Acquired Resistance Watch ({deck.targetSymbol})
                  </div>
                  <div className="text-lg font-mono font-bold text-amber-700">
                    {deck.resistanceWatchMutant} ({deck.resistanceMaxFoldShift}× IC50 shift)
                  </div>
                  <p className="text-xs text-slate-600">
                    Prioritize mutant-panel cellular IC50 verification and backup scaffold tracking.
                  </p>
                </div>

                <div className="rounded-lg border border-slate-200 p-4 space-y-1.5">
                  <div className="text-xs font-bold text-slate-900">
                    Covalent Warhead & Electrophile Profile
                  </div>
                  <div className="text-lg font-mono font-bold text-slate-900">
                    {deck.covalentReactivityClass.replace(/_/g, ' ')}
                  </div>
                  <p className="text-xs text-slate-600">
                    Benchmarked against GSH intrinsic half-life and reversible-covalent selectivity.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* SLIDE 4: BCS Formulation & Process CMC */}
          {slideIdx === 3 && (
            <div data-testid="briefing-slide-3" className="space-y-5">
              <div className="border-b border-slate-200 pb-3">
                <div className="text-xs font-mono uppercase tracking-wider text-blue-700 font-semibold">
                  SLIDE 04 / 06 · CMC FORMULATION (BCS) & PROCESS CHEMISTRY
                </div>
                <h2 className="text-xl font-bold text-slate-900 mt-0.5">
                  Oral Bioavailability Enabling & Scale-Up Readiness
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900">BCS Formulation Engine</span>
                    <span className="px-2 py-0.5 text-xs font-mono font-bold rounded bg-blue-100 text-blue-800">
                      {deck.bcsClass}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-slate-800">
                    {deck.enablingFormulation}
                  </div>
                  <div className="flex items-center gap-3 pt-1">
                    <div>
                      <div className="text-[11px] text-slate-500">Baseline Oral F%</div>
                      <div className="text-2xl font-mono font-bold text-slate-700">
                        {deck.oralFBaselinePct}%
                      </div>
                    </div>
                    <span className="text-xl text-slate-400">→</span>
                    <div>
                      <div className="text-[11px] text-slate-500">Formulated Oral F%</div>
                      <div className="text-2xl font-mono font-bold text-emerald-700">
                        {deck.oralFFormulatedPct}%
                      </div>
                    </div>
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                  <div className="text-xs font-bold text-slate-900">
                    Process Chemistry & CRO RFQ Benchmark
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="text-[11px] text-slate-500">Route Length</div>
                      <div className="text-xl font-mono font-bold text-slate-900">
                        {deck.processSteps} steps
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">Green Chem PMI</div>
                      <div className="text-xl font-mono font-bold text-slate-900">
                        {deck.processPmi}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">10 kg GMP CoG</div>
                      <div className="text-sm font-mono font-bold text-blue-700 mt-1">
                        {deck.gmp10KgCostRangeUsd}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">1 g Discovery CRO</div>
                      <div className="text-sm font-mono font-bold text-slate-900 mt-1">
                        {deck.cro1gLeadWeeks} weeks
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SLIDE 5: Phase I PopPK & IND GLP Gantt */}
          {slideIdx === 4 && (
            <div data-testid="briefing-slide-4" className="space-y-5">
              <div className="border-b border-slate-200 pb-3">
                <div className="text-xs font-mono uppercase tracking-wider text-blue-700 font-semibold">
                  SLIDE 05 / 06 · PHASE I POPPK ESCALATION & IND GLP CRITICAL PATH
                </div>
                <h2 className="text-xl font-bold text-slate-900 mt-0.5">
                  FIH Clinical Dosing Strategy, 28-Day GLP NOAEL & IND Budget
                </h2>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                  <div className="text-[11px] text-slate-500">Phase I Design</div>
                  <div className="text-base font-bold text-slate-900 mt-1">{deck.phase1Design}</div>
                  <div className="text-xs font-mono text-blue-700 mt-0.5">
                    MABEL {deck.mabelStartMg} → RP2D {deck.recommendedRp2dMg} mg
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                  <div className="text-[11px] text-slate-500">28-Day GLP NOAEL</div>
                  <div className="text-sm font-mono font-bold text-slate-900 mt-1">
                    Rat: {deck.rat28dNoaelMgKg} mg/kg/d
                  </div>
                  <div className="text-xs font-mono text-slate-700 mt-0.5">
                    {deck.nonRodentSpecies}: {deck.nonRodent28dNoaelMgKg} mg/kg/d
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                  <div className="text-[11px] text-slate-500">FDA HED Safety Margin</div>
                  <div className="text-2xl font-mono font-bold text-emerald-700 mt-1">
                    {deck.hedSafetyMarginFold}×
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                  <div className="text-[11px] text-slate-500">PCC → IND Schedule & CapEx</div>
                  <div className="text-xl font-mono font-bold text-slate-900 mt-1">
                    {deck.indTimelineMonths} mo · ${deck.indBudgetUsdK.toLocaleString()}K
                  </div>
                  <div className="text-[11px] font-mono text-slate-600 mt-0.5">
                    {deck.indReadinessVerdict}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SLIDE 6: Final Go/No-Go Board Verdict */}
          {slideIdx === 5 && (
            <div data-testid="briefing-slide-5" className="space-y-5">
              <div
                data-testid="briefing-verdict-banner"
                className={`rounded-xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${verdictBannerStyle(
                  deck.boardVerdict
                )}`}
              >
                <div className="space-y-1">
                  <div className="text-[11px] font-mono uppercase tracking-wider opacity-80">
                    SLIDE 06 / 06 · INVESTMENT COMMITTEE GO / NO-GO RECOMMENDATION
                  </div>
                  <div className="text-xl sm:text-2xl font-bold tracking-tight flex items-center gap-2">
                    <ShieldCheck className="w-6 h-6 shrink-0" />
                    <span>{deck.boardVerdict}</span>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-[11px] opacity-80">Composite MPO Score</div>
                  <div className="text-3xl font-mono font-bold tabular-nums">
                    {deck.compositeScore.toFixed(1)}
                    <span className="text-sm font-normal opacity-75">/100</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-4 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-900">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                    <span>Key Scientific & Commercial Strengths</span>
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-800 leading-relaxed">
                    {deck.keyStrengths.map((s, i) => (
                      <li key={i}>• {s}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-lg border border-amber-200 bg-amber-50/40 p-4 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                    <AlertTriangle className="w-4 h-4 text-amber-700" />
                    <span>Priority De-Risking Watchlist</span>
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-800 leading-relaxed">
                    {deck.keyRisks.map((r, i) => (
                      <li key={i}>• {r}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2">
                <div className="text-xs font-bold text-slate-900">
                  Next 90-Day Wet-Lab & IND-Enabling Milestones
                </div>
                <ol className="space-y-1.5 text-xs text-slate-700 list-decimal list-inside">
                  {deck.nextQuarterMilestones.map((m, i) => (
                    <li key={i}>{m}</li>
                  ))}
                </ol>
              </div>
            </div>
          )}
        </div>

        {/* Footer Prev / Next Controls */}
        <div className="bg-slate-50 border-t border-slate-200 px-5 py-3 flex items-center justify-between">
          <button
            type="button"
            data-testid="briefing-prev-btn"
            disabled={slideIdx === 0}
            onClick={() => setSlideIdx((s) => Math.max(0, s - 1))}
            className="h-8 px-3 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 disabled:opacity-40 border border-slate-300 rounded-md inline-flex items-center gap-1 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>{copy.prevBtn}</span>
          </button>

          <span className="text-xs font-mono text-slate-500">
            Slide {slideIdx + 1} / 6
          </span>

          <button
            type="button"
            data-testid="briefing-next-btn"
            disabled={slideIdx === 5}
            onClick={() => setSlideIdx((s) => Math.min(5, s + 1))}
            className="h-8 px-3 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-40 rounded-md inline-flex items-center gap-1 cursor-pointer"
          >
            <span>{copy.nextBtn}</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
