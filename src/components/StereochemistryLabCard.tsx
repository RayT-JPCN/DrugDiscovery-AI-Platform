import React, { useMemo } from 'react';
import { AlertTriangle, CheckCircle2, Compass, ShieldCheck } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V117_COPY } from '../i18n/v117Translations';
import type { ProteinTarget } from '../scientific/types';
import {
  analyzeStereochemistry,
  type StereochemRiskLevel,
} from '../scientific/v117Engine';

interface StereochemistryLabCardProps {
  smiles: string;
  moleculeName: string;
  target?: ProteinTarget | null;
}

function riskBadgeStyle(risk: StereochemRiskLevel): string {
  if (risk === 'HIGH') return 'bg-rose-50 text-rose-800 border-rose-200';
  if (risk === 'MODERATE') return 'bg-amber-50 text-amber-800 border-amber-200';
  return 'bg-emerald-50 text-emerald-800 border-emerald-200';
}

export const StereochemistryLabCard: React.FC<StereochemistryLabCardProps> = ({
  smiles,
  moleculeName,
  target,
}) => {
  const { locale } = useI18n();
  const copy = V117_COPY[locale].stereoLab;

  const report = useMemo(
    () => analyzeStereochemistry(smiles, moleculeName, target ?? undefined),
    [smiles, moleculeName, target]
  );

  if (!report) return null;

  return (
    <section
      id="sec-stereo-lab"
      data-testid="stereochemistry-lab-card"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 scroll-mt-24"
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-indigo-700 shrink-0" />
            <h3 className="text-sm font-bold text-slate-900">{copy.title}</h3>
          </div>
          <p className="text-xs text-slate-600 mt-1">{copy.subtitle}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0 text-[11px] font-mono">
          <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700 whitespace-nowrap">
            E/Z: {report.ezDoubleBonds}
          </span>
          <span
            className={`px-2 py-0.5 rounded border font-semibold whitespace-nowrap ${riskBadgeStyle(
              report.inVivoRacemizationRisk
            )}`}
          >
            {report.inVivoRacemizationRisk}
          </span>
        </div>
      </div>

      {/* 4 KPI Summary Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
          <div className="text-[11px] text-slate-500 font-medium">{copy.kpiCenters}</div>
          <div className="mt-1 text-base font-bold font-mono text-slate-900">
            {report.specifiedChiralCenters} / {report.totalStereocenters}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {report.unspecifiedStereocenters > 0
              ? `${report.unspecifiedStereocenters} unspecified`
              : report.totalStereocenters === 0
                ? 'Achiral'
                : 'Fully defined'}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
          <div className="text-[11px] text-slate-500 font-medium">{copy.kpiEudysmic}</div>
          <div className="mt-1 text-base font-bold font-mono text-indigo-800">
            {report.eudysmicRatioFold.toFixed(1)}×
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-1" title={report.distomerLiabilityNote}>
            {report.distomerLiabilityNote}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
          <div className="text-[11px] text-slate-500 font-medium">{copy.kpiRacemization}</div>
          <div className="mt-1 flex items-center gap-1.5">
            <span
              className={`inline-flex px-2 py-0.5 rounded border text-xs font-bold font-mono ${riskBadgeStyle(
                report.inVivoRacemizationRisk
              )}`}
            >
              {report.inVivoRacemizationRisk}
            </span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1 line-clamp-1" title={report.racemizationDrivers[0]}>
            {report.racemizationDrivers[0] ?? '—'}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
          <div className="text-[11px] text-slate-500 font-medium">{copy.kpiAtropisomer}</div>
          <div className="mt-1 text-sm font-bold text-slate-900">
            {report.atropisomerClass}
          </div>
          <div className="text-[11px] text-slate-500 font-mono mt-0.5">
            {report.atropisomerBarrierKcalMol !== null
              ? `ΔG‡ ≈ ${report.atropisomerBarrierKcalMol.toFixed(1)} kcal/mol`
              : 'No hindered biaryl axis'}
          </div>
        </div>
      </div>

      {/* Stereocenter Audit List */}
      <div className="space-y-2">
        <h4 className="text-xs font-semibold text-slate-800">{copy.centersTitle}</h4>
        {report.centers.length === 0 ? (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 px-3.5 py-2.5 text-xs text-emerald-900 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>{copy.noCentersNote}</span>
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-600">
                  <th className="py-2 px-3 font-semibold whitespace-nowrap">Atom</th>
                  <th className="py-2 px-3 font-semibold whitespace-nowrap">Configuration</th>
                  <th className="py-2 px-3 font-semibold whitespace-nowrap">Racemization</th>
                  <th className="py-2 px-3 font-semibold">Medicinal Chemistry Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.centers.map((c) => (
                  <tr key={c.atomId} className="hover:bg-slate-50/60">
                    <td className="py-2 px-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                      {c.element}#{c.atomId}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap text-slate-700">
                      {c.specifiedConfig}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      <span
                        className={`inline-flex px-1.5 py-0.5 rounded border text-[10px] font-semibold font-mono ${riskBadgeStyle(
                          c.racemizationRisk
                        )}`}
                      >
                        {c.racemizationRisk}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-slate-600">{c.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Chiral Switch 3-Strategy Comparison Table */}
      <div className="space-y-2">
        <h4 className="text-xs font-semibold text-slate-800">{copy.strategiesTitle}</h4>
        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-600">
                <th className="py-2 px-3 font-semibold whitespace-nowrap">{copy.colStrategy}</th>
                <th className="py-2 px-3 font-semibold whitespace-nowrap">{copy.colIp}</th>
                <th className="py-2 px-3 font-semibold whitespace-nowrap">{copy.colCmc}</th>
                <th className="py-2 px-3 font-semibold whitespace-nowrap">{copy.colCog}</th>
                <th className="py-2 px-3 font-semibold">{copy.colReg}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {report.chiralSwitchStrategies.map((st) => (
                <tr
                  key={st.strategy}
                  className={st.recommended ? 'bg-indigo-50/40' : 'hover:bg-slate-50/60'}
                >
                  <td className="py-2 px-3 font-semibold text-slate-900 whitespace-nowrap">
                    <div className="flex items-center gap-1.5">
                      {st.recommended ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-indigo-700 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      )}
                      <span>{st.strategy}</span>
                      {st.recommended && (
                        <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-semibold">
                          {copy.recommendedTag}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-2 px-3 text-slate-700 whitespace-nowrap">
                    {st.ipProtectionStrength}
                  </td>
                  <td className="py-2 px-3 text-slate-700 whitespace-nowrap">
                    {st.cmcComplexity}
                  </td>
                  <td className="py-2 px-3 font-mono font-semibold whitespace-nowrap text-slate-800">
                    {st.estimatedCoGUpliftPct >= 0
                      ? `+${st.estimatedCoGUpliftPct}%`
                      : `${st.estimatedCoGUpliftPct}%`}
                  </td>
                  <td className="py-2 px-3 text-slate-600">{st.regulatoryPosture}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
