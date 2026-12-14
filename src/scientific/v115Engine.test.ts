import test from 'node:test';
import assert from 'node:assert/strict';
import { PROTEIN_TARGETS } from './datasets';
import { evaluateAndRankCandidates } from './predictions';
import {
  applySarTransformAndCompare,
  buildSeedPipelineCandidates,
  evaluateBcsAndFormulation,
  evaluateResistanceAndParalogProfile,
  PIPELINE_LIMITS,
  sanitizePipelinePayload,
  SAR_RGROUP_TRANSFORMS,
} from './v115Engine';
import { V115_COPY } from '../i18n/v115Translations';

const egfrTarget = PROTEIN_TARGETS.find((t) => t.symbol.includes('EGFR')) ?? PROTEIN_TARGETS[0];
const gckTarget = PROTEIN_TARGETS.find((t) => t.symbol.includes('GCK')) ?? PROTEIN_TARGETS[0];

const osimertinibSmiles = 'COc1cc(N(C)CCN(C)C)c(NC(=O)C=C)cc1Nc2nccc(n2)c3cn(C)c4ccccc34';
const aspirinSmiles = 'CC(=O)Oc1ccccc1C(=O)O';

test('applySarTransformAndCompare produces valid chemically distinct analogs and finite KPI deltas', () => {
  assert.equal(SAR_RGROUP_TRANSFORMS.length, 8);
  for (const tf of SAR_RGROUP_TRANSFORMS) {
    const res = applySarTransformAndCompare(
      'COc1ccc(Nc2ncnc3ccccc23)cc1',
      'EGFR-Hit-01',
      tf.id,
      egfrTarget
    );
    assert.ok(res, `Expected non-null comparison for ${tf.id}`);
    assert.notEqual(res.modified.smiles, res.parent.smiles, `Transform ${tf.id} must alter SMILES`);
    assert.ok(Number.isFinite(res.deltaMpo));
    assert.ok(Number.isFinite(res.deltaHergIc50uM));
    assert.ok(Number.isFinite(res.deltaFihDoseMg));
    assert.ok(res.tanimotoToParent >= 0 && res.tanimotoToParent <= 1);
  }
});

test('evaluateResistanceAndParalogProfile flags C797S high shift for covalent EGFR inhibitor vs paralog windows', () => {
  const { evaluations } = evaluateAndRankCandidates(
    [{ id: 'OSI', name: 'Osimertinib', smiles: osimertinibSmiles }],
    egfrTarget,
    []
  );
  const report = evaluateResistanceAndParalogProfile(evaluations[0], egfrTarget);
  assert.equal(report.mutations.length, 3);
  assert.equal(report.paralogs.length, 3);
  const c797s = report.mutations.find((m) => m.mutationCode === 'C797S');
  assert.ok(c797s, 'EGFR target should include C797S mutation');
  assert.ok(c797s.ic50FoldShift > 10, `Expected high C797S shift for covalent warhead, got ${c797s.ic50FoldShift}`);
  assert.ok(report.resistanceResilienceScore >= 18 && report.resistanceResilienceScore <= 96);
  assert.ok(report.topRescueDirective.length > 10);
});

test('evaluateBcsAndFormulation differentiates BCS I soluble acid vs BCS II/IV lipophilic drug with FaSSIF/FeSSIF curves', () => {
  const { evaluations: aspEvals } = evaluateAndRankCandidates(
    [{ id: 'ASP', name: 'Aspirin', smiles: aspirinSmiles }],
    gckTarget,
    []
  );
  const { evaluations: osiEvals } = evaluateAndRankCandidates(
    [{ id: 'OSI', name: 'Osimertinib', smiles: osimertinibSmiles }],
    egfrTarget,
    []
  );

  const aspBcs = evaluateBcsAndFormulation(aspEvals[0], gckTarget);
  const osiBcs = evaluateBcsAndFormulation(osiEvals[0], egfrTarget);

  assert.equal(aspBcs.dissolutionCurve.length, 7);
  assert.ok(aspBcs.dissolutionCurve[6].fessifPct >= aspBcs.dissolutionCurve[6].fassifPct);
  assert.ok(osiBcs.doseNumberDo > aspBcs.doseNumberDo, 'Lipophilic TKI should have higher Dose Number than Aspirin');
  assert.ok(osiBcs.formulatedOralFPct > osiBcs.baselineOralFPct, 'Enabling formulation must uplift oral F%');
  assert.ok(osiBcs.saltOptions.length >= 2);
});

test('sanitizePipelinePayload enforces blueprint maxLength and enum bounds', () => {
  const clean = sanitizePipelinePayload({
    programName: 'P'.repeat(250),
    targetSymbol: 'EGFR'.repeat(20),
    moleculeName: 'M'.repeat(250),
    smiles: 'C'.repeat(600),
    stage: 'INVALID' as unknown as 'HIT',
    decision: 'BAD' as unknown as 'GO',
    mpoScore: 999,
    fihDoseMg: -5,
    logD74: 99,
    bcsClass: 'BCS IIa',
    reviewNote: 'N'.repeat(1000),
  });

  assert.equal(clean.programName.length, PIPELINE_LIMITS.programNameMax);
  assert.equal(clean.targetSymbol.length, PIPELINE_LIMITS.targetSymbolMax);
  assert.equal(clean.moleculeName.length, PIPELINE_LIMITS.moleculeNameMax);
  assert.equal(clean.smiles.length, PIPELINE_LIMITS.smilesMax);
  assert.equal(clean.reviewNote.length, PIPELINE_LIMITS.reviewNoteMax);
  assert.equal(clean.stage, 'HIT');
  assert.equal(clean.decision, 'PENDING');
  assert.equal(clean.mpoScore, 100);
  assert.equal(clean.fihDoseMg, 0.1);

  const seeds = buildSeedPipelineCandidates();
  assert.equal(seeds.length, 3);
});

test('V115_COPY has exact nested key parity across zh, ja, and en', () => {
  const zhSections = Object.keys(V115_COPY.zh).sort();
  assert.deepEqual(Object.keys(V115_COPY.ja).sort(), zhSections);
  assert.deepEqual(Object.keys(V115_COPY.en).sort(), zhSections);

  for (const sec of zhSections as Array<keyof typeof V115_COPY.zh>) {
    const zhKeys = Object.keys(V115_COPY.zh[sec]).sort();
    assert.deepEqual(Object.keys(V115_COPY.ja[sec]).sort(), zhKeys, `ja.${sec} mismatch`);
    assert.deepEqual(Object.keys(V115_COPY.en[sec]).sort(), zhKeys, `en.${sec} mismatch`);
  }
});
