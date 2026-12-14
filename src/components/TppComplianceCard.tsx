import React, { useMemo, useState } from 'react';
import { ClipboardCheck, AlertTriangle, XCircle, CheckCircle2 } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V19_TRANSLATIONS } from '../i18n/v19Translations';
import {
  evaluateTppCompliance,
  type TppGateStatus,
  type TppPresetId,
} from '../scientific/preclinicalEngine';
import type { MpoConfig } from '../scientific/medicinalChemistry';
import type { WetLabMeasurement } from '../scientific/dmtaEngine';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';

interface TppComplianceCardProps {
  evaluations: CandidateEvaluation[];
  target: ProteinTarget;
  mpoConfig: MpoConfig;
  wetLabMeasurements: WetLabMeasurement[];
  selectedMoleculeId?: string;
  onSelectMolecule?: (moleculeId: string) => void;
}

const PRESET_ORDER: TppPresetId[] = ['oral_fic', 'cns_bic', 'fast_follow'];

function gateCellStyle(status: TppGateStatus): string {
  if (status === 'PASS') return 'bg-emerald-50 text-emerald-800 border-emerald-200';
  if (status === 'WARNING') return 'bg-amber-50 text-amber-800 border-amber-200';
  return 'bg-rose-50 text-rose-800 border-rose-200';
}

function verdictStyle(verdict: 'READY_FOR_PCC' | 'CONDITIONAL_OPT' | 'VETOED'): string {
  if (verdict === 'READY_FOR_PCC') return 'bg-emerald-50 text-emerald-800 border-emerald-200';
  if (verdict === 'CONDITIONAL_OPT') return 'bg-amber-50 text-amber-800 border-amber-200';
  return 'bg-rose-50 text-rose-800 border-rose-200';
}

export const TppComplianceCard: React.FC<TppComplianceCardProps> = ({
  evaluations,
  target,
  mpoConfig,
  wetLabMeasurements,
  selectedMoleculeId,
  onSelectMolecule,
}) => {
  const { locale } = useI18n();
  const copy = V19_TRANSLATIONS[locale].tpp;
  const [presetOverride, setPresetOverride] = useState<TppPresetId | null>(null);

  const activePreset: TppPresetId =
    presetOverride ?? (mpoConfig.profileId === 'cns_penetrant' ? 'cns_bic' : 'oral_fic');

  const report = useMemo(
    () =>
      evaluateTppCompliance(
        evaluations,
        target,
        mpoConfig,
        wetLabMeasurements,
        activePreset
      ),
    [evaluations, target, mpoConfig, wetLabMeasurements, activePreset]
  );

  if (report.rows.length === 0) return null;

  return (
    <section
      aria-label={copy.title}
      data-testid="tpp-matrix-card"
      className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="space-y-1 max-w-2xl">
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4 text-blue-600 shrink-0" />
            <span>{copy.title}</span>
          </h2>
          <p className="text-xs text-slate-500 leading-relaxed">{copy.subtitle}</p>
        </div>

        {/* Selectable TPP Presets */}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={copy.title}>
          {PRESET_ORDER.map((presetId) => {
            const isActive = activePreset === presetId;
            return (
              <button
                key={presetId}
                type="button"
                data-testid={`tpp-preset-${presetId}`}
                aria-pressed={isActive}
                onClick={() => setPresetOverride(presetId)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {copy.presets[presetId]}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3 KPI Summary Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="bg-emerald-50/60 border border-emerald-200 rounded-md p-3 flex items-center justify-between">
          <div>
            <div className="text-[11px] text-emerald-800">{copy.readyLabel}</div>
            <div className="text-lg font-mono font-bold tabular-nums text-emerald-900 mt-0.5">
              {report.readyCount}
            </div>
          </div>
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
        </div>

        <div className="bg-amber-50/60 border border-amber-200 rounded-md p-3 flex items-center justify-between">
          <div>
            <div className="text-[11px] text-amber-800">{copy.conditionalLabel}</div>
            <div className="text-lg font-mono font-bold tabular-nums text-amber-900 mt-0.5">
              {report.conditionalCount}
            </div>
          </div>
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
        </div>

        <div className="bg-rose-50/60 border border-rose-200 rounded-md p-3 flex items-center justify-between">
          <div>
            <div className="text-[11px] text-rose-800">{copy.vetoedLabel}</div>
            <div className="text-lg font-mono font-bold tabular-nums text-rose-900 mt-0.5">
              {report.vetoedCount}
            </div>
          </div>
          <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
        </div>
      </div>

      {/* Full 6-Gate Compliance Matrix Table */}
      <div className="overflow-x-auto border border-slate-200 rounded-md">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 text-[11px] text-slate-500 border-b border-slate-200">
            <tr>
              <th className="py-2.5 px-3 font-medium whitespace-nowrap">{copy.colCandidate}</th>
              {report.rows[0].gates.map((g) => (
                <th key={g.gateId} className="py-2.5 px-2 font-medium whitespace-nowrap">
                  <div>{copy.gateLabels[g.gateId]}</div>
                  <div className="text-[10px] font-mono text-slate-400 font-normal">
                    {g.targetText}
                  </div>
                </th>
              ))}
              <th className="py-2.5 px-3 font-medium whitespace-nowrap">{copy.colVerdict}</th>
              <th className="py-2.5 px-3 font-medium whitespace-nowrap">
                {copy.colVetoAttribution}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {report.rows.map((row) => {
              const isSelected = row.moleculeId === selectedMoleculeId;
              return (
                <tr
                  key={row.moleculeId}
                  className={isSelected ? 'bg-blue-50/40' : 'hover:bg-slate-50/60'}
                >
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onSelectMolecule?.(row.moleculeId)}
                      className="text-left font-medium text-slate-900 hover:text-blue-700 cursor-pointer"
                    >
                      <span className="font-mono text-slate-400 mr-1.5">#{row.rank}</span>
                      <span>{row.moleculeName}</span>
                    </button>
                  </td>
                  {row.gates.map((gate) => (
                    <td key={gate.gateId} className="py-2 px-2 align-top">
                      <div
                        className={`px-2 py-1 rounded border text-[10px] leading-tight ${gateCellStyle(gate.status)}`}
                      >
                        <div className="font-semibold">{copy.statusShort[gate.status]}</div>
                        <div className="font-mono opacity-90 whitespace-nowrap mt-0.5">
                          {gate.measuredText}
                        </div>
                      </div>
                    </td>
                  ))}
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <span
                      className={`inline-block text-[11px] font-semibold px-2 py-0.5 rounded border ${verdictStyle(row.verdict)}`}
                    >
                      {copy.verdictLabels[row.verdict]}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-[11px] text-slate-600">
                    {row.vetoReasons.length === 0 ? (
                      <span className="text-emerald-700">{copy.noVetoText}</span>
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        {row.vetoReasons.map((gid) => (
                          <span
                            key={gid}
                            className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-800 border border-rose-200 font-medium whitespace-nowrap"
                          >
                            {copy.gateLabels[gid]}
                          </span>
                        ))}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
};
