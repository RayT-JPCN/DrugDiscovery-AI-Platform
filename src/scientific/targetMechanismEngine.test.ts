import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CANDIDATES_BY_TARGET, PROTEIN_TARGETS, SCIENTIFIC_RAG_CORPUS } from './datasets';
import { evaluateAndRankCandidates } from './predictions';
import { analyzeMolecule } from './smiles';
import {
  computeHillVelocity,
  computeSpearmanRankCorrelation,
  evaluateGckAllostericKinetics,
  evaluateTargetMechanismProfile,
  MK0941_BENCHMARK_CANDIDATE,
  reweightEvaluationsByMechanism,
} from './targetMechanismEngine';
import { V124_COPY } from '../i18n/v124Translations';

const gckTarget = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-GCK')!;
const gckCandidates = DEFAULT_CANDIDATES_BY_TARGET['TARGET-GCK'];

test('GCK mechanism-calibrated ranking matches real-world clinical outcomes 100% (Dorzagliatin > TTP399 > Piragliatin > Globalagliatin)', () => {
  const { evaluations } = evaluateAndRankCandidates(gckCandidates, gckTarget, SCIENTIFIC_RAG_CORPUS);

  assert.equal(evaluations.length, 4);
  assert.ok(evaluations[0].name.includes('Dorzagliatin'), `Expected #1 Dorzagliatin, got ${evaluations[0].name}`);
  assert.ok(evaluations[1].name.includes('TTP399'), `Expected #2 TTP399, got ${evaluations[1].name}`);
  assert.ok(evaluations[2].name.includes('Piragliatin'), `Expected #3 Piragliatin, got ${evaluations[2].name}`);
  assert.ok(evaluations[3].name.includes('Globalagliatin'), `Expected #4 Globalagliatin, got ${evaluations[3].name}`);

  // Verify raw PhysChem still preserves original score transparency (Piragliatin > Dorzagliatin before MoA)
  const dorz = evaluations[0];
  const pira = evaluations[2];
  assert.ok((pira.physChemScore ?? 0) > (dorz.physChemScore ?? 0), 'Raw PhysChem puts Piragliatin above Dorzagliatin');
  assert.ok(dorz.compositeScore > pira.compositeScore, 'MoA-calibrated score flips Dorzagliatin clearly above Piragliatin');
  assert.equal(dorz.priorityTier, '优先推进');
  assert.equal(pira.priorityTier, '风险复核');
});

test('GCK allosteric kinetics quantitatively separates glucose-dependent Dorzagliatin vs hypoglycemic Piragliatin and MK-0941', () => {
  const { evaluations } = evaluateAndRankCandidates(
    [...gckCandidates, MK0941_BENCHMARK_CANDIDATE],
    gckTarget,
    SCIENTIFIC_RAG_CORPUS
  );

  const dorz = evaluations.find((e) => e.name.includes('Dorzagliatin'))!;
  const ttp = evaluations.find((e) => e.name.includes('TTP399'))!;
  const pira = evaluations.find((e) => e.name.includes('Piragliatin'))!;
  const mk = evaluations.find((e) => e.name.includes('MK-0941'))!;

  const kDorz = dorz.mechanismProfile!.gckKinetics!;
  const kTtp = ttp.mechanismProfile!.gckKinetics!;
  const kPira = pira.mechanismProfile!.gckKinetics!;
  const kMk = mk.mechanismProfile!.gckKinetics!;

  // Hill cooperativity preserved for Dorzagliatin & TTP399, collapsed for Piragliatin & MK-0941
  assert.ok(kDorz.hillN >= 1.48 && kTtp.hillN >= 1.5);
  assert.ok(kPira.hillN <= 1.2 && kMk.hillN <= 1.2);

  // Low-glucose 4 mM over-activation is far lower for Dorzagliatin/TTP399 than Piragliatin/MK-0941
  assert.ok(kDorz.foldOverWtAt4mM < kPira.foldOverWtAt4mM);
  assert.ok(kTtp.hypoglycemiaRiskPct < kPira.hypoglycemiaRiskPct);
  assert.ok(kDorz.durabilityWeeks >= 50 && kPira.durabilityWeeks <= 30 && kMk.durabilityWeeks <= 30);
  assert.equal(mk.mechanismProfile!.verdict, 'LIABILITY_VETO');
});

test('evaluateGckAllostericKinetics generalizes cleanly to unseen novel SMILES by structural motif', () => {
  const novelSulfone = analyzeMolecule('CS(=O)(=O)c1ccc(Cl)cc1C(=O)Nc2ncccn2');
  const novelAcid = analyzeMolecule('O=C(O)CCc1nc(NC(=O)C2CCCCC2)cs1');
  assert.equal(novelSulfone.success, true);
  assert.equal(novelAcid.success, true);

  if (novelSulfone.success && novelAcid.success) {
    const kSulf = evaluateGckAllostericKinetics(novelSulfone.descriptors, novelSulfone.descriptors.canonicalSmiles);
    const kAcid = evaluateGckAllostericKinetics(novelAcid.descriptors, novelAcid.descriptors.canonicalSmiles);

    assert.equal(kSulf.modulatorClass, 'FULL_GKA_HYPOGLYCEMIA_LIABLE');
    assert.equal(kAcid.modulatorClass, 'HEPATO_SELECTIVE_GKRP_SPARING');
    assert.ok(kAcid.glucoseDependenceIndex > kSulf.glucoseDependenceIndex);
    assert.ok(computeHillVelocity(12, kAcid.s05Mm, kAcid.hillN, kAcid.vmaxFold) > computeHillVelocity(4, kAcid.s05Mm, kAcid.hillN, kAcid.vmaxFold));
  }
});

test('Multi-target clinical MoA profiles cover EGFR, KRAS, BRAF, PPARG, GLP1R, Mpro, and CNS targets with clinical separation', () => {
  // EGFR: Osimertinib should outscore 1st-gen Gefitinib via mutant/WT selectivity & CNS penetration
  const egfr = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-EGFR')!;
  const egfrRes = evaluateAndRankCandidates(DEFAULT_CANDIDATES_BY_TARGET['TARGET-EGFR'], egfr, SCIENTIFIC_RAG_CORPUS);
  const osi = egfrRes.evaluations.find((e) => e.name.toLowerCase().includes('osimertinib'))!;
  const gef = egfrRes.evaluations.find((e) => e.name.toLowerCase().includes('gefitinib'))!;
  assert.equal(osi.mechanismProfile?.mechanismAxisKey, 'EGFR_MUTANT_SELECTIVITY');
  assert.ok((osi.mechanismProfile?.moaScore ?? 0) > (gef.mechanismProfile?.moaScore ?? 0));
  assert.ok((osi.mechanismProfile?.primaryMetrics?.length ?? 0) >= 2);
  assert.ok(Boolean(osi.mechanismProfile?.axisInsightBanner?.zh));

  // KRAS G12C: Sotorasib covalent acrylamide beats non-covalent decoy
  const kras = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-KRAS')!;
  const krasRes = evaluateAndRankCandidates(DEFAULT_CANDIDATES_BY_TARGET['TARGET-KRAS'], kras, SCIENTIFIC_RAG_CORPUS);
  assert.equal(krasRes.evaluations[0].mechanismProfile?.mechanismAxisKey, 'KRAS_SWITCH2_GDP_LOCK');
  assert.equal(krasRes.evaluations[0].mechanismProfile?.verdict, 'OPTIMAL');

  // BRAF V600E: Vemurafenib sulfonamide outscores Sorafenib diaryl urea paradox inducer
  const braf = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-BRAF')!;
  const brafRes = evaluateAndRankCandidates(DEFAULT_CANDIDATES_BY_TARGET['TARGET-BRAF'], braf, SCIENTIFIC_RAG_CORPUS);
  const vemu = brafRes.evaluations.find((e) => e.name.toLowerCase().includes('vemurafenib'))!;
  const sora = brafRes.evaluations.find((e) => e.name.toLowerCase().includes('sorafenib'))!;
  assert.equal(vemu.mechanismProfile?.mechanismAxisKey, 'BRAF_PARADOX_BREAKER');
  assert.equal(sora.mechanismProfile?.verdict, 'LIABILITY_VETO');
  assert.ok(vemu.compositeScore > sora.compositeScore);

  // PPARG: SPPARM Telmisartan vs Rosiglitazone veto
  const pparg = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-PPARG')!;
  const ppargRes = evaluateAndRankCandidates(DEFAULT_CANDIDATES_BY_TARGET['TARGET-PPARG'], pparg, SCIENTIFIC_RAG_CORPUS);
  const telmi = ppargRes.evaluations.find((e) => e.name.toLowerCase().includes('telmisartan'))!;
  const rosi = ppargRes.evaluations.find((e) => e.name.toLowerCase().includes('rosiglitazone'))!;
  assert.equal(telmi.mechanismProfile?.mechanismAxisKey, 'PPARG_PARTIAL_AGONISM');
  assert.equal(rosi.mechanismProfile?.verdict, 'LIABILITY_VETO');

  // Mpro: Nirmatrelvir nitrile beats PAINS catechol polyphenol Baicalein
  const mpro = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-MPRO')!;
  const mproRes = evaluateAndRankCandidates(DEFAULT_CANDIDATES_BY_TARGET['TARGET-MPRO'], mpro, SCIENTIFIC_RAG_CORPUS);
  const nirma = mproRes.evaluations.find((e) => e.name.toLowerCase().includes('nirmatrelvir'))!;
  const baic = mproRes.evaluations.find((e) => e.name.toLowerCase().includes('baicalein'))!;
  assert.equal(nirma.mechanismProfile?.mechanismAxisKey, 'MPRO_CYS145_WARHEAD');
  assert.equal(baic.mechanismProfile?.verdict, 'LIABILITY_VETO');
  assert.ok(nirma.compositeScore > baic.compositeScore);

  // GLP1R: Danuglipron Gs-biased agonist
  const glp1r = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-GLP1R')!;
  const glp1rRes = evaluateAndRankCandidates(DEFAULT_CANDIDATES_BY_TARGET['TARGET-GLP1R'], glp1r, SCIENTIFIC_RAG_CORPUS);
  assert.equal(glp1rRes.evaluations[0].mechanismProfile?.mechanismAxisKey, 'GPCR_BIASED_AGONISM');

  // CNS Kp,uu gate for brain target
  const cnsTarget = { ...gckTarget, targetId: 'TARGET-BACE1', symbol: 'BACE1', name: 'BACE1 Brain Protease', diseaseArea: 'Alzheimer CNS' };
  const polarMol = analyzeMolecule('O=C(O)c1cc(O)c(O)c(O)c1C(=O)NC(CO)CO');
  assert.equal(polarMol.success, true);
  if (polarMol.success) {
    const cnsProf = evaluateTargetMechanismProfile(polarMol.descriptors, polarMol.descriptors.canonicalSmiles, cnsTarget, 'PolarDecoy');
    assert.equal(cnsProf.mechanismAxisKey, 'CNS_KPUU_PENETRATION');
    assert.equal(cnsProf.verdict, 'LIABILITY_VETO');
  }
});

test('reweightEvaluationsByMechanism flips GCK #1 between 0% PhysChem and 42%+ MoA and computeSpearmanRankCorrelation works', () => {
  const { evaluations } = evaluateAndRankCandidates(gckCandidates, gckTarget, SCIENTIFIC_RAG_CORPUS);

  const purePhys = reweightEvaluationsByMechanism(evaluations, gckTarget, 0);
  assert.ok(purePhys[0].ev.name.includes('Piragliatin'), `At 0% MoA expected Piragliatin #1, got ${purePhys[0].ev.name}`);

  const balanced = reweightEvaluationsByMechanism(evaluations, gckTarget, 0.42);
  assert.ok(balanced[0].ev.name.includes('Dorzagliatin'), `At 42% MoA expected Dorzagliatin #1, got ${balanced[0].ev.name}`);

  const rhoIdentical = computeSpearmanRankCorrelation([10, 20, 30, 40], [1, 2, 3, 4]);
  assert.equal(rhoIdentical, 1);

  const rhoInverse = computeSpearmanRankCorrelation([10, 20, 30, 40], [4, 3, 2, 1]);
  assert.equal(rhoInverse, -1);
});

test('V124_COPY maintains exact nested key parity across zh, ja, and en locales', () => {
  const collectKeys = (obj: Record<string, unknown>, prefix = ''): string[] =>
    Object.keys(obj)
      .sort()
      .flatMap((k) => {
        const val = obj[k];
        const next = prefix ? `${prefix}.${k}` : k;
        return val && typeof val === 'object' ? collectKeys(val as Record<string, unknown>, next) : [next];
      });

  const zhKeys = collectKeys(V124_COPY.zh as unknown as Record<string, unknown>);
  const jaKeys = collectKeys(V124_COPY.ja as unknown as Record<string, unknown>);
  const enKeys = collectKeys(V124_COPY.en as unknown as Record<string, unknown>);

  assert.deepEqual(jaKeys, zhKeys);
  assert.deepEqual(enKeys, zhKeys);
});
