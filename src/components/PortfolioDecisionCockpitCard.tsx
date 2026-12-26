import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckSquare,
  Clock,
  Download,
  FileJson,
  FileText,
  History,
  Layers,
  Save,
  ShieldCheck,
  Square,
  Star,
} from 'lucide-react';
import { APP_VERSION } from '../data/versionNotes';
import {
  buildPortfolioScorecardFromRun,
  buildStandardizedReviewPack,
  rankPortfolioScorecards,
  type PortfolioGovernanceStatus,
} from '../scientific/v132Engine';
import {
  buildGovernanceAuditEntry,
  mapCockpitStatusToRunDecision,
  type GovernanceAuditEntry,
} from '../scientific/v133Engine';
import type { SavedResearchRun } from '../scientific/historyService';
import type { RunMetadataPatch } from '../scientific/persistenceUtils';

const COCKPIT_OVERRIDES_KEY = 'dd_portfolio_cockpit_overrides_v133';
const COCKPIT_AUDIT_KEY = 'dd_portfolio_governance_audit_v133';

interface PortfolioDecisionCockpitCardProps {
  runs: SavedResearchRun[];
  locale: 'zh' | 'ja' | 'en';
  reviewerLabel?: string;
  onUpdateRunMetadata?: (run: SavedResearchRun, patch: RunMetadataPatch) => Promise<void>;
}

const STATUS_META: Record<
  PortfolioGovernanceStatus,
  { zh: string; en: string; cls: string }
> = {
  GO: { zh: '批准推进 (GO)', en: 'GO · Advance', cls: 'bg-emerald-100 text-emerald-800 border-emerald-300' },
  NEED_WETLAB: { zh: '需补湿实验', en: 'Needs Wet-Lab', cls: 'bg-amber-100 text-amber-800 border-amber-300' },
  PENDING: { zh: '待评审', en: 'Pending Review', cls: 'bg-slate-100 text-slate-700 border-slate-300' },
  NO_GO: { zh: '终止 (NO-GO)', en: 'NO-GO · Stop', cls: 'bg-rose-100 text-rose-800 border-rose-300' },
};

const BENCHMARK_COMPARE_RUNS: SavedResearchRun[] = [
  {
    id: 'benchmark-wee1-v132',
    researchId: 'BENCH-WEE1-01',
    ownerId: 'benchmark',
    source: 'local',
    targetId: 'wee1',
    targetSymbol: 'WEE1',
    targetName: 'WEE1 G2 Checkpoint Kinase',
    researchGoal: 'Selective WEE1 inhibitor for TP53-mutant TNBC',
    locale: 'zh',
    candidateCount: 4,
    topCandidateName: 'WEE1-Lead-02 (Pyrazolopyrimidinone)',
    topCandidateScore: 81.4,
    meanLogS: -3.25,
    meanToxRisk: 0.24,
    bestDockingKcal: -9.1,
    candidates: [
      { id: 'w1', name: 'WEE1-Lead-02', smiles: 'CC(C)n1nc(-c2ccc(F)cc2)c2c(N)nc(NC3CCOCC3)nc21' },
    ],
    evaluationSummaries: [
      {
        moleculeId: 'w1',
        name: 'WEE1-Lead-02',
        smiles: 'CC(C)n1nc(-c2ccc(F)cc2)c2c(N)nc(NC3CCOCC3)nc21',
        rank: 1,
        formula: 'C20H24FN7O',
        mw: 397.45,
        logP: 2.74,
        tpsa: 89.2,
        qed: 0.78,
        lipinskiViolations: 0,
        esolLogS: -3.25,
        esolUncertainty: 0.52,
        applicabilityDomain: 'In-Domain',
        tox21Risk: 0.24,
        tox21Level: 'Low',
        compositeScore: 81.4,
        priorityTier: 'Tier-1',
        dockingAffinityKcal: -9.1,
      },
    ],
    retrievedDocIds: [],
    hasAiReport: true,
    status: 'active',
    governanceDecision: 'HOLD',
    decisionRationale: '需补充激酶选择性谱与骨髓抑制安全窗评估。',
    createdAtIso: '2026-12-20T08:00:00.000Z',
    updatedAtIso: '2026-12-20T08:00:00.000Z',
  },
  {
    id: 'benchmark-nlrp3-v132',
    researchId: 'BENCH-NLRP3-02',
    ownerId: 'benchmark',
    source: 'local',
    targetId: 'nlrp3',
    targetSymbol: 'NLRP3',
    targetName: 'NLRP3 Inflammasome NACHT Domain',
    researchGoal: 'CNS-penetrant oral NLRP3 inhibitor for neuroinflammation',
    locale: 'zh',
    candidateCount: 4,
    topCandidateName: 'NLRP3-CNS-04 (Sulfonylurea-Free)',
    topCandidateScore: 84.6,
    meanLogS: -2.88,
    meanToxRisk: 0.16,
    bestDockingKcal: -8.7,
    candidates: [
      { id: 'n1', name: 'NLRP3-CNS-04', smiles: 'COc1ccc(-c2nc(C3CC3)nc3cc(OC)ccc23)cc1' },
    ],
    evaluationSummaries: [
      {
        moleculeId: 'n1',
        name: 'NLRP3-CNS-04',
        smiles: 'COc1ccc(-c2nc(C3CC3)nc3cc(OC)ccc23)cc1',
        rank: 1,
        formula: 'C21H20N2O2',
        mw: 332.4,
        logP: 3.12,
        tpsa: 44.2,
        qed: 0.81,
        lipinskiViolations: 0,
        esolLogS: -2.88,
        esolUncertainty: 0.48,
        applicabilityDomain: 'In-Domain',
        tox21Risk: 0.16,
        tox21Level: 'Low',
        compositeScore: 84.6,
        priorityTier: 'Tier-1',
        dockingAffinityKcal: -8.7,
      },
    ],
    retrievedDocIds: [],
    hasAiReport: true,
    status: 'active',
    governanceDecision: 'GO',
    decisionRationale: 'BBB 穿透与安全边际均衡，建议进入首轮小胶质细胞湿实验。',
    createdAtIso: '2026-12-20T09:00:00.000Z',
    updatedAtIso: '2026-12-20T09:00:00.000Z',
  },
];

export const PortfolioDecisionCockpitCard: React.FC<PortfolioDecisionCockpitCardProps> = ({
  runs,
  locale,
  reviewerLabel = 'Lead Researcher',
  onUpdateRunMetadata,
}) => {
  const isEn = locale === 'en';
  const [includeBenchmarks, setIncludeBenchmarks] = useState(false);

  const allRuns = useMemo(() => {
    if (!includeBenchmarks) return runs;
    const existingSymbols = new Set(runs.map((r) => r.targetSymbol.toUpperCase()));
    const extras = BENCHMARK_COMPARE_RUNS.filter((b) => !existingSymbols.has(b.targetSymbol));
    return [...runs, ...extras];
  }, [runs, includeBenchmarks]);

  // Pre-select up to 4 diverse targets so the quadrant is immediately rich
  const [selectedIds, setSelectedIds] = useState<string[]>(() => {
    const picked: string[] = [];
    const seenTargets = new Set<string>();
    for (const r of runs) {
      if (!seenTargets.has(r.targetSymbol) && picked.length < 4) {
        seenTargets.add(r.targetSymbol);
        picked.push(r.id);
      }
    }
    if (picked.length < 2) {
      for (const r of runs) {
        if (!picked.includes(r.id) && picked.length < 4) picked.push(r.id);
      }
    }
    return picked;
  });

  const [statusOverrides, setStatusOverrides] = useState<Record<string, PortfolioGovernanceStatus>>(
    () => {
      try {
        const raw = localStorage.getItem(COCKPIT_OVERRIDES_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as { statuses?: Record<string, PortfolioGovernanceStatus> };
          if (parsed?.statuses) return parsed.statuses;
        }
      } catch {
        // ignore
      }
      return {};
    }
  );
  const [noteOverrides, setNoteOverrides] = useState<Record<string, string>>(() => {
    try {
      const raw = localStorage.getItem(COCKPIT_OVERRIDES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { notes?: Record<string, string> };
        if (parsed?.notes) return parsed.notes;
      }
    } catch {
      // ignore
    }
    return {};
  });
  const [auditTrail, setAuditTrail] = useState<GovernanceAuditEntry[]>(() => {
    try {
      const raw = localStorage.getItem(COCKPIT_AUDIT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as GovernanceAuditEntry[];
        if (Array.isArray(parsed)) return parsed.slice(0, 20);
      }
    } catch {
      // ignore
    }
    return [];
  });
  const [savingRunId, setSavingRunId] = useState<string | null>(null);
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(
        COCKPIT_OVERRIDES_KEY,
        JSON.stringify({ statuses: statusOverrides, notes: noteOverrides })
      );
    } catch {
      // ignore
    }
  }, [statusOverrides, noteOverrides]);

  useEffect(() => {
    try {
      localStorage.setItem(COCKPIT_AUDIT_KEY, JSON.stringify(auditTrail.slice(0, 20)));
    } catch {
      // ignore
    }
  }, [auditTrail]);

  const persistGovernanceDecision = async (
    runId: string,
    nextStatus: PortfolioGovernanceStatus,
    nextNote: string,
    prevStatus: PortfolioGovernanceStatus
  ) => {
    const targetRun = allRuns.find((r) => r.id === runId);
    if (!targetRun) return;
    setSavingRunId(runId);
    let persistedTo: 'firestore' | 'local' = 'local';
    const nowIso = new Date().toISOString();

    if (onUpdateRunMetadata && !runId.startsWith('benchmark-')) {
      try {
        await onUpdateRunMetadata(targetRun, {
          governanceDecision: mapCockpitStatusToRunDecision(nextStatus),
          decisionRationale: nextNote.slice(0, 600),
          decisionBy: reviewerLabel.slice(0, 80),
          decisionUpdatedAtIso: nowIso,
        });
        persistedTo = targetRun.source === 'cloud' ? 'firestore' : 'local';
      } catch {
        persistedTo = 'local';
      }
    }

    const entry = buildGovernanceAuditEntry({
      runId,
      targetSymbol: targetRun.targetSymbol,
      previousStatus: prevStatus,
      nextStatus,
      rationale: nextNote || (isEn ? 'Governance status updated' : '更新立项审批状态'),
      reviewer: reviewerLabel,
      persistedTo,
      timestampIso: nowIso,
    });
    setAuditTrail((prev) => [entry, ...prev].slice(0, 20));
    setExportFeedback(
      isEn
        ? `Saved ${targetRun.targetSymbol} decision (${STATUS_META[nextStatus].en}) with audit timestamp (${persistedTo === 'firestore' ? 'Firestore + Local' : 'Local Archive'}).`
        : `已持久化 ${targetRun.targetSymbol} 立项审批（${STATUS_META[nextStatus].zh}）并写入审计留痕（${persistedTo === 'firestore' ? '云端 Firestore + 本地' : '本地持久化档案'}）。`
    );
    setSavingRunId(null);
  };

  const effectiveSelectedRuns = useMemo(() => {
    const map = new Map(allRuns.map((r) => [r.id, r]));
    const active = selectedIds.map((id) => map.get(id)).filter((r): r is SavedResearchRun => Boolean(r));
    if (active.length > 0) return active.slice(0, 5);
    return allRuns.slice(0, 4);
  }, [allRuns, selectedIds]);

  const rankedScorecards = useMemo(() => {
    const cards = effectiveSelectedRuns.map((run) =>
      buildPortfolioScorecardFromRun(run, statusOverrides[run.id], noteOverrides[run.id])
    );
    return rankPortfolioScorecards(cards);
  }, [effectiveSelectedRuns, statusOverrides, noteOverrides]);

  const toggleRun = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((x) => x !== id) : prev;
      }
      if (prev.length >= 5) {
        return [...prev.slice(1), id];
      }
      return [...prev, id];
    });
  };

  const handleLoadBenchmarks = () => {
    const nextState = !includeBenchmarks;
    setIncludeBenchmarks(nextState);
    if (nextState) {
      const existingSymbols = new Set(runs.map((r) => r.targetSymbol.toUpperCase()));
      const extraIds = BENCHMARK_COMPARE_RUNS.filter(
        (b) => !existingSymbols.has(b.targetSymbol)
      ).map((b) => b.id);
      const baseIds = selectedIds.length > 0 ? selectedIds : runs.slice(0, 2).map((r) => r.id);
      setSelectedIds(Array.from(new Set([...baseIds, ...extraIds])).slice(0, 5));
    } else {
      setSelectedIds((prev) => prev.filter((id) => !id.startsWith('benchmark-')));
    }
  };

  const downloadFile = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportReviewPack = (format: 'md' | 'json') => {
    if (rankedScorecards.length === 0) return;
    const pack = buildStandardizedReviewPack({
      cards: rankedScorecards,
      appVersion: APP_VERSION,
    });
    if (format === 'md') {
      downloadFile(pack.markdownFilename, pack.markdownContent, 'text/markdown;charset=utf-8');
      setExportFeedback(
        isEn
          ? `Exported standardized review pack: ${pack.markdownFilename}`
          : `已导出规范命名立项评审包：${pack.markdownFilename}`
      );
    } else {
      downloadFile(
        pack.jsonFilename,
        JSON.stringify(pack.jsonPayload, null, 2),
        'application/json;charset=utf-8'
      );
      setExportFeedback(
        isEn
          ? `Exported reproducible JSON archive: ${pack.jsonFilename}`
          : `已导出可复现立项 JSON 快照：${pack.jsonFilename}`
      );
    }
  };

  if (runs.length === 0) return null;

  return (
    <section
      data-testid="portfolio-decision-cockpit"
      className="rounded-xl border border-indigo-200 bg-white p-5 shadow-xs space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
        <div className="flex items-start gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white">
            <Layers className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">
              {isEn
                ? 'Cross-Program Portfolio Decision Cockpit (4D Risk-Return & Review Pack)'
                : '跨项目立项组合决策驾驶舱（四维风险-收益象限 & 规范评审包）'}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              {isEn
                ? 'Select 2–5 archived programs to compare Druggability × SafetyScreen Margin × FTO Novelty × FIH Dose and export a standardized Go/No-Go Review Pack.'
                : '勾选 2–5 条历史管线，同屏对比「成药性 × SafetyScreen 安全边际 × FTO 新颖性 × 预测 FIH 剂量」，支持审批流转与一键导出规范命名评审包。'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {runs.length < 3 && (
            <button
              type="button"
              data-testid="load-portfolio-benchmarks-btn"
              onClick={handleLoadBenchmarks}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                includeBenchmarks
                  ? 'border-indigo-300 bg-indigo-50 text-indigo-800'
                  : 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
              }`}
            >
              {includeBenchmarks
                ? isEn
                  ? 'Hide Reference Benchmarks'
                  : '收起多靶点示例对照'
                : isEn
                  ? '+ Load Multi-Target Benchmarks (WEE1 / NLRP3)'
                  : '+ 载入多靶点示例对照 (WEE1 / NLRP3)'}
            </button>
          )}
          <button
            type="button"
            data-testid="export-review-pack-md-btn"
            onClick={() => handleExportReviewPack('md')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5" />
            {isEn ? 'Export Review Pack (.md)' : '一键导出立项评审包 (.md)'}
          </button>
          <button
            type="button"
            data-testid="export-review-pack-json-btn"
            onClick={() => handleExportReviewPack('json')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <FileJson className="h-3.5 w-3.5 text-indigo-600" />
            {isEn ? 'Reproducible JSON' : '可复现快照 (.json)'}
          </button>
        </div>
      </div>

      {exportFeedback && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
          <Download className="h-3.5 w-3.5 text-emerald-600" />
          <span>{exportFeedback}</span>
        </div>
      )}

      {/* Multi-select Program Picker (max 5) */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-slate-600">
          {isEn
            ? `Select Programs (${effectiveSelectedRuns.length}/5):`
            : `勾选纳入组合对比的管线（已选 ${effectiveSelectedRuns.length}/5）：`}
        </span>
        {allRuns.slice(0, 10).map((run) => {
          const checked = effectiveSelectedRuns.some((r) => r.id === run.id);
          return (
            <button
              key={run.id}
              type="button"
              onClick={() => toggleRun(run.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                checked
                  ? 'border-indigo-500 bg-indigo-50 text-indigo-900'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {checked ? (
                <CheckSquare className="h-3.5 w-3.5 text-indigo-600" />
              ) : (
                <Square className="h-3.5 w-3.5 text-slate-400" />
              )}
              <span className="font-mono font-bold">{run.targetSymbol}</span>
              <span className="max-w-[110px] truncate text-[11px] opacity-80">
                {run.topCandidateName}
              </span>
            </button>
          );
        })}
      </div>

      {/* 4D Risk-Return Quadrant SVG + Governance Table */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* SVG Quadrant */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 xl:col-span-5">
          <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-800">
            <span>
              {isEn
                ? '4D Quadrant: Druggability (X) × Safety Margin (Y)'
                : '四维立项象限：成药性 (X) × 安全边际 (Y)'}
            </span>
            <span className="text-[10px] font-normal text-slate-500">
              {isEn ? 'Bubble = FTO Novelty' : '气泡大小 = FTO 新颖性'}
            </span>
          </div>
          <svg
            viewBox="0 0 360 240"
            className="h-56 w-full rounded-lg border border-slate-200 bg-white"
            role="img"
            aria-label="Portfolio 4D Risk-Return Quadrant"
          >
            {/* Quadrant backgrounds */}
            <rect x="44" y="16" width="150" height="96" fill="#fffbeb" opacity="0.6" />
            <rect x="194" y="16" width="150" height="96" fill="#ecfdf5" opacity="0.8" />
            <rect x="44" y="112" width="150" height="96" fill="#fff1f2" opacity="0.55" />
            <rect x="194" y="112" width="150" height="96" fill="#eef2ff" opacity="0.55" />

            {/* Midlines */}
            <line x1="194" y1="16" x2="194" y2="208" stroke="#94a3b8" strokeDasharray="4 3" />
            <line x1="44" y1="112" x2="344" y2="112" stroke="#94a3b8" strokeDasharray="4 3" />

            {/* Quadrant Labels */}
            <text x="338" y="30" textAnchor="end" fontSize="9" fill="#047857" fontWeight="700">
              {isEn ? 'STAR · Priority Advance' : '明星象限 · 优先推进'}
            </text>
            <text x="50" y="30" textAnchor="start" fontSize="9" fill="#b45309" fontWeight="600">
              {isEn ? 'Safe · Boost Potency' : '安全良好 · 提效价'}
            </text>
            <text x="338" y="200" textAnchor="end" fontSize="9" fill="#4338ca" fontWeight="600">
              {isEn ? 'Potent · Fix Safety' : '高活性 · 需降脱靶'}
            </text>
            <text x="50" y="200" textAnchor="start" fontSize="9" fill="#be123c" fontWeight="600">
              {isEn ? 'High Risk · Hold' : '高风险 · 暂缓'}
            </text>

            {/* Axes */}
            <line x1="44" y1="208" x2="344" y2="208" stroke="#334155" strokeWidth="1.2" />
            <line x1="44" y1="16" x2="44" y2="208" stroke="#334155" strokeWidth="1.2" />
            <text x="194" y="229" textAnchor="middle" fontSize="10" fill="#334155" fontWeight="600">
              {isEn ? 'Druggability & Potency Score →' : '成药性与综合效价评分 →'}
            </text>
            <text
              x="14"
              y="112"
              textAnchor="middle"
              fontSize="10"
              fill="#334155"
              fontWeight="600"
              transform="rotate(-90 14 112)"
            >
              {isEn ? 'SafetyScreen Margin →' : 'SafetyScreen 安全边际 →'}
            </text>

            {/* Program Bubbles */}
            {rankedScorecards.map((card, i) => {
              const cx = 44 + (Math.max(15, Math.min(98, card.druggabilityScore)) / 100) * 290;
              const cy = 208 - (Math.max(15, Math.min(98, card.safetyMarginScore)) / 100) * 184;
              const r = 8 + (card.ftoNoveltyScore / 100) * 10;
              const palette = ['#059669', '#4f46e5', '#0284c7', '#d97706', '#e11d48'];
              const fill = palette[i % palette.length];
              const labelY = cy - r - 4 < 42 ? cy + r + 11 : cy - r - 4;
              return (
                <g key={card.runId}>
                  <circle cx={cx} cy={cy} r={r} fill={fill} opacity="0.82" stroke="#fff" strokeWidth="1.5" />
                  <text
                    x={cx}
                    y={labelY}
                    textAnchor="middle"
                    fontSize="9.5"
                    fontWeight="700"
                    fill="#0f172a"
                  >
                    #{i + 1} {card.targetSymbol}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Comparison Matrix & Governance Flow */}
        <div className="overflow-x-auto rounded-xl border border-slate-200 xl:col-span-7">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50 text-left text-[11px] font-semibold text-slate-600">
              <tr>
                <th className="px-3 py-2">{isEn ? 'Rank / Target' : '排名 / 靶点'}</th>
                <th className="px-3 py-2">{isEn ? 'Index' : '综合指数'}</th>
                <th className="px-3 py-2">{isEn ? 'SafetyScreen' : '安全边际'}</th>
                <th className="px-3 py-2">{isEn ? 'FTO / FIH' : 'FTO / FIH'}</th>
                <th className="px-3 py-2">{isEn ? 'Governance & Note' : '立项审批状态与批注'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {rankedScorecards.map((card, i) => {
                const statusMeta = STATUS_META[card.governanceStatus];
                return (
                  <tr key={card.runId} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-1.5">
                        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 font-mono text-[10px] font-bold text-white">
                          {i + 1}
                        </span>
                        <div>
                          <div className="font-mono font-bold text-slate-900">{card.targetSymbol}</div>
                          <div className="max-w-[130px] truncate text-[10px] text-slate-500">
                            {card.leadName}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-mono text-sm font-bold text-indigo-700">
                        {card.compositeDecisionIndex}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        Drug {card.druggabilityScore}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="inline-flex items-center gap-1 font-mono font-semibold text-slate-800">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                        {card.safetyStars}★
                        <span
                          className={`rounded px-1 text-[10px] ${
                            card.safetyAlerts >= 4
                              ? 'bg-rose-100 text-rose-700 font-bold'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {card.safetyAlerts}/8 ALERT
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-500">
                        Margin {card.safetyMarginScore}/100
                      </div>
                    </td>
                    <td className="px-3 py-2.5 font-mono">
                      <div className="text-slate-800">FTO {card.ftoNoveltyScore}%</div>
                      <div className="text-[10px] text-slate-500">
                        FIH ~{card.predictedFihDoseMg} mg
                      </div>
                    </td>
                    <td className="px-3 py-2.5 space-y-1.5">
                      <div className="flex items-center gap-1.5">
                        <select
                          aria-label={`Governance status for ${card.targetSymbol}`}
                          data-testid={`cockpit-status-${card.targetSymbol}`}
                          value={card.governanceStatus}
                          onChange={(e) => {
                            const nextVal = e.target.value as PortfolioGovernanceStatus;
                            const prevVal = card.governanceStatus;
                            const currentNote = noteOverrides[card.runId] ?? card.reviewerNote;
                            setStatusOverrides((prev) => ({
                              ...prev,
                              [card.runId]: nextVal,
                            }));
                            void persistGovernanceDecision(card.runId, nextVal, currentNote, prevVal);
                          }}
                          className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${statusMeta.cls}`}
                        >
                          <option value="GO">{STATUS_META.GO[isEn ? 'en' : 'zh']}</option>
                          <option value="NEED_WETLAB">{STATUS_META.NEED_WETLAB[isEn ? 'en' : 'zh']}</option>
                          <option value="PENDING">{STATUS_META.PENDING[isEn ? 'en' : 'zh']}</option>
                          <option value="NO_GO">{STATUS_META.NO_GO[isEn ? 'en' : 'zh']}</option>
                        </select>
                        <button
                          type="button"
                          data-testid={`cockpit-save-note-${card.targetSymbol}`}
                          disabled={savingRunId === card.runId}
                          onClick={() =>
                            void persistGovernanceDecision(
                              card.runId,
                              card.governanceStatus,
                              noteOverrides[card.runId] ?? card.reviewerNote,
                              card.governanceStatus
                            )
                          }
                          title={isEn ? 'Save decision & audit trail' : '保存审批批注并留痕'}
                          className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 hover:bg-indigo-50 hover:border-indigo-300 px-2 py-0.5 text-[10.5px] font-semibold text-slate-700 cursor-pointer"
                        >
                          <Save className="w-3 h-3 text-indigo-600" />
                          {isEn ? 'Save' : '留痕'}
                        </button>
                      </div>
                      <input
                        type="text"
                        value={noteOverrides[card.runId] ?? card.reviewerNote}
                        onChange={(e) =>
                          setNoteOverrides((prev) => ({ ...prev, [card.runId]: e.target.value }))
                        }
                        placeholder={isEn ? 'Add review note...' : '填写立项评审批注...'}
                        className="w-full rounded border border-slate-200 px-2 py-0.5 text-[11px] text-slate-700 focus:border-indigo-400 focus:outline-none"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* v1.33.0: Persistent Governance Decision Audit Trail */}
      {auditTrail.length > 0 && (
        <div
          data-testid="portfolio-governance-audit-trail"
          className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-800">
            <span className="inline-flex items-center gap-1.5">
              <History className="w-3.5 h-3.5 text-indigo-600" />
              {isEn
                ? `Decision Governance Audit Trail (${auditTrail.length})`
                : `立项审批审计留痕记录（已持久化 ${auditTrail.length} 条）`}
            </span>
            <span className="text-[10.5px] font-normal text-slate-500">
              {isEn ? 'Auto-persisted across reloads' : '刷新不丢失 · 登录态同步云端 Firestore'}
            </span>
          </div>
          <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
            {auditTrail.slice(0, 6).map((entry) => (
              <div
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px]"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono font-bold text-slate-900">{entry.targetSymbol}</span>
                  <span className="text-slate-400">
                    {STATUS_META[entry.previousStatus][isEn ? 'en' : 'zh']} →
                  </span>
                  <span
                    className={`rounded border px-1.5 py-0.5 font-semibold text-[10px] ${STATUS_META[entry.nextStatus].cls}`}
                  >
                    {STATUS_META[entry.nextStatus][isEn ? 'en' : 'zh']}
                  </span>
                  {entry.rationale && (
                    <span className="text-slate-600 max-w-[260px] truncate">
                      “{entry.rationale}”
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 text-[10px] font-mono text-slate-500">
                  <span>{entry.reviewer}</span>
                  <span className="inline-flex items-center gap-0.5">
                    <Clock className="w-2.5 h-2.5" />
                    {entry.timestampIso.slice(0, 16).replace('T', ' ')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
        <ShieldCheck className="h-3.5 w-3.5 text-indigo-600" />
        <span>
          {isEn
            ? 'Review packs follow the standardized {YYYY-MM-DD}_{Target}_Portfolio_ReviewPack naming spec and include Reproducibility Manifest, First-Round Wet-Lab Card, and Markush Search Brief.'
            : '导出评审包严格采用 {日期}_{靶点}_Portfolio_ReviewPack 规范命名，内置可复现清单、首轮湿实验设计卡与 Markush 检索需求书。'}
        </span>
      </div>
    </section>
  );
};
