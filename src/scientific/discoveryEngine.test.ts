import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFallbackDeNovoForTarget,
  buildFallbackTargetsForQuery,
  computeOffTargetSafetyPanel,
  computePatentNovelty,
  computeSynthesisFeasibility,
  runAutomatedDryLabAutopilot,
  targetCandidateToProteinTarget,
  validateDeNovoCandidates,
} from './discoveryEngine';
import { analyzeMolecule } from './smiles';
import { predictTox21 } from './predictions';
import { V113_COPY } from '../i18n/v113Translations';

test('computePatentNovelty flags exact approved drug as CROWDED_IP and novel scaffolds as higher novelty', () => {
  const exactErlotinib = computePatentNovelty('COCCOc1cc2ncnc(Nc3cccc(C#C)c3)c2cc1OCCOC');
  assert.equal(exactErlotinib.nearestApprovedDrug, 'Erlotinib');
  assert.equal(exactErlotinib.ftoStatus, 'CROWDED_IP');
  assert.ok(exactErlotinib.noveltyScorePct <= 5);

  const novelComp = computePatentNovelty('FC1(F)CCc2cc(C(=O)Nc3cncc(C4CC4)c3)ccc21');
  assert.ok(novelComp.noveltyScorePct >= 50, `Expected novelty >= 50, got ${novelComp.noveltyScorePct}`);
  assert.ok(novelComp.maxTanimoto < 0.55);
});

test('validateDeNovoCandidates filters invalid SMILES and deduplicates canonical structures', () => {
  const validated = validateDeNovoCandidates([
    {
      name: 'Valid-1',
      smiles: 'Cc1cc(F)cc(C)c1-c2nnc(NC(=O)C3CC3)c(OC4CCOCC4)c2',
      designRationale: 'Neutral CNS scaffold',
      mechanismHypothesis: 'Allosteric pocket clamp',
      scaffoldClass: 'Pyridazine',
    },
    {
      name: 'Invalid-Bad',
      smiles: 'C1(===INVALID###',
      designRationale: 'Should be rejected',
      mechanismHypothesis: 'None',
      scaffoldClass: 'Bad',
    },
    {
      name: 'Duplicate-1',
      smiles: 'Cc1cc(F)cc(C)c1-c2nnc(NC(=O)C3CC3)c(OC4CCOCC4)c2',
      designRationale: 'Duplicate',
      mechanismHypothesis: 'Duplicate',
      scaffoldClass: 'Pyridazine',
    },
  ]);

  assert.equal(validated.length, 1);
  assert.equal(validated[0].name, 'Valid-1');
  assert.ok(validated[0].molecularWeight > 200);
  assert.ok(validated[0].saScore >= 1 && validated[0].saScore <= 10);
});

test('computeOffTargetSafetyPanel returns 8 receptor readouts and distinguishes clean vs basic lipophilic risks', () => {
  const cleanSmiles = 'COc1ccc(C(=O)Nc2cnccn2)cc1';
  const cleanMol = analyzeMolecule(cleanSmiles);
  assert.ok(cleanMol.success);
  const cleanTox = predictTox21(cleanMol.descriptors);
  const cleanPanel = computeOffTargetSafetyPanel(cleanSmiles, cleanMol.descriptors, cleanTox);
  assert.equal(cleanPanel.hits.length, 8);
  assert.ok(cleanPanel.cleanTargetsCount >= 5, `Expected >=5 clean targets, got ${cleanPanel.cleanTargetsCount}`);

  const basicLipophilic = analyzeMolecule('CN(C)CCCc1c[nH]c2ccccc12');
  assert.ok(basicLipophilic.success);
  const basicTox = predictTox21(basicLipophilic.descriptors);
  const basicPanel = computeOffTargetSafetyPanel(
    'CN(C)CCCc1c[nH]c2ccccc12',
    basicLipophilic.descriptors,
    basicTox
  );
  const ht2bClean = cleanPanel.hits.find((h) => h.targetCode === '5-HT2B')!;
  const ht2bBasic = basicPanel.hits.find((h) => h.targetCode === '5-HT2B')!;
  assert.ok(ht2bBasic.riskScore > ht2bClean.riskScore, 'Basic tryptamine should score higher on 5-HT2B');
});

test('computeSynthesisFeasibility produces concrete retrosynthetic steps and cost estimates', () => {
  const mol = analyzeMolecule('CS(=O)(=O)c1ccc(Nc2ncnc3[nH]cc(c4cc(F)cc(OC)c4)c23)cc1');
  assert.ok(mol.success);
  const synth = computeSynthesisFeasibility(
    'CS(=O)(=O)c1ccc(Nc2ncnc3[nH]cc(c4cc(F)cc(OC)c4)c23)cc1',
    mol.descriptors
  );
  assert.ok(synth.stepCount >= 2 && synth.stepCount <= 8);
  assert.ok(synth.overallYieldPct >= 12 && synth.overallYieldPct <= 78);
  assert.ok(synth.steps.length >= 2);
  assert.ok(synth.buildingBlocks.length >= 2);
  assert.ok(synth.estimatedCostPerGramUsd >= 200);
});

test('runAutomatedDryLabAutopilot executes full target -> de novo -> dry-lab -> auto-opt dossier cleanly', () => {
  const targets = buildFallbackTargetsForQuery('Alzheimer neuroinflammation');
  assert.ok(targets.length >= 3);
  const target = targetCandidateToProteinTarget(targets[0]);
  const seeds = buildFallbackDeNovoForTarget(target.symbol, 'cns_bic');
  const validated = validateDeNovoCandidates(seeds);
  assert.ok(validated.length >= 3);

  const dossier = runAutomatedDryLabAutopilot(target, validated, 'cns_bic');
  assert.equal(dossier.target.symbol, target.symbol);
  assert.equal(dossier.rankedCandidates.length, validated.length);
  assert.ok(['GO', 'CONDITIONAL_GO', 'NO_GO'].includes(dossier.verdict));
  assert.ok(dossier.lead.offTarget.hits.length === 8);
  assert.ok(dossier.lead.synthesis.steps.length >= 2);
  assert.ok(dossier.recommendedWetLabAssays.length >= 3);
  assert.ok(dossier.lead.af3IpTm > 0 && dossier.lead.af3IpTm <= 1);
});

test('V113_COPY has exact nested key parity across zh, ja, and en', () => {
  const getKeys = (obj: Record<string, unknown>, prefix = ''): string[] =>
    Object.keys(obj)
      .sort()
      .flatMap((k) => {
        const val = obj[k];
        const path = prefix ? `${prefix}.${k}` : k;
        return val && typeof val === 'object' && !Array.isArray(val)
          ? getKeys(val as Record<string, unknown>, path)
          : [path];
      });

  const zhKeys = getKeys(V113_COPY.zh as unknown as Record<string, unknown>);
  const jaKeys = getKeys(V113_COPY.ja as unknown as Record<string, unknown>);
  const enKeys = getKeys(V113_COPY.en as unknown as Record<string, unknown>);
  assert.deepEqual(jaKeys, zhKeys);
  assert.deepEqual(enKeys, zhKeys);
});
