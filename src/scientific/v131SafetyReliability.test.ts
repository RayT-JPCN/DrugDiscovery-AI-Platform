import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFallbackDeNovoForTarget,
  buildDeterministicRescoreCandidates,
  computeSafetyStarRating,
  rankDryLabSummaries,
  validateDeNovoCandidates,
  runAutomatedDryLabAutopilot,
  CURATED_DISEASE_PRESETS,
  targetCandidateToProteinTarget,
  type DryLabCandidateSummary,
  type OffTargetSafetyPanelResult,
} from './discoveryEngine';

describe('v1.31.0 — Target-Specific Fallback De Novo & Safety-First Ranking', () => {
  it('produces 100% valid, target-distinct SMILES for NLRP3 vs RIPK1 vs LRRK2 (zero overlap)', () => {
    const nlrp3 = validateDeNovoCandidates(buildFallbackDeNovoForTarget('NLRP3', 'cns_bic'));
    const ripk1 = validateDeNovoCandidates(buildFallbackDeNovoForTarget('RIPK1', 'cns_bic'));
    const lrrk2 = validateDeNovoCandidates(buildFallbackDeNovoForTarget('LRRK2', 'cns_bic'));

    assert.equal(nlrp3.length, 4, 'NLRP3 should produce 4 valid fallback candidates');
    assert.equal(ripk1.length, 4, 'RIPK1 should produce 4 valid fallback candidates');
    assert.equal(lrrk2.length, 4, 'LRRK2 should produce 4 valid fallback candidates');

    const nlrp3Set = new Set(nlrp3.map((c) => c.canonicalSmiles));
    const ripk1Set = new Set(ripk1.map((c) => c.canonicalSmiles));
    const lrrk2Set = new Set(lrrk2.map((c) => c.canonicalSmiles));

    for (const s of ripk1Set) {
      assert.equal(nlrp3Set.has(s), false, `RIPK1 SMILES ${s} must not duplicate NLRP3`);
    }
    for (const s of lrrk2Set) {
      assert.equal(nlrp3Set.has(s), false, `LRRK2 SMILES ${s} must not duplicate NLRP3`);
      assert.equal(ripk1Set.has(s), false, `LRRK2 SMILES ${s} must not duplicate RIPK1`);
    }

    // All fallback candidates must explicitly stamp isFallbackTemplate = true
    assert.ok(ripk1.every((c) => c.isFallbackTemplate === true && c.generationSource === 'template-fallback'));
  });

  it('produces 4 valid distinct fallback molecules for every preset target & arbitrary custom targets', () => {
    const presetTargets = [
      'WEE1', 'PKMYT1', 'ATR', 'PRMT5',
      'NLRP3', 'RIPK1', 'LRRK2',
      'TNIK', 'LPAR1', 'PDE4B',
      'SOS1', 'PTPN11', 'TEAD1',
      'GSK3B', 'IRAK4', 'GCK',
    ];
    const seenPerTarget = new Map<string, Set<string>>();

    for (const sym of presetTargets) {
      const validated = validateDeNovoCandidates(buildFallbackDeNovoForTarget(sym, 'oral_fic'));
      assert.equal(validated.length, 4, `Target ${sym} must yield 4 chemically valid fallback molecules`);
      assert.ok(validated.every((c) => c.isFallbackTemplate), `Target ${sym} must flag isFallbackTemplate`);
      seenPerTarget.set(sym, new Set(validated.map((c) => c.canonicalSmiles)));
    }

    // Ensure no two preset targets share identical full SMILES sets
    for (let i = 0; i < presetTargets.length; i += 1) {
      for (let j = i + 1; j < presetTargets.length; j += 1) {
        const setA = seenPerTarget.get(presetTargets[i])!;
        const setB = seenPerTarget.get(presetTargets[j])!;
        let identicalCount = 0;
        for (const s of setA) {
          if (setB.has(s)) identicalCount += 1;
        }
        assert.ok(
          identicalCount < 2,
          `${presetTargets[i]} and ${presetTargets[j]} shared ${identicalCount} fallback SMILES`
        );
      }
    }

    // Arbitrary custom targets (e.g., TYK2 vs SYK) must also generate distinct SMILES sets
    const tyk2 = validateDeNovoCandidates(buildFallbackDeNovoForTarget('TYK2', 'selective_kinase'));
    const syk = validateDeNovoCandidates(buildFallbackDeNovoForTarget('SYK', 'selective_kinase'));
    assert.equal(tyk2.length, 4);
    assert.equal(syk.length, 4);
    const tyk2Key = tyk2.map((c) => c.canonicalSmiles).sort().join('|');
    const sykKey = syk.map((c) => c.canonicalSmiles).sort().join('|');
    assert.notEqual(tyk2Key, sykKey, 'Arbitrary custom targets TYK2 and SYK must not produce identical SMILES sets');
  });

  it('computes SafetyScreen-8 star ratings and flags >=4/8 ALERT leads', () => {
    const dirtyPanel: OffTargetSafetyPanelResult = {
      hits: [],
      cleanTargetsCount: 2, // 6/8 ALERT
      highRiskCount: 2,
      panelVerdict: 'ALERT',
    };
    const cleanPanel: OffTargetSafetyPanelResult = {
      hits: [],
      cleanTargetsCount: 7, // 1/8 ALERT
      highRiskCount: 0,
      panelVerdict: 'PASS',
    };

    const dirtyRating = computeSafetyStarRating(dirtyPanel);
    const cleanRating = computeSafetyStarRating(cleanPanel);

    assert.equal(dirtyRating.alertCount, 6);
    assert.equal(dirtyRating.stars, 1);
    assert.equal(dirtyRating.highAlertWarning, true);

    assert.equal(cleanRating.alertCount, 1);
    assert.equal(cleanRating.stars, 4);
    assert.equal(cleanRating.highAlertWarning, false);
  });

  it('promotes cleaner candidate over 6/8 ALERT lead in safety_first ranking mode', () => {
    const target = targetCandidateToProteinTarget(CURATED_DISEASE_PRESETS[0].targets[0]);
    const cands = validateDeNovoCandidates(buildFallbackDeNovoForTarget('WEE1', 'selective_kinase'));
    const dossier = runAutomatedDryLabAutopilot(target, cands, 'selective_kinase');

    // Construct a controlled pair mirroring real test: #1 has raw MPO 74 with 6/8 ALERT; #2 has raw MPO 69 with 1/8 ALERT
    const baseA = dossier.rankedCandidates[0];
    const baseB = dossier.rankedCandidates[1];

    const dirtyHighMpo: DryLabCandidateSummary = {
      ...baseA,
      evaluation: { ...baseA.evaluation, name: 'HighMPO-Dirty', compositeScore: 74 },
      offTarget: { ...baseA.offTarget, cleanTargetsCount: 2, highRiskCount: 2, panelVerdict: 'ALERT' },
      safetyStarRating: computeSafetyStarRating({
        ...baseA.offTarget,
        cleanTargetsCount: 2,
        highRiskCount: 2,
        panelVerdict: 'ALERT',
      }),
    };

    const cleanLowerMpo: DryLabCandidateSummary = {
      ...baseB,
      evaluation: { ...baseB.evaluation, name: 'Clean-Clinical', compositeScore: 69 },
      offTarget: { ...baseB.offTarget, cleanTargetsCount: 7, highRiskCount: 0, panelVerdict: 'PASS' },
      safetyStarRating: computeSafetyStarRating({
        ...baseB.offTarget,
        cleanTargetsCount: 7,
        highRiskCount: 0,
        panelVerdict: 'PASS',
      }),
    };

    const safetyRanked = rankDryLabSummaries([dirtyHighMpo, cleanLowerMpo], 'safety_first');
    assert.equal(safetyRanked[0].evaluation.name, 'Clean-Clinical');
    assert.equal(dossier.hasFallbackTemplates, true);
    assert.equal(dossier.generationSource, 'template-fallback');
  });

  it('builds deterministic rescore candidates from user-supplied SMILES without fallback flags', () => {
    const raw = [
      'CMPD-A, Cc1cc(C(=O)NC2Cc3ccc(F)cc3OCC2=O)no1',
      'CMPD-B, Fc1ccc(CC(=O)N2CCc3cc(c4nnc(C)o4)ccc32)cc1',
    ].join('\n');

    const rescoreCands = buildDeterministicRescoreCandidates('RIPK1', raw, 'cns_bic');
    assert.equal(rescoreCands.length, 2);
    assert.equal(rescoreCands[0].name, 'CMPD-A');
    assert.equal(rescoreCands[0].isFallbackTemplate, false);
    assert.equal(rescoreCands[0].generationSource, 'deterministic-rescore');

    const target = targetCandidateToProteinTarget(CURATED_DISEASE_PRESETS[1].targets[1]);
    const dossier = runAutomatedDryLabAutopilot(target, rescoreCands, 'cns_bic');
    assert.equal(dossier.hasFallbackTemplates, false);
    assert.equal(dossier.generationSource, 'deterministic-rescore');
  });
});
