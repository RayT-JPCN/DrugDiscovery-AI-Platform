import express from 'express';
import type { ClinicalTrialStudy } from '../src/scientific/v114Engine.ts';

interface ExternalDbRouterDeps {
  sanitizeExternalQuery: (raw: unknown) => string | null;
  fetchAllowlistedJson: (rawUrl: string) => Promise<unknown>;
}

/**
 * Modular External Scientific Database Proxy Router (extracted from server.ts in v1.34.0).
 * Hosts ClinicalTrials.gov v2 live trials proxy and external connector registry metadata.
 */
export function createExternalDbRouter(deps: ExternalDbRouterDeps): express.Router {
  const router = express.Router();

  router.get('/api/external/trials', async (req, res) => {
    const query = deps.sanitizeExternalQuery(req.query.q);
    if (!query) {
      res.status(400).json({ error: '请提供有效的靶点或适应症关键词（例如 WEE1、NLRP3、EGFR）。' });
      return;
    }

    try {
      const fields =
        'NCTId,BriefTitle,Phase,OverallStatus,LeadSponsorName,Condition,EnrollmentCount';
      const url = `https://clinicaltrials.gov/api/v2/studies?query.term=${encodeURIComponent(
        query
      )}&pageSize=8&fields=${encodeURIComponent(fields)}`;
      const data = (await deps.fetchAllowlistedJson(url)) as {
        studies?: Array<{
          protocolSection?: {
            identificationModule?: { nctId?: string; briefTitle?: string };
            statusModule?: { overallStatus?: string };
            designModule?: { phases?: string[]; enrollmentInfo?: { count?: number } };
            sponsorCollaboratorsModule?: { leadSponsor?: { name?: string } };
            conditionsModule?: { conditions?: string[] };
          };
        }>;
      };

      const NCT_RE = /^NCT\d{6,10}$/;
      const phaseCounts: Record<string, number> = {};
      const studies: ClinicalTrialStudy[] = [];

      for (const st of data?.studies ?? []) {
        const p = st.protocolSection;
        const nctId = String(p?.identificationModule?.nctId ?? '').trim().toUpperCase();
        if (!NCT_RE.test(nctId)) continue;
        const phases = Array.isArray(p?.designModule?.phases) ? p.designModule.phases : [];
        const phaseLabel = phases.length > 0 ? phases.join('/') : 'NA';
        phaseCounts[phaseLabel] = (phaseCounts[phaseLabel] ?? 0) + 1;

        const enrollmentRaw = p?.designModule?.enrollmentInfo?.count;
        studies.push({
          nctId,
          title: String(p?.identificationModule?.briefTitle ?? nctId).slice(0, 180),
          phase: phaseLabel,
          status: String(p?.statusModule?.overallStatus ?? 'UNKNOWN').slice(0, 48),
          sponsor: String(p?.sponsorCollaboratorsModule?.leadSponsor?.name ?? 'Sponsor N/A').slice(0, 96),
          conditions: Array.isArray(p?.conditionsModule?.conditions)
            ? p.conditionsModule.conditions.slice(0, 3).map((c) => String(c).slice(0, 64))
            : [],
          enrollment:
            typeof enrollmentRaw === 'number' && Number.isFinite(enrollmentRaw) ? enrollmentRaw : null,
          url: `https://clinicaltrials.gov/study/${nctId}`,
        });
      }

      res.json({
        query,
        totalFetched: studies.length,
        phaseCounts,
        studies,
        source: 'ClinicalTrials.gov API v2',
        fetchedAt: new Date().toISOString(),
        notice: null,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      res.status(502).json({
        query,
        totalFetched: 0,
        phaseCounts: {},
        studies: [],
        source: 'Unavailable',
        fetchedAt: new Date().toISOString(),
        error: `无法实时连接 ClinicalTrials.gov v2（${msg.slice(0, 80)}）。`,
      });
    }
  });

  router.get('/api/external/registry', (_req, res) => {
    res.json({
      version: 'v1.34.0',
      connectors: [
        { id: 'uniprot', host: 'rest.uniprot.org', role: 'Target sequence, disease & cross-refs' },
        { id: 'rcsb', host: 'data.rcsb.org / files.rcsb.org', role: 'Experimental X-ray/Cryo-EM PDB structures' },
        { id: 'alphafold', host: 'alphafold.ebi.ac.uk', role: 'Predicted 3D structures & pLDDT' },
        { id: 'pubchem', host: 'pubchem.ncbi.nlm.nih.gov', role: 'Compound properties, 2D similarity & building blocks' },
        { id: 'chembl', host: 'www.ebi.ac.uk/chembl', role: 'Bioactivity IC50/Ki assays & FTO Tanimoto hits' },
        { id: 'clinicaltrials', host: 'clinicaltrials.gov', role: 'Phase I–III competitive pipeline studies' },
      ],
    });
  });

  return router;
}
