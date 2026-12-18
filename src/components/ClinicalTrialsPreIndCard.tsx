import React, { useMemo, useState } from 'react';
import {
  Download,
  ExternalLink,
  FileText,
  Globe,
  Loader2,
  Printer,
  Search,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V114_COPY } from '../i18n/v114Translations';
import type { ExecutiveDryLabDossier } from '../scientific/discoveryEngine';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';
import {
  buildPreIndMarkdownDossier,
  type ClinicalTrialsSummary,
  type MultiRoundEvolutionResult,
} from '../scientific/v114Engine';
import { evaluateBcsAndFormulation } from '../scientific/v115Engine';
import { simulatePopPkAndPhase1Escalation } from '../scientific/v116Engine';
import { simulateIndGlpToxAndGantt } from '../scientific/v117Engine';
import { evaluateOnTargetSafetyProfile } from '../scientific/v118Engine';
import {
  evaluateClinicalDdiProfile,
  evaluatePhase2AndEnpv,
  evaluateSaltAndSolidStateCmc,
} from '../scientific/v119Engine';
import {
  evaluateIchM7Nitrosamine,
  evaluatePbpkTissueDistribution,
  evaluateReactiveMetaboliteDili,
} from '../scientific/v120Engine';
import {
  evaluateCdxScreeningFunnel,
  evaluateFoodEffectAndSpecialPop,
  evaluateIchS10S5Safety,
} from '../scientific/v121Engine';

interface ClinicalTrialsPreIndCardProps {
  target: ProteinTarget;
  diseaseQuery: string;
  dossier?: ExecutiveDryLabDossier | null;
  topEvaluation?: CandidateEvaluation | null;
  evolution?: MultiRoundEvolutionResult | null;
}

const SAFE_NCT_URL_RE = /^https:\/\/clinicaltrials\.gov\/study\/NCT\d{6,10}$/;

export const ClinicalTrialsPreIndCard: React.FC<ClinicalTrialsPreIndCardProps> = ({
  target,
  diseaseQuery,
  dossier,
  topEvaluation,
  evolution,
}) => {
  const { locale } = useI18n();
  const copy = V114_COPY[locale].trialsPreInd;

  const [query, setQuery] = useState<string>(target.symbol);
  const [trials, setTrials] = useState<ClinicalTrialsSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);

  const bcsSummary = useMemo(() => {
    const evalCandidate = dossier?.lead.evaluation ?? topEvaluation ?? null;
    if (!evalCandidate) return null;
    const bcs = evaluateBcsAndFormulation(evalCandidate, target);
    return {
      bcsClass: bcs.bcsClass,
      doseNumberDo: bcs.doseNumberDo,
      foodEffectFold: bcs.foodEffectFold,
      recommendedSalt: bcs.saltOptions.find((s) => s.recommended)?.counterIon ?? bcs.saltOptions[0]?.counterIon ?? 'Free Form',
      enablingStrategyTitle: bcs.enablingStrategyTitle,
      excipientSystem: bcs.excipientSystem,
      baselineOralFPct: bcs.baselineOralFPct,
      formulatedOralFPct: bcs.formulatedOralFPct,
    };
  }, [dossier, topEvaluation, target]);

  const popPkSummary = useMemo(() => {
    const evalCandidate = dossier?.lead.evaluation ?? topEvaluation ?? null;
    if (!evalCandidate) return null;
    const sim = simulatePopPkAndPhase1Escalation(evalCandidate, target);
    return {
      designType: sim.designType,
      mabelStartDoseMg: sim.mabelStartDoseMg,
      recommendedRp2dMg: sim.recommendedRp2dMg,
      estimatedMtdMg: sim.estimatedMtdMg,
      therapeuticWindowFold: sim.therapeuticWindowFold,
      cypPmExposureFold: sim.cypPmExposureFold,
      companionDiagnostic: sim.cdxPlan.companionDiagnostic,
      pdBiomarker: sim.cdxPlan.pdBiomarker,
    };
  }, [dossier, topEvaluation, target]);

  const indGlpSummary = useMemo(() => {
    const evalCandidate = dossier?.lead.evaluation ?? topEvaluation ?? null;
    if (!evalCandidate) return null;
    const glp = simulateIndGlpToxAndGantt(evalCandidate, target);
    return {
      rat28dNoaelMgKg: glp.rat28dNoaelMgKg,
      nonRodentSpecies: glp.nonRodentSpecies,
      nonRodent28dNoaelMgKg: glp.nonRodent28dNoaelMgKg,
      hedSafetyMarginFold: glp.hedSafetyMarginFold,
      readinessVerdict: glp.readinessVerdict,
      totalTimelineMonths: glp.totalTimelineMonths,
      totalBudgetUsdK: glp.totalBudgetUsdK,
    };
  }, [dossier, topEvaluation, target]);

  const onTargetSafetySummary = useMemo(() => {
    const profile = evaluateOnTargetSafetyProfile(target);
    return {
      gwasEvidenceTier: profile.gwasEvidenceTier,
      pliScore: profile.pliScore,
      overallOnTargetRisk: profile.overallOnTargetRisk,
      summaryLine: profile.preIndSummary,
    };
  }, [target]);

  const v119Summaries = useMemo(() => {
    const evalCandidate = dossier?.lead.evaluation ?? topEvaluation ?? null;
    if (!evalCandidate) {
      return { clinicalDdiSummary: null, saltCmcSummary: null, phase2EnpvSummary: null };
    }
    const ddi = evaluateClinicalDdiProfile(evalCandidate, target);
    const cmc = evaluateSaltAndSolidStateCmc(evalCandidate, target);
    const p2 = evaluatePhase2AndEnpv(evalCandidate, target);
    return {
      clinicalDdiSummary: {
        fdaDdiVerdict: ddi.fdaDdiVerdict,
        ppiAcidReductionRisk: ddi.ppiAcidReductionRisk,
        ppiExposureDropPct: ddi.ppiExposureDropPct,
        cyp3a4R1: ddi.cypTable[0]?.fdaR1Ratio ?? 1.0,
        topRecommendation: ddi.protocolRecommendations[0] ?? 'Standard DDI phenotyping.',
      },
      saltCmcSummary: {
        topSaltRecommendation: cmc.topSaltRecommendation,
        foodEffectRatio: cmc.foodEffectRatio,
        foodEffectLabel: cmc.foodEffectLabel,
        shelfLifeReadiness: cmc.shelfLifeReadiness,
      },
      phase2EnpvSummary: {
        totalEnrolledN: p2.totalEnrolledN,
        totalScreenedN: p2.totalScreenedN,
        cumulativePosPct: p2.cumulativePosPct,
        baseEnpvUsdM: p2.baseEnpvUsdM,
        commercialVerdict: p2.commercialVerdict,
      },
    };
  }, [dossier, topEvaluation, target]);

  const v120Summaries = useMemo(() => {
    const evalCandidate = dossier?.lead.evaluation ?? topEvaluation ?? null;
    if (!evalCandidate) {
      return { pbpkSummary: null, ichM7Summary: null, reactiveDiliSummary: null };
    }
    const pbpk = evaluatePbpkTissueDistribution(evalCandidate, target);
    const m7 = evaluateIchM7Nitrosamine(evalCandidate, target);
    const dili = evaluateReactiveMetaboliteDili(evalCandidate, target);
    const primaryOrgan = pbpk.organs.find((o) => o.organId === pbpk.primaryTargetOrgan) ?? pbpk.organs[0];
    return {
      pbpkSummary: {
        cnsMpoScore: pbpk.cnsMpoScore,
        kpuuBrain: pbpk.kpuuBrain,
        vssLKg: pbpk.vssLKg,
        phospholipidosisFlag: pbpk.phospholipidosisFlag,
        primaryOrganName: primaryOrgan?.organName ?? 'Target Tissue',
        primaryOrganIc50Hours: primaryOrgan?.ic50CoverageHours ?? 0,
      },
      ichM7Summary: {
        cpcaCategory: m7.cpcaCategory,
        acceptableIntakeNgDay: m7.acceptableIntakeNgDay,
        apiLimitPpm: m7.apiLimitPpm,
        complianceVerdict: m7.complianceVerdict,
      },
      reactiveDiliSummary: {
        ruleOfTwoTriggered: dili.ruleOfTwoTriggered,
        dailyCovalentBurdenMg: dili.dailyCovalentBurdenMg,
        bsepIc50Um: dili.bsepIc50Um,
        idiliRiskScore: dili.idiliRiskScore,
        idiliVerdict: dili.idiliVerdict,
      },
    };
  }, [dossier, topEvaluation, target]);

  const v121Summaries = useMemo(() => {
    const evalCandidate = dossier?.lead.evaluation ?? topEvaluation ?? null;
    if (!evalCandidate) {
      return { foodPopSummary: null, ichS10S5Summary: null, cdxFunnelSummary: null };
    }
    const food = evaluateFoodEffectAndSpecialPop(evalCandidate, target);
    const s10s5 = evaluateIchS10S5Safety(evalCandidate, target);
    const cdx = evaluateCdxScreeningFunnel(evalCandidate, target);
    const sevHep = food.cohorts.find((c) => c.id === 'hepatic_severe');
    return {
      foodPopSummary: {
        fedAucRatio: food.fedAucRatio,
        foodDirective: food.foodDirective,
        feRenalFraction: food.feRenalFraction,
        severeHepaticDoseLabel: sevHep && sevHep.recommendedDoseMg > 0 ? `${sevHep.recommendedDoseMg} mg QD` : 'Avoid',
      },
      ichS10S5Summary: {
        peakUvNm: s10s5.peakUvNm,
        mecAt290To700LmolCm: s10s5.mecAt290To700LmolCm,
        phototoxVerdict: s10s5.phototoxVerdict,
        efdRiskBand: s10s5.efdRiskBand,
        wocbpContraceptionDays: s10s5.wocbpContraceptionDays,
      },
      cdxFunnelSummary: {
        biomarkerName: cdx.biomarkerName,
        totalScreenedN: cdx.totalScreenedN,
        screenFailureRatePct: cdx.screenFailureRatePct,
        diagnosticBudgetUsdK: cdx.diagnosticBudgetUsdK,
        estimatedEnrollmentMonths: cdx.estimatedEnrollmentMonths,
      },
    };
  }, [dossier, topEvaluation, target]);

  const preIndMarkdown = useMemo(
    () =>
      buildPreIndMarkdownDossier({
        target,
        diseaseQuery,
        dossier,
        topEvaluation,
        trials,
        evolution,
        bcsSummary,
        popPkSummary,
        indGlpSummary,
        onTargetSafetySummary,
        clinicalDdiSummary: v119Summaries.clinicalDdiSummary,
        saltCmcSummary: v119Summaries.saltCmcSummary,
        phase2EnpvSummary: v119Summaries.phase2EnpvSummary,
        pbpkSummary: v120Summaries.pbpkSummary,
        ichM7Summary: v120Summaries.ichM7Summary,
        reactiveDiliSummary: v120Summaries.reactiveDiliSummary,
        foodPopSummary: v121Summaries.foodPopSummary,
        ichS10S5Summary: v121Summaries.ichS10S5Summary,
        cdxFunnelSummary: v121Summaries.cdxFunnelSummary,
      }),
    [
      target,
      diseaseQuery,
      dossier,
      topEvaluation,
      trials,
      evolution,
      bcsSummary,
      popPkSummary,
      indGlpSummary,
      onTargetSafetySummary,
      v119Summaries,
      v120Summaries,
      v121Summaries,
    ]
  );

  const handleFetchTrials = async () => {
    const q = query.trim() || target.symbol;
    setLoading(true);
    setErrorMsg(null);
    try {
      const resp = await fetch(`/api/external/trials?q=${encodeURIComponent(q)}`);
      const data = (await resp.json()) as ClinicalTrialsSummary & { error?: string };
      if (!resp.ok) {
        throw new Error(data.error || `ClinicalTrials.gov query failed (${resp.status})`);
      }
      setTrials(data);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'ClinicalTrials lookup failed');
    } finally {
      setLoading(false);
    }
  };

  const handleExportMd = () => {
    const blob = new Blob([preIndMarkdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `PreIND-${target.symbol}-Markush-Dossier.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <section
      data-testid="clinical-trials-preind-card"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-blue-700" />
            <h3 className="text-sm font-bold text-slate-900">{copy.title}</h3>
          </div>
          <p className="text-xs text-slate-600 mt-1">{copy.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="export-preind-md-btn"
            onClick={handleExportMd}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{copy.exportMdBtn}</span>
          </button>
          <button
            type="button"
            data-testid="print-preind-btn"
            onClick={() => {
              setShowPreview(true);
              setTimeout(() => window.print(), 120);
            }}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-medium bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 transition-colors cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{copy.printPdfBtn}</span>
          </button>
        </div>
      </div>

      {/* Live Search Bar */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            data-testid="trials-query-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void handleFetchTrials();
            }}
            placeholder={copy.queryPlaceholder}
            aria-label={copy.queryPlaceholder}
            className="w-full h-9 pl-8 pr-3 rounded-lg border border-slate-300 text-xs text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
        <button
          type="button"
          data-testid="fetch-trials-btn"
          onClick={handleFetchTrials}
          disabled={loading}
          className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-lg text-xs font-semibold bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Globe className="w-3.5 h-3.5" />}
          <span>{loading ? copy.fetchingBtn : copy.fetchBtn}</span>
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          {errorMsg}
        </div>
      )}

      {!trials ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-center text-xs text-slate-600">
          {copy.emptyState}
        </div>
      ) : (
        <div className="space-y-3">
          {/* Phase distribution KPI strip */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-md bg-blue-50 border border-blue-200 text-blue-900 font-semibold">
              {copy.totalTrialsLabel}: {trials.totalFetched}
            </span>
            <span className="text-slate-500 text-[11px] font-medium">{copy.phaseDistLabel}:</span>
            {Object.entries(trials.phaseCounts).map(([phase, count]) => (
              <span
                key={phase}
                className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[11px] text-slate-800"
              >
                {phase}: {count}
              </span>
            ))}
          </div>

          {trials.studies.length > 0 && (
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table data-testid="trials-table" className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-600">
                    <th className="py-2 px-3 font-semibold">{copy.colNct}</th>
                    <th className="py-2 px-3 font-semibold">{copy.colStudy}</th>
                    <th className="py-2 px-3 font-semibold">{copy.colPhase}</th>
                    <th className="py-2 px-3 font-semibold">{copy.colStatus}</th>
                    <th className="py-2 px-3 font-semibold">{copy.colSponsor}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {trials.studies.map((st) => {
                    const safeHref = SAFE_NCT_URL_RE.test(st.url) ? st.url : undefined;
                    return (
                      <tr key={st.nctId} className="hover:bg-slate-50/70">
                        <td className="py-2 px-3 font-mono whitespace-nowrap">
                          {safeHref ? (
                            <a
                              href={safeHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-blue-700 hover:underline font-semibold"
                            >
                              <span>{st.nctId}</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          ) : (
                            <span>{st.nctId}</span>
                          )}
                        </td>
                        <td className="py-2 px-3">
                          <div className="font-medium text-slate-900 line-clamp-2">{st.title}</div>
                          {st.conditions.length > 0 && (
                            <div className="text-[10px] text-slate-500 mt-0.5">
                              {st.conditions.join(' · ')}
                            </div>
                          )}
                        </td>
                        <td className="py-2 px-3 font-mono text-[11px] whitespace-nowrap">
                          <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200">
                            {st.phase}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-[11px] whitespace-nowrap text-slate-700">
                          {st.status}
                        </td>
                        <td className="py-2 px-3 text-[11px] text-slate-600">{st.sponsor}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Pre-IND & Markush Claim Summary Collapsible Preview */}
      <div className="border-t border-slate-100 pt-3">
        <button
          type="button"
          onClick={() => setShowPreview((p) => !p)}
          aria-expanded={showPreview}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-blue-700 cursor-pointer"
        >
          <FileText className="w-3.5 h-3.5 text-blue-700" />
          <span>
            {copy.preIndPreviewTitle} ({showPreview ? '−' : '+'})
          </span>
        </button>

        {showPreview && (
          <pre
            data-testid="preind-markdown-preview"
            className="mt-2.5 p-3.5 rounded-lg bg-slate-900 text-slate-100 text-[11px] font-mono leading-relaxed whitespace-pre-wrap overflow-x-auto max-h-[340px]"
          >
            {preIndMarkdown}
          </pre>
        )}
      </div>
    </section>
  );
};
