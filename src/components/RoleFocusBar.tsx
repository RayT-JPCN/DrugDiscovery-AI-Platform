import React from 'react';
import { Filter, RotateCcw, Search, X } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V120_COPY } from '../i18n/v120Translations';
import { V123_COPY } from '../i18n/v123Translations';
import type { RoleFocusPreset } from '../scientific/v120Engine';

interface RoleFocusBarProps {
  value: RoleFocusPreset;
  onChange: (next: RoleFocusPreset) => void;
  counts?: Partial<Record<RoleFocusPreset, number>>;
  searchQuery?: string;
  onSearchChange?: (next: string) => void;
  matchingCount?: number;
}

export const RoleFocusBar: React.FC<RoleFocusBarProps> = ({
  value,
  onChange,
  counts,
  searchQuery,
  onSearchChange,
  matchingCount,
}) => {
  const { locale } = useI18n();
  const copy = V120_COPY[locale].roleFocus;
  const filterCopy = V123_COPY[locale].dashboardFilter;

  const options: Array<{ id: RoleFocusPreset; label: string }> = [
    { id: 'all', label: copy.all },
    { id: 'medchem', label: copy.medchem },
    { id: 'dmpk', label: copy.dmpk },
    { id: 'cmc', label: copy.cmc },
    { id: 'clinical', label: copy.clinical },
  ];

  const hasSearch = typeof searchQuery === 'string' && searchQuery.trim().length > 0;

  return (
    <div
      data-testid="role-focus-bar"
      className="bg-white border border-slate-200 rounded-xl p-3 space-y-2.5"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 shrink-0 whitespace-nowrap">
          <Filter className="w-3.5 h-3.5 text-blue-700" />
          <span>{copy.label}</span>
        </div>

        <div
          role="tablist"
          aria-label={copy.label}
          className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg max-w-full overflow-x-auto"
        >
          {options.map((opt) => {
            const active = value === opt.id;
            const cnt = counts?.[opt.id];
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`role-focus-${opt.id}`}
                onClick={() => onChange(opt.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                }`}
              >
                {opt.label}
                {typeof cnt === 'number' && (
                  <span
                    className={`ml-1.5 font-mono text-[10.5px] ${
                      active ? 'text-slate-300' : 'text-slate-400'
                    }`}
                  >
                    {cnt}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {onSearchChange && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <div className="relative flex-1 max-w-xl">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              data-testid="dashboard-card-search-input"
              value={searchQuery ?? ''}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={filterCopy.searchPlaceholder}
              aria-label={filterCopy.searchPlaceholder}
              className="w-full pl-8 pr-8 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            />
            {hasSearch && (
              <button
                type="button"
                data-testid="dashboard-card-search-clear"
                onClick={() => onSearchChange('')}
                aria-label={filterCopy.clearSearch}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {hasSearch && typeof matchingCount === 'number' && (
            <div
              data-testid="dashboard-card-search-count"
              className="text-[11px] font-mono text-slate-600 whitespace-nowrap"
            >
              {filterCopy.matchingCountPrefix}{' '}
              <span className="font-bold text-blue-700">{matchingCount}</span>{' '}
              {filterCopy.matchingCountSuffix}
            </div>
          )}
        </div>
      )}

      {value !== 'all' && (
        <div
          data-testid="role-focus-active-hint"
          className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-[11px] text-slate-600"
        >
          <span>{copy.focusedBannerPrefix}</span>
          <button
            type="button"
            data-testid="role-focus-reset-btn"
            onClick={() => onChange('all')}
            className="inline-flex items-center gap-1 text-blue-700 hover:text-blue-900 font-semibold cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3 h-3" />
            <span>{copy.resetToAll}</span>
          </button>
        </div>
      )}
    </div>
  );
};
