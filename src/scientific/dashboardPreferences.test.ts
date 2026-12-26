import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PINNED_MODULES,
  PINNABLE_DASHBOARD_MODULES,
  togglePinnedModule,
} from './dashboardPreferences';

test('togglePinnedModule adds and removes module IDs deterministically', () => {
  const added = togglePinnedModule(['targetMoa'], 'wetLabBatch');
  assert.deepEqual(added, ['targetMoa', 'wetLabBatch']);

  const removed = togglePinnedModule(added, 'targetMoa');
  assert.deepEqual(removed, ['wetLabBatch']);
});

test('DEFAULT_PINNED_MODULES are all valid registered pinnable modules', () => {
  const validSet = new Set(PINNABLE_DASHBOARD_MODULES.map((m) => m.id));
  assert.ok(DEFAULT_PINNED_MODULES.length >= 2);
  for (const id of DEFAULT_PINNED_MODULES) {
    assert.ok(validSet.has(id));
  }
});
