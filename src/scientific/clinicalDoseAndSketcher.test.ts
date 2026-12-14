import test from 'node:test';
import assert from 'node:assert/strict';
import { PROTEIN_TARGETS, DEFAULT_CANDIDATES_BY_TARGET, SCIENTIFIC_RAG_CORPUS } from './datasets.ts';
import { evaluateAndRankCandidates } from './predictions.ts';
import { analyzeMolecule } from './smiles.ts';
import {
  applyFragmentModification,
  buildCandidateMatrixCsv,
  computeAccessAnalytics,
  computeAtomRiskAnnotations,
  computeHumanDoseAndTi,
} from './clinicalDoseAndSketcher.ts';
import type { AccessLogEntry } from './accessLogUtils.ts';
import { V111_COPY } from '../i18n/v111Translations.ts';

test('computeHumanDoseAndTi produces realistic FIH dose, clearance, TI, and responds to wet-lab Ki calibration', () => {
  const target = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-EGFR') ?? PROTEIN_TARGETS[0];
  const { evaluations } = evaluateAndRankCandidates(
    DEFAULT_CANDIDATES_BY_TARGET[target.targetId],
    target,
    SCIENTIFIC_RAG_CORPUS
  );
  const top = evaluations[0];

  const baseline = computeHumanDoseAndTi(top, target, null);
  assert.equal(baseline.isWetLabCalibrated, false);
  assert.ok(baseline.predictedDailyDoseQdMg >= 1 && baseline.predictedDailyDoseQdMg <= 2500);
  assert.ok(baseline.fihStartingDoseMg > 0 && baseline.fihStartingDoseMg <= baseline.predictedDailyDoseQdMg);
  assert.ok(baseline.fuPlasma >= 0.006 && baseline.fuPlasma <= 0.85);
  assert.ok(baseline.oralBioavailabilityPct >= 8 && baseline.oralBioavailabilityPct <= 95);
  assert.equal(baseline.sensitivityLevers.length, 3);
  assert.ok(baseline.sensitivityLevers[0].projectedQdDoseMg <= baseline.predictedDailyDoseQdMg);

  // Potent wet-lab Ki (1 nM) should lower predicted dose compared to weak Ki (500 nM)
  const potentCal = computeHumanDoseAndTi(top, target, {
    moleculeId: top.moleculeId,
    measuredKiNm: 1,
    measuredLogS: null,
    measuredToxPct: null,
  });
  const weakCal = computeHumanDoseAndTi(top, target, {
    moleculeId: top.moleculeId,
    measuredKiNm: 500,
    measuredLogS: null,
    measuredToxPct: null,
  });
  assert.equal(potentCal.isWetLabCalibrated, true);
  assert.ok(potentCal.predictedDailyDoseQdMg < weakCal.predictedDailyDoseQdMg);
  assert.ok(potentCal.therapeuticIndexFold >= weakCal.therapeuticIndexFold);
});

test('computeAtomRiskAnnotations flags PAINS Michael acceptor and CYP N/O-methyl atoms on Osimertinib', () => {
  // Osimertinib has acrylamide Michael acceptor + N-methyl/O-methyl + basic amine
  const osimertinib = 'COc1cc(N(C)CCN(C)C)c(NC(=O)C=C)cc1Nc2nccc(n2)c3cn(C)c4ccccc34';
  const parsed = analyzeMolecule(osimertinib);
  assert.equal(parsed.success, true);
  if (parsed.success) {
    const risks = computeAtomRiskAnnotations(parsed.graph, osimertinib, parsed.descriptors.logP);
    assert.ok(risks.counts.pains >= 1, 'Expected PAINS Michael acceptor atoms flagged');
    assert.ok(risks.counts.cyp >= 2, 'Expected CYP N/O-dealkylation atoms flagged');
    assert.ok(risks.counts.herg >= 1, 'Expected hERG basic amine/aromatic atoms flagged');
    assert.ok(risks.summaries.length >= 2);
  }
});

test('applyFragmentModification produces valid SMILES for substituents and rings', () => {
  const aspirin = 'CC(=O)OC1=CC=CC=C1C(=O)O';
  for (const fragId of ['fluoro', 'cf3', 'hydroxyl', 'methoxy', 'amine', 'cyano', 'pyridine', 'morpholine'] as const) {
    const res = applyFragmentModification(aspirin, fragId);
    assert.equal(res.success, true, `Expected ${fragId} modification to succeed`);
    assert.ok(res.analysis && res.analysis.success);
    assert.notEqual(res.nextSmiles, aspirin);
  }
});

test('computeAccessAnalytics builds 12 hourly buckets and detects 5-minute burst traffic and bot activity', () => {
  const now = Date.parse('2026-12-12T20:30:00.000Z');
  const logs: AccessLogEntry[] = [];
  for (let i = 0; i < 18; i++) {
    logs.push({
      id: `LOG-${i}`,
      timestampIso: new Date(now - i * 5000).toISOString(),
      ip: '203.0.113.55',
      eventType: i === 0 ? 'login' : 'tab_switch',
      tabName: 'workspace',
      browser: 'Chrome',
      os: 'macOS',
      deviceType: i === 17 ? 'bot' : 'desktop',
      locale: 'zh',
      timezone: 'Asia/Tokyo',
      sessionId: 'sess_burst_test',
      uid: 'u1',
      userEmail: 'test@example.com',
      displayName: 'Tester',
      isAuthenticated: true,
      source: 'server',
    });
  }

  const analytics = computeAccessAnalytics(logs, now);
  assert.equal(analytics.hourlyTrend.length, 12);
  assert.equal(analytics.hourlyTrend[11].total, 18);
  assert.equal(analytics.hourlyTrend[11].logins, 1);
  assert.ok(analytics.anomalies.some((a) => a.code === 'BURST_TRAFFIC'));
  assert.ok(analytics.anomalies.some((a) => a.code === 'BOT_ACTIVITY'));
  assert.equal(analytics.timezoneBreakdown[0].label, 'Asia/Tokyo');
});

test('buildCandidateMatrixCsv generates formula-safe UTF-8 CSV with FIH dose and TI columns', () => {
  const target = PROTEIN_TARGETS[0];
  const { evaluations } = evaluateAndRankCandidates(
    [{ id: 'M1', name: '=CMD()Aspirin', smiles: 'CC(=O)OC1=CC=CC=C1C(=O)O' }],
    target,
    SCIENTIFIC_RAG_CORPUS
  );
  const csv = buildCandidateMatrixCsv(evaluations, target, []);
  assert.ok(csv.startsWith('\uFEFFRank,MoleculeID,Name,SMILES,'));
  assert.ok(csv.includes('Predicted_Human_Dose_QD_mg'));
  assert.ok(csv.includes('Therapeutic_Index_Fold'));
  assert.ok(csv.includes(`'=CMD()Aspirin`));
});

function collectKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...collectKeys(v as Record<string, unknown>, full));
    } else {
      keys.push(full);
    }
  }
  return keys.sort();
}

test('V111_COPY maintains exact nested key parity across zh, ja, and en locales', () => {
  const zhKeys = collectKeys(V111_COPY.zh as unknown as Record<string, unknown>);
  const jaKeys = collectKeys(V111_COPY.ja as unknown as Record<string, unknown>);
  const enKeys = collectKeys(V111_COPY.en as unknown as Record<string, unknown>);
  assert.deepEqual(jaKeys, zhKeys);
  assert.deepEqual(enKeys, zhKeys);
  assert.ok(zhKeys.length >= 65);
});
