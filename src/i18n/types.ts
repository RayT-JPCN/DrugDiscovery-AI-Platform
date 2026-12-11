export type Locale = 'zh' | 'ja' | 'en';

export const LOCALE_ORDER: Locale[] = ['zh', 'ja', 'en'];

export const LOCALE_META: Record<
  Locale,
  {
    code: Locale;
    htmlLang: string;
    shortLabel: string;
    nativeName: string;
    pageTitle: string;
  }
> = {
  zh: {
    code: 'zh',
    htmlLang: 'zh-CN',
    shortLabel: '中文',
    nativeName: '简体中文',
    pageTitle: '旺财工作室 · DrugDiscovery AI Platform — 智能药物研发与分子计算平台',
  },
  ja: {
    code: 'ja',
    htmlLang: 'ja',
    shortLabel: '日本語',
    nativeName: '日本語',
    pageTitle: '旺財スタジオ · DrugDiscovery AI Platform — 創薬AI・分子計算プラットフォーム',
  },
  en: {
    code: 'en',
    htmlLang: 'en',
    shortLabel: 'EN',
    nativeName: 'English',
    pageTitle: 'Wangcai Studio · DrugDiscovery AI Platform — Computational Drug Discovery',
  },
};

export function getNextLocale(current: Locale): Locale {
  const idx = LOCALE_ORDER.indexOf(current);
  return LOCALE_ORDER[(idx + 1) % LOCALE_ORDER.length];
}
