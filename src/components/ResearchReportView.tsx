import React, { useMemo, useState } from 'react';
import { BrainCircuit, Download, ExternalLink, FileJson, Globe, Printer, Search } from 'lucide-react';
import { retrieveScientificEvidence } from '../scientific/predictions';
import { serializeResearchBundle } from '../scientific/leadOptimization';
import { useI18n } from '../i18n/I18nContext';
import { V14_TRANSLATIONS } from '../i18n/v14Translations';
import { V15_TRANSLATIONS } from '../i18n/v15Translations';
import { V18_TRANSLATIONS } from '../i18n/v18Translations';
import { V19_TRANSLATIONS } from '../i18n/v19Translations';
import { evaluateTppCompliance } from '../scientific/preclinicalEngine';
import {
  getLocalizedRagCorpus,
  getLocalizedTarget,
  localizeCandidateName,
  localizeDocument,
} from '../i18n/localizedDatasets';
import {
  formatLocalizedRationale,
  translateApplicabilityDomain,
  translateEvidenceType,
  translatePriorityTier,
  type TranslationDictionary,
} from '../i18n/translations';
import type { Locale } from '../i18n/types';
import type { GeminiResearchReport, ResearchProjectRun } from '../scientific/types';
import type { ChatTurn } from '../scientific/historyService';
import type { WetLabMeasurement } from '../scientific/dmtaEngine';
import type { MpoConfig } from '../scientific/medicinalChemistry';
import { ScientificAgentChat } from './ScientificAgentChat';
import { RedTeamAuditCard } from './RedTeamAuditCard';
import { ClinicalTrialsPreIndCard } from './ClinicalTrialsPreIndCard';

interface LivePubmedArticle {
  documentId: string;
  pmid: string;
  title: string;
  journal: string;
  pubdate: string;
  publicationYear: number;
  authors: string;
  sourceUrl: string;
}

interface ResearchReportViewProps {
  currentRun: ResearchProjectRun;
  researchGoal: string;
  reasoningMode: 'standard' | 'deep';
  onChangeReasoningMode: (mode: 'standard' | 'deep') => void;
  mpoConfig: MpoConfig;
  wetLabMeasurements: WetLabMeasurement[];
  onGenerateAiReport: () => Promise<void>;
  isGeneratingReport: boolean;
  reportError: string | null;
  chatTurns: ChatTurn[];
  isSendingChat: boolean;
  chatError: string | null;
  onSendChatMessage: (message: string) => Promise<void>;
  onClearChat: () => void;
}

function buildMarkdownExport(
  run: ResearchProjectRun,
  researchGoal: string,
  aiReport: GeminiResearchReport | null,
  locale: Locale,
  t: TranslationDictionary
): string {
  const locTarget = getLocalizedTarget(run.target, locale);
  const labels =
    locale === 'ja'
      ? {
          runId: 'タスク ID',
          target: '標的タンパク質',
          source: '構造出典',
          goal: '研究課題',
          time: '生成日時',
          s1: '1. 候補分子優先順位 (決定論的科学エンジン)',
          s2: '2. Scientific RAG 検索文献根拠',
          s3: '3. Gemini Scientific Agent 総合考察',
          formula: '分子式',
          disclaimer: '研究上の免責事項',
        }
      : locale === 'en'
        ? {
            runId: 'Run ID',
            target: 'Protein Target',
            source: 'Structure Source',
            goal: 'Research Objective',
            time: 'Generated At',
            s1: '1. Deterministic Candidate Prioritization',
            s2: '2. Scientific RAG Literature Evidence',
            s3: '3. Gemini Scientific Agent Synthesis',
            formula: 'Formula',
            disclaimer: 'Scientific Disclaimer',
          }
        : {
            runId: '任务 ID',
            target: '蛋白靶点',
            source: '结构来源',
            goal: '研究问题',
            time: '生成时间',
            s1: '1. 候选分子优先级排序 (确定性科学引擎)',
            s2: '2. Scientific RAG 检索文献证据',
            s3: '3. Gemini Scientific Agent 综合研判',
            formula: '分子式',
            disclaimer: '科研声明',
          };

  const lines: string[] = [
    `# ${t.report.mdHeading}`,
    ``,
    `- **${labels.runId}**: ${run.researchId}`,
    `- **${labels.target}**: ${locTarget.symbol} (${locTarget.name})`,
    `- **${labels.source}**: UniProt ${locTarget.uniprotId} / PDB ${locTarget.pdbId}`,
    `- **${labels.goal}**: ${researchGoal}`,
    `- **${labels.time}**: ${new Date().toISOString()}`,
    ``,
    `## ${labels.s1}`,
    ``,
    `| ${t.workspace.colRank} | ${t.workspace.colCandidate} | ${labels.formula} | ${t.workspace.colMw} | ${t.workspace.colEsol} | ${t.workspace.colTox21} | ${t.predictions.colAd} | ${t.predictions.colScore} | ${t.report.colTier} |`,
    `| --- | --- | --- | ---: | ---: | ---: | --- | ---: | --- |`,
    ...run.evaluations.map(
      (e) =>
        `| #${e.rank} | ${localizeCandidateName(e.moleculeId, e.name, locale)} | ${e.descriptors.formula} | ${e.descriptors.molecularWeight} | ${e.esol.logS} ± ${e.esol.uncertainty} | ${(e.tox21.overallRiskScore * 100).toFixed(1)}% | ${translateApplicabilityDomain(e.esol.applicabilityDomain, locale)} | ${e.compositeScore} | ${translatePriorityTier(e.priorityTier, locale)} |`
    ),
    ``,
    `## ${labels.s2}`,
    ``,
    ...run.retrievedDocuments.map((rawDoc) => {
      const d = localizeDocument(rawDoc, locale);
      return `- **[${d.documentId}] (${d.source} ${d.pmid}, ${d.publicationYear}, ${translateEvidenceType(d.evidenceType, locale)})**: ${d.title}\n  > ${d.text}`;
    }),
  ];

  if (aiReport) {
    lines.push(
      ``,
      `## ${labels.s3} (${aiReport.generatedByModel})`,
      ``,
      aiReport.executiveSummary,
      ``,
      `### ${t.report.keyFindings}`,
      ...aiReport.keyFindings.map((f) => `- ${f}`),
      ``,
      `### ${t.report.uncertaintyTitle}`,
      aiReport.uncertaintyAndDomainNote,
      ``,
      `### ${t.report.nextExperiments}`,
      ...aiReport.recommendedExperiments.map((r) => `- ${r}`),
      ``,
      `> **${labels.disclaimer}**: ${aiReport.scientificDisclaimer}`
    );
  } else {
    lines.push(``, `> **${labels.disclaimer}**: ${t.report.mdDisclaimer}`);
  }

  return lines.join('\n');
}

export const ResearchReportView: React.FC<ResearchReportViewProps> = ({
  currentRun,
  researchGoal,
  reasoningMode,
  onChangeReasoningMode,
  mpoConfig,
  wetLabMeasurements,
  onGenerateAiReport,
  isGeneratingReport,
  reportError,
  chatTurns,
  isSendingChat,
  chatError,
  onSendChatMessage,
  onClearChat,
}) => {
  const { locale, t } = useI18n();
  const v14 = V14_TRANSLATIONS[locale];
  const v15 = V15_TRANSLATIONS[locale].deepReasoning;
  const v18 = V18_TRANSLATIONS[locale];
  const v19 = V19_TRANSLATIONS[locale];
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState('ALL');
  const [evidenceFilter, setEvidenceFilter] = useState('ALL');
  const [livePubmed, setLivePubmed] = useState<LivePubmedArticle[]>([]);
  const [isLoadingPubmed, setIsLoadingPubmed] = useState(false);
  const [pubmedError, setPubmedError] = useState<string | null>(null);

  const tppSummary = useMemo(
    () =>
      evaluateTppCompliance(
        currentRun.evaluations,
        currentRun.target,
        mpoConfig,
        wetLabMeasurements
      ),
    [currentRun.evaluations, currentRun.target, mpoConfig, wetLabMeasurements]
  );

  const localizedCorpus = useMemo(() => getLocalizedRagCorpus(locale), [locale]);

  const filteredDocs = useMemo(() => {
    return retrieveScientificEvidence(localizedCorpus, {
      targetId: currentRun.target.targetId,
      moleculeNames: currentRun.evaluations.map((e) => e.name),
      freeText: searchQuery,
      sourceFilter,
      evidenceFilter,
    });
  }, [localizedCorpus, currentRun.target.targetId, currentRun.evaluations, searchQuery, sourceFilter, evidenceFilter]);

  const handleExportMarkdown = () => {
    const md = buildMarkdownExport(currentRun, researchGoal, currentRun.aiReport, locale, t);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${currentRun.researchId}_${currentRun.target.symbol}_report_${locale}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportProjectBundle = () => {
    const json = serializeResearchBundle({
      researchId: currentRun.researchId,
      locale,
      target: currentRun.target,
      researchGoal,
      candidates: currentRun.evaluations.map((e) => ({
        id: e.moleculeId,
        name: e.name,
        smiles: e.smiles,
      })),
      aiReport: currentRun.aiReport,
      chatTurns,
      wetLabMeasurements,
      mpoProfileId: mpoConfig.profileId,
    });
    const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${currentRun.researchId}_${currentRun.target.symbol}_bundle.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintPdf = () => {
    window.print();
  };

  const handleFetchLivePubmed = async () => {
    setIsLoadingPubmed(true);
    setPubmedError(null);
    try {
      const q = `${currentRun.target.symbol} small molecule`;
      const resp = await fetch(`/api/external/pubmed?q=${encodeURIComponent(q)}`);
      const data = await resp.json();
      if (!resp.ok) {
        setPubmedError(data.error ?? `HTTP ${resp.status}`);
        return;
      }
      setLivePubmed(Array.isArray(data.articles) ? data.articles : []);
    } catch {
      setPubmedError('Unable to reach live PubMed proxy.');
    } finally {
      setIsLoadingPubmed(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1.5 max-w-3xl">
          <p className="text-xs font-medium text-slate-500">
            {t.report.kickerPrefix}{' '}
            <span className="font-mono text-slate-800">{currentRun.researchId}</span>
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {currentRun.target.symbol} {t.report.titleSuffix}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            {t.report.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
          <button
            type="button"
            data-testid="print-pdf-report-btn"
            onClick={handlePrintPdf}
            className="px-3 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{v14.exportPrint.printPdfBtn}</span>
          </button>
          <button
            type="button"
            data-testid="export-json-bundle-report-btn"
            onClick={handleExportProjectBundle}
            className="px-3 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <FileJson className="w-3.5 h-3.5" />
            <span>{v14.exportPrint.exportBundleBtn}</span>
          </button>
          <button
            type="button"
            onClick={handleExportMarkdown}
            className="px-3 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t.report.exportMdBtn}</span>
          </button>
          <div
            role="group"
            aria-label={v15.modeLabel}
            data-testid="reasoning-mode-toggle"
            className="inline-flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-md"
          >
            <button
              type="button"
              onClick={() => onChangeReasoningMode('standard')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                reasoningMode === 'standard'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {v15.standardBtn}
            </button>
            <button
              type="button"
              data-testid="reasoning-mode-deep-btn"
              onClick={() => onChangeReasoningMode('deep')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                reasoningMode === 'deep'
                  ? 'bg-blue-700 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BrainCircuit className="w-3.5 h-3.5" />
              <span>{v15.deepBtn}</span>
            </button>
          </div>
          <button
            type="button"
            onClick={onGenerateAiReport}
            disabled={isGeneratingReport}
            className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 rounded-md transition-colors cursor-pointer whitespace-nowrap"
          >
            {isGeneratingReport ? t.report.generatingAiBtn : t.report.generateAiBtn}
          </button>
        </div>
      </div>

      {/* DMTA Wet-Lab & MPO Context Sync Banner */}
      <div
        data-testid="report-dmta-sync-banner"
        className="flex flex-wrap items-center justify-between gap-3 bg-blue-50/70 border border-blue-200 rounded-lg px-4 py-3 text-xs"
      >
        <div className="space-y-0.5">
          <div className="font-semibold text-blue-900">
            {v18.dmtaSync.reportBannerTitle}
          </div>
          <div className="text-blue-800/80">{v18.dmtaSync.reportBannerSubtitle}</div>
        </div>
        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
          <span className="px-2 py-0.5 rounded bg-white border border-blue-200 text-blue-800 font-semibold">
            MPO: {v18.mpo.presets[mpoConfig.profileId].label}
          </span>
          <span className="px-2 py-0.5 rounded bg-white border border-blue-200 text-emerald-800 font-semibold">
            Wet-Lab: {wetLabMeasurements.length} / {currentRun.evaluations.length}
          </span>
          <span className="px-2 py-0.5 rounded bg-white border border-blue-200 text-slate-800 font-semibold">
            {v19.tpp.reportTppSyncPrefix}: {tppSummary.readyCount}/{tppSummary.rows.length} (Veto {tppSummary.vetoedCount})
          </span>
        </div>
      </div>

      {/* Gemini Scientific Agent Report Section */}
      <section
        aria-label={t.report.sec01Title}
        className="bg-white border border-slate-200 rounded-lg p-6 space-y-5"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {t.report.sec01Title}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {t.report.sec01Subtitle}
            </p>
          </div>
          {currentRun.aiReport && (
            <div className="flex items-center gap-2 text-xs font-mono text-slate-500">
              <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-sans text-[11px]">
                {currentRun.aiReport.reasoningMode === 'deep' ? v15.deepBadge : v15.standardBadge}
              </span>
              <span>
                {t.report.modelLabel}{currentRun.aiReport.generatedByModel}
              </span>
            </div>
          )}
        </div>

        {reportError && (
          <div
            role="alert"
            className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-md p-4 leading-relaxed"
          >
            ✖ {reportError}
          </div>
        )}

        {isGeneratingReport ? (
          <div className="space-y-3 py-4" aria-live="polite">
            <div className="h-4 w-3/4 bg-slate-100 rounded" />
            <div className="h-4 w-full bg-slate-100 rounded" />
            <div className="h-4 w-5/6 bg-slate-100 rounded" />
            <p className="text-xs text-slate-500 pt-1">
              {t.report.loadingTextPrefix} {filteredDocs.length} {t.report.loadingTextMid} {t.report.loadingTextSuffix}
            </p>
          </div>
        ) : currentRun.aiReport ? (
          <div className="space-y-5 text-sm text-slate-700 leading-relaxed">
            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold text-slate-900">{t.report.execSummary}</h3>
              <p className="text-slate-700">{currentRun.aiReport.executiveSummary}</p>
            </div>

            {currentRun.aiReport.reasoningTrace && currentRun.aiReport.reasoningTrace.length > 0 && (
              <div
                data-testid="ai-reasoning-trace"
                className="pt-3 border-t border-slate-100 space-y-3"
              >
                <div>
                  <h3 className="text-xs font-semibold text-slate-900">{v15.traceTitle}</h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">{v15.traceSubtitle}</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {currentRun.aiReport.reasoningTrace.map((step, idx) => (
                    <div
                      key={idx}
                      className="border border-slate-200 bg-slate-50/70 rounded-md p-3 space-y-1.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">
                          {idx + 1}. {step.stage}
                        </span>
                        <span className="font-mono text-[11px] font-semibold text-blue-700 shrink-0">
                          {v15.confidenceLabel} {Math.round(step.confidencePct)}%
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 leading-relaxed">{step.evidence}</p>
                      <p className="text-[11px] font-medium text-slate-900 leading-relaxed">
                        → {step.conclusion}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-slate-100">
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-slate-900">{t.report.keyFindings}</h3>
                <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
                  {currentRun.aiReport.keyFindings.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-slate-900">{t.report.nextExperiments}</h3>
                <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
                  {currentRun.aiReport.recommendedExperiments.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-100">
              <h3 className="text-xs font-semibold text-slate-900">{t.report.perCandidateTitle}</h3>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-md">
                {currentRun.aiReport.candidateRationales.map((cr, idx) => (
                  <div key={idx} className="p-3 text-xs space-y-1">
                    <div className="font-semibold text-slate-900">{cr.moleculeName}</div>
                    <p className="text-slate-700">{cr.assessment}</p>
                    <p className="text-amber-800">{t.report.cautionPrefix}{cr.caution}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs bg-slate-50 border border-slate-200 rounded-md p-4">
              <div>
                <span className="font-semibold text-slate-900">{t.report.uncertaintyTitle}</span>
                <p className="text-slate-600 mt-1">
                  {currentRun.aiReport.uncertaintyAndDomainNote}
                </p>
              </div>
              <div>
                <span className="font-semibold text-slate-900">{t.report.citationsTitle}</span>
                <p className="font-mono text-slate-600 mt-1">
                  {t.report.citedPrefix}{currentRun.aiReport.citedDocumentIds.join(', ') || t.report.citedFallback}
                </p>
                <p className="text-slate-600 mt-1">
                  {currentRun.aiReport.scientificDisclaimer}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1 max-w-2xl">
              <p className="text-sm font-medium text-slate-900">
                {t.report.readyPromptTitle}
              </p>
              <p className="text-xs text-slate-500">
                {t.report.readyPromptDescPrefix} {currentRun.evaluations.length} {t.report.readyPromptDescMid} {filteredDocs.length} {t.report.readyPromptDescSuffix}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Adversarial Red-Team Critic & Pro/Con Evidence Matrix */}
      <RedTeamAuditCard
        evaluations={currentRun.evaluations}
        target={currentRun.target}
        aiCritique={currentRun.aiReport?.redTeamCritique ?? null}
      />

      {/* Interactive Scientific Agent Dialogue */}
      <ScientificAgentChat
        turns={chatTurns}
        isSending={isSendingChat}
        error={chatError}
        onSendMessage={onSendChatMessage}
        onClearChat={onClearChat}
      />

      {/* Deterministic Structured Research Summary + Candidate Prioritization */}
      <section
        aria-label={t.report.sec02Title}
        className="bg-white border border-slate-200 rounded-lg p-6 space-y-4"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">
            {t.report.sec02Title}
          </h2>
          <span className="text-xs text-slate-500">
            {t.report.weightsNote}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] text-slate-500">
                <th className="py-2 pr-3">{t.workspace.colRank}</th>
                <th className="py-2 px-3">{t.workspace.colCandidate}</th>
                <th className="py-2 px-3">{t.report.colTier}</th>
                <th className="py-2 px-3 text-right">{t.predictions.colScore}</th>
                <th className="py-2 px-3 text-right">{t.report.colEvidence}</th>
                <th className="py-2 pl-3">{t.report.colRationale}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {currentRun.evaluations.map((ev) => (
                <tr key={ev.moleculeId}>
                  <td className="py-3 pr-3 font-mono font-semibold tabular-nums text-slate-900">
                    #{ev.rank}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <div className="font-semibold text-slate-900">
                      {localizeCandidateName(ev.moleculeId, ev.name, locale)}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500">{ev.moleculeId}</div>
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <span
                      className={
                        ev.priorityTier === '优先推进'
                          ? 'text-emerald-700 font-medium'
                          : ev.priorityTier === '备选优化'
                            ? 'text-amber-700 font-medium'
                            : 'text-rose-700 font-medium'
                      }
                    >
                      {ev.priorityTier === '优先推进'
                        ? '● '
                        : ev.priorityTier === '备选优化'
                          ? '▲ '
                          : '✖ '}
                      {translatePriorityTier(ev.priorityTier, locale)}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                    {ev.compositeScore.toFixed(1)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                    {ev.evidenceCount} {t.workspace.paperUnit}
                  </td>
                  <td className="py-3 pl-3 text-slate-600">
                    {formatLocalizedRationale(ev, locale)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">
          {t.report.boundaryNotePrefix} {currentRun.target.symbol} {t.report.boundaryNoteSuffix}
        </p>
      </section>

      {/* Scientific RAG Literature Evidence Explorer */}
      <section
        aria-label={t.report.sec03TitlePrefix}
        className="bg-white border border-slate-200 rounded-lg p-6 space-y-4"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {t.report.sec03TitlePrefix} ({filteredDocs.length} {t.report.sec03Unit})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {t.report.sec03Subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <label htmlFor="rag-search-input" className="sr-only">
                {t.report.searchSr}
              </label>
              <input
                id="rag-search-input"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.report.searchPlaceholder}
                className="h-9 pl-8 pr-3 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600 w-52"
              />
            </div>

            <select
              aria-label={t.report.sourceFilterAria}
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="h-9 px-2.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            >
              <option value="ALL">{t.report.allSources}</option>
              <option value="PubMed">PubMed</option>
              <option value="ChEMBL">ChEMBL</option>
              <option value="UniProt">UniProt</option>
            </select>

            <select
              aria-label={t.report.evidenceFilterAria}
              value={evidenceFilter}
              onChange={(e) => setEvidenceFilter(e.target.value)}
              className="h-9 px-2.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            >
              <option value="ALL">{t.report.allEvidence}</option>
              <option value="实验验证">{translateEvidenceType('实验验证', locale)}</option>
              <option value="临床前数据">{translateEvidenceType('临床前数据', locale)}</option>
              <option value="计算研究">{translateEvidenceType('计算研究', locale)}</option>
            </select>

            <button
              type="button"
              data-testid="fetch-live-pubmed-btn"
              onClick={handleFetchLivePubmed}
              disabled={isLoadingPubmed}
              className="h-9 px-3 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap no-print"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>
                {isLoadingPubmed ? v14.liveLookup.livePubmedLoading : v14.liveLookup.livePubmedBtn}
              </span>
            </button>
          </div>
        </div>

        {pubmedError && (
          <div role="alert" className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded px-3 py-2">
            ✖ {pubmedError}
          </div>
        )}

        {livePubmed.length > 0 && (
          <div
            data-testid="live-pubmed-results"
            className="border border-blue-200 bg-blue-50/40 rounded-md p-3.5 space-y-2.5"
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-blue-900">
                {v14.liveLookup.livePubmedTitle} ({livePubmed.length}{' '}
                {v14.liveLookup.livePubmedCountSuffix})
              </span>
              <span className="font-mono text-[10px] text-blue-700">NCBI E-utilities</span>
            </div>
            <div className="divide-y divide-blue-100">
              {livePubmed.map((art) => (
                <div key={art.documentId} className="py-2 first:pt-0 last:pb-0 flex items-start justify-between gap-3 text-xs">
                  <div className="space-y-0.5">
                    <div className="font-medium text-slate-900">{art.title}</div>
                    <div className="text-[11px] font-mono text-slate-500">
                      PMID {art.pmid} · {art.journal} ({art.pubdate}) · {art.authors}
                    </div>
                  </div>
                  <a
                    href={art.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] font-mono text-blue-700 hover:underline inline-flex items-center gap-1 shrink-0"
                  >
                    <span>PubMed</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              ))}
            </div>
          </div>
        )}

        {filteredDocs.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500 border border-slate-100 rounded-md">
            {t.report.emptyDocs}
          </div>
        ) : (
          <div className="divide-y divide-slate-200 border border-slate-200 rounded-md">
            {filteredDocs.map((doc) => (
              <article key={doc.documentId} className="p-4 space-y-2 hover:bg-slate-50/70">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="text-xs text-slate-500 font-mono">
                    <span className="font-semibold text-slate-900">{doc.documentId}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{doc.source} {doc.pmid}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{doc.publicationYear}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span className="font-sans text-slate-700 font-medium">
                      {translateEvidenceType(doc.evidenceType, locale)}
                    </span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{doc.chunkId}</span>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <span className="font-mono tabular-nums text-blue-700 font-medium">
                      {t.report.relevanceLabel} {(doc.relevanceScore * 100).toFixed(0)}%
                    </span>
                    <a
                      href={doc.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-slate-500 hover:text-blue-700"
                    >
                      <span>{t.report.sourceLink}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
                <h3 className="text-sm font-semibold text-slate-900">{doc.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{doc.text}</p>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* v1.14.0: Live ClinicalTrials.gov v2 Competitive Pipeline & Pre-IND / Markush Dossier */}
      <ClinicalTrialsPreIndCard
        key={currentRun.target.targetId}
        target={currentRun.target}
        diseaseQuery={researchGoal}
        topEvaluation={currentRun.evaluations[0] ?? null}
      />
    </div>
  );
};
