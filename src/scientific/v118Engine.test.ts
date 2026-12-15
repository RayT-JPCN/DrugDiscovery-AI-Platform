import test from 'node:test';
import assert from 'node:assert/strict';
import { PROTEIN_TARGETS, SCIENTIFIC_RAG_CORPUS } from './datasets';
import { evaluateAndRankCandidates } from './predictions';
import { runMolecularDocking } from './docking';
import {
  buildExecutiveBriefingDeck,
  detectNativeWarhead,
  evaluateCovalentWarheadKinetics,
  evaluateOnTargetSafetyProfile,
  exportExecutiveBriefingMarkdown,
  simulateMdTrajectory100Ns,
  swapWarheadInSmiles,
} from './v118Engine';
import { V118_COPY } from '../i18n/v118Translations';

const egfrTarget = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-EGFR')!;
const gckTarget = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-GCK')!;
const osimertinibSmiles = 'COc1cc(N(C)CCN(C)C)c(NC(=O)C=C)cc1Nc2nccc(n2)c3cn(C)c4ccccc34';

test('evaluateCovalentWarheadKinetics detects acrylamide on Osimertinib and swaps to cyanoacrylamide', () => {
  assert.equal(detectNativeWarhead(osimertinibSmiles), 'acrylamide');
  const rep = evaluateCovalentWarheadKinetics(osimertinibSmiles, 'Osimertinib', egfrTarget);
  assert.equal(rep.warheadComparisons.length, 6);
  assert.equal(rep.occupancyCurve.length, 10);
  assert.ok(rep.kInactOverKiM1s1 > 10000);
  assert.ok(rep.gshHalfLifeMin > 100);

  const swapped = swapWarheadInSmiles(osimertinibSmiles, 'cyanoacrylamide');
  assert.ok(swapped.includes('C#N'), 'Swapped cyanoacrylamide should contain nitrile motif');
});

test('evaluateOnTargetSafetyProfile differentiates EGFR skin/GI risk vs GCK pancreatic hypoglycemia', () => {
  const egfrSafety = evaluateOnTargetSafetyProfile(egfrTarget);
  assert.equal(egfrSafety.overallOnTargetRisk, 'HIGH');
  assert.equal(egfrSafety.organExpression.length, 8);
  assert.ok(egfrSafety.pliScore > 0.9);

  const gckSafety = evaluateOnTargetSafetyProfile(gckTarget);
  assert.equal(gckSafety.overallOnTargetRisk, 'MODERATE');
  assert.ok(gckSafety.mechanismLiabilities.some((m) => /hypoglycemia/i.test(m.adverseEvent)));
});

test('simulateMdTrajectory100Ns generates 21 frames (0-100 ns) with finite RMSD, MM-GBSA, and residue occupancy', () => {
  const ranked = evaluateAndRankCandidates(
    [{ id: 'osim', name: 'Osimertinib', smiles: osimertinibSmiles }],
    egfrTarget,
    SCIENTIFIC_RAG_CORPUS
  );
  const ev = ranked.evaluations[0];
  const docking = runMolecularDocking(ev, egfrTarget);
  const md = simulateMdTrajectory100Ns(docking, ev, egfrTarget);

  assert.equal(md.frames.length, 21);
  assert.equal(md.frames[0].timeNs, 0);
  assert.equal(md.frames[20].timeNs, 100);
  assert.ok(md.meanRmsdA > 0 && md.meanRmsdA < 5);
  assert.ok(md.meanMmGbsaKcal < 0);
  assert.ok(md.residueContacts.length > 0);
});

test('buildExecutiveBriefingDeck aggregates all 6 slides and exports clean Markdown', () => {
  const ranked = evaluateAndRankCandidates(
    [{ id: 'osim', name: 'Osimertinib', smiles: osimertinibSmiles }],
    egfrTarget,
    SCIENTIFIC_RAG_CORPUS
  );
  const deck = buildExecutiveBriefingDeck({
    evaluation: ranked.evaluations[0],
    target: egfrTarget,
    totalCandidates: 4,
  });

  assert.equal(deck.targetSymbol, 'EGFR');
  assert.ok(deck.indTimelineMonths >= 12);
  assert.ok(deck.indBudgetUsdK > 1000);
  assert.ok(deck.keyStrengths.length >= 3);
  const md = exportExecutiveBriefingMarkdown(deck);
  assert.ok(md.includes('Slide 1'));
  assert.ok(md.includes('Slide 6'));
  assert.ok(/Platform v1\.1[89]\.0/.test(md));
});

test('V118_COPY has exact nested key parity across zh, ja, and en', () => {
  const collectKeys = (obj: unknown, prefix = ''): string[] => {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return [prefix];
    return Object.entries(obj as Record<string, unknown>)
      .flatMap(([k, v]) => collectKeys(v, prefix ? `${prefix}.${k}` : k))
      .sort();
  };
  const zhKeys = collectKeys(V118_COPY.zh);
  const jaKeys = collectKeys(V118_COPY.ja);
  const enKeys = collectKeys(V118_COPY.en);
  assert.deepEqual(jaKeys, zhKeys);
  assert.deepEqual(enKeys, zhKeys);
});
