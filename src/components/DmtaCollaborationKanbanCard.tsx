import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Cloud,
  HardDrive,
  KanbanSquare,
  MessageSquare,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { User } from '../firebase';
import {
  DMTA_STAGES,
  getNextDmtaStage,
  groupAnnotationsByDmtaStage,
  MOLECULE_TAGS,
  REVIEWER_ROLES,
  type DmtaStage,
  type MoleculeAnnotationItem,
  type MoleculeCommentItem,
  type MoleculeTag,
  type ReviewerRoleTag,
} from '../scientific/collaborationEngine';
import {
  createCloudAnnotation,
  createCloudAnnotationComment,
  deleteCloudAnnotation,
  listAllCloudAnnotationsForAdmin,
  listCloudAnnotationComments,
  listCloudAnnotations,
  loadLocalAnnotations,
  loadLocalComments,
  saveLocalAnnotations,
  saveLocalComments,
  updateCloudAnnotation,
} from '../scientific/collaborationService';
import type { ResearchProjectRun } from '../scientific/types';
import { useI18n } from '../i18n/I18nContext';

interface DmtaCollaborationKanbanCardProps {
  user: User | null;
  isAdmin: boolean;
  currentRun: ResearchProjectRun;
  onSelectMolecule?: (moleculeId: string) => void;
}

const STAGE_META: Record<
  DmtaStage,
  { zh: string; en: string; accent: string; badge: string }
> = {
  DESIGN: {
    zh: 'Design 设计构思',
    en: 'Design',
    accent: 'border-t-indigo-500',
    badge: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  MAKE: {
    zh: 'Make 合成制备',
    en: 'Make',
    accent: 'border-t-amber-500',
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  TEST: {
    zh: 'Test 体外验证',
    en: 'Test',
    accent: 'border-t-sky-500',
    badge: 'bg-sky-50 text-sky-800 border-sky-200',
  },
  ANALYZE: {
    zh: 'Analyze 复盘决策',
    en: 'Analyze',
    accent: 'border-t-emerald-600',
    badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
};

const TAG_BADGE_STYLE: Record<MoleculeTag, string> = {
  LEAD: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  BACKUP: 'bg-sky-100 text-sky-800 border-sky-200',
  SYNTHESIZE: 'bg-amber-100 text-amber-800 border-amber-200',
  REVIEWING: 'bg-slate-100 text-slate-700 border-slate-200',
  REJECTED: 'bg-rose-100 text-rose-800 border-rose-200',
};

export const DmtaCollaborationKanbanCard: React.FC<DmtaCollaborationKanbanCardProps> = ({
  user,
  isAdmin,
  currentRun,
}) => {
  const { locale } = useI18n();
  const isEn = locale === 'en';

  const [items, setItems] = useState<MoleculeAnnotationItem[]>(() => loadLocalAnnotations());
  const [commentsByAnno, setCommentsByAnno] = useState<Record<string, MoleculeCommentItem[]>>(() =>
    loadLocalComments()
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [adminScopeAll, setAdminScopeAll] = useState(false);
  const [roleTag, setRoleTag] = useState<ReviewerRoleTag>('MedChem');
  const [commentDraft, setCommentDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const isCloud = Boolean(user);

  useEffect(() => {
    let active = true;
    async function hydrate() {
      if (!user) {
        const local = loadLocalAnnotations();
        if (active) {
          setItems(local);
          setSelectedId((prev) => prev ?? local[0]?.id ?? null);
        }
        return;
      }
      setBusy(true);
      try {
        const cloudItems =
          isAdmin && adminScopeAll
            ? await listAllCloudAnnotationsForAdmin(user)
            : await listCloudAnnotations(user);
        if (!active) return;
        if (cloudItems.length > 0) {
          setItems(cloudItems);
          setSelectedId((prev) => prev ?? cloudItems[0]?.id ?? null);
        } else {
          // Show local preview seeds cleanly until user adds first cloud item
          const local = loadLocalAnnotations();
          setItems(local);
          setSelectedId((prev) => prev ?? local[0]?.id ?? null);
        }
      } catch {
        if (active) {
          setItems(loadLocalAnnotations());
        }
      } finally {
        if (active) setBusy(false);
      }
    }
    void hydrate();
    return () => {
      active = false;
    };
  }, [user, isAdmin, adminScopeAll]);

  const selectedItem = useMemo(
    () => items.find((i) => i.id === selectedId) ?? items[0] ?? null,
    [items, selectedId]
  );

  // Hydrate cloud comments when selecting a cloud annotation
  useEffect(() => {
    let active = true;
    async function loadComments() {
      if (!selectedItem || !user || selectedItem.storageMode !== 'cloud') return;
      try {
        const rows = await listCloudAnnotationComments(selectedItem.id);
        if (active) {
          setCommentsByAnno((prev) => ({ ...prev, [selectedItem.id]: rows }));
        }
      } catch {
        // Fallback to cached comments
      }
    }
    void loadComments();
    return () => {
      active = false;
    };
  }, [selectedItem, user]);

  const grouped = useMemo(() => groupAnnotationsByDmtaStage(items), [items]);
  const lead = currentRun.evaluations[0];

  const flashStatus = (msg: string) => {
    setStatusMsg(msg);
    window.setTimeout(() => setStatusMsg(null), 3200);
  };

  const handleAddCurrentLead = async () => {
    if (!lead) return;
    const payload = {
      targetSymbol: currentRun.target.symbol,
      moleculeName: lead.name,
      smiles: lead.smiles,
      tag: 'LEAD' as MoleculeTag,
      dmtaStage: 'DESIGN' as DmtaStage,
      mpoScore: lead.compositeScore,
      note: isEn
        ? `Added from ${currentRun.target.symbol} run (MPO ${lead.compositeScore.toFixed(1)}, LogS ${lead.esol.logS.toFixed(2)}).`
        : `从 ${currentRun.target.symbol} 评估一键入池（MPO ${lead.compositeScore.toFixed(1)}，LogS ${lead.esol.logS.toFixed(2)}）。`,
    };

    if (user) {
      setBusy(true);
      try {
        const created = await createCloudAnnotation(user, payload);
        setItems((prev) => [created, ...prev.filter((p) => p.storageMode === 'cloud')]);
        setSelectedId(created.id);
        flashStatus(isEn ? 'Saved to Cloud DMTA Kanban' : '已同步至云端 Firestore DMTA 看板');
      } catch {
        flashStatus(isEn ? 'Cloud save failed' : '云端保存失败，请检查登录状态');
      } finally {
        setBusy(false);
      }
      return;
    }

    const now = new Date().toISOString();
    const localItem: MoleculeAnnotationItem = {
      id: `LOCAL_ANNO_${Date.now()}`,
      ownerId: 'local-preview',
      ownerEmail: 'researcher@local-preview',
      ...payload,
      status: 'active',
      storageMode: 'local',
      createdAtIso: now,
      updatedAtIso: now,
    };
    const next = [localItem, ...items];
    setItems(next);
    saveLocalAnnotations(next);
    setSelectedId(localItem.id);
    flashStatus(isEn ? 'Added lead to DMTA Kanban' : '已将当前先导分子加入 DMTA 看板');
  };

  const handleMoveStage = async (item: MoleculeAnnotationItem) => {
    const nextStage = getNextDmtaStage(item.dmtaStage);
    const updated = items.map((x) =>
      x.id === item.id ? { ...x, dmtaStage: nextStage, updatedAtIso: new Date().toISOString() } : x
    );
    setItems(updated);

    if (user && item.storageMode === 'cloud') {
      try {
        await updateCloudAnnotation(item.id, {
          tag: item.tag,
          dmtaStage: nextStage,
          note: item.note,
        });
      } catch {
        // Optimistic update retained
      }
    } else {
      saveLocalAnnotations(updated);
    }
  };

  const handleTagChange = async (item: MoleculeAnnotationItem, nextTag: MoleculeTag) => {
    const updated = items.map((x) =>
      x.id === item.id ? { ...x, tag: nextTag, updatedAtIso: new Date().toISOString() } : x
    );
    setItems(updated);

    if (user && item.storageMode === 'cloud') {
      try {
        await updateCloudAnnotation(item.id, {
          tag: nextTag,
          dmtaStage: item.dmtaStage,
          note: item.note,
        });
      } catch {
        // Optimistic update retained
      }
    } else {
      saveLocalAnnotations(updated);
    }
  };

  const handleDeleteItem = async (item: MoleculeAnnotationItem) => {
    const updated = items.filter((x) => x.id !== item.id);
    setItems(updated);
    if (selectedId === item.id) {
      setSelectedId(updated[0]?.id ?? null);
    }

    if (user && item.storageMode === 'cloud') {
      try {
        await deleteCloudAnnotation(item.id);
      } catch {
        // Ignore
      }
    } else {
      saveLocalAnnotations(updated);
    }
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem || !commentDraft.trim()) return;
    const body = commentDraft.trim().slice(0, 1000);
    setCommentDraft('');

    if (user && selectedItem.storageMode === 'cloud') {
      try {
        const created = await createCloudAnnotationComment(user, selectedItem.id, {
          roleTag,
          body,
        });
        setCommentsByAnno((prev) => ({
          ...prev,
          [selectedItem.id]: [...(prev[selectedItem.id] ?? []), created],
        }));
        flashStatus(isEn ? 'Comment synced to Firestore' : '协作批注已实时同步至云端');
        return;
      } catch {
        // Fall through to local append if cloud fails
      }
    }

    const localComment: MoleculeCommentItem = {
      id: `LOCAL_CMT_${Date.now()}`,
      annotationId: selectedItem.id,
      ownerId: user?.uid ?? 'local-preview',
      authorEmail: user?.email ?? `${roleTag.toLowerCase()}@wangcai-studio.ai`,
      roleTag,
      body,
      createdAtIso: new Date().toISOString(),
    };
    const nextMap = {
      ...commentsByAnno,
      [selectedItem.id]: [...(commentsByAnno[selectedItem.id] ?? []), localComment],
    };
    setCommentsByAnno(nextMap);
    saveLocalComments(nextMap);
    flashStatus(isEn ? 'Review comment added' : '协作批注已记录');
  };

  const activeComments = selectedItem ? commentsByAnno[selectedItem.id] ?? [] : [];

  return (
    <section
      id="dmta-kanban-section"
      data-testid="dmta-kanban-card"
      className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden"
    >
      {/* Header */}
      <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
            <KanbanSquare className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-slate-900">
                {isEn
                  ? 'Collaborative Molecule Tags, Threaded Comments & DMTA Kanban'
                  : '多角色分子协作批注、状态标签与 DMTA 研发看板'}
              </h3>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                  isCloud
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-slate-100 text-slate-600 border-slate-200'
                }`}
              >
                {isCloud ? <Cloud className="w-3 h-3" /> : <HardDrive className="w-3 h-3" />}
                {isCloud
                  ? isEn
                    ? 'Firestore Sync'
                    : 'Firestore 云同步'
                  : isEn
                  ? 'Local Preview'
                  : '本地预览模式'}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              {isEn
                ? 'Track candidates across Design → Make → Test → Analyze cycles with MedChem, DMPK, Tox, and Biology sign-offs.'
                : '按 Design → Make → Test → Analyze 四阶段流转候选分子，支持药化/DMPK/毒理/生物学多角色时间戳批注。'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && user && (
            <button
              type="button"
              data-testid="dmta-admin-scope-toggle"
              onClick={() => setAdminScopeAll((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                adminScopeAll
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>
                {adminScopeAll
                  ? isEn
                    ? 'Admin: All Team Cards'
                    : '管理员：全局团队视图'
                  : isEn
                  ? 'My Cards Only'
                  : '仅看我的看板'}
              </span>
            </button>
          )}
          <button
            type="button"
            data-testid="dmta-add-lead-btn"
            onClick={() => void handleAddCurrentLead()}
            disabled={!lead || busy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>
              {isEn
                ? `Pin #1 Lead (${lead?.name.split(' ')[0] ?? ''})`
                : `加入当前头号先导（${lead?.name.split(' ')[0] ?? ''}）`}
            </span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="px-5 py-2 bg-emerald-50 border-b border-emerald-100 text-xs font-medium text-emerald-800">
          {statusMsg}
        </div>
      )}

      {/* 4-column DMTA Kanban Board */}
      <div className="p-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {DMTA_STAGES.map((stage) => {
          const meta = STAGE_META[stage];
          const cards = grouped[stage];
          return (
            <div
              key={stage}
              data-testid={`dmta-col-${stage}`}
              className={`rounded-lg border border-slate-200 border-t-4 ${meta.accent} bg-slate-50/60 flex flex-col min-h-[210px]`}
            >
              <div className="px-3 py-2.5 border-b border-slate-200/80 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800">
                  {isEn ? meta.en : meta.zh}
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${meta.badge}`}
                >
                  {cards.length}
                </span>
              </div>

              <div className="p-2.5 space-y-2.5 flex-1">
                {cards.map((card) => {
                  const isSelected = selectedItem?.id === card.id;
                  const commentCount = (commentsByAnno[card.id] ?? []).length;
                  return (
                    <div
                      key={card.id}
                      onClick={() => setSelectedId(card.id)}
                      className={`p-2.5 rounded-lg border bg-white transition-all cursor-pointer ${
                        isSelected
                          ? 'border-indigo-500 ring-2 ring-indigo-500/15 shadow-xs'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1.5">
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 truncate" title={card.moleculeName}>
                            {card.moleculeName}
                          </div>
                          <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                            {card.targetSymbol} · MPO {card.mpoScore.toFixed(1)}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleDeleteItem(card);
                          }}
                          className="p-1 text-slate-400 hover:text-rose-600 rounded transition-colors cursor-pointer"
                          title={isEn ? 'Remove card' : '移出看板'}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>

                      {card.note && (
                        <p className="text-[11px] text-slate-600 mt-1.5 line-clamp-2 leading-snug">
                          {card.note}
                        </p>
                      )}

                      <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between gap-1.5">
                        <select
                          data-testid={`dmta-tag-select-${card.id}`}
                          value={card.tag}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => void handleTagChange(card, e.target.value as MoleculeTag)}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold border focus:outline-none cursor-pointer ${
                            TAG_BADGE_STYLE[card.tag]
                          }`}
                        >
                          {MOLECULE_TAGS.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>

                        <div className="flex items-center gap-1.5">
                          <span className="inline-flex items-center gap-0.5 text-[10px] text-slate-500 font-mono">
                            <MessageSquare className="w-3 h-3" />
                            {commentCount}
                          </span>
                          <button
                            type="button"
                            data-testid={`dmta-stage-move-${card.id}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleMoveStage(card);
                            }}
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-100 hover:bg-indigo-100 hover:text-indigo-700 text-slate-700 text-[10px] font-semibold transition-colors cursor-pointer"
                            title={
                              isEn
                                ? `Move to ${getNextDmtaStage(card.dmtaStage)}`
                                : `推进至 ${getNextDmtaStage(card.dmtaStage)}`
                            }
                          >
                            <span>{getNextDmtaStage(card.dmtaStage)}</span>
                            <ArrowRight className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
                {cards.length === 0 && (
                  <div className="text-[11px] text-slate-400 text-center py-6">
                    {isEn ? 'No cards in stage' : '当前阶段暂无卡片'}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Selected Molecule Threaded Review Comments */}
      {selectedItem && (
        <div className="px-5 py-4 border-t border-slate-200 bg-slate-50/50">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-indigo-600" />
              <h4 className="text-xs font-bold text-slate-900">
                {isEn
                  ? `Review Thread — ${selectedItem.moleculeName}`
                  : `协作批注记录 — ${selectedItem.moleculeName}`}
              </h4>
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                  TAG_BADGE_STYLE[selectedItem.tag]
                }`}
              >
                {selectedItem.tag} · {selectedItem.dmtaStage}
              </span>
            </div>
            <span className="text-[11px] font-mono text-slate-400 truncate max-w-[260px]">
              {selectedItem.smiles}
            </span>
          </div>

          <div
            data-testid="dmta-comments-list"
            className="space-y-2 mb-3 max-h-44 overflow-y-auto pr-1"
          >
            {activeComments.map((cmt) => (
              <div
                key={cmt.id}
                className="px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs flex flex-col gap-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-1.5 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-700 text-[10px] font-bold">
                      {cmt.roleTag}
                    </span>
                    <span className="text-[11px] font-medium text-slate-600">
                      {cmt.authorEmail}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-slate-400">
                    {new Date(cmt.createdAtIso).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <p className="text-slate-800 leading-relaxed">{cmt.body}</p>
              </div>
            ))}
            {activeComments.length === 0 && (
              <p className="text-xs text-slate-400 italic py-2">
                {isEn
                  ? 'No reviewer comments yet. Leave a MedChem, DMPK, or Tox sign-off below.'
                  : '暂无团队批注，请在下方选择角色并提交药化 / DMPK / 毒理评审意见。'}
              </p>
            )}
          </div>

          <form onSubmit={(e) => void handleSubmitComment(e)} className="flex flex-wrap sm:flex-nowrap gap-2">
            <select
              data-testid="dmta-role-select"
              value={roleTag}
              onChange={(e) => setRoleTag(e.target.value as ReviewerRoleTag)}
              className="px-2.5 py-2 text-xs font-semibold border border-slate-300 rounded-lg bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            >
              {REVIEWER_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <input
              type="text"
              data-testid="dmta-comment-input"
              value={commentDraft}
              onChange={(e) => setCommentDraft(e.target.value)}
              maxLength={1000}
              placeholder={
                isEn
                  ? 'Add MedChem / DMPK / Tox review note...'
                  : '输入药化合成建议、DMPK 代谢意见或毒理放行批注...'
              }
              className="flex-1 min-w-0 px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
            <button
              type="submit"
              data-testid="dmta-comment-submit"
              disabled={!commentDraft.trim()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isEn ? 'Post' : '提交批注'}</span>
            </button>
          </form>
        </div>
      )}
    </section>
  );
};
