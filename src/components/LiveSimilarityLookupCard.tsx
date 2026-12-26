import React, { useState } from 'react';
import {
  ExternalLink,
  Globe,
  Loader2,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

export interface SimilarAnalogRecord {
  externalId: string;
  name: string;
  smiles: string;
  similarityPct: number;
  maxPhase: number;
  source: 'ChEMBL' | 'PubChem' | 'Clinical-Benchmark';
  referenceUrl: string;
  note?: string;
}

interface LiveSimilarityResponse {
  source: 'ChEMBL' | 'PubChem' | 'Clinical-Benchmark';
  thresholdPct: number;
  noveltyAssessment: 'HIGH_NOVELTY_FTO' | 'MODERATE_ANALOG_OVERLAP' | 'CLOSE_KNOWN_CLINICAL';
  analogs: SimilarAnalogRecord[];
  message: string;
}

interface LiveSimilarityLookupCardProps {
  smiles: string;
  moleculeName: string;
  onAddAnalogToPool?: (name: string, smiles: string) => void;
}

export const LiveSimilarityLookupCard: React.FC<LiveSimilarityLookupCardProps> = ({
  smiles,
  moleculeName,
  onAddAnalogToPool,
}) => {
  const { locale } = useI18n();
  const isEn = locale === 'en';

  const [thresholdPct, setThresholdPct] = useState(70);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<LiveSimilarityResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleLookup = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const resp = await fetch('/api/external/chembl-similarity', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ smiles, thresholdPct }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setErrorMsg(data.error || (isEn ? 'Similarity search failed' : '相似结构查新请求失败'));
        setResult(null);
      } else {
        setResult(data as LiveSimilarityResponse);
      }
    } catch {
      setErrorMsg(isEn ? 'Network error reaching similarity service' : '网络请求异常，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      data-testid="live-similarity-card"
      className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-700">
            <Globe className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {isEn
                ? 'Live ChEMBL / PubChem Structural Similarity & Novelty (FTO) Lookup'
                : '实时 ChEMBL / PubChem 相似结构与专利自由度（FTO）查新'}
            </h3>
            <p className="text-xs text-slate-500">
              {isEn
                ? `Query real public medicinal-chemistry databases for known clinical analogs of ${moleculeName}.`
                : `针对当前分子「${moleculeName}」直连公共药化库检索已知类似物、Tanimoto 相似度及最高临床阶段。`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 text-xs text-slate-600">
            <span>{isEn ? 'Tanimoto ≥' : '相似度阈值 ≥'}</span>
            <select
              data-testid="similarity-threshold-select"
              value={thresholdPct}
              onChange={(e) => setThresholdPct(Number(e.target.value))}
              className="px-2 py-1.5 text-xs font-mono font-semibold border border-slate-300 rounded-md bg-white text-slate-800"
            >
              <option value={70}>70%</option>
              <option value={80}>80%</option>
              <option value={85}>85%</option>
              <option value={90}>90%</option>
            </select>
          </label>
          <button
            type="button"
            data-testid="similarity-search-btn"
            onClick={() => void handleLookup()}
            disabled={loading || !smiles.trim()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:opacity-40 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
            <span>{isEn ? 'Run Live FTO Search' : '实时结构查新'}</span>
          </button>
        </div>
      </div>

      <div className="p-5 space-y-3">
        {errorMsg && (
          <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
            {errorMsg}
          </div>
        )}

        {!result && !loading && !errorMsg && (
          <div className="text-xs text-slate-500 bg-slate-50 border border-dashed border-slate-200 rounded-lg px-4 py-5 text-center">
            {isEn
              ? 'Click "Run Live FTO Search" to check ChEMBL / PubChem for closest known clinical or preclinical compounds.'
              : '点击「实时结构查新」，即刻检索 ChEMBL / PubChem 中最相近的已公开化合物、临床阶段与自由实施（FTO）新颖性评估。'}
          </div>
        )}

        {result && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50 text-xs">
              <div className="flex items-center gap-2">
                {result.noveltyAssessment === 'HIGH_NOVELTY_FTO' ? (
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                ) : (
                  <ShieldAlert className="w-4 h-4 text-amber-600" />
                )}
                <span className="font-bold text-slate-900">
                  {result.noveltyAssessment === 'HIGH_NOVELTY_FTO'
                    ? isEn
                      ? 'High Structural Novelty (Favorable FTO)'
                      : '结构新颖性高（FTO 空间有利）'
                    : result.noveltyAssessment === 'MODERATE_ANALOG_OVERLAP'
                    ? isEn
                      ? 'Moderate Analog Overlap (Review Markush Claims)'
                      : '存在中等相似结构（建议核查马库什权利要求）'
                    : isEn
                    ? 'Close Known Clinical Compound Detected'
                    : '检测到高度近似已知临床化合物（需骨架跃迁）'}
                </span>
              </div>
              <span className="text-[11px] font-mono text-slate-500">
                Source: {result.source} · ≥{result.thresholdPct}%
              </span>
            </div>

            <div className="border border-slate-200 rounded-lg overflow-x-auto">
              <table
                data-testid="similarity-results-table"
                className="w-full text-left border-collapse text-xs"
              >
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                    <th className="py-2 px-3">{isEn ? 'Database ID & Name' : '公开库编号与名称'}</th>
                    <th className="py-2 px-2 text-right">{isEn ? 'Tanimoto' : '相似度'}</th>
                    <th className="py-2 px-2 text-center">{isEn ? 'Clinical Phase' : '最高临床阶段'}</th>
                    <th className="py-2 px-3 text-right">{isEn ? 'Actions' : '操作'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {result.analogs.map((analog) => (
                    <tr key={analog.externalId} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-900">{analog.name}</div>
                        <div className="text-[11px] font-mono text-slate-500">
                          {analog.externalId} · {analog.source}
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono font-bold text-sky-700">
                        {analog.similarityPct.toFixed(1)}%
                      </td>
                      <td className="py-2.5 px-2 text-center">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            analog.maxPhase >= 4
                              ? 'bg-emerald-100 text-emerald-800'
                              : analog.maxPhase >= 2
                              ? 'bg-sky-100 text-sky-800'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {analog.maxPhase >= 4
                            ? isEn
                              ? 'Approved (Ph 4)'
                              : '已上市 (Phase 4)'
                            : analog.maxPhase > 0
                            ? `Phase ${analog.maxPhase}`
                            : isEn
                            ? 'Preclinical'
                            : '临床前'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {onAddAnalogToPool && analog.smiles && (
                            <button
                              type="button"
                              onClick={() => onAddAnalogToPool(`${analog.name} (${analog.externalId})`, analog.smiles)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-100 hover:bg-indigo-100 hover:text-indigo-700 text-slate-700 text-[11px] font-semibold cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              <span>{isEn ? 'Compare' : '加入对比'}</span>
                            </button>
                          )}
                          <a
                            href={analog.referenceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-0.5 text-sky-700 hover:underline text-[11px] font-medium"
                          >
                            <span>{analog.source === 'PubChem' ? 'PubChem' : 'ChEMBL'}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {result.analogs.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-5 text-center text-slate-500">
                        {isEn
                          ? `No known compounds found above ${result.thresholdPct}% Tanimoto similarity — strong FTO signal!`
                          : `在 ≥${result.thresholdPct}% 相似度阈值下未检索到已知冲突化合物，具备优异的专利自由实施（FTO）新颖性！`}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </section>
  );
};
