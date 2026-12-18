import React, { useMemo, useState } from 'react';
import { Atom, Layers } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V122_COPY } from '../i18n/v122Translations';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';
import {
  evaluateAdcPayload,
  evaluateProtacDesign,
  type AdcDarLevel,
  type AdcLinkerClass,
  type ProtacE3Ligase,
  type ProtacLinkerClass,
} from '../scientific/v122Engine';
import { localizeAdcGuidance, localizeProtacGuidance } from '../scientific/v123Engine';

interface ModalityDesignLabCardProps {
  evaluation: CandidateEvaluation;
  target: ProteinTarget;
  sectionId?: string;
}

export const ModalityDesignLabCard: React.FC<ModalityDesignLabCardProps> = ({
  evaluation,
  target,
  sectionId,
}) => {
  const { locale } = useI18n();
  const copy = V122_COPY[locale].modality;

  const [mode, setMode] = useState<'protac' | 'adc'>('protac');
  const [e3Ligase, setE3Ligase] = useState<ProtacE3Ligase>('CRBN');
  const [linkerClass, setLinkerClass] = useState<ProtacLinkerClass>('RIGID_PIPERAZINE');
  const [linkerLengthAtoms, setLinkerLengthAtoms] = useState<number>(8);

  const [dar, setDar] = useState<AdcDarLevel>(4);
  const [adcLinkerClass, setAdcLinkerClass] = useState<AdcLinkerClass>('CLEAVABLE_VC_PAB');

  const protac = useMemo(
    () => evaluateProtacDesign(evaluation, target, { e3Ligase, linkerClass, linkerLengthAtoms }),
    [evaluation, target, e3Ligase, linkerClass, linkerLengthAtoms]
  );

  const adc = useMemo(
    () => evaluateAdcPayload(evaluation, { dar, linkerClass: adcLinkerClass }),
    [evaluation, dar, adcLinkerClass]
  );

  const oralVerdictStyle =
    protac.oralPermeabilityBand === 'ORAL_VIABLE'
      ? { text: '● ORAL VIABLE (bRo5)', cls: 'text-emerald-700' }
      : protac.oralPermeabilityBand === 'FORMULATION_NEEDED'
        ? { text: '▲ FORMULATION / ASD', cls: 'text-amber-700' }
        : { text: '✖ IV / PARENTERAL', cls: 'text-rose-700' };

  const adcVerdictStyle =
    adc.adcVerdict === 'OPTIMAL_ADC_CANDIDATE'
      ? { text: '● OPTIMAL ADC PAYLOAD', cls: 'text-emerald-700' }
      : adc.adcVerdict === 'HYDROPHILIC_LINKER_NEEDED'
        ? { text: '▲ HYDROPHILIC SPACER', cls: 'text-amber-700' }
        : { text: '✖ HIGH AGGREGATION', cls: 'text-rose-700' };

  return (
    <section
      id={sectionId}
      data-testid="modality-design-lab-card"
      className="bg-white border border-slate-200 rounded-lg p-5 space-y-4 scroll-mt-24"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Atom className="w-4 h-4 text-blue-700 shrink-0" />
            <h2 className="text-base font-semibold text-slate-900">{copy.title}</h2>
          </div>
          <p className="text-xs text-slate-500">{copy.subtitle}</p>
        </div>

        {/* Modality Segmented Switcher */}
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0 self-start">
          <button
            type="button"
            data-testid="modality-tab-protac"
            onClick={() => setMode('protac')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'protac'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {copy.tabProtac}
          </button>
          <button
            type="button"
            data-testid="modality-tab-adc"
            onClick={() => setMode('adc')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'adc'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {copy.tabAdc}
          </button>
        </div>
      </div>

      {mode === 'protac' ? (
        <>
          {/* PROTAC Interactive Controls */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
            <div className="lg:col-span-3 space-y-1.5">
              <div className="text-[11px] font-medium text-slate-600">{copy.e3Label}</div>
              <div className="flex items-center gap-1.5">
                {(['CRBN', 'VHL'] as ProtacE3Ligase[]).map((e3) => (
                  <button
                    key={e3}
                    type="button"
                    data-testid={`protac-e3-${e3.toLowerCase()}`}
                    onClick={() => setE3Ligase(e3)}
                    className={`flex-1 py-1.5 px-2.5 rounded-md text-xs font-mono font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                      e3Ligase === e3
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {e3}
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 space-y-1.5">
              <div className="text-[11px] font-medium text-slate-600">{copy.linkerLabel}</div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'RIGID_PIPERAZINE', label: 'Rigid Piperazine' },
                    { id: 'PEG', label: 'PEG Chain' },
                    { id: 'ALKYL', label: 'Alkyl Chain' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`protac-linker-${item.id.toLowerCase()}`}
                    onClick={() => setLinkerClass(item.id)}
                    className={`py-1.5 px-2.5 rounded-md text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                      linkerClass === item.id
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-4 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-slate-600">
                <label htmlFor="protac-linker-len">{copy.linkerLenLabel}</label>
                <span className="font-mono font-bold text-slate-900 tabular-nums">
                  {linkerLengthAtoms} atoms
                </span>
              </div>
              <input
                id="protac-linker-len"
                data-testid="protac-linker-len-slider"
                type="range"
                min={4}
                max={16}
                step={1}
                value={linkerLengthAtoms}
                onChange={(e) => setLinkerLengthAtoms(Number(e.target.value))}
                className="w-full accent-blue-600 cursor-pointer"
              />
            </div>
          </div>

          {/* PROTAC KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
              <div className="text-[11px] text-slate-500">{copy.kpiAbbvieMps}</div>
              <div
                data-testid="protac-abbvie-mps"
                className="mt-1 text-xl font-mono font-bold tabular-nums text-slate-900"
              >
                {protac.abbvieMps.toFixed(1)}
              </div>
              <div className="mt-0.5 text-[11px] font-mono text-slate-500">
                Target ≤ 14.5 · MW {protac.chimeraMw} Da
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
              <div className="text-[11px] text-slate-500">{copy.kpiOralBand}</div>
              <div
                data-testid="protac-oral-band"
                className={`mt-1 text-sm font-mono font-bold ${oralVerdictStyle.cls}`}
              >
                {oralVerdictStyle.text}
              </div>
              <div className="mt-1 text-[11px] font-mono text-slate-500">
                cLogP {protac.chimeraLogP} · HBD {protac.chimeraHbd} · RotB {protac.chimeraRotB}
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
              <div className="text-[11px] text-slate-500">{copy.kpiAlpha}</div>
              <div className="mt-1 text-xl font-mono font-bold tabular-nums text-blue-700">
                {protac.cooperativityAlpha.toFixed(2)}×
              </div>
              <div className="mt-0.5 text-[11px] font-mono text-slate-500">
                Hook Window {protac.hookEffectWindowFold}×
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
              <div className="text-[11px] text-slate-500">{copy.kpiDc50}</div>
              <div className="mt-1 text-xl font-mono font-bold tabular-nums text-slate-900">
                {protac.predictedDc50Nm} <span className="text-xs font-normal text-slate-500">nM</span>
              </div>
              <div className="mt-0.5 text-[11px] font-mono text-slate-500">
                Dmax {protac.dmaxPct}% · {e3Ligase} Ternary
              </div>
            </div>
          </div>

          {/* 5-Axis bRo5 Guardrails + Guidance */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-6 bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
              <div className="text-xs font-semibold text-slate-800">{copy.bro5Title}</div>
              <div className="space-y-2.5">
                {protac.bro5Axes.map((axis) => (
                  <div key={axis.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">{axis.label}</span>
                      <span
                        className={`font-mono tabular-nums ${
                          axis.passed ? 'text-emerald-700 font-semibold' : 'text-rose-700 font-semibold'
                        }`}
                      >
                        {axis.value} {axis.unit} / ≤ {axis.limit} {axis.unit} {axis.passed ? '●' : '✖'}
                      </span>
                    </div>
                    <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${axis.passed ? 'bg-blue-600' : 'bg-rose-500'}`}
                        style={{ width: `${Math.min(100, Math.max(8, axis.pctOfLimit))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6 bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <Layers className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                <span>{copy.notesTitle}</span>
              </div>
              <ul className="space-y-2 text-xs text-slate-700 leading-relaxed list-disc pl-4">
                {localizeProtacGuidance(protac, locale).map((note, idx) => (
                  <li key={idx}>{note}</li>
                ))}
              </ul>
            </div>
          </div>
        </>
      ) : (
        <>
          {/* ADC Interactive Controls */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
            <div className="lg:col-span-5 space-y-1.5">
              <div className="text-[11px] font-medium text-slate-600">{copy.darLabel}</div>
              <div className="flex items-center gap-1.5">
                {([2, 4, 6, 8] as AdcDarLevel[]).map((level) => (
                  <button
                    key={level}
                    type="button"
                    data-testid={`adc-dar-${level}`}
                    onClick={() => setDar(level)}
                    className={`flex-1 py-1.5 px-2.5 rounded-md text-xs font-mono font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                      dar === level
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    DAR {level}
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7 space-y-1.5">
              <div className="text-[11px] font-medium text-slate-600">{copy.adcLinkerLabel}</div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'CLEAVABLE_VC_PAB', label: 'Val-Cit-PAB (Cleavable)' },
                    { id: 'CLEAVABLE_DISULFIDE', label: 'Disulfide (GSH-Cleavable)' },
                    { id: 'NON_CLEAVABLE_SMCC', label: 'SMCC (Non-Cleavable)' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`adc-linker-${item.id.toLowerCase()}`}
                    onClick={() => setAdcLinkerClass(item.id)}
                    className={`py-1.5 px-2.5 rounded-md text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                      adcLinkerClass === item.id
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* ADC KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
              <div className="text-[11px] text-slate-500">{copy.kpiHic}</div>
              <div
                data-testid="adc-hic-score"
                className={`mt-1 text-xl font-mono font-bold tabular-nums ${
                  adc.aggregationRiskBand === 'HIGH'
                    ? 'text-rose-700'
                    : adc.aggregationRiskBand === 'MODERATE'
                      ? 'text-amber-700'
                      : 'text-emerald-700'
                }`}
              >
                {adc.hicHydrophobicityScore} <span className="text-xs font-normal text-slate-500">/ 100</span>
              </div>
              <div className="mt-0.5 text-[11px] font-mono text-slate-500">
                Agg Risk: {adc.aggregationRiskBand} · cLogP {adc.payloadLogP}
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
              <div className="text-[11px] text-slate-500">{copy.kpiBystander}</div>
              <div
                data-testid="adc-bystander-score"
                className="mt-1 text-xl font-mono font-bold tabular-nums text-blue-700"
              >
                {adc.bystanderScore} <span className="text-xs font-normal text-slate-500">/ 100</span>
              </div>
              <div className="mt-0.5 text-[11px] font-mono text-slate-500">
                {adc.bystanderBand.replace(/_/g, ' ')}
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
              <div className="text-[11px] text-slate-500">{copy.kpiStability}</div>
              <div className="mt-1 text-xl font-mono font-bold tabular-nums text-slate-900">
                {adc.plasmaStabilityDays} <span className="text-xs font-normal text-slate-500">days</span>
              </div>
              <div className="mt-0.5 text-[11px] font-mono text-slate-500">
                DAR {adc.dar} · TPSA {adc.payloadTpsa} Å²
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
              <div className="text-[11px] text-slate-500">{copy.kpiVerdict}</div>
              <div className={`mt-1 text-sm font-mono font-bold ${adcVerdictStyle.cls}`}>
                {adcVerdictStyle.text}
              </div>
              <div className="mt-1 text-[11px] font-mono text-slate-500 truncate">
                MW {adc.payloadMw} Da Payload
              </div>
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2">
            <div className="text-xs font-semibold text-slate-800">{copy.notesTitle}</div>
            <ul className="space-y-1.5 text-xs text-slate-700 leading-relaxed list-disc pl-4">
              {localizeAdcGuidance(adc, locale).map((note, idx) => (
                <li key={idx}>{note}</li>
              ))}
            </ul>
          </div>
        </>
      )}
    </section>
  );
};
