import test from 'node:test';
import assert from 'node:assert/strict';
import { generateMoaGuidedAnalogs } from './moaLeadOptimizer';
import { evaluateAndRankCandidates } from './predictions';
import { PROTEIN_TARGETS, SCIENTIFIC_RAG_CORPUS } from './datasets';
import { targetCandidateToProteinTarget } from './discoveryEngine';
import {
  DEFAULT_DENOVO_SEED,
  buildDeterministicDeNovoKey,
  nextExplorationSeed,
  normalizeDeNovoSeed,
  selectSeededFallbackPool,
} from './deNovoDeterminism';
import {
  DEFAULT_MEDCHEM_CONSTRAINTS,
  buildConstrainedFallbackCandidates,
} from './v132Engine';
import type { ProteinTarget } from './types';

function makeLpar1Target(): ProteinTarget {
  return targetCandidateToProteinTarget({
    targetId: 'custom-lpar1',
    symbol: 'LPAR1',
    name: 'Lysophosphatidic acid receptor 1 (LPAR1)',
    uniprotId: 'Q92633',
    pdbId: '4Z34',
    diseaseArea: '特发性肺纤维化 (IPF) 与系统性硬化症',
    pathway: 'LPA-LPAR1-RhoA Fibrosis Signaling',
    druggabilityScore: 88,
    evidenceScore: 91,
    pocketType: 'Orthosteric',
    competitiveLandscape: 'Best-in-Class',
    rationale: 'LPAR1 GPCR antagonist reduces fibroblast chemotaxis and collagen deposition in IPF.',
    bindingPocketNote:
      'Orthosteric Arg124/Lys294 polar headgroup pocket + hydrophobic TM3/TM5 channel',
    sequenceLength: 364,
    sequencePreview: 'MAAISTSIPVISQPQFTAMNEPQCFYNESIAFFYNRSGKHLATEWNTVSKLVMGLGITVCIFIMLANLLVMVAIYVNRRFHFPIYYLMANLAAADFFAGLAYFYLMFNTGPNTRRLTVSTWLLRQGLIDTSLTASVANLLAIAIERHITVFRMQLHTRMSNRRVVVVIVVIWTMAIVMGAIPSVGWNCICDIENCSNMAPLYSDSYLVFWAIFNLVTFVVMVVLYAHIFGYVRQRTMRMSRHSSGPRRNRDTMMSLLKTVVIVLGAFIICWTPGLVLLLLDVCCPQCDVLAYEKFFLLLAEFNSAMNPIIYSYRDKEMSATFRQILCCQRSENPTGPTEGSDRSASSLNHTILAGVHSNDHSVV',
    pLddtScore: 91.4,
    sourceEvidence: 'Open Targets + UniProt + PDB',
  });
}

function makeCustomNonPresetTarget(): ProteinTarget {
  return targetCandidateToProteinTarget({
    targetId: 'custom-nlrp3',
    symbol: 'NLRP3',
    name: 'NACHT, LRR and PYD domains-containing protein 3 (NLRP3)',
    uniprotId: 'Q96P20',
    pdbId: '7ALV',
    diseaseArea: '炎症小体介导的自身炎症性疾病',
    pathway: 'NLRP3-ASC-Caspase-1 Inflammasome',
    druggabilityScore: 84,
    evidenceScore: 87,
    pocketType: 'Allosteric',
    competitiveLandscape: 'First-in-Class',
    rationale: 'NLRP3 allosteric NACHT pocket blockade suppresses IL-1beta/IL-18 maturation.',
    bindingPocketNote: 'NACHT Walker-B allosteric pocket',
    sequenceLength: 1036,
    sequencePreview: 'MKMASTRCKLARYLEDLEDVDLKKFKMHLEDYPPQKGCIPLPRGQTEKADHVDLATLMIDFNGEEKAWAMAVWIFAAINRRDLYEKAKRDEPKWGSDNARVSNPTVICQEDSIEEEWMGLLEYLSRISICKMKKDYRKKYRKYVRSRFQCIEDRNARLGESVSLNKRYTRLRLIKEHRSQQEREQELLAIGKTKTCESPVSPIKMELLFDPDDEHSEPVHTVVFQGAAGIGKTILARKMMLDWASGTLYQDRFDYLFYIHCREVSLVTQRSLGDLIMSCCPDPNPPIHKIVRKPSRILFLMDGFDELQGAFDEHIGPLCTDWQKAERGDILLSSLIRKKLLPEASLLITTRPVALEKLQHLLDHPRHVEILGFSEAKRKEYFFKYFSDEAQARAAFSLIQENEVLFTMCFIPLVCWIVCTGLKQQMESGKSLAQTSKTTTAVYVFFLSSLLQPRGGSQEHGLCAHLWGLCSLAADGIWNQKILFEESDLRNHGLQKADVSAFLRMNLFQKEVDCEKFYSFIHMTFQEFFAAMYYLLEEEKEGRTNVPGSRLKLPSRDVTVLLENYGKFEKGYLIFVVRFLFGLVNQERTSYLEKKLSCKISQQIRLELLKWIEVKAKAKKLQIQPSQLELFYCLYEMQEEDFVQRAMDYFPKIEINLSTRMDHMVSSFCIENCHRVESLSLGFLHNMPKEEEEEEKEGRHLDMVQCVLPSSSHAACSHGLVNSHLTSSFCRGLFSVLSTSQSLTELDLSDNSLGDPGMRVLCETLQHPGCNIRRLWLGRCGLSHECCFDISLVLSSNQKLVELDLSDNALGDFGIRLLCVGLKHLLCNLKKLWLV',
    pLddtScore: 88.2,
    sourceEvidence: 'Open Targets + UniProt',
  });
}

test('LPAR1 lead optimizer never leaks BRAF V600E templates and yields positive MPO/LogS gains', () => {
  const lpar1Target = makeLpar1Target();
  // Realistic LPAR1 IPF antagonist lead (isoxazole-carbamate / arylacetic acid chemotype like LPAR1-IPF-05)
  const parentSmiles = 'Cc1onc(-c2ccc(C(=O)NC(C)c3ccc(Cl)cc3)cc2)c1C(=O)O';
  const { evaluations } = evaluateAndRankCandidates(
    [{ id: 'lpar1-ipf-05', name: 'LPAR1-IPF-05', smiles: parentSmiles }],
    lpar1Target,
    SCIENTIFIC_RAG_CORPUS
  );
  const parentEval = evaluations[0];
  assert.ok(parentEval, 'LPAR1-IPF-05 evaluation should succeed');

  const report = generateMoaGuidedAnalogs(parentEval, lpar1Target);
  assert.equal(report.analogs.length, 6, 'Should return 6 ranked analogs for LPAR1');

  const combinedText = [
    report.bottleneckTitleZh,
    report.bottleneckTitleEn,
    report.bottleneckDetailZh,
    report.bottleneckDetailEn,
    ...report.analogs.flatMap((a) => [
      a.name,
      a.nameZh,
      a.nameEn,
      a.strategyZh,
      a.strategyEn,
      a.editSummaryZh,
      a.editSummaryEn,
      a.mechanismStatusLabelZh,
      a.mechanismStatusLabelEn,
    ]),
  ].join('\n');

  assert.doesNotMatch(
    combinedText,
    /V600E|BRAF|悖论阻断|vemurafenib|paradox/i,
    'LPAR1 optimizer output must never contain BRAF/V600E cross-talk'
  );

  const positiveScoreAnalogs = report.analogs.filter((a) => a.deltaCompositeScore > 0);
  assert.ok(
    positiveScoreAnalogs.length >= 1,
    `Expected at least one positive-gain analog for LPAR1-IPF-05, got deltas: ${report.analogs
      .map((a) => `${a.name}:${a.deltaCompositeScore}`)
      .join(', ')}`
  );

  // Analogs must be deduplicated and distinct from parent
  const smilesSet = new Set(report.analogs.map((a) => a.smiles));
  assert.equal(smilesSet.size, report.analogs.length);
  assert.ok(!smilesSet.has(parentSmiles));
});

test('Custom non-preset target (NLRP3) is completely isolated from BRAF V600E templates', () => {
  const nlrp3Target = makeCustomNonPresetTarget();
  const parentSmiles = 'CC(C)c1cc(NC(=O)NS(=O)(=O)c2ccc(Cl)cc2)cc(C(C)C)c1';
  const { evaluations } = evaluateAndRankCandidates(
    [{ id: 'nlrp3-01', name: 'NLRP3-Lead-01', smiles: parentSmiles }],
    nlrp3Target,
    SCIENTIFIC_RAG_CORPUS
  );

  const report = generateMoaGuidedAnalogs(evaluations[0], nlrp3Target);
  assert.equal(report.analogs.length, 6);
  const allText = [
    report.bottleneckTitleZh,
    report.bottleneckTitleEn,
    report.bottleneckDetailZh,
    report.bottleneckDetailEn,
    ...report.analogs.flatMap((a) => [
      a.name,
      a.strategyZh,
      a.strategyEn,
      a.editSummaryZh,
      a.editSummaryEn,
    ]),
  ].join(' ');
  assert.doesNotMatch(allText, /V600E|BRAF|悖论阻断/i);
});

test('BRAF target preserves dedicated BRAF V600E paradox-breaker branch', () => {
  const brafTarget = PROTEIN_TARGETS.find((t) => t.symbol.toUpperCase().includes('BRAF'));
  assert.ok(brafTarget, 'BRAF preset target should exist');
  const { evaluations } = evaluateAndRankCandidates(
    [
      {
        id: 'braf-01',
        name: 'BRAF-Lead-01',
        smiles: 'CCCS(=O)(=O)Nc1ccc(F)c(C(=O)c2c[nH]c3ncc(Cl)cc23)c1F',
      },
    ],
    brafTarget,
    SCIENTIFIC_RAG_CORPUS
  );

  const report = generateMoaGuidedAnalogs(evaluations[0], brafTarget);
  assert.equal(report.analogs.length, 6);
  assert.match(`${report.bottleneckTitleZh} ${report.bottleneckTitleEn}`, /BRAF|V600E/i);
});

test('deNovoDeterminism normalizes seeds, builds stable replay keys, and produces repeatable permutations', () => {
  assert.equal(normalizeDeNovoSeed(undefined), DEFAULT_DENOVO_SEED);
  assert.equal(normalizeDeNovoSeed(''), DEFAULT_DENOVO_SEED);
  assert.equal(normalizeDeNovoSeed(-5), DEFAULT_DENOVO_SEED);
  assert.equal(normalizeDeNovoSeed('2026'), 2026);
  assert.equal(normalizeDeNovoSeed(42.9), 42);
  assert.notEqual(nextExplorationSeed(42), 42);

  const keyA1 = buildDeterministicDeNovoKey({
    endpoint: 'denovo',
    targetSymbol: 'lpar1',
    modality: 'oral_fic',
    locale: 'zh',
    seed: 42,
  });
  const keyA2 = buildDeterministicDeNovoKey({
    endpoint: 'denovo',
    targetSymbol: 'LPAR1',
    modality: 'oral_fic',
    locale: 'zh',
    seed: 42,
  });
  const keyB = buildDeterministicDeNovoKey({
    endpoint: 'denovo',
    targetSymbol: 'LPAR1',
    modality: 'oral_fic',
    locale: 'zh',
    seed: 99,
  });
  const keyC = buildDeterministicDeNovoKey({
    endpoint: 'denovo-stream',
    targetSymbol: 'LPAR1',
    modality: 'oral_fic',
    locale: 'zh',
    seed: 42,
  });

  assert.equal(keyA1.cacheKey, keyA2.cacheKey);
  assert.equal(keyA1.fingerprint, keyA2.fingerprint);
  assert.notEqual(keyA1.cacheKey, keyB.cacheKey);
  assert.notEqual(keyA1.cacheKey, keyC.cacheKey);

  const items = ['M1', 'M2', 'M3', 'M4', 'M5', 'M6'];
  // Default seed 42 preserves canonical baseline order
  assert.deepEqual(selectSeededFallbackPool(items, 42), items);
  // Alternate seed is deterministic across repeated invocations
  const perm1 = selectSeededFallbackPool(items, 777);
  const perm2 = selectSeededFallbackPool(items, 777);
  assert.deepEqual(perm1, perm2);
  assert.equal(perm1.length, items.length);

  // SSE fallback builder is 100% deterministic for a given seed
  const c1 = buildConstrainedFallbackCandidates(
    'LPAR1',
    'oral_fic',
    DEFAULT_MEDCHEM_CONSTRAINTS.oral_fic,
    42
  );
  const c2 = buildConstrainedFallbackCandidates(
    'LPAR1',
    'oral_fic',
    DEFAULT_MEDCHEM_CONSTRAINTS.oral_fic,
    42
  );
  assert.deepEqual(
    c1.map((x) => x.smiles),
    c2.map((x) => x.smiles)
  );
});
