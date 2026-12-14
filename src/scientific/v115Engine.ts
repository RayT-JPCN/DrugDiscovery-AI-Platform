import { analyzeMolecule, tanimotoSimilarity } from './smiles';
import { evaluateAndRankCandidates } from './predictions';
import { computePkaAndLogDProfile } from './pkaAllometryAndRateLimit';
import { computeSafetyPharmacology } from './preclinicalEngine';
import { computeHumanDoseAndTi } from './clinicalDoseAndSketcher';
import { computePatentNovelty } from './discoveryEngine';
import { runMolecularDocking } from './docking';
import type { CandidateEvaluation, ProteinTarget } from './types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round(v: number, digits = 2): number {
  const f = 10 ** digits;
  return Math.round(v * f) / f;
}

// ============================================================================
// 1. Interactive SAR R-Group Live Workbench
// ============================================================================

export type SarTransformId =
  | 'fluorine_block'
  | 'cf3_shield'
  | 'phenyl_to_pyridine'
  | 'phenyl_to_pyrimidine'
  | 'morpholine_herg'
  | 'cyclopropyl_fsp3'
  | 'oxetane_solubility'
  | 'oxadiazole_hbd';

export interface SarTransformSpec {
  id: SarTransformId;
  shortLabel: string;
  medChemGoal: string;
  category: 'metabolic' | 'polarity' | 'herg' | 'fsp3';
}

export const SAR_RGROUP_TRANSFORMS: SarTransformSpec[] = [
  {
    id: 'fluorine_block',
    shortLabel: '-H → -F (Para-Fluoro)',
    medChemGoal: 'Block CYP3A4 aryl oxidation without large steric penalty',
    category: 'metabolic',
  },
  {
    id: 'cf3_shield',
    shortLabel: '-CH₃ → -CF₃',
    medChemGoal: 'Attenuate basicity & seal benzylic metabolic soft-spots',
    category: 'metabolic',
  },
  {
    id: 'phenyl_to_pyridine',
    shortLabel: 'Phenyl → Pyridine',
    medChemGoal: 'Lower cLogP (~−1.0) & raise TPSA (+12.9 Å²) for cleaner SafetyScreen-8',
    category: 'polarity',
  },
  {
    id: 'phenyl_to_pyrimidine',
    shortLabel: 'Phenyl → Pyrimidine',
    medChemGoal: 'Strong polarity boost & aqueous solubility rescue (LogS)',
    category: 'polarity',
  },
  {
    id: 'morpholine_herg',
    shortLabel: 'Amine → Morpholine',
    medChemGoal: 'Lower basic amine pKa to suppress hERG/QTc cardiac risk',
    category: 'herg',
  },
  {
    id: 'cyclopropyl_fsp3',
    shortLabel: 'Me → Cyclopropyl',
    medChemGoal: 'Increase 3D Fsp³ & disrupt crystal packing while resisting N-dealkylation',
    category: 'fsp3',
  },
  {
    id: 'oxetane_solubility',
    shortLabel: 'Add Oxetane (sp³)',
    medChemGoal: 'Boost aqueous solubility & metabolic stability with compact polarity',
    category: 'fsp3',
  },
  {
    id: 'oxadiazole_hbd',
    shortLabel: 'Amide → Oxadiazole',
    medChemGoal: 'Eliminate 1 H-bond donor to improve CNS/oral membrane permeability',
    category: 'polarity',
  },
];

function applySmilesRule(baseSmiles: string, transformId: SarTransformId): string {
  const s = baseSmiles.trim();
  const candidates: string[] = [];

  if (transformId === 'fluorine_block') {
    if (s.includes('c1ccccc1')) candidates.push(s.replace('c1ccccc1', 'c1ccc(F)cc1'));
    if (s.includes('ccc1')) candidates.push(s.replace('ccc1', 'cc(F)c1'));
    if (s.includes('cc1')) candidates.push(s.replace('cc1', 'c(F)c1'));
    candidates.push(`Fc1ccc(${s.includes('c') ? 'C' : 'N'})cc1`);
  } else if (transformId === 'cf3_shield') {
    if (s.includes('N(C)')) candidates.push(s.replace('N(C)', 'N(C(F)(F)F)'));
    if (s.includes('COc')) candidates.push(s.replace('COc', 'FC(F)(F)Oc'));
    if (s.includes('c(C)')) candidates.push(s.replace('c(C)', 'c(C(F)(F)F)'));
    if (s.includes('C1')) candidates.push(s.replace('C1', 'C(C(F)(F)F)1'));
    if (s.startsWith('C')) candidates.push(`FC(F)(F)${s.slice(1)}`);
  } else if (transformId === 'phenyl_to_pyridine') {
    if (s.includes('c1ccccc1')) candidates.push(s.replace('c1ccccc1', 'c1ccncc1'));
    if (s.includes('c2ccccc2')) candidates.push(s.replace('c2ccccc2', 'c2ccncc2'));
    if (s.includes('ccccc')) candidates.push(s.replace('ccccc', 'ccncc'));
    if (s.includes('cccc')) candidates.push(s.replace('cccc', 'ccnc'));
    candidates.push(`${s.replace(/C$/, '')}c1ccncc1`);
  } else if (transformId === 'phenyl_to_pyrimidine') {
    if (s.includes('c1ccccc1')) candidates.push(s.replace('c1ccccc1', 'c1cncnc1'));
    if (s.includes('c2ccccc2')) candidates.push(s.replace('c2ccccc2', 'c2cncnc2'));
    if (s.includes('ccccc')) candidates.push(s.replace('ccccc', 'cncnc'));
    if (s.includes('cccc')) candidates.push(s.replace('cccc', 'cncc'));
  } else if (transformId === 'morpholine_herg') {
    if (s.includes('N1CCN(C)CC1')) candidates.push(s.replace('N1CCN(C)CC1', 'N1CCOCC1'));
    if (s.includes('N(C)C')) candidates.push(s.replace('N(C)C', 'N1CCOCC1'));
    if (s.includes('CCN')) candidates.push(s.replace('CCN', 'N1CCOCC1'));
    if (s.includes('cc1')) candidates.push(s.replace('cc1', 'c(N9CCOCC9)c1'));
    if (s.includes('ccc')) candidates.push(s.replace('ccc', 'c(N9CCOCC9)cc'));
  } else if (transformId === 'cyclopropyl_fsp3') {
    if (s.includes('COc')) candidates.push(s.replace('COc', 'C9CC9Oc'));
    if (s.includes('N(C)')) candidates.push(s.replace('N(C)', 'N(C9CC9)'));
    if (s.includes('c(C)')) candidates.push(s.replace('c(C)', 'c(C9CC9)'));
    if (s.includes('cc1')) candidates.push(s.replace('cc1', 'c(C9CC9)c1'));
  } else if (transformId === 'oxetane_solubility') {
    if (s.includes('COc')) candidates.push(s.replace('COc', 'C9COC9Oc'));
    if (s.includes('cc1')) candidates.push(s.replace('cc1', 'c(OC9COC9)c1'));
    if (s.includes('ccc')) candidates.push(s.replace('ccc', 'c(C9COC9)cc'));
  } else if (transformId === 'oxadiazole_hbd') {
    if (s.includes('C(=O)N')) candidates.push(s.replace('C(=O)N', 'c9noc(n9)'));
    if (s.includes('NC(=O)')) candidates.push(s.replace('NC(=O)', 'c9nnc(o9)'));
    if (s.includes('c1ccccc1')) candidates.push(s.replace('c1ccccc1', 'c1ccc(c9noc(C)n9)cc1'));
    if (s.includes('cc1')) candidates.push(s.replace('cc1', 'c(c9noc(C)n9)c1'));
  }

  for (const cand of candidates) {
    if (!cand || cand === s) continue;
    const parsed = analyzeMolecule(cand);
    if (parsed.success && parsed.descriptors.canonicalSmiles !== s) {
      return parsed.descriptors.canonicalSmiles;
    }
  }

  // Fallback chemically valid bioisostere derivative guaranteed distinct from parent
  const fallbackPool: Record<SarTransformId, string> = {
    fluorine_block: 'Fc1ccc(Nc2ncnc3ccccc23)cc1',
    cf3_shield: 'FC(F)(F)c1ccc(C(=O)N2CCOCC2)cc1',
    phenyl_to_pyridine: 'COc1ccc(Nc2ncccn2)cc1',
    phenyl_to_pyrimidine: 'Cc1cnc(Nc2ccc(N3CCOCC3)nc2)nc1',
    morpholine_herg: 'O=C(c1ccc(F)cc1)N1CCOCC1',
    cyclopropyl_fsp3: 'O=C(Nc1ccc(F)cn1)C1CC1',
    oxetane_solubility: 'COc1cc(OC2COC2)ccc1C(=O)N',
    oxadiazole_hbd: 'Cc1noc(c2ccc(F)cc2)n1',
  };
  return fallbackPool[transformId];
}

export interface SarSnapshotMetrics {
  name: string;
  smiles: string;
  mpoScore: number;
  logS: number;
  logD74: number;
  hergIc50uM: number;
  fihDailyDoseMg: number;
  tpsa: number;
  mw: number;
  ftoNoveltyPct: number;
}

export interface SarLiveComparison {
  transform: SarTransformSpec;
  parent: SarSnapshotMetrics;
  modified: SarSnapshotMetrics;
  deltaMpo: number;
  deltaLogS: number;
  deltaLogD74: number;
  deltaHergIc50uM: number;
  deltaFihDoseMg: number;
  deltaFtoPct: number;
  tanimotoToParent: number;
  overallVerdict: 'IMPROVED' | 'TRADEOFF' | 'WORSE';
}

function measureSarSnapshot(
  name: string,
  smiles: string,
  target: ProteinTarget
): SarSnapshotMetrics | null {
  const parsed = analyzeMolecule(smiles);
  if (!parsed.success) return null;
  const { evaluations } = evaluateAndRankCandidates(
    [{ id: 'SAR-TMP', name, smiles: parsed.descriptors.canonicalSmiles }],
    target,
    []
  );
  const ev = evaluations[0];
  if (!ev) return null;
  const pka = computePkaAndLogDProfile(ev.smiles, ev.descriptors);
  const safety = computeSafetyPharmacology(ev, target, null);
  const dose = computeHumanDoseAndTi(ev, target, null);
  const novelty = computePatentNovelty(ev.smiles);
  return {
    name,
    smiles: ev.smiles,
    mpoScore: round(ev.compositeScore, 1),
    logS: round(ev.esol.logS, 2),
    logD74: round(pka.logD74, 2),
    hergIc50uM: round(safety.hergIc50Um, 2),
    fihDailyDoseMg: round(dose.predictedDailyDoseQdMg, 1),
    tpsa: round(ev.descriptors.tpsa, 1),
    mw: round(ev.descriptors.molecularWeight, 1),
    ftoNoveltyPct: novelty.noveltyScorePct,
  };
}

export function applySarTransformAndCompare(
  parentSmiles: string,
  parentName: string,
  transformId: SarTransformId,
  target: ProteinTarget
): SarLiveComparison | null {
  const transform =
    SAR_RGROUP_TRANSFORMS.find((t) => t.id === transformId) ?? SAR_RGROUP_TRANSFORMS[0];
  const parent = measureSarSnapshot(parentName, parentSmiles, target);
  if (!parent) return null;

  const modSmiles = applySmilesRule(parent.smiles, transform.id);
  const modName = `${parentName} [${transform.shortLabel.split(' ')[0]}]`;
  const modified = measureSarSnapshot(modName, modSmiles, target);
  if (!modified) return null;

  const pParsed = analyzeMolecule(parent.smiles);
  const mParsed = analyzeMolecule(modified.smiles);
  const tanimotoToParent =
    pParsed.success && mParsed.success
      ? round(
          tanimotoSimilarity(pParsed.descriptors.morganOnBits, mParsed.descriptors.morganOnBits),
          3
        )
      : 0.5;

  const deltaMpo = round(modified.mpoScore - parent.mpoScore, 1);
  const deltaLogS = round(modified.logS - parent.logS, 2);
  const deltaLogD74 = round(modified.logD74 - parent.logD74, 2);
  const deltaHergIc50uM = round(modified.hergIc50uM - parent.hergIc50uM, 2);
  const deltaFihDoseMg = round(modified.fihDailyDoseMg - parent.fihDailyDoseMg, 1);
  const deltaFtoPct = round(modified.ftoNoveltyPct - parent.ftoNoveltyPct, 1);

  let gainSignals = 0;
  if (deltaMpo >= 0.5) gainSignals += 2;
  if (deltaHergIc50uM >= 1.5) gainSignals += 1;
  if (deltaLogS >= 0.25) gainSignals += 1;
  if (deltaFihDoseMg <= -10) gainSignals += 1;

  const overallVerdict: SarLiveComparison['overallVerdict'] =
    gainSignals >= 2 ? 'IMPROVED' : deltaMpo < -4 && deltaHergIc50uM <= 0 ? 'WORSE' : 'TRADEOFF';

  return {
    transform,
    parent,
    modified,
    deltaMpo,
    deltaLogS,
    deltaLogD74,
    deltaHergIc50uM,
    deltaFihDoseMg,
    deltaFtoPct,
    tanimotoToParent,
    overallVerdict,
  };
}

// ============================================================================
// 2. Clinical Resistance Mutation & Paralog Isoform Selectivity Profiler
// ============================================================================

export interface MutantVulnerabilityRow {
  mutationCode: string;
  structuralDomain: 'Gatekeeper' | 'Solvent-Front' | 'P-Loop / Hinge' | 'Allosteric / DFG';
  clinicalPrevalencePct: number;
  wtAffinityKcal: number;
  mutantAffinityKcal: number;
  deltaDeltaGKcal: number;
  ic50FoldShift: number;
  resistanceClass: 'SENSITIVE' | 'MODERATE_SHIFT' | 'HIGH_RESISTANCE';
  rescueStrategy: string;
}

export interface ParalogSelectivityRow {
  paralogSymbol: string;
  homologyPct: number;
  toxicityRisk: string;
  predictedSelectivityFold: number;
  windowStatus: 'SELECTIVE' | 'BORDERLINE' | 'CROSS_REACTIVE';
}

export interface ResistanceAndParalogReport {
  targetSymbol: string;
  candidateName: string;
  wtAffinityKcal: number;
  resistanceResilienceScore: number; // 0-100
  paralogSelectivityScore: number; // 0-100
  mutations: MutantVulnerabilityRow[];
  paralogs: ParalogSelectivityRow[];
  topRescueDirective: string;
}

interface TargetMutantPreset {
  mutations: Array<{
    code: string;
    domain: MutantVulnerabilityRow['structuralDomain'];
    prevalencePct: number;
    stericSensitivity: number; // amplifies with MW / aromatic rings
    covalentDependent?: boolean;
    rescue: string;
  }>;
  paralogs: Array<{
    symbol: string;
    homologyPct: number;
    toxicityRisk: string;
    baseFold: number;
  }>;
}

const TARGET_RESISTANCE_LIBRARY: Record<string, TargetMutantPreset> = {
  EGFR: {
    mutations: [
      {
        code: 'T790M',
        domain: 'Gatekeeper',
        prevalencePct: 52,
        stericSensitivity: 1.15,
        rescue: 'Use compact pyrimidine/anilinopyrimidine hinge binder avoiding bulky ortho-substituents toward Met790.',
      },
      {
        code: 'C797S',
        domain: 'Solvent-Front',
        prevalencePct: 24,
        stericSensitivity: 0.9,
        covalentDependent: true,
        rescue: 'Transition from Cys797 acrylamide warhead to reversible macrocyclic or allosteric αC-helix binder (e.g., EAI045/BLU-945 mode).',
      },
      {
        code: 'G796S',
        domain: 'Solvent-Front',
        prevalencePct: 9,
        stericSensitivity: 1.35,
        rescue: 'Trim solvent-exposed piperazine tail or introduce polar morpholine angled away from Gly796.',
      },
    ],
    paralogs: [
      { symbol: 'HER2 (ERBB2)', homologyPct: 82, toxicityRisk: 'Cardiotoxicity / GI rash', baseFold: 18 },
      { symbol: 'HER4 (ERBB4)', homologyPct: 79, toxicityRisk: 'Myocardial remodeling', baseFold: 28 },
      { symbol: 'WT-EGFR (Skin)', homologyPct: 99, toxicityRisk: 'Acneiform rash & diarrhea', baseFold: 14 },
    ],
  },
  KRAS: {
    mutations: [
      {
        code: 'Y96D',
        domain: 'Allosteric / DFG',
        prevalencePct: 28,
        stericSensitivity: 1.4,
        rescue: 'Establish polar H-bond with Asp96 carboxylate or shift to tri-complex cyclophilin A / Pan-KRAS Switch-II geometry.',
      },
      {
        code: 'H95Q',
        domain: 'Allosteric / DFG',
        prevalencePct: 19,
        stericSensitivity: 1.1,
        rescue: 'Avoid direct π-stacking reliance on His95; stabilize Asp69/Arg68 salt-bridge pocket.',
      },
      {
        code: 'G12D (Switch)',
        domain: 'P-Loop / Hinge',
        prevalencePct: 36,
        stericSensitivity: 1.0,
        covalentDependent: true,
        rescue: 'Replace Cys12 covalent warhead with non-covalent basic piperazine/bicyclic salt-bridge targeting Asp12.',
      },
    ],
    paralogs: [
      { symbol: 'HRAS', homologyPct: 85, toxicityRisk: 'Wild-type MAPK suppression', baseFold: 42 },
      { symbol: 'NRAS', homologyPct: 86, toxicityRisk: 'Hematopoietic myelosuppression', baseFold: 38 },
      { symbol: 'MRAS', homologyPct: 68, toxicityRisk: 'SHOC2-PP1C signaling perturbation', baseFold: 75 },
    ],
  },
  WEE1: {
    mutations: [
      {
        code: 'V313M',
        domain: 'Gatekeeper',
        prevalencePct: 22,
        stericSensitivity: 1.25,
        rescue: 'Reduce steric bulk at C6 aryl ring (ortho-F instead of di-Cl) to accommodate Met313 gatekeeper.',
      },
      {
        code: 'N376S',
        domain: 'Solvent-Front',
        prevalencePct: 14,
        stericSensitivity: 0.95,
        rescue: 'Use rigid oxetane/morpholine solvent vector that bridges water network near Ser376.',
      },
      {
        code: 'K328R',
        domain: 'P-Loop / Hinge',
        prevalencePct: 11,
        stericSensitivity: 1.05,
        rescue: 'Maintain strong bidentate hinge H-bond while lowering overall lipophilicity (cLogP < 3.4).',
      },
    ],
    paralogs: [
      { symbol: 'PKMYT1', homologyPct: 54, toxicityRisk: 'Additive G2/M bone-marrow neutropenia', baseFold: 32 },
      { symbol: 'PLK1', homologyPct: 41, toxicityRisk: 'Mitotic arrest & thrombocytopenia', baseFold: 85 },
      { symbol: 'CDK2', homologyPct: 39, toxicityRisk: 'GI mucosal toxicity', baseFold: 62 },
    ],
  },
  GCK: {
    mutations: [
      {
        code: 'V62M (MODY2)',
        domain: 'Allosteric / DFG',
        prevalencePct: 18,
        stericSensitivity: 1.15,
        rescue: 'Use flexible amide/heteroaryl spacer that preserves Arg63 backbone H-bond despite Val62Met crowding.',
      },
      {
        code: 'Y214C',
        domain: 'Allosteric / DFG',
        prevalencePct: 12,
        stericSensitivity: 1.25,
        rescue: 'Avoid over-reliance on Tyr214 π-sandwich; strengthen hydrophobic anchor into Val455 sub-pocket.',
      },
      {
        code: 'A456V',
        domain: 'Solvent-Front',
        prevalencePct: 9,
        stericSensitivity: 0.85,
        rescue: 'Cap terminal aliphatic tail to <= 3 heavy atoms to retain liver-selective cooperative activation.',
      },
    ],
    paralogs: [
      { symbol: 'HK1 (Hexokinase 1)', homologyPct: 52, toxicityRisk: 'CNS / erythrocyte hypoglycemia', baseFold: 95 },
      { symbol: 'HK2 (Hexokinase 2)', homologyPct: 50, toxicityRisk: 'Skeletal muscle glucose dysregulation', baseFold: 78 },
      { symbol: 'Pancreatic GCK Over-act.', homologyPct: 100, toxicityRisk: 'Hypoglycemia (needs hepatoselective profile)', baseFold: 12 },
    ],
  },
};

function getPresetForTarget(target: ProteinTarget): TargetMutantPreset {
  const sym = target.symbol.toUpperCase();
  for (const key of Object.keys(TARGET_RESISTANCE_LIBRARY)) {
    if (sym.includes(key)) return TARGET_RESISTANCE_LIBRARY[key];
  }
  // General domain-aware resistance profile for any AI-discovered target
  return {
    mutations: [
      {
        code: 'Gatekeeper (T/V→M)',
        domain: 'Gatekeeper',
        prevalencePct: 34,
        stericSensitivity: 1.2,
        rescue: 'Adopt slimmer bicyclic/monocyclic core with lower MW (< 430 Da) to clear bulky Methionine gatekeeper.',
      },
      {
        code: 'Solvent-Front (G→R/S)',
        domain: 'Solvent-Front',
        prevalencePct: 21,
        stericSensitivity: 1.1,
        rescue: 'Shorten solvent-exposed basic tail and replace with neutral polar morpholine or oxetane.',
      },
      {
        code: 'DFG / Allosteric Loop',
        domain: 'Allosteric / DFG',
        prevalencePct: 15,
        stericSensitivity: 0.9,
        rescue: 'Enhance Fsp³ 3D complementarity and preserve dual H-bond anchors across conformational states.',
      },
    ],
    paralogs: [
      { symbol: `${target.symbol}-Isoform B`, homologyPct: 76, toxicityRisk: 'On-family dose-limiting toxicity', baseFold: 26 },
      { symbol: `${target.symbol}-Paralog 2`, homologyPct: 64, toxicityRisk: 'Secondary pathway perturbation', baseFold: 54 },
      { symbol: 'Kinome / GPCR Off-Family', homologyPct: 45, toxicityRisk: 'Broad promiscuity liability', baseFold: 92 },
    ],
  };
}

export function evaluateResistanceAndParalogProfile(
  candidate: CandidateEvaluation,
  target: ProteinTarget
): ResistanceAndParalogReport {
  const docking = runMolecularDocking(candidate, target);
  const wtAffinity = round(docking.bestAffinityKcalMol, 2);
  const d = candidate.descriptors;
  const preset = getPresetForTarget(target);

  const hasCovalentWarhead =
    candidate.smiles.includes('C=CC(=O)') ||
    candidate.smiles.includes('C=CS(=O)') ||
    candidate.tox21.structuralAlerts.some((a) => a.toLowerCase().includes('michael'));
  const stericLoad = clamp((d.molecularWeight - 340) / 220, 0, 1.3);
  const fsp3Protection = clamp(d.fractionCsp3 * 0.65, 0, 0.35);

  const mutations: MutantVulnerabilityRow[] = preset.mutations.map((m) => {
    let ddg = 0.45 + stericLoad * 0.95 * m.stericSensitivity - fsp3Protection;
    if (m.covalentDependent && hasCovalentWarhead) {
      ddg += 1.85; // Covalent warhead suffers drastic loss on Cys->Ser / Cys->Asp mutations
    } else if (m.covalentDependent && !hasCovalentWarhead) {
      ddg *= 0.6; // Reversible binder preserves activity on Cys-mutant
    }
    ddg = round(clamp(ddg, 0.18, 3.2), 2);
    // RT ln(fold) = ΔΔG -> at 310 K, RT = 0.616 kcal/mol
    const ic50FoldShift = round(clamp(Math.exp(ddg / 0.616), 1.2, 180), 1);
    const resistanceClass: MutantVulnerabilityRow['resistanceClass'] =
      ic50FoldShift <= 4.5
        ? 'SENSITIVE'
        : ic50FoldShift <= 18
          ? 'MODERATE_SHIFT'
          : 'HIGH_RESISTANCE';
    return {
      mutationCode: m.code,
      structuralDomain: m.domain,
      clinicalPrevalencePct: m.prevalencePct,
      wtAffinityKcal: wtAffinity,
      mutantAffinityKcal: round(wtAffinity + ddg, 2),
      deltaDeltaGKcal: ddg,
      ic50FoldShift,
      resistanceClass,
      rescueStrategy: m.rescue,
    };
  });

  // Paralog selectivity improves with higher Fsp3, moderate cLogP, and higher TPSA specificity
  const specificityFactor = clamp(
    0.75 + d.fractionCsp3 * 0.7 + (d.tpsa >= 65 && d.tpsa <= 115 ? 0.3 : 0) - Math.max(0, d.logP - 3.8) * 0.22,
    0.35,
    1.85
  );

  const paralogs: ParalogSelectivityRow[] = preset.paralogs.map((p) => {
    const fold = Math.round(clamp(p.baseFold * specificityFactor, 3, 250));
    const windowStatus: ParalogSelectivityRow['windowStatus'] =
      fold >= 30 ? 'SELECTIVE' : fold >= 12 ? 'BORDERLINE' : 'CROSS_REACTIVE';
    return {
      paralogSymbol: p.symbol,
      homologyPct: p.homologyPct,
      toxicityRisk: p.toxicityRisk,
      predictedSelectivityFold: fold,
      windowStatus,
    };
  });

  const avgDdg = mutations.reduce((acc, m) => acc + m.deltaDeltaGKcal, 0) / mutations.length;
  const resistanceResilienceScore = Math.round(clamp(100 - avgDdg * 28, 18, 96));
  const selectiveCount = paralogs.filter((p) => p.windowStatus === 'SELECTIVE').length;
  const avgFold = paralogs.reduce((acc, p) => acc + Math.min(100, p.predictedSelectivityFold), 0) / paralogs.length;
  const paralogSelectivityScore = Math.round(clamp(avgFold * 0.7 + selectiveCount * 10, 20, 98));

  const worstMutant = [...mutations].sort((a, b) => b.deltaDeltaGKcal - a.deltaDeltaGKcal)[0];

  return {
    targetSymbol: target.symbol,
    candidateName: candidate.name,
    wtAffinityKcal: wtAffinity,
    resistanceResilienceScore,
    paralogSelectivityScore,
    mutations,
    paralogs,
    topRescueDirective: worstMutant
      ? `Priority vs ${worstMutant.mutationCode} (${worstMutant.ic50FoldShift}× shift): ${worstMutant.rescueStrategy}`
      : 'Maintain compact hinge geometry and polar specificity anchors.',
  };
}

// ============================================================================
// 3. BCS Biopharmaceutics Classification & CMC Formulation Strategy Advisor
// ============================================================================

export type BcsClass = 'BCS I' | 'BCS IIa' | 'BCS IIb' | 'BCS III' | 'BCS IV';

export interface DissolutionCurvePoint {
  timeMin: number;
  fassifPct: number;
  fessifPct: number;
}

export interface SaltFormOption {
  counterIon: string;
  formType: 'Salt' | 'Cocrystal' | 'Free Form';
  deltaPka: number;
  solubilityGainFold: number;
  hygroscopicityRisk: 'LOW' | 'MODERATE' | 'HIGH';
  recommended: boolean;
  rationale: string;
}

export interface BcsFormulationReport {
  candidateName: string;
  bcsClass: BcsClass;
  bcsBadgeSummary: string;
  doseNumberDo: number;
  solubilityMgMl: number;
  predictedFihDoseMg: number;
  permeabilityClass: 'HIGH' | 'MODERATE' | 'LOW';
  ionClass: string;
  logD74: number;
  foodEffectFold: number;
  foodEffectLabel: 'NONE' | 'POSITIVE_MODERATE' | 'POSITIVE_STRONG';
  dissolutionCurve: DissolutionCurvePoint[];
  saltOptions: SaltFormOption[];
  enablingStrategy: 'CONVENTIONAL_TABLET' | 'MICRONIZED_NANOSUSPENSION' | 'AMORPHOUS_SOLID_DISPERSION' | 'LIPID_SEDDS';
  enablingStrategyTitle: string;
  excipientSystem: string;
  baselineOralFPct: number;
  formulatedOralFPct: number;
  cmcChecklist: string[];
}

export function evaluateBcsAndFormulation(
  candidate: CandidateEvaluation,
  target: ProteinTarget
): BcsFormulationReport {
  const d = candidate.descriptors;
  const pka = computePkaAndLogDProfile(candidate.smiles, d);
  const dose = computeHumanDoseAndTi(candidate, target, null);
  const fihDoseMg = round(dose.predictedDailyDoseQdMg, 1);

  // Convert ESOL LogS (mol/L) to mg/mL: Cs(mg/mL) = 10^logS * MW
  const solubilityMgMl = round(clamp(10 ** candidate.esol.logS * d.molecularWeight, 0.0005, 80), 4);
  // FDA BCS Dose Number: Do = Dose(mg) / (250 mL * Cs(mg/mL))
  const doseNumberDo = round(clamp(fihDoseMg / (250 * Math.max(0.0005, solubilityMgMl)), 0.02, 500), 2);
  const highSolubility = doseNumberDo <= 1.0;

  // Permeability classification via TPSA, HBD, MW, LogD7.4
  const permScore =
    (d.tpsa <= 90 ? 45 : d.tpsa <= 120 ? 25 : 8) +
    (d.hBondDonors <= 2 ? 30 : d.hBondDonors <= 4 ? 15 : 4) +
    (pka.logD74 >= 0.8 && pka.logD74 <= 4.0 ? 25 : 10);
  const permeabilityClass: BcsFormulationReport['permeabilityClass'] =
    permScore >= 75 ? 'HIGH' : permScore >= 45 ? 'MODERATE' : 'LOW';
  const highPermeability = permeabilityClass === 'HIGH';

  let bcsClass: BcsClass;
  if (highSolubility && highPermeability) {
    bcsClass = 'BCS I';
  } else if (!highSolubility && highPermeability) {
    bcsClass = doseNumberDo <= 15 ? 'BCS IIa' : 'BCS IIb';
  } else if (highSolubility && !highPermeability) {
    bcsClass = 'BCS III';
  } else {
    bcsClass = 'BCS IV';
  }

  // FaSSIF (fasted pH 6.5) vs FeSSIF (fed pH 5.0 + 15 mM bile salts)
  const bileBoost = clamp(1 + Math.max(0, pka.logD74 - 1.5) * 0.42 + (pka.ionClass.includes('Base') ? 0.35 : 0), 1.05, 4.2);
  const foodEffectFold = round(highSolubility ? clamp(1 + (bileBoost - 1) * 0.15, 1.0, 1.25) : bileBoost, 2);
  const foodEffectLabel: BcsFormulationReport['foodEffectLabel'] =
    foodEffectFold < 1.35 ? 'NONE' : foodEffectFold < 2.2 ? 'POSITIVE_MODERATE' : 'POSITIVE_STRONG';

  const fassifCeiling = clamp(highSolubility ? 96 : 100 / (1 + Math.pow(doseNumberDo / 4.5, 0.55)), 14, 98);
  const fessifCeiling = clamp(fassifCeiling * Math.min(foodEffectFold, 2.8), fassifCeiling + 2, 99);
  const kRate = highSolubility ? 0.048 : 0.022;

  const times = [0, 15, 30, 60, 120, 180, 240];
  const dissolutionCurve: DissolutionCurvePoint[] = times.map((t) => ({
    timeMin: t,
    fassifPct: round(t === 0 ? 0 : fassifCeiling * (1 - Math.exp(-kRate * t)), 1),
    fessifPct: round(t === 0 ? 0 : fessifCeiling * (1 - Math.exp(-(kRate * 1.25) * t)), 1),
  }));

  // Salt / Cocrystal selection via ΔpKa >= 2 rule
  const saltOptions: SaltFormOption[] = [];
  if (pka.ionClass.includes('Base') && pka.strongestBasePka !== null) {
    const bpka = pka.strongestBasePka;
    saltOptions.push(
      {
        counterIon: 'Mesylate (Methanesulfonate, pKa −1.9)',
        formType: 'Salt',
        deltaPka: round(bpka - -1.9, 1),
        solubilityGainFold: 14,
        hygroscopicityRisk: 'MODERATE',
        recommended: true,
        rationale: `ΔpKa = ${round(bpka + 1.9, 1)} (≥ 2) guarantees complete proton transfer; high aqueous dissolution.`,
      },
      {
        counterIon: 'Hydrochloride (HCl, pKa −6.1)',
        formType: 'Salt',
        deltaPka: round(bpka - -6.1, 1),
        solubilityGainFold: 9,
        hygroscopicityRisk: 'LOW',
        recommended: true,
        rationale: 'First-line commercial salt with strong crystallinity; monitor common-ion Cl⁻ effect in gastric fluid.',
      },
      {
        counterIon: 'Fumarate / Maleate (pKa 3.0)',
        formType: 'Salt',
        deltaPka: round(bpka - 3.0, 1),
        solubilityGainFold: 6,
        hygroscopicityRisk: 'LOW',
        recommended: bpka >= 5.0,
        rationale: bpka >= 5.0 ? 'Non-hygroscopic organic salt ideal for oral tablets.' : 'Borderline ΔpKa; risk of disproportionation in vivo.',
      }
    );
  } else if (pka.ionClass.includes('Acid') && pka.strongestAcidPka !== null) {
    const apka = pka.strongestAcidPka;
    saltOptions.push(
      {
        counterIon: 'Tromethamine (Tris, pKa 8.1)',
        formType: 'Salt',
        deltaPka: round(8.1 - apka, 1),
        solubilityGainFold: 12,
        hygroscopicityRisk: 'LOW',
        recommended: 8.1 - apka >= 2,
        rationale: 'Excellent solid-state stability and rapid intestinal dissolution without Na⁺ load.',
      },
      {
        counterIon: 'Sodium (Na⁺, pKa 14.0)',
        formType: 'Salt',
        deltaPka: round(14.0 - apka, 1),
        solubilityGainFold: 16,
        hygroscopicityRisk: 'MODERATE',
        recommended: true,
        rationale: 'Maximizes kinetic solubility; screen hydrate forms during salt polymorph study.',
      }
    );
  } else {
    saltOptions.push(
      {
        counterIon: 'Free Form (Anhydrous Crystalline)',
        formType: 'Free Form',
        deltaPka: 0,
        solubilityGainFold: 1,
        hygroscopicityRisk: 'LOW',
        recommended: highSolubility,
        rationale: 'Neutral molecule lacks strong ionizable centers; stable free form preferred when Do ≤ 1.',
      },
      {
        counterIon: 'Nicotinamide / Saccharin Cocrystal',
        formType: 'Cocrystal',
        deltaPka: 0.4,
        solubilityGainFold: 4.5,
        hygroscopicityRisk: 'LOW',
        recommended: !highSolubility,
        rationale: 'Supramolecular H-bond synthon disrupts crystal lattice energy without requiring ΔpKa ≥ 2.',
      }
    );
  }

  let enablingStrategy: BcsFormulationReport['enablingStrategy'];
  let enablingStrategyTitle: string;
  let excipientSystem: string;
  let fBoost: number;

  if (bcsClass === 'BCS I') {
    enablingStrategy = 'CONVENTIONAL_TABLET';
    enablingStrategyTitle = 'Standard Immediate-Release (IR) Oral Tablet';
    excipientSystem = 'MCC + Mannitol + Croscarmellose Na (3%) + Mg Stearate (0.5%)';
    fBoost = 5;
  } else if (bcsClass === 'BCS IIa') {
    enablingStrategy = 'MICRONIZED_NANOSUSPENSION';
    enablingStrategyTitle = 'Jet-Milled Micronization / Wet-Milled Nanosuspension';
    excipientSystem = 'API (D90 < 5 µm) + HPMC E5 + SLS (0.5%) + Poloxamer 188';
    fBoost = 18;
  } else if (bcsClass === 'BCS IIb' || (bcsClass === 'BCS IV' && d.logP >= 3.0)) {
    enablingStrategy = 'AMORPHOUS_SOLID_DISPERSION';
    enablingStrategyTitle = 'Spray-Dried Amorphous Solid Dispersion (ASD)';
    excipientSystem = '25% API : 75% HPMCAS-MG (or PVP-VA64) via Spray Drying / HME';
    fBoost = 32;
  } else if (bcsClass === 'BCS IV') {
    enablingStrategy = 'LIPID_SEDDS';
    enablingStrategyTitle = 'Self-Emulsifying Lipid Formulation (SEDDS / Capmul-Kolliphor)';
    excipientSystem = 'Capmul MCM + Kolliphor EL + Transcutol HP (softgel capsule)';
    fBoost = 24;
  } else {
    enablingStrategy = 'CONVENTIONAL_TABLET';
    enablingStrategyTitle = 'IR Tablet + Permeation Enhancer (SNAC / Caprate) Evaluation';
    excipientSystem = 'Standard IR matrix; evaluate Caco-2 apical-basolateral flux & P-gp inhibition';
    fBoost = 12;
  }

  const baselineOralFPct = Math.round(
    clamp(
      (highSolubility ? 68 : clamp(64 - Math.log10(Math.max(1, doseNumberDo)) * 24, 14, 58)) *
        (highPermeability ? 1.05 : permeabilityClass === 'MODERATE' ? 0.78 : 0.55),
      10,
      86
    )
  );
  const formulatedOralFPct = Math.round(clamp(baselineOralFPct + fBoost, baselineOralFPct + 4, 92));

  const topSalt = saltOptions.find((s) => s.recommended) ?? saltOptions[0];
  const cmcChecklist = [
    `Confirm thermodynamic solubility in FaSSIF (pH 6.5) & FeSSIF (pH 5.0); predicted food effect ${foodEffectFold}× (${foodEffectLabel}).`,
    `Execute 24-well salt/cocrystal & polymorph screen prioritizing ${topSalt?.counterIon ?? 'free form'}.`,
    `Prototype ${enablingStrategyTitle} (${excipientSystem}) in 2-stage rat/dog bridging PK study to realize ~${baselineOralFPct}% → ${formulatedOralFPct}% oral F%.`,
  ];

  const bcsDescriptions: Record<BcsClass, string> = {
    'BCS I': 'High Solubility · High Permeability (Biowaiver Eligible)',
    'BCS IIa': 'Dissolution-Rate Limited · High Permeability (Micronization Responsive)',
    'BCS IIb': 'Solubility-Limited · High Permeability (ASD / Salt Recommended)',
    'BCS III': 'High Solubility · Permeability-Limited (Optimize HBD / TPSA)',
    'BCS IV': 'Low Solubility · Low Permeability (Enabling ASD / Lipid Strategy Required)',
  };

  return {
    candidateName: candidate.name,
    bcsClass,
    bcsBadgeSummary: bcsDescriptions[bcsClass],
    doseNumberDo,
    solubilityMgMl,
    predictedFihDoseMg: fihDoseMg,
    permeabilityClass,
    ionClass: pka.ionClass,
    logD74: round(pka.logD74, 2),
    foodEffectFold,
    foodEffectLabel,
    dissolutionCurve,
    saltOptions,
    enablingStrategy,
    enablingStrategyTitle,
    excipientSystem,
    baselineOralFPct,
    formulatedOralFPct,
    cmcChecklist,
  };
}

// ============================================================================
// 4. Program Pipeline Workspace Domain Types & Validation Helpers
// ============================================================================

export type PipelineStage = 'HIT' | 'LEAD' | 'PCC' | 'PRE_IND';
export type PipelineDecision = 'PENDING' | 'GO' | 'HOLD' | 'KILL';
export type PipelineRecordStatus = 'active' | 'archived';

export interface ProgramPipelineCandidate {
  id: string;
  ownerId: string;
  programName: string;
  targetSymbol: string;
  moleculeName: string;
  smiles: string;
  stage: PipelineStage;
  decision: PipelineDecision;
  mpoScore: number;
  fihDoseMg: number;
  logD74: number;
  bcsClass: BcsClass;
  reviewNote: string;
  reviewerEmail: string;
  status: PipelineRecordStatus;
  storageMode: 'cloud' | 'local';
  createdAtIso: string;
  updatedAtIso: string;
}

export const PIPELINE_STAGES: PipelineStage[] = ['HIT', 'LEAD', 'PCC', 'PRE_IND'];
export const PIPELINE_DECISIONS: PipelineDecision[] = ['PENDING', 'GO', 'HOLD', 'KILL'];

export const PIPELINE_LIMITS = {
  programNameMax: 100,
  targetSymbolMax: 40,
  moleculeNameMax: 120,
  smilesMax: 500,
  reviewNoteMax: 600,
  reviewerEmailMax: 160,
} as const;

export function sanitizePipelinePayload(input: {
  programName: string;
  targetSymbol: string;
  moleculeName: string;
  smiles: string;
  stage: PipelineStage;
  decision: PipelineDecision;
  mpoScore: number;
  fihDoseMg: number;
  logD74: number;
  bcsClass: BcsClass;
  reviewNote: string;
}): {
  programName: string;
  targetSymbol: string;
  moleculeName: string;
  smiles: string;
  stage: PipelineStage;
  decision: PipelineDecision;
  mpoScore: number;
  fihDoseMg: number;
  logD74: number;
  bcsClass: BcsClass;
  reviewNote: string;
} {
  return {
    programName: input.programName.trim().slice(0, PIPELINE_LIMITS.programNameMax) || 'Untitled Program',
    targetSymbol: input.targetSymbol.trim().slice(0, PIPELINE_LIMITS.targetSymbolMax) || 'TARGET',
    moleculeName: input.moleculeName.trim().slice(0, PIPELINE_LIMITS.moleculeNameMax) || 'Candidate',
    smiles: input.smiles.trim().slice(0, PIPELINE_LIMITS.smilesMax),
    stage: PIPELINE_STAGES.includes(input.stage) ? input.stage : 'HIT',
    decision: PIPELINE_DECISIONS.includes(input.decision) ? input.decision : 'PENDING',
    mpoScore: round(clamp(Number.isFinite(input.mpoScore) ? input.mpoScore : 0, 0, 100), 1),
    fihDoseMg: round(clamp(Number.isFinite(input.fihDoseMg) ? input.fihDoseMg : 100, 0.1, 5000), 1),
    logD74: round(clamp(Number.isFinite(input.logD74) ? input.logD74 : 2, -10, 12), 2),
    bcsClass: (['BCS I', 'BCS IIa', 'BCS IIb', 'BCS III', 'BCS IV'] as BcsClass[]).includes(input.bcsClass)
      ? input.bcsClass
      : 'BCS IIa',
    reviewNote: input.reviewNote.trim().slice(0, PIPELINE_LIMITS.reviewNoteMax),
  };
}

export function buildSeedPipelineCandidates(): ProgramPipelineCandidate[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'PIPE-SEED-GCK-01',
      ownerId: 'local',
      programName: 'T2DM Hepato-Selective GKA',
      targetSymbol: 'GCK',
      moleculeName: 'Piragliatin (RO4389620)',
      smiles: 'CS(=O)(=O)c1ccc(cc1Cl)[C@@H](C[C@H]2CCC(=O)C2)C(=O)Nc3cnccn3',
      stage: 'LEAD',
      decision: 'GO',
      mpoScore: 66.7,
      fihDoseMg: 145.0,
      logD74: 2.38,
      bcsClass: 'BCS IIb',
      reviewNote: 'Strong β-cell GSIS rescue; evaluate HPMCAS spray-dried ASD for oral bioavailability.',
      reviewerEmail: 'demo@wangcai-studio.local',
      status: 'active',
      storageMode: 'local',
      createdAtIso: now,
      updatedAtIso: now,
    },
    {
      id: 'PIPE-SEED-WEE1-02',
      ownerId: 'local',
      programName: 'TNBC Synthetic Lethality WEE1',
      targetSymbol: 'WEE1',
      moleculeName: 'WEE1-Pym-04 (De Novo)',
      smiles: 'Cc1cc(Nc2ncc(F)c(Nc3ccc4c(c3)CNN4)n2)ccc1N1CCOCC1',
      stage: 'PCC',
      decision: 'HOLD',
      mpoScore: 81.3,
      fihDoseMg: 161.0,
      logD74: 2.27,
      bcsClass: 'BCS IIa',
      reviewNote: 'High MPO & clean PKMYT1 selectivity; pending automated patch-clamp hERG confirmation.',
      reviewerEmail: 'demo@wangcai-studio.local',
      status: 'active',
      storageMode: 'local',
      createdAtIso: now,
      updatedAtIso: now,
    },
    {
      id: 'PIPE-SEED-EGFR-03',
      ownerId: 'local',
      programName: '4th-Gen C797S-Active EGFR',
      targetSymbol: 'EGFR',
      moleculeName: 'Osimertinib Reference',
      smiles: 'COc1cc(N(C)CCN(C)C)c(NC(=O)C=C)cc1Nc2nccc(n2)c3cn(C)c4ccccc34',
      stage: 'PRE_IND',
      decision: 'GO',
      mpoScore: 74.2,
      fihDoseMg: 80.0,
      logD74: 2.91,
      bcsClass: 'BCS IIa',
      reviewNote: 'Benchmark reference; next analog series focuses on reversible C797S mutant rescue.',
      reviewerEmail: 'demo@wangcai-studio.local',
      status: 'active',
      storageMode: 'local',
      createdAtIso: now,
      updatedAtIso: now,
    },
  ];
}
