import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, ShieldAlert, ShieldCheck, XCircle } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V16_TRANSLATIONS } from '../i18n/v16Translations';
import { localizeCandidateName } from '../i18n/localizedDatasets';
import { computeRedTeamAudit } from '../scientific/advancedInference';
import type {
  CandidateEvaluation,
  ProteinTarget,
  RedTeamCritique,
} from '../scientific/types';

interface RedTeamAuditCardProps {
  evaluations: CandidateEvaluation[];
  target: ProteinTarget;
  aiCritique?: RedTeamCritique | null;
}

export const RedTeamAuditCard: React.FC<RedTeamAuditCardProps> = ({
  evaluations,
  target,
  aiCritique,
}) => {
  const { locale } = useI18n();
  const rt = V16_TRANSLATIONS[locale].redTeam;

  const [selectedId, setSelectedId] = useState<string>(evaluations[0]?.moleculeId ?? '');
  const activeEval = useMemo(
    () => evaluations.find((e) => e.moleculeId === selectedId) ?? evaluations[0] ?? null,
    [evaluations, selectedId]
  );

  const audit = useMemo(() => {
    if (!activeEval) return null;
    return computeRedTeamAudit(activeEval, target);
  }, [activeEval, target]);

  if (!activeEval || !audit) return null;

  const gateStyle =
    audit.decisionGate === 'GO'
      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
      : audit.decisionGate === 'CONDITIONAL_GO'
        ? 'bg-amber-50 text-amber-800 border-amber-200'
        : 'bg-rose-50 text-rose-800 border-rose-200';

  const GateIcon =
    audit.decisionGate === 'GO'
      ? ShieldCheck
      : audit.decisionGate === 'CONDITIONAL_GO'
        ? ShieldAlert
        : XCircle;

  return (
    <section
      aria-label={rt.title}
      data-testid="red-team-audit-panel"
      className="bg-white border border-slate-200 rounded-lg p-6 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="space-y-1 max-w-2xl">
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-blue-600 shrink-0" />
            <span>{rt.title}</span>
          </h2>
          <p className="text-xs text-slate-500 leading-relaxed">{rt.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label={rt.gateLabel}
            value={activeEval.moleculeId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="text-xs border border-slate-200 rounded-md px-2.5 py-1.5 bg-white text-slate-800"
          >
            {evaluations.map((ev) => (
              <option key={ev.moleculeId} value={ev.moleculeId}>
                #{ev.rank} {localizeCandidateName(ev.moleculeId, ev.name, locale)}
              </option>
            ))}
          </select>
          <span
            data-testid="red-team-decision-gate"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-semibold ${gateStyle}`}
          >
            <GateIcon className="w-3.5 h-3.5" />
            {rt.gates[audit.decisionGate]}
          </span>
          <span className="text-xs font-mono font-semibold text-slate-700 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1 tabular-nums">
            {rt.gateScore} {audit.gateScore}/100
          </span>
        </div>
      </div>

      {/* Pro vs Con Evidence Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="border border-emerald-200/80 bg-emerald-50/30 rounded-md p-4 space-y-2.5">
          <h3 className="text-xs font-semibold text-emerald-900 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            {rt.proTitle} ({audit.proEvidence.length})
          </h3>
          {audit.proEvidence.length === 0 ? (
            <p className="text-xs text-slate-500">—</p>
          ) : (
            <ul className="space-y-2">
              {audit.proEvidence.map((item) => (
                <li
                  key={item.code}
                  className="flex items-start justify-between gap-2 text-xs bg-white/80 border border-emerald-100 rounded px-2.5 py-2"
                >
                  <span className="text-slate-800">{rt.proLabels[item.code]}</span>
                  <span className="font-mono text-[11px] text-emerald-700 shrink-0 tabular-nums">
                    {item.metric}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="border border-rose-200/80 bg-rose-50/30 rounded-md p-4 space-y-2.5">
          <h3 className="text-xs font-semibold text-rose-900 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
            {rt.conTitle} ({audit.conEvidence.length})
          </h3>
          {audit.conEvidence.length === 0 ? (
            <p className="text-xs text-slate-500">—</p>
          ) : (
            <ul className="space-y-2">
              {audit.conEvidence.map((item) => (
                <li
                  key={item.code}
                  className="flex items-start justify-between gap-2 text-xs bg-white/80 border border-rose-100 rounded px-2.5 py-2"
                >
                  <span className="text-slate-800">{rt.conLabels[item.code]}</span>
                  <span
                    className={`font-mono text-[11px] shrink-0 tabular-nums ${
                      item.severity === 'high' ? 'text-rose-700 font-semibold' : 'text-amber-700'
                    }`}
                  >
                    {item.metric}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Cross-Model Contradictions & Falsification Gates */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-1">
        <div className="bg-slate-50 border border-slate-200 rounded-md p-4 space-y-2">
          <h3 className="text-xs font-semibold text-slate-900">
            {rt.contradictionsTitle} ({audit.contradictions.length})
          </h3>
          {audit.contradictions.length === 0 ? (
            <p className="text-xs text-emerald-700">{rt.noContradictions}</p>
          ) : (
            <ul className="space-y-2">
              {audit.contradictions.map((c) => (
                <li
                  key={c.code}
                  className="text-xs flex flex-col gap-0.5 bg-white border border-amber-200 rounded px-2.5 py-2"
                >
                  <span className="text-slate-800 font-medium">
                    {rt.contradictionLabels[c.code]}
                  </span>
                  <span className="font-mono text-[11px] text-amber-800">{c.summaryMetric}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-md p-4 space-y-2">
          <h3 className="text-xs font-semibold text-slate-900">{rt.checklistTitle}</h3>
          <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
            {audit.verificationChecklist.map((gCode) => (
              <li key={gCode}>{rt.checklistLabels[gCode]}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* Optional Gemini AI Critic Synthesis (when generated) */}
      {aiCritique && (
        <div
          data-testid="ai-red-team-critique"
          className="border border-blue-200 bg-blue-50/40 rounded-md p-4 space-y-3 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold text-slate-900">{rt.aiCritiqueTitle}</h3>
            <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-white border border-blue-200 text-blue-800 font-semibold">
              {rt.gates[aiCritique.decisionGate]}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <div className="font-semibold text-slate-800 mb-1">{rt.aiCounterArgs}</div>
              <ul className="list-disc pl-4 space-y-1 text-slate-700">
                {aiCritique.counterArguments.map((arg, idx) => (
                  <li key={idx}>{arg}</li>
                ))}
              </ul>
            </div>
            <div>
              <div className="font-semibold text-slate-800 mb-1">{rt.aiUnresolvedRisks}</div>
              <ul className="list-disc pl-4 space-y-1 text-slate-700">
                {aiCritique.unresolvedRisks.map((risk, idx) => (
                  <li key={idx}>{risk}</li>
                ))}
              </ul>
            </div>
          </div>
          <div className="pt-2 border-t border-blue-200/60 text-slate-800">
            <span className="font-semibold">{rt.aiCriticalGate}: </span>
            <span>{aiCritique.criticalAssayGate}</span>
          </div>
        </div>
      )}
    </section>
  );
};
