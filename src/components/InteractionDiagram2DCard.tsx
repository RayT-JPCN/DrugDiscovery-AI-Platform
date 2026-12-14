import React, { useMemo, useState } from 'react';
import { Download, Network } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V18_TRANSLATIONS } from '../i18n/v18Translations';
import {
  buildInteractionDiagram2D,
  exportInteractionDiagramSvg,
} from '../scientific/medicinalChemistry';
import type { DockingSimulationResult, PocketResidue3D } from '../scientific/docking';

interface InteractionDiagram2DCardProps {
  docking: DockingSimulationResult;
  targetSymbol: string;
  moleculeName: string;
}

const STROKE_COLOR: Record<PocketResidue3D['interactionType'], string> = {
  'H-Bond': '#0284c7',
  Covalent: '#d97706',
  'Pi-Stacking': '#9333ea',
  Hydrophobic: '#059669',
};

const ATOM_COLOR: Record<string, string> = {
  C: '#334155',
  N: '#2563eb',
  O: '#dc2626',
  F: '#16a34a',
  Cl: '#15803d',
  CL: '#15803d',
  Br: '#b45309',
  S: '#ca8a04',
  P: '#ea580c',
};

export const InteractionDiagram2DCard: React.FC<InteractionDiagram2DCardProps> = ({
  docking,
  targetSymbol,
  moleculeName,
}) => {
  const { locale } = useI18n();
  const copy = V18_TRANSLATIONS[locale].diagram2d;
  const [hoveredResId, setHoveredResId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const diagram = useMemo(() => buildInteractionDiagram2D(docking, 660, 340), [docking]);

  const handleDownloadSvg = () => {
    const svg = exportInteractionDiagramSvg(
      diagram,
      `${targetSymbol} · ${moleculeName} (${docking.bestAffinityKcalMol.toFixed(2)} kcal/mol)`
    );
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${targetSymbol}_${docking.moleculeId}_2d_interaction.svg`;
    a.click();
    URL.revokeObjectURL(url);
    setToast(copy.exportedToast);
    setTimeout(() => setToast(null), 2600);
  };

  return (
    <section
      aria-label={copy.title}
      data-testid="interaction-2d-card"
      className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="space-y-1 max-w-2xl">
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <Network className="w-4 h-4 text-blue-600 shrink-0" />
            <span>{copy.title}</span>
          </h2>
          <p className="text-xs text-slate-500 leading-relaxed">{copy.subtitle}</p>
        </div>

        <button
          type="button"
          data-testid="export-2d-svg-btn"
          onClick={handleDownloadSvg}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{copy.exportSvgBtn}</span>
        </button>
      </div>

      {toast && (
        <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md px-3 py-2">
          ✓ {toast}
        </div>
      )}

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 border-t-2 border-dashed border-sky-600 inline-block" />
          {copy.legendHBond}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 border-t-2 border-amber-600 inline-block" />
          {copy.legendCovalent}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 border-t-2 border-dashed border-purple-600 inline-block" />
          {copy.legendPi}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 border-t-2 border-dashed border-emerald-600 inline-block" />
          {copy.legendHydrophobic}
        </span>
      </div>

      {/* 2D PoseView SVG Canvas */}
      <div className="bg-slate-50/70 border border-slate-200 rounded-md p-2 overflow-x-auto">
        <svg
          viewBox={`0 0 ${diagram.width} ${diagram.height}`}
          className="w-full h-auto max-h-[340px]"
          role="img"
          aria-label={copy.title}
        >
          {/* Contact lines + distance labels */}
          {diagram.residues.map((res) => {
            const color = STROKE_COLOR[res.interactionType] ?? '#64748b';
            const isDim = hoveredResId !== null && hoveredResId !== res.id;
            const mx = (res.x + res.anchorAtomX) / 2;
            const my = (res.y + res.anchorAtomY) / 2;
            return (
              <g key={`line-${res.id}`} opacity={isDim ? 0.28 : 1}>
                <line
                  x1={res.anchorAtomX}
                  y1={res.anchorAtomY}
                  x2={res.x}
                  y2={res.y}
                  stroke={color}
                  strokeWidth={hoveredResId === res.id ? 2.4 : 1.5}
                  strokeDasharray={res.interactionType === 'Covalent' ? undefined : '5 3'}
                />
                <rect
                  x={mx - 20}
                  y={my - 8}
                  width={40}
                  height={16}
                  rx={4}
                  fill="#ffffff"
                  stroke={color}
                  strokeWidth={0.9}
                />
                <text
                  x={mx}
                  y={my + 3}
                  textAnchor="middle"
                  fontSize="8.5"
                  fontFamily="monospace"
                  fill={color}
                >
                  {res.distanceAngstrom.toFixed(1)}Å
                </text>
              </g>
            );
          })}

          {/* Ligand bonds */}
          {diagram.bonds.map((b, idx) => (
            <line
              key={`bond-${idx}`}
              x1={b.fromX}
              y1={b.fromY}
              x2={b.toX}
              y2={b.toY}
              stroke="#475569"
              strokeWidth={b.order >= 2 ? 2.3 : 1.7}
            />
          ))}

          {/* Ligand atoms */}
          {diagram.atoms.map((a) => {
            const fill = ATOM_COLOR[a.element] ?? '#334155';
            if (a.element !== 'C' || a.isInteracting) {
              return (
                <g key={`atom-${a.id}`}>
                  <circle
                    cx={a.x}
                    cy={a.y}
                    r={a.isInteracting ? 8.5 : 7}
                    fill="#ffffff"
                    stroke={fill}
                    strokeWidth={1.6}
                  />
                  <text
                    x={a.x}
                    y={a.y + 3}
                    textAnchor="middle"
                    fontSize="8.5"
                    fontWeight="700"
                    fontFamily="monospace"
                    fill={fill}
                  >
                    {a.element}
                  </text>
                </g>
              );
            }
            return <circle key={`atom-${a.id}`} cx={a.x} cy={a.y} r={2.6} fill="#64748b" />;
          })}

          {/* Pocket residue nodes */}
          {diagram.residues.map((res) => {
            const color = STROKE_COLOR[res.interactionType] ?? '#475569';
            const isHovered = hoveredResId === res.id;
            return (
              <g
                key={`res-${res.id}`}
                onMouseEnter={() => setHoveredResId(res.id)}
                onMouseLeave={() => setHoveredResId(null)}
                className="cursor-pointer"
              >
                <rect
                  x={res.x - 44}
                  y={res.y - 18}
                  width={88}
                  height={36}
                  rx={8}
                  fill={isHovered ? '#eff6ff' : '#ffffff'}
                  stroke={color}
                  strokeWidth={isHovered ? 2.2 : 1.5}
                />
                <text
                  x={res.x}
                  y={res.y - 2}
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight="700"
                  fontFamily="monospace"
                  fill="#0f172a"
                >
                  {res.label}
                </text>
                <text
                  x={res.x}
                  y={res.y + 11}
                  textAnchor="middle"
                  fontSize="8"
                  fill={color}
                >
                  {res.interactionType}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </section>
  );
};
