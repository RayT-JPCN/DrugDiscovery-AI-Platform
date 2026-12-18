import React, { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  Database,
  ExternalLink,
  Layers,
  Loader2,
  RefreshCw,
  Search,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import type {
  LiveAlphaFoldEntry,
  LivePubMedArticle,
} from '../scientific/externalBioService';
import type { ProteinTarget } from '../scientific/types';

interface LiveBioDatabasesCardProps {
  target: ProteinTarget;
}

export const LiveBioDatabasesCard: React.FC<LiveBioDatabasesCardProps> = ({ target }) => {
  const { locale } = useI18n();

  const [afEntry, setAfEntry] = useState<LiveAlphaFoldEntry | null>(null);
  const [afLoading, setAfLoading] = useState<boolean>(false);
  const [afError, setAfError] = useState<string | null>(null);

  const [pubmedQuery, setPubmedQuery] = useState<string>(`${target.symbol} small molecule`);
  const [pubmedArticles, setPubmedArticles] = useState<LivePubMedArticle[]>([]);
  const [pubmedSourceMode, setPubmedSourceMode] = useState<'live' | 'fallback_cache' | null>(null);
  const [pubmedLoading, setPubmedLoading] = useState<boolean>(false);
  const [pubmedError, setPubmedError] = useState<string | null>(null);

  const fetchAlphaFold = useCallback(async (uniprotId: string, symbol: string) => {
    setAfLoading(true);
    setAfError(null);
    try {
      const resp = await fetch(
        `/api/external/alphafold?uniprotId=${encodeURIComponent(uniprotId)}&symbol=${encodeURIComponent(symbol)}`
      );
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = (await resp.json()) as { entry?: LiveAlphaFoldEntry };
      if (data.entry) {
        setAfEntry(data.entry);
      }
    } catch {
      setAfError(
        locale === 'en'
          ? 'Unable to query AlphaFold DB right now.'
          : '暂时无法连接 AlphaFold DB 接口，请稍后重试。'
      );
    } finally {
      setAfLoading(false);
    }
  }, [locale]);

  const fetchPubMed = useCallback(async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    setPubmedLoading(true);
    setPubmedError(null);
    try {
      const resp = await fetch(`/api/external/pubmed?q=${encodeURIComponent(trimmed)}`);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = (await resp.json()) as {
        articles?: LivePubMedArticle[];
        sourceMode?: 'live' | 'fallback_cache';
      };
      setPubmedArticles(Array.isArray(data.articles) ? data.articles : []);
      setPubmedSourceMode(data.sourceMode ?? 'live');
    } catch {
      setPubmedError(
        locale === 'en'
          ? 'Unable to query PubMed E-utilities right now.'
          : '暂时无法连接 NCBI PubMed 检索接口，请稍后重试。'
      );
    } finally {
      setPubmedLoading(false);
    }
  }, [locale]);

  useEffect(() => {
    const defaultQuery = `${target.symbol} drug discovery`;
    setPubmedQuery(defaultQuery);
    void fetchAlphaFold(target.uniprotId, target.symbol);
    void fetchPubMed(defaultQuery);
  }, [target.targetId, target.uniprotId, target.symbol, fetchAlphaFold, fetchPubMed]);

  return (
    <section
      data-testid="live-bio-databases-panel"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-blue-700 shrink-0" />
            <h2 className="text-base font-semibold text-slate-900">
              {locale === 'en'
                ? 'Live Biomedical Databases (AlphaFold DB & PubMed)'
                : locale === 'ja'
                  ? '外部バイオデータベース連携（AlphaFold DB / PubMed）'
                  : '实时外部生物医药数据库联动（AlphaFold DB / PubMed）'}
            </h2>
          </div>
          <p className="text-xs text-slate-500">
            {locale === 'en'
              ? `Real-time AlphaFold structure confidence and peer-reviewed PubMed evidence for ${target.symbol} (${target.uniprotId}).`
              : `实时检索靶点 ${target.symbol}（${target.uniprotId}）的 AlphaFold 结构置信度、PDB/mmCIF 坐标与 PubMed 同行评审文献。`}
          </p>
        </div>

        <button
          type="button"
          data-testid="live-bio-refresh-btn"
          onClick={() => {
            void fetchAlphaFold(target.uniprotId, target.symbol);
            void fetchPubMed(pubmedQuery);
          }}
          disabled={afLoading || pubmedLoading}
          className="h-8 px-3 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${afLoading || pubmedLoading ? 'animate-spin' : ''}`} />
          <span>{locale === 'en' ? 'Sync Live' : '重新同步'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: AlphaFold DB Live Metadata */}
        <div
          data-testid="alphafold-live-card"
          className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
              <Layers className="w-3.5 h-3.5 text-indigo-700" />
              <span>AlphaFold Protein Structure DB</span>
            </div>
            {afEntry && (
              <span
                className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                  afEntry.sourceMode === 'live'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}
              >
                {afEntry.sourceMode === 'live' ? 'LIVE EBI' : 'CURATED CACHE'}
              </span>
            )}
          </div>

          {afLoading && !afEntry ? (
            <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
              <span>{locale === 'en' ? 'Querying AlphaFold DB...' : '正在检索 AlphaFold DB...'}</span>
            </div>
          ) : afError ? (
            <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded p-2.5">
              {afError}
            </div>
          ) : afEntry ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="bg-white border border-slate-200 rounded p-2.5">
                  <div className="text-[11px] text-slate-500">Entry / Version</div>
                  <div
                    data-testid="alphafold-entry-id"
                    className="font-mono font-semibold text-slate-900 mt-0.5 truncate"
                  >
                    {afEntry.entryId} (v{afEntry.latestVersion})
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded p-2.5">
                  <div className="text-[11px] text-slate-500">Mean pLDDT</div>
                  <div className="font-mono font-bold tabular-nums text-blue-700 mt-0.5">
                    {afEntry.globalMetricValue.toFixed(1)} / 100
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] text-slate-600">
                  <span>
                    {afEntry.gene} · {afEntry.organism}
                  </span>
                  {afEntry.fractionPlddtVeryHigh !== null && (
                    <span className="font-mono tabular-nums text-emerald-700">
                      pLDDT&gt;90: {afEntry.fractionPlddtVeryHigh.toFixed(1)}%
                    </span>
                  )}
                </div>
                <div className="h-2 w-full bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 rounded-full"
                    style={{ width: `${Math.min(100, Math.max(10, afEntry.globalMetricValue))}%` }}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <a
                  href={afEntry.pdbUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-[11px] font-medium text-slate-800"
                >
                  <span>PDB v{afEntry.latestVersion}</span>
                  <ExternalLink className="w-3 h-3 text-slate-500" />
                </a>
                <a
                  href={afEntry.cifUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-[11px] font-medium text-slate-800"
                >
                  <span>mmCIF</span>
                  <ExternalLink className="w-3 h-3 text-slate-500" />
                </a>
                <a
                  href={afEntry.alphafoldPageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-blue-200 bg-blue-50 hover:bg-blue-100 text-[11px] font-medium text-blue-800"
                >
                  <span>AlphaFold Entry</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          ) : null}
        </div>

        {/* Right: Live PubMed Literature Evidence */}
        <div
          data-testid="pubmed-live-card"
          className="lg:col-span-7 bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
              <BookOpen className="w-3.5 h-3.5 text-emerald-700" />
              <span>NCBI PubMed E-utilities</span>
            </div>
            {pubmedSourceMode && (
              <span
                className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                  pubmedSourceMode === 'live'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}
              >
                {pubmedSourceMode === 'live' ? 'LIVE NCBI' : 'CURATED CACHE'}
              </span>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void fetchPubMed(pubmedQuery);
            }}
            className="flex items-center gap-2"
          >
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                data-testid="pubmed-live-query-input"
                value={pubmedQuery}
                onChange={(e) => setPubmedQuery(e.target.value)}
                placeholder="e.g. GCK dorzagliatin clinical trial"
                className="w-full h-8 pl-8 pr-2.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <button
              type="submit"
              data-testid="pubmed-live-search-btn"
              disabled={pubmedLoading}
              className="h-8 px-3 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium cursor-pointer disabled:opacity-50 shrink-0"
            >
              {pubmedLoading ? '...' : locale === 'en' ? 'Search' : '检索'}
            </button>
          </form>

          {pubmedError ? (
            <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded p-2.5">
              {pubmedError}
            </div>
          ) : pubmedArticles.length === 0 && !pubmedLoading ? (
            <div className="text-xs text-slate-500 py-4 text-center">
              {locale === 'en' ? 'No PubMed records found.' : '未检索到相关 PubMed 文献。'}
            </div>
          ) : (
            <ul className="divide-y divide-slate-200 bg-white border border-slate-200 rounded-md overflow-hidden">
              {pubmedArticles.slice(0, 4).map((art) => (
                <li key={art.pmid} className="p-2.5 hover:bg-slate-50 transition-colors">
                  <a
                    href={art.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group block space-y-1"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-medium text-slate-900 group-hover:text-blue-700 leading-snug line-clamp-2">
                        {art.title}
                      </span>
                      <ExternalLink className="w-3 h-3 text-slate-400 group-hover:text-blue-600 shrink-0 mt-0.5" />
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-500 font-mono">
                      <span className="text-blue-700 font-semibold">PMID:{art.pmid}</span>
                      <span>{art.journal}</span>
                      <span>{art.pubdate}</span>
                      <span className="font-sans text-slate-400">{art.authors}</span>
                    </div>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
};
