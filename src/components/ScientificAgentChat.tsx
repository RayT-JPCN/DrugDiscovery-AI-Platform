import React, { useState } from 'react';
import { MessageSquare, Send, Trash2 } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { ADVANCED_TRANSLATIONS } from '../i18n/advancedTranslations';
import type { ChatTurn } from '../scientific/historyService';

interface ScientificAgentChatProps {
  turns: ChatTurn[];
  isSending: boolean;
  error: string | null;
  onSendMessage: (message: string) => Promise<void>;
  onClearChat: () => void;
}

export const ScientificAgentChat: React.FC<ScientificAgentChatProps> = ({
  turns,
  isSending,
  error,
  onSendMessage,
  onClearChat,
}) => {
  const { locale } = useI18n();
  const c = ADVANCED_TRANSLATIONS[locale].chat;
  const [input, setInput] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isSending) return;
    setInput('');
    await onSendMessage(trimmed);
  };

  const handleSuggestion = async (prompt: string) => {
    if (isSending) return;
    await onSendMessage(prompt);
  };

  return (
    <section
      aria-label={c.title}
      data-testid="scientific-agent-chat"
      className="bg-white border border-slate-200 rounded-lg p-6 space-y-4"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">{c.title}</h2>
          <p className="text-xs text-slate-500 mt-0.5">{c.subtitle}</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs font-mono text-slate-500">{c.modelBadge}</span>
          {turns.length > 0 && (
            <button
              type="button"
              onClick={onClearChat}
              className="text-xs text-slate-500 hover:text-rose-600 inline-flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{c.clearBtn}</span>
            </button>
          )}
        </div>
      </div>

      {/* Suggested Scientific Prompts */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-medium text-slate-500">{c.suggestedLabel}</div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          {c.suggestions.map((prompt, idx) => (
            <button
              key={idx}
              type="button"
              data-testid={`agent-suggestion-${idx}`}
              disabled={isSending}
              onClick={() => handleSuggestion(prompt)}
              className="text-left p-2.5 text-xs text-slate-700 bg-slate-50 hover:bg-blue-50/70 hover:border-blue-200 border border-slate-200 rounded-md transition-colors disabled:opacity-50 cursor-pointer leading-relaxed"
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>

      {/* Conversation Transcript */}
      <div className="border border-slate-200 rounded-md bg-slate-50/50 p-4 space-y-3 max-h-[380px] overflow-y-auto">
        {turns.length === 0 ? (
          <div className="py-6 text-center space-y-1.5 text-xs text-slate-500">
            <MessageSquare className="w-4 h-4 mx-auto text-slate-400" />
            <p className="max-w-xl mx-auto leading-relaxed">{c.emptyState}</p>
          </div>
        ) : (
          turns.map((turn) => (
            <div
              key={turn.id}
              data-testid={`chat-turn-${turn.role}`}
              className={`rounded-md p-3.5 text-xs leading-relaxed border ${
                turn.role === 'user'
                  ? 'bg-blue-50/70 border-blue-200 ml-6 sm:ml-12'
                  : 'bg-white border-slate-200 mr-2 sm:mr-8'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="font-semibold text-slate-900">
                  {turn.role === 'user' ? c.userRole : c.agentRole}
                </span>
                <span className="text-[11px] font-mono text-slate-400">
                  {turn.role === 'assistant' && turn.modelName ? `${turn.modelName} · ` : ''}
                  {turn.createdAtIso.slice(11, 19)}
                </span>
              </div>
              <div className="text-slate-700 whitespace-pre-wrap">{turn.content}</div>
              {turn.role === 'assistant' && turn.citedDocIds.length > 0 && (
                <div className="mt-2 pt-2 border-t border-slate-100 text-[11px] font-mono text-blue-700">
                  {c.citedLabel} {turn.citedDocIds.join(', ')}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-md p-3"
        >
          ✖ {error}
        </div>
      )}

      {/* Message Input Form */}
      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2">
        <label htmlFor="agent-chat-input" className="sr-only">
          {c.inputPlaceholder}
        </label>
        <input
          id="agent-chat-input"
          data-testid="agent-chat-input"
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={isSending}
          placeholder={c.inputPlaceholder}
          className="flex-1 h-10 px-3 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
        />
        <button
          type="submit"
          data-testid="agent-chat-send-btn"
          disabled={isSending || !input.trim()}
          className="h-10 px-4 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:bg-blue-300 rounded-md inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Send className="w-3.5 h-3.5" />
          <span>{isSending ? c.sendingBtn : c.sendBtn}</span>
        </button>
      </form>

      <p className="text-[11px] text-slate-400">{c.disclaimer}</p>
    </section>
  );
};
