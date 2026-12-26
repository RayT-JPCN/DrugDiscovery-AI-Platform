import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Database,
  ExternalLink,
  FlaskConical,
  Lock,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import type { BioAnchorBundle } from '../scientific/v132Engine';

interface BioAnchorEvidenceCardProps {
  targetSymbol: string;
  locale: 'zh' | 'ja' | 'en';
  onBundleLoaded?: (bundle: BioAnchorBundle) => void;
  onLockScaffold?: (smiles: string, label: string) => void;
}

export const BioAnchorEvidenceCard: React.FC<BioAnchorEvidenceCardProps> = ({
  targetSymbol,
  locale,
  onBundleLoaded,
  onLockScaffold,
}) => {
  const [bundle, setBundle] = useState<BioAnchorBundle | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchAnchor = useCallback(
    async (forceRefresh = false) => {
      if (!targetSymbol.trim()) return;
      setLoading(true);
      setError(null);
      try {
        const qs = `target=${encodeURIComponent(targetSymbol)}${forceRefresh ? '&refresh=1' : ''}`;
        const resp = await fetch(`/api/discovery/bio-anchor?${qs}`);
        if (!resp.ok) {
          throw new Error(`HTTP ${resp.status}`);
        }
        const data = (await resp.json()) as BioAnchorBundle;
        setBundle(data);
        onBundleLoaded?.(data);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setLoading(false);
      }
    },
    [targetSymbol, onBundleLoaded]
  );

  useEffect(() => {
    void fetchAnchor(false);
  }, [fetchAnchor]);

  const isEn = locale === 'en';

  return (
    <div className="rounded-xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/60 via-white to-slate-50/70 p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-100 pb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-white">
            <Database className="h-4 w-4" />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-slate-900">
              {isEn
                ? `Live Bio-Anchoring: ${targetSymbol} (ChEMBL · ClinicalTrials · PubMed)`
                : `真实生物库自动锚定：${targetSymbol}（ChEMBL 配体 · 临床试验 · PubMed）`}
            </h4>
            <p className="text-xs text-slate-500">
              {isEn
                ? 'Automatically anchors known active ligands & clinical termination signals as FTO/design baselines'
                : '自动并发检索已知活性配体与临床终止信号，直接作为 Stage 2 分子设计与 FTO 参照底库'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {bundle && (
            <span
              className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                bundle.sourceMode === 'live-api'
                  ? 'bg-emerald-100 text-emerald-800'
                  : bundle.cacheHit
                    ? 'bg-sky-100 text-sky-800'
                    : 'bg-amber-100 text-amber-800'
              }`}
            >
              {bundle.cacheHit
                ? isEn
                  ? 'LRU Cache HIT'
                  : 'LRU 缓存命中'
                : bundle.sourceMode === 'live-api'
                  ? isEn
                    ? 'Live External API'
                    : '实时外库锚定'
                  : isEn
                    ? 'Hybrid / Curated Anchor'
                    : '混合/精选底库锚定'}
            </span>
          )}
          <button
            type="button"
            onClick={() => void fetchAnchor(true)}
            disabled={loading}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            {isEn ? 'Refresh' : '刷新外库'}
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          {isEn ? `Bio-anchor fetch warning: ${error}` : `外库联查提示：${error}`}
        </div>
      )}

      {loading && !bundle && (
        <div className="mt-3 flex items-center gap-2 text-xs text-indigo-700">
          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
          {isEn
            ? `Querying ChEMBL, ClinicalTrials.gov & PubMed for ${targetSymbol}...`
            : `正在并发检索 ${targetSymbol} 的 ChEMBL 活性分子、ClinicalTrials 临床进展与最新文献...`}
        </div>
      )}

      {bundle && (
        <div className="mt-3 space-y-3">
          {/* Clinical risk / landscape signal */}
          <div
            className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
              bundle.trials.some((t) => t.terminationSignal)
                ? 'border-rose-200 bg-rose-50 text-rose-900'
                : 'border-emerald-200 bg-emerald-50/80 text-emerald-900'
            }`}
          >
            {bundle.trials.some((t) => t.terminationSignal) ? (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            ) : (
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            )}
            <span>{isEn ? bundle.clinicalRiskSignalEn : bundle.clinicalRiskSignalZh}</span>
          </div>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
            {/* ChEMBL Ligands */}
            <div className="rounded-lg border border-slate-200 bg-white p-3">
              <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-800">
                <span className="inline-flex items-center gap-1.5">
                  <FlaskConical className="h-3.5 w-3.5 text-indigo-600" />
                  {isEn ? `ChEMBL Reference Ligands (${bundle.ligands.length})` : `ChEMBL 参照配体 (${bundle.ligands.length})`}
                </span>
              </div>
              {bundle.ligands.length === 0 ? (
                <p className="text-xs text-slate-400">
                  {isEn ? 'No public ligand anchored.' : '暂无公开配体锚点。'}
                </p>
              ) : (
                <ul className="space-y-2">
                  {bundle.ligands.slice(0, 3).map((lig) => (
                    <li
                      key={`${lig.chemblId}-${lig.smiles.slice(0, 10)}`}
                      className="rounded-md border border-slate-100 bg-slate-50/80 p-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate font-semibold text-slate-800">{lig.name}</span>
                        {lig.pchemblValue != null && (
                          <span className="shrink-0 rounded bg-indigo-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-800">
                            pChEMBL {lig.pchemblValue}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 truncate font-mono text-[10px] text-slate-500" title={lig.smiles}>
                        {lig.smiles}
                      </div>
                      {onLockScaffold && (
                        <button
                          type="button"
                          onClick={() => onLockScaffold(lig.smiles, lig.name)}
                          className="mt-1.5 inline-flex items-center gap-1 rounded border border-indigo-200 bg-white px-2 py-0.5 text-[11px] font-medium text-indigo-700 hover:bg-indigo-50"
                        >
                          <Lock className="h-3 w-3" />
                          {isEn ? 'Lock as Stage 2 Scaffold' : '设为 Stage 2 锁定母核'}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* ClinicalTrials */}
            <div className="rounded-lg border border-slate-200 bg-white p-3">
              <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-800">
                <span>
                  {isEn ? `ClinicalTrials.gov (${bundle.trials.length})` : `临床试验进展 (${bundle.trials.length})`}
                </span>
              </div>
              {bundle.trials.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {isEn
                    ? 'No active Phase I-III trials found — greenfield FIC opportunity.'
                    : '未检索到同靶点临床试验——具备早期 First-in-Class 空白窗口。'}
                </p>
              ) : (
                <ul className="space-y-2">
                  {bundle.trials.slice(0, 3).map((tr) => (
                    <li
                      key={tr.nctId}
                      className="rounded-md border border-slate-100 bg-slate-50/80 p-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <a
                          href={`https://clinicaltrials.gov/study/${tr.nctId}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-indigo-700 hover:underline"
                        >
                          {tr.nctId}
                          <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                            tr.terminationSignal
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {tr.phase} · {tr.status}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-[11px] text-slate-600">{tr.title}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* PubMed Literature */}
            <div className="rounded-lg border border-slate-200 bg-white p-3">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <BookOpen className="h-3.5 w-3.5 text-indigo-600" />
                <span>
                  {isEn ? `PubMed Anchors (${bundle.papers.length})` : `PubMed 关键文献 (${bundle.papers.length})`}
                </span>
              </div>
              <ul className="space-y-2">
                {bundle.papers.slice(0, 3).map((p) => (
                  <li
                    key={p.pmid}
                    className="rounded-md border border-slate-100 bg-slate-50/80 p-2 text-xs"
                  >
                    <a
                      href={`https://pubmed.ncbi.nlm.nih.gov/${p.pmid}/`}
                      target="_blank"
                      rel="noreferrer"
                      className="line-clamp-2 text-[11px] font-medium text-slate-800 hover:text-indigo-700 hover:underline"
                    >
                      {p.title}
                    </a>
                    <div className="mt-1 flex items-center justify-between text-[10px] text-slate-500">
                      <span className="truncate">{p.journal}</span>
                      <span className="font-mono">
                        PMID {p.pmid} ({p.year})
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
