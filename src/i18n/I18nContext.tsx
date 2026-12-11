import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getNextLocale, LOCALE_META, type Locale } from './types';
import { TRANSLATIONS, type TranslationDictionary } from './translations';

const LOCALE_STORAGE_KEY = 'drugdiscovery_locale_v1';

interface I18nContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  cycleLocale: () => void;
  t: TranslationDictionary;
  meta: (typeof LOCALE_META)[Locale];
  nextMeta: (typeof LOCALE_META)[Locale];
}

const I18nContext = createContext<I18nContextValue | null>(null);

function readInitialLocale(): Locale {
  if (typeof window === 'undefined') return 'zh';
  try {
    const params = new URLSearchParams(window.location.search);
    const q = params.get('lang');
    if (q === 'zh' || q === 'ja' || q === 'en') return q;
    const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (saved === 'zh' || saved === 'ja' || saved === 'en') return saved;
  } catch {
    // ignore storage access errors
  }
  return 'zh';
}

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [locale, setLocaleState] = useState<Locale>(readInitialLocale);

  useEffect(() => {
    const m = LOCALE_META[locale];
    document.documentElement.lang = m.htmlLang;
    document.title = m.pageTitle;
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    } catch {
      // ignore
    }
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
  }, []);

  const cycleLocale = useCallback(() => {
    setLocaleState((prev) => getNextLocale(prev));
  }, []);

  const value = useMemo<I18nContextValue>(() => {
    const next = getNextLocale(locale);
    return {
      locale,
      setLocale,
      cycleLocale,
      t: TRANSLATIONS[locale],
      meta: LOCALE_META[locale],
      nextMeta: LOCALE_META[next],
    };
  }, [locale, setLocale, cycleLocale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within an I18nProvider');
  }
  return ctx;
}
