import React, { useEffect, useMemo, useState } from 'react';
import {
  ExternalLink,
  FileText,
  GitBranch,
  Loader2,
  Pin,
  Radar,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V116_COPY } from '../i18n/v116Translations';
import {
  evaluateFtoNoveltyFromHits,
  type FtoScanReport,
  type RawPubChemSimilarityHit,
} from '../scientific/v116Engine';
import {
  buildMarkushPatentSearchBrief,
  buildStandardizedExportFilename,
} from '../scientific/v129ReliabilityEngine';
import type { ProteinTarget } from '../scientific/types';

interface FtoPatentScannerCardProps {
  smiles: string;
  moleculeName: string;
  target: ProteinTarget;
  onApplyHop?: (name: string, smiles: string) => void;
  onPinMolecule?: (item: {
    name: string;
    smiles: string;
    sourceLabel: string;
    targetSymbol: string;
  }) => void;
}

const SAFE_PUBCHEM_URL_RE = /^https:\/\/pubchem\.ncbi\.nlm\.nih\.gov\/compound\/\d{1,12}$/;

export const FtoPatentScannerCard: React.FC<FtoPatentScannerCardProps> = ({
  smiles,
  moleculeName,
  target,
  onApplyHop,
  onPinMolecule,
}) => {
  const { locale } = useI18n();
  const copy = V116_COPY[locale].ftoScanner;

  const [thresholdPct, setThresholdPct] = useState<number>(80);
  const [liveHits, setLiveHits] = useState<RawPubChemSimilarityHit[]>([]);
  const [sourceMode, setSourceMode] = useState<'pubchem-live' | 'local-fallback'>('local-fallback');
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [hasScannedLive, setHasScannedLive] = useState(false);

  // Reset live hits when query SMILES changes
  useEffect(() => {
    setLiveHits([]);
    setSourceMode('local-fallback');
    setFallbackNotice(null);
    setScanError(null);
    setHasScannedLive(false);
  }, [smiles]);

  const report: FtoScanReport = useMemo(
    () =>
      evaluateFtoNoveltyFromHits({
        queryName: moleculeName,
        querySmiles: smiles,
        target,
        livePubChemHits: liveHits,
        sourceMode,
        thresholdPct,
        fallbackNotice,
      }),
    [moleculeName, smiles, target, liveHits, sourceMode, thresholdPct, fallbackNotice]
  );

  const handleRunLiveScan = async () => {
    setIsScanning(true);
    setScanError(null);
    try {
      const resp = await fetch('/api/external/fto-scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ smiles, threshold: thresholdPct }),
      });
      const data = (await resp.json()) as {
        sourceMode?: 'pubchem-live' | 'local-fallback';
        hits?: RawPubChemSimilarityHit[];
        fallbackNotice?: string | null;
        error?: string;
      };
      if (!resp.ok) {
        throw new Error(data.error || `HTTP ${resp.status}`);
      }
      setLiveHits(Array.isArray(data.hits) ? data.hits : []);
      setSourceMode(data.sourceMode === 'pubchem-live' ? 'pubchem-live' : 'local-fallback');
      setFallbackNotice(data.fallbackNotice ?? null);
      setHasScannedLive(true);
    } catch (err: unknown) {
      setScanError(err instanceof Error ? err.message : 'FTO scan failed');
    } finally {
      setIsScanning(false);
    }
  };

  const tierStyle =
    report.riskTier === 'GREEN_LIGHT'
      ? {
          label: `● ${copy.tierGreen}`,
          cls: 'text-emerald-800 bg-emerald-50 border-emerald-200',
          icon: ShieldCheck,
        }
      : report.riskTier === 'NEAR_NEIGHBOR'
        ? {
            label: `▲ ${copy.tierNeighbor}`,
            cls: 'text-amber-800 bg-amber-50 border-amber-200',
            icon: ShieldAlert,
          }
        : {
            label: `✖ ${copy.tierCollision}`,
            cls: 'text-rose-800 bg-rose-50 border-rose-200',
            icon: ShieldAlert,
          };

  return (
    <section
      id="sec-fto-scanner"
      data-testid="fto-scanner-card"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Radar className="w-4 h-4 text-blue-700" />
            <h2 className="text-sm font-bold text-slate-900">{copy.title}</h2>
          </div>
          <p className="text-xs text-slate-600">{copy.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600">
            <span>{copy.thresholdLabel}</span>
            <select
              data-testid="fto-threshold-select"
              value={thresholdPct}
              onChange={(e) => setThresholdPct(Number(e.target.value))}
              className="h-8 px-2 rounded-md border border-slate-300 bg-white font-mono text-xs text-slate-900"
            >
              <option value={75}>≥ 75%</option>
              <option value={80}>≥ 80%</option>
              <option value={85}>≥ 85%</option>
              <option value={90}>≥ 90%</option>
            </select>
          </label>
          <button
            type="button"
            data-testid="export-markush-brief-btn"
            onClick={() => {
              const md = buildMarkushPatentSearchBrief({
                moleculeName,
                smiles,
                target,
                ftoReport: report,
              });
              const filename = buildStandardizedExportFilename(
                target.symbol,
                'Markush_FTO_Search_Brief',
                'md'
              );
              const blob = new Blob([md], { type: 'text/markdown;charset=utf-8;' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = filename;
              a.click();
              URL.revokeObjectURL(url);
            }}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shadow-xs"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>
              {locale === 'en' ? 'Export Markush Brief (.md)' : '一键生成 Markush 检索需求书 (.md)'}
            </span>
          </button>
          <button
            type="button"
            data-testid="run-fto-scan-btn"
            disabled={isScanning}
            onClick={() => void handleRunLiveScan()}
            className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-md bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            {isScanning ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Radar className="w-3.5 h-3.5" />
            )}
            <span>{isScanning ? copy.scanningBtn : copy.scanBtn}</span>
          </button>
        </div>
      </div>

      {/* v1.29.0: Explicit FTO Non-Novelty Legal Boundary Disclaimer */}
      <div
        data-testid="fto-non-novelty-disclaimer"
        className="flex items-start gap-2 rounded-lg bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-950"
      >
        <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong className="font-semibold">
            {locale === 'en'
              ? 'Non-Novelty Disclaimer (Similarity Screen Only): '
              : '非专利新颖性结论声明：'}
          </strong>
          {locale === 'en'
            ? 'This FTO check only computes 2D Morgan/PubChem Tanimoto similarity against public structures and does NOT constitute legal patentability or Freedom-to-Operate clearance. Export the Markush Search Brief above for formal attorney review in SciFinder / PatSnap / Derwent.'
            : '此处 FTO 仅基于 2D Tanimoto 指纹相似度进行公开库初筛，绝不构成专利新颖性、创造性或自由实施（FTO）法律意见；低相似度分子仍可能落入现有通式（Markush）权利要求范围，立项前请点击右上角导出《Markush 检索需求书》交由专业专利代理师复核。'}
        </p>
      </div>

      {/* Verdict & Novelty Telemetry Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-lg px-4 py-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              data-testid="fto-risk-badge"
              className={`px-2 py-0.5 rounded border font-semibold ${tierStyle.cls}`}
            >
              {tierStyle.label}
            </span>
            <span className="text-slate-500">
              {hasScannedLive && sourceMode === 'pubchem-live' ? copy.sourceLive : copy.sourceFallback}
            </span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="font-mono tabular-nums text-slate-800 font-semibold">
              Max Tanimoto {report.maxTanimoto.toFixed(3)} · Novelty {report.noveltyPct}%
            </span>
            <span
              data-testid="fto-card-non-patent-badge"
              className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-bold"
            >
              {locale === 'en' ? 'Non-Patent Conclusion' : '非专利结论'}
            </span>
          </div>
          <p className="text-xs text-slate-700">{report.summaryHeadline}</p>
        </div>
      </div>

      {scanError && (
        <div role="alert" className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-md px-3 py-2">
          ✖ {scanError}
        </div>
      )}
      {fallbackNotice && (
        <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
          ▲ {fallbackNotice}
        </div>
      )}

      {/* Nearest Prior-Art Structures Table */}
      <div className="space-y-2">
        <h3 className="text-xs font-semibold text-slate-800">{copy.neighborsTitle}</h3>
        {report.neighbors.length === 0 ? (
          <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md px-3.5 py-2.5">
            ● {copy.noNeighbors}
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table data-testid="fto-neighbors-table" className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-600">
                  <th className="py-2 px-3 font-semibold">{copy.colCompound}</th>
                  <th className="py-2 px-3 font-semibold">{copy.colSource}</th>
                  <th className="py-2 px-3 font-semibold">{copy.colFormulaMw}</th>
                  <th className="py-2 px-3 text-right font-semibold">{copy.colTanimoto}</th>
                  <th className="py-2 px-3 text-right font-semibold">{copy.colLink}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.neighbors.slice(0, 5).map((nb) => {
                  const safeUrl = nb.pubchemUrl && SAFE_PUBCHEM_URL_RE.test(nb.pubchemUrl) ? nb.pubchemUrl : null;
                  const simTone =
                    nb.tanimoto >= 0.85
                      ? 'text-rose-700 font-bold'
                      : nb.tanimoto >= 0.7
                        ? 'text-amber-700 font-semibold'
                        : 'text-emerald-700 font-medium';
                  return (
                    <tr key={`${nb.cid ?? nb.name}-${nb.smiles}`} className="hover:bg-slate-50/70">
                      <td className="py-2 px-3">
                        <div className="font-semibold text-slate-900">{nb.name}</div>
                        <div className="text-[10px] font-mono text-slate-500 truncate max-w-[320px]">
                          {nb.smiles}
                        </div>
                      </td>
                      <td className="py-2 px-3 text-[11px] text-slate-600 whitespace-nowrap">
                        {nb.source}
                      </td>
                      <td className="py-2 px-3 font-mono tabular-nums text-[11px] text-slate-700 whitespace-nowrap">
                        {nb.formula} · {nb.molecularWeight} Da
                      </td>
                      <td className={`py-2 px-3 text-right font-mono tabular-nums whitespace-nowrap ${simTone}`}>
                        {nb.tanimoto.toFixed(3)}
                      </td>
                      <td className="py-2 px-3 text-right whitespace-nowrap">
                        {safeUrl ? (
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-blue-700 hover:underline font-mono text-[11px]"
                          >
                            <span>CID {nb.cid}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 1-Click De-Collision Scaffold Hop Alternatives */}
      {report.deCollisionHops.length > 0 && (
        <div className="space-y-2.5 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
            <GitBranch className="w-3.5 h-3.5 text-blue-700" />
            <span>{copy.deCollisionTitle}</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {report.deCollisionHops.map((hop, idx) => (
              <div
                key={hop.transformId}
                className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/60 flex flex-col justify-between gap-2.5"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-900">{hop.strategyLabel}</span>
                    <span className="font-mono text-[11px] font-semibold text-emerald-700 tabular-nums">
                      {hop.collisionDropPct >= 0 ? `−${hop.collisionDropPct}%` : `+${Math.abs(hop.collisionDropPct)}%`} Prior Art
                    </span>
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-slate-600">
                    Prior-Art Tanimoto {hop.tanimotoToNearestPriorArt.toFixed(2)} · MPO {hop.mpoScore} (
                    {hop.deltaMpo >= 0 ? '+' : ''}
                    {hop.deltaMpo})
                  </div>
                  <div className="text-[10px] font-mono text-slate-500 break-all line-clamp-2">
                    {hop.smiles}
                  </div>
                  <p className="text-[11px] text-slate-600 line-clamp-2">{hop.rationale}</p>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  {onApplyHop && (
                    <button
                      type="button"
                      data-testid={`fto-decollision-hop-btn-${idx}`}
                      onClick={() => onApplyHop(hop.name, hop.smiles)}
                      className="flex-1 h-7 px-2.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {copy.applyHopBtn}
                    </button>
                  )}
                  {onPinMolecule && (
                    <button
                      type="button"
                      data-testid={`fto-pin-hop-btn-${idx}`}
                      onClick={() =>
                        onPinMolecule({
                          name: hop.name,
                          smiles: hop.smiles,
                          sourceLabel: 'FTO Scaffold Hop',
                          targetSymbol: target.symbol,
                        })
                      }
                      className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Pin className="w-3 h-3" />
                      <span>{copy.pinHopBtn}</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
