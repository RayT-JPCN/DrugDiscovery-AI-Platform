import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  CloudCheck,
  FlaskConical,
  HelpCircle,
  MessageSquarePlus,
  Send,
  Users,
} from 'lucide-react';
import { auth } from '../firebase';
import {
  createCloudAnnotation,
  createCloudAnnotationComment,
} from '../scientific/collaborationService';
import {
  createMoleculeReviewComment,
  loadMoleculeReviewComments,
  saveMoleculeReviewComments,
  type MoleculeReviewCommentItem,
  type ReviewDisposition,
  type ReviewRoleTag,
} from '../scientific/v134Engine';

interface MoleculeReviewThreadCardProps {
  targetSymbol: string;
  moleculeName: string;
  smiles: string;
  mpoScore: number;
  authorLabel?: string;
  locale: 'zh' | 'ja' | 'en';
}

const ROLE_OPTIONS: ReviewRoleTag[] = ['MedChem', 'DMPK', 'Tox', 'Biology', 'Admin'];

export const MoleculeReviewThreadCard: React.FC<MoleculeReviewThreadCardProps> = ({
  targetSymbol,
  moleculeName,
  smiles,
  mpoScore,
  authorLabel = 'Lead Researcher',
  locale,
}) => {
  const isEn = locale === 'en';
  const [allComments, setAllComments] = useState<MoleculeReviewCommentItem[]>(() =>
    loadMoleculeReviewComments()
  );
  const [roleTag, setRoleTag] = useState<ReviewRoleTag>('MedChem');
  const [disposition, setDisposition] = useState<ReviewDisposition>('APPROVE');
  const [draftBody, setDraftBody] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const normalizedTarget = targetSymbol.trim().toUpperCase();
  const normalizedMol = moleculeName.trim().toLowerCase();

  const threadComments = useMemo(
    () =>
      allComments.filter(
        (c) =>
          c.targetSymbol.toUpperCase() === normalizedTarget &&
          c.moleculeName.trim().toLowerCase() === normalizedMol
      ),
    [allComments, normalizedTarget, normalizedMol]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draftBody.trim();
    if (!trimmed) return;

    setIsSubmitting(true);
    setSyncNotice(null);
    let cloudSynced = false;

    const currentUser = auth.currentUser;
    if (currentUser && currentUser.emailVerified) {
      try {
        const ann = await createCloudAnnotation(currentUser, {
          targetSymbol: normalizedTarget.slice(0, 40) || 'TARGET',
          moleculeName: moleculeName.slice(0, 120) || 'Lead',
          smiles: smiles.slice(0, 500) || 'C',
          tag: disposition === 'APPROVE' ? 'LEAD' : disposition === 'NEED_WETLAB' ? 'SYNTHESIZE' : 'REVIEWING',
          dmtaStage: disposition === 'NEED_WETLAB' ? 'TEST' : 'ANALYZE',
          mpoScore: Math.max(0, Math.min(100, Number(mpoScore.toFixed(1)))),
          note: `[${disposition}] ${trimmed}`.slice(0, 600),
        });
        await createCloudAnnotationComment(currentUser, ann.id, {
          roleTag,
          body: `[${disposition}] ${trimmed}`.slice(0, 990),
        });
        cloudSynced = true;
      } catch {
        cloudSynced = false;
      }
    }

    const newEntry = createMoleculeReviewComment({
      targetSymbol: normalizedTarget,
      moleculeName,
      smiles,
      authorLabel: currentUser?.displayName || currentUser?.email || authorLabel,
      roleTag,
      disposition,
      body: trimmed,
      cloudSynced,
    });

    const next = [newEntry, ...allComments];
    setAllComments(next);
    saveMoleculeReviewComments(next);
    setDraftBody('');
    setSyncNotice(
      cloudSynced
        ? isEn
          ? 'Review note saved locally & synced to Firestore team thread.'
          : '评审意见已持久化至本地并同步至 Firestore 团队云端线程。'
        : isEn
          ? 'Review note persisted locally (auto-syncs to Firestore when signed in).'
          : '评审意见已持久化保存（刷新不丢失；登录后自动同步云端 Firestore）。'
    );
    setIsSubmitting(false);
  };

  const handleToggleResolve = (commentId: string) => {
    const next = allComments.map((c) =>
      c.id === commentId ? { ...c, resolved: !c.resolved } : c
    );
    setAllComments(next);
    saveMoleculeReviewComments(next);
  };

  const dispositionPill = (disp: ReviewDisposition) => {
    if (disp === 'APPROVE') {
      return (
        <span className="inline-flex items-center gap-1 rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
          <CheckCircle2 className="w-3 h-3" />
          {isEn ? 'Approve' : '同意推进'}
        </span>
      );
    }
    if (disp === 'NEED_WETLAB') {
      return (
        <span className="inline-flex items-center gap-1 rounded bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-800">
          <FlaskConical className="w-3 h-3" />
          {isEn ? 'Need Wet-Lab' : '需补湿实验'}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
        <HelpCircle className="w-3 h-3" />
        {isEn ? 'Question' : '存疑待讨论'}
      </span>
    );
  };

  return (
    <section
      data-testid="molecule-review-thread-card"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-start gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white">
            <Users className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <span>
                {isEn
                  ? `Molecule-Level Team Review Thread — ${moleculeName}`
                  : `分子级研发团队异步评审线程 — ${moleculeName}`}
              </span>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-slate-700">
                {normalizedTarget} · {threadComments.length}{' '}
                {isEn ? 'notes' : '条评审'}
              </span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {isEn
                ? 'Cross-functional MedChem / DMPK / Tox / Biology sign-off thread with resolution status & Firestore cloud sync.'
                : '支持药化 / DMPK / 毒理 / 生物学多学科打签（同意推进 / 存疑 / 需补湿实验）、解决状态闭环与 Firestore 云端留痕。'}
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-end">
        <div className="lg:col-span-2">
          <label className="block text-[10.5px] text-slate-500 mb-1">
            {isEn ? 'Discipline Role' : '评审角色'}
          </label>
          <select
            data-testid="review-thread-role-select"
            value={roleTag}
            onChange={(e) => setRoleTag(e.target.value as ReviewRoleTag)}
            className="w-full h-8 px-2 text-xs bg-white border border-slate-300 rounded-md text-slate-900"
          >
            {ROLE_OPTIONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-3">
          <label className="block text-[10.5px] text-slate-500 mb-1">
            {isEn ? 'Disposition' : '审评表态'}
          </label>
          <select
            data-testid="review-thread-disposition-select"
            value={disposition}
            onChange={(e) => setDisposition(e.target.value as ReviewDisposition)}
            className="w-full h-8 px-2 text-xs bg-white border border-slate-300 rounded-md text-slate-900"
          >
            <option value="APPROVE">{isEn ? 'Approve · Advance' : '同意推进 (Approve)'}</option>
            <option value="QUESTION">{isEn ? 'Question · Needs Discussion' : '存疑待讨论 (Question)'}</option>
            <option value="NEED_WETLAB">{isEn ? 'Need Wet-Lab Validation' : '需补湿实验 (Need Wet-Lab)'}</option>
          </select>
        </div>

        <div className="lg:col-span-5">
          <label className="block text-[10.5px] text-slate-500 mb-1">
            {isEn ? 'Review Comment' : '评审意见 / 待办建议'}
          </label>
          <input
            type="text"
            data-testid="review-thread-body-input"
            maxLength={900}
            value={draftBody}
            onChange={(e) => setDraftBody(e.target.value)}
            placeholder={
              isEn
                ? 'e.g. Confirm hERG patch-clamp IC50 > 10 uM before CRO scale-up...'
                : '例如：建议合成前先补测 hERG 膜片钳与小鼠肝微粒体清除率...'
            }
            className="w-full h-8 px-2.5 text-xs bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:border-blue-600"
          />
        </div>

        <div className="lg:col-span-2">
          <button
            type="submit"
            data-testid="review-thread-submit-btn"
            disabled={isSubmitting || !draftBody.trim()}
            className="w-full h-8 px-3 rounded-md bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{isEn ? 'Post Note' : '发布评审'}</span>
          </button>
        </div>
      </form>

      {syncNotice && (
        <div
          data-testid="review-thread-sync-notice"
          className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] text-emerald-800 flex items-center gap-1.5"
        >
          <CloudCheck className="w-3.5 h-3.5 shrink-0" />
          <span>{syncNotice}</span>
        </div>
      )}

      {threadComments.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/60 px-4 py-4 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
          <MessageSquarePlus className="w-4 h-4 text-slate-400" />
          <span>
            {isEn
              ? 'No team review comments yet for this candidate. Post the first MedChem / DMPK / Tox sign-off above.'
              : '该分子暂无团队评审记录，可在上方选择角色并发布首条药化 / DMPK / 毒理评审意见。'}
          </span>
        </div>
      ) : (
        <div data-testid="review-thread-list" className="space-y-2">
          {threadComments.map((item) => (
            <div
              key={item.id}
              data-testid="review-thread-item"
              className={`rounded-lg border px-3.5 py-2.5 flex flex-wrap items-start justify-between gap-2 text-xs ${
                item.resolved
                  ? 'border-slate-200 bg-slate-50/70 opacity-75'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div className="space-y-1 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded bg-slate-900 text-white px-1.5 py-0.5 font-mono text-[10px] font-semibold">
                    {item.roleTag}
                  </span>
                  {dispositionPill(item.disposition)}
                  <span className="font-semibold text-slate-800">{item.authorLabel}</span>
                  <span className="font-mono text-[10.5px] text-slate-400">
                    {item.createdAtIso.slice(0, 16).replace('T', ' ')} UTC
                  </span>
                  {item.cloudSynced && (
                    <span className="text-[10px] font-mono text-emerald-700">● Cloud</span>
                  )}
                </div>
                <p className={`text-slate-700 leading-relaxed ${item.resolved ? 'line-through text-slate-500' : ''}`}>
                  {item.body}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleToggleResolve(item.id)}
                className={`px-2 py-1 rounded border text-[10.5px] font-medium cursor-pointer shrink-0 ${
                  item.resolved
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700'
                }`}
              >
                {item.resolved
                  ? isEn
                    ? 'Resolved ✓'
                    : '已闭环 ✓'
                  : isEn
                    ? 'Mark Resolved'
                    : '标记已解决'}
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
