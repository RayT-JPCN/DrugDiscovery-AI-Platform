import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Layers,
  Presentation,
  Printer,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { localizeCandidateName } from '../i18n/localizedDatasets';
import { analyzeMolecule } from '../scientific/smiles';
import { runMolecularDocking } from '../scientific/docking';
import { generateMoaGuidedAnalogs } from '../scientific/moaLeadOptimizer';
import type { ResearchProjectRun } from '../scientific/types';
import { Molecule2DViewer } from './Molecule2DViewer';

interface BoardroomSlideDeckModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentRun: ResearchProjectRun;
  researchGoal: string;
}

const SLIDE_TITLES_ZH = [
  '01 立项靶点与机制',
  '02 Top 5 候选矩阵',
  '03 机制先导优化',
  '04 3D 口袋相互作用',
  '05 决策门控与文献',
];

const SLIDE_TITLES_EN = [
  '01 Target & MoA',
  '02 Top 5 Matrix',
  '03 Lead Optimization',
  '04 3D Pocket PLIP',
  '05 Decision & Evidence',
];

export const BoardroomSlideDeckModal: React.FC<BoardroomSlideDeckModalProps> = ({
  isOpen,
  onClose,
  currentRun,
  researchGoal,
}) => {
  const { locale } = useI18n();
  const isEn = locale === 'en';
  const [slideIdx, setSlideIdx] = useState(0);
  const [showAllSlides, setShowAllSlides] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setSlideIdx(0);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') setSlideIdx((s) => Math.min(4, s + 1));
      else if (e.key === 'ArrowLeft') setSlideIdx((s) => Math.max(0, s - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const top5 = useMemo(() => currentRun.evaluations.slice(0, 5), [currentRun.evaluations]);
  const lead = top5[0] ?? null;

  const parsedLead = useMemo(() => {
    if (!lead) return null;
    const res = analyzeMolecule(lead.smiles, { name: lead.name });
    return res.success ? res : null;
  }, [lead]);

  const leadDocking = useMemo(() => {
    if (!lead) return null;
    return runMolecularDocking(lead, currentRun.target);
  }, [lead, currentRun.target]);

  const moaOptTarget = useMemo(() => {
    const vetoed = currentRun.evaluations.find(
      (e) => e.mechanismProfile?.verdict === 'LIABILITY_VETO'
    );
    return vetoed ?? lead;
  }, [currentRun.evaluations, lead]);

  const moaProposals = useMemo(() => {
    if (!moaOptTarget) return [];
    return generateMoaGuidedAnalogs(moaOptTarget, currentRun.target).analogs.slice(0, 3);
  }, [moaOptTarget, currentRun.target]);

  const decisionSummary = useMemo(() => {
    const evals = currentRun.evaluations;
    const optimalCount = evals.filter((e) => e.mechanismProfile?.verdict === 'OPTIMAL').length;
    const vetoCount = evals.filter((e) => e.mechanismProfile?.verdict === 'LIABILITY_VETO').length;
    const lowToxCount = evals.filter((e) => e.tox21.overallRiskLevel === '低风险').length;
    const topScore = lead?.compositeScore ?? 0;

    const gate: 'GO' | 'HOLD' | 'KILL' =
      topScore >= 72 && lead?.mechanismProfile?.verdict !== 'LIABILITY_VETO' && lead?.tox21.overallRiskScore < 0.45
        ? 'GO'
        : topScore >= 55
          ? 'HOLD'
          : 'KILL';

    return { optimalCount, vetoCount, lowToxCount, totalCount: evals.length, topScore, gate };
  }, [currentRun.evaluations, lead]);

  if (!isOpen || !lead) return null;

  const slideLabels = isEn ? SLIDE_TITLES_EN : SLIDE_TITLES_ZH;
  const generatedDate = new Date().toISOString().slice(0, 10);

  const handleExportMarkdown = () => {
    const lines = [
      `# ${currentRun.target.symbol} — Executive Drug Discovery Boardroom Deck`,
      `Generated: ${generatedDate} | Research ID: ${currentRun.researchId}`,
      '',
      `## Slide 1: Target & Clinical MoA Thesis`,
      `- Target: ${currentRun.target.symbol} (${currentRun.target.name})`,
      `- UniProt: ${currentRun.target.uniprotId} | PDB: ${currentRun.target.pdbId} | AlphaFold pLDDT: ${currentRun.target.pLddtScore}`,
      `- Disease Area: ${currentRun.target.diseaseArea}`,
      `- Goal: ${researchGoal}`,
      `- Pocket Note: ${currentRun.target.bindingPocketNote}`,
      '',
      `## Slide 2: Top 5 Ranked Candidates`,
      `| Rank | Name | MPO | MoA Verdict | MW (Da) | ESOL LogS | Tox21 % |`,
      `|---:|---|---:|---|---:|---:|---:|`,
      ...top5.map(
        (ev) =>
          `| #${ev.rank} | ${ev.name} | ${ev.compositeScore.toFixed(1)} | ${ev.mechanismProfile?.verdict ?? 'N/A'} | ${ev.descriptors.molecularWeight.toFixed(1)} | ${ev.esol.logS.toFixed(2)} | ${(ev.tox21.overallRiskScore * 100).toFixed(1)}% |`
      ),
      '',
      `## Slide 3: MoA Lead Optimization Gains (${moaOptTarget?.name ?? lead.name})`,
      ...moaProposals.map(
        (p, i) =>
          `${i + 1}. **${isEn ? p.nameEn : p.nameZh}** — Score ${p.evaluation.compositeScore.toFixed(1)} (Δ${p.deltaCompositeScore >= 0 ? '+' : ''}${p.deltaCompositeScore.toFixed(1)}), MoA Δ${p.deltaMoaScore >= 0 ? '+' : ''}${p.deltaMoaScore.toFixed(1)}, LogS Δ${p.deltaLogS >= 0 ? '+' : ''}${p.deltaLogS.toFixed(2)}`
      ),
      '',
      `## Slide 4: 3D Pocket Binding Profile (${lead.name})`,
      leadDocking
        ? `- Best Docking ΔG: ${leadDocking.bestAffinityKcalMol.toFixed(2)} kcal/mol | Est. Ki: ${leadDocking.estimatedKiNm.toFixed(1)} nM | LE: ${leadDocking.ligandEfficiency.toFixed(3)}`
        : '- Docking data unavailable',
      ...(leadDocking?.residues.slice(0, 6).map(
        (r) => `- ${r.label} (${r.interactionType}, ${r.distanceAngstrom.toFixed(2)} Å)`
      ) ?? []),
      '',
      `## Slide 5: Go / Hold / Kill Gate & Evidence`,
      `- Recommendation: **${decisionSummary.gate}** (Lead MPO ${decisionSummary.topScore.toFixed(1)}/100)`,
      `- Library Triage: ${decisionSummary.totalCount} total · ${decisionSummary.optimalCount} MoA Optimal · ${decisionSummary.lowToxCount} Low-Tox · ${decisionSummary.vetoCount} Mechanism Veto`,
      ...currentRun.retrievedDocuments.slice(0, 4).map((doc) => `- [${doc.pmid}] ${doc.title} (${doc.source}, ${doc.publicationYear})`),
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${currentRun.target.symbol}_${currentRun.researchId}_Boardroom_Deck.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintPdf = () => {
    setShowAllSlides(true);
    window.setTimeout(() => {
      window.print();
    }, 120);
  };

  const slideVisible = (idx: number) => showAllSlides || slideIdx === idx;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Printable Boardroom Slide Deck' : '一键立项汇报多页幻灯片 (PDF / PPT 排版)'}
      data-testid="boardroom-slide-deck-modal"
      className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-2 sm:p-5 overflow-y-auto print:static print:inset-auto print:bg-white print:p-0 print:block"
    >
      <div className="w-full max-w-5xl bg-white rounded-xl border border-slate-700 shadow-2xl overflow-hidden flex flex-col max-h-[93vh] print:max-h-none print:border-0 print:shadow-none print:rounded-none">
        {/* Top Presentation Chrome (Hidden on Print) */}
        <div className="bg-slate-900 text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-2.5 min-w-0">
            <Presentation className="w-4 h-4 text-sky-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-sm font-bold truncate">
                {isEn
                  ? `Boardroom Project Briefing Deck · ${currentRun.target.symbol}`
                  : `立项汇报多页幻灯片 · ${currentRun.target.symbol} (${currentRun.researchId})`}
              </div>
              <div className="text-[11px] font-mono text-slate-300 truncate">
                5 Slides · {decisionSummary.totalCount} Candidates · {generatedDate}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="boardroom-layout-toggle"
              onClick={() => setShowAllSlides((v) => !v)}
              className="h-8 px-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded-md cursor-pointer whitespace-nowrap"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>
                {showAllSlides
                  ? isEn
                    ? 'Single Slide'
                    : '单页翻阅'
                  : isEn
                    ? 'All 5 Slides'
                    : '展开全部 5 页'}
              </span>
            </button>
            <button
              type="button"
              data-testid="boardroom-export-md-btn"
              onClick={handleExportMarkdown}
              className="h-8 px-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded-md cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Markdown</span>
            </button>
            <button
              type="button"
              data-testid="boardroom-print-pdf-btn"
              onClick={handlePrintPdf}
              className="h-8 px-3 inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-md cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{isEn ? 'Print / Save PDF' : '打印 / 导出 PDF'}</span>
            </button>
            <button
              type="button"
              data-testid="boardroom-close-btn"
              onClick={onClose}
              aria-label="Close"
              className="h-8 w-8 inline-flex items-center justify-center rounded-md bg-slate-800 hover:bg-rose-700 text-slate-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Slide Tabs (Hidden on Print) */}
        {!showAllSlides && (
          <div className="bg-slate-100 border-b border-slate-200 px-4 py-2 flex items-center gap-1.5 overflow-x-auto print:hidden">
            {slideLabels.map((label, idx) => (
              <button
                key={label}
                type="button"
                data-testid={`boardroom-slide-tab-${idx}`}
                onClick={() => setSlideIdx(idx)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer transition-colors ${
                  slideIdx === idx
                    ? 'bg-blue-700 text-white'
                    : 'bg-white text-slate-700 hover:bg-slate-200/70 border border-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {/* Slides Container */}
        <div className="flex-1 overflow-y-auto p-6 space-y-8 bg-white print:overflow-visible print:p-4">
          {/* SLIDE 1 */}
          {slideVisible(0) && (
            <section
              data-testid="boardroom-slide-0"
              className="border border-slate-200 rounded-xl p-6 space-y-5 bg-white print:border-0 print:break-after-page"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 pb-3">
                <div>
                  <div className="text-[11px] font-mono uppercase tracking-wider text-blue-700 font-semibold">
                    SLIDE 01 / 05 · TARGET BIOLOGY & CLINICAL MoA THESIS
                  </div>
                  <h2 className="text-xl font-bold text-slate-900 mt-0.5">
                    {currentRun.target.symbol} — {currentRun.target.name}
                  </h2>
                </div>
                <span className="px-2.5 py-1 text-xs font-mono font-semibold bg-slate-100 text-slate-800 border border-slate-200 rounded">
                  {currentRun.target.diseaseArea}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                  <div className="text-[11px] text-slate-500">UniProt / PDB</div>
                  <div className="text-sm font-mono font-bold text-slate-900 mt-1">
                    {currentRun.target.uniprotId} · {currentRun.target.pdbId}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                  <div className="text-[11px] text-slate-500">AlphaFold pLDDT</div>
                  <div className="text-lg font-mono font-bold text-teal-700 mt-0.5">
                    {currentRun.target.pLddtScore}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                  <div className="text-[11px] text-slate-500">
                    {isEn ? 'Screened Library' : '本轮评估候选池'}
                  </div>
                  <div className="text-lg font-mono font-bold text-slate-900 mt-0.5">
                    {decisionSummary.totalCount}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                  <div className="text-[11px] text-slate-500">
                    {isEn ? 'Top Lead MPO' : '头号先导 MPO'}
                  </div>
                  <div className="text-lg font-mono font-bold text-blue-700 mt-0.5">
                    {decisionSummary.topScore.toFixed(1)} / 100
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-4 space-y-1.5 text-xs text-slate-800">
                <div className="font-bold text-blue-950">
                  {isEn ? 'Research Objective & Therapeutic Hypothesis' : '研究立项目标与治疗假设'}
                </div>
                <p className="leading-relaxed">{researchGoal}</p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-1 text-xs text-slate-700">
                <div className="font-semibold text-slate-900">
                  {isEn ? 'Structural Pocket & Mechanism Notes' : '结合口袋与药理机制摘要'}
                </div>
                <p className="leading-relaxed">{currentRun.target.bindingPocketNote}</p>
              </div>
            </section>
          )}

          {/* SLIDE 2 */}
          {slideVisible(1) && (
            <section
              data-testid="boardroom-slide-1"
              className="border border-slate-200 rounded-xl p-6 space-y-5 bg-white print:border-0 print:break-after-page"
            >
              <div className="border-b border-slate-200 pb-3">
                <div className="text-[11px] font-mono uppercase tracking-wider text-blue-700 font-semibold">
                  SLIDE 02 / 05 · TOP 5 PRIORITIZED CANDIDATE MATRIX
                </div>
                <h2 className="text-xl font-bold text-slate-900 mt-0.5">
                  {isEn
                    ? `Top 5 Ranked Candidates & #1 Lead Structure (${lead.name})`
                    : `前 5 位先导候选分子多维评分矩阵与头号先导结构`}
                </h2>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                <div className="lg:col-span-4 border border-slate-200 rounded-lg p-3 bg-slate-50/40">
                  <div className="text-xs font-bold text-slate-900 mb-1.5">
                    #1 {localizeCandidateName(lead.moleculeId, lead.name, locale)} ({lead.descriptors.formula})
                  </div>
                  {parsedLead ? (
                    <Molecule2DViewer
                      graph={parsedLead.graph}
                      formula={lead.descriptors.formula}
                      heightClass="h-[190px]"
                      compact
                    />
                  ) : (
                    <div className="h-[190px] flex items-center justify-center text-xs font-mono text-slate-500">
                      {lead.smiles}
                    </div>
                  )}
                </div>

                <div className="lg:col-span-8 overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-600">
                        <th className="py-2 px-2.5">#</th>
                        <th className="py-2 px-2.5">{isEn ? 'Candidate' : '候选分子'}</th>
                        <th className="py-2 px-2.5 text-right">MPO</th>
                        <th className="py-2 px-2.5">MoA</th>
                        <th className="py-2 px-2.5 text-right">MW</th>
                        <th className="py-2 px-2.5 text-right">LogS</th>
                        <th className="py-2 px-2.5 text-right">Tox21</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                      {top5.map((ev) => (
                        <tr key={ev.moleculeId}>
                          <td className="py-2 px-2.5 font-bold text-slate-900">#{ev.rank}</td>
                          <td className="py-2 px-2.5 font-sans font-medium text-slate-900">
                            {localizeCandidateName(ev.moleculeId, ev.name, locale)}
                          </td>
                          <td className="py-2 px-2.5 text-right font-bold text-blue-700">
                            {ev.compositeScore.toFixed(1)}
                          </td>
                          <td className="py-2 px-2.5">
                            <span
                              className={`text-[10.5px] font-semibold ${
                                ev.mechanismProfile?.verdict === 'OPTIMAL'
                                  ? 'text-emerald-700'
                                  : ev.mechanismProfile?.verdict === 'LIABILITY_VETO'
                                    ? 'text-rose-700'
                                    : 'text-blue-700'
                              }`}
                            >
                              {ev.mechanismProfile?.verdict ?? 'MODERATE'}
                            </span>
                          </td>
                          <td className="py-2 px-2.5 text-right text-slate-700">
                            {ev.descriptors.molecularWeight.toFixed(0)}
                          </td>
                          <td className="py-2 px-2.5 text-right text-slate-700">
                            {ev.esol.logS.toFixed(2)}
                          </td>
                          <td className="py-2 px-2.5 text-right text-slate-700">
                            {(ev.tox21.overallRiskScore * 100).toFixed(0)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          )}

          {/* SLIDE 3 */}
          {slideVisible(2) && (
            <section
              data-testid="boardroom-slide-2"
              className="border border-slate-200 rounded-xl p-6 space-y-5 bg-white print:border-0 print:break-after-page"
            >
              <div className="border-b border-slate-200 pb-3">
                <div className="text-[11px] font-mono uppercase tracking-wider text-blue-700 font-semibold">
                  SLIDE 03 / 05 · MECHANISM-GUIDED LEAD OPTIMIZATION GAINS
                </div>
                <h2 className="text-xl font-bold text-slate-900 mt-0.5">
                  {isEn
                    ? `Before vs After MedChem Repair Proposals (${moaOptTarget?.name ?? lead.name})`
                    : `MoA 机制导向结构修补与性质增益对照（母核：${moaOptTarget ? localizeCandidateName(moaOptTarget.moleculeId, moaOptTarget.name, locale) : lead.name}）`}
                </h2>
              </div>

              {moaProposals.length === 0 ? (
                <div className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg p-4">
                  {isEn
                    ? 'Current lead already satisfies optimal MoA & physicochemical balance.'
                    : '当前头号先导分子各项机制与理化参数已处于优效窗口，无需强制结构修补。'}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                  {moaProposals.map((prop) => (
                    <div
                      key={prop.id}
                      className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-2.5"
                    >
                      <div className="text-xs font-bold text-slate-900">
                        {isEn ? prop.nameEn : prop.nameZh}
                      </div>
                      <div className="text-[11px] text-slate-600 leading-snug">
                        {isEn ? prop.strategyEn : prop.strategyZh}
                      </div>
                      <div className="grid grid-cols-3 gap-1.5 text-[11px] font-mono tabular-nums pt-1">
                        <div className="bg-white border border-slate-200 rounded p-1.5">
                          <div className="text-[10px] text-slate-500">ΔMPO</div>
                          <div className={prop.deltaCompositeScore >= 0 ? 'text-emerald-700 font-bold' : 'text-amber-700 font-bold'}>
                            {prop.deltaCompositeScore >= 0 ? '+' : ''}
                            {prop.deltaCompositeScore.toFixed(1)}
                          </div>
                        </div>
                        <div className="bg-white border border-slate-200 rounded p-1.5">
                          <div className="text-[10px] text-slate-500">ΔMoA</div>
                          <div className={prop.deltaMoaScore >= 0 ? 'text-emerald-700 font-bold' : 'text-amber-700 font-bold'}>
                            {prop.deltaMoaScore >= 0 ? '+' : ''}
                            {prop.deltaMoaScore.toFixed(1)}
                          </div>
                        </div>
                        <div className="bg-white border border-slate-200 rounded p-1.5">
                          <div className="text-[10px] text-slate-500">ΔLogS</div>
                          <div className={prop.deltaLogS >= 0 ? 'text-emerald-700 font-bold' : 'text-amber-700 font-bold'}>
                            {prop.deltaLogS >= 0 ? '+' : ''}
                            {prop.deltaLogS.toFixed(2)}
                          </div>
                        </div>
                      </div>
                      <div className="text-[10px] font-mono text-slate-500 truncate">{prop.smiles}</div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* SLIDE 4 */}
          {slideVisible(3) && (
            <section
              data-testid="boardroom-slide-3"
              className="border border-slate-200 rounded-xl p-6 space-y-5 bg-white print:border-0 print:break-after-page"
            >
              <div className="border-b border-slate-200 pb-3">
                <div className="text-[11px] font-mono uppercase tracking-wider text-blue-700 font-semibold">
                  SLIDE 04 / 05 · 3D BINDING POCKET & PLIP KEY INTERACTIONS
                </div>
                <h2 className="text-xl font-bold text-slate-900 mt-0.5">
                  {isEn
                    ? `Structural Binding Geometry — ${lead.name} in ${currentRun.target.symbol}`
                    : `3D 结合口袋热力学与关键残基相互作用（${localizeCandidateName(lead.moleculeId, lead.name, locale)}）`}
                </h2>
              </div>

              {leadDocking && (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                      <div className="text-[11px] text-slate-500">Docking ΔG</div>
                      <div className="text-xl font-mono font-bold text-blue-700 mt-1">
                        {leadDocking.bestAffinityKcalMol.toFixed(2)}{' '}
                        <span className="text-xs font-normal text-slate-500">kcal/mol</span>
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                      <div className="text-[11px] text-slate-500">Estimated Ki</div>
                      <div className="text-xl font-mono font-bold text-slate-900 mt-1">
                        {leadDocking.estimatedKiNm.toFixed(1)}{' '}
                        <span className="text-xs font-normal text-slate-500">nM</span>
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                      <div className="text-[11px] text-slate-500">Ligand Efficiency (LE)</div>
                      <div className="text-xl font-mono font-bold text-emerald-700 mt-1">
                        {leadDocking.ligandEfficiency.toFixed(3)}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                      <div className="text-[11px] text-slate-500">Pocket Volume</div>
                      <div className="text-xl font-mono font-bold text-slate-900 mt-1">
                        {leadDocking.pocketVolumeA3} Å³
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {leadDocking.residues.slice(0, 6).map((res) => (
                      <div
                        key={res.id}
                        className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="font-mono font-bold text-slate-900">{res.label}</div>
                          <div className="text-[11px] text-slate-500">{res.interactionType}</div>
                        </div>
                        <span className="font-mono font-semibold text-blue-700">
                          {res.distanceAngstrom.toFixed(2)} Å
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </section>
          )}

          {/* SLIDE 5 */}
          {slideVisible(4) && (
            <section
              data-testid="boardroom-slide-4"
              className="border border-slate-200 rounded-xl p-6 space-y-5 bg-white print:border-0"
            >
              <div
                className={`rounded-xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  decisionSummary.gate === 'GO'
                    ? 'bg-emerald-950 text-emerald-50 border-emerald-700'
                    : decisionSummary.gate === 'HOLD'
                      ? 'bg-amber-950 text-amber-50 border-amber-700'
                      : 'bg-rose-950 text-rose-50 border-rose-700'
                }`}
              >
                <div className="space-y-1">
                  <div className="text-[11px] font-mono uppercase tracking-wider opacity-80">
                    SLIDE 05 / 05 · GO / HOLD / KILL COMMITTEE DECISION GATE
                  </div>
                  <div className="text-xl font-bold flex items-center gap-2">
                    <ShieldCheck className="w-6 h-6 shrink-0" />
                    <span>
                      {decisionSummary.gate === 'GO'
                        ? isEn
                          ? 'GO — Advance Lead to Wet-Lab Biochemical & Cellular Profiling'
                          : '建议立项推进 (GO) — 进入湿实验酶活与细胞验证阶段'
                        : decisionSummary.gate === 'HOLD'
                          ? isEn
                            ? 'CONDITIONAL HOLD — Complete 1-Round MedChem Optimization First'
                            : '有条件推进 (HOLD) — 建议优先完成一轮机制/成药性结构优化'
                          : isEn
                            ? 'KILL / RE-SCAFFOLD — Mechanism or Safety Liability Detected'
                            : '暂缓 / 重新选骨架 (KILL) — 存在显著机制过激或毒理风险'}
                    </span>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-[11px] opacity-80">Lead MPO</div>
                  <div className="text-3xl font-mono font-bold tabular-nums">
                    {decisionSummary.topScore.toFixed(1)}
                    <span className="text-sm font-normal opacity-75">/100</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3">
                  <div className="text-slate-600">{isEn ? 'MoA Optimal' : '机制通过分子'}</div>
                  <div className="text-xl font-mono font-bold text-emerald-800 mt-0.5">
                    {decisionSummary.optimalCount} / {decisionSummary.totalCount}
                  </div>
                </div>
                <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-3">
                  <div className="text-slate-600">{isEn ? 'Low Tox21 Risk' : '低毒理风险分子'}</div>
                  <div className="text-xl font-mono font-bold text-blue-800 mt-0.5">
                    {decisionSummary.lowToxCount} / {decisionSummary.totalCount}
                  </div>
                </div>
                <div className="rounded-lg border border-rose-200 bg-rose-50/50 p-3">
                  <div className="text-slate-600">{isEn ? 'Mechanism Veto' : '机制否决/过激'}</div>
                  <div className="text-xl font-mono font-bold text-rose-800 mt-0.5">
                    {decisionSummary.vetoCount}
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                  <FileText className="w-3.5 h-3.5 text-blue-700" />
                  <span>{isEn ? 'Key PubMed & RAG Scientific Citations' : '核心 PubMed / 机制文献依据'}</span>
                </div>
                <ul className="space-y-1.5 text-xs text-slate-700">
                  {currentRun.retrievedDocuments.slice(0, 4).map((doc) => (
                    <li key={doc.documentId} className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>
                        <strong className="font-mono text-slate-900">{doc.pmid}</strong> — {doc.title} ({doc.source}, {doc.publicationYear})
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}
        </div>

        {/* Footer Controls (Hidden on Print) */}
        {!showAllSlides && (
          <div className="bg-slate-50 border-t border-slate-200 px-5 py-3 flex items-center justify-between print:hidden">
            <button
              type="button"
              disabled={slideIdx === 0}
              onClick={() => setSlideIdx((s) => Math.max(0, s - 1))}
              className="h-8 px-3 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 disabled:opacity-40 border border-slate-300 rounded-md inline-flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>{isEn ? 'Previous' : '上一页'}</span>
            </button>

            <span className="text-xs font-mono text-slate-500">
              Slide {slideIdx + 1} / 5
            </span>

            <button
              type="button"
              disabled={slideIdx === 4}
              onClick={() => setSlideIdx((s) => Math.min(4, s + 1))}
              className="h-8 px-3 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-40 rounded-md inline-flex items-center gap-1 cursor-pointer"
            >
              <span>{isEn ? 'Next' : '下一页'}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
