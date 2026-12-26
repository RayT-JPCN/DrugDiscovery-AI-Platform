export interface ParsedPdbStructure {
  source: string;
  sourceMode: 'uploaded_pdb';
  title: string;
  method: string;
  resolutionAngstrom: number | null;
  chains: string[];
  residueCount: number;
  hetatmCount: number;
  caPoints: Array<[number, number, number, number]>;
}

export interface ParsedSdfAtom {
  id: number;
  element: string;
  x: number;
  y: number;
  z: number;
}

export interface ParsedSdfBond {
  from: number;
  to: number;
  order: 1 | 2 | 3;
}

export interface ParsedSdfOverlayLigand {
  name: string;
  fileName: string;
  atoms: ParsedSdfAtom[];
  bonds: ParsedSdfBond[];
  heavyAtomCount: number;
}

export function validatePdbIdInput(raw: string): string | null {
  const cleaned = raw.trim().toUpperCase();
  return /^[0-9][A-Z0-9]{3}$/.test(cleaned) ? cleaned : null;
}

/**
 * Parses a local .pdb file into centered/normalized C-alpha backbone points
 * compatible with the 3D MolecularDocking3DView viewport (radius ~4.3 Å).
 */
export function parseUploadedPdbText(
  pdbText: string,
  fileName = 'custom.pdb',
  maxPoints = 220
): { ok: true; data: ParsedPdbStructure } | { ok: false; error: string } {
  const lines = pdbText.split(/\r?\n/);
  let title = '';
  let method = 'Experimental / Custom PDB';
  let resolutionAngstrom: number | null = null;
  const chainsSet = new Set<string>();
  const rawCa: Array<{ x: number; y: number; z: number; bFactor: number }> = [];
  let hetatmCount = 0;

  for (const line of lines) {
    if (line.startsWith('TITLE')) {
      const part = line.slice(10).trim();
      if (part) title = title ? `${title} ${part}` : part;
    } else if (line.startsWith('EXPDTA')) {
      const m = line.slice(10).trim();
      if (m) method = m.slice(0, 60);
    } else if (line.startsWith('REMARK   2 RESOLUTION.')) {
      const match = line.match(/([0-9]+\.[0-9]+)\s*ANGSTROMS/i);
      if (match) {
        const val = Number(match[1]);
        if (Number.isFinite(val)) resolutionAngstrom = val;
      }
    } else if (line.startsWith('ATOM  ')) {
      const atomName = line.slice(12, 16).trim();
      if (atomName !== 'CA') continue;
      const chain = line.slice(21, 22).trim() || 'A';
      chainsSet.add(chain);
      const x = Number(line.slice(30, 38).trim());
      const y = Number(line.slice(38, 46).trim());
      const z = Number(line.slice(46, 54).trim());
      const bFactor = Number(line.slice(60, 66).trim());
      if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
        rawCa.push({
          x,
          y,
          z,
          bFactor: Number.isFinite(bFactor) ? bFactor : 82,
        });
      }
    } else if (line.startsWith('HETATM')) {
      const resName = line.slice(17, 20).trim();
      if (resName !== 'HOH') hetatmCount += 1;
    }
  }

  if (rawCa.length < 4) {
    return {
      ok: false,
      error: 'PDB 文件中未检测到足够的有效 Cα 骨架原子（需 ≥4 个 ATOM CA 记录）。',
    };
  }

  // Subsample evenly to stay within GPU/WebGL budget
  const step = rawCa.length > maxPoints ? rawCa.length / maxPoints : 1;
  const sampled: typeof rawCa = [];
  for (let i = 0; i < rawCa.length && sampled.length < maxPoints; i += step) {
    sampled.push(rawCa[Math.floor(i)]);
  }

  // Center and scale into binding pocket viewing sphere (radius ~4.4 units)
  let cx = 0;
  let cy = 0;
  let cz = 0;
  for (const pt of sampled) {
    cx += pt.x;
    cy += pt.y;
    cz += pt.z;
  }
  cx /= sampled.length;
  cy /= sampled.length;
  cz /= sampled.length;

  let maxDist = 0.001;
  for (const pt of sampled) {
    const d = Math.hypot(pt.x - cx, pt.y - cy, pt.z - cz);
    if (d > maxDist) maxDist = d;
  }
  const scale = 4.35 / maxDist;

  const caPoints: Array<[number, number, number, number]> = sampled.map((pt) => [
    Number(((pt.x - cx) * scale).toFixed(3)),
    Number(((pt.y - cy) * scale).toFixed(3)),
    Number(((pt.z - cz) * scale).toFixed(3)),
    Number(Math.max(20, Math.min(100, pt.bFactor)).toFixed(1)),
  ]);

  return {
    ok: true,
    data: {
      source: `Local PDB (${fileName.slice(0, 36)})`,
      sourceMode: 'uploaded_pdb',
      title: (title || fileName).slice(0, 120),
      method,
      resolutionAngstrom,
      chains: Array.from(chainsSet).slice(0, 8),
      residueCount: rawCa.length,
      hetatmCount,
      caPoints,
    },
  };
}

/**
 * Parses an MDL V2000 .sdf / .mol file into centered 3D overlay ligand coordinates
 * suitable for simultaneous dual-ligand rendering inside the 3D binding pocket.
 */
export function parseUploadedSdfLigand(
  sdfText: string,
  fileName = 'ligand.sdf'
): { ok: true; data: ParsedSdfOverlayLigand } | { ok: false; error: string } {
  const lines = sdfText.split(/\r?\n/);
  if (lines.length < 5) {
    return { ok: false, error: 'SDF/MOL 文件行数不足，无法解析 V2000 分子坐标。' };
  }

  const molTitle = (lines[0] || fileName.replace(/\.(sdf|mol)$/i, '')).trim().slice(0, 64);

  // Locate counts line (contains V2000 or two leading integers)
  let countsIdx = 3;
  for (let i = 0; i < Math.min(10, lines.length); i += 1) {
    if (lines[i].includes('V2000')) {
      countsIdx = i;
      break;
    }
  }

  const countsLine = lines[countsIdx] ?? '';
  const atomCount = Number(countsLine.slice(0, 3).trim());
  const bondCount = Number(countsLine.slice(3, 6).trim());

  if (!Number.isInteger(atomCount) || atomCount < 2 || atomCount > 200) {
    return { ok: false, error: '无法识别有效的 V2000 原子数（支持 2–200 原子小分子）。' };
  }
  if (!Number.isInteger(bondCount) || bondCount < 0 || bondCount > 300) {
    return { ok: false, error: '无法识别有效的 V2000 化学键数。' };
  }

  const rawAtoms: ParsedSdfAtom[] = [];
  for (let i = 0; i < atomCount; i += 1) {
    const line = lines[countsIdx + 1 + i];
    if (!line) break;
    const parts = line.trim().split(/\s+/);
    const x = Number(parts[0]);
    const y = Number(parts[1]);
    const z = Number(parts[2]);
    const element = (parts[3] || 'C').replace(/[^A-Za-z]/g, '').slice(0, 2) || 'C';
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) continue;
    rawAtoms.push({ id: i, element, x, y, z });
  }

  if (rawAtoms.length < 2) {
    return { ok: false, error: 'SDF 坐标解析失败：有效三维原子少于 2 个。' };
  }

  const bonds: ParsedSdfBond[] = [];
  for (let i = 0; i < bondCount; i += 1) {
    const line = lines[countsIdx + 1 + atomCount + i];
    if (!line) break;
    const from = Number(line.slice(0, 3).trim()) - 1;
    const to = Number(line.slice(3, 6).trim()) - 1;
    const rawOrder = Number(line.slice(6, 9).trim());
    const order: 1 | 2 | 3 = rawOrder === 2 ? 2 : rawOrder === 3 ? 3 : 1;
    if (
      Number.isInteger(from) &&
      Number.isInteger(to) &&
      from >= 0 &&
      to >= 0 &&
      from < rawAtoms.length &&
      to < rawAtoms.length &&
      from !== to
    ) {
      bonds.push({ from, to, order });
    }
  }

  // Center and scale ligand into pocket core (~2.2 units radius)
  let cx = 0;
  let cy = 0;
  let cz = 0;
  for (const a of rawAtoms) {
    cx += a.x;
    cy += a.y;
    cz += a.z;
  }
  cx /= rawAtoms.length;
  cy /= rawAtoms.length;
  cz /= rawAtoms.length;

  let maxR = 0.001;
  for (const a of rawAtoms) {
    const d = Math.hypot(a.x - cx, a.y - cy, a.z - cz);
    if (d > maxR) maxR = d;
  }
  const scale = maxR > 2.4 ? 2.2 / maxR : 1.0;

  const atoms: ParsedSdfAtom[] = rawAtoms.map((a) => ({
    id: a.id,
    element: a.element,
    x: Number(((a.x - cx) * scale + 0.25).toFixed(3)),
    y: Number(((a.y - cy) * scale + 0.15).toFixed(3)),
    z: Number(((a.z - cz) * scale).toFixed(3)),
  }));

  const heavyAtomCount = atoms.filter((a) => a.element.toUpperCase() !== 'H').length;

  return {
    ok: true,
    data: {
      name: molTitle || fileName,
      fileName,
      atoms,
      bonds,
      heavyAtomCount,
    },
  };
}
