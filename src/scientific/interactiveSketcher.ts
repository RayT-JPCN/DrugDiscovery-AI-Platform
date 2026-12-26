import { analyzeMolecule } from './smiles';
import { evaluateAndRankCandidates } from './predictions';
import { SCIENTIFIC_RAG_CORPUS } from './datasets';
import { graphToSmiles, mutateAtomInGraphToSmiles } from './v117Engine';
import type { CandidateEvaluation, MolecularGraph, ProteinTarget } from './types';

export type SketcherElement = 'C' | 'N' | 'O' | 'F' | 'Cl' | 'S';

export type SketcherRGroupId =
  | 'F'
  | 'CF3'
  | 'OH'
  | 'OMe'
  | 'COOH'
  | 'CN'
  | 'CH3'
  | 'NH2'
  | 'MORPH'
  | 'PYRAZOLE';

export interface SketcherRGroupOption {
  id: SketcherRGroupId;
  symbol: string;
  labelZh: string;
  labelEn: string;
  hintZh: string;
  hintEn: string;
}

export const SKETCHER_RGROUP_OPTIONS: SketcherRGroupOption[] = [
  { id: 'F', symbol: '-F', labelZh: '氟 (-F)', labelEn: 'Fluoro (-F)', hintZh: '阻断代谢软点', hintEn: 'Blocks CYP oxidation' },
  { id: 'CF3', symbol: '-CF₃', labelZh: '三氟甲基 (-CF₃)', labelEn: 'Trifluoromethyl', hintZh: '增强疏水亲和力', hintEn: 'Boosts lipophilic fit' },
  { id: 'OH', symbol: '-OH', labelZh: '羟基 (-OH)', labelEn: 'Hydroxyl (-OH)', hintZh: '提升水溶性与 HBD', hintEn: 'Raises LogS & HBD' },
  { id: 'OMe', symbol: '-OCH₃', labelZh: '甲氧基 (-OMe)', labelEn: 'Methoxy (-OMe)', hintZh: '温和调节极性/HBA', hintEn: 'Tunes polarity & HBA' },
  { id: 'COOH', symbol: '-COOH', labelZh: '羧基 (-COOH)', labelEn: 'Carboxylic Acid', hintZh: '显著增溶与极性锚定', hintEn: 'Strong solubility & salt bridge' },
  { id: 'CN', symbol: '-CN', labelZh: '氰基 (-CN)', labelEn: 'Cyano (-CN)', hintZh: '降 LogP / 增强偶极', hintEn: 'Lowers LogP & dipole' },
  { id: 'CH3', symbol: '-CH₃', labelZh: '甲基 (-Me)', labelEn: 'Methyl (-Me)', hintZh: '魔术甲基微调构象', hintEn: 'Magic methyl conformer fit' },
  { id: 'NH2', symbol: '-NH₂', labelZh: '氨基 (-NH₂)', labelEn: 'Amino (-NH₂)', hintZh: '新增氢键供体', hintEn: 'Adds H-bond donor' },
  { id: 'MORPH', symbol: '+Morph', labelZh: '吗啉环', labelEn: 'Morpholine', hintZh: '提 Fsp³ / 降 hERG', hintEn: 'Boosts Fsp³ & solubility' },
  { id: 'PYRAZOLE', symbol: '+Pyrz', labelZh: '吡唑环', labelEn: 'Pyrazole', hintZh: '极性杂环氢键骨架', hintEn: 'Polar H-bond heterocycle' },
];

export type SketcherEditAction =
  | { kind: 'replace_element'; element: SketcherElement }
  | { kind: 'attach_rgroup'; rgroup: SketcherRGroupId }
  | { kind: 'delete_atom' };

export interface SketcherEditResult {
  success: boolean;
  nextSmiles?: string;
  actionTag?: string;
  error?: string;
}

const MAX_VALENCE: Record<string, number> = {
  C: 4,
  N: 3,
  O: 2,
  S: 6,
  P: 5,
  F: 1,
  Cl: 1,
  Br: 1,
  I: 1,
};

function attachSubgraphToAtom(
  graph: MolecularGraph,
  atomId: number,
  rgroup: Exclude<SketcherRGroupId, 'F' | 'OH' | 'CN' | 'CH3' | 'NH2'>
): SketcherEditResult {
  const atoms = graph.atoms.map((a) => ({ ...a }));
  const bonds = graph.bonds.map((b) => ({ ...b }));
  const target = atoms.find((a) => a.id === atomId);
  if (!target) {
    return { success: false, error: `Atom #${atomId} not found` };
  }

  const incident = bonds.filter((b) => b.from === atomId || b.to === atomId);
  const bondOrderSum = incident.reduce((s, b) => s + (b.order === 1.5 ? 1.5 : b.order), 0);
  const maxVal = MAX_VALENCE[target.element] ?? 4;
  if (bondOrderSum + 1 > maxVal + 0.01) {
    return {
      success: false,
      error: `Atom #${atomId} (${target.element}) has no free valence for -${rgroup}`,
    };
  }

  let nextAtomId = Math.max(...atoms.map((a) => a.id)) + 1;
  let nextBondId = bonds.length > 0 ? Math.max(...bonds.map((b) => b.id)) + 1 : 0;

  const pushAtom = (element: string, aromatic = false, inRing = false, dx = 28, dy = 0): number => {
    const id = nextAtomId++;
    atoms.push({
      id,
      element,
      aromatic,
      charge: 0,
      degree: 1,
      implicitH: 0,
      inRing,
      x: target.x + dx,
      y: target.y + dy,
    });
    return id;
  };
  const pushBond = (from: number, to: number, order: 1 | 1.5 | 2 | 3 = 1, inRing = false) => {
    bonds.push({ id: nextBondId++, from, to, order, inRing });
  };

  if (rgroup === 'CF3') {
    const c = pushAtom('C');
    const f1 = pushAtom('F');
    const f2 = pushAtom('F');
    const f3 = pushAtom('F');
    pushBond(atomId, c, 1);
    pushBond(c, f1, 1);
    pushBond(c, f2, 1);
    pushBond(c, f3, 1);
  } else if (rgroup === 'OMe') {
    const o = pushAtom('O');
    const c = pushAtom('C');
    pushBond(atomId, o, 1);
    pushBond(o, c, 1);
  } else if (rgroup === 'COOH') {
    const c = pushAtom('C');
    const o1 = pushAtom('O');
    const o2 = pushAtom('O');
    pushBond(atomId, c, 1);
    pushBond(c, o1, 2);
    pushBond(c, o2, 1);
  } else if (rgroup === 'MORPH') {
    // 6-membered morpholine attached via N: N1-C-C-O-C-C-1
    const n = pushAtom('N', false, true);
    const c1 = pushAtom('C', false, true);
    const c2 = pushAtom('C', false, true);
    const o = pushAtom('O', false, true);
    const c3 = pushAtom('C', false, true);
    const c4 = pushAtom('C', false, true);
    pushBond(atomId, n, 1, false);
    pushBond(n, c1, 1, true);
    pushBond(c1, c2, 1, true);
    pushBond(c2, o, 1, true);
    pushBond(o, c3, 1, true);
    pushBond(c3, c4, 1, true);
    pushBond(c4, n, 1, true);
  } else if (rgroup === 'PYRAZOLE') {
    // 5-membered pyrazole attached via N1: N1-N=C-C=C-1
    const n1 = pushAtom('N', false, true);
    const n2 = pushAtom('N', false, true);
    const c3 = pushAtom('C', false, true);
    const c4 = pushAtom('C', false, true);
    const c5 = pushAtom('C', false, true);
    pushBond(atomId, n1, 1, false);
    pushBond(n1, n2, 1, true);
    pushBond(n2, c3, 2, true);
    pushBond(c3, c4, 1, true);
    pushBond(c4, c5, 2, true);
    pushBond(c5, n1, 1, true);
  }

  const candidateSmiles = graphToSmiles({ ...graph, atoms, bonds });
  const check = analyzeMolecule(candidateSmiles);
  if (!check.success) {
    return {
      success: false,
      error: `Edited structure (${candidateSmiles}) failed valence validation`,
    };
  }
  return {
    success: true,
    nextSmiles: check.descriptors.canonicalSmiles,
    actionTag: `#${atomId} +${rgroup}`,
  };
}

export function applySketcherEdit(
  smiles: string,
  atomId: number,
  action: SketcherEditAction
): SketcherEditResult {
  const parsed = analyzeMolecule(smiles);
  if (!parsed.success) {
    return { success: false, error: 'Parent SMILES is invalid' };
  }

  if (action.kind === 'replace_element') {
    const res = mutateAtomInGraphToSmiles(smiles, atomId, {
      kind: 'replace',
      element: action.element,
    });
    return {
      success: res.success,
      nextSmiles: res.nextSmiles,
      actionTag: res.label,
      error: res.error,
    };
  }

  if (action.kind === 'delete_atom') {
    const res = mutateAtomInGraphToSmiles(smiles, atomId, { kind: 'delete' });
    return {
      success: res.success,
      nextSmiles: res.nextSmiles,
      actionTag: res.label,
      error: res.error,
    };
  }

  // R-group attachment
  if (
    action.rgroup === 'F' ||
    action.rgroup === 'OH' ||
    action.rgroup === 'CN' ||
    action.rgroup === 'CH3' ||
    action.rgroup === 'NH2'
  ) {
    const res = mutateAtomInGraphToSmiles(smiles, atomId, {
      kind: 'attach',
      group: action.rgroup,
    });
    return {
      success: res.success,
      nextSmiles: res.nextSmiles,
      actionTag: res.label,
      error: res.error,
    };
  }

  return attachSubgraphToAtom(parsed.graph, atomId, action.rgroup);
}

export interface SketcherRadarAxis {
  key: 'mpo' | 'moa' | 'solubility' | 'safety' | 'qed';
  labelZh: string;
  labelEn: string;
  parentNorm: number; // 0..100
  editedNorm: number; // 0..100
}

export interface SketcherLiveComparison {
  parentEval: CandidateEvaluation;
  editedEval: CandidateEvaluation;
  deltaScore: number;
  deltaMoaScore: number;
  deltaLogS: number;
  deltaToxPct: number;
  deltaQed: number;
  deltaMw: number;
  deltaLogP: number;
  parentGckFold4mM: number | null;
  editedGckFold4mM: number | null;
  deltaGckFold4mM: number | null;
  radarAxes: SketcherRadarAxis[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round(v: number, digits = 2): number {
  const f = 10 ** digits;
  return Math.round(v * f) / f;
}

function normalizeEvalRadar(ev: CandidateEvaluation): Record<SketcherRadarAxis['key'], number> {
  const mpo = clamp(ev.compositeScore, 0, 100);
  const moa = clamp(ev.mechanismProfile?.moaScore ?? ev.compositeScore, 0, 100);
  // ESOL LogS typically ranges from -7 (poor) to 0 (excellent)
  const solubility = clamp(((ev.esol.logS + 7) / 7) * 100, 5, 100);
  const safety = clamp((1 - ev.tox21.overallRiskScore) * 100, 5, 100);
  const qed = clamp(ev.descriptors.qedEstimate * 100, 5, 100);
  return {
    mpo: Math.round(mpo),
    moa: Math.round(moa),
    solubility: Math.round(solubility),
    safety: Math.round(safety),
    qed: Math.round(qed),
  };
}

export function evaluateSketcherComparison(
  parentSmiles: string,
  editedSmiles: string,
  target: ProteinTarget,
  parentName = 'Parent',
  editedName = 'Edited'
): SketcherLiveComparison | null {
  const batch = evaluateAndRankCandidates(
    [
      { id: 'SK-PARENT', name: parentName, smiles: parentSmiles },
      { id: 'SK-EDITED', name: editedName, smiles: editedSmiles },
    ],
    target,
    SCIENTIFIC_RAG_CORPUS
  );

  const parentEval = batch.evaluations.find((e) => e.moleculeId === 'SK-PARENT');
  const editedEval = batch.evaluations.find((e) => e.moleculeId === 'SK-EDITED');
  if (!parentEval || !editedEval) return null;

  const pMoa = parentEval.mechanismProfile?.moaScore ?? parentEval.compositeScore;
  const eMoa = editedEval.mechanismProfile?.moaScore ?? editedEval.compositeScore;
  const pToxPct = parentEval.tox21.overallRiskScore * 100;
  const eToxPct = editedEval.tox21.overallRiskScore * 100;

  const parentGckFold4mM = parentEval.mechanismProfile?.gckKinetics?.foldOverWtAt4mM ?? null;
  const editedGckFold4mM = editedEval.mechanismProfile?.gckKinetics?.foldOverWtAt4mM ?? null;
  const deltaGckFold4mM =
    parentGckFold4mM !== null && editedGckFold4mM !== null
      ? round(editedGckFold4mM - parentGckFold4mM, 2)
      : null;

  const pRad = normalizeEvalRadar(parentEval);
  const eRad = normalizeEvalRadar(editedEval);

  const radarAxes: SketcherRadarAxis[] = [
    { key: 'mpo', labelZh: '综合 MPO', labelEn: 'MPO Score', parentNorm: pRad.mpo, editedNorm: eRad.mpo },
    { key: 'moa', labelZh: '靶点 MoA', labelEn: 'Target MoA', parentNorm: pRad.moa, editedNorm: eRad.moa },
    { key: 'solubility', labelZh: '水溶性 LogS', labelEn: 'Solubility', parentNorm: pRad.solubility, editedNorm: eRad.solubility },
    { key: 'safety', labelZh: '安全性', labelEn: 'Safety', parentNorm: pRad.safety, editedNorm: eRad.safety },
    { key: 'qed', labelZh: '类药性 QED', labelEn: 'QED', parentNorm: pRad.qed, editedNorm: eRad.qed },
  ];

  return {
    parentEval,
    editedEval,
    deltaScore: round(editedEval.compositeScore - parentEval.compositeScore, 1),
    deltaMoaScore: round(eMoa - pMoa, 1),
    deltaLogS: round(editedEval.esol.logS - parentEval.esol.logS, 2),
    deltaToxPct: round(eToxPct - pToxPct, 1),
    deltaQed: round(editedEval.descriptors.qedEstimate - parentEval.descriptors.qedEstimate, 3),
    deltaMw: round(editedEval.descriptors.molecularWeight - parentEval.descriptors.molecularWeight, 1),
    deltaLogP: round(editedEval.descriptors.logP - parentEval.descriptors.logP, 2),
    parentGckFold4mM,
    editedGckFold4mM,
    deltaGckFold4mM,
    radarAxes,
  };
}
