import React from 'react';
import { Globe, LogIn, Search, ShieldCheck } from 'lucide-react';
import type { NavigationTab } from '../scientific/types';
import { BrandLogo } from './BrandLogo';
import { useI18n } from '../i18n/I18nContext';
import { ADVANCED_TRANSLATIONS } from '../i18n/advancedTranslations';
import { V110_COPY } from '../i18n/v110Translations';
import { V112_COPY } from '../i18n/v112Translations';
import { V113_COPY } from '../i18n/v113Translations';
import { PRODUCT_NAV_LABEL } from '../data/versionNotes';
import type { User } from '../firebase';

interface TopBarProps {
  activeTab: NavigationTab;
  onSelectTab: (tab: NavigationTab) => void;
  onQuickRun: () => void;
  onOpenCommandPalette: () => void;
  isRunning: boolean;
  user: User | null;
  guestLabel?: string;
  onSignInGoogle: () => Promise<void>;
  savedRunCount: number;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onSelectTab,
  onQuickRun,
  onOpenCommandPalette,
  isRunning,
  user,
  guestLabel,
  onSignInGoogle,
  savedRunCount,
}) => {
  const { locale, t, meta, nextMeta, cycleLocale } = useI18n();
  const adv = ADVANCED_TRANSLATIONS[locale];
  const v110 = V110_COPY[locale];
  const v112 = V112_COPY[locale];
  const v113 = V113_COPY[locale];

  const navItems: { id: NavigationTab; label: string }[] = [
    { id: 'workspace', label: t.nav.workspace },
    { id: 'discovery', label: v113.navLabel },
    { id: 'explorer', label: t.nav.explorer },
    { id: 'predictions', label: t.nav.predictions },
    { id: 'docking', label: adv.nav.docking },
    { id: 'report', label: t.nav.report },
    {
      id: 'history',
      label: savedRunCount > 0 ? `${adv.nav.history} (${savedRunCount})` : adv.nav.history,
    },
    { id: 'platform', label: t.nav.platform },
    { id: 'product', label: PRODUCT_NAV_LABEL[locale] },
  ];

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-2 xl:gap-4">
        {/* Zone 1: Single-line Brand Logo + Wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('workspace')}
          className="inline-flex items-center gap-1.5 sm:gap-2 text-sm sm:text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 rounded"
        >
          <BrandLogo size={24} className="shrink-0" />
          <span>{t.brandName}</span>
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label={t.nav.mainNavLabel}
          className="hidden lg:flex items-center gap-3 xl:gap-4 h-full"
        >
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`nav-tab-${item.id}`}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelectTab(item.id)}
                className={`relative h-full inline-flex items-center text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600 ${
                  isActive
                    ? 'text-blue-700'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-700"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Quick Jump + Login / Access Audit + Language Switch + Primary Action */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            data-testid="command-palette-trigger"
            onClick={onOpenCommandPalette}
            title={`${v112.commandPalette.triggerHint} (Ctrl+K)`}
            aria-label={v112.commandPalette.triggerHint}
            className="inline-flex h-8 px-2 items-center gap-1.5 text-xs font-medium text-slate-600 bg-slate-50 hover:bg-slate-100 border border-slate-300 rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Search className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span className="hidden xl:inline font-mono text-[10px] text-slate-500">⌘K</span>
          </button>

          {user ? (
            <button
              type="button"
              data-testid="nav-auth-btn"
              onClick={() => onSelectTab('auth')}
              title={v110.nav.accountCenter}
              className={`inline-flex h-8 px-2 sm:px-2.5 items-center gap-1.5 text-xs font-medium rounded-md border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                activeTab === 'auth'
                  ? 'text-emerald-900 bg-emerald-100 border-emerald-400'
                  : 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border-emerald-200'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline max-w-[96px] truncate">
                {user.displayName || v110.nav.accountCenter}
              </span>
            </button>
          ) : (
            <button
              type="button"
              data-testid="nav-auth-btn"
              onClick={() => onSelectTab('auth')}
              title={v110.nav.loginAndLogs}
              className={`inline-flex h-8 px-2 sm:px-2.5 items-center gap-1.5 text-xs font-medium rounded-md border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                activeTab === 'auth'
                  ? 'text-blue-800 bg-blue-50 border-blue-400'
                  : guestLabel
                    ? 'text-teal-800 bg-teal-50 hover:bg-teal-100 border-teal-200'
                    : 'text-slate-700 bg-white hover:bg-slate-50 border-slate-300'
              }`}
            >
              <LogIn className={`w-3.5 h-3.5 shrink-0 ${guestLabel ? 'text-teal-700' : 'text-blue-700'}`} />
              <span className="hidden sm:inline max-w-[110px] truncate">
                {guestLabel || v110.nav.loginAndLogs}
              </span>
            </button>
          )}

          <button
            type="button"
            data-testid="language-toggle-btn"
            onClick={cycleLocale}
            title={t.switchLangTitle}
            aria-label={`${t.switchLangTitle} (${meta.nativeName} -> ${nextMeta.nativeName})`}
            className="h-8 px-2 sm:px-2.5 inline-flex items-center gap-1 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            <Globe className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span>{meta.shortLabel}</span>
          </button>

          <button
            type="button"
            onClick={onQuickRun}
            disabled={isRunning}
            className="h-8 px-2.5 sm:px-3 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            <span className="sm:hidden">
              {isRunning ? '...' : locale === 'en' ? 'Run' : '运行分析'}
            </span>
            <span className="hidden sm:inline">
              {isRunning ? t.topAction.running : t.topAction.runAgents}
            </span>
          </button>
        </div>
      </div>

      {/* Compact mobile/tablet navigation row */}
      <nav
        aria-label={t.nav.mobileNavLabel}
        className="lg:hidden flex items-center gap-4 px-4 h-10 overflow-x-auto border-t border-slate-100 bg-white"
      >
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onSelectTab(item.id)}
              className={`relative h-full inline-flex items-center text-xs font-medium whitespace-nowrap shrink-0 ${
                isActive ? 'text-blue-700' : 'text-slate-600'
              }`}
            >
              {item.label}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-700"
                />
              )}
            </button>
          );
        })}
      </nav>
    </header>
  );
};
