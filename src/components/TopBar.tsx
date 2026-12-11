import React from 'react';
import { Cloud, Globe } from 'lucide-react';
import type { NavigationTab } from '../scientific/types';
import { BrandLogo } from './BrandLogo';
import { useI18n } from '../i18n/I18nContext';
import { ADVANCED_TRANSLATIONS } from '../i18n/advancedTranslations';
import type { User } from '../firebase';

interface TopBarProps {
  activeTab: NavigationTab;
  onSelectTab: (tab: NavigationTab) => void;
  onQuickRun: () => void;
  isRunning: boolean;
  user: User | null;
  onSignInGoogle: () => Promise<void>;
  savedRunCount: number;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onSelectTab,
  onQuickRun,
  isRunning,
  user,
  onSignInGoogle,
  savedRunCount,
}) => {
  const { locale, t, meta, nextMeta, cycleLocale } = useI18n();
  const adv = ADVANCED_TRANSLATIONS[locale];

  const navItems: { id: NavigationTab; label: string }[] = [
    { id: 'workspace', label: t.nav.workspace },
    { id: 'explorer', label: t.nav.explorer },
    { id: 'predictions', label: t.nav.predictions },
    { id: 'docking', label: adv.nav.docking },
    { id: 'report', label: t.nav.report },
    {
      id: 'history',
      label: savedRunCount > 0 ? `${adv.nav.history} (${savedRunCount})` : adv.nav.history,
    },
    { id: 'platform', label: t.nav.platform },
  ];

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-3 xl:gap-6">
        {/* Zone 1: Single-line Brand Logo + Wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('workspace')}
          className="inline-flex items-center gap-2 text-sm sm:text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 rounded"
        >
          <BrandLogo size={26} className="shrink-0" />
          <span>{t.brandName}</span>
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label={t.nav.mainNavLabel}
          className="hidden lg:flex items-center gap-3.5 xl:gap-5 h-full"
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

        {/* Zone 3: Cloud Sync + Language Switch + Primary Action */}
        <div className="flex items-center gap-2 shrink-0">
          {user ? (
            <button
              type="button"
              onClick={() => onSelectTab('history')}
              title={adv.auth.cloudConnected}
              className="hidden sm:inline-flex h-8 px-2.5 items-center gap-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Cloud className="w-3.5 h-3.5 shrink-0" />
              <span className="max-w-[90px] truncate">{user.displayName || 'Synced'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignInGoogle}
              title={adv.auth.signInGoogle}
              className="hidden xl:inline-flex h-8 px-2.5 items-center gap-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Cloud className="w-3.5 h-3.5 text-blue-700 shrink-0" />
              <span>{adv.auth.signInGoogle}</span>
            </button>
          )}

          <button
            type="button"
            data-testid="language-toggle-btn"
            onClick={cycleLocale}
            title={t.switchLangTitle}
            aria-label={`${t.switchLangTitle} (${meta.nativeName} -> ${nextMeta.nativeName})`}
            className="h-8 px-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            <Globe className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span>{meta.shortLabel}</span>
          </button>

          <button
            type="button"
            onClick={onQuickRun}
            disabled={isRunning}
            className="h-8 px-3 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            {isRunning ? t.topAction.running : t.topAction.runAgents}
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
