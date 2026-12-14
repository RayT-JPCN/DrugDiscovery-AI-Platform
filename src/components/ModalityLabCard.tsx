import React, { useMemo, useState } from 'react';
import { Dna, Layers, ShieldCheck, Syringe } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V114_COPY } from '../i18n/v114Translations';
import type { CandidateEvaluation } from '../scientific/types';
import {
  evaluateAdcPayloadLinker,
  evaluateProtacDegrader,
  type AdcLinkerId,
  type ProtacE3Id,
  type ProtacLinkerId,
} from '../scientific/v114Engine';

interface ModalityLabCardProps {
  evaluations: CandidateEvaluation[];
}

export const ModalityLabCard: React.FC<ModalityLabCardProps> = ({ evaluations }) => {
  const { locale } = useI18n();
  const copy = V114_COPY[locale].modalityLab;

  const [mode, setMode] = useState<'protac' | 'adc'>('protac');
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const [e3Id, setE3Id] = useState<ProtacE3Id>('crbn_lenalidomide');
  const [linkerId, setLinkerId] = useState<ProtacLinkerId>('rigid_piperazine');
  const [adcLinkerId, setAdcLinkerId] = useState<AdcLinkerId>('ggfg_dxd');
  const [dar, setDar] = useState<2 | 4 | 8>(4);

  const safeIdx = Math.min(selectedIdx, Math.max(0, evaluations.length - 1));
  const activeCandidate = evaluations[safeIdx];

  const protac = useMemo(
    () => (activeCandidate ? evaluateProtacDegrader(activeCandidate, e3Id, linkerId) : null),
    [activeCandidate, e3Id, linkerId]
  );

  const adc = useMemo(
    () => (activeCandidate ? evaluateAdcPayloadLinker(activeCandidate, adcLinkerId, dar) : null),
    [activeCandidate, adcLinkerId, dar]
  );

  if (!activeCandidate || !protac || !adc) return null;

  // Hook-effect bell curve SVG coordinates
  const w = 520;
  const h = 160;
  const px = 42;
  const py = 18;
  const iw = w - px * 2;
  const ih = h - py * 2;
  const minLogC = -1; // 0.1 nM
  const maxLogC = 4; // 10 uM
  const xForLogC = (logC: number) => px + ((logC - minLogC) / (maxLogC - minLogC)) * iw;
  const yForDeg = (deg: number) => py + ih - (Math.max(0, Math.min(100, deg)) / 100) * ih;
  const curvePolyline = protac.hookCurve
    .map((pt) => `${xForLogC(pt.logConcNm).toFixed(1)},${yForDeg(pt.degradationPct).toFixed(1)}`)
    .join(' ');
  const areaPolygon = `${xForLogC(minLogC)},${py + ih} ${curvePolyline} ${xForLogC(maxLogC)},${py + ih}`;

  return (
    <section
      data-testid="modality-lab-card"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-teal-700" />
            <h3 className="text-sm font-bold text-slate-900">{copy.title}</h3>
          </div>
          <p className="text-xs text-slate-600 mt-1">{copy.subtitle}</p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50 shrink-0">
          <button
            type="button"
            data-testid="modality-tab-protac"
            onClick={() => setMode('protac')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'protac'
                ? 'bg-teal-700 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Dna className="w-3.5 h-3.5" />
            <span>{copy.tabProtac}</span>
          </button>
          <button
            type="button"
            data-testid="modality-tab-adc"
            onClick={() => setMode('adc')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'adc'
                ? 'bg-indigo-700 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Syringe className="w-3.5 h-3.5" />
            <span>{copy.tabAdc}</span>
          </button>
        </div>
      </div>

      {/* Controls row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 border border-slate-200 rounded-lg p-3">
        <label className="space-y-1 text-xs">
          <span className="font-medium text-slate-600 block">{copy.candidateLabel}</span>
          <select
            value={safeIdx}
            onChange={(e) => setSelectedIdx(Number(e.target.value))}
            className="w-full h-8 px-2.5 rounded-md border border-slate-300 bg-white text-slate-900 text-xs"
          >
            {evaluations.map((ev, idx) => (
              <option key={ev.moleculeId} value={idx}>
                #{ev.rank} {ev.name} ({ev.descriptors.molecularWeight.toFixed(0)} Da)
              </option>
            ))}
          </select>
        </label>

        {mode === 'protac' ? (
          <>
            <label className="space-y-1 text-xs">
              <span className="font-medium text-slate-600 block">{copy.e3Label}</span>
              <select
                data-testid="protac-e3-select"
                value={e3Id}
                onChange={(e) => setE3Id(e.target.value as ProtacE3Id)}
                className="w-full h-8 px-2.5 rounded-md border border-slate-300 bg-white text-slate-900 text-xs"
              >
                <option value="crbn_lenalidomide">CRBN (Lenalidomide · Compact Oral)</option>
                <option value="crbn_thalidomide">CRBN (Pomalidomide · Classic IMiD)</option>
                <option value="vhl_vh032">VHL (VH032 · High Selectivity)</option>
              </select>
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-medium text-slate-600 block">{copy.linkerLabel}</span>
              <select
                data-testid="protac-linker-select"
                value={linkerId}
                onChange={(e) => setLinkerId(e.target.value as ProtacLinkerId)}
                className="w-full h-8 px-2.5 rounded-md border border-slate-300 bg-white text-slate-900 text-xs"
              >
                <option value="rigid_piperazine">Rigid Piperazine-Spiro (Low ΔS)</option>
                <option value="peg2">PEG-2 Flexible (8 atoms)</option>
                <option value="alkyl_c6">Alkyl C6 Hydrophobic</option>
                <option value="peg4">PEG-4 Extended (14 atoms)</option>
              </select>
            </label>
          </>
        ) : (
          <>
            <label className="space-y-1 text-xs">
              <span className="font-medium text-slate-600 block">{copy.adcLinkerLabel}</span>
              <select
                data-testid="adc-linker-select"
                value={adcLinkerId}
                onChange={(e) => setAdcLinkerId(e.target.value as AdcLinkerId)}
                className="w-full h-8 px-2.5 rounded-md border border-slate-300 bg-white text-slate-900 text-xs"
              >
                <option value="ggfg_dxd">GGFG Tetrapeptide (DXd-Class Cleavable)</option>
                <option value="val_cit_pabc">Val-Cit-PABC (Cathepsin B Cleavable)</option>
                <option value="smcc_noncleavable">SMCC Thioether (Non-Cleavable)</option>
              </select>
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-medium text-slate-600 block">{copy.darLabel}</span>
              <select
                data-testid="adc-dar-select"
                value={dar}
                onChange={(e) => setDar(Number(e.target.value) as 2 | 4 | 8)}
                className="w-full h-8 px-2.5 rounded-md border border-slate-300 bg-white text-slate-900 text-xs"
              >
                <option value={2}>DAR 2 (Ultra-Clean PK)</option>
                <option value={4}>DAR 4 (Balanced Clinical Standard)</option>
                <option value={8}>DAR 8 (High Payload Loading · DXd)</option>
              </select>
            </label>
          </>
        )}
      </div>

      {mode === 'protac' ? (
        <div className="space-y-4">
          {/* PROTAC KPI Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-lg border border-slate-200 p-3">
              <div className="text-[11px] text-slate-500">{copy.dc50Label}</div>
              <div className="text-base font-bold font-mono tabular-nums text-teal-800">
                {protac.predictedDc50Nm} nM
              </div>
              <div className="text-[10px] text-slate-500">
                {copy.dmaxLabel}: {protac.predictedDmaxPct}%
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 p-3">
              <div className="text-[11px] text-slate-500">{copy.alphaLabel}</div>
              <div className="text-base font-bold font-mono tabular-nums text-indigo-800">
                α = {protac.cooperativityAlpha}
              </div>
              <div className="text-[10px] text-slate-500">
                Hook onset &gt; {protac.hookOnsetUm} µM
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 p-3">
              <div className="text-[11px] text-slate-500">{copy.abbvieLabel}</div>
              <div
                className={`text-base font-bold font-mono tabular-nums ${
                  protac.oralPermeabilityBand === 'FAVORABLE_BRO5'
                    ? 'text-emerald-700'
                    : protac.oralPermeabilityBand === 'MODERATE_BRO5'
                      ? 'text-amber-700'
                      : 'text-rose-700'
                }`}
              >
                {protac.abbvieMps}
              </div>
              <div className="text-[10px] text-slate-500">{protac.oralPermeabilityBand}</div>
            </div>
            <div className="rounded-lg border border-slate-200 p-3">
              <div className="text-[11px] text-slate-500">bRo5 MW / TPSA / HBD</div>
              <div className="text-sm font-bold font-mono tabular-nums text-slate-900">
                {protac.totalMw} Da
              </div>
              <div className="text-[10px] font-mono text-slate-500">
                TPSA {protac.totalTpsa} Å² · HBD {protac.totalHbd}
              </div>
            </div>
          </div>

          {/* Bell-Shaped Hook-Effect SVG Curve */}
          <div
            data-testid="protac-hook-chart"
            className="bg-slate-50 border border-slate-200 rounded-lg p-3"
          >
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-semibold text-slate-800">{copy.hookChartTitle}</span>
              <span className="font-mono text-[11px] text-teal-800">
                DC50 {protac.predictedDc50Nm} nM · Dmax {protac.predictedDmaxPct}% · Hook &gt; {protac.hookOnsetUm} µM
              </span>
            </div>
            <svg
              viewBox={`0 0 ${w} ${h}`}
              className="w-full max-w-[600px] h-[160px] mx-auto"
              role="img"
              aria-label={copy.hookChartTitle}
            >
              {[0, 25, 50, 75, 100].map((v) => {
                const y = yForDeg(v);
                return (
                  <g key={v}>
                    <line x1={px} y1={y} x2={w - px} y2={y} stroke="#E2E8F0" strokeDasharray="3 3" />
                    <text x={px - 6} y={y + 3} textAnchor="end" fontSize="9" fill="#64748B">
                      {v}%
                    </text>
                  </g>
                );
              })}
              <polygon points={areaPolygon} fill="rgba(13, 148, 136, 0.14)" />
              <polyline fill="none" stroke="#0F766E" strokeWidth="2.5" points={curvePolyline} />
              {protac.hookCurve.map((pt) => (
                <circle
                  key={pt.concNm}
                  cx={xForLogC(pt.logConcNm)}
                  cy={yForDeg(pt.degradationPct)}
                  r="3.2"
                  fill="#0F766E"
                  stroke="#FFFFFF"
                  strokeWidth="1"
                />
              ))}
              {[
                { logC: -1, lbl: '0.1 nM' },
                { logC: 0, lbl: '1 nM' },
                { logC: 1, lbl: '10 nM' },
                { logC: 2, lbl: '100 nM' },
                { logC: 3, lbl: '1 µM' },
                { logC: 4, lbl: '10 µM' },
              ].map((tick) => (
                <text
                  key={tick.lbl}
                  x={xForLogC(tick.logC)}
                  y={h - 3}
                  textAnchor="middle"
                  fontSize="9"
                  fill="#475569"
                >
                  {tick.lbl}
                </text>
              ))}
            </svg>
          </div>

          <div className="space-y-1.5 text-xs">
            <div className="text-[11px] font-medium text-slate-500">{copy.assembledSmilesLabel}</div>
            <div className="font-mono text-[10px] bg-slate-900 text-teal-200 rounded-md px-3 py-2 break-all">
              {protac.assembledSmiles}
            </div>
            <ul className="space-y-1 pt-1 text-[11px] text-slate-700">
              {protac.designNotes.map((note) => (
                <li key={note} className="flex items-start gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-teal-700 shrink-0 mt-0.5" />
                  <span>{note}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : (
        <div data-testid="adc-summary-grid" className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-lg border border-slate-200 p-3">
              <div className="text-[11px] text-slate-500">{copy.bystanderLabel}</div>
              <div className="text-base font-bold font-mono tabular-nums text-indigo-800">
                {adc.bystanderScore} / 100
              </div>
              <div className="text-[10px] text-slate-500">{adc.bystanderVerdict}</div>
            </div>
            <div className="rounded-lg border border-slate-200 p-3">
              <div className="text-[11px] text-slate-500">{copy.plasmaT12Label}</div>
              <div className="text-base font-bold font-mono tabular-nums text-slate-900">
                {adc.plasmaHalfLifeDays} days
              </div>
              <div className="text-[10px] text-slate-500">Aggregation: {adc.aggregationRisk}</div>
            </div>
            <div className="rounded-lg border border-slate-200 p-3">
              <div className="text-[11px] text-slate-500">{copy.releaseLabel}</div>
              <div className="text-base font-bold font-mono tabular-nums text-emerald-700">
                {adc.lysosomalReleasePct}%
              </div>
              <div className="text-[10px] text-slate-500">DAR {adc.dar}</div>
            </div>
            <div className="rounded-lg border border-slate-200 p-3">
              <div className="text-[11px] text-slate-500">{copy.adcTiLabel}</div>
              <div className="text-base font-bold font-mono tabular-nums text-blue-800">
                {adc.adcTherapeuticIndex}×
              </div>
              <div className="text-[10px] text-slate-500">{adc.linkerLabel.split(' ')[0]}</div>
            </div>
          </div>

          <ul className="space-y-1.5 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3">
            {adc.designNotes.map((note) => (
              <li key={note} className="flex items-start gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-indigo-700 shrink-0 mt-0.5" />
                <span>{note}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};
