import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Lock,
  PauseCircle,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import type { PublicShareSnapshot } from '../scientific/shareSnapshot';

interface SharedSnapshotReadOnlyViewProps {
  shareId: string;
  onExitShareMode: () => void;
}

export const SharedSnapshotReadOnlyView: React.FC<SharedSnapshotReadOnlyViewProps> = ({
  shareId,
  onExitShareMode,
}) => {
  const { locale } = useI18n();
  const [snapshot, setSnapshot] = useState<PublicShareSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorKind, setErrorKind] = useState<'revoked' | 'expired' | 'not_found' | 'network' | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorKind(null);
    fetch(`/api/shares/${encodeURIComponent(shareId)}`)
      .then(async (resp) => {
        if (!active) return;
        if (resp.status === 410) {
          const payload = (await resp.json().catch(() => ({}))) as { reason?: string };
          setErrorKind(payload.reason === 'expired' ? 'expired' : 'revoked');
          setSnapshot(null);
          return;
        }
        if (!resp.ok) {
          setErrorKind('not_found');
          setSnapshot(null);
          return;
        }
        const data = (await resp.json()) as { snapshot?: PublicShareSnapshot };
        if (data.snapshot) {
          setSnapshot(data.snapshot);
        } else {
          setErrorKind('not_found');
        }
      })
      .catch(() => {
        if (active) setErrorKind('network');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [shareId]);

  const decisionBadge = (decision: PublicShareSnapshot['governanceDecision']) => {
    if (decision === 'GO') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-mono font-bold">
          <CheckCircle2 className="w-3.5 h-3.5" />
          GO · {locale === 'en' ? 'Advance to Wet-Lab' : '批准推进'}
        </span>
      );
    }
    if (decision === 'HOLD') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-amber-200 bg-amber-50 text-amber-800 text-xs font-mono font-bold">
          <PauseCircle className="w-3.5 h-3.5" />
          HOLD · {locale === 'en' ? 'Needs Optimization' : '暂缓待优化'}
        </span>
      );
    }
    if (decision === 'KILL') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-rose-200 bg-rose-50 text-rose-800 text-xs font-mono font-bold">
          <XCircle className="w-3.5 h-3.5" />
          KILL · {locale === 'en' ? 'Terminated' : '终止淘汰'}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-slate-200 bg-slate-100 text-slate-700 text-xs font-mono font-semibold">
        <Clock className="w-3.5 h-3.5" />
        PENDING · {locale === 'en' ? 'Under Review' : '待审评决议'}
      </span>
    );
  };

  return (
    <div
      data-testid="shared-snapshot-readonly-view"
      className="relative min-h-screen bg-[#F8FAFC] text-slate-900 py-8 px-4 sm:px-6 lg:px-8 overflow-hidden"
    >
      {/* v1.34.0: Confidential BD Data Room Watermark Overlay */}
      {snapshot?.watermarkText && (
        <div
          data-testid="bd-dataroom-watermark"
          aria-hidden="true"
          className="pointer-events-none select-none fixed inset-0 z-10 flex flex-wrap items-center justify-center gap-24 overflow-hidden opacity-[0.06]"
        >
          {Array.from({ length: 12 }).map((_, idx) => (
            <span
              key={idx}
              className="text-xl sm:text-2xl font-mono font-black tracking-widest text-slate-900 -rotate-25 whitespace-nowrap"
            >
              {snapshot.watermarkText}
            </span>
          ))}
        </div>
      )}

      <div className="relative z-20 max-w-5xl mx-auto space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="space-y-0.5">
            <div className="inline-flex flex-wrap items-center gap-2 text-[11px] font-mono text-blue-700 uppercase tracking-wider">
              <span className="inline-flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" />
                <span>
                  {locale === 'en'
                    ? `Read-Only Research Snapshot · ${shareId}`
                    : `只读科研审评快照 · ${shareId}`}
                </span>
              </span>
              {snapshot?.expiresAtIso && (
                <span
                  data-testid="bd-dataroom-expiry-badge"
                  className="rounded bg-slate-200/80 px-2 py-0.5 text-[10px] font-semibold text-slate-700"
                >
                  {locale === 'en'
                    ? `Expires ${snapshot.expiresAtIso.slice(0, 10)}`
                    : `有效期至 ${snapshot.expiresAtIso.slice(0, 10)}`}
                </span>
              )}
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              {snapshot?.redactedSmiles
                ? locale === 'en'
                  ? 'BD Due-Diligence Data Room (Structure-Redacted)'
                  : 'BD / 投资人尽调只读数据室（化学结构脱敏版）'
                : locale === 'en'
                  ? 'Drug Discovery Executive Review Dossier'
                  : '新药研发候选分子与机制审评只读报告'}
            </h1>
          </div>

          <button
            type="button"
            data-testid="exit-share-view-btn"
            onClick={onExitShareMode}
            className="h-9 px-3.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{locale === 'en' ? 'Open Full Research Platform' : '返回完整研发工作台'}</span>
          </button>
        </header>

        {loading ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-slate-500">
            {locale === 'en' ? 'Loading read-only snapshot...' : '正在载入只读科研快照...'}
          </div>
        ) : errorKind ? (
          <div
            data-testid="shared-snapshot-error"
            className="bg-white border border-rose-200 rounded-xl p-8 text-center space-y-3"
          >
            <AlertTriangle className="w-8 h-8 text-rose-600 mx-auto" />
            <h2 className="text-base font-semibold text-slate-900">
              {errorKind === 'revoked'
                ? locale === 'en'
                  ? 'This Share Link Has Been Revoked'
                  : '该只读分享链接已被项目负责人撤销'
                : errorKind === 'expired'
                  ? locale === 'en'
                    ? 'This BD Data Room Link Has Expired'
                    : '该 BD 尽调数据室链接已超过有效期'
                  : locale === 'en'
                    ? 'Share Snapshot Not Found'
                    : '未找到对应的只读分享快照'}
            </h2>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              {errorKind === 'revoked'
                ? locale === 'en'
                  ? 'The owner disabled external access to this research snapshot.'
                  : '为保护知识产权与临床前数据安全，所有者已关闭此只读链接的外部访问权限。'
                : errorKind === 'expired'
                  ? locale === 'en'
                    ? 'The time-bounded due-diligence window has closed. Request a fresh link from the program lead.'
                    : '该尽调链接的授权时间窗口已到期，请联系项目负责人重新签发。'
                  : locale === 'en'
                    ? 'The link may have expired or contains an invalid snapshot identifier.'
                    : '请检查链接是否完整，或联系项目负责人重新生成只读快照。'}
            </p>
          </div>
        ) : snapshot ? (
          <div className="space-y-5">
            {snapshot.redactedSmiles && (
              <div
                data-testid="bd-redacted-banner"
                className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950"
              >
                <div className="flex items-center gap-2 font-semibold">
                  <Lock className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>
                    {locale === 'en'
                      ? 'Structure Redaction Active: Raw SMILES are masked server-side prior to transmission (NDA required for chemical disclosure).'
                      : '结构脱敏保护已开启：核心 SMILES 已在服务端下发前脱敏遮蔽，仅展示成药性、安全边际与对接定量指标（签署 NDA 后可开放结构）。'}
                  </span>
                </div>
                {snapshot.watermarkText && (
                  <span className="font-mono text-[10.5px] px-2 py-0.5 rounded bg-white border border-amber-200 text-amber-900">
                    {snapshot.watermarkText}
                  </span>
                )}
              </div>
            )}
            {/* Governance Decision & Target Overview */}
            <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-xs font-mono text-slate-500">
                    {snapshot.researchId} · {snapshot.targetSymbol} ({snapshot.targetName})
                  </div>
                  <p className="text-sm font-medium text-slate-800 max-w-2xl">
                    {snapshot.researchGoal}
                  </p>
                </div>
                <div data-testid="shared-decision-badge">
                  {decisionBadge(snapshot.governanceDecision)}
                </div>
              </div>

              {snapshot.decisionRationale && (
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-slate-700">
                  <span className="font-semibold text-slate-900">
                    {locale === 'en' ? 'Governance Rationale: ' : '审评决议说明：'}
                  </span>
                  <span>{snapshot.decisionRationale}</span>
                  {snapshot.decisionBy && (
                    <span className="ml-2 text-[11px] font-mono text-slate-500">
                      — {snapshot.decisionBy}
                    </span>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
                  <div className="text-[11px] text-slate-500">
                    {locale === 'en' ? 'Top Candidate' : '当前排位第一分子'}
                  </div>
                  <div className="font-semibold text-slate-900 mt-1 truncate">
                    {snapshot.topCandidateName}
                  </div>
                  <div className="font-mono text-blue-700 font-bold tabular-nums mt-0.5">
                    {snapshot.topCandidateScore.toFixed(1)} pts
                  </div>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
                  <div className="text-[11px] text-slate-500">
                    {locale === 'en' ? 'Evaluated Library' : '候选分子规模'}
                  </div>
                  <div className="text-lg font-mono font-bold tabular-nums text-slate-900 mt-1">
                    {snapshot.candidateCount}
                  </div>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
                  <div className="text-[11px] text-slate-500">Mean ESOL LogS</div>
                  <div className="text-lg font-mono font-bold tabular-nums text-slate-900 mt-1">
                    {snapshot.meanLogS.toFixed(2)}
                  </div>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
                  <div className="text-[11px] text-slate-500">Best Docking ΔG</div>
                  <div className="text-lg font-mono font-bold tabular-nums text-emerald-700 mt-1">
                    {snapshot.bestDockingKcal.toFixed(2)} kcal/mol
                  </div>
                </div>
              </div>
            </section>

            {/* AI Executive Summary if present */}
            {snapshot.aiExecutiveSummary && (
              <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
                <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-blue-700" />
                  <span>{locale === 'en' ? 'Executive Summary' : '综合研究摘要'}</span>
                </h2>
                <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                  {snapshot.aiExecutiveSummary}
                </p>
              </section>
            )}

            {/* Top Candidates Read-Only Table */}
            <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">
                  {locale === 'en'
                    ? `Top Evaluated Candidates (${snapshot.topCandidates.length})`
                    : `核心候选分子量化排序表（展示前 ${snapshot.topCandidates.length} 条）`}
                </h2>
                <span className="text-[11px] font-mono text-slate-400">
                  Snapshot: {snapshot.createdAtIso.slice(0, 16).replace('T', ' ')} UTC
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] text-slate-500">
                      <th className="py-2 pr-3">#</th>
                      <th className="py-2 px-2">{locale === 'en' ? 'Candidate' : '分子名称'}</th>
                      <th className="py-2 px-2 text-right">Score</th>
                      <th className="py-2 px-2 text-right">MW</th>
                      <th className="py-2 px-2 text-right">LogS</th>
                      <th className="py-2 px-2 text-right">Tox21</th>
                      <th className="py-2 px-2 text-right">ΔG (kcal)</th>
                      <th className="py-2 pl-2 text-right">Tier</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {snapshot.topCandidates.map((c) => (
                      <tr key={c.moleculeId} className="hover:bg-slate-50">
                        <td className="py-2 pr-3 font-mono text-slate-500">#{c.rank}</td>
                        <td className="py-2 px-2">
                          <div className="font-semibold text-slate-900">{c.name}</div>
                          <div className="text-[10.5px] font-mono text-slate-400 truncate max-w-[440px]">
                            {c.smiles}
                          </div>
                        </td>
                        <td className="py-2 px-2 text-right font-mono font-bold tabular-nums text-blue-700">
                          {c.compositeScore.toFixed(1)}
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-700">
                          {c.mw.toFixed(1)}
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-700">
                          {c.esolLogS.toFixed(2)}
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-700">
                          {(c.tox21Risk * 100).toFixed(0)}%
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-800">
                          {c.dockingAffinityKcal.toFixed(2)}
                        </td>
                        <td className="py-2 pl-2 text-right text-[11px] font-medium text-slate-700">
                          {c.priorityTier}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        ) : null}
      </div>
    </div>
  );
};
