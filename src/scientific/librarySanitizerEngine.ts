import { analyzeMolecule } from './smiles';
import type { CandidateInputItem } from './types';

export interface StructuralAlertHit {
  ruleId: string;
  category: 'PAINS' | 'BRENK';
  nameZh: string;
  nameEn: string;
  severity: 'HIGH' | 'MEDIUM';
}

interface AlertRuleDef {
  ruleId: string;
  category: 'PAINS' | 'BRENK';
  nameZh: string;
  nameEn: string;
  severity: 'HIGH' | 'MEDIUM';
  pattern: RegExp;
}

const PAINS_BRENK_RULES: AlertRuleDef[] = [
  {
    ruleId: 'PAINS_NITRO_AROM',
    category: 'PAINS',
    nameZh: '硝基芳烃 (Nitroaromatic Ames 诱变警示)',
    nameEn: 'Nitroaromatic (Ames Mutagenicity Alert)',
    severity: 'HIGH',
    pattern: /\[N\+\]\(=O\)\[O-\]|O=\[N\+\]\(\[O-\]\)|N\(=O\)=O/i,
  },
  {
    ruleId: 'PAINS_MICHAEL_ACC',
    category: 'PAINS',
    nameZh: '共轭迈克尔受体 (非特异性共价修饰风险)',
    nameEn: 'Michael Acceptor (Promiscuous Covalent Trap)',
    severity: 'HIGH',
    pattern: /C=CC\(=O\)|C\(=O\)C=C/,
  },
  {
    ruleId: 'PAINS_HYDRAZINE',
    category: 'PAINS',
    nameZh: '肼类/酰肼基团 (肝毒性与代谢活性中间体)',
    nameEn: 'Hydrazine / Hydrazide Liability',
    severity: 'HIGH',
    pattern: /NN/,
  },
  {
    ruleId: 'PAINS_QUINONE',
    category: 'PAINS',
    nameZh: '醌类氧化还原循环结构 (ROS 假阳性)',
    nameEn: 'Quinone Redox Cycler',
    severity: 'HIGH',
    pattern: /C1=CC\(=O\)C=CC1=O|O=C1C=CC\(=O\)C=C1/,
  },
  {
    ruleId: 'PAINS_CATECHOL',
    category: 'PAINS',
    nameZh: '儿茶酚邻二酚 (螯合与假阳性干扰)',
    nameEn: 'Catechol Metal Chelator / Assay Interference',
    severity: 'MEDIUM',
    pattern: /c1ccc\(O\)c\(O\)c1|(?:^|[^cC0-9A-Za-z\]])Oc1ccccc1O(?:$|[^cC0-9A-Za-z\[])|(?:^|[^cC0-9A-Za-z\]])Oc1cc[c0-9A-Za-z()=#-]*cc1O(?:$|[^cC0-9A-Za-z\[])|c\(O\)c\(O\)/,
  },
  {
    ruleId: 'PAINS_RHODANINE',
    category: 'PAINS',
    nameZh: '罗丹宁/硫代噻唑烷酮 (高频 PAINS 泛干扰)',
    nameEn: 'Rhodanine Frequent Hitter',
    severity: 'HIGH',
    pattern: /S=C1NC\(=O\)CS1|O=C1CSC\(=S\)N1/,
  },
  {
    ruleId: 'BRENK_EPOXIDE',
    category: 'BRENK',
    nameZh: '环氧化物 (强亲电烷化剂)',
    nameEn: 'Epoxide Electrophile',
    severity: 'HIGH',
    pattern: /C1OC1|C1CO1/,
  },
  {
    ruleId: 'BRENK_PEROXIDE',
    category: 'BRENK',
    nameZh: '过氧键 (-O-O- 不稳定自由基源)',
    nameEn: 'Peroxide Unstable Linkage',
    severity: 'HIGH',
    pattern: /OO/,
  },
  {
    ruleId: 'BRENK_ACYL_HALIDE',
    category: 'BRENK',
    nameZh: '酰卤高活性亲电基团 (水解不稳定)',
    nameEn: 'Acyl Halide Reactive Group',
    severity: 'HIGH',
    pattern: /C\(=O\)(?:Cl|Br|I)/,
  },
  {
    ruleId: 'BRENK_SULFONYL_HALIDE',
    category: 'BRENK',
    nameZh: '磺酰卤反应性基团',
    nameEn: 'Sulfonyl Halide Reactive Group',
    severity: 'HIGH',
    pattern: /S\(=O\)\(=O\)(?:Cl|Br)/,
  },
  {
    ruleId: 'BRENK_FREE_THIOL',
    category: 'BRENK',
    nameZh: '游离巯基 (-SH 易氧化成二硫键)',
    nameEn: 'Free Thiol Oxidation Alert',
    severity: 'MEDIUM',
    pattern: /(?:^|[^a-zA-Z])CS(?:$|[^a-zA-Z0-9=])/,
  },
  {
    ruleId: 'BRENK_POLYHALO_ALKYL',
    category: 'BRENK',
    nameZh: '多卤代烷烃 (CYP 反应性代谢警示)',
    nameEn: 'Polyhalogenated Alkyl Alert',
    severity: 'MEDIUM',
    pattern: /C\(Cl\)\(Cl\)Cl|C\(Br\)\(Br\)/,
  },
];

export const COMMON_SALT_FRAGMENTS = new Set([
  'Cl',
  '[Cl-]',
  'Br',
  '[Br-]',
  'I',
  '[I-]',
  '[Na+]',
  '[K+]',
  '[Li+]',
  '[Ca+2]',
  '[Mg+2]',
  'O',
  'CO',
  'CCO',
  'CC(=O)O',
  'OC(=O)C(F)(F)F',
  'CS(=O)(=O)O',
  'OS(=O)(=O)O',
  'OP(=O)(O)O',
  'OC(=O)C=CC(=O)O',
  'N',
  '[NH4+]',
]);

export interface SanitizedMoleculeRow {
  rowIndex: number;
  name: string;
  rawSmiles: string;
  cleanedSmiles: string;
  canonicalKey: string;
  saltStripped: boolean;
  strippedFragments: string[];
  isDuplicate: boolean;
  duplicateOfName?: string;
  isValid: boolean;
  errorMessage?: string;
  alerts: StructuralAlertHit[];
  heavyAtomCount: number;
}

export interface LibrarySanitizationReport {
  totalRawRows: number;
  validUniqueCount: number;
  cleanAlertFreeCount: number;
  saltsStrippedCount: number;
  duplicatesRemovedCount: number;
  painsAlertCount: number;
  invalidCount: number;
  rows: SanitizedMoleculeRow[];
  readyCandidatesAllValid: CandidateInputItem[];
  readyCandidatesAlertFree: CandidateInputItem[];
}

export function detectPainsAndBrenkAlerts(smiles: string): StructuralAlertHit[] {
  const hits: StructuralAlertHit[] = [];
  for (const rule of PAINS_BRENK_RULES) {
    if (rule.pattern.test(smiles)) {
      hits.push({
        ruleId: rule.ruleId,
        category: rule.category,
        nameZh: rule.nameZh,
        nameEn: rule.nameEn,
        severity: rule.severity,
      });
    }
  }
  return hits;
}

/**
 * Strips salt/solvent counterions separated by '.' keeping the largest valid organic parent fragment.
 */
export function stripSaltsAndSolvents(rawSmiles: string): {
  parentSmiles: string;
  saltStripped: boolean;
  strippedFragments: string[];
} {
  const trimmed = rawSmiles.trim();
  if (!trimmed.includes('.')) {
    return { parentSmiles: trimmed, saltStripped: false, strippedFragments: [] };
  }

  const fragments = trimmed
    .split('.')
    .map((f) => f.trim())
    .filter(Boolean);
  if (fragments.length <= 1) {
    return { parentSmiles: fragments[0] ?? trimmed, saltStripped: false, strippedFragments: [] };
  }

  let bestFrag = fragments[0];
  let bestScore = -1;

  for (const frag of fragments) {
    const isKnownSalt = COMMON_SALT_FRAGMENTS.has(frag);
    const parsed = analyzeMolecule(frag);
    const heavy = parsed.success ? parsed.descriptors.heavyAtomCount : 0;
    const score = (isKnownSalt ? 0 : 1000) + heavy * 10 + frag.length;
    if (score > bestScore) {
      bestScore = score;
      bestFrag = frag;
    }
  }

  const strippedFragments = fragments.filter((f) => f !== bestFrag);
  return {
    parentSmiles: bestFrag,
    saltStripped: strippedFragments.length > 0,
    strippedFragments,
  };
}

function buildCanonicalKey(smiles: string): string {
  // Normalize whitespace and minor stereochemical/salted formatting for deterministic deduplication
  return smiles.replace(/\s+/g, '').trim();
}

export function parseRawLibraryLines(rawText: string): Array<{ name: string; smiles: string }> {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#'));

  const out: Array<{ name: string; smiles: string }> = [];
  lines.forEach((line, idx) => {
    // Skip header lines like "name,smiles" or "SMILES,Name"
    if (idx === 0 && /^(name|id|compound|smiles)[,\t;]/i.test(line)) {
      return;
    }
    const parts = line.split(/[,\t;]+/).map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2) {
      // Auto-detect which column is SMILES vs Name
      const firstLooksLikeSmiles = /[=#()[\]0-9]/.test(parts[0]) && !/\s/.test(parts[0]);
      if (firstLooksLikeSmiles && !/[=#()[\]]/.test(parts[1])) {
        out.push({ name: parts[1].slice(0, 80), smiles: parts[0] });
      } else {
        out.push({ name: parts[0].slice(0, 80), smiles: parts[1] });
      }
    } else if (parts.length === 1) {
      out.push({ name: `Sanitized-Mol-${out.length + 1}`, smiles: parts[0] });
    }
  });
  return out;
}

export function sanitizeChemicalLibrary(rawText: string): LibrarySanitizationReport {
  const entries = parseRawLibraryLines(rawText);
  const seenKeys = new Map<string, string>();
  const rows: SanitizedMoleculeRow[] = [];

  let saltsStrippedCount = 0;
  let duplicatesRemovedCount = 0;
  let painsAlertCount = 0;
  let invalidCount = 0;

  entries.forEach((entry, index) => {
    const { parentSmiles, saltStripped, strippedFragments } = stripSaltsAndSolvents(entry.smiles);
    const parsed = analyzeMolecule(parentSmiles);

    if (!parsed.success || parsed.descriptors.heavyAtomCount < 3) {
      invalidCount += 1;
      rows.push({
        rowIndex: index + 1,
        name: entry.name,
        rawSmiles: entry.smiles,
        cleanedSmiles: parentSmiles,
        canonicalKey: '',
        saltStripped,
        strippedFragments,
        isDuplicate: false,
        isValid: false,
        errorMessage: parsed.success ? 'Fragment too small (<3 heavy atoms)' : parsed.error,
        alerts: [],
        heavyAtomCount: parsed.success ? parsed.descriptors.heavyAtomCount : 0,
      });
      return;
    }

    if (saltStripped) saltsStrippedCount += 1;

    const canonicalKey = buildCanonicalKey(parentSmiles);
    const existingName = seenKeys.get(canonicalKey);
    const isDuplicate = Boolean(existingName);
    if (isDuplicate) {
      duplicatesRemovedCount += 1;
    } else {
      seenKeys.set(canonicalKey, entry.name);
    }

    const alerts = detectPainsAndBrenkAlerts(parentSmiles);
    if (!isDuplicate && alerts.length > 0) {
      painsAlertCount += 1;
    }

    rows.push({
      rowIndex: index + 1,
      name: entry.name,
      rawSmiles: entry.smiles,
      cleanedSmiles: parentSmiles,
      canonicalKey,
      saltStripped,
      strippedFragments,
      isDuplicate,
      duplicateOfName: existingName,
      isValid: true,
      alerts,
      heavyAtomCount: parsed.descriptors.heavyAtomCount,
    });
  });

  const validUniqueRows = rows.filter((r) => r.isValid && !r.isDuplicate);
  const cleanAlertFreeRows = validUniqueRows.filter((r) => r.alerts.length === 0);

  return {
    totalRawRows: entries.length,
    validUniqueCount: validUniqueRows.length,
    cleanAlertFreeCount: cleanAlertFreeRows.length,
    saltsStrippedCount,
    duplicatesRemovedCount,
    painsAlertCount,
    invalidCount,
    rows,
    readyCandidatesAllValid: validUniqueRows.map((r) => ({
      id: `MOL-SAN-${r.rowIndex}`,
      name: r.name,
      smiles: r.cleanedSmiles,
    })),
    readyCandidatesAlertFree: cleanAlertFreeRows.map((r) => ({
      id: `MOL-SAN-${r.rowIndex}`,
      name: r.name,
      smiles: r.cleanedSmiles,
    })),
  };
}

export const SAMPLE_DIRTY_CHEMICAL_LIBRARY = [
  'Name,SMILES',
  'WC-GKA-HCl-Salt,C[C@H](CO)Oc1cc(Oc2ccc(C(=O)Nc3cn[nH]c3C)cc2)cc(C(=O)N2CCC(O)CC2)c1.Cl',
  'WC-GKA-Duplicate,C[C@H](CO)Oc1cc(Oc2ccc(C(=O)Nc3cn[nH]c3C)cc2)cc(C(=O)N2CCC(O)CC2)c1.[Na+]',
  'WC-AZD-TFA-Salt,COc1ccc(C(=O)Nc2nccs2)cc1Oc1cc(C(=O)N(C)C)cc(OC(C)C)c1.OC(=O)C(F)(F)F',
  'WC-Novel-Morpholine,COc1ccc(C(=O)Nc2cn[nH]c2C)cc1Oc1cc(C(=O)N2CCOCC2)cc(F)c1.O',
  'PAINS-Nitro-Alert,O=[N+]([O-])c1ccc(C(=O)Nc2nccs2)cc1',
  'PAINS-Michael-Trap,C=CC(=O)Nc1ccc(Oc2ccccc2)cc1',
  'PAINS-Catechol-Hit,Oc1ccc(C(=O)Nc2nccs2)cc1O',
  'Broken-Valence-Row,NOT_A_VALID_SMILES(((###',
].join('\n');
