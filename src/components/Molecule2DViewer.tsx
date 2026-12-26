import React, { useMemo, useState } from 'react';
import { RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import type { MolecularAtom, MolecularGraph } from '../scientific/types';
import type { AtomRiskCategory } from '../scientific/clinicalDoseAndSketcher';
import { useI18n } from '../i18n/I18nContext';

interface Molecule2DViewerProps {
  graph: MolecularGraph;
  title?: string;
  formula?: string;
  heightClass?: string;
  compact?: boolean;
  atomHighlights?: Record<number, AtomRiskCategory[]>;
  activeRiskLayers?: Record<AtomRiskCategory, boolean>;
  interactiveEditMode?: boolean;
  selectedAtomId?: number | null;
  onSelectAtom?: (atomId: number) => void;
}

const RISK_HALO_STYLE: Record<AtomRiskCategory, { fill: string; stroke: string; label: string }> = {
  pains: { fill: 'rgba(244, 63, 94, 0.24)', stroke: '#E11D48', label: 'PAINS' },
  cyp: { fill: 'rgba(245, 158, 11, 0.24)', stroke: '#D97706', label: 'CYP' },
  herg: { fill: 'rgba(139, 92, 246, 0.22)', stroke: '#7C3AED', label: 'hERG' },
};

const ELEMENT_COLOR: Record<string, string> = {
  C: '#0F172A',
  N: '#1D4ED8',
  O: '#DC2626',
  S: '#B45309',
  F: '#059669',
  Cl: '#047857',
  Br: '#991B1B',
  I: '#6D28D9',
  P: '#C2410C',
};

export const Molecule2DViewer: React.FC<Molecule2DViewerProps> = ({
  graph,
  title,
  formula,
  heightClass = 'h-[340px]',
  compact = false,
  atomHighlights,
  activeRiskLayers,
  interactiveEditMode = false,
  selectedAtomId = null,
  onSelectAtom,
}) => {
  const { t } = useI18n();
  const [zoom, setZoom] = useState(1);
  const [showCarbonLabels, setShowCarbonLabels] = useState(false);
  const [hoveredAtom, setHoveredAtom] = useState<MolecularAtom | null>(null);

  const viewBox = useMemo(() => {
    if (graph.atoms.length === 0) return '-100 -100 200 200';
    const xs = graph.atoms.map((a) => a.x);
    const ys = graph.atoms.map((a) => a.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const pad = compact ? 34 : 46;
    const width = Math.max(120, maxX - minX + pad * 2) / zoom;
    const height = Math.max(100, maxY - minY + pad * 2) / zoom;
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    return `${(cx - width / 2).toFixed(1)} ${(cy - height / 2).toFixed(1)} ${width.toFixed(1)} ${height.toFixed(1)}`;
  }, [graph, zoom, compact]);

  return (
    <div
      data-testid="molecule-2d-viewer"
      className={`relative w-full ${heightClass} bg-white border border-slate-200 rounded-lg overflow-hidden select-none`}
    >
      {/* Subtle lab coordinate grid */}
      <svg
        className="w-full h-full cursor-crosshair"
        viewBox={viewBox}
        role="img"
        aria-label={title ? `${title} ${t.viewer.ariaSuffix}` : t.viewer.ariaSuffix}
      >
        <g aria-hidden={!interactiveEditMode ? 'true' : undefined}>
          <defs>
            <pattern
              id="lab-grid"
              width="28"
              height="28"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 28 0 L 0 0 0 28"
                fill="none"
                stroke="#F1F5F9"
                strokeWidth="1"
              />
            </pattern>
          </defs>
          <rect x="-1500" y="-1500" width="3000" height="3000" fill="url(#lab-grid)" />

          {/* Bonds */}
          <g>
            {graph.bonds.map((bond) => {
              const a = graph.atoms[bond.from];
              const b = graph.atoms[bond.to];
              if (!a || !b) return null;
              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const len = Math.hypot(dx, dy) || 1;
              const nx = (-dy / len) * 3.2;
              const ny = (dx / len) * 3.2;

              if (bond.order === 2) {
                return (
                  <g key={bond.id}>
                    <line
                      x1={a.x + nx * 0.75}
                      y1={a.y + ny * 0.75}
                      x2={b.x + nx * 0.75}
                      y2={b.y + ny * 0.75}
                      stroke="#334155"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                    <line
                      x1={a.x - nx * 0.75}
                      y1={a.y - ny * 0.75}
                      x2={b.x - nx * 0.75}
                      y2={b.y - ny * 0.75}
                      stroke="#334155"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </g>
                );
              }

              if (bond.order === 3) {
                return (
                  <g key={bond.id}>
                    <line
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke="#334155"
                      strokeWidth="1.9"
                      strokeLinecap="round"
                    />
                    <line
                      x1={a.x + nx * 1.2}
                      y1={a.y + ny * 1.2}
                      x2={b.x + nx * 1.2}
                      y2={b.y + ny * 1.2}
                      stroke="#334155"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                    <line
                      x1={a.x - nx * 1.2}
                      y1={a.y - ny * 1.2}
                      x2={b.x - nx * 1.2}
                      y2={b.y - ny * 1.2}
                      stroke="#334155"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  </g>
                );
              }

              if (bond.order === 1.5) {
                return (
                  <g key={bond.id}>
                    <line
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke="#334155"
                      strokeWidth="2.1"
                      strokeLinecap="round"
                    />
                    <line
                      x1={a.x + nx * 1.05}
                      y1={a.y + ny * 1.05}
                      x2={b.x + nx * 1.05}
                      y2={b.y + ny * 1.05}
                      stroke="#2563EB"
                      strokeWidth="1.35"
                      strokeDasharray="3.5 3"
                      strokeLinecap="round"
                    />
                  </g>
                );
              }

              return (
                <line
                  key={bond.id}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke="#334155"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                />
              );
            })}
          </g>

          {/* Atoms */}
          <g>
            {graph.atoms.map((atom) => {
              const isCarbon = atom.element === 'C';
              const showLabel = !isCarbon || showCarbonLabels || atom.degree === 0;
              const color = ELEMENT_COLOR[atom.element] ?? '#0F172A';
              const isHovered = hoveredAtom?.id === atom.id;
              const labelText =
                !isCarbon && atom.implicitH > 0 && !compact
                  ? `${atom.element}H${atom.implicitH > 1 ? atom.implicitH : ''}`
                  : atom.element;

              const rawRisks = atomHighlights?.[atom.id] ?? [];
              const visibleRisks = activeRiskLayers
                ? rawRisks.filter((r) => activeRiskLayers[r])
                : rawRisks;

              const isSelected = interactiveEditMode && selectedAtomId === atom.id;

              return (
                <g
                  key={atom.id}
                  data-testid={interactiveEditMode ? `atom-node-${atom.id}` : undefined}
                  transform={`translate(${atom.x}, ${atom.y})`}
                  onMouseEnter={() => setHoveredAtom(atom)}
                  onMouseLeave={() => setHoveredAtom(null)}
                  onClick={interactiveEditMode ? () => onSelectAtom?.(atom.id) : undefined}
                  className="cursor-pointer"
                >
                  {interactiveEditMode && (
                    <circle
                      r="13.5"
                      fill="transparent"
                      stroke={isSelected ? '#1D4ED8' : 'transparent'}
                      strokeWidth={isSelected ? '2.2' : '0'}
                    />
                  )}
                  {visibleRisks.map((riskCat, idx) => {
                    const st = RISK_HALO_STYLE[riskCat];
                    return (
                      <circle
                        key={riskCat}
                        data-testid={`atom-risk-halo-${riskCat}`}
                        r={compact ? 11 + idx * 3 : 14 + idx * 3.5}
                        fill={st.fill}
                        stroke={st.stroke}
                        strokeWidth="1.4"
                        strokeDasharray={idx > 0 ? '3 2' : undefined}
                      />
                    );
                  })}
                  {(isHovered || isSelected) && (
                    <circle
                      r="13"
                      fill={isSelected ? '#BFDBFE' : '#DBEAFE'}
                      stroke={isSelected ? '#1D4ED8' : '#2563EB'}
                      strokeWidth={isSelected ? '2' : '1.5'}
                    />
                  )}
                  {showLabel ? (
                    <>
                      <circle r={compact ? 8 : 10} fill="#FFFFFF" />
                      <text
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill={color}
                        fontSize={compact ? '10' : '11.5'}
                        fontWeight="600"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {labelText}
                      </text>
                    </>
                  ) : (
                    <circle
                      r={isSelected ? 5.2 : isHovered ? 4.5 : interactiveEditMode ? 3.4 : 2.5}
                      fill={isSelected ? '#1D4ED8' : isHovered ? '#2563EB' : '#475569'}
                      opacity={isSelected || isHovered ? 1 : interactiveEditMode ? 0.65 : 0.45}
                    />
                  )}
                </g>
              );
            })}
          </g>
        </g>
      </svg>

      {/* Top-left coordinate & formula HUD */}
      {!compact && (
        <div className="absolute top-3 left-3 pointer-events-none flex items-center gap-2 text-xs text-slate-500 bg-white/90 px-2.5 py-1 border border-slate-200 rounded">
          {formula && <span className="font-mono font-semibold text-slate-900">{formula}</span>}
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{graph.atoms.length} {t.viewer.heavyAtoms}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            {graph.ringCount} {t.viewer.rings} ({graph.aromaticRingCount} {t.viewer.aromaticRings})
          </span>
        </div>
      )}

      {/* Top-right viewport controls */}
      {!compact && (
        <div className="absolute top-3 right-3 flex items-center gap-1 bg-white/95 border border-slate-200 rounded p-0.5">
          <button
            type="button"
            onClick={() => setShowCarbonLabels((v) => !v)}
            className={`px-2 py-1 text-xs font-mono rounded transition-colors cursor-pointer ${
              showCarbonLabels
                ? 'bg-blue-700 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
            aria-label={t.viewer.toggleCarbonAria}
          >
            C
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.2).toFixed(2))))}
            className="p-1 text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
            aria-label={t.viewer.zoomInAria}
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.2).toFixed(2))))}
            className="p-1 text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
            aria-label={t.viewer.zoomOutAria}
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            className="p-1 text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
            aria-label={t.viewer.resetZoomAria}
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Bottom-left atom probe readout */}
      {!compact && (
        <div className="absolute bottom-3 left-3 pointer-events-none text-xs font-mono tabular-nums text-slate-500 bg-white/90 px-2.5 py-1 border border-slate-200 rounded">
          {hoveredAtom ? (
            <span>
              Atom #{hoveredAtom.id} ({hoveredAtom.element}) · H:{hoveredAtom.implicitH} · Deg:{hoveredAtom.degree} ·{' '}
              {hoveredAtom.aromatic
                ? t.viewer.aromaticLabel
                : hoveredAtom.inRing
                  ? t.viewer.aliphaticRingLabel
                  : t.viewer.chainLabel}{' '}
              · ({hoveredAtom.x}, {hoveredAtom.y})
              {(atomHighlights?.[hoveredAtom.id] ?? []).length > 0 && (
                <span className="ml-1.5 font-semibold text-rose-700">
                  [{atomHighlights![hoveredAtom.id].map((r) => RISK_HALO_STYLE[r].label).join('+')}]
                </span>
              )}
            </span>
          ) : (
            <span>{t.viewer.hoverPrompt}</span>
          )}
        </div>
      )}
    </div>
  );
};
