import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, ListTree, Search } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V119_COPY } from '../i18n/v119Translations';

export type TocGroupId = 'core' | 'dmpk' | 'cmc' | 'clinical';

export interface TocSectionItem {
  id: string;
  label: string;
  group: TocGroupId;
  keywords?: string;
}

interface SectionTocNavigatorProps {
  items: TocSectionItem[];
  onJump: (sectionId: string) => void;
  activeId?: string | null;
}

export const SectionTocNavigator: React.FC<SectionTocNavigatorProps> = ({
  items,
  onJump,
  activeId,
}) => {
  const { locale } = useI18n();
  const copy = V119_COPY[locale].tocNav;
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState('');

  const groupLabels: Record<TocGroupId, string> = {
    core: copy.groupCore,
    dmpk: copy.groupDmpk,
    cmc: copy.groupCmc,
    clinical: copy.groupClinical,
  };

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (it) =>
        it.label.toLowerCase().includes(q) ||
        (it.keywords ?? '').toLowerCase().includes(q) ||
        groupLabels[it.group].toLowerCase().includes(q)
    );
  }, [items, query, groupLabels]);

  const grouped = useMemo(() => {
    const order: TocGroupId[] = ['core', 'dmpk', 'cmc', 'clinical'];
    return order
      .map((g) => ({
        group: g,
        label: groupLabels[g],
        entries: filteredItems.filter((i) => i.group === g),
      }))
      .filter((g) => g.entries.length > 0);
  }, [filteredItems, groupLabels]);

  return (
    <nav
      aria-label={copy.title}
      data-testid="section-toc-navigator"
      className="bg-white/95 backdrop-blur-xs border border-slate-200 rounded-xl px-4 py-2.5 sticky top-[62px] z-20"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <ListTree className="w-4 h-4 text-blue-700 shrink-0" />
          <span className="text-xs font-bold text-slate-800 whitespace-nowrap">
            {copy.title}
          </span>
          <span className="text-[11px] font-mono tabular-nums text-slate-400">
            · {items.length}
          </span>
        </div>

        {/* Compact inline quick-group jumps when collapsed */}
        {!expanded && (
          <div className="hidden lg:flex items-center gap-1.5 overflow-x-auto max-w-3xl">
            {items.slice(0, 7).map((it) => (
              <button
                key={it.id}
                type="button"
                data-testid={`toc-quick-${it.id}`}
                onClick={() => onJump(it.id)}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeId === it.id
                    ? 'bg-blue-700 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {it.label}
              </button>
            ))}
          </div>
        )}

        <div className="flex items-center gap-2 shrink-0">
          {expanded && (
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                data-testid="toc-search-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={copy.searchPlaceholder}
                aria-label={copy.searchPlaceholder}
                className="h-7 w-48 sm:w-64 pl-8 pr-2.5 text-xs bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-600"
              />
            </div>
          )}

          <button
            type="button"
            data-testid="toc-toggle-btn"
            aria-expanded={expanded}
            onClick={() => setExpanded((e) => !e)}
            className="inline-flex items-center gap-1 h-7 px-2.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            <span>{expanded ? copy.collapseLabel : copy.expandLabel}</span>
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Expanded 4-Group Outline Grid */}
      {expanded && (
        <div className="mt-3 pt-3 border-t border-slate-100">
          {grouped.length === 0 ? (
            <div className="text-xs text-slate-500 py-2 text-center">{copy.emptyMatch}</div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {grouped.map((g) => (
                <div key={g.group} className="space-y-1">
                  <div className="text-[11px] font-bold text-slate-500 px-1.5">
                    {g.label}
                  </div>
                  <div className="flex flex-col gap-0.5">
                    {g.entries.map((it) => (
                      <button
                        key={it.id}
                        type="button"
                        data-testid={`toc-item-${it.id}`}
                        onClick={() => {
                          onJump(it.id);
                          setExpanded(false);
                        }}
                        className={`text-left px-2 py-1 rounded text-xs transition-colors truncate cursor-pointer ${
                          activeId === it.id
                            ? 'bg-blue-50 text-blue-800 font-semibold'
                            : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                        }`}
                      >
                        {it.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </nav>
  );
};
