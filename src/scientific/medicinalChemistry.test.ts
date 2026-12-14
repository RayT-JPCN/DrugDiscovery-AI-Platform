import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CANDIDATES_BY_TARGET,
  PROTEIN_TARGETS,
  SCIENTIFIC_RAG_CORPUS,
} from './datasets';
import { evaluateAndRankCandidates } from './predictions';
import { runMolecularDocking } from './docking';
import { simulateOralPkPd } from './dmtaEngine';
import {
  MPO_PRESETS,
  analyzeCypSoftSpots,
  applyMpoScoring,
  buildInteractionDiagram2D,
  computeMmpActivityCliffs,
  exportInteractionDiagramSvg,
} from './medicinalChemistry';
import { V18_TRANSLATIONS } from '../i18n/v18Translations';

const egfrTarget = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-EGFR')!;
const gckTarget = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-GCK')!;
const egfrEvals = evaluateAndRankCandidates(
  DEFAULT_CANDIDATES_BY_TARGET['TARGET-EGFR'],
  egfrTarget,
  SCIENTIFIC_RAG_CORPUS
).evaluations;

test('applyMpoScoring re-ranks candidates deterministically across Oral, CNS, and Covalent presets', () => {
  const oral = applyMpoScoring(egfrEvals, egfrTarget, MPO_PRESETS.oral_peripheral);
  const covalent = applyMpoScoring(egfrEvals, egfrTarget, MPO_PRESETS.covalent_kinase);
  const cns = applyMpoScoring(egfrEvals, egfrTarget, MPO_PRESETS.cns_penetrant);

  assert.equal(oral.reRankedEvaluations.length, egfrEvals.length);
  assert.equal(covalent.reRankedEvaluations[0].rank, 1);
  assert.ok(cns.details.every((d) => Number.isFinite(d.mpoScore) && d.mpoScore >= 5 && d.mpoScore <= 99.5));
  // Covalent preset should grant positive covalent adjustment on Osimertinib
  const osiCov = covalent.details.find((d) => d.evaluation.name.includes('Osimertinib'));
  assert.ok(osiCov && osiCov.covalentAdjustment > 0, 'Covalent preset should tolerate Michael warhead on Osimertinib');
});

test('computeMmpActivityCliffs computes symmetric pair deltas, SALI index, and classifies SAR pairs', () => {
  const mmp = computeMmpActivityCliffs(egfrEvals, egfrTarget);
  assert.ok(mmp.pairs.length >= 3, 'Expected at least 3 matched molecular pairs');
  assert.ok(mmp.maxSali > 0 && Number.isFinite(mmp.maxSali));
  assert.ok(mmp.topCliffPair !== null);
  for (const p of mmp.pairs) {
    assert.ok(p.tanimoto >= 0 && p.tanimoto <= 1);
    assert.ok(Number.isFinite(p.saliIndex) && p.saliIndex >= 0);
  }
});

test('analyzeCypSoftSpots detects N-dealkylation / O-demethylation soft-spots and proposes valid blocked analogs', () => {
  const osiSmiles = DEFAULT_CANDIDATES_BY_TARGET['TARGET-EGFR'].find((c) =>
    c.name.includes('Osimertinib')
  )!.smiles;
  const profile = analyzeCypSoftSpots(osiSmiles);
  assert.ok(profile !== null);
  assert.ok(profile.softSpotCount >= 1, 'Osimertinib should have at least 1 CYP soft-spot');
  const withAnalog = profile.sites.find((s) => s.blockedAnalogSmiles !== null);
  assert.ok(withAnalog, 'At least one CYP soft-spot should produce a validated blocked analog SMILES');
});

test('buildInteractionDiagram2D & exportInteractionDiagramSvg generate valid 2D PoseView layout and SVG', () => {
  const gckEvals = evaluateAndRankCandidates(
    DEFAULT_CANDIDATES_BY_TARGET['TARGET-GCK'],
    gckTarget,
    SCIENTIFIC_RAG_CORPUS
  ).evaluations;
  const dock = runMolecularDocking(gckEvals[0], gckTarget);
  const diagram = buildInteractionDiagram2D(dock);
  assert.equal(diagram.atoms.length, dock.atoms3D.length);
  assert.equal(diagram.residues.length, dock.residues.length);
  const svg = exportInteractionDiagramSvg(diagram, `${gckTarget.symbol} + ${gckEvals[0].name}`);
  assert.ok(svg.startsWith('<svg') && svg.endsWith('</svg>'));
  assert.ok(svg.includes(dock.residues[0].label));
});

test('simulateOralPkPd honors experimental wet-lab Ki override and sets isWetLabCalibrated', () => {
  const base = simulateOralPkPd(egfrEvals[0], egfrTarget, 50, 'QD');
  const cal = simulateOralPkPd(egfrEvals[0], egfrTarget, 50, 'QD', {
    moleculeId: egfrEvals[0].moleculeId,
    measuredKiNm: 5,
    measuredLogS: -3.2,
    measuredToxPct: 12,
  });
  assert.equal(base.isWetLabCalibrated, false);
  assert.equal(cal.isWetLabCalibrated, true);
  assert.equal(cal.estimatedKiNm, 5);
  assert.ok(cal.meanTargetOccupancyPct >= base.meanTargetOccupancyPct);
});

function collectKeyPaths(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...collectKeyPaths(v as Record<string, unknown>, path));
    } else {
      keys.push(path);
    }
  }
  return keys.sort();
}

test('V18_TRANSLATIONS have exact nested key parity across zh, ja, and en', () => {
  const zhKeys = collectKeyPaths(V18_TRANSLATIONS.zh as unknown as Record<string, unknown>);
  const jaKeys = collectKeyPaths(V18_TRANSLATIONS.ja as unknown as Record<string, unknown>);
  const enKeys = collectKeyPaths(V18_TRANSLATIONS.en as unknown as Record<string, unknown>);
  assert.deepEqual(jaKeys, zhKeys);
  assert.deepEqual(enKeys, zhKeys);
});
