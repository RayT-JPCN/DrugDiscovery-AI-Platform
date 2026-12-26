import express from 'express';
import { LruTtlCache } from '../src/scientific/v132Engine.ts';
import {
  parsePdbAtomicPocket,
  type ExternalServiceHealthItem,
  type ParsedAtomicPdbPocket,
  type SystemHealthProbeReport,
} from '../src/scientific/v134Engine.ts';
import { sharedCircuitBreaker } from './v135Router.ts';

const ALLOWED_PDB_HOSTS = new Set(['files.rcsb.org', 'alphafold.ebi.ac.uk']);
const PDB_ID_RE = /^[0-9][A-Z0-9]{3}$/;
const UNIPROT_RE = /^[A-NR-Z][0-9][A-Z0-9]{3}[0-9](?:[A-Z0-9]{3}[0-9])?$/i;

interface CachedPdbCoordsPayload extends ParsedAtomicPdbPocket {
  source: string;
  sourceMode: 'live_rcsb_pdb' | 'live_alphafold_pdb' | 'fallback_trace';
  pdbId: string | null;
  uniprotId: string | null;
}

const pdbCoordsCache = new LruTtlCache<CachedPdbCoordsPayload>({
  maxEntries: 120,
  ttlMs: 30 * 60_000,
});

const healthProbeCache = new LruTtlCache<SystemHealthProbeReport>({
  maxEntries: 4,
  ttlMs: 15_000,
});

async function fetchAllowlistedText(rawUrl: string, timeoutMs = 8000): Promise<string> {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:' || !ALLOWED_PDB_HOSTS.has(parsed.hostname)) {
    throw new Error('Blocked non-allowlisted structure URL');
  }
  const resp = await fetch(parsed.toString(), {
    method: 'GET',
    headers: { Accept: 'text/plain, chemical/x-pdb, */*' },
    redirect: 'follow',
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status}`);
  }
  // Guard max download size (~6 MB)
  const text = await resp.text();
  return text.slice(0, 6_000_000);
}

function buildDeterministicAtomicFallback(seed: string): CachedPdbCoordsPayload {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const caPoints: Array<[number, number, number, number]> = [];
  for (let i = 0; i < 140; i++) {
    const t = (i / 139) * Math.PI * 5;
    const r = 3.8 + Math.sin(t * 0.7 + (h % 7)) * 1.6;
    const x = Number((Math.cos(t) * r).toFixed(3));
    const y = Number((((i / 139) - 0.5) * 9.5 + Math.cos(t * 1.3) * 0.6).toFixed(3));
    const z = Number((Math.sin(t) * r).toFixed(3));
    const b = Number((78 + Math.sin(i * 0.25) * 14).toFixed(1));
    caPoints.push([x, y, z, b]);
  }
  const residueNames = ['CYS', 'ASN', 'LYS', 'VAL', 'ASP', 'PHE', 'LEU', 'GLU'];
  const pocketResidues = residueNames.map((resName, idx) => {
    const angle = (idx / residueNames.length) * Math.PI * 2;
    return {
      label: `${resName[0]}${resName.slice(1).toLowerCase()}${310 + idx * 9}`,
      resName,
      resSeq: 310 + idx * 9,
      chain: 'A',
      x: Number((Math.cos(angle) * 2.9).toFixed(3)),
      y: Number((Math.sin(angle * 1.4) * 1.5).toFixed(3)),
      z: Number((Math.sin(angle) * 2.9).toFixed(3)),
      plddtOrBfactor: 89.2,
      distanceToLigandAngstrom: Number((2.8 + (idx % 3) * 0.45).toFixed(2)),
    };
  });
  return {
    source: `Structural Pocket Model (${seed})`,
    sourceMode: 'fallback_trace',
    pdbId: null,
    uniprotId: null,
    residueCount: caPoints.length,
    caPoints,
    pocketResidues,
    cocrystalLigandName: null,
    cocrystalAtoms: [],
    centerOffset: [0, 0, 0],
    scaleFactor: 0.35,
  };
}

async function probeOneService(def: {
  id: string;
  name: string;
  url: string;
  displayEndpoint: string;
}): Promise<ExternalServiceHealthItem> {
  const started = Date.now();
  try {
    const resp = await fetch(def.url, {
      method: 'GET',
      headers: {
        Accept: 'application/json, text/plain, */*',
        'User-Agent': 'Mozilla/5.0 (compatible; WangcaiDrugDiscovery/1.35)',
      },
      signal: AbortSignal.timeout(4500),
    });
    const latencyMs = Date.now() - started;
    if (resp.ok) {
      sharedCircuitBreaker.recordSuccess(def.id);
      return {
        id: def.id,
        name: def.name,
        endpoint: def.displayEndpoint,
        status: latencyMs > 3000 ? 'degraded' : 'online',
        httpStatus: resp.status,
        latencyMs,
        detail: latencyMs > 3000 ? 'Connected (high latency)' : 'Live & operational',
      };
    }
    sharedCircuitBreaker.recordFailure(def.id);
    return {
      id: def.id,
      name: def.name,
      endpoint: def.displayEndpoint,
      status: 'degraded',
      httpStatus: resp.status,
      latencyMs,
      detail: `HTTP ${resp.status} — fallback cache active`,
    };
  } catch (err: unknown) {
    sharedCircuitBreaker.recordFailure(def.id);
    const latencyMs = Date.now() - started;
    const msg = err instanceof Error ? err.message : 'Timeout';
    return {
      id: def.id,
      name: def.name,
      endpoint: def.displayEndpoint,
      status: 'offline',
      httpStatus: null,
      latencyMs,
      detail: `${msg.slice(0, 60)} — local deterministic engine ready`,
    };
  }
}

export function createV134Router(): express.Router {
  const router = express.Router();

  /**
   * GET /api/structure/pdb-coords?pdbId=8BJU&uniprotId=P30291&symbol=WEE1
   * Fetches real RCSB PDB or AlphaFold DB atomic coordinates, extracts Cα trace,
   * 6 Å binding-pocket residues, and co-crystal HETATM ligand coordinates.
   */
  router.get('/api/structure/pdb-coords', async (req, res) => {
    const rawPdb = typeof req.query.pdbId === 'string' ? req.query.pdbId.trim().toUpperCase() : '';
    const validPdbId = PDB_ID_RE.test(rawPdb) ? rawPdb : null;
    const rawUni = typeof req.query.uniprotId === 'string' ? req.query.uniprotId.trim().toUpperCase() : '';
    const validUni = UNIPROT_RE.test(rawUni) ? rawUni : null;
    const symbol =
      typeof req.query.symbol === 'string'
        ? req.query.symbol.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24)
        : 'TARGET';

    if (!validPdbId && !validUni) {
      res.status(400).json({ error: '请提供有效的 4 位 PDB 编号或 UniProt 编号。' });
      return;
    }

    const cacheKey = `${validPdbId ?? 'NONE'}:${validUni ?? 'NONE'}`;
    const cached = pdbCoordsCache.get(cacheKey);
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      res.json(cached);
      return;
    }

    // 1. Prefer live experimental RCSB PDB structure
    if (validPdbId) {
      try {
        const pdbText = await fetchAllowlistedText(
          `https://files.rcsb.org/download/${encodeURIComponent(validPdbId)}.pdb`
        );
        const parsed = parsePdbAtomicPocket(pdbText, 220);
        if (parsed) {
          const payload: CachedPdbCoordsPayload = {
            source: `RCSB PDB (${validPdbId})`,
            sourceMode: 'live_rcsb_pdb',
            pdbId: validPdbId,
            uniprotId: validUni,
            ...parsed,
          };
          pdbCoordsCache.set(cacheKey, payload);
          res.setHeader('X-Cache', 'MISS');
          res.json(payload);
          return;
        }
      } catch {
        // Fall through to AlphaFold DB
      }
    }

    // 2. Fallback to live EBI AlphaFold DB PDB
    if (validUni) {
      try {
        const afText = await fetchAllowlistedText(
          `https://alphafold.ebi.ac.uk/files/AF-${encodeURIComponent(validUni)}-F1-model_v4.pdb`
        );
        const parsed = parsePdbAtomicPocket(afText, 220);
        if (parsed) {
          const payload: CachedPdbCoordsPayload = {
            source: `AlphaFold DB (AF-${validUni}-F1)`,
            sourceMode: 'live_alphafold_pdb',
            pdbId: validPdbId,
            uniprotId: validUni,
            ...parsed,
          };
          pdbCoordsCache.set(cacheKey, payload);
          res.setHeader('X-Cache', 'MISS');
          res.json(payload);
          return;
        }
      } catch {
        // Fall through to deterministic structural fallback
      }
    }

    const fallback = buildDeterministicAtomicFallback(validPdbId ?? validUni ?? symbol);
    res.setHeader('X-Cache', 'MISS');
    res.json({
      ...fallback,
      pdbId: validPdbId,
      uniprotId: validUni,
    });
  });

  /**
   * GET /api/system/health-probe
   * Runs a real-time connectivity & latency self-check across all 6 external scientific APIs.
   */
  router.get('/api/system/health-probe', async (req, res) => {
    const forceRefresh = req.query.fresh === '1' || req.query.fresh === 'true';
    if (!forceRefresh) {
      const cached = healthProbeCache.get('probe');
      if (cached) {
        res.setHeader('X-Cache', 'HIT');
        res.json({
          ...cached,
          pdbCoordsCache: pdbCoordsCache.stats(),
          circuitBreakers: sharedCircuitBreaker.getAllSnapshots(),
        });
        return;
      }
    }

    const targets = [
      {
        id: 'uniprot',
        name: 'UniProtKB REST API',
        displayEndpoint: 'rest.uniprot.org',
        url: 'https://rest.uniprot.org/uniprotkb/P35557?fields=accession,gene_primary&format=json',
      },
      {
        id: 'rcsb',
        name: 'RCSB PDB Data API',
        displayEndpoint: 'data.rcsb.org',
        url: 'https://data.rcsb.org/rest/v1/core/entry/4IXC',
      },
      {
        id: 'alphafold',
        name: 'AlphaFold DB (EBI)',
        displayEndpoint: 'alphafold.ebi.ac.uk',
        url: 'https://alphafold.ebi.ac.uk/api/uniprot/summary/P35557.json',
      },
      {
        id: 'pubchem',
        name: 'PubChem PUG REST',
        displayEndpoint: 'pubchem.ncbi.nlm.nih.gov',
        url: 'https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/2244/property/MolecularWeight/JSON',
      },
      {
        id: 'chembl',
        name: 'ChEMBL REST API (EBI)',
        displayEndpoint: 'www.ebi.ac.uk/chembl',
        url: 'https://www.ebi.ac.uk/chembl/api/data/status.json',
      },
      {
        id: 'clinicaltrials',
        name: 'ClinicalTrials.gov v2',
        displayEndpoint: 'clinicaltrials.gov',
        url: 'https://clinicaltrials.gov/api/v2/studies?query.term=WEE1&pageSize=1&fields=NCTId',
      },
    ];

    const services = await Promise.all(targets.map((t) => probeOneService(t)));
    const onlineCount = services.filter((s) => s.status === 'online').length;
    const report: SystemHealthProbeReport = {
      ok: true,
      version: 'v1.35.0',
      probedAtIso: new Date().toISOString(),
      overallStatus: onlineCount >= 4 ? 'healthy' : 'degraded',
      onlineCount,
      totalCount: services.length,
      services,
      routers: [
        'v132Router',
        'v133Router',
        'v134Router',
        'v135Router',
        'externalDbRouter',
        'sharesRouter',
      ],
      uptimeSec: Math.round(process.uptime()),
    };

    healthProbeCache.set('probe', report);
    res.setHeader('X-Cache', 'MISS');
    res.json({
      ...report,
      pdbCoordsCache: pdbCoordsCache.stats(),
      circuitBreakers: sharedCircuitBreaker.getAllSnapshots(),
    });
  });

  return router;
}
