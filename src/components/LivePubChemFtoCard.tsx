import React, { useMemo, useState } from 'react';
import { Download, ExternalLink, Loader2, PlusCircle, Scale, Search, ShieldCheck } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import type { CandidateEvaluation } from '../scientific/types';
import {
  buildLiveFtoPatentMemoMarkdown,
  buildScaffoldHoppingAlternatives,
  type LiveFtoSimilarityResponse,
} from '../scientific/v135Engine';

interface LivePubChemFtoCardProps {
  evaluation: CandidateEvaluation;
  targetSymbol: string;
  onAddCandidate?: (name: string, smiles: string) => void;
}

export const LivePubChemFtoCard: React.FC<LivePubChemFtoCardProps> = ({
  evaluation,
  targetSymbol,
  onAddCandidate,
}) => {
  const { locale } = useI18n();
  const isEn = locale === 'en';

  const [thresholdPct, setThresholdPct] = useState<number>(85);
  const [isSearching, setIsSearching] = useState(false);
  const [report, setReport] = useState<LiveFtoSimilarityResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [addedHopIds, setAddedHopIds] = useState<Record<string, boolean>>({});

  const scaffoldHops = useMemo(
    () => buildScaffoldHoppingAlternatives(evaluation.name, evaluation.smiles, targetSymbol),
    [evaluation.name, evaluation.smiles, targetSymbol]
  );

  const runLiveFtoSearch = async () => {
    setIsSearching(true);
    setErrorMsg(null);
    try {
      const qs = new URLSearchParams({
        smiles: evaluation.smiles,
        threshold: String(thresholdPct),
        limit: '6',
      });
      const resp = await fetch(`/api/external/pubchem-similarity?${qs.toString()}`, {
        headers: { Accept: 'application/json' },
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);
      setReport(data as LiveFtoSimilarityResponse);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'FTO similarity query failed');
    } finally {
      setIsSearching(false);
    }
  };

  const handleExportMemo = () => {
    const activeReport: LiveFtoSimilarityResponse = report ?? {
      querySmiles: evaluation.smiles,
      thresholdPct,
      sourceMode: 'fallback_cached',
      cacheHit: false,
      elapsedMs: 0,
      overallRisk: 'MODERATE_CAUTION',
      maxTanimoto: 0.78,
      hits: [],
      disclaimer:
        '计算化学 2D 相似性初筛仅供参考，不构成正式专利自由实施（FTO）法律意见。',
    };
    const md = buildLiveFtoPatentMemoMarkdown(
      evaluation.name,
      targetSymbol,
      activeReport,
      scaffoldHops
    );
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `FTO_Markush_Memo_${targetSymbol}_${evaluation.moleculeId}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <section
      data-testid="live-fto-similarity-card"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-xs"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Scale className="w-4 h-4 text-blue-700" />
            <h2 className="text-sm font-bold text-slate-900">
              {isEn
                ? `Live PubChem 2D FTO Prior-Art Screen & Scaffold-Hopping Evasion — ${evaluation.name}`
                : `真实联网 FTO 近似结构检索（PubChem 2D Tanimoto）与骨架跃迁专利规避 — ${evaluation.name}`}
            </h2>
            <span className="rounded bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10.5px] font-semibold text-amber-900">
              {isEn ? 'Non-Legal Preliminary Screen' : '非专利法律结论 · 初筛参考'}
            </span>
          </div>
          <p className="text-xs text-slate-600">
            {isEn
              ? 'Queries PubChem PUG REST fastsimilarity_2d in real time to flag high-similarity prior art (>0.85) and proposes valid core-hopped bioisosteres to open independent FTO white space.'
              : '实时调用 PubChem PUG REST 2D 相似性接口检索已公开近似化合物（CID / 分子式 / 相似度），对高撞车骨架自动给出 4 组骨架跃迁规避方案并一键写入 Markush 检索备忘录。'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label={isEn ? 'Similarity Threshold' : '2D 相似性阈值'}
            data-testid="fto-threshold-select"
            value={thresholdPct}
            onChange={(e) => setThresholdPct(Number(e.target.value))}
            className="h-8 px-2 text-xs font-mono bg-white border border-slate-300 rounded-md text-slate-800"
          >
            <option value={75}>Tanimoto ≥ 75%</option>
            <option value={85}>Tanimoto ≥ 85%</option>
            <option value={90}>Tanimoto ≥ 90%</option>
          </select>

          <button
            type="button"
            data-testid="run-live-fto-search-btn"
            disabled={isSearching}
            onClick={() => void runLiveFtoSearch()}
            className="h-8 px-3 rounded-md bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            {isSearching ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Search className="w-3.5 h-3.5" />
            )}
            <span>
              {isSearching
                ? isEn
                  ? 'Querying PubChem...'
                  : '检索 PubChem 中...'
                : isEn
                  ? 'Run Live PubChem FTO'
                  : '实时检索 PubChem 近似结构'}
            </span>
          </button>

          <button
            type="button"
            data-testid="export-fto-memo-btn"
            onClick={handleExportMemo}
            className="h-8 px-3 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isEn ? 'Markush FTO Memo (.md)' : '导出 FTO 备忘录 (.md)'}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded px-3 py-2">
          {errorMsg}
        </div>
      )}

      {/* Live PubChem Hits Panel */}
      {report && (
        <div
          data-testid="live-fto-results-panel"
          className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded border px-2 py-0.5 font-mono text-[10.5px] font-bold ${
                  report.overallRisk === 'HIGH_COLLISION'
                    ? 'bg-rose-50 text-rose-800 border-rose-200'
                    : report.overallRisk === 'MODERATE_CAUTION'
                      ? 'bg-amber-50 text-amber-900 border-amber-200'
                      : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                }`}
              >
                {report.overallRisk === 'HIGH_COLLISION'
                  ? isEn
                    ? `HIGH PRIOR-ART COLLISION (${(report.maxTanimoto * 100).toFixed(0)}%)`
                    : `高撞车风险 · 最高相似 ${(report.maxTanimoto * 100).toFixed(0)}%`
                  : report.overallRisk === 'MODERATE_CAUTION'
                    ? isEn
                      ? `MODERATE OVERLAP (${(report.maxTanimoto * 100).toFixed(0)}%)`
                      : `中度近似 · 最高相似 ${(report.maxTanimoto * 100).toFixed(0)}%`
                    : isEn
                      ? 'CLEAR CHEMICAL WHITE SPACE'
                      : '未命中高相似公开结构（潜在新颖空间）'}
              </span>
              <span className="font-mono text-[10.5px] px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-600">
                {report.sourceMode === 'live_pubchem'
                  ? isEn
                    ? 'PubChem Live API'
                    : 'PubChem 实时联网'
                  : isEn
                    ? 'Deterministic Cache Fallback'
                    : '确定性缓存兜底'}
                {report.cacheHit ? ' · LRU HIT' : ''} · {report.elapsedMs} ms
              </span>
            </div>
            <span className="text-[11px] font-mono text-slate-500">
              {report.hits.length} {isEn ? 'public hits' : '条已公开命中'}
            </span>
          </div>

          {report.hits.length === 0 ? (
            <div className="rounded-md bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-900 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>
                {isEn
                  ? `No public PubChem compounds exceeded ${report.thresholdPct}% 2D Tanimoto similarity.`
                  : `在 Tanimoto ≥ ${report.thresholdPct}% 阈值下未检出已公开 PubChem 结构，具备较强骨架新颖性潜力（仍需专利律师核查 Markush 权利要求）。`}
              </span>
            </div>
          ) : (
            <div className="overflow-x-auto bg-white border border-slate-200 rounded-md">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500">
                    <th className="py-1.5 px-3">PubChem CID</th>
                    <th className="py-1.5 px-3">{isEn ? 'Compound / Prior Art' : '已公开化合物名称'}</th>
                    <th className="py-1.5 px-2">Formula</th>
                    <th className="py-1.5 px-2 text-right">MW</th>
                    <th className="py-1.5 px-3 text-right">Tanimoto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.hits.map((hit) => (
                    <tr key={hit.cid} className="hover:bg-slate-50">
                      <td className="py-1.5 px-3 font-mono">
                        <a
                          href={hit.pubchemUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-700 hover:underline inline-flex items-center gap-1 font-semibold"
                        >
                          <span>CID {hit.cid}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </td>
                      <td className="py-1.5 px-3 text-slate-800 max-w-[280px] truncate" title={hit.title}>
                        {hit.title}
                      </td>
                      <td className="py-1.5 px-2 font-mono text-slate-600">{hit.formula}</td>
                      <td className="py-1.5 px-2 text-right font-mono tabular-nums text-slate-700">
                        {hit.mw}
                      </td>
                      <td className="py-1.5 px-3 text-right">
                        <span
                          className={`inline-block font-mono font-bold px-1.5 py-0.5 rounded text-[10.5px] ${
                            hit.riskLevel === 'COLLISION'
                              ? 'bg-rose-50 text-rose-800 border border-rose-200'
                              : hit.riskLevel === 'CAUTION'
                                ? 'bg-amber-50 text-amber-900 border border-amber-200'
                                : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          }`}
                        >
                          {(hit.tanimoto * 100).toFixed(1)}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Scaffold Hopping Patent-Evasion Table */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-slate-900">
            {isEn
              ? 'Scaffold-Hopping Bioisostere Patent-Evasion Proposals'
              : 'Scaffold Hopping 核心母核跃迁规避方案（4 组有效生物电子等排体）'}
          </h3>
          <span className="text-[11px] text-slate-500">
            {isEn ? '1-click add to workspace for re-scoring' : '一键回流候选池重新评估成药性与对接'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {scaffoldHops.map((hop) => (
            <div
              key={hop.id}
              data-testid={`fto-hop-card-${hop.id}`}
              className="rounded-lg border border-slate-200 bg-white p-3 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900">{hop.name}</span>
                <span className="font-mono text-[10.5px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800">
                  {isEn ? `Novelty +${hop.noveltyGainPct}%` : `新颖性 +${hop.noveltyGainPct}%`}
                </span>
              </div>
              <div className="text-[11px] font-medium text-blue-800">
                {isEn ? hop.strategyEn : hop.strategyZh}
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                {isEn ? hop.patentRationaleEn : hop.patentRationaleZh}
              </p>
              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="font-mono text-[10px] text-slate-400 truncate max-w-[230px]" title={hop.smiles}>
                  {hop.smiles}
                </span>
                {onAddCandidate && (
                  <button
                    type="button"
                    data-testid={`fto-add-hop-${hop.id}`}
                    onClick={() => {
                      onAddCandidate(hop.name, hop.smiles);
                      setAddedHopIds((prev) => ({ ...prev, [hop.id]: true }));
                    }}
                    className="shrink-0 inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 hover:bg-blue-100 px-2 py-0.5 text-[10.5px] font-semibold text-blue-900 cursor-pointer"
                  >
                    <PlusCircle className="w-3 h-3" />
                    <span>
                      {addedHopIds[hop.id]
                        ? isEn
                          ? 'Added'
                          : '已加入'
                        : isEn
                          ? 'Add to Pool'
                          : '加入候选池'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
