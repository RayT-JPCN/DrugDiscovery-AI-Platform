import React, { useMemo } from 'react';
import { Dna, ShieldAlert, ShieldCheck, Wrench } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V115_COPY } from '../i18n/v115Translations';
import { evaluateResistanceAndParalogProfile } from '../scientific/v115Engine';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';

interface ResistanceAndParalogLabCardProps {
  candidate: CandidateEvaluation;
  target: ProteinTarget;
}

export const ResistanceAndParalogLabCard: React.FC<ResistanceAndParalogLabCardProps> = ({
  candidate,
  target,
}) => {
  const { locale } = useI18n();
  const copy = V115_COPY[locale].resistanceLab;

  const report = useMemo(
    () => evaluateResistanceAndParalogProfile(candidate, target),
    [candidate, target]
  );

  return (
    <section
      data-testid="resistance-paralog-card"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <Dna className="w-4 h-4 text-indigo-700" />
            <h3 className="text-sm font-bold text-slate-900">{copy.title}</h3>
          </div>
          <p className="text-xs text-slate-600 mt-1">{copy.subtitle}</p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="bg-indigo-50 border border-indigo-200 rounded-lg px-3 py-1.5 text-right">
            <div className="text-[10px] text-indigo-700">{copy.resilienceScore}</div>
            <div className="text-sm font-bold font-mono tabular-nums text-indigo-950">
              {report.resistanceResilienceScore}/100
            </div>
          </div>
          <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-1.5 text-right">
            <div className="text-[10px] text-emerald-700">{copy.paralogScore}</div>
            <div className="text-sm font-bold font-mono tabular-nums text-emerald-950">
              {report.paralogSelectivityScore}/100
            </div>
          </div>
        </div>
      </div>

      {/* Mutant Panel + Paralog Selectivity Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Acquired Resistance Mutations */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
            <span>
              {copy.mutationsTitle} · {report.targetSymbol} (WT {report.wtAffinityKcal.toFixed(1)} kcal/mol)
            </span>
          </div>
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500">
                <tr>
                  <th className="py-2 px-3">{copy.colMutant}</th>
                  <th className="py-2 px-2.5">{copy.colDomain}</th>
                  <th className="py-2 px-2.5 text-right">{copy.colPrevalence}</th>
                  <th className="py-2 px-2.5 text-right">{copy.colDdg}</th>
                  <th className="py-2 px-2.5 text-right">{copy.colFold}</th>
                  <th className="py-2 px-3 text-right">{copy.colStatus}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.mutations.map((m) => {
                  const badgeCls =
                    m.resistanceClass === 'SENSITIVE'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : m.resistanceClass === 'MODERATE_SHIFT'
                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                        : 'bg-rose-50 text-rose-800 border-rose-200';
                  return (
                    <tr key={m.mutationCode} className="hover:bg-slate-50/70">
                      <td className="py-2 px-3 font-mono font-semibold text-slate-900">{m.mutationCode}</td>
                      <td className="py-2 px-2.5 text-[11px] text-slate-600">{m.structuralDomain}</td>
                      <td className="py-2 px-2.5 text-right font-mono tabular-nums text-slate-600">
                        {m.clinicalPrevalencePct}%
                      </td>
                      <td className="py-2 px-2.5 text-right font-mono tabular-nums text-slate-900">
                        +{m.deltaDeltaGKcal.toFixed(2)}
                      </td>
                      <td className="py-2 px-2.5 text-right font-mono font-semibold tabular-nums text-slate-900">
                        {m.ic50FoldShift}×
                      </td>
                      <td className="py-2 px-3 text-right">
                        <span className={`inline-block px-1.5 py-0.5 rounded border text-[10px] font-semibold ${badgeCls}`}>
                          {m.resistanceClass}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Paralog Selectivity Window */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
            <span>{copy.paralogsTitle}</span>
          </div>
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500">
                <tr>
                  <th className="py-2 px-3">{copy.colParalog}</th>
                  <th className="py-2 px-2.5 text-right">{copy.colHomology}</th>
                  <th className="py-2 px-2.5">{copy.colToxRisk}</th>
                  <th className="py-2 px-3 text-right">{copy.colSelectivity}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.paralogs.map((p) => {
                  const badgeCls =
                    p.windowStatus === 'SELECTIVE'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : p.windowStatus === 'BORDERLINE'
                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                        : 'bg-rose-50 text-rose-800 border-rose-200';
                  return (
                    <tr key={p.paralogSymbol} className="hover:bg-slate-50/70">
                      <td className="py-2 px-3 font-semibold text-slate-900">{p.paralogSymbol}</td>
                      <td className="py-2 px-2.5 text-right font-mono tabular-nums text-slate-600">
                        {p.homologyPct}%
                      </td>
                      <td className="py-2 px-2.5 text-[11px] text-slate-600">{p.toxicityRisk}</td>
                      <td className="py-2 px-3 text-right">
                        <span className={`inline-block px-1.5 py-0.5 rounded border font-mono text-[10px] font-semibold ${badgeCls}`}>
                          {p.predictedSelectivityFold}× · {p.windowStatus}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Mutant-Rescuing MedChem Directive */}
      <div className="rounded-lg border border-indigo-200 bg-indigo-50/60 px-3.5 py-2.5 text-xs text-indigo-950 flex items-start gap-2">
        <Wrench className="w-4 h-4 text-indigo-700 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold">{copy.rescueDirectiveLabel}: </span>
          <span>{report.topRescueDirective}</span>
        </div>
      </div>
    </section>
  );
};
