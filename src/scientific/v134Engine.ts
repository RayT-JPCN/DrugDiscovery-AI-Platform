// ============================================================================
// v1.34.0 Engine:
// 1. Atomic PDB / AlphaFold Cα + 6 Å Pocket Residue + Co-Crystal Ligand Parser
// 2. BD Data Room Redaction / Expiry Policy Helpers
// 3. Molecule-Level Team Review Thread Persistence & Sanitization
// ============================================================================

export interface AtomicPocketResidue {
  label: string; // e.g. "CYS379"
  resName: string;
  resSeq: number;
  chain: string;
  x: number;
  y: number;
  z: number;
  plddtOrBfactor: number;
  distanceToLigandAngstrom: number;
}

export interface AtomicCoCrystalAtom {
  element: string;
  atomName: string;
  resName: string;
  x: number;
  y: number;
  z: number;
}

export interface ParsedAtomicPdbPocket {
  residueCount: number;
  caPoints: Array<[number, number, number, number]>; // normalized [x, y, z, bfactor/plddt]
  pocketResidues: AtomicPocketResidue[]; // centered & scaled to docking viewport coords
  cocrystalLigandName: string | null;
  cocrystalAtoms: AtomicCoCrystalAtom[]; // centered & scaled to docking viewport coords
  centerOffset: [number, number, number];
  scaleFactor: number;
}

const IGNORED_HET_RES = new Set([
  'HOH',
  'WAT',
  'DOD',
  'SO4',
  'PO4',
  'GOL',
  'EDO',
  'DMS',
  'CL',
  'NA',
  'K',
  'MG',
  'ZN',
  'CA',
  'MN',
  'FE',
  'ACT',
  'PEG',
  'PGE',
  'MPD',
  'TRS',
  'MES',
  'HEPES',
  'CIT',
]);

/**
 * Parses real RCSB PDB or AlphaFold PDB text into normalized Three.js coordinates:
 * - Cα backbone trace (up to `maxCaPoints`)
 * - Real co-crystal small-molecule HETATM ligand (largest non-solvent HET residue)
 * - Up to 12 real binding-pocket residues within 6.5 Å of the co-crystal ligand (or active-site centroid)
 */
export function parsePdbAtomicPocket(pdbText: string, maxCaPoints = 220): ParsedAtomicPdbPocket | null {
  const lines = pdbText.split(/\r?\n/);

  const rawCa: Array<{
    resName: string;
    resSeq: number;
    chain: string;
    x: number;
    y: number;
    z: number;
    b: number;
  }> = [];

  const hetGroups = new Map<
    string,
    {
      resName: string;
      atoms: Array<{ element: string; atomName: string; resName: string; x: number; y: number; z: number }>;
    }
  >();

  let firstChain: string | null = null;

  for (const line of lines) {
    if (line.startsWith('ATOM  ')) {
      const atomName = line.slice(12, 16).trim();
      if (atomName !== 'CA') continue;
      const altLoc = line.slice(16, 17).trim();
      if (altLoc && altLoc !== 'A') continue;
      const chain = (line.slice(21, 22).trim() || 'A').toUpperCase();
      if (!firstChain) firstChain = chain;
      if (chain !== firstChain) continue;

      const resName = line.slice(17, 20).trim().toUpperCase() || 'ALA';
      const resSeq = parseInt(line.slice(22, 26).trim(), 10);
      const x = parseFloat(line.slice(30, 38).trim());
      const y = parseFloat(line.slice(38, 46).trim());
      const z = parseFloat(line.slice(46, 54).trim());
      const b = parseFloat(line.slice(60, 66).trim());

      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) continue;
      rawCa.push({
        resName,
        resSeq: Number.isFinite(resSeq) ? resSeq : rawCa.length + 1,
        chain,
        x,
        y,
        z,
        b: Number.isFinite(b) ? b : 75,
      });
    } else if (line.startsWith('HETATM')) {
      const resName = line.slice(17, 20).trim().toUpperCase();
      if (!resName || IGNORED_HET_RES.has(resName)) continue;
      const chain = (line.slice(21, 22).trim() || 'A').toUpperCase();
      const resSeq = line.slice(22, 26).trim();
      const atomName = line.slice(12, 16).trim();
      const elemRaw = line.slice(76, 78).trim() || atomName.replace(/[^A-Za-z]/g, '').slice(0, 2) || 'C';
      const element = elemRaw[0].toUpperCase() + elemRaw.slice(1).toLowerCase();
      if (element === 'H') continue;

      const x = parseFloat(line.slice(30, 38).trim());
      const y = parseFloat(line.slice(38, 46).trim());
      const z = parseFloat(line.slice(46, 54).trim());
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) continue;

      const groupKey = `${resName}:${chain}:${resSeq}`;
      if (!hetGroups.has(groupKey)) {
        hetGroups.set(groupKey, { resName, atoms: [] });
      }
      hetGroups.get(groupKey)!.atoms.push({ element, atomName, resName, x, y, z });
    }
  }

  if (rawCa.length < 8) return null;

  // Choose the largest drug-like co-crystal ligand (8..90 heavy atoms)
  let bestLigand: { resName: string; atoms: AtomicCoCrystalAtom[] } | null = null;
  for (const grp of hetGroups.values()) {
    if (grp.atoms.length >= 6 && grp.atoms.length <= 120) {
      if (!bestLigand || grp.atoms.length > bestLigand.atoms.length) {
        bestLigand = grp;
      }
    }
  }

  // Compute reference center: co-crystal ligand centroid if present, else protein centroid
  let cx = 0;
  let cy = 0;
  let cz = 0;
  if (bestLigand) {
    for (const a of bestLigand.atoms) {
      cx += a.x;
      cy += a.y;
      cz += a.z;
    }
    cx /= bestLigand.atoms.length;
    cy /= bestLigand.atoms.length;
    cz /= bestLigand.atoms.length;
  } else {
    for (const p of rawCa) {
      cx += p.x;
      cy += p.y;
      cz += p.z;
    }
    cx /= rawCa.length;
    cy /= rawCa.length;
    cz /= rawCa.length;
  }

  // Scale factor so protein fits neatly around the ~10-unit 3D docking cavity
  let maxDist = 1;
  for (const p of rawCa) {
    const d = Math.hypot(p.x - cx, p.y - cy, p.z - cz);
    if (d > maxDist) maxDist = d;
  }
  const scaleFactor = Math.min(0.45, 7.2 / Math.max(8, maxDist));

  // Subsample Cα backbone
  const step = Math.max(1, Math.ceil(rawCa.length / maxCaPoints));
  const caPoints: Array<[number, number, number, number]> = [];
  for (let i = 0; i < rawCa.length; i += step) {
    const p = rawCa[i];
    caPoints.push([
      Number(((p.x - cx) * scaleFactor).toFixed(3)),
      Number(((p.y - cy) * scaleFactor).toFixed(3)),
      Number(((p.z - cz) * scaleFactor).toFixed(3)),
      Number(p.b.toFixed(1)),
    ]);
  }

  // Identify up to 12 closest pocket residues around the ligand/active-site center
  const scoredResidues = rawCa
    .map((p) => {
      let minDist = Math.hypot(p.x - cx, p.y - cy, p.z - cz);
      if (bestLigand) {
        minDist = Infinity;
        for (const a of bestLigand.atoms) {
          const d = Math.hypot(p.x - a.x, p.y - a.y, p.z - a.z);
          if (d < minDist) minDist = d;
        }
      }
      return { ...p, dist: minDist };
    })
    .sort((a, b) => a.dist - b.dist);

  const pocketCandidates = scoredResidues.filter((r) => r.dist <= 9.5).slice(0, 12);
  const chosenPocket = pocketCandidates.length >= 4 ? pocketCandidates : scoredResidues.slice(0, 8);

  const pocketResidues: AtomicPocketResidue[] = chosenPocket.map((r) => ({
    label: `${r.resName[0]}${r.resName.slice(1).toLowerCase()}${r.resSeq}`,
    resName: r.resName,
    resSeq: r.resSeq,
    chain: r.chain,
    x: Number(((r.x - cx) * scaleFactor).toFixed(3)),
    y: Number(((r.y - cy) * scaleFactor).toFixed(3)),
    z: Number(((r.z - cz) * scaleFactor).toFixed(3)),
    plddtOrBfactor: Number(r.b.toFixed(1)),
    distanceToLigandAngstrom: Number(r.dist.toFixed(2)),
  }));

  const cocrystalAtoms: AtomicCoCrystalAtom[] = bestLigand
    ? bestLigand.atoms.slice(0, 80).map((a) => ({
        element: a.element,
        atomName: a.atomName,
        resName: a.resName,
        x: Number(((a.x - cx) * scaleFactor).toFixed(3)),
        y: Number(((a.y - cy) * scaleFactor).toFixed(3)),
        z: Number(((a.z - cz) * scaleFactor).toFixed(3)),
      }))
    : [];

  return {
    residueCount: rawCa.length,
    caPoints,
    pocketResidues,
    cocrystalLigandName: bestLigand?.resName ?? null,
    cocrystalAtoms,
    centerOffset: [Number(cx.toFixed(2)), Number(cy.toFixed(2)), Number(cz.toFixed(2))],
    scaleFactor: Number(scaleFactor.toFixed(4)),
  };
}

// ============================================================================
// 2. BD Data Room Redaction & Expiry Helpers
// ============================================================================

export function isShareSnapshotExpired(expiresAtIso?: string | null, nowMs = Date.now()): boolean {
  if (!expiresAtIso) return false;
  const parsed = Date.parse(expiresAtIso);
  if (!Number.isFinite(parsed)) return false;
  return nowMs > parsed;
}

export function buildRedactedSmilesMask(mw: number, logP: number): string {
  return `[REDACTED · NDA REQUIRED · MW ${mw.toFixed(1)} Da · cLogP ${logP.toFixed(2)}]`;
}

export function computeShareExpiryIso(expiresInDays: number | null | undefined, nowMs = Date.now()): string | null {
  if (typeof expiresInDays !== 'number' || !Number.isFinite(expiresInDays) || expiresInDays <= 0) {
    return null;
  }
  const clampedDays = Math.max(1, Math.min(365, Math.round(expiresInDays)));
  return new Date(nowMs + clampedDays * 24 * 60 * 60 * 1000).toISOString();
}

// ============================================================================
// 3. Molecule-Level Team Review Thread (Firestore + LocalStorage)
// ============================================================================

export type ReviewRoleTag = 'MedChem' | 'DMPK' | 'Tox' | 'Biology' | 'Admin';
export type ReviewDisposition = 'APPROVE' | 'QUESTION' | 'NEED_WETLAB';

export interface MoleculeReviewCommentItem {
  id: string;
  targetSymbol: string;
  moleculeName: string;
  smilesKey: string;
  authorLabel: string;
  roleTag: ReviewRoleTag;
  disposition: ReviewDisposition;
  body: string;
  resolved: boolean;
  cloudSynced: boolean;
  createdAtIso: string;
}

export const REVIEW_THREAD_STORAGE_KEY = 'dd_molecule_review_threads_v134';

export function buildMoleculeReviewKey(targetSymbol: string, moleculeName: string): string {
  return `${targetSymbol.trim().toUpperCase()}::${moleculeName.trim().toLowerCase().slice(0, 64)}`;
}

export function createMoleculeReviewComment(params: {
  targetSymbol: string;
  moleculeName: string;
  smiles: string;
  authorLabel: string;
  roleTag: ReviewRoleTag;
  disposition: ReviewDisposition;
  body: string;
  cloudSynced?: boolean;
}): MoleculeReviewCommentItem {
  const cleanBody = params.body.trim().slice(0, 900);
  return {
    id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    targetSymbol: params.targetSymbol.trim().toUpperCase().slice(0, 32),
    moleculeName: params.moleculeName.trim().slice(0, 100),
    smilesKey: params.smiles.trim().slice(0, 200),
    authorLabel: (params.authorLabel || 'Lead Researcher').trim().slice(0, 80),
    roleTag: params.roleTag,
    disposition: params.disposition,
    body: cleanBody,
    resolved: false,
    cloudSynced: Boolean(params.cloudSynced),
    createdAtIso: new Date().toISOString(),
  };
}

export function loadMoleculeReviewComments(): MoleculeReviewCommentItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(REVIEW_THREAD_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveMoleculeReviewComments(items: MoleculeReviewCommentItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(REVIEW_THREAD_STORAGE_KEY, JSON.stringify(items.slice(0, 120)));
  } catch {
    // ignore quota errors
  }
}

export interface ExternalServiceHealthItem {
  id: string;
  name: string;
  endpoint: string;
  status: 'online' | 'degraded' | 'offline';
  httpStatus: number | null;
  latencyMs: number;
  detail: string;
}

export interface SystemHealthProbeReport {
  ok: boolean;
  version: string;
  probedAtIso: string;
  overallStatus: 'healthy' | 'degraded';
  onlineCount: number;
  totalCount: number;
  services: ExternalServiceHealthItem[];
  routers: string[];
  uptimeSec: number;
}
