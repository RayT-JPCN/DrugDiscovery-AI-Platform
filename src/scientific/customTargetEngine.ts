import type { ProteinTarget } from './types';

export type TargetFamily =
  | 'kinase'
  | 'protease'
  | 'nuclear_receptor'
  | 'gpcr'
  | 'allosteric_enzyme'
  | 'other';

export interface TargetFamilyInference {
  family: TargetFamily;
  labelZh: string;
  labelEn: string;
  moaGuidanceZh: string;
  moaGuidanceEn: string;
}

export const CUSTOM_TARGETS_STORAGE_KEY = 'drugdiscovery_custom_targets_v1';

export function inferTargetFamily(
  symbol: string,
  name: string,
  contextText = ''
): TargetFamilyInference {
  const haystack = `${symbol} ${name} ${contextText}`.toLowerCase();

  if (
    /\b(tyk2|jak\d?|egfr|btk|wee1|cdk\d?|braf|alk|ret|met|fgfr|kdr|vegfr|src|abl|syk|irak|rock|lrrk2|pi3k|akt|mtor|tnik|kinase|phosphoryl)\b/.test(
      haystack
    )
  ) {
    return {
      family: 'kinase',
      labelZh: '激酶家族 (Kinase)',
      labelEn: 'Protein Kinase',
      moaGuidanceZh: '重点评估铰链区氢键供/受体、激酶选择性窗口、cLogP 与 hERG 风险平衡。',
      moaGuidanceEn: 'Prioritize hinge HBD/HBA geometry, kinome selectivity, cLogP, and hERG margin.',
    };
  }

  if (
    /\b(mpro|3clpro|plpro|protease|peptidase|caspase|cathepsin|thrombin|factor xa|dpp4|bace1|hiv-1 pr|usp\d+|deubiquitin)\b/.test(
      haystack
    )
  ) {
    return {
      family: 'protease',
      labelZh: '蛋白酶家族 (Protease)',
      labelEn: 'Protease / Peptidase',
      moaGuidanceZh: '重点评估 S1/S2 亚口袋互补性、可逆共价弹头反应性 (GSH 半衰期) 与透膜 TPSA 平衡。',
      moaGuidanceEn: 'Focus on S1/S2 sub-pocket complementarity, reversible covalent warhead tuning, and TPSA.',
    };
  }

  if (
    /\b(glp1r|glp-1r|gipr|gcgr|gpcr|g-protein|dopamine|serotonin|adrenergic|opioid|cannabinoid|ccr\d|cxcr\d|s1pr|a2ar|muscarinic|m1r|m4r)\b/.test(
      haystack
    )
  ) {
    return {
      family: 'gpcr',
      labelZh: 'G 蛋白偶联受体 (GPCR)',
      labelEn: 'GPCR Receptor',
      moaGuidanceZh: '重点评估跨膜疏水腔匹配、偏向信号传导与非肽类口服生物利用度 (MW/TPSA/LogD)。',
      moaGuidanceEn: 'Optimize transmembrane pocket fit, biased signaling window, and oral non-peptide PK.',
    };
  }

  if (
    /\b(esr1|erα|ar\b|androgen|estrogen|ppar|fxr|lxr|rar|rxr|rorγt|nuclear receptor|glucocorticoid|gr\b)\b/.test(
      haystack
    )
  ) {
    return {
      family: 'nuclear_receptor',
      labelZh: '核受体家族 (Nuclear Receptor)',
      labelEn: 'Nuclear Receptor',
      moaGuidanceZh: '重点评估配体结合域 (LBD) 激动/拮抗构象开关、低剂量效价与肝代谢清除率。',
      moaGuidanceEn: 'Evaluate LBD agonist/antagonist switch, low-dose potency, and hepatic clearance.',
    };
  }

  if (
    /\b(gck|glucokinase|nlrp3|kras|shp2|sos1|allosteric|inflammasome|activator|dehydrogenase|synthase|isomerase)\b/.test(
      haystack
    )
  ) {
    return {
      family: 'allosteric_enzyme',
      labelZh: '变构酶 / 变构调控靶点 (Allosteric)',
      labelEn: 'Allosteric Enzyme / Regulator',
      moaGuidanceZh: '重点评估变构口袋动态结合、部分激活/温和调控窗口及机制相关安全边界。',
      moaGuidanceEn: 'Focus on allosteric pocket dynamics, graded modulation window, and on-target safety.',
    };
  }

  return {
    family: 'other',
    labelZh: '通用小分子靶点 (General Target)',
    labelEn: 'Small-Molecule Target',
    moaGuidanceZh: '采用均衡类药性 MPO、水溶性 ESOL、Tox21 安全性与 3D 口袋结合能综合评估。',
    moaGuidanceEn: 'Apply balanced MPO, ESOL solubility, Tox21 safety, and 3D binding affinity triage.',
  };
}

export interface CustomTargetDraftInput {
  symbol: string;
  name?: string;
  uniprotId?: string;
  pdbId?: string;
  diseaseArea?: string;
  pathway?: string;
  bindingPocketNote?: string;
  sequenceLength?: number;
  sequencePreview?: string;
  pLddtScore?: number;
  resolutionAngstrom?: number | null;
}

const DEFAULT_FALLBACK_FASTA =
  'MSGLVPRGSHMGSAAKLVIGDGAVGKTCLLISYTTNAFPGEYIPTVFDNYSANVMVDGKPVNLGLWDTAGQEDYDRLRPLSYPQTDVFLICFSLVSPASFENVRAKWYPEVRHHCPNTPIILVGTKLDLRDDKDTIEKLKEKKLTPITYPQGLAMAKEIGAVKYLECSALTQRGLKTVFDEAIRAVLCPPPVKKRKRKCLLL';

export function buildCustomProteinTarget(input: CustomTargetDraftInput): ProteinTarget | null {
  const cleanSymbol = input.symbol
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 20);
  if (cleanSymbol.length < 2) return null;

  const cleanUniprot =
    (input.uniprotId ?? '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 12) || 'P00000';

  const cleanPdb =
    (input.pdbId ?? '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 6) || 'AFDB';

  const cleanName = (input.name ?? '').trim().slice(0, 140) || `${cleanSymbol} Human Protein Target`;
  const diseaseArea = (input.diseaseArea ?? '').trim().slice(0, 110) || 'Custom Drug Discovery Program';
  const pathway = (input.pathway ?? '').trim().slice(0, 140) || 'Targeted Small-Molecule Modulation';
  const familyInfo = inferTargetFamily(cleanSymbol, cleanName, `${diseaseArea} ${pathway}`);

  const bindingPocketNote =
    (input.bindingPocketNote ?? '').trim().slice(0, 320) ||
    `${familyInfo.labelZh} · ${familyInfo.moaGuidanceZh}`;

  const rawSeq = (input.sequencePreview ?? '')
    .toUpperCase()
    .replace(/[^ACDEFGHIKLMNPQRSTVWY]/g, '')
    .slice(0, 1200);
  const sequencePreview = rawSeq.length >= 20 ? rawSeq : DEFAULT_FALLBACK_FASTA;

  const seqLen =
    typeof input.sequenceLength === 'number' && Number.isFinite(input.sequenceLength) && input.sequenceLength >= 20
      ? Math.min(20000, Math.round(input.sequenceLength))
      : Math.max(sequencePreview.length, 420);

  const pLddtScore =
    typeof input.pLddtScore === 'number' && Number.isFinite(input.pLddtScore)
      ? Math.max(45, Math.min(99.5, Number(input.pLddtScore.toFixed(1))))
      : 89.2;

  const hasExperimentalPdb = /^[0-9][A-Z0-9]{3}$/.test(cleanPdb);

  return {
    targetId: `CUSTOM-${cleanSymbol}`,
    symbol: cleanSymbol,
    name: cleanName,
    uniprotId: cleanUniprot,
    pdbId: cleanPdb,
    diseaseArea,
    pathway,
    structureSource: hasExperimentalPdb ? 'RCSB PDB (X-Ray)' : 'AlphaFold DB v4',
    resolutionAngstrom:
      typeof input.resolutionAngstrom === 'number' && Number.isFinite(input.resolutionAngstrom)
        ? Number(input.resolutionAngstrom.toFixed(2))
        : hasExperimentalPdb
          ? 2.1
          : null,
    pLddtScore,
    sequenceLength: seqLen,
    sequencePreview,
    bindingPocketNote,
  };
}

export interface ParsedPdbBackbone {
  residueCount: number;
  sampledCount: number;
  avgBfactor: number;
  /** Normalized centered [x, y, z, bFactorOrPlddt] tuples scaled to ~4.8 Å radius around origin */
  caPoints: Array<[number, number, number, number]>;
  pocketCenter: [number, number, number];
}

/**
 * Parses standard PDB ATOM C-alpha records into a normalized, centered 3D trace
 * suitable for Three.js CatmullRomCurve3 ribbon rendering around the docking pocket.
 */
export function parsePdbCaBackbone(pdbText: string, maxPoints = 220): ParsedPdbBackbone | null {
  if (!pdbText || pdbText.length < 40) return null;

  const rawPoints: Array<[number, number, number, number]> = [];
  let chosenChain: string | null = null;

  const lines = pdbText.split(/\r?\n/);
  for (const line of lines) {
    if (line.length < 54) continue;
    if (!line.startsWith('ATOM  ')) continue;
    const atomName = line.slice(12, 16).trim();
    if (atomName !== 'CA') continue;

    // Keep altLoc blank or 'A'
    const altLoc = line.slice(16, 17).trim();
    if (altLoc && altLoc !== 'A') continue;

    const chainId = line.slice(21, 22).trim() || 'A';
    if (chosenChain === null) chosenChain = chainId;
    if (chainId !== chosenChain) continue;

    const x = Number.parseFloat(line.slice(30, 38));
    const y = Number.parseFloat(line.slice(38, 46));
    const z = Number.parseFloat(line.slice(46, 54));
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) continue;

    const bRaw = line.length >= 66 ? Number.parseFloat(line.slice(60, 66)) : 80;
    const bFactor = Number.isFinite(bRaw) ? Number(bRaw.toFixed(1)) : 80;
    rawPoints.push([x, y, z, bFactor]);

    if (rawPoints.length >= 2500) break;
  }

  if (rawPoints.length < 8) return null;

  const residueCount = rawPoints.length;
  const limit = Math.max(16, Math.min(360, Math.floor(maxPoints)));

  // Uniformly downsample while preserving first and last residue
  const sampled: Array<[number, number, number, number]> = [];
  if (rawPoints.length <= limit) {
    sampled.push(...rawPoints);
  } else {
    const step = (rawPoints.length - 1) / (limit - 1);
    for (let i = 0; i < limit; i++) {
      sampled.push(rawPoints[Math.round(i * step)]);
    }
  }

  // Center around geometric centroid and scale outer shell to ~5.2 Å so it frames the docked ligand cleanly
  let cx = 0;
  let cy = 0;
  let cz = 0;
  let bSum = 0;
  for (const [x, y, z, b] of sampled) {
    cx += x;
    cy += y;
    cz += z;
    bSum += b;
  }
  cx /= sampled.length;
  cy /= sampled.length;
  cz /= sampled.length;

  let maxDist = 0.001;
  for (const [x, y, z] of sampled) {
    const d = Math.hypot(x - cx, y - cy, z - cz);
    if (d > maxDist) maxDist = d;
  }

  const targetRadius = 5.4;
  const scale = targetRadius / maxDist;

  const normalized: Array<[number, number, number, number]> = sampled.map(([x, y, z, b]) => [
    Number(((x - cx) * scale).toFixed(3)),
    Number(((y - cy) * scale).toFixed(3)),
    Number(((z - cz) * scale).toFixed(3)),
    b,
  ]);

  return {
    residueCount,
    sampledCount: normalized.length,
    avgBfactor: Number((bSum / sampled.length).toFixed(1)),
    caPoints: normalized,
    pocketCenter: [0, 0, 0],
  };
}

/**
 * Deterministic structural C-alpha fallback trace if live RCSB/AlphaFold fetch is offline.
 */
export function buildDeterministicFallbackBackbone(seedKey: string): ParsedPdbBackbone {
  let hash = 2166136261;
  for (let i = 0; i < seedKey.length; i++) {
    hash ^= seedKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const phase = ((hash >>> 0) % 360) * (Math.PI / 180);

  const count = 96;
  const caPoints: Array<[number, number, number, number]> = [];
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const theta = t * Math.PI * 5.2 + phase;
    const lobe = 3.9 + 1.15 * Math.sin(t * Math.PI * 3 + phase * 0.5);
    const x = Math.cos(theta) * lobe;
    const y = (t - 0.5) * 7.6 + 0.65 * Math.sin(theta * 2.5);
    const z = Math.sin(theta) * lobe * 0.86 - 0.45 * Math.cos(t * Math.PI * 2);
    const plddt = Number((82 + 13 * Math.sin(t * Math.PI) + 3 * Math.cos(theta)).toFixed(1));
    caPoints.push([Number(x.toFixed(3)), Number(y.toFixed(3)), Number(z.toFixed(3)), plddt]);
  }

  return {
    residueCount: 280,
    sampledCount: count,
    avgBfactor: 89.4,
    caPoints,
    pocketCenter: [0, 0, 0],
  };
}

export function loadSavedCustomTargets(): ProteinTarget[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_TARGETS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is ProteinTarget => Boolean(item && typeof item.targetId === 'string' && typeof item.symbol === 'string'))
      .slice(0, 30);
  } catch {
    return [];
  }
}

export function saveCustomTargets(targets: ProteinTarget[]): void {
  if (typeof window === 'undefined') return;
  try {
    const customOnly = targets.filter((t) => t.targetId.startsWith('CUSTOM-') || t.targetId.startsWith('LIVE-') || t.targetId.startsWith('DISC-'));
    window.localStorage.setItem(CUSTOM_TARGETS_STORAGE_KEY, JSON.stringify(customOnly.slice(0, 30)));
  } catch {
    // ignore quota errors
  }
}
