import React, { useMemo, useState } from 'react';
import { Filter, Layers, Pin, Play, Plus, Upload } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V117_COPY } from '../i18n/v117Translations';
import type { ProteinTarget } from '../scientific/types';
import {
  generateCuratedVhtsLibrary,
  parseCustomVhtsText,
  runVirtualHtsFunnel,
  type VhtsChemicalSpacePoint,
  type VhtsScreeningResult,
} from '../scientific/v117Engine';

interface VhtsFunnelCardProps {
  target: ProteinTarget;
  onAddCandidate: (name: string, smiles: string) => string | null;
  onPinMolecule?: (item: {
    name: string;
    smiles: string;
    sourceLabel: string;
    targetSymbol: string;
  }) => void;
  pinnedSmilesSet?: Set<string>;
}

export const VhtsFunnelCard: React.FC<VhtsFunnelCardProps> = ({
  target,
  onAddCandidate,
  onPinMolecule,
  pinnedSmilesSet,
}) => {
  const { locale } = useI18n();
  const copy = V117_COPY[locale].vhtsFunnel;

  const [result, setResult] = useState<VhtsScreeningResult | null>(null);
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [customText, setCustomText] = useState('');
  const [selectedPoint, setSelectedPoint] = useState<VhtsChemicalSpacePoint | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const handleRunBuiltin = () => {
    const library = generateCuratedVhtsLibrary(120);
    const res = runVirtualHtsFunnel(library, target);
    setResult(res);
    setSelectedPoint(res.topClusterHits[0] ?? null);
    setToastMsg(null);
  };

  const handleRunCustom = () => {
    const parsed = parseCustomVhtsText(customText);
    if (parsed.length === 0) return;
    const res = runVirtualHtsFunnel(parsed, target);
    setResult(res);
    setSelectedPoint(res.topClusterHits[0] ?? null);
    setToastMsg(null);
  };

  const clusterLegend = useMemo(() => {
    if (!result) return [];
    const map = new Map<string, { color: string; total: number; passed: number }>();
    for (const pt of result.points) {
      const prev = map.get(pt.scaffoldCluster) ?? {
        color: pt.clusterColor,
        total: 0,
        passed: 0,
      };
      prev.total += 1;
      if (pt.passedAllGates) prev.passed += 1;
      map.set(pt.scaffoldCluster, prev);
    }
    return Array.from(map.entries()).map(([name, info]) => ({ name, ...info }));
  }, [result]);

  const handleImportHit = (hit: VhtsChemicalSpacePoint) => {
    const err = onAddCandidate(hit.name, hit.smiles);
    setToastMsg(err ? `✖ ${err}` : `${hit.name} — ${copy.importedToast}`);
    setTimeout(() => setToastMsg(null), 2800);
  };

  return (
    <section
      id="sec-vhts-funnel"
      data-testid="vhts-funnel-card"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-5 scroll-mt-24"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-blue-700 shrink-0" />
            <h2 className="text-base font-bold text-slate-900">{copy.title}</h2>
          </div>
          <p className="text-xs text-slate-600 mt-1">{copy.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="vhts-custom-toggle-btn"
            onClick={() => setShowCustomInput((v) => !v)}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-medium bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{copy.customToggleBtn}</span>
          </button>
          <button
            type="button"
            data-testid="run-vhts-btn"
            onClick={handleRunBuiltin}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg text-xs font-semibold bg-blue-700 hover:bg-blue-800 text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{copy.runBuiltinBtn}</span>
          </button>
        </div>
      </div>

      {showCustomInput && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
          <textarea
            data-testid="vhts-custom-textarea"
            rows={4}
            value={customText}
            onChange={(e) => setCustomText(e.target.value)}
            placeholder={copy.customPlaceholder}
            className="w-full p-2.5 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
          />
          <div className="flex justify-end">
            <button
              type="button"
              data-testid="run-vhts-custom-btn"
              onClick={handleRunCustom}
              disabled={!customText.trim()}
              className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-md text-xs font-semibold bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{copy.runCustomBtn}</span>
            </button>
          </div>
        </div>
      )}

      {toastMsg && (
        <div
          data-testid="vhts-import-toast"
          className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md px-3.5 py-2 font-medium"
        >
          ✓ {toastMsg}
        </div>
      )}

      {!result ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/70 px-5 py-6 text-center space-y-2">
          <Layers className="w-5 h-5 text-slate-400 mx-auto" />
          <p className="text-xs text-slate-600">
            {target.symbol} · {copy.subtitle}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Funnel + 2D Chemical Space Scatter Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left: 5-Stage Horizontal vHTS Funnel (5 cols) */}
            <div className="lg:col-span-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-slate-800">{copy.funnelTitle}</h3>
                <span className="text-[11px] font-mono font-semibold text-blue-800 whitespace-nowrap">
                  {result.passedCount} / {result.totalInputCount} ({result.clusterCount} clusters)
                </span>
              </div>

              <div data-testid="vhts-funnel-stages" className="space-y-2.5">
                {result.funnelStages.map((st, idx) => {
                  const barColors = [
                    'bg-slate-700',
                    'bg-blue-700',
                    'bg-indigo-600',
                    'bg-teal-600',
                    'bg-emerald-600',
                  ];
                  return (
                    <div
                      key={st.stageIndex}
                      className="rounded-lg border border-slate-200 bg-slate-50/60 p-2.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-900">
                          S{st.stageIndex}. {st.label}
                        </span>
                        <span className="font-mono font-bold text-slate-800 whitespace-nowrap">
                          {st.remainingCount}{' '}
                          <span className="text-[10px] font-normal text-slate-500">
                            ({st.passRatePct}%)
                          </span>
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            barColors[idx % barColors.length]
                          }`}
                          style={{ width: `${Math.max(4, st.passRatePct)}%` }}
                        />
                      </div>
                      <div className="text-[10px] text-slate-500">{st.criterion}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: 2D Chemical Space Scaffold Map (7 cols) */}
            <div className="lg:col-span-7 space-y-2.5">
              <div>
                <h3 className="text-xs font-semibold text-slate-800">{copy.mapTitle}</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">{copy.mapSubtitle}</p>
              </div>

              <div className="border border-slate-200 rounded-lg bg-slate-50/40 p-3 space-y-2.5">
                <svg
                  data-testid="chemical-space-svg"
                  viewBox="0 0 460 240"
                  className="w-full h-[230px] bg-white border border-slate-200 rounded"
                  role="img"
                  aria-label={copy.mapTitle}
                >
                  {/* Gridlines */}
                  {[40, 80, 120, 160, 200].map((gy) => (
                    <line
                      key={`h-${gy}`}
                      x1="36"
                      y1={gy}
                      x2="444"
                      y2={gy}
                      stroke="#F1F5F9"
                      strokeWidth="1"
                    />
                  ))}
                  {[100, 180, 260, 340, 420].map((gx) => (
                    <line
                      key={`v-${gx}`}
                      x1={gx}
                      y1="16"
                      x2={gx}
                      y2="210"
                      stroke="#F1F5F9"
                      strokeWidth="1"
                    />
                  ))}

                  {/* Axes */}
                  <line x1="36" y1="210" x2="444" y2="210" stroke="#94A3B8" strokeWidth="1" />
                  <line x1="36" y1="16" x2="36" y2="210" stroke="#94A3B8" strokeWidth="1" />
                  <text
                    x="240"
                    y="232"
                    textAnchor="middle"
                    fill="#64748B"
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    PC1 (Lipophilicity / MW) →
                  </text>
                  <text
                    x="13"
                    y="115"
                    textAnchor="middle"
                    fill="#64748B"
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                    transform="rotate(-90 13 115)"
                  >
                    PC2 (Polarity / QED) →
                  </text>

                  {/* Points: render eliminated first, then passed hits on top */}
                  {result.points
                    .filter((pt) => !pt.passedAllGates)
                    .map((pt) => {
                      const cx = 42 + (pt.x / 100) * 394;
                      const cy = 204 - (pt.y / 100) * 180;
                      const isSelected = selectedPoint?.id === pt.id;
                      return (
                        <circle
                          key={pt.id}
                          cx={cx}
                          cy={cy}
                          r={isSelected ? 5 : 3.2}
                          fill="#CBD5E1"
                          stroke={isSelected ? '#0F172A' : '#94A3B8'}
                          strokeWidth={isSelected ? 1.5 : 0.6}
                          opacity={0.72}
                          className="cursor-pointer"
                          onMouseEnter={() => setSelectedPoint(pt)}
                          onClick={() => setSelectedPoint(pt)}
                        />
                      );
                    })}
                  {result.points
                    .filter((pt) => pt.passedAllGates)
                    .map((pt) => {
                      const cx = 42 + (pt.x / 100) * 394;
                      const cy = 204 - (pt.y / 100) * 180;
                      const isSelected = selectedPoint?.id === pt.id;
                      return (
                        <circle
                          key={pt.id}
                          cx={cx}
                          cy={cy}
                          r={isSelected ? 6.5 : 4.5}
                          fill={pt.clusterColor}
                          stroke={isSelected ? '#0F172A' : '#FFFFFF'}
                          strokeWidth={isSelected ? 2 : 1}
                          className="cursor-pointer"
                          onMouseEnter={() => setSelectedPoint(pt)}
                          onClick={() => setSelectedPoint(pt)}
                        />
                      );
                    })}
                </svg>

                {/* Scaffold Cluster Legend */}
                <div className="flex flex-wrap gap-2 text-[11px]">
                  {clusterLegend.map((cl) => (
                    <span
                      key={cl.name}
                      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full inline-block shrink-0"
                        style={{ backgroundColor: cl.color }}
                      />
                      <span>{cl.name}</span>
                      <span className="font-mono text-slate-500">
                        ({cl.passed}/{cl.total})
                      </span>
                    </span>
                  ))}
                </div>

                {/* Selected Point Inspector Strip */}
                {selectedPoint && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono bg-white border border-slate-200 rounded px-3 py-1.5 text-slate-700">
                    <span className="font-semibold text-slate-900">
                      {selectedPoint.name} ({selectedPoint.scaffoldCluster})
                    </span>
                    <span>
                      MW {selectedPoint.mw.toFixed(0)} · cLogP {selectedPoint.logP.toFixed(2)} ·
                      LogS {selectedPoint.logS.toFixed(2)} · MPO {selectedPoint.mpoScore.toFixed(1)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Top Representative Cluster Hits Table */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-slate-800">{copy.hitsTitle}</h3>
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-600">
                    <th className="py-2 px-3 font-semibold whitespace-nowrap">{copy.colName}</th>
                    <th className="py-2 px-3 font-semibold whitespace-nowrap">{copy.colCluster}</th>
                    <th className="py-2 px-3 font-semibold whitespace-nowrap">{copy.colMwLogp}</th>
                    <th className="py-2 px-3 font-semibold whitespace-nowrap">{copy.colLogSTox}</th>
                    <th className="py-2 px-3 font-semibold whitespace-nowrap text-right">
                      {copy.colMpo}
                    </th>
                    <th className="py-2 px-3 font-semibold whitespace-nowrap text-right">
                      {copy.colActions}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {result.topClusterHits.map((hit, idx) => {
                    const isPinned = pinnedSmilesSet?.has(hit.smiles) ?? false;
                    return (
                      <tr key={hit.id} className="hover:bg-slate-50/70">
                        <td className="py-2 px-3">
                          <div className="font-semibold text-slate-900">{hit.name}</div>
                          <div className="text-[10px] font-mono text-slate-500 max-w-[220px] truncate">
                            {hit.smiles}
                          </div>
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 text-slate-700">
                            <span
                              className="w-2 h-2 rounded-full inline-block shrink-0"
                              style={{ backgroundColor: hit.clusterColor }}
                            />
                            <span>{hit.scaffoldCluster}</span>
                          </span>
                        </td>
                        <td className="py-2 px-3 font-mono whitespace-nowrap text-slate-700">
                          {hit.mw.toFixed(0)} Da / {hit.logP.toFixed(2)}
                        </td>
                        <td className="py-2 px-3 font-mono whitespace-nowrap text-slate-700">
                          {hit.logS.toFixed(2)} / {hit.toxRiskPct.toFixed(0)}%
                        </td>
                        <td className="py-2 px-3 font-mono font-bold text-right text-blue-800 whitespace-nowrap">
                          {hit.mpoScore.toFixed(1)}
                        </td>
                        <td className="py-2 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              data-testid={`vhts-import-hit-${idx}`}
                              onClick={() => handleImportHit(hit)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold bg-blue-700 hover:bg-blue-800 text-white cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              <span>{copy.importHitBtn}</span>
                            </button>
                            {onPinMolecule && (
                              <button
                                type="button"
                                data-testid={`vhts-pin-hit-${idx}`}
                                onClick={() =>
                                  onPinMolecule({
                                    name: hit.name,
                                    smiles: hit.smiles,
                                    sourceLabel: 'vHTS',
                                    targetSymbol: target.symbol,
                                  })
                                }
                                className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border cursor-pointer ${
                                  isPinned
                                    ? 'bg-blue-50 text-blue-800 border-blue-300'
                                    : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300'
                                }`}
                              >
                                <Pin className="w-3 h-3" />
                                <span>{copy.pinHitBtn}</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
