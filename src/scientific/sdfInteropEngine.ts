import { analyzeMolecule } from './smiles';
import {
  computeOffTargetSafetyPanel,
  computeSafetyStarRating,
  computeSynthesisFeasibility,
} from './discoveryEngine';
import { analyzeChiralityAndSaBreakdown } from './v129ReliabilityEngine';
import type { CandidateEvaluation, CandidateInputItem, ProteinTarget } from './types';

export interface ParsedSdfRecord {
  index: number;
  name: string;
  smiles: string;
  smilesSource: 'tag' | 'v2000-graph';
  atomCount: number;
  bondCount: number;
  properties: Record<string, string>;
  measuredIc50Nm?: number;
  measuredKiNm?: number;
  measuredLogS?: number;
}

export interface SdfBatchParseResult {
  records: ParsedSdfRecord[];
  validItems: CandidateInputItem[];
  invalidRecords: Array<{ index: number; name: string; reason: string }>;
  duplicateCount: number;
  detectedWetLabCount: number;
}

interface V2000Atom {
  idx: number; // 1-based
  element: string;
  x: number;
  y: number;
  z: number;
  charge: number;
}

interface V2000Bond {
  a1: number; // 1-based
  a2: number; // 1-based
  order: number; // 1, 2, 3, 4(aromatic)
}

const ORGANIC_SUBSET = new Set(['B', 'C', 'N', 'O', 'P', 'S', 'F', 'Cl', 'Br', 'I']);

function padLeft(str: string, width: number): string {
  return str.length >= width ? str.slice(0, width) : ' '.repeat(width - str.length) + str;
}

function padRight(str: string, width: number): string {
  return str.length >= width ? str.slice(0, width) : str + ' '.repeat(width - str.length);
}

/**
 * Reconstructs a valid SMILES string directly from MDL V2000 atom & bond tables
 * (supports rings, aromatic bond type 4, double/triple bonds, and branched graphs).
 */
export function v2000GraphToSmiles(atoms: V2000Atom[], bonds: V2000Bond[]): string | null {
  // Strip explicit hydrogens for clean heavy-atom SMILES
  const heavyAtoms = atoms.filter((a) => a.element.toUpperCase() !== 'H');
  if (heavyAtoms.length === 0) return null;

  const heavyIdxSet = new Set(heavyAtoms.map((a) => a.idx));
  const heavyBonds = bonds.filter((b) => heavyIdxSet.has(b.a1) && heavyIdxSet.has(b.a2));

  const aromaticAtomSet = new Set<number>();
  const adj = new Map<number, Array<{ to: number; order: number; bondIdx: number }>>();
  for (const a of heavyAtoms) adj.set(a.idx, []);

  heavyBonds.forEach((b, bondIdx) => {
    if (b.order === 4) {
      aromaticAtomSet.add(b.a1);
      aromaticAtomSet.add(b.a2);
    }
    adj.get(b.a1)?.push({ to: b.a2, order: b.order, bondIdx });
    adj.get(b.a2)?.push({ to: b.a1, order: b.order, bondIdx });
  });

  const visited = new Set<number>();
  const treeParent = new Map<number, number>();
  const ringClosures = new Map<number, Array<{ ringId: number; bondSymbol: string }>>();
  const ringOpenings = new Map<number, Array<{ ringId: number; bondSymbol: string }>>();
  const backEdgeSet = new Set<number>();
  let nextRingId = 1;

  const bondOrderSymbol = (order: number): string => {
    if (order === 2) return '=';
    if (order === 3) return '#';
    return '';
  };

  // Pass 1: DFS to find spanning forest and ring-closing back edges
  const dfsFindRings = (u: number, parent: number | null) => {
    visited.add(u);
    for (const edge of adj.get(u) ?? []) {
      if (edge.to === parent) continue;
      if (!visited.has(edge.to)) {
        treeParent.set(edge.to, u);
        dfsFindRings(edge.to, u);
      } else if (!backEdgeSet.has(edge.bondIdx)) {
        backEdgeSet.add(edge.bondIdx);
        const rid = nextRingId++;
        const sym = bondOrderSymbol(edge.order);
        if (!ringOpenings.has(edge.to)) ringOpenings.set(edge.to, []);
        ringOpenings.get(edge.to)!.push({ ringId: rid, bondSymbol: '' });
        if (!ringClosures.has(u)) ringClosures.set(u, []);
        ringClosures.get(u)!.push({ ringId: rid, bondSymbol: sym });
      }
    }
  };

  const components: number[] = [];
  for (const a of heavyAtoms) {
    if (!visited.has(a.idx)) {
      components.push(a.idx);
      dfsFindRings(a.idx, null);
    }
  }

  const formatAtom = (atomIdx: number): string => {
    const atom = heavyAtoms.find((a) => a.idx === atomIdx)!;
    const rawElem = atom.element.trim();
    const elem =
      rawElem.length >= 2
        ? rawElem[0].toUpperCase() + rawElem.slice(1).toLowerCase()
        : rawElem.toUpperCase();
    const isArom = aromaticAtomSet.has(atomIdx) && ['C', 'N', 'O', 'S', 'P'].includes(elem);
    if (isArom) {
      return elem.toLowerCase();
    }
    if (ORGANIC_SUBSET.has(elem) && atom.charge === 0) {
      return elem;
    }
    const chgStr =
      atom.charge > 0
        ? atom.charge === 1
          ? '+'
          : `+${atom.charge}`
        : atom.charge < 0
          ? atom.charge === -1
            ? '-'
            : `${atom.charge}`
          : '';
    return `[${elem}${chgStr}]`;
  };

  const formatRingDigit = (id: number): string => (id >= 10 ? `%${id}` : String(id));

  // Pass 2: Emit SMILES string per connected component
  const emitted = new Set<number>();
  const emitNode = (u: number): string => {
    emitted.add(u);
    let out = formatAtom(u);

    for (const ro of ringOpenings.get(u) ?? []) {
      out += ro.bondSymbol + formatRingDigit(ro.ringId);
    }
    for (const rc of ringClosures.get(u) ?? []) {
      out += rc.bondSymbol + formatRingDigit(rc.ringId);
    }

    const children = (adj.get(u) ?? []).filter(
      (e) => treeParent.get(e.to) === u && !emitted.has(e.to)
    );
    children.forEach((child, idx) => {
      const sym = bondOrderSymbol(child.order);
      const sub = sym + emitNode(child.to);
      if (idx < children.length - 1) {
        out += `(${sub})`;
      } else {
        out += sub;
      }
    });
    return out;
  };

  const compStrings = components.map((root) => emitNode(root)).filter(Boolean);
  if (compStrings.length === 0) return null;
  // Pick largest fragment if salt/counterion present
  compStrings.sort((a, b) => b.length - a.length);
  return compStrings[0];
}

function parseSingleV2000Block(block: string): {
  name: string;
  atoms: V2000Atom[];
  bonds: V2000Bond[];
  properties: Record<string, string>;
} | null {
  const lines = block.replace(/\r\n/g, '\n').split('\n');
  if (lines.length < 4) return null;

  // Locate counts line (leading atom/bond integer counts + V2000 suffix)
  let countsIdx = -1;
  for (let i = 0; i < Math.min(lines.length, 8); i++) {
    if (/^\s*\d+\s+\d+.*V2000\s*$/i.test(lines[i])) {
      countsIdx = i;
      break;
    }
  }
  if (countsIdx < 0 && lines.length >= 4) {
    const parts = lines[3].trim().split(/\s+/);
    if (parts.length >= 2 && /^\d+$/.test(parts[0]) && /^\d+$/.test(parts[1])) {
      countsIdx = 3;
    }
  }
  if (countsIdx < 0) return null;

  const titleLine = (lines[Math.max(0, countsIdx - 3)] ?? '').trim();
  const countsLine = lines[countsIdx];
  const atomCount = parseInt(countsLine.slice(0, 3).trim(), 10);
  const bondCount = parseInt(countsLine.slice(3, 6).trim(), 10);

  if (!Number.isFinite(atomCount) || atomCount <= 0 || atomCount > 300) return null;
  if (!Number.isFinite(bondCount) || bondCount < 0 || bondCount > 400) return null;

  const atoms: V2000Atom[] = [];
  for (let i = 0; i < atomCount; i++) {
    const line = lines[countsIdx + 1 + i];
    if (!line) break;
    const x = parseFloat(line.slice(0, 10).trim());
    const y = parseFloat(line.slice(10, 20).trim());
    const z = parseFloat(line.slice(20, 30).trim());
    const element = (line.slice(31, 34).trim() || line.trim().split(/\s+/)[3] || 'C').replace(/[^A-Za-z]/g, '');
    if (!element) continue;
    atoms.push({
      idx: i + 1,
      element,
      x: Number.isFinite(x) ? x : 0,
      y: Number.isFinite(y) ? y : 0,
      z: Number.isFinite(z) ? z : 0,
      charge: 0,
    });
  }

  const bonds: V2000Bond[] = [];
  const bondStart = countsIdx + 1 + atomCount;
  for (let i = 0; i < bondCount; i++) {
    const line = lines[bondStart + i];
    if (!line) break;
    const a1 = parseInt(line.slice(0, 3).trim(), 10);
    const a2 = parseInt(line.slice(3, 6).trim(), 10);
    const order = parseInt(line.slice(6, 9).trim(), 10);
    if (Number.isFinite(a1) && Number.isFinite(a2) && Number.isFinite(order)) {
      bonds.push({ a1, a2, order: Math.max(1, Math.min(4, order)) });
    }
  }

  // Parse SDF data tags (>  <TAG_NAME>)
  const properties: Record<string, string> = {};
  let currentTag: string | null = null;
  const tagLines: string[] = [];
  const flushTag = () => {
    if (currentTag) {
      properties[currentTag] = tagLines.join('\n').trim();
    }
    currentTag = null;
    tagLines.length = 0;
  };

  for (let i = bondStart + bondCount; i < lines.length; i++) {
    const line = lines[i];
    const m = line.match(/^>\s*<([^>]+)>/);
    if (m) {
      flushTag();
      currentTag = m[1].trim();
      continue;
    }
    if (currentTag) {
      if (line.trim() === '') {
        flushTag();
      } else {
        tagLines.push(line.trim());
      }
    }
  }
  flushTag();

  const propName =
    properties['NAME'] ||
    properties['Name'] ||
    properties['COMPOUND_NAME'] ||
    properties['MOLECULE_NAME'] ||
    properties['ID'] ||
    '';

  return {
    name: (titleLine || propName || '').slice(0, 80),
    atoms,
    bonds,
    properties,
  };
}

function extractNumericProperty(
  props: Record<string, string>,
  candidateKeys: string[]
): number | undefined {
  const lowerMap = new Map<string, string>();
  for (const [k, v] of Object.entries(props)) {
    lowerMap.set(k.toLowerCase().replace(/[\s\-_]/g, ''), v);
  }
  for (const key of candidateKeys) {
    const val = lowerMap.get(key.toLowerCase().replace(/[\s\-_]/g, ''));
    if (val !== undefined) {
      const m = val.match(/-?\d+(\.\d+)?/);
      if (m) {
        const n = parseFloat(m[0]);
        if (Number.isFinite(n)) return n;
      }
    }
  }
  return undefined;
}

/**
 * Parses a single .mol or multi-molecule .sdf (MDL V2000) payload into validated
 * workspace candidates + extracted wet-lab/property tags.
 */
export function parseSdfOrMolV2000(
  rawText: string,
  existingSmiles: string[] = [],
  maxTotal = 500
): SdfBatchParseResult {
  const blocks = rawText
    .split(/\$\$\$\$/)
    .map((b) => b.trim())
    .filter((b) => b.length > 10 && (/V2000/i.test(b) || /M\s+END/i.test(b)));

  const records: ParsedSdfRecord[] = [];
  const validItems: CandidateInputItem[] = [];
  const invalidRecords: Array<{ index: number; name: string; reason: string }> = [];
  const seenSmiles = new Set<string>(existingSmiles.map((s) => s.trim()));
  let duplicateCount = 0;
  let detectedWetLabCount = 0;

  blocks.forEach((block, idx) => {
    const parsed = parseSingleV2000Block(block);
    if (!parsed) {
      invalidRecords.push({
        index: idx + 1,
        name: `Record #${idx + 1}`,
        reason: 'Unsupported or malformed MDL V2000 block',
      });
      return;
    }

    const name = parsed.name || `SDF-Mol-${idx + 1}`;
    const tagSmiles =
      parsed.properties['SMILES'] ||
      parsed.properties['CANONICAL_SMILES'] ||
      parsed.properties['Smiles'] ||
      parsed.properties['smiles'] ||
      '';

    let finalSmiles = '';
    let smilesSource: 'tag' | 'v2000-graph' = 'v2000-graph';

    if (tagSmiles.trim()) {
      const checkTag = analyzeMolecule(tagSmiles.trim(), { name });
      if (checkTag.success) {
        finalSmiles = checkTag.descriptors.canonicalSmiles || tagSmiles.trim();
        smilesSource = 'tag';
      }
    }

    if (!finalSmiles) {
      const rebuilt = v2000GraphToSmiles(parsed.atoms, parsed.bonds);
      if (rebuilt) {
        const checkRebuilt = analyzeMolecule(rebuilt, { name });
        if (checkRebuilt.success) {
          finalSmiles = checkRebuilt.descriptors.canonicalSmiles || rebuilt;
          smilesSource = 'v2000-graph';
        }
      }
    }

    if (!finalSmiles) {
      invalidRecords.push({
        index: idx + 1,
        name,
        reason: 'Could not derive valid SMILES from V2000 connectivity table',
      });
      return;
    }

    const measuredIc50Nm = extractNumericProperty(parsed.properties, [
      'IC50_NM',
      'IC50',
      'MEASURED_IC50_NM',
      'BIO_IC50',
    ]);
    const measuredKiNm = extractNumericProperty(parsed.properties, ['KI_NM', 'KI', 'MEASURED_KI_NM']);
    const measuredLogS = extractNumericProperty(parsed.properties, ['LOGS', 'ESOL_LOGS', 'MEASURED_LOGS']);

    if (measuredIc50Nm !== undefined || measuredKiNm !== undefined || measuredLogS !== undefined) {
      detectedWetLabCount += 1;
    }

    records.push({
      index: idx + 1,
      name,
      smiles: finalSmiles,
      smilesSource,
      atomCount: parsed.atoms.length,
      bondCount: parsed.bonds.length,
      properties: parsed.properties,
      measuredIc50Nm,
      measuredKiNm,
      measuredLogS,
    });

    if (seenSmiles.has(finalSmiles)) {
      duplicateCount += 1;
      return;
    }
    if (existingSmiles.length + validItems.length >= maxTotal) {
      return;
    }
    seenSmiles.add(finalSmiles);
    validItems.push({
      id: `sdf-${Date.now()}-${idx + 1}`,
      name,
      smiles: finalSmiles,
    });
  });

  return {
    records,
    validItems,
    invalidRecords,
    duplicateCount,
    detectedWetLabCount,
  };
}

/**
 * Generates an industry-standard MDL V2000 multi-molecule .sdf library carrying
 * full biotech R&D predictive tags (MPO, SafetyScreen stars/alerts, docking, SA, FTO, chirality)
 * ready for Schrödinger Maestro, MOE, ChemDraw, and DataWarrior.
 */
export function exportEnrichedLibrarySdf(params: {
  evaluations: CandidateEvaluation[];
  target: ProteinTarget;
  appVersion: string;
}): { filename: string; content: string; recordCount: number } {
  const { evaluations, target, appVersion } = params;
  const dateStr = new Date().toISOString().slice(0, 10);
  const safeTarget = target.symbol.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24) || 'TARGET';
  const blocks: string[] = [];

  for (const ev of evaluations) {
    const parsed = analyzeMolecule(ev.smiles, { name: ev.name });
    if (!parsed.success) continue;

    const sa = computeSynthesisFeasibility(ev.smiles, ev.descriptors);
    const chirality = analyzeChiralityAndSaBreakdown(ev.smiles, sa.saScore);
    const safety = computeSafetyStarRating(
      computeOffTargetSafetyPanel(ev.smiles, ev.descriptors, ev.tox21)
    );

    const atoms = parsed.graph.atoms;
    const bonds = parsed.graph.bonds;
    const atomIdxMap = new Map<number, number>();
    atoms.forEach((a, i) => atomIdxMap.set(a.id, i + 1));

    const lines: string[] = [
      ev.name.slice(0, 72),
      `  WangcaiStudio-AI4S-${appVersion}`,
      `  Target: ${target.symbol} (${target.uniprotId}) | Research Export`,
      `${padLeft(String(atoms.length), 3)}${padLeft(String(bonds.length), 3)}  0  0  0  0  0  0  0  0999 V2000`,
    ];

    for (const a of atoms) {
      lines.push(
        `${padLeft(a.x.toFixed(4), 10)}${padLeft(a.y.toFixed(4), 10)}${padLeft('0.0000', 10)} ${padRight(a.element, 3)} 0  0  0  0  0  0  0  0  0  0  0  0`
      );
    }
    for (const b of bonds) {
      const i1 = atomIdxMap.get(b.from);
      const i2 = atomIdxMap.get(b.to);
      if (!i1 || !i2) continue;
      const bType = b.order === 1.5 ? 4 : Math.max(1, Math.min(3, Math.round(b.order)));
      lines.push(`${padLeft(String(i1), 3)}${padLeft(String(i2), 3)}${padLeft(String(bType), 3)}  0  0  0  0`);
    }
    lines.push('M  END');

    const tags: Record<string, string | number> = {
      MOLECULE_ID: ev.moleculeId,
      TARGET_SYMBOL: target.symbol,
      SMILES: ev.smiles,
      FORMULA: ev.descriptors.formula,
      MW: ev.descriptors.molecularWeight.toFixed(2),
      CLOGP: ev.descriptors.logP.toFixed(2),
      TPSA: ev.descriptors.tpsa.toFixed(1),
      QED: ev.descriptors.qedEstimate.toFixed(3),
      MPO_SCORE: ev.compositeScore.toFixed(1),
      PRIORITY_TIER: ev.priorityTier,
      SA_SCORE: sa.saScore.toFixed(2),
      CHIRAL_CENTERS: chirality.specifiedStereoCenters,
      STEREO_LABEL: chirality.stereochemistryLabelEn,
      SAFETY_STARS: `${safety.stars}/5`,
      SAFETY_ALERTS: `${safety.alertCount}/8`,
      ESOL_LOGS: ev.esol.logS.toFixed(2),
      TOX21_RISK_PCT: Math.round(ev.tox21.overallRiskScore * 100),
      EXPORT_VERSION: appVersion,
      EXPORT_DATE: dateStr,
    };

    for (const [k, v] of Object.entries(tags)) {
      lines.push(`>  <${k}>`);
      lines.push(String(v));
      lines.push('');
    }
    lines.push('$$$$');
    blocks.push(lines.join('\n'));
  }

  return {
    filename: `${dateStr}_${safeTarget}_Enriched_Library.sdf`,
    content: blocks.join('\n') + '\n',
    recordCount: blocks.length,
  };
}

/**
 * Generates a realistic 5-compound MDL V2000 .sdf sample carrying wet-lab IC50 tags
 * so researchers can immediately test drag-and-drop / one-click SDF import.
 */
export function buildSampleBenchmarksSdf(): string {
  const samples = [
    { name: 'SDF-Lead-Imatinib-Core', smiles: 'Cc1ccc(NC(=O)c2ccc(CN3CCN(C)CC3)cc2)cc1Nc4nccc(n4)c5cccnc5', ic50: 14.2, logS: -4.1 },
    { name: 'SDF-Lead-Erlotinib-Analog', smiles: 'COCCOc1cc2ncnc(Nc3cccc(C#C)c3)c2cc1OCCOC', ic50: 21.8, logS: -3.9 },
    { name: 'SDF-Lead-Gefitinib-Core', smiles: 'COc1cc2ncnc(Nc3ccc(F)c(Cl)c3)c2cc1OCCCN4CCOCC4', ic50: 18.5, logS: -4.4 },
    { name: 'SDF-Frag-Aminopyrimidine', smiles: 'Nc1nccc(n1)c2ccc(F)cc2', ic50: 420.0, logS: -2.1 },
    { name: 'SDF-Frag-Indazole-Hinge', smiles: 'Cc1ccc2[nH]ncc2c1C(=O)NC3CC3', ic50: 185.0, logS: -2.6 },
  ];

  const blocks: string[] = [];
  for (const s of samples) {
    const parsed = analyzeMolecule(s.smiles, { name: s.name });
    if (!parsed.success) continue;
    const atoms = parsed.graph.atoms;
    const bonds = parsed.graph.bonds;
    const map = new Map<number, number>();
    atoms.forEach((a, i) => map.set(a.id, i + 1));
    const lines = [
      s.name,
      '  WangcaiStudio-Sample-SDF-V2000',
      '  Sample multi-molecule SDF with wet-lab IC50 tags',
      `${padLeft(String(atoms.length), 3)}${padLeft(String(bonds.length), 3)}  0  0  0  0  0  0  0  0999 V2000`,
    ];
    for (const a of atoms) {
      lines.push(
        `${padLeft(a.x.toFixed(4), 10)}${padLeft(a.y.toFixed(4), 10)}${padLeft('0.0000', 10)} ${padRight(a.element, 3)} 0  0  0  0  0  0  0  0  0  0  0  0`
      );
    }
    for (const b of bonds) {
      const i1 = map.get(b.from);
      const i2 = map.get(b.to);
      if (!i1 || !i2) continue;
      const bType = b.order === 1.5 ? 4 : Math.max(1, Math.min(3, Math.round(b.order)));
      lines.push(`${padLeft(String(i1), 3)}${padLeft(String(i2), 3)}${padLeft(String(bType), 3)}  0  0  0  0`);
    }
    lines.push('M  END');
    lines.push('>  <SMILES>');
    lines.push(s.smiles);
    lines.push('');
    lines.push('>  <IC50_NM>');
    lines.push(String(s.ic50));
    lines.push('');
    lines.push('>  <MEASURED_LOGS>');
    lines.push(String(s.logS));
    lines.push('');
    lines.push('$$$$');
    blocks.push(lines.join('\n'));
  }
  return blocks.join('\n') + '\n';
}
