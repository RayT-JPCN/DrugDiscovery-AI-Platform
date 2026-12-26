import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CANDIDATES_BY_TARGET, PROTEIN_TARGETS, SCIENTIFIC_RAG_CORPUS } from './datasets';
import { evaluateAndRankCandidates, retrieveScientificEvidence } from './predictions';
import { parseDeterministicCopilotIntent } from './medchemCopilotEngine';
import type { ResearchProjectRun } from './types';

function makeGckRun(): ResearchProjectRun {
  const target = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-GCK')!;
  const candidates = DEFAULT_CANDIDATES_BY_TARGET['TARGET-GCK'];
  const batch = evaluateAndRankCandidates(candidates, target, SCIENTIFIC_RAG_CORPUS);
  const docs = retrieveScientificEvidence(SCIENTIFIC_RAG_CORPUS, {
    targetId: target.targetId,
    moleculeNames: candidates.map((c) => c.name),
  });
  return {
    researchId: 'RES-TEST-COPILOT',
    createdAt: new Date().toISOString(),
    target,
    tasks: {
      molecularProperties: true,
      esolSolubility: true,
      tox21Screening: true,
      admetPrediction: true,
      literatureReview: true,
      candidatePrioritization: true,
    },
    evaluations: batch.evaluations,
    retrievedDocuments: docs,
    agentLogs: [],
    aiReport: null,
  };
}

test('parseDeterministicCopilotIntent extracts multi-axis filter and compare actions from Chinese command', () => {
  const run = makeGckRun();
  const res = parseDeterministicCopilotIntent(
    '筛出 LogS > -5 且 Tox21 < 25% 且低糖安全的分子，并对前 2 名做横向雷达对比',
    run,
    PROTEIN_TARGETS,
    'zh'
  );

  const filterAction = res.actions.find((a) => a.type === 'apply_filter');
  const compareAction = res.actions.find((a) => a.type === 'open_compare');
  assert.ok(filterAction && filterAction.type === 'apply_filter');
  assert.equal(filterAction.criteria.minLogS, -5);
  assert.equal(filterAction.criteria.maxToxPct, 25);
  assert.equal(filterAction.criteria.minMoaScore, 65);
  assert.ok(compareAction && compareAction.type === 'open_compare');
  assert.equal(compareAction.moleculeIds?.length, 2);
  assert.ok(res.citedMolecules.length >= 2);
});

test('parseDeterministicCopilotIntent supports target switch, 3D docking, Pareto, and Boardroom intents', () => {
  const run = makeGckRun();
  const res = parseDeterministicCopilotIntent(
    '切换到 EGFR 靶点，查看帕累托前沿 MMP，并打开 3D 对接与立项 PPT',
    run,
    PROTEIN_TARGETS,
    'zh'
  );

  assert.ok(res.actions.some((a) => a.type === 'switch_target' && a.targetSymbol === 'EGFR'));
  assert.ok(res.actions.some((a) => a.type === 'open_pareto'));
  assert.ok(res.actions.some((a) => a.type === 'open_docking'));
  assert.ok(res.actions.some((a) => a.type === 'open_boardroom'));
});

test('parseDeterministicCopilotIntent runs cross-target mechanism endpoint consistency audit', () => {
  const run = makeGckRun();
  const res = parseDeterministicCopilotIntent(
    '执行跨方向机制终点一致性校验',
    run,
    PROTEIN_TARGETS,
    'zh'
  );

  assert.ok(res.consistencyAudit);
  assert.ok(res.consistencyAudit?.targetSymbol.includes('GCK'));
  assert.ok((res.consistencyAudit?.findings.length ?? 0) >= 3);
  assert.ok(res.reply.includes('跨方向机制终点一致性校验'));
  assert.ok(res.actions.some((a) => a.type === 'open_compare'));
});

