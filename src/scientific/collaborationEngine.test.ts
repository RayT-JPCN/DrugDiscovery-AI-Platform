import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildSeedAnnotations,
  getNextDmtaStage,
  groupAnnotationsByDmtaStage,
  sanitizeAnnotationPayload,
  sanitizeCommentPayload,
} from './collaborationEngine';

test('sanitizeAnnotationPayload enforces bounds, enum allowlists, and string length caps', () => {
  const sanitized = sanitizeAnnotationPayload({
    targetSymbol: '  GCK  ',
    moleculeName: 'A'.repeat(200),
    smiles: 'C'.repeat(800),
    tag: 'INVALID_TAG' as never,
    dmtaStage: 'UNKNOWN' as never,
    mpoScore: 145.678,
    note: 'N'.repeat(900),
  });

  assert.equal(sanitized.targetSymbol, 'GCK');
  assert.equal(sanitized.moleculeName.length, 120);
  assert.equal(sanitized.smiles.length, 500);
  assert.equal(sanitized.tag, 'REVIEWING');
  assert.equal(sanitized.dmtaStage, 'DESIGN');
  assert.equal(sanitized.mpoScore, 100);
  assert.equal(sanitized.note.length, 600);
});

test('sanitizeCommentPayload enforces reviewer role allowlist and 1000-char limit', () => {
  const sanitized = sanitizeCommentPayload({
    roleTag: 'SuperHacker' as never,
    body: '  ' + 'X'.repeat(1200) + '  ',
  });
  assert.equal(sanitized.roleTag, 'MedChem');
  assert.equal(sanitized.body.length, 1000);
});

test('groupAnnotationsByDmtaStage partitions active cards and excludes archived cards', () => {
  const seeds = buildSeedAnnotations();
  seeds.push({
    ...seeds[0],
    id: 'ARCHIVED_1',
    status: 'archived',
    dmtaStage: 'MAKE',
  });
  const grouped = groupAnnotationsByDmtaStage(seeds);
  assert.equal(grouped.DESIGN.length, 1);
  assert.equal(grouped.MAKE.length, 0);
  assert.equal(grouped.TEST.length, 1);
  assert.equal(grouped.ANALYZE.length, 1);
});

test('getNextDmtaStage cycles DESIGN -> MAKE -> TEST -> ANALYZE -> DESIGN', () => {
  assert.equal(getNextDmtaStage('DESIGN'), 'MAKE');
  assert.equal(getNextDmtaStage('MAKE'), 'TEST');
  assert.equal(getNextDmtaStage('TEST'), 'ANALYZE');
  assert.equal(getNextDmtaStage('ANALYZE'), 'DESIGN');
});
