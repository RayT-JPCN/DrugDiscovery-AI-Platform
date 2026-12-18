import test from 'node:test';
import assert from 'node:assert/strict';
import { PROTEIN_TARGETS, DEFAULT_CANDIDATES_BY_TARGET, SCIENTIFIC_RAG_CORPUS } from './datasets';
import { evaluateAndRankCandidates } from './predictions';
import { runMolecularDocking } from './docking';
import {
  analyzeStereochemistry,
  simulateIndGlpToxAndGantt,
  graphToSmiles,
  mutateAtomInGraphToSmiles,
  extract3DPharmacophoreFeatures,
  computeDualLigandOverlayMetrics,
  generateCuratedVhtsLibrary,
  formatVhtsLibraryAsSmilesText,
  parseCustomVhtsText,
  runVirtualHtsFunnel,
  selectVhtsWorkspaceSyncHits,
} from './v117Engine';
import { analyzeMolecule } from './smiles';
import { V117_COPY } from '../i18n/v117Translations';

test('analyzeStereochemistry detects chiral centers on Dorzagliatin and racemization risk on thalidomide-like α-CH', () => {
  const dorz = analyzeStereochemistry(
    'CC(C)C[C@@H](C(=O)NC1=NN(C=C1)C[C@H](CO)O)N2CC(=CC2=O)OC3=CC=CC=C3Cl',
    'Dorzagliatin',
    PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-GCK')
  );
  assert.ok(dorz);
  assert.ok(dorz.specifiedChiralCenters >= 2, `Expected >=2 specified chiral centers, got ${dorz.specifiedChiralCenters}`);
  assert.ok(dorz.eudysmicRatioFold >= 10);
  assert.equal(dorz.chiralSwitchStrategies.length, 3);

  // Thalidomide has an acidic α-CH flanked by carbonyl + heteroatom -> HIGH racemization risk
  const thal = analyzeStereochemistry(
    'O=C1CCC(N2C(=O)c3ccccc3C2=O)C(=O)N1',
    'Thalidomide'
  );
  assert.ok(thal);
  assert.equal(thal.inVivoRacemizationRisk, 'HIGH');
  assert.ok(thal.racemizationDrivers.length >= 1);

  // Achiral benzene derivative -> 0 stereocenters
  const aspirin = analyzeStereochemistry('CC(=O)OC1=CC=CC=C1C(=O)O', 'Aspirin');
  assert.ok(aspirin);
  assert.equal(aspirin.totalStereocenters, 0);
  assert.equal(aspirin.eudysmicRatioFold, 1.0);
});

test('simulateIndGlpToxAndGantt computes 28-day NOAELs, organ hazards, and critical-path Gantt schedule', () => {
  const gck = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-GCK')!;
  const { evaluations } = evaluateAndRankCandidates(
    DEFAULT_CANDIDATES_BY_TARGET[gck.targetId],
    gck,
    SCIENTIFIC_RAG_CORPUS
  );
  const report = simulateIndGlpToxAndGantt(evaluations[0], gck);

  assert.ok(report.rat28dNoaelMgKg >= 10);
  assert.ok(report.nonRodent28dNoaelMgKg >= 5);
  assert.ok(report.hedSafetyMarginFold > 0);
  assert.equal(report.organHazards.length, 5);
  assert.equal(report.ganttTasks.length, 7);
  assert.ok(report.totalTimelineMonths >= 12 && report.totalTimelineMonths <= 20);
  assert.ok(report.totalBudgetUsdK >= 2000);
});

test('graphToSmiles and mutateAtomInGraphToSmiles mutate atoms cleanly into valid canonical SMILES', () => {
  const aspirin = 'CC(=O)OC1=CC=CC=C1C(=O)O';
  const parsed = analyzeMolecule(aspirin);
  assert.equal(parsed.success, true);
  if (!parsed.success) return;

  const roundTrip = graphToSmiles(parsed.graph);
  const reparsed = analyzeMolecule(roundTrip);
  assert.equal(reparsed.success, true, `Round-trip SMILES failed: ${roundTrip}`);

  // Find an aromatic CH carbon (degree 2) and attach -F or swap to N
  const aromC = parsed.graph.atoms.find((a) => a.element === 'C' && a.aromatic && a.degree === 2);
  assert.ok(aromC, 'Expected an unsubstituted aromatic carbon on Aspirin');

  const attached = mutateAtomInGraphToSmiles(aspirin, aromC.id, { kind: 'attach', group: 'F' });
  assert.equal(attached.success, true, attached.error);
  assert.ok(attached.nextSmiles && attached.nextSmiles.includes('F'));

  const swapped = mutateAtomInGraphToSmiles(aspirin, aromC.id, { kind: 'replace', element: 'N' });
  assert.equal(swapped.success, true, swapped.error);
  assert.ok(swapped.nextSmiles && /n|N/.test(swapped.nextSmiles));
});

test('extract3DPharmacophoreFeatures and computeDualLigandOverlayMetrics produce finite alignment metrics', () => {
  const gck = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-GCK')!;
  const { evaluations } = evaluateAndRankCandidates(
    DEFAULT_CANDIDATES_BY_TARGET[gck.targetId],
    gck,
    SCIENTIFIC_RAG_CORPUS
  );
  const dock1 = runMolecularDocking(evaluations[0], gck);
  const dock2 = runMolecularDocking(evaluations[1], gck);

  const feats = extract3DPharmacophoreFeatures(dock1, dock1.poses[0].offset);
  assert.ok(feats.length >= 2);

  const metrics = computeDualLigandOverlayMetrics(dock1, dock2, evaluations[0].smiles, evaluations[1].smiles);
  assert.ok(metrics.alignedRmsdAngstrom > 0 && metrics.alignedRmsdAngstrom < 5);
  assert.ok(metrics.pharmacophoreMatchPct >= 0 && metrics.pharmacophoreMatchPct <= 100);
  assert.ok(metrics.shapeOverlapPct >= 20 && metrics.shapeOverlapPct <= 100);
});

test('runVirtualHtsFunnel filters 120 curated compounds monotonically across 5 stages and clusters chemical space', () => {
  const egfr = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-EGFR')!;
  const lib = generateCuratedVhtsLibrary(120);
  assert.equal(lib.length, 120);

  const result = runVirtualHtsFunnel(lib, egfr);
  assert.equal(result.totalInputCount, 120);
  assert.equal(result.funnelStages.length, 5);

  // Funnel stages must be monotonically non-increasing
  for (let i = 1; i < result.funnelStages.length; i++) {
    assert.ok(
      result.funnelStages[i].remainingCount <= result.funnelStages[i - 1].remainingCount,
      `Stage ${i + 1} (${result.funnelStages[i].remainingCount}) exceeded Stage ${i} (${result.funnelStages[i - 1].remainingCount})`
    );
  }
  assert.ok(result.topClusterHits.length >= 3);
  assert.ok(result.clusterCount >= 2);

  // Custom library parser handles mixed CSV formats & skips header row
  const custom = parseCustomVhtsText(
    'smiles,name\nCC(=O)OC1=CC=CC=C1C(=O)O,Aspirin Demo\nCaffeine,Cn1cnc2c1c(=O)n(C)c(=O)n2C'
  );
  assert.equal(custom.length, 2);
  assert.equal(custom[0].name, 'Aspirin Demo');
});

test('300-SMILES custom vHTS screening responds to protein target and selects deduplicated workspace sync hits', () => {
  const gck = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-GCK')!;
  const egfr = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-EGFR')!;

  const lib300 = generateCuratedVhtsLibrary(300);
  assert.equal(lib300.length, 300);

  const text300 = `smiles,name\n${formatVhtsLibraryAsSmilesText(lib300)}`;
  const parsed300 = parseCustomVhtsText(text300);
  assert.equal(parsed300.length, 300);

  const resGck = runVirtualHtsFunnel(parsed300, gck);
  const resEgfr = runVirtualHtsFunnel(parsed300, egfr);
  assert.equal(resGck.totalInputCount, 300);
  assert.equal(resGck.targetSymbol, gck.symbol);
  assert.equal(resEgfr.targetSymbol, egfr.symbol);

  // Target-specific MoA calibration must change screening scores between GCK and EGFR
  const avgGck =
    resGck.points.reduce((s, p) => s + p.mpoScore, 0) / Math.max(1, resGck.points.length);
  const avgEgfr =
    resEgfr.points.reduce((s, p) => s + p.mpoScore, 0) / Math.max(1, resEgfr.points.length);
  assert.notEqual(
    Number(avgGck.toFixed(2)),
    Number(avgEgfr.toFixed(2)),
    'Expected GCK and EGFR vHTS MPO scoring to differ'
  );

  const synced12 = selectVhtsWorkspaceSyncHits(resGck, 12);
  assert.equal(synced12.length, 12);
  assert.equal(new Set(synced12.map((c) => c.smiles)).size, 12);

  // Even under impossible strict thresholds (0 passing), fallback still returns valid highest-MPO hits
  const strictRes = runVirtualHtsFunnel(parsed300.slice(0, 10), gck, { minMpoScore: 999 });
  assert.equal(strictRes.passedCount, 0);
  const fallbackHits = selectVhtsWorkspaceSyncHits(strictRes, 5);
  assert.equal(fallbackHits.length, 5);
});

test('V117_COPY has exact nested key parity across zh, ja, and en', () => {
  const flattenKeys = (obj: Record<string, unknown>, prefix = ''): string[] =>
    Object.entries(obj)
      .flatMap(([k, v]) =>
        v && typeof v === 'object' && !Array.isArray(v)
          ? flattenKeys(v as Record<string, unknown>, `${prefix}${k}.`)
          : [`${prefix}${k}`]
      )
      .sort();

  const zhKeys = flattenKeys(V117_COPY.zh as unknown as Record<string, unknown>);
  const jaKeys = flattenKeys(V117_COPY.ja as unknown as Record<string, unknown>);
  const enKeys = flattenKeys(V117_COPY.en as unknown as Record<string, unknown>);

  assert.deepEqual(jaKeys, zhKeys);
  assert.deepEqual(enKeys, zhKeys);
});
