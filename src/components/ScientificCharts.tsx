import React from 'react';
import type { CandidateEvaluation } from '../scientific/types';
import { useI18n } from '../i18n/I18nContext';
import { translateSolubilityClass } from '../i18n/translations';
import { localizeCandidateName } from '../i18n/localizedDatasets';

interface AdmetRadarChartProps {
  primary: CandidateEvaluation;
  comparison?: CandidateEvaluation | null;
}

export const AdmetRadarChart: React.FC<AdmetRadarChartProps> = ({
  primary,
  comparison,
}) => {
  const { locale, t } = useI18n();
  const cx = 170;
  const cy = 148;
  const maxR = 104;
  const rings = [25, 50, 75, 100];

  const radarAxes: {
    key: keyof CandidateEvaluation['admet']['radarMetrics'];
    label: string;
  }[] = [
    { key: 'solubility', label: t.predictions.radarAxes.solubility },
    { key: 'absorption', label: t.predictions.radarAxes.absorption },
    { key: 'bbbBalance', label: t.predictions.radarAxes.bbbBalance },
    { key: 'drugLikeness', label: t.predictions.radarAxes.drugLikeness },
    { key: 'safety', label: t.predictions.radarAxes.safety },
    { key: 'lipinskiFit', label: t.predictions.radarAxes.lipinskiFit },
  ];

  const pointAt = (axisIndex: number, value: number) => {
    const angle = (Math.PI * 2 * axisIndex) / radarAxes.length - Math.PI / 2;
    const r = (value / 100) * maxR;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    };
  };

  const toPolygon = (metrics: CandidateEvaluation['admet']['radarMetrics']) =>
    radarAxes
      .map((axis, idx) => {
        const p = pointAt(idx, metrics[axis.key]);
        return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
      })
      .join(' ');

  const primaryName = localizeCandidateName(primary.moleculeId, primary.name, locale);
  const compName = comparison
    ? localizeCandidateName(comparison.moleculeId, comparison.name, locale)
    : null;

  return (
    <div className="w-full">
      <svg
        viewBox="-48 0 436 300"
        className="w-full max-w-[400px] mx-auto"
        role="img"
        aria-label={`${primaryName} ${t.predictions.radarAriaSuffix}`}
      >
        {rings.map((ring) => (
          <polygon
            key={ring}
            points={radarAxes
              .map((_, idx) => {
                const p = pointAt(idx, ring);
                return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
              })
              .join(' ')}
            fill="none"
            stroke="#E2E8F0"
            strokeWidth="1"
          />
        ))}

        {radarAxes.map((axis, idx) => {
          const end = pointAt(idx, 100);
          const labelPos = pointAt(idx, 123);
          return (
            <g key={axis.key}>
              <line
                x1={cx}
                y1={cy}
                x2={end.x}
                y2={end.y}
                stroke="#CBD5E1"
                strokeWidth="1"
              />
              <text
                x={labelPos.x}
                y={labelPos.y}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="10.5"
                fill="#475569"
                fontFamily="DM Sans, Noto Sans SC, Noto Sans JP, sans-serif"
              >
                {axis.label}
              </text>
            </g>
          );
        })}

        {rings.map((ring) => (
          <text
            key={`tick-${ring}`}
            x={cx + 4}
            y={cy - (ring / 100) * maxR + 3}
            fontSize="9"
            fill="#94A3B8"
            fontFamily="JetBrains Mono, monospace"
          >
            {ring}
          </text>
        ))}

        {comparison && comparison.moleculeId !== primary.moleculeId && (
          <polygon
            points={toPolygon(comparison.admet.radarMetrics)}
            fill="rgba(100, 116, 139, 0.14)"
            stroke="#64748B"
            strokeWidth="1.5"
            strokeDasharray="4 3"
          />
        )}

        <polygon
          points={toPolygon(primary.admet.radarMetrics)}
          fill="rgba(29, 78, 216, 0.16)"
          stroke="#1D4ED8"
          strokeWidth="2"
        />

        {radarAxes.map((axis, idx) => {
          const p = pointAt(idx, primary.admet.radarMetrics[axis.key]);
          return (
            <circle
              key={`pt-${axis.key}`}
              cx={p.x}
              cy={p.y}
              r="3.2"
              fill="#1D4ED8"
              stroke="#FFFFFF"
              strokeWidth="1.2"
            />
          );
        })}
      </svg>

      <div className="mt-2 flex flex-wrap items-center justify-center gap-4 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block w-3 h-0.5 bg-blue-700" aria-hidden="true" />
          <span>{t.predictions.radarSelected}{primaryName}</span>
        </span>
        {comparison && compName && comparison.moleculeId !== primary.moleculeId && (
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block w-3 h-0.5 border-t-2 border-dashed border-slate-500"
              aria-hidden="true"
            />
            <span>{t.predictions.radarTopRef}{compName}</span>
          </span>
        )}
      </div>
    </div>
  );
};

interface EsolSolubilityChartProps {
  evaluations: CandidateEvaluation[];
  selectedId: string;
  onSelect: (id: string) => void;
}

export const EsolSolubilityChart: React.FC<EsolSolubilityChartProps> = ({
  evaluations,
  selectedId,
  onSelect,
}) => {
  const { locale, t } = useI18n();
  const [showAll, setShowAll] = React.useState(false);
  const minLogS = -8;
  const maxLogS = 0;
  const toPct = (val: number) =>
    Math.max(2, Math.min(98, ((val - minLogS) / (maxLogS - minLogS)) * 100));

  const visibleEvals = React.useMemo(() => {
    if (showAll || evaluations.length <= 50) return evaluations;
    const top50 = evaluations.slice(0, 50);
    if (top50.some((e) => e.moleculeId === selectedId)) return top50;
    const active = evaluations.find((e) => e.moleculeId === selectedId);
    return active ? [...top50, active] : top50;
  }, [evaluations, selectedId, showAll]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400 border-b border-slate-100 pb-1.5">
        <span>{t.predictions.esolScaleInsoluble}</span>
        <span>{t.predictions.esolScaleLow}</span>
        <span>{t.predictions.esolScaleMod}</span>
        <span>{t.predictions.esolScaleHigh}</span>
        <span>0.0 mol/L</span>
      </div>

      <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
        {visibleEvals.map((ev) => {
          const centerPct = toPct(ev.esol.logS);
          const lowPct = toPct(ev.esol.logS - ev.esol.uncertainty);
          const highPct = toPct(ev.esol.logS + ev.esol.uncertainty);
          const isSelected = ev.moleculeId === selectedId;
          const displayName = localizeCandidateName(ev.moleculeId, ev.name, locale);

          return (
            <button
              key={ev.moleculeId}
              type="button"
              onClick={() => onSelect(ev.moleculeId)}
              className={`w-full text-left p-2.5 rounded-md border transition-colors cursor-pointer ${
                isSelected
                  ? 'border-blue-600 bg-blue-50/40'
                  : 'border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs mb-2">
                <span className="font-medium text-slate-900 truncate">
                  #{ev.rank} {displayName}
                </span>
                <span className="font-mono tabular-nums text-slate-700 shrink-0">
                  LogS {ev.esol.logS.toFixed(2)} ± {ev.esol.uncertainty.toFixed(2)} ·{' '}
                  {translateSolubilityClass(ev.esol.solubilityClass, locale)}
                </span>
              </div>

              <div className="relative h-3 bg-slate-100 rounded-sm overflow-hidden">
                <div className="absolute top-0 bottom-0 left-[25%] w-px bg-slate-300/70" />
                <div className="absolute top-0 bottom-0 left-[50%] w-px bg-slate-300/70" />
                <div className="absolute top-0 bottom-0 left-[75%] w-px bg-slate-300/70" />

                <div
                  className="absolute top-1 bottom-1 bg-blue-300/70"
                  style={{
                    left: `${lowPct}%`,
                    width: `${Math.max(2, highPct - lowPct)}%`,
                  }}
                />
                <div
                  className="absolute top-0 bottom-0 w-1.5 bg-blue-700 -translate-x-1/2"
                  style={{ left: `${centerPct}%` }}
                />
              </div>
            </button>
          );
        })}
      </div>

      {evaluations.length > 50 && (
        <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
          <span className="font-mono tabular-nums">
            {showAll ? evaluations.length : Math.min(50, evaluations.length)} / {evaluations.length}
          </span>
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className="text-blue-700 hover:underline font-medium cursor-pointer"
          >
            {showAll
              ? locale === 'ja'
                ? '上位 50 件のみ表示'
                : locale === 'en'
                  ? 'Show Top 50 only'
                  : '仅显示前 50 条'
              : locale === 'ja'
                ? `全 ${evaluations.length} 件を表示`
                : locale === 'en'
                  ? `Show all ${evaluations.length}`
                  : `展开全部 ${evaluations.length} 条`}
          </button>
        </div>
      )}
    </div>
  );
};

interface MorganFingerprintBarProps {
  onBits: number[];
  totalBits?: number;
}

export const MorganFingerprintBar: React.FC<MorganFingerprintBarProps> = ({
  onBits,
  totalBits = 2048,
}) => {
  const { t } = useI18n();
  const bins = new Array(128).fill(0);
  for (const bit of onBits) {
    const idx = Math.min(127, Math.floor((bit / totalBits) * 128));
    bins[idx] += 1;
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>{t.explorer.morganBarTitle}</span>
        <span className="font-mono tabular-nums text-slate-700">
          {onBits.length} / {totalBits} On-Bits ({((onBits.length / totalBits) * 100).toFixed(1)}%)
        </span>
      </div>
      <div
        className="h-9 w-full bg-slate-50 border border-slate-200 rounded flex items-end gap-[1px] px-1 py-1"
        aria-label={t.explorer.morganBarTitle}
      >
        {bins.map((count, idx) => (
          <div
            key={idx}
            className="flex-1 rounded-[1px]"
            style={{
              height: count === 0 ? '14%' : `${Math.min(100, 35 + count * 30)}%`,
              backgroundColor:
                count === 0
                  ? '#E2E8F0'
                  : count === 1
                    ? '#60A5FA'
                    : '#1D4ED8',
            }}
            title={`Bit ${idx * 16}-${idx * 16 + 15}: ${count} active`}
          />
        ))}
      </div>
    </div>
  );
};
