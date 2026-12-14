import test from 'node:test';
import assert from 'node:assert/strict';
import { getNextLocale, LOCALE_ORDER, type Locale } from './types';
import { TRANSLATIONS } from './translations';
import {
  getLocalizedBenchmarks,
  getLocalizedGcpLayers,
  getLocalizedPresets,
  getLocalizedRagCorpus,
  getLocalizedRoadmap,
  getLocalizedTargets,
  getLocalizedWeek1Checklist,
} from './localizedDatasets';

function collectKeyPaths(obj: unknown, prefix = ''): string[] {
  if (obj === null || typeof obj !== 'object') return [prefix];
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...collectKeyPaths(v, path));
    } else {
      keys.push(path);
    }
  }
  return keys.sort();
}

test('getNextLocale cycles zh -> ja -> en -> zh', () => {
  assert.equal(getNextLocale('zh'), 'ja');
  assert.equal(getNextLocale('ja'), 'en');
  assert.equal(getNextLocale('en'), 'zh');
});

test('all three locale dictionaries have identical complete keys', () => {
  const zhKeys = collectKeyPaths(TRANSLATIONS.zh);
  const jaKeys = collectKeyPaths(TRANSLATIONS.ja);
  const enKeys = collectKeyPaths(TRANSLATIONS.en);

  assert.deepEqual(jaKeys, zhKeys);
  assert.deepEqual(enKeys, zhKeys);
  assert.ok(zhKeys.length > 100);
});

test('localized datasets preserve full counts across zh, ja, en', () => {
  for (const loc of LOCALE_ORDER as Locale[]) {
    const targets = getLocalizedTargets(loc);
    assert.equal(targets.length, 7);
    assert.ok(targets.some((t) => t.targetId === 'TARGET-GCK'));
    assert.ok(targets.some((t) => t.targetId === 'TARGET-PPARG'));
    assert.ok(targets.some((t) => t.targetId === 'TARGET-GLP1R'));
    assert.equal(getLocalizedPresets(loc).length, 10);
    assert.equal(getLocalizedRagCorpus(loc).length, 12);
    assert.equal(getLocalizedBenchmarks(loc).length, 3);
    assert.equal(getLocalizedGcpLayers(loc).length, 5);
    assert.equal(getLocalizedRoadmap(loc).length, 8);
    assert.equal(getLocalizedWeek1Checklist(loc).length, 9);
  }
  assert.equal(TRANSLATIONS.zh.brandName, '旺财工作室');
  assert.equal(TRANSLATIONS.ja.brandName, '旺財スタジオ');
  assert.equal(TRANSLATIONS.en.brandName, 'Wangcai Studio');
});
