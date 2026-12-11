import type {
  LipinskiResult,
  MolecularAtom,
  MolecularBond,
  MolecularDescriptors,
  MolecularGraph,
  MoleculeAnalysisError,
  MoleculeAnalysisResult,
} from './types';

const ATOMIC_MASS: Record<string, number> = {
  H: 1.008,
  B: 10.81,
  C: 12.011,
  N: 14.007,
  O: 15.999,
  F: 18.998,
  Si: 28.085,
  P: 30.974,
  S: 32.06,
  Cl: 35.45,
  Br: 79.904,
  I: 126.904,
  Na: 22.99,
  K: 39.098,
  Ca: 40.078,
  Mg: 24.305,
  Fe: 55.845,
  Zn: 65.38,
};

const DEFAULT_VALENCE: Record<string, number[]> = {
  B: [3],
  C: [4],
  N: [3, 5],
  O: [2],
  F: [1],
  Si: [4],
  P: [3, 5],
  S: [2, 4, 6],
  Cl: [1],
  Br: [1],
  I: [1],
};

const ORGANIC_SUBSET_TWO = new Set(['Cl', 'Br']);
const ORGANIC_SUBSET_ONE = new Set(['B', 'C', 'N', 'O', 'P', 'S', 'F', 'I']);
const AROMATIC_SUBSET = new Set(['b', 'c', 'n', 'o', 'p', 's']);

interface ParsedRawAtom {
  id: number;
  element: string;
  aromatic: boolean;
  charge: number;
  explicitH: number | null;
}

interface ParsedRawBond {
  from: number;
  to: number;
  order: 1 | 2 | 3 | 1.5;
}

function parseBracketAtom(content: string): Omit<ParsedRawAtom, 'id'> | null {
  if (!content || content.length > 24) return null;
  let i = 0;
  // Skip optional isotope digits
  while (i < content.length && /[0-9]/.test(content[i])) i++;
  if (i >= content.length) return null;

  let element = '';
  let aromatic = false;
  if (/[a-z]/.test(content[i])) {
    aromatic = true;
    element = content[i].toUpperCase();
    i++;
  } else if (/[A-Z]/.test(content[i])) {
    element = content[i];
    i++;
    if (i < content.length && /[a-z]/.test(content[i])) {
      const two = element + content[i];
      if (ATOMIC_MASS[two]) {
        element = two;
        i++;
      }
    }
  } else {
    return null;
  }

  if (!ATOMIC_MASS[element]) return null;

  // Skip chirality @@ or @
  while (i < content.length && content[i] === '@') i++;

  // Optional explicit H count
  let explicitH = 0;
  if (i < content.length && content[i] === 'H') {
    i++;
    let digits = '';
    while (i < content.length && /[0-9]/.test(content[i])) {
      digits += content[i++];
    }
    explicitH = digits ? parseInt(digits, 10) : 1;
  }

  // Optional charge
  let charge = 0;
  if (i < content.length && (content[i] === '+' || content[i] === '-')) {
    const sign = content[i] === '+' ? 1 : -1;
    i++;
    if (i < content.length && /[0-9]/.test(content[i])) {
      let digits = '';
      while (i < content.length && /[0-9]/.test(content[i])) {
        digits += content[i++];
      }
      charge = sign * parseInt(digits, 10);
    } else {
      let count = 1;
      while (i < content.length && content[i] === (sign > 0 ? '+' : '-')) {
        count++;
        i++;
      }
      charge = sign * count;
    }
  }

  // Optional atom class :N
  if (i < content.length && content[i] === ':') {
    i++;
    while (i < content.length && /[0-9]/.test(content[i])) i++;
  }

  if (i !== content.length) return null;
  return { element, aromatic, charge, explicitH };
}

export function parseSmilesToRawGraph(rawSmiles: string):
  | { ok: true; atoms: ParsedRawAtom[]; bonds: ParsedRawBond[] }
  | { ok: false; error: string } {
  const smiles = rawSmiles.trim();
  if (!smiles) {
    return { ok: false, error: 'SMILES 字符串不能为空' };
  }
  if (smiles.length > 500) {
    return { ok: false, error: 'SMILES 长度超过限制 (最大 500 字符)' };
  }
  if (/\s/.test(smiles)) {
    return { ok: false, error: 'SMILES 不能包含空白字符' };
  }

  const atoms: ParsedRawAtom[] = [];
  const bonds: ParsedRawBond[] = [];
  const branchStack: number[] = [];
  const ringClosures = new Map<string, { atomIdx: number; bondOrder: 1 | 2 | 3 | 1.5 | null }>();

  let currentAtom: number | null = null;
  let pendingBond: 1 | 2 | 3 | 1.5 | null = null;
  let i = 0;

  while (i < smiles.length) {
    const ch = smiles[i];

    // Stereochemistry directional markers / \ (single bond)
    if (ch === '/' || ch === '\\') {
      pendingBond = 1;
      i++;
      continue;
    }

    // Disconnected fragment (salt/ion)
    if (ch === '.') {
      currentAtom = null;
      pendingBond = null;
      i++;
      continue;
    }

    // Bond symbols
    if (ch === '-') {
      pendingBond = 1;
      i++;
      continue;
    }
    if (ch === '=') {
      pendingBond = 2;
      i++;
      continue;
    }
    if (ch === '#') {
      pendingBond = 3;
      i++;
      continue;
    }
    if (ch === ':') {
      pendingBond = 1.5;
      i++;
      continue;
    }

    // Branches
    if (ch === '(') {
      if (currentAtom === null) {
        return { ok: false, error: `位置 ${i + 1}: 分支 '(' 之前缺少原子` };
      }
      branchStack.push(currentAtom);
      i++;
      continue;
    }
    if (ch === ')') {
      if (branchStack.length === 0) {
        return { ok: false, error: `位置 ${i + 1}: 多余的右括号 ')'` };
      }
      currentAtom = branchStack.pop()!;
      pendingBond = null;
      i++;
      continue;
    }

    // Ring closure digits (single digit or %NN)
    if (/[0-9]/.test(ch) || ch === '%') {
      if (currentAtom === null) {
        return { ok: false, error: `位置 ${i + 1}: 环编号之前缺少原子` };
      }
      let ringKey = ch;
      if (ch === '%') {
        if (i + 2 >= smiles.length || !/[0-9]{2}/.test(smiles.slice(i + 1, i + 3))) {
          return { ok: false, error: `位置 ${i + 1}: 无效的两位环编号` };
        }
        ringKey = smiles.slice(i, i + 3);
        i += 3;
      } else {
        i++;
      }

      const existing = ringClosures.get(ringKey);
      if (!existing) {
        ringClosures.set(ringKey, { atomIdx: currentAtom, bondOrder: pendingBond });
      } else {
        if (existing.atomIdx === currentAtom) {
          return { ok: false, error: `环 ${ringKey} 不能自连接同一原子` };
        }
        const a1 = atoms[existing.atomIdx];
        const a2 = atoms[currentAtom];
        const order: 1 | 2 | 3 | 1.5 =
          pendingBond ?? existing.bondOrder ?? (a1.aromatic && a2.aromatic ? 1.5 : 1);
        bonds.push({ from: existing.atomIdx, to: currentAtom, order });
        ringClosures.delete(ringKey);
      }
      pendingBond = null;
      continue;
    }

    // Bracket atom
    if (ch === '[') {
      const closeIdx = smiles.indexOf(']', i + 1);
      if (closeIdx === -1) {
        return { ok: false, error: `位置 ${i + 1}: 方括号 '[' 未闭合` };
      }
      const parsed = parseBracketAtom(smiles.slice(i + 1, closeIdx));
      if (!parsed) {
        return { ok: false, error: `位置 ${i + 1}: 无法解析方括号原子 '${smiles.slice(i, closeIdx + 1)}'` };
      }
      const newIdx = atoms.length;
      atoms.push({ id: newIdx, ...parsed });
      if (currentAtom !== null) {
        const prev = atoms[currentAtom];
        const order: 1 | 2 | 3 | 1.5 =
          pendingBond ?? (prev.aromatic && parsed.aromatic ? 1.5 : 1);
        bonds.push({ from: currentAtom, to: newIdx, order });
      }
      currentAtom = newIdx;
      pendingBond = null;
      i = closeIdx + 1;
      continue;
    }

    // Organic subset two-letter (Cl, Br)
    const two = smiles.slice(i, i + 2);
    if (ORGANIC_SUBSET_TWO.has(two)) {
      const newIdx = atoms.length;
      atoms.push({ id: newIdx, element: two, aromatic: false, charge: 0, explicitH: null });
      if (currentAtom !== null) {
        bonds.push({ from: currentAtom, to: newIdx, order: pendingBond ?? 1 });
      }
      currentAtom = newIdx;
      pendingBond = null;
      i += 2;
      continue;
    }

    // Organic subset one-letter
    if (ORGANIC_SUBSET_ONE.has(ch)) {
      const newIdx = atoms.length;
      atoms.push({ id: newIdx, element: ch, aromatic: false, charge: 0, explicitH: null });
      if (currentAtom !== null) {
        bonds.push({ from: currentAtom, to: newIdx, order: pendingBond ?? 1 });
      }
      currentAtom = newIdx;
      pendingBond = null;
      i++;
      continue;
    }

    // Aromatic organic subset
    if (AROMATIC_SUBSET.has(ch)) {
      const newIdx = atoms.length;
      atoms.push({
        id: newIdx,
        element: ch.toUpperCase(),
        aromatic: true,
        charge: 0,
        explicitH: null,
      });
      if (currentAtom !== null) {
        const prev = atoms[currentAtom];
        const order: 1 | 2 | 3 | 1.5 =
          pendingBond ?? (prev.aromatic ? 1.5 : 1);
        bonds.push({ from: currentAtom, to: newIdx, order });
      }
      currentAtom = newIdx;
      pendingBond = null;
      i++;
      continue;
    }

    return { ok: false, error: `位置 ${i + 1}: 无法识别的 SMILES 字符 '${ch}'` };
  }

  if (branchStack.length > 0) {
    return { ok: false, error: '括号分支未闭合' };
  }
  if (ringClosures.size > 0) {
    const unclosed = Array.from(ringClosures.keys()).join(', ');
    return { ok: false, error: `环编号未闭合: ${unclosed}` };
  }
  if (atoms.length === 0) {
    return { ok: false, error: '未解析到任何有效原子' };
  }

  return { ok: true, atoms, bonds };
}

function detectRingMembership(
  atomCount: number,
  bonds: ParsedRawBond[]
): { atomInRing: boolean[]; bondInRing: boolean[]; ringCount: number; cycles: number[][] } {
  const adj: { to: number; bondIdx: number }[][] = Array.from({ length: atomCount }, () => []);
  bonds.forEach((b, idx) => {
    adj[b.from].push({ to: b.to, bondIdx: idx });
    adj[b.to].push({ to: b.from, bondIdx: idx });
  });

  // Count connected components for cyclomatic number (SSSR count = E - V + C)
  const visited = new Array(atomCount).fill(false);
  let components = 0;
  for (let i = 0; i < atomCount; i++) {
    if (!visited[i]) {
      components++;
      const q = [i];
      visited[i] = true;
      while (q.length > 0) {
        const u = q.shift()!;
        for (const edge of adj[u]) {
          if (!visited[edge.to]) {
            visited[edge.to] = true;
            q.push(edge.to);
          }
        }
      }
    }
  }
  const ringCount = Math.max(0, bonds.length - atomCount + components);

  const bondInRing = new Array(bonds.length).fill(false);
  const atomInRing = new Array(atomCount).fill(false);
  const cycleKeySet = new Set<string>();
  const cycles: number[][] = [];

  // For each bond, check if removing it still leaves a shortest path (BFS) between endpoints
  for (let bIdx = 0; bIdx < bonds.length; bIdx++) {
    const { from, to } = bonds[bIdx];
    const prev = new Array(atomCount).fill(-1);
    const seen = new Array(atomCount).fill(false);
    seen[from] = true;
    const queue = [from];
    let found = false;

    while (queue.length > 0 && !found) {
      const u = queue.shift()!;
      for (const edge of adj[u]) {
        if (edge.bondIdx === bIdx) continue;
        if (!seen[edge.to]) {
          seen[edge.to] = true;
          prev[edge.to] = u;
          if (edge.to === to) {
            found = true;
            break;
          }
          queue.push(edge.to);
        }
      }
    }

    if (found) {
      bondInRing[bIdx] = true;
      atomInRing[from] = true;
      atomInRing[to] = true;
      const path: number[] = [];
      let cur = to;
      while (cur !== -1) {
        path.push(cur);
        cur = prev[cur];
      }
      if (path.length >= 3 && path.length <= 12) {
        const canonicalKey = [...path].sort((a, b) => a - b).join('-');
        if (!cycleKeySet.has(canonicalKey)) {
          cycleKeySet.add(canonicalKey);
          cycles.push(path);
        }
      }
    }
  }

  return { atomInRing, bondInRing, ringCount, cycles };
}

function compute2DLayout(
  atoms: Omit<MolecularAtom, 'x' | 'y'>[],
  bonds: MolecularBond[],
  cycles: number[][]
): { x: number; y: number }[] {
  const n = atoms.length;
  if (n === 0) return [];
  if (n === 1) return [{ x: 0, y: 0 }];

  const coords: { x: number; y: number }[] = new Array(n).fill(null).map(() => ({ x: 0, y: 0 }));
  const placed = new Array(n).fill(false);
  const adj: number[][] = Array.from({ length: n }, () => []);
  bonds.forEach((b) => {
    adj[b.from].push(b.to);
    adj[b.to].push(b.from);
  });

  const bondLen = 42;

  // Deterministic initial placement: start from largest small ring (5- or 6-membered) if any
  const sortedCycles = [...cycles].sort((a, b) => {
    const scoreA = a.length === 6 ? 0 : a.length === 5 ? 1 : 2 + Math.abs(a.length - 6);
    const scoreB = b.length === 6 ? 0 : b.length === 5 ? 1 : 2 + Math.abs(b.length - 6);
    return scoreA - scoreB;
  });

  if (sortedCycles.length > 0) {
    const first = sortedCycles[0];
    const radius = bondLen / (2 * Math.sin(Math.PI / first.length));
    first.forEach((atomIdx, k) => {
      const angle = (2 * Math.PI * k) / first.length - Math.PI / 6;
      coords[atomIdx] = { x: radius * Math.cos(angle), y: radius * Math.sin(angle) };
      placed[atomIdx] = true;
    });
  } else {
    coords[0] = { x: 0, y: 0 };
    placed[0] = true;
  }

  // Place fused or adjacent rings first
  for (let pass = 0; pass < sortedCycles.length; pass++) {
    for (const cycle of sortedCycles) {
      const placedInCycle = cycle.filter((idx) => placed[idx]);
      if (placedInCycle.length === cycle.length || placedInCycle.length === 0) continue;

      if (placedInCycle.length >= 2) {
        // Compute midpoint of placed vertices and extend outward
        const cx = placedInCycle.reduce((s, idx) => s + coords[idx].x, 0) / placedInCycle.length;
        const cy = placedInCycle.reduce((s, idx) => s + coords[idx].y, 0) / placedInCycle.length;
        // Find overall placed centroid to push new ring away
        const allPlaced = placed.map((p, idx) => (p ? idx : -1)).filter((idx) => idx >= 0);
        const gx = allPlaced.reduce((s, idx) => s + coords[idx].x, 0) / allPlaced.length;
        const gy = allPlaced.reduce((s, idx) => s + coords[idx].y, 0) / allPlaced.length;
        let dx = cx - gx;
        let dy = cy - gy;
        const norm = Math.hypot(dx, dy) || 1;
        dx /= norm;
        dy /= norm;

        const radius = bondLen / (2 * Math.sin(Math.PI / cycle.length));
        const centerX = cx + dx * radius * 0.9;
        const centerY = cy + dy * radius * 0.9;
        const baseAngle = Math.atan2(cy - centerY, cx - centerX);

        cycle.forEach((atomIdx, k) => {
          if (!placed[atomIdx]) {
            const angle = baseAngle + (2 * Math.PI * (k + 1)) / cycle.length;
            coords[atomIdx] = {
              x: centerX + radius * Math.cos(angle),
              y: centerY + radius * Math.sin(angle),
            };
            placed[atomIdx] = true;
          }
        });
      }
    }
  }

  // BFS placement for remaining atoms
  let safety = 0;
  while (placed.some((p) => !p) && safety < n * 2) {
    safety++;
    let progressed = false;
    for (let u = 0; u < n; u++) {
      if (!placed[u]) continue;
      const unplacedNeighbors = adj[u].filter((v) => !placed[v]);
      if (unplacedNeighbors.length === 0) continue;

      // Average incoming vector from placed neighbors
      const placedNeighbors = adj[u].filter((v) => placed[v]);
      let baseAngle = 0;
      if (placedNeighbors.length > 0) {
        let vx = 0;
        let vy = 0;
        for (const p of placedNeighbors) {
          vx += coords[u].x - coords[p].x;
          vy += coords[u].y - coords[p].y;
        }
        baseAngle = Math.atan2(vy, vx);
      }

      const spread = unplacedNeighbors.length === 1 ? 0 : Math.PI * 0.65;
      unplacedNeighbors.forEach((v, idx) => {
        const offset =
          unplacedNeighbors.length === 1
            ? (u % 2 === 0 ? 0.48 : -0.48)
            : -spread / 2 + (spread * idx) / (unplacedNeighbors.length - 1);
        const angle = baseAngle + offset;
        coords[v] = {
          x: coords[u].x + bondLen * Math.cos(angle),
          y: coords[u].y + bondLen * Math.sin(angle),
        };
        placed[v] = true;
        progressed = true;
      });
    }
    if (!progressed) {
      // Disconnected component
      const next = placed.findIndex((p) => !p);
      if (next !== -1) {
        const maxX = Math.max(...coords.map((c) => c.x));
        coords[next] = { x: maxX + bondLen * 2.5, y: 0 };
        placed[next] = true;
      }
    }
  }

  // Deterministic spring-repulsion refinement (90 iterations) for clean non-overlapping geometry
  const ringBondSet = new Set(bonds.filter((b) => b.inRing).map((b) => `${b.from}-${b.to}`));
  for (let iter = 0; iter < 90; iter++) {
    const forces = Array.from({ length: n }, () => ({ fx: 0, fy: 0 }));
    const step = 0.25 * (1 - iter / 110);

    // Bond spring forces
    for (const b of bonds) {
      const dx = coords[b.to].x - coords[b.from].x;
      const dy = coords[b.to].y - coords[b.from].y;
      const dist = Math.hypot(dx, dy) || 0.01;
      const k = ringBondSet.has(`${b.from}-${b.to}`) ? 0.45 : 0.35;
      const diff = (dist - bondLen) * k;
      const fx = (dx / dist) * diff;
      const fy = (dy / dist) * diff;
      forces[b.from].fx += fx;
      forces[b.from].fy += fy;
      forces[b.to].fx -= fx;
      forces[b.to].fy -= fy;
    }

    // Non-bonded repulsion
    for (let a = 0; a < n; a++) {
      for (let b = a + 1; b < n; b++) {
        const dx = coords[b].x - coords[a].x;
        const dy = coords[b].y - coords[a].y;
        const distSq = dx * dx + dy * dy + 12;
        const dist = Math.sqrt(distSq);
        if (dist < bondLen * 2.6) {
          const rep = (bondLen * bondLen * 0.55) / distSq;
          const fx = (dx / dist) * rep * bondLen * 0.25;
          const fy = (dy / dist) * rep * bondLen * 0.25;
          forces[a].fx -= fx;
          forces[a].fy -= fy;
          forces[b].fx += fx;
          forces[b].fy += fy;
        }
      }
    }

    for (let idx = 0; idx < n; idx++) {
      coords[idx].x += Math.max(-8, Math.min(8, forces[idx].fx * step));
      coords[idx].y += Math.max(-8, Math.min(8, forces[idx].fy * step));
    }
  }

  // Center coordinates at (0, 0)
  const minX = Math.min(...coords.map((c) => c.x));
  const maxX = Math.max(...coords.map((c) => c.x));
  const minY = Math.min(...coords.map((c) => c.y));
  const maxY = Math.max(...coords.map((c) => c.y));
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;

  return coords.map((c) => ({
    x: Number((c.x - midX).toFixed(2)),
    y: Number((c.y - midY).toFixed(2)),
  }));
}

function fnv1aHash(str: string): number {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function computeMorganFingerprint(
  atoms: MolecularAtom[],
  bonds: MolecularBond[],
  radius = 2,
  nBits = 2048
): number[] {
  const adj: { to: number; order: number }[][] = Array.from({ length: atoms.length }, () => []);
  bonds.forEach((b) => {
    adj[b.from].push({ to: b.to, order: b.order });
    adj[b.to].push({ to: b.from, order: b.order });
  });

  // Radius 0 invariant: element + degree + implicitH + aromatic + charge + inRing
  let identifiers = atoms.map((a) =>
    fnv1aHash(`${a.element}|d${a.degree}|h${a.implicitH}|a${a.aromatic ? 1 : 0}|q${a.charge}|r${a.inRing ? 1 : 0}`)
  );

  const onBits = new Set<number>();
  identifiers.forEach((id) => onBits.add(id % nBits));

  for (let r = 1; r <= radius; r++) {
    const nextIds = identifiers.map((curId, atomIdx) => {
      const neighborTokens = adj[atomIdx]
        .map((e) => `${e.order}:${identifiers[e.to]}`)
        .sort()
        .join(',');
      return fnv1aHash(`r${r}|${curId}|[${neighborTokens}]`);
    });
    nextIds.forEach((id) => onBits.add(id % nBits));
    identifiers = nextIds;
  }

  return Array.from(onBits).sort((a, b) => a - b);
}

export function tanimotoSimilarity(bitsA: number[], bitsB: number[]): number {
  if (bitsA.length === 0 && bitsB.length === 0) return 1;
  if (bitsA.length === 0 || bitsB.length === 0) return 0;
  const setA = new Set(bitsA);
  let intersection = 0;
  for (const b of bitsB) {
    if (setA.has(b)) intersection++;
  }
  const union = setA.size + bitsB.length - intersection;
  return union === 0 ? 0 : Number((intersection / union).toFixed(4));
}

function buildFormula(atoms: MolecularAtom[]): string {
  const counts: Record<string, number> = {};
  let totalH = 0;
  for (const a of atoms) {
    counts[a.element] = (counts[a.element] ?? 0) + 1;
    totalH += a.implicitH;
  }
  if (totalH > 0) {
    counts.H = (counts.H ?? 0) + totalH;
  }

  const parts: string[] = [];
  if (counts.C) {
    parts.push(`C${counts.C > 1 ? counts.C : ''}`);
    delete counts.C;
  }
  if (counts.H) {
    parts.push(`H${counts.H > 1 ? counts.H : ''}`);
    delete counts.H;
  }
  for (const el of Object.keys(counts).sort()) {
    parts.push(`${el}${counts[el] > 1 ? counts[el] : ''}`);
  }
  return parts.join('');
}

export function analyzeMolecule(
  rawSmiles: string,
  options?: { id?: string; name?: string }
): MoleculeAnalysisResult | MoleculeAnalysisError {
  const parsed = parseSmilesToRawGraph(rawSmiles);
  if (parsed.ok === false) {
    return { success: false, error: parsed.error };
  }

  const { atoms: rawAtoms, bonds: rawBonds } = parsed;
  const { atomInRing, bondInRing, ringCount, cycles } = detectRingMembership(
    rawAtoms.length,
    rawBonds
  );

  // Kekule aromaticity perception for 6-membered conjugated rings (e.g. C1=CC=CC=C1)
  const bondMap = new Map<string, number>();
  rawBonds.forEach((b, idx) => {
    bondMap.set(`${b.from}-${b.to}`, idx);
    bondMap.set(`${b.to}-${b.from}`, idx);
  });

  for (const cycle of cycles) {
    if (cycle.length !== 6) continue;
    const allEligible = cycle.every(
      (idx) => rawAtoms[idx].element === 'C' || rawAtoms[idx].element === 'N'
    );
    if (!allEligible) continue;
    let doubleCount = 0;
    const cycleBondIndices: number[] = [];
    let validCycleBonds = true;
    for (let k = 0; k < 6; k++) {
      const u = cycle[k];
      const v = cycle[(k + 1) % 6];
      const bIdx = bondMap.get(`${u}-${v}`);
      if (bIdx === undefined) {
        validCycleBonds = false;
        break;
      }
      cycleBondIndices.push(bIdx);
      if (rawBonds[bIdx].order === 2) doubleCount++;
    }
    if (validCycleBonds && doubleCount === 3) {
      for (const atomIdx of cycle) {
        rawAtoms[atomIdx].aromatic = true;
      }
      for (const bIdx of cycleBondIndices) {
        rawBonds[bIdx].order = 1.5;
      }
    }
  }

  // Bond order sums & degrees
  const bondOrderSum = new Array(rawAtoms.length).fill(0);
  const degrees = new Array(rawAtoms.length).fill(0);
  const adj: { to: number; order: 1 | 2 | 3 | 1.5; inRing: boolean }[][] = Array.from(
    { length: rawAtoms.length },
    () => []
  );

  rawBonds.forEach((b, idx) => {
    bondOrderSum[b.from] += b.order;
    bondOrderSum[b.to] += b.order;
    degrees[b.from] += 1;
    degrees[b.to] += 1;
    adj[b.from].push({ to: b.to, order: b.order, inRing: bondInRing[idx] });
    adj[b.to].push({ to: b.from, order: b.order, inRing: bondInRing[idx] });
  });

  // Compute implicit hydrogens
  const atomsNoCoords: Omit<MolecularAtom, 'x' | 'y'>[] = rawAtoms.map((a, idx) => {
    let implicitH = 0;
    if (a.explicitH !== null) {
      implicitH = a.explicitH;
    } else {
      const valences = DEFAULT_VALENCE[a.element];
      if (valences) {
        const usedValence = Math.ceil(bondOrderSum[idx]);
        // Aromatic N in 6-membered ring (pyridine-like) has 0 H when degree 2 with aromatic bonds
        if (a.aromatic && a.element === 'N' && degrees[idx] === 2) {
          implicitH = 0;
        } else {
          const targetValence = valences.find((v) => v >= usedValence) ?? valences[valences.length - 1];
          implicitH = Math.max(0, targetValence - usedValence + (a.charge > 0 && a.element === 'N' ? 1 : 0));
        }
      }
    }
    return {
      id: idx,
      element: a.element,
      aromatic: a.aromatic,
      charge: a.charge,
      implicitH,
      degree: degrees[idx],
      inRing: atomInRing[idx],
    };
  });

  const bonds: MolecularBond[] = rawBonds.map((b, idx) => ({
    id: idx,
    from: b.from,
    to: b.to,
    order: b.order,
    inRing: bondInRing[idx],
  }));

  const coords = compute2DLayout(atomsNoCoords, bonds, cycles);
  const atoms: MolecularAtom[] = atomsNoCoords.map((a, idx) => ({
    ...a,
    x: coords[idx].x,
    y: coords[idx].y,
  }));

  // 1. Molecular Weight
  let molecularWeight = 0;
  for (const a of atoms) {
    molecularWeight += (ATOMIC_MASS[a.element] ?? 12.011) + a.implicitH * ATOMIC_MASS.H;
  }

  // 2. Wildman-Crippen atomic contribution LogP (J. Chem. Inf. Comput. Sci. 1999)
  let logP = 0;
  for (const a of atoms) {
    const neighbors = adj[a.id];
    const hasHeteroNeighbor = neighbors.some((n) => atoms[n.to].element !== 'C');
    const hasDoubleO = neighbors.some((n) => atoms[n.to].element === 'O' && n.order === 2);

    if (a.element === 'C') {
      if (a.aromatic) {
        logP += hasHeteroNeighbor ? 0.14 : 0.158 + a.implicitH * 0.123;
      } else if (hasDoubleO) {
        // Carbonyl / ester / carboxylic C(=O)
        logP += 0.14;
      } else {
        // sp3 / sp2 aliphatic carbon
        logP += (hasHeteroNeighbor ? 0.08 : 0.144) + a.implicitH * 0.123;
      }
    } else if (a.element === 'N') {
      if (a.aromatic) {
        logP -= 0.32;
      } else if (a.implicitH > 0) {
        logP -= 0.52;
      } else {
        logP -= 0.35;
      }
    } else if (a.element === 'O') {
      if (a.implicitH > 0) {
        logP -= 0.29; // -OH
      } else if (neighbors.some((n) => n.order === 2)) {
        logP -= 0.15; // =O
      } else {
        logP -= 0.07; // ether/ester -O-
      }
    } else if (a.element === 'F') {
      logP += 0.42;
    } else if (a.element === 'Cl') {
      logP += 0.69;
    } else if (a.element === 'Br') {
      logP += 0.85;
    } else if (a.element === 'I') {
      logP += 1.05;
    } else if (a.element === 'S') {
      logP += a.aromatic ? 0.65 : 0.48;
    } else if (a.element === 'P') {
      logP += 0.3;
    }
  }

  // 3. Ertl Topological Polar Surface Area (TPSA, Å²)
  let tpsa = 0;
  for (const a of atoms) {
    const neighbors = adj[a.id];
    if (a.element === 'O') {
      if (a.implicitH > 0) {
        tpsa += 20.23; // -OH
      } else if (neighbors.some((n) => n.order === 2)) {
        tpsa += 17.07; // =O
      } else if (a.aromatic) {
        tpsa += 13.14;
      } else {
        tpsa += 9.23; // -O-
      }
    } else if (a.element === 'N') {
      if (a.aromatic) {
        tpsa += a.implicitH > 0 ? 15.79 : 12.89;
      } else if (neighbors.some((n) => n.order === 3)) {
        tpsa += 23.79; // nitrile #N
      } else if (a.implicitH >= 2) {
        tpsa += 26.02; // -NH2
      } else if (a.implicitH === 1) {
        tpsa += 12.03; // -NH-
      } else if (neighbors.some((n) => n.order === 2)) {
        tpsa += 12.36; // =N-
      } else {
        tpsa += 3.24; // tertiary N
      }
    }
  }

  // 4. H-Bond Donors (HBD) & Acceptors (HBA)
  let hBondDonors = 0;
  let hBondAcceptors = 0;
  for (const a of atoms) {
    if ((a.element === 'N' || a.element === 'O') && a.implicitH > 0) {
      hBondDonors += 1;
    }
    if (a.element === 'N' || a.element === 'O') {
      hBondAcceptors += 1;
    }
  }

  // 5. Rotatable Bonds: single, non-ring, non-terminal, non-amide C-N
  let rotatableBonds = 0;
  for (const b of bonds) {
    if (b.order !== 1 || b.inRing) continue;
    const u = atoms[b.from];
    const v = atoms[b.to];
    if (u.degree <= 1 || v.degree <= 1) continue;
    // Exclude amide C(=O)-N
    const isAmide =
      (u.element === 'C' && v.element === 'N' && adj[u.id].some((n) => atoms[n.to].element === 'O' && n.order === 2)) ||
      (v.element === 'C' && u.element === 'N' && adj[v.id].some((n) => atoms[n.to].element === 'O' && n.order === 2));
    if (!isAmide) {
      rotatableBonds++;
    }
  }

  // 6. Aromaticity & Fraction Csp3
  const heavyAtomCount = atoms.filter((a) => a.element !== 'H').length;
  const aromaticAtomCount = atoms.filter((a) => a.aromatic).length;
  const aromaticCycles = cycles.filter((c) => c.every((idx) => atoms[idx].aromatic));
  const aromaticRingCount = Math.min(ringCount, aromaticCycles.length || Math.floor(aromaticAtomCount / 6));

  const carbonAtoms = atoms.filter((a) => a.element === 'C');
  const sp3Carbons = carbonAtoms.filter(
    (a) => !a.aromatic && adj[a.id].every((n) => n.order === 1)
  ).length;
  const fractionCsp3 = carbonAtoms.length > 0 ? sp3Carbons / carbonAtoms.length : 0;

  // 7. Lipinski Rule of Five
  const mwOk = molecularWeight <= 500;
  const logpOk = logP <= 5;
  const hbdOk = hBondDonors <= 5;
  const hbaOk = hBondAcceptors <= 10;
  const violations = [mwOk, logpOk, hbdOk, hbaOk].filter((ok) => !ok).length;
  const lipinski: LipinskiResult = {
    passed: violations <= 1,
    violations,
    rules: { mwOk, logpOk, hbdOk, hbaOk },
  };

  // 8. QED-inspired Quantitative Estimate of Drug-likeness (0..1)
  const gauss = (val: number, mean: number, sigma: number) =>
    Math.exp(-0.5 * Math.pow((val - mean) / sigma, 2));
  const dMw = gauss(molecularWeight, 340, 140);
  const dLogP = gauss(logP, 2.5, 2.0);
  const dTpsa = gauss(tpsa, 72, 48);
  const dHbd = Math.max(0.15, 1 - Math.max(0, hBondDonors - 2) * 0.22);
  const dHba = Math.max(0.15, 1 - Math.max(0, hBondAcceptors - 6) * 0.14);
  const dRot = Math.max(0.2, 1 - Math.max(0, rotatableBonds - 5) * 0.1);
  const qedEstimate = Math.min(
    0.96,
    Math.max(0.08, Math.pow(dMw * dLogP * dTpsa * dHbd * dHba * dRot, 1 / 6))
  );

  // 9. Morgan Fingerprint (R=2, 2048 bits)
  const morganOnBits = computeMorganFingerprint(atoms, bonds, 2, 2048);

  const canonicalSmiles = rawSmiles.trim();
  const formula = buildFormula(atoms);
  const molHash = fnv1aHash(canonicalSmiles).toString(16).slice(0, 6).toUpperCase();

  const descriptors: MolecularDescriptors = {
    inputSmiles: rawSmiles.trim(),
    canonicalSmiles,
    formula,
    molecularWeight: Number(molecularWeight.toFixed(2)),
    logP: Number(logP.toFixed(2)),
    tpsa: Number(tpsa.toFixed(2)),
    hBondDonors,
    hBondAcceptors,
    rotatableBonds,
    heavyAtomCount,
    aromaticAtomCount,
    aromaticRingCount,
    ringCount,
    fractionCsp3: Number(fractionCsp3.toFixed(2)),
    qedEstimate: Number(qedEstimate.toFixed(3)),
    lipinski,
    morganOnBits,
    morganBitCount: morganOnBits.length,
  };

  const graph: MolecularGraph = {
    atoms,
    bonds,
    ringCount,
    aromaticRingCount,
  };

  return {
    success: true,
    moleculeId: options?.id ?? `MOL-${molHash}`,
    name: options?.name,
    descriptors,
    graph,
    analyzedAt: new Date().toISOString(),
  };
}
