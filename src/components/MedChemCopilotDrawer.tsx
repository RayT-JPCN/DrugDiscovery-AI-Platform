import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  CornerDownLeft,
  Play,
  ShieldCheck,
  Sparkles,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import {
  parseDeterministicCopilotIntent,
  type CopilotAction,
} from '../scientific/medchemCopilotEngine';
import type { CrossTargetConsistencyReport } from '../scientific/v129ReliabilityEngine';
import type { ProteinTarget, ResearchProjectRun } from '../scientific/types';

interface CopilotMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  actions?: CopilotAction[];
  citedMolecules?: Array<{ moleculeId: string; name: string; score: number }>;
  citedPmids?: string[];
  modelBadge?: string;
  errorNote?: string;
  consistencyAudit?: CrossTargetConsistencyReport;
}

interface MedChemCopilotDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  currentRun: ResearchProjectRun;
  availableTargets: ProteinTarget[];
  onExecuteAction: (action: CopilotAction) => string;
}

const PRESET_PROMPTS_ZH = [
  '筛出 LogS > -5 且 Tox21 < 25% 且低糖安全的分子，并对比前 3 名',
  '分析当前靶点临床机制风险，打开 2D 分子画板微调并查看帕累托 MMP',
  '进入 3D 对接查看真实 PDB 主链骨架并准备 5 页立项 PPT',
  '打开批量 SMILES 清洗脱盐管线与 DMTA 团队协作看板',
];

const PRESET_PROMPTS_EN = [
  'Filter LogS > -5 and Tox21 < 25%, then compare Top 3 candidates',
  'Analyze clinical MoA liabilities and open Pareto Front & MMP ΔΔG',
  'Open 3D Docking real PDB backbone and launch 5-Slide Boardroom Deck',
  'Open SMILES Library Sanitizer and DMTA Collaboration Kanban',
];

export const MedChemCopilotDrawer: React.FC<MedChemCopilotDrawerProps> = ({
  isOpen,
  onClose,
  currentRun,
  availableTargets,
  onExecuteAction,
}) => {
  const { locale } = useI18n();
  const isEn = locale === 'en';
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [useAiDeep, setUseAiDeep] = useState(false);
  const [executedLog, setExecutedLog] = useState<string | null>(null);
  const [messages, setMessages] = useState<CopilotMessage[]>([]);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isSending]);

  if (!isOpen) return null;

  const presets = isEn ? PRESET_PROMPTS_EN : PRESET_PROMPTS_ZH;

  const handleRunAction = (action: CopilotAction) => {
    const feedback = onExecuteAction(action);
    setExecutedLog(feedback);
  };

  const handleSubmit = async (customPrompt?: string) => {
    const prompt = (customPrompt ?? input).trim();
    if (!prompt || isSending) return;

    const userMsg: CopilotMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: prompt,
    };
    setMessages((prev) => [...prev, userMsg]);
    if (!customPrompt) setInput('');
    setExecutedLog(null);

    // Always compute instant deterministic command parsing for reliable structured actions
    const deterministic = parseDeterministicCopilotIntent(
      prompt,
      currentRun,
      availableTargets,
      locale
    );

    if (!useAiDeep || deterministic.consistencyAudit) {
      const assistantMsg: CopilotMessage = {
        id: `a-${Date.now() + 1}`,
        role: 'assistant',
        text: deterministic.reply,
        actions: deterministic.actions,
        citedMolecules: deterministic.citedMolecules,
        citedPmids: deterministic.citedPmids,
        modelBadge: deterministic.consistencyAudit
          ? isEn
            ? 'Cross-Target Consistency Auditor'
            : '跨方向机制一致性校验器'
          : isEn
            ? 'Instant Intent Engine'
            : '本地指令引擎 · 实时执行',
        consistencyAudit: deterministic.consistencyAudit,
      };
      setMessages((prev) => [...prev, assistantMsg]);
      return;
    }

    setIsSending(true);
    try {
      const res = await fetch('/api/copilot/medchem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          locale,
          target: {
            symbol: currentRun.target.symbol,
            name: currentRun.target.name,
            pdbId: currentRun.target.pdbId,
            uniprotId: currentRun.target.uniprotId,
            diseaseArea: currentRun.target.diseaseArea,
          },
          candidates: currentRun.evaluations.slice(0, 12).map((e) => ({
            id: e.moleculeId,
            name: e.name,
            rank: e.rank,
            mpo: Number(e.compositeScore.toFixed(1)),
            moa: Number((e.mechanismProfile?.moaScore ?? e.compositeScore).toFixed(1)),
            verdict: e.mechanismProfile?.verdict ?? 'MODERATE',
            mw: Number(e.descriptors.molecularWeight.toFixed(1)),
            logS: Number(e.esol.logS.toFixed(2)),
            toxPct: Number((e.tox21.overallRiskScore * 100).toFixed(1)),
            gckFold4mM: e.mechanismProfile?.gckKinetics?.foldOverWtAt4mM ?? null,
          })),
          docs: currentRun.retrievedDocuments.slice(0, 6).map((d) => ({
            pmid: d.pmid,
            title: d.title,
          })),
        }),
      });

      const data = (await res.json()) as {
        reply?: string;
        modelName?: string;
        error?: string;
      };

      if (!res.ok || !data.reply) {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now() + 1}`,
            role: 'assistant',
            text: deterministic.reply,
            actions: deterministic.actions,
            citedMolecules: deterministic.citedMolecules,
            citedPmids: deterministic.citedPmids,
            modelBadge: isEn ? 'Local Command Fallback' : '本地指令解析（AI 通道未就绪）',
            errorNote: data.error || (isEn ? 'Gemini Copilot service unavailable.' : '云端 AI 推理通道暂不可用，已提供可执行指令。'),
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now() + 1}`,
            role: 'assistant',
            text: data.reply!,
            actions: deterministic.actions,
            citedMolecules: deterministic.citedMolecules,
            citedPmids: deterministic.citedPmids,
            modelBadge: `Gemini (${data.modelName ?? 'gemini-helium'})`,
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now() + 1}`,
          role: 'assistant',
          text: deterministic.reply,
          actions: deterministic.actions,
          citedMolecules: deterministic.citedMolecules,
          citedPmids: deterministic.citedPmids,
          modelBadge: isEn ? 'Local Command Engine' : '本地指令引擎',
          errorNote: isEn ? 'Network request failed; local actions remain ready.' : '网络请求失败，已为您解析可直接执行的本地指令。',
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'MedChem AI Copilot Drawer' : '药化 AI 副驾驶与指令自动化'}
      data-testid="medchem-copilot-drawer"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-slate-950/50 flex justify-end"
    >
      <div className="w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col">
        {/* Header */}
        <div className="bg-slate-900 text-white px-4 py-3.5 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Bot className="w-4 h-4 text-sky-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm font-bold truncate">
                {isEn ? 'MedChem AI Copilot & Action Executor' : '药化 AI 副驾驶 · 指令自动化'}
              </h2>
              <p className="text-[11px] text-slate-300 truncate">
                {currentRun.target.symbol} · {currentRun.evaluations.length}{' '}
                {isEn ? 'candidates live' : '个候选体实时联动'}
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="copilot-close-btn"
            onClick={onClose}
            aria-label={isEn ? 'Close Copilot' : '关闭药化副驾驶'}
            className="h-8 w-8 inline-flex items-center justify-center rounded-md text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switcher & 1-Click Cross-Target Consistency Audit Bar */}
        <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 space-y-2 text-xs shrink-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-600 font-medium">
              {isEn ? 'Reasoning Engine:' : '推理模式：'}
            </span>
            <div className="inline-flex rounded-md border border-slate-300 bg-white p-0.5">
              <button
                type="button"
                data-testid="copilot-mode-instant"
                onClick={() => setUseAiDeep(false)}
                className={`px-2 py-1 text-[11px] font-medium rounded cursor-pointer inline-flex items-center gap-1 ${
                  !useAiDeep ? 'bg-blue-700 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Zap className="w-3 h-3" />
                <span>{isEn ? 'Instant Command' : '极速指令执行'}</span>
              </button>
              <button
                type="button"
                data-testid="copilot-mode-gemini"
                onClick={() => setUseAiDeep(true)}
                className={`px-2 py-1 text-[11px] font-medium rounded cursor-pointer inline-flex items-center gap-1 ${
                  useAiDeep ? 'bg-indigo-700 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Sparkles className="w-3 h-3" />
                <span>{isEn ? 'Gemini SAR' : 'Gemini 深度研判'}</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            data-testid="copilot-consistency-audit-btn"
            onClick={() =>
              handleSubmit(
                isEn
                  ? 'Run cross-target mechanism endpoint consistency audit'
                  : '执行跨方向机制终点一致性校验'
              )
            }
            className="w-full px-2.5 py-1.5 rounded-md border border-teal-300 bg-teal-50 hover:bg-teal-100 text-teal-900 text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-teal-700 shrink-0" />
            <span>
              {isEn
                ? 'Cross-Target Mechanism Consistency Audit'
                : '一键执行跨方向机制一致性校验'}
            </span>
          </button>
        </div>

        {/* Action execution confirmation toast */}
        {executedLog && (
          <div
            data-testid="copilot-executed-toast"
            className="mx-4 mt-3 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2 shrink-0"
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span className="truncate">{executedLog}</span>
          </div>
        )}

        {/* Messages & Presets */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3.5">
          {messages.length === 0 && (
            <div className="space-y-3">
              <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-3.5 text-xs text-slate-700 leading-relaxed">
                <div className="font-semibold text-blue-900 mb-1 flex items-center gap-1.5">
                  <Wand2 className="w-3.5 h-3.5 text-blue-700" />
                  <span>
                    {isEn
                      ? 'Natural-Language Workspace Control'
                      : '用自然语言直接驱动筛选、对比、改构与 3D 对接'}
                  </span>
                </div>
                {isEn
                  ? 'Type a medicinal chemistry goal or pick a quick command below. Every response includes grounded candidate metrics and 1-click executable workspace actions.'
                  : '输入药化分析目标或点击下方快捷指令，副驾驶会自动解析过滤阈值、候选对比、2D 画板微调、帕累托 MMP 或立项 PPT 动作并支持一键落地执行。'}
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-medium text-slate-500">
                  {isEn ? 'Quick Commands' : '推荐快捷指令'}
                </div>
                {presets.map((p, idx) => (
                  <button
                    key={idx}
                    type="button"
                    data-testid={`copilot-preset-${idx}`}
                    onClick={() => handleSubmit(p)}
                    className="w-full text-left px-3 py-2 rounded-lg border border-slate-200 bg-white hover:border-blue-400 hover:bg-blue-50/40 text-xs text-slate-700 transition-colors cursor-pointer"
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[92%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                  msg.role === 'user'
                    ? 'bg-blue-700 text-white'
                    : 'bg-slate-50 border border-slate-200 text-slate-800'
                }`}
              >
                {msg.modelBadge && (
                  <div className="text-[10px] font-mono text-slate-500 mb-1">{msg.modelBadge}</div>
                )}
                <div>
                  {msg.text.split(/(\*\*[^*]+\*\*)/g).map((part, idx) =>
                    part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
                      <strong key={idx} className="font-semibold">
                        {part.slice(2, -2)}
                      </strong>
                    ) : (
                      <React.Fragment key={idx}>{part}</React.Fragment>
                    )
                  )}
                </div>

                {msg.errorNote && (
                  <div className="mt-2 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded px-2 py-1">
                    {msg.errorNote}
                  </div>
                )}

                {msg.consistencyAudit && (
                  <div
                    data-testid="copilot-consistency-audit-card"
                    className="mt-2.5 rounded-lg border border-slate-200 bg-white p-2.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                        {isEn ? 'Cross-Target Audit Matrix' : '跨方向校验矩阵'}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          msg.consistencyAudit.overallStatus === 'CONSISTENT'
                            ? 'bg-emerald-100 text-emerald-800'
                            : msg.consistencyAudit.overallStatus === 'CAUTION'
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {msg.consistencyAudit.overallStatus}
                      </span>
                    </div>
                    {msg.consistencyAudit.findings.map((finding, fIdx) => (
                      <div
                        key={fIdx}
                        className="rounded border border-slate-100 bg-slate-50 px-2 py-1.5 text-[11px]"
                      >
                        <div className="flex items-center justify-between gap-1.5 font-semibold text-slate-800">
                          <span>{isEn ? finding.dimensionEn : finding.dimensionZh}</span>
                          <span
                            className={`text-[10px] font-mono ${
                              finding.severity === 'PASS'
                                ? 'text-emerald-700'
                                : finding.severity === 'WARNING'
                                  ? 'text-amber-700'
                                  : 'text-rose-700'
                            }`}
                          >
                            {finding.severity}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[10px] text-slate-600 leading-snug">
                          {isEn ? finding.detailEn : finding.detailZh}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {msg.citedMolecules && msg.citedMolecules.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {msg.citedMolecules.map((c) => (
                      <span
                        key={c.moleculeId}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-mono text-slate-700"
                      >
                        {c.name.split(' ')[0]} · {c.score}
                      </span>
                    ))}
                  </div>
                )}

                {msg.actions && msg.actions.length > 0 && (
                  <div className="mt-2.5 pt-2 border-t border-slate-200 space-y-1.5">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      {isEn ? 'Executable Actions' : '可执行工作台动作（点击立即生效）'}
                    </div>
                    {msg.actions.map((act, idx) => (
                      <button
                        key={`${msg.id}-act-${idx}`}
                        type="button"
                        data-testid={`copilot-execute-action-${act.type}`}
                        onClick={() => handleRunAction(act)}
                        className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-medium cursor-pointer transition-colors"
                      >
                        <span className="truncate text-left">{act.label}</span>
                        <Play className="w-3 h-3 shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}

          {isSending && (
            <div className="text-xs text-slate-500 font-mono px-2">
              {isEn ? 'Gemini MedChem Copilot is analyzing...' : 'Gemini 药化副驾驶正在深度分析...'}
            </div>
          )}
        </div>

        {/* Input Footer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmit();
          }}
          className="p-3 border-t border-slate-200 bg-white flex items-center gap-2 shrink-0"
        >
          <input
            type="text"
            data-testid="copilot-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            maxLength={500}
            placeholder={
              isEn
                ? 'e.g. Filter LogS > -5 and compare Top 3...'
                : '输入自然语言指令，如：筛出 LogS > -5 并对比前 3 名...'
            }
            className="flex-1 h-9 px-3 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
          />
          <button
            type="submit"
            data-testid="copilot-send-btn"
            disabled={!input.trim() || isSending}
            className="h-9 px-3 inline-flex items-center gap-1 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 rounded-md cursor-pointer"
          >
            <CornerDownLeft className="w-3.5 h-3.5" />
            <span>{isEn ? 'Run' : '执行'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
