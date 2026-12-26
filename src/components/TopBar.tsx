import React from 'react';
import { Bot, Compass, Globe, LayoutGrid, LogIn, Minimize2, Search, ShieldCheck } from 'lucide-react';
import type { NavigationTab } from '../scientific/types';
import { BrandLogo } from './BrandLogo';
import { useI18n } from '../i18n/I18nContext';
import { ADVANCED_TRANSLATIONS } from '../i18n/advancedTranslations';
import { V110_COPY } from '../i18n/v110Translations';
import { V112_COPY } from '../i18n/v112Translations';
import { V113_COPY } from '../i18n/v113Translations';
import { PRODUCT_NAV_LABEL } from '../data/versionNotes';
import type { User } from '../firebase';
import type { GlobalRoleFocus } from '../scientific/v133Engine';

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
  viewDensity?: 'concise' | 'expert';
  onToggleViewDensity?: () => void;
  globalRoleFocus?: GlobalRoleFocus;
  onChangeGlobalRoleFocus?: (role: GlobalRoleFocus) => void;
  onOpenCopilot?: () => void;
  onOpenGuidedTour?: () => void;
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
  viewDensity = 'expert',
  onToggleViewDensity,
  globalRoleFocus = 'all',
  onChangeGlobalRoleFocus,
  onOpenCopilot,
  onOpenGuidedTour,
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
      <div className="max-w-[1440px] mx-auto px-3 sm:px-4 xl:px-5 h-14 flex items-center justify-between gap-2">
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
          className="hidden lg:flex items-center gap-2.5 xl:gap-3 h-full min-w-0"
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
                className={`relative h-full inline-flex items-center text-[12.5px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600 ${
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

        {/* Zone 3: Quick Jump + Copilot + Guided Tour + Density + Login + Language + Primary Action */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="command-palette-trigger"
            onClick={onOpenCommandPalette}
            title={`${v112.commandPalette.triggerHint} (Ctrl+K)`}
            aria-label={v112.commandPalette.triggerHint}
            className="inline-flex h-8 px-2 items-center gap-1 text-xs font-medium text-slate-600 bg-slate-50 hover:bg-slate-100 border border-slate-300 rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Search className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span className="hidden 2xl:inline font-mono text-[10px] text-slate-500">⌘K</span>
          </button>

          {onOpenCopilot && (
            <button
              type="button"
              data-testid="open-copilot-btn"
              onClick={onOpenCopilot}
              title={locale === 'en' ? 'MedChem AI Copilot' : '药化 AI 副驾驶'}
              className="hidden md:inline-flex h-8 px-2 items-center gap-1 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Bot className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden xl:inline">
                {locale === 'en' ? 'Copilot' : 'AI 副驾驶'}
              </span>
            </button>
          )}

          {onOpenGuidedTour && (
            <button
              type="button"
              data-testid="open-guided-tour-btn"
              onClick={onOpenGuidedTour}
              title={locale === 'en' ? '60s Guided Discovery Tour' : '60 秒新药研发闭环导览'}
              aria-label={locale === 'en' ? '60s Guided Discovery Tour' : '60 秒新药研发闭环导览'}
              className="hidden lg:inline-flex h-8 px-2 items-center gap-1 text-xs font-medium text-sky-800 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Compass className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden 2xl:inline">
                {locale === 'en' ? '60s Tour' : '60s 导览'}
              </span>
            </button>
          )}

          {onChangeGlobalRoleFocus && (
            <select
              data-testid="global-role-focus-select"
              aria-label={locale === 'en' ? 'Workspace Role Focus' : '跨页面角色聚焦预设'}
              value={globalRoleFocus}
              onChange={(e) => onChangeGlobalRoleFocus(e.target.value as GlobalRoleFocus)}
              title={
                locale === 'en'
                  ? 'Switch global role focus preset across all tabs'
                  : '一键切换全局角色聚焦视图（同步筛选性质预测与新药发现模块）'
              }
              className={`hidden xl:inline-flex h-8 px-2 text-xs font-medium rounded-md border cursor-pointer focus:outline-none focus:border-blue-500 ${
                globalRoleFocus === 'all'
                  ? 'bg-white text-slate-700 border-slate-300'
                  : 'bg-indigo-50 text-indigo-800 border-indigo-300 font-semibold'
              }`}
            >
              <option value="all">{locale === 'en' ? 'Role: All' : '角色: 全量'}</option>
              <option value="medchem">{locale === 'en' ? 'Role: MedChem' : '角色: 药化合成'}</option>
              <option value="bio_tox">{locale === 'en' ? 'Role: Bio & Tox' : '角色: 毒理与生物'}</option>
              <option value="bd_exec">{locale === 'en' ? 'Role: BD / Exec' : '角色: BD 立项'}</option>
            </select>
          )}

          {onToggleViewDensity && (
            <button
              type="button"
              data-testid="view-density-toggle"
              onClick={onToggleViewDensity}
              title={
                viewDensity === 'concise'
                  ? locale === 'en'
                    ? 'Switch to Full Expert View'
                    : '当前为精简核心视图，点击切换完整专家视图'
                  : locale === 'en'
                    ? 'Switch to Concise Executive View'
                    : '当前为完整专家视图，点击切换精简核心视图'
              }
              aria-label={
                viewDensity === 'concise'
                  ? locale === 'en'
                    ? 'Concise View'
                    : '精简视图'
                  : locale === 'en'
                    ? 'Expert View'
                    : '专家视图'
              }
              className={`hidden md:inline-flex h-8 px-2 items-center gap-1 text-xs font-medium rounded-md border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                viewDensity === 'concise'
                  ? 'bg-teal-50 text-teal-800 border-teal-300 hover:bg-teal-100'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              {viewDensity === 'concise' ? (
                <Minimize2 className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="hidden 2xl:inline">
                {viewDensity === 'concise'
                  ? locale === 'en'
                    ? 'Concise'
                    : '精简视图'
                  : locale === 'en'
                    ? 'Expert'
                    : '专家视图'}
              </span>
            </button>
          )}

          {user ? (
            <button
              type="button"
              data-testid="nav-auth-btn"
              onClick={() => onSelectTab('auth')}
              title={v110.nav.accountCenter}
              className={`inline-flex h-8 px-2 items-center gap-1 text-xs font-medium rounded-md border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                activeTab === 'auth'
                  ? 'text-emerald-900 bg-emerald-100 border-emerald-400'
                  : 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border-emerald-200'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden xl:inline max-w-[84px] truncate">
                {user.displayName || v110.nav.accountCenter}
              </span>
            </button>
          ) : (
            <button
              type="button"
              data-testid="nav-auth-btn"
              onClick={() => onSelectTab('auth')}
              title={v110.nav.loginAndLogs}
              className={`inline-flex h-8 px-2 items-center gap-1 text-xs font-medium rounded-md border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                activeTab === 'auth'
                  ? 'text-blue-800 bg-blue-50 border-blue-400'
                  : guestLabel
                    ? 'text-teal-800 bg-teal-50 hover:bg-teal-100 border-teal-200'
                    : 'text-slate-700 bg-white hover:bg-slate-50 border-slate-300'
              }`}
            >
              <LogIn className={`w-3.5 h-3.5 shrink-0 ${guestLabel ? 'text-teal-700' : 'text-blue-700'}`} />
              <span className="hidden xl:inline max-w-[92px] truncate">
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
            className="h-8 px-2 inline-flex items-center gap-1 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            <Globe className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span>{meta.shortLabel}</span>
          </button>

          <button
            type="button"
            data-testid="topbar-run-btn"
            onClick={onQuickRun}
            disabled={isRunning}
            className="h-8 px-2.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            <span className="2xl:hidden">
              {isRunning ? '...' : locale === 'en' ? 'Run' : '运行分析'}
            </span>
            <span className="hidden 2xl:inline">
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
