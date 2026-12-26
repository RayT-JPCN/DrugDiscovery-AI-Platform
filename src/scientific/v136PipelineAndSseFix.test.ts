import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolvePipelinePromotionPayload,
  shouldCacheDeNovoSeedResult,
} from './pipelinePromotion';
import {
  runAutomatedDryLabAutopilot,
  targetCandidateToProteinTarget,
  validateDeNovoCandidates,
} from './discoveryEngine';
import {
  buildDeterministicEvolutionFallback,
  diagnoseLeadBottlenecks,
  evaluateEvolutionTrajectory,
} from './v114Engine';

function makeLpar1Dossier() {
  const target = targetCandidateToProteinTarget({
    targetId: 'custom-lpar1',
    symbol: 'LPAR1',
    name: 'Lysophosphatidic acid receptor 1',
    uniprotId: 'Q92633',
    pdbId: '4Z34',
    diseaseArea: '特发性肺纤维化 (IPF)',
    pathway: 'LPA-LPAR1-RhoA',
    druggabilityScore: 88,
    evidenceScore: 91,
    pocketType: 'Orthosteric',
    competitiveLandscape: 'Best-in-Class',
    rationale: 'LPAR1 antagonist for IPF.',
    bindingPocketNote: 'Arg124/Lys294 headgroup pocket',
    sequenceLength: 364,
    sequencePreview: 'MAAISTSIPVISQPQFTAMNEPQCFYNESIAFFY',
    pLddtScore: 91,
    sourceEvidence: 'Open Targets',
  });
  const cands = validateDeNovoCandidates([
    {
      name: 'WC-LPAR1-604',
      smiles: 'Cc1onc(-c2ccc(C(=O)NC(C)c3ccc(Cl)cc3)cc2)c1C(=O)O',
      designRationale: 'Baseline LPAR1 lead',
      mechanismHypothesis: 'Arg124 salt bridge',
      scaffoldClass: 'Isoxazole-Acid',
    },
  ]);
  return runAutomatedDryLabAutopilot(target, cands, 'oral_fic');
}

test('shouldCacheDeNovoSeedResult never poisons replay cache with timeout fallback templates when Gemini is configured', () => {
  assert.equal(
    shouldCacheDeNovoSeedResult({
      deterministicMode: true,
      sourceMode: 'live-db-deterministic',
      fallbackCount: 4,
      geminiConfigured: true,
    }),
    false,
    'Must NOT cache timeout/error fallback templates when Gemini is configured'
  );

  assert.equal(
    shouldCacheDeNovoSeedResult({
      deterministicMode: true,
      sourceMode: 'gemini-live',
      fallbackCount: 1,
      geminiConfigured: true,
    }),
    false,
    'Must NOT cache partial template-padded responses'
  );

  assert.equal(
    shouldCacheDeNovoSeedResult({
      deterministicMode: true,
      sourceMode: 'gemini-live',
      fallbackCount: 0,
      geminiConfigured: true,
    }),
    true,
    'Should cache pure live Gemini responses'
  );

  assert.equal(
    shouldCacheDeNovoSeedResult({
      deterministicMode: false,
      sourceMode: 'gemini-live',
      fallbackCount: 0,
      geminiConfigured: true,
    }),
    false,
    'Should respect deterministicMode=false'
  );

  assert.equal(
    shouldCacheDeNovoSeedResult({
      deterministicMode: true,
      sourceMode: 'live-db-deterministic',
      fallbackCount: 4,
      geminiConfigured: false,
    }),
    true,
    'Offline/no-API-key mode can still cache deterministic fallback consistently'
  );
});

test('resolvePipelinePromotionPayload promotes explicitly adopted or best evolved round (R2) with auto lineage note instead of R0 baseline', () => {
  const dossier = makeLpar1Dossier();
  const lead = dossier.lead;
  const bottlenecks = diagnoseLeadBottlenecks(lead, 'oral_fic');
  const fbRounds = buildDeterministicEvolutionFallback(
    lead.evaluation.name,
    lead.evaluation.smiles,
    bottlenecks,
    'zh'
  );
  const evolution = evaluateEvolutionTrajectory(dossier.target, lead, fbRounds, 'oral_fic');
  const r2 = evolution.rounds.find((r) => r.round === 2);
  assert.ok(r2, 'Evolution trajectory should include R2');

  // 1. Explicit adoption of R2 MUST promote R2 (not R0 baseline 604) with lineage in reviewNote
  const promotedR2 = resolvePipelinePromotionPayload({
    dossier,
    inspectedSummary: lead,
    diseaseQuery: 'IPF LPAR1',
    evolution,
    adoptedEvolution: { round: 2, name: r2.name, smiles: r2.smiles },
  });
  assert.equal(promotedR2.isEvolved, true);
  assert.equal(promotedR2.promotedRound, 2);
  assert.equal(promotedR2.smiles, r2.smiles);
  assert.notEqual(promotedR2.smiles, lead.evaluation.smiles);
  assert.match(promotedR2.moleculeName, /进化 R2/);
  assert.match(promotedR2.reviewNote, /多轮先导进化 R2/);
  assert.match(promotedR2.reviewNote, /WC-LPAR1-604/);

  // 2. Even without clicking Adopt, if evolution.bestSnapshot.round > 0, promote best evolved round automatically
  const syntheticBetterEvolution = {
    ...evolution,
    bestSnapshot: r2,
  };
  const promotedAutoBest = resolvePipelinePromotionPayload({
    dossier,
    inspectedSummary: lead,
    diseaseQuery: 'IPF LPAR1',
    evolution: syntheticBetterEvolution,
    adoptedEvolution: null,
  });
  assert.equal(promotedAutoBest.isEvolved, true);
  assert.equal(promotedAutoBest.promotedRound, 2);
  assert.equal(promotedAutoBest.smiles, r2.smiles);

  // 3. Explicit forceBaseline=true allows user to opt into promoting R0 baseline
  const promotedBaseline = resolvePipelinePromotionPayload({
    dossier,
    inspectedSummary: lead,
    diseaseQuery: 'IPF LPAR1',
    evolution: syntheticBetterEvolution,
    adoptedEvolution: { round: 2, name: r2.name, smiles: r2.smiles },
    forceBaseline: true,
  });
  assert.equal(promotedBaseline.isEvolved, false);
  assert.equal(promotedBaseline.promotedRound, 0);
  assert.equal(promotedBaseline.smiles, lead.evaluation.smiles);
});
