import React, { useState } from 'react';
import { ExternalLink, Layers } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { ANALYTICS_TRANSLATIONS } from '../i18n/analyticsTranslations';
import {
  ALPHAFOLD_BAND_COLORS,
  type AlphaFoldConfidenceProfile,
  type PlddtBand,
} from '../scientific/analytics';

interface AlphaFoldConfidencePanelProps {
  profile: AlphaFoldConfidenceProfile;
}

function paeErrorToColor(errAngstrom: number): string {
  // AlphaFold DB canonical green gradient: 0 Å -> deep emerald (#004d34), 30 Å -> near white (#f1f5f9)
  const norm = Math.max(0, Math.min(1, errAngstrom / 30));
  const r = Math.round(0 + norm * 241);
  const g = Math.round(77 + norm * (245 - 77));
  const b = Math.round(52 + norm * (249 - 52));
  return `rgb(${r}, ${g}, ${b})`;
}

const BAND_ORDER: PlddtBand[] = ['very_high', 'confident', 'low', 'very_low'];

export const AlphaFoldConfidencePanel: React.FC<AlphaFoldConfidencePanelProps> = ({
  profile,
}) => {
  const { locale } = useI18n();
  const af = ANALYTICS_TRANSLATIONS[locale].alphafold;
  const [hoveredCell, setHoveredCell] = useState<{
    i: number;
    j: number;
    err: number;
  } | null>(null);

  return (
    <section
      aria-label={af.sectionTitle}
      data-testid="alphafold-confidence-panel"
      className="bg-white border border-slate-200 rounded-lg p-5 space-y-5"
    >
      {/* Header & Official External Structure DB Links */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-blue-700 shrink-0" />
            <h2 className="text-base font-semibold text-slate-900">{af.sectionTitle}</h2>
          </div>
          <p className="text-xs text-slate-500 leading-relaxed">{af.sectionSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className="text-[11px] text-slate-500 mr-1">{af.extLinksLabel}:</span>
          <a
            href={profile.alphafoldUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="ext-link-alphafold"
            className="px-2.5 py-1 text-[11px] font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded inline-flex items-center gap-1"
          >
            <span>{af.linkAlphaFold}</span>
            <ExternalLink className="w-3 h-3" />
          </a>
          <a
            href={profile.uniprotUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="ext-link-uniprot"
            className="px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded inline-flex items-center gap-1"
          >
            <span>
              {af.linkUniProt} ({profile.uniprotId})
            </span>
            <ExternalLink className="w-3 h-3" />
          </a>
          <a
            href={profile.pdbUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="ext-link-pdb"
            className="px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded inline-flex items-center gap-1"
          >
            <span>
              {af.linkPdb} ({profile.pdbId})
            </span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>

      {/* KPI Strip + Canonical pLDDT Band Legend */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
        <div className="lg:col-span-5 grid grid-cols-3 gap-3">
          <div className="bg-slate-50 border border-slate-200 rounded p-3">
            <div className="text-[11px] text-slate-500">{af.meanPlddtLabel}</div>
            <div className="text-lg font-mono font-bold tabular-nums text-slate-900 mt-0.5">
              {profile.meanPlddt.toFixed(1)}
            </div>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded p-3">
            <div className="text-[11px] text-slate-500">{af.pocketPlddtLabel}</div>
            <div className="text-lg font-mono font-bold tabular-nums text-blue-700 mt-0.5">
              {profile.pocketMeanPlddt.toFixed(1)}
            </div>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded p-3">
            <div className="text-[11px] text-slate-500">{af.ptmLabel}</div>
            <div className="text-lg font-mono font-bold tabular-nums text-slate-900 mt-0.5">
              {profile.ptmEstimate.toFixed(2)}
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 flex flex-wrap items-center justify-start lg:justify-end gap-3 text-[11px] text-slate-700">
          {BAND_ORDER.map((band) => (
            <span key={band} className="inline-flex items-center gap-1.5 font-medium">
              <span
                className="w-3 h-3 rounded-xs border border-slate-300 inline-block"
                style={{ backgroundColor: ALPHAFOLD_BAND_COLORS[band].hex }}
              />
              <span>{af.bands[band]}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Split: PAE Heatmap (Left) + Domain Confidence & Residue Scores (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* PAE Heatmap */}
        <div className="lg:col-span-5 space-y-2.5">
          <div>
            <h3 className="text-xs font-semibold text-slate-900">{af.paeTitle}</h3>
            <p className="text-[11px] text-slate-500 mt-0.5">{af.paeSubtitle}</p>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-md p-3 space-y-2">
            <div
              className="grid gap-px bg-slate-200 border border-slate-300 aspect-square w-full max-w-[272px] mx-auto"
              style={{
                gridTemplateColumns: `repeat(${profile.paeMatrix.length}, minmax(0, 1fr))`,
              }}
              data-testid="alphafold-pae-matrix"
            >
              {profile.paeMatrix.map((row, i) =>
                row.map((err, j) => (
                  <button
                    key={`${i}-${j}`}
                    type="button"
                    onMouseEnter={() => setHoveredCell({ i, j, err })}
                    onFocus={() => setHoveredCell({ i, j, err })}
                    onMouseLeave={() => setHoveredCell(null)}
                    aria-label={`Res ${profile.paeAxisLabels[i]} vs ${profile.paeAxisLabels[j]}: ${err} A`}
                    className="w-full h-full focus:outline-none focus:ring-1 focus:ring-blue-600 cursor-crosshair"
                    style={{ backgroundColor: paeErrorToColor(err) }}
                  />
                ))
              )}
            </div>

            <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 max-w-[272px] mx-auto">
              <span>0 Å</span>
              <div
                className="h-2 flex-1 mx-2 rounded-xs border border-slate-300"
                style={{
                  background: 'linear-gradient(90deg, #004d34 0%, #6eb59b 50%, #f1f5f9 100%)',
                }}
              />
              <span>30 Å</span>
            </div>

            <div className="text-[11px] text-center font-mono text-slate-700 min-h-[18px]">
              {hoveredCell ? (
                <span>
                  {af.paeTooltipPrefix} #{profile.paeAxisLabels[hoveredCell.i]} × #
                  {profile.paeAxisLabels[hoveredCell.j]} →{' '}
                  <strong className="text-slate-900">
                    {hoveredCell.err.toFixed(1)} {af.paeErrorUnit}
                  </strong>
                </span>
              ) : (
                <span className="text-slate-400">{af.paeHoverHint}</span>
              )}
            </div>
          </div>
        </div>

        {/* Structural Domains Table + Pocket Residue pLDDT Strip */}
        <div className="lg:col-span-7 space-y-4">
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-slate-900">{af.domainsTitle}</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500">
                    <th className="py-2 pr-3">{af.colDomain}</th>
                    <th className="py-2 px-2 font-mono">{af.colRange}</th>
                    <th className="py-2 px-2 text-right">{af.colMeanPlddt}</th>
                    <th className="py-2 pl-2 text-right">{af.colBand}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {profile.domains.map((dom) => (
                    <tr key={dom.id}>
                      <td className="py-2.5 pr-3 font-medium text-slate-900">{dom.name}</td>
                      <td className="py-2.5 px-2 font-mono text-slate-600 whitespace-nowrap">
                        {dom.startRes}–{dom.endRes}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono font-semibold tabular-nums text-slate-900">
                        {dom.meanPlddt.toFixed(1)}
                      </td>
                      <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700">
                          <span
                            className="w-2.5 h-2.5 rounded-xs border border-slate-300 inline-block"
                            style={{ backgroundColor: ALPHAFOLD_BAND_COLORS[dom.band].hex }}
                          />
                          <span>{af.bands[dom.band]}</span>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pocket Residue pLDDT Badges */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-100">
            {profile.residueConfidences.map((rc) => (
              <div
                key={rc.residueId}
                className="flex items-center justify-between gap-2 px-3 py-2 bg-slate-50 border border-slate-200 rounded text-xs"
              >
                <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-slate-900">
                  <span
                    className="w-2.5 h-2.5 rounded-full inline-block shrink-0"
                    style={{ backgroundColor: rc.colorHex }}
                  />
                  <span>{rc.label}</span>
                </span>
                <span className="font-mono tabular-nums text-slate-700">
                  {rc.plddt.toFixed(1)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <p className="text-[11px] text-slate-500 pt-1">{af.disclaimer}</p>
    </section>
  );
};
