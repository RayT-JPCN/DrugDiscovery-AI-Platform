import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V119_COPY } from '../i18n/v119Translations';
import {
  evaluateClinicalDdiProfile,
  type DdiRiskLevel,
} from '../scientific/v119Engine';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';

interface ClinicalDdiLabCardProps {
  evaluation: CandidateEvaluation;
  target: ProteinTarget;
  sectionId?: string;
}

function riskTextTone(risk: DdiRiskLevel): { glyph: string; cls: string } {
  if (risk === 'HIGH') return { glyph: '✖', cls: 'text-rose-700 font-semibold' };
  if (risk === 'MODERATE') return { glyph: '▲', cls: 'text-amber-700 font-semibold' };
  return { glyph: '●', cls: 'text-emerald-700 font-medium' };
}

export const ClinicalDdiLabCard: React.FC<ClinicalDdiLabCardProps> = ({
  evaluation,
  target,
  sectionId,
}) => {
  const { locale } = useI18n();
  const copy = V119_COPY[locale].ddiLab;
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'PERPETRATOR' | 'VICTIM'>('ALL');

  const ddi = useMemo(
    () => evaluateClinicalDdiProfile(evaluation, target),
    [evaluation, target]
  );

  const visibleCoMeds = useMemo(() => {
    if (roleFilter === 'ALL') return ddi.coMedications;
    return ddi.coMedications.filter((m) => m.role === roleFilter);
  }, [ddi.coMedications, roleFilter]);

  const verdictText =
    ddi.fdaDdiVerdict === 'NO_CLINICAL_DDI_NEEDED'
      ? copy.verdictClear
      : ddi.fdaDdiVerdict === 'CLINICAL_DDI_STUDY_REQUIRED'
        ? copy.verdictStudy
        : copy.verdictRestrict;

  const verdictTone =
    ddi.fdaDdiVerdict === 'NO_CLINICAL_DDI_NEEDED'
      ? 'text-emerald-800 bg-emerald-50 border-emerald-200'
      : ddi.fdaDdiVerdict === 'CLINICAL_DDI_STUDY_REQUIRED'
        ? 'text-amber-900 bg-amber-50 border-amber-200'
        : 'text-rose-900 bg-rose-50 border-rose-200';

  const ppiTone = riskTextTone(ddi.ppiAcidReductionRisk);

  return (
    <section
      id={sectionId}
      data-testid="clinical-ddi-lab-card"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-5 scroll-mt-24"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="space-y-1 max-w-3xl">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-blue-700 shrink-0" />
            <h2 className="text-base font-bold text-slate-900 tracking-tight">{copy.title}</h2>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">{copy.subtitle}</p>
        </div>

        <div className={`px-3 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 ${verdictTone}`}>
          {ddi.fdaDdiVerdict === 'NO_CLINICAL_DDI_NEEDED' ? '● ' : ddi.fdaDdiVerdict === 'CLINICAL_DDI_STUDY_REQUIRED' ? '▲ ' : '✖ '}
          {verdictText}
        </div>
      </div>

      {/* Top Precision KPI Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] font-medium text-slate-500">{copy.cmaxLabel}</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-bold font-mono tabular-nums text-slate-900">
              {ddi.cmaxUnboundUm.toFixed(3)}
            </span>
            <span className="text-xs font-mono text-slate-500">µM (unbound)</span>
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] font-medium text-slate-500">{copy.ppiRiskLabel}</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className={`text-sm font-mono tabular-nums ${ppiTone.cls}`}>
              {ppiTone.glyph} {ddi.ppiAcidReductionRisk}
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-600">
              (−{ddi.ppiExposureDropPct}% AUC @ pH ≥ 4.5)
            </span>
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] font-medium text-slate-500">{copy.tdiAlertsTitle}</div>
          {ddi.tdiStructuralAlerts.length === 0 ? (
            <div className="mt-1 flex items-center gap-1.5 text-xs text-emerald-700 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{copy.tdiNone}</span>
            </div>
          ) : (
            <div className="mt-1 flex items-start gap-1.5 text-xs text-rose-700 font-medium">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{ddi.tdiStructuralAlerts.join('; ')}</span>
            </div>
          )}
        </div>
      </div>

      {/* 5 CYP Isoforms Table */}
      <div className="space-y-2">
        <h3 className="text-xs font-bold text-slate-800">{copy.cypTableTitle}</h3>
        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-600">
                <th className="py-2 px-3 font-semibold">{copy.colIsoform}</th>
                <th className="py-2 px-3 font-semibold">{copy.colIc50}</th>
                <th className="py-2 px-3 font-semibold">{copy.colR1}</th>
                <th className="py-2 px-3 font-semibold">{copy.colTdi}</th>
                <th className="py-2 px-3 font-semibold">{copy.colInd}</th>
                <th className="py-2 px-3 font-semibold">{copy.colFm}</th>
                <th className="py-2 px-3 font-semibold">{copy.colTrigger}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ddi.cypTable.map((row) => {
                const tdi = riskTextTone(row.tdiMbiRisk);
                const ind = riskTextTone(row.inductionRisk);
                return (
                  <tr key={row.isoform} className="hover:bg-slate-50/70">
                    <td className="py-2 px-3 font-mono font-semibold text-slate-900">{row.isoform}</td>
                    <td className="py-2 px-3 font-mono tabular-nums text-slate-700">{row.ic50Um.toFixed(2)} µM</td>
                    <td className="py-2 px-3 font-mono tabular-nums text-slate-700">{row.fdaR1Ratio.toFixed(3)}</td>
                    <td className={`py-2 px-3 text-[11px] ${tdi.cls}`}>{tdi.glyph} {row.tdiMbiRisk}</td>
                    <td className={`py-2 px-3 text-[11px] ${ind.cls}`}>{ind.glyph} {row.inductionRisk}</td>
                    <td className="py-2 px-3 font-mono tabular-nums text-slate-700">
                      <div className="flex items-center gap-2">
                        <span className="w-8">{row.victimFmPct}%</span>
                        <div className="w-16 h-1.5 bg-slate-200 rounded-sm overflow-hidden">
                          <div
                            className="h-full bg-blue-600"
                            style={{ width: `${Math.min(100, row.victimFmPct)}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="py-2 px-3 text-[11px] font-semibold">
                      {row.clinicalTrigger === 'CLINICAL_STUDY' ? (
                        <span className="text-rose-700">✖ Clinical DDI</span>
                      ) : row.clinicalTrigger === 'MONITOR' ? (
                        <span className="text-amber-700">▲ Monitor</span>
                      ) : (
                        <span className="text-emerald-700">● Clear</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Transporters Table */}
      <div className="space-y-2">
        <h3 className="text-xs font-bold text-slate-800">{copy.transporterTitle}</h3>
        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-600">
                <th className="py-2 px-3 font-semibold">{copy.colTransporter}</th>
                <th className="py-2 px-3 font-semibold">{copy.colSubRisk}</th>
                <th className="py-2 px-3 font-semibold">{copy.colInhIc50}</th>
                <th className="py-2 px-3 font-semibold">{copy.colInhRisk}</th>
                <th className="py-2 px-3 font-semibold">{copy.colNote}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ddi.transporters.map((tr) => {
                const sub = riskTextTone(tr.substrateRisk);
                const inh = riskTextTone(tr.inhibitorRisk);
                return (
                  <tr key={tr.transporter} className="hover:bg-slate-50/70">
                    <td className="py-2 px-3 font-mono font-semibold text-slate-900 whitespace-nowrap">{tr.transporter}</td>
                    <td className={`py-2 px-3 text-[11px] whitespace-nowrap ${sub.cls}`}>{sub.glyph} {tr.substrateRisk}</td>
                    <td className="py-2 px-3 font-mono tabular-nums text-slate-700 whitespace-nowrap">{tr.inhibitorIc50Um.toFixed(2)} µM</td>
                    <td className={`py-2 px-3 text-[11px] whitespace-nowrap ${inh.cls}`}>{inh.glyph} {tr.inhibitorRisk}</td>
                    <td className="py-2 px-3 text-slate-600">{tr.clinicalNote}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Co-Medication AUC Matrix with interactive role filter */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-bold text-slate-800">{copy.coMedTitle}</h3>
          <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
            {(['ALL', 'PERPETRATOR', 'VICTIM'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                data-testid={`ddi-role-filter-${tab.toLowerCase()}`}
                onClick={() => setRoleFilter(tab)}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  roleFilter === tab
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab === 'ALL' ? 'All (6)' : tab === 'PERPETRATOR' ? copy.rolePerp : copy.roleVictim}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-600">
                <th className="py-2 px-3 font-semibold">{copy.colDrug}</th>
                <th className="py-2 px-3 font-semibold">{copy.colRole}</th>
                <th className="py-2 px-3 font-semibold">{copy.colPathway}</th>
                <th className="py-2 px-3 font-semibold">{copy.colAucFold}</th>
                <th className="py-2 px-3 font-semibold">{copy.colFdaAction}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleCoMeds.map((cm) => {
                const foldCls =
                  cm.severity === 'RED'
                    ? 'text-rose-700 font-bold'
                    : cm.severity === 'AMBER'
                      ? 'text-amber-700 font-semibold'
                      : 'text-emerald-700 font-semibold';
                return (
                  <tr key={cm.id} className="hover:bg-slate-50/70">
                    <td className="py-2 px-3">
                      <div className="font-semibold text-slate-900">{cm.drugName}</div>
                      <div className="text-[11px] text-slate-500">{cm.clinicalClass}</div>
                    </td>
                    <td className="py-2 px-3 text-[11px] text-slate-700 whitespace-nowrap">
                      {cm.role === 'PERPETRATOR' ? copy.rolePerp : copy.roleVictim}
                    </td>
                    <td className="py-2 px-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">{cm.pathway}</td>
                    <td className={`py-2 px-3 font-mono tabular-nums whitespace-nowrap ${foldCls}`}>
                      {cm.aucFoldChange.toFixed(2)}× AUC
                    </td>
                    <td className="py-2 px-3 text-slate-600">{cm.fdaLabelAction}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Protocol Recommendations */}
      <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-1.5">
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
          <ShieldCheck className="w-3.5 h-3.5 text-blue-700" />
          <span>{copy.protocolTitle}</span>
        </div>
        <ul className="space-y-1 text-xs text-slate-700 list-disc pl-5">
          {ddi.protocolRecommendations.map((rec, i) => (
            <li key={i}>{rec}</li>
          ))}
        </ul>
      </div>
    </section>
  );
};
