import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCroSynthesisOrderCsv,
  buildRetrosynthesisPlan,
} from './retrosynthesisTreeEngine';

test('buildRetrosynthesisPlan detects amide/aryl-ether/chiral motifs and builds 3 valid routes', () => {
  const dorzSmiles =
    'CC(C)C[C@@H](C(=O)NC1=NN(C=C1)C[C@H](CO)O)N2CC(=CC2=O)OC3=CC=CC=C3Cl';
  const plan = buildRetrosynthesisPlan(dorzSmiles, 'Dorzagliatin');

  assert.equal(plan.routes.length, 3);
  assert.ok(plan.detectedMotifs.includes('Amide C-N'));
  assert.ok(plan.chiralCenterCount >= 2);
  for (const r of plan.routes) {
    assert.ok(r.steps.length >= 2);
    assert.ok(r.overallYieldPct > 20 && r.overallYieldPct <= 95);
    assert.ok(r.estimatedCost100mgUsd > 0);
    assert.ok(r.leadTimeDays > 0);
    assert.ok(r.buildingBlocks.length >= 2);
  }
});

test('buildCroSynthesisOrderCsv neutralizes CSV formula injection and includes all route steps', () => {
  const plan = buildRetrosynthesisPlan('COc1ccc(C(=O)Nc2nccs2)cc1', '=HYPERLINK("evil")');
  const csv = buildCroSynthesisOrderCsv(plan, plan.routes[0], 'GCK');
  const lines = csv.split('\n');
  assert.equal(lines.length, plan.routes[0].steps.length + 1);
  assert.ok(csv.includes("'=HYPERLINK"));
  assert.ok(csv.includes('ROUTE_A'));
});
