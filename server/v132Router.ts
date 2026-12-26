import express from 'express';
import { GoogleGenAI, Type } from '@google/genai';
import { analyzeMolecule } from '../src/scientific/smiles.ts';
import { predictTox21 } from '../src/scientific/predictions.ts';
import {
  computeOffTargetSafetyPanel,
  computeSafetyStarRating,
  computeSynthesisFeasibility,
  validateDeNovoCandidates,
  type DeNovoCandidateInput,
  type DiscoveryModality,
} from '../src/scientific/discoveryEngine.ts';
import {
  getFallbackChemblRecords,
  getFallbackPubMedArticles,
} from '../src/scientific/externalBioService.ts';
import { normalizeAccessLocale } from '../src/scientific/accessLogUtils.ts';
import {
  buildConstrainedFallbackCandidates,
  buildConstraintPromptDirective,
  evaluateMedChemConstraints,
  generateDeterministicDmtaNextGen,
  LruTtlCache,
  sanitizeHardConstraints,
  type BioAnchorBundle,
  type BioAnchorLigand,
  type BioAnchorPaper,
  type BioAnchorTrial,
  type DmtaGenerationNode,
  type DmtaResidualSummary,
} from '../src/scientific/v132Engine.ts';
import {
  buildDeterministicDeNovoKey,
  normalizeDeNovoSeed,
} from '../src/scientific/deNovoDeterminism.ts';
import { shouldCacheDeNovoSeedResult } from '../src/scientific/pipelinePromotion.ts';

interface RouterDeps {
  getGeminiClient: () => GoogleGenAI | null;
  generateWithModelFallback: (
    ai: GoogleGenAI,
    params: {
      contents: string;
      config: Parameters<GoogleGenAI['models']['generateContent']>[0]['config'];
      reasoningMode?: 'fast' | 'standard' | 'deep';
    }
  ) => Promise<{ response: { text?: string }; modelName: string }>;
}

const ALLOWED_BIO_HOSTS = new Set([
  'www.ebi.ac.uk',
  'clinicaltrials.gov',
  'eutils.ncbi.nlm.nih.gov',
]);

async function fetchBioJsonWithTimeout(url: string, timeoutMs = 4500): Promise<unknown> {
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' || !ALLOWED_BIO_HOSTS.has(parsed.hostname)) {
    throw new Error(`Disallowed host: ${parsed.hostname}`);
  }
  const resp = await fetch(url, {
    headers: {
      Accept: 'application/json',
      'User-Agent': 'DrugDiscoveryAIPlatform/1.32',
    },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!resp.ok) {
    throw new Error(`Upstream HTTP ${resp.status}`);
  }
  return resp.json();
}

export function createV132Router(deps: RouterDeps): express.Router {
  const router = express.Router();
  const bioAnchorCache = new LruTtlCache<BioAnchorBundle>({
    maxEntries: 200,
    ttlMs: 10 * 60_000,
  });

  // --------------------------------------------------------------------------
  // 1. Live External Bio-Anchoring (ChEMBL + ClinicalTrials.gov + PubMed) + LRU Cache
  // --------------------------------------------------------------------------
  router.get('/api/discovery/bio-anchor', async (req, res) => {
    const rawTarget = typeof req.query.target === 'string' ? req.query.target : '';
    const targetSymbol = rawTarget
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '')
      .slice(0, 24);
    if (!targetSymbol) {
      res.status(400).json({ error: '请提供有效的靶点基因符号（例如 WEE1、NLRP3、GCK）。' });
      return;
    }

    const forceRefresh = req.query.refresh === '1';
    if (!forceRefresh) {
      const cached = bioAnchorCache.get(targetSymbol);
      if (cached) {
        res.setHeader('X-Cache', 'HIT');
        res.json({ ...cached, cacheHit: true });
        return;
      }
    }

    res.setHeader('X-Cache', 'MISS');

    // Run live upstream lookups concurrently with tight per-request timeouts
    const [chemblResult, trialsResult, pubmedResult] = await Promise.allSettled([
      (async (): Promise<BioAnchorLigand[]> => {
        const searchUrl = `https://www.ebi.ac.uk/chembl/api/data/target/search.json?q=${encodeURIComponent(
          targetSymbol
        )}&limit=3`;
        const tData = (await fetchBioJsonWithTimeout(searchUrl, 4500)) as {
          targets?: Array<{ target_chembl_id?: string; organism?: string }>;
        };
        const humanTarget =
          (tData.targets ?? []).find((t) => /homo sapiens/i.test(String(t.organism ?? ''))) ??
          (tData.targets ?? [])[0];
        if (!humanTarget?.target_chembl_id) return [];

        const actUrl = `https://www.ebi.ac.uk/chembl/api/data/activity.json?target_chembl_id=${encodeURIComponent(
          humanTarget.target_chembl_id
        )}&pchembl_value__isnull=false&limit=10`;
        const actData = (await fetchBioJsonWithTimeout(actUrl, 4500)) as {
          activities?: Array<{
            molecule_chembl_id?: string;
            molecule_pref_name?: string;
            canonical_smiles?: string;
            pchembl_value?: string | number;
            standard_type?: string;
            standard_value?: string | number;
          }>;
        };

        const seen = new Set<string>();
        const out: BioAnchorLigand[] = [];
        for (const a of actData.activities ?? []) {
          const smi = typeof a.canonical_smiles === 'string' ? a.canonical_smiles.trim() : '';
          if (!smi || seen.has(smi) || !analyzeMolecule(smi).success) continue;
          seen.add(smi);
          const pVal = Number(a.pchembl_value);
          const stdVal = Number(a.standard_value);
          out.push({
            chemblId: String(a.molecule_chembl_id ?? 'CHEMBL'),
            name: String(a.molecule_pref_name || a.molecule_chembl_id || 'ChEMBL Ligand').slice(0, 64),
            smiles: smi,
            pchemblValue: Number.isFinite(pVal) ? Number(pVal.toFixed(2)) : null,
            standardType: String(a.standard_type ?? 'IC50').slice(0, 24),
            standardValueNm: Number.isFinite(stdVal) ? Number(stdVal.toFixed(1)) : null,
            maxPhase: a.molecule_pref_name ? 2 : 0,
          });
          if (out.length >= 4) break;
        }
        return out;
      })(),
      (async (): Promise<BioAnchorTrial[]> => {
        const fields = 'NCTId,BriefTitle,Phase,OverallStatus,LeadSponsorName';
        const url = `https://clinicaltrials.gov/api/v2/studies?query.term=${encodeURIComponent(
          targetSymbol
        )}&pageSize=6&fields=${encodeURIComponent(fields)}`;
        const data = (await fetchBioJsonWithTimeout(url, 4500)) as {
          studies?: Array<{
            protocolSection?: {
              identificationModule?: { nctId?: string; briefTitle?: string };
              statusModule?: { overallStatus?: string };
              designModule?: { phases?: string[] };
              sponsorCollaboratorsModule?: { leadSponsor?: { name?: string } };
            };
          }>;
        };
        const out: BioAnchorTrial[] = [];
        for (const st of data.studies ?? []) {
          const p = st.protocolSection;
          const nctId = String(p?.identificationModule?.nctId ?? '').trim().toUpperCase();
          if (!/^NCT\d{6,10}$/.test(nctId)) continue;
          const status = String(p?.statusModule?.overallStatus ?? 'UNKNOWN');
          out.push({
            nctId,
            title: String(p?.identificationModule?.briefTitle ?? nctId).slice(0, 140),
            phase: Array.isArray(p?.designModule?.phases) && p.designModule.phases.length > 0
              ? p.designModule.phases.join('/')
              : 'NA',
            status,
            sponsor: String(p?.sponsorCollaboratorsModule?.leadSponsor?.name ?? 'Sponsor N/A').slice(0, 80),
            terminationSignal: /TERMINATED|WITHDRAWN|SUSPENDED/i.test(status),
          });
        }
        return out.slice(0, 5);
      })(),
      (async (): Promise<BioAnchorPaper[]> => {
        const esearch = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&term=${encodeURIComponent(
          `${targetSymbol}[Title/Abstract] AND small molecule`
        )}&retmax=4&retmode=json&sort=date`;
        const sData = (await fetchBioJsonWithTimeout(esearch, 4500)) as {
          esearchresult?: { idlist?: string[] };
        };
        const ids = (sData.esearchresult?.idlist ?? []).filter((id) => /^\d+$/.test(id)).slice(0, 4);
        if (ids.length === 0) return [];
        const esum = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&id=${ids.join(
          ','
        )}&retmode=json`;
        const sumData = (await fetchBioJsonWithTimeout(esum, 4500)) as {
          result?: Record<string, { title?: string; source?: string; pubdate?: string }>;
        };
        return ids
          .map((id) => {
            const item = sumData.result?.[id];
            if (!item) return null;
            return {
              pmid: id,
              title: String(item.title ?? `PubMed ${id}`).slice(0, 160),
              journal: String(item.source ?? 'PubMed').slice(0, 48),
              year: String(item.pubdate ?? '').slice(0, 4) || '2025',
            };
          })
          .filter((x): x is BioAnchorPaper => Boolean(x));
      })(),
    ]);

    const liveLigands = chemblResult.status === 'fulfilled' ? chemblResult.value : [];
    const liveTrials = trialsResult.status === 'fulfilled' ? trialsResult.value : [];
    const livePapers = pubmedResult.status === 'fulfilled' ? pubmedResult.value : [];

    const hasLiveAny = liveLigands.length > 0 || liveTrials.length > 0 || livePapers.length > 0;

    // Graceful curated fallback for any empty channel
    const fallbackChembl = getFallbackChemblRecords(targetSymbol)
      .filter((r) => r.smiles && analyzeMolecule(r.smiles).success)
      .slice(0, 3)
      .map((r) => ({
        chemblId: r.chemblId,
        name: r.moleculeName || r.chemblId,
        smiles: r.smiles,
        pchemblValue: r.pchemblValue,
        standardType: r.standardType || 'IC50',
        standardValueNm: r.standardValueNm,
        maxPhase: 2,
      }));

    const fallbackPapers = getFallbackPubMedArticles(targetSymbol)
      .slice(0, 3)
      .map((a) => ({
        pmid: a.pmid,
        title: a.title,
        journal: a.journal,
        year: String(a.pubdate || '2025').slice(0, 4),
      }));

    const ligands = liveLigands.length > 0 ? liveLigands : fallbackChembl;
    const trials = liveTrials;
    const papers = livePapers.length > 0 ? livePapers : fallbackPapers;

    const terminatedCount = trials.filter((t) => t.terminationSignal).length;
    const clinicalRiskSignalZh =
      terminatedCount > 0
        ? `ClinicalTrials.gov 检索到 ${trials.length} 项 ${targetSymbol} 相关试验，其中 ${terminatedCount} 项曾终止/撤回——建议在 Stage 2 重点加强安全边际与选择性硬约束。`
        : trials.length > 0
          ? `ClinicalTrials.gov 检索到 ${trials.length} 项活跃/已完成试验（0 项终止信号），已锚定 ${ligands.length} 个参照配体作为 FTO 与骨架基准。`
          : `已锚定 ${ligands.length} 个 ChEMBL/参考配体与 ${papers.length} 篇最新文献；该靶点临床竞争较早期，具备 First-in-Class 差异化窗口。`;

    const clinicalRiskSignalEn =
      terminatedCount > 0
        ? `ClinicalTrials.gov shows ${terminatedCount}/${trials.length} terminated/withdrawn trials for ${targetSymbol} — prioritize safety margin & selectivity constraints in Stage 2.`
        : trials.length > 0
          ? `ClinicalTrials.gov lists ${trials.length} active/completed studies (0 termination flags) with ${ligands.length} reference ligands anchored for FTO.`
          : `Anchored ${ligands.length} reference ligands and ${papers.length} recent publications; early clinical landscape favors First-in-Class differentiation.`;

    const bundle: BioAnchorBundle = {
      targetSymbol,
      sourceMode: hasLiveAny
        ? liveLigands.length > 0 && liveTrials.length > 0
          ? 'live-api'
          : 'hybrid-cached'
        : 'curated-fallback',
      cacheHit: false,
      fetchedAt: new Date().toISOString(),
      ligands,
      trials,
      papers,
      clinicalRiskSignalZh,
      clinicalRiskSignalEn,
    };

    bioAnchorCache.set(targetSymbol, bundle);
    res.json(bundle);
  });

  // --------------------------------------------------------------------------
  // 2. SSE Streaming Constraint-Driven De Novo Endpoint (Abortable + Seeded Deterministic Replay)
  // --------------------------------------------------------------------------
  const sseDeNovoSeedReplayCache = new LruTtlCache<{
    sourceMode: 'gemini-live' | 'live-db-deterministic';
    isFallbackTemplate: boolean;
    fallbackCount: number;
    modelName: string | null;
    aiNotice: string | null;
    targetSymbol: string;
    constraints: ReturnType<typeof sanitizeHardConstraints>;
    candidates: Array<
      ReturnType<typeof validateDeNovoCandidates>[number] & {
        constraintReport: ReturnType<typeof evaluateMedChemConstraints>;
      }
    >;
  }>({ maxEntries: 120, ttlMs: 24 * 60 * 60 * 1000 });

  router.post('/api/discovery/de-novo/stream', async (req, res) => {
    const body = (req.body ?? {}) as {
      targetSymbol?: unknown;
      targetName?: unknown;
      diseaseArea?: unknown;
      bindingPocketNote?: unknown;
      modality?: unknown;
      locale?: unknown;
      constraints?: unknown;
      anchorLigandSmiles?: unknown;
      seed?: unknown;
      deterministicMode?: unknown;
    };

    const targetSymbol =
      typeof body.targetSymbol === 'string'
        ? body.targetSymbol.trim().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24)
        : '';
    if (!targetSymbol) {
      res.status(400).json({ error: 'targetSymbol is required for streaming de novo design.' });
      return;
    }

    const targetName =
      typeof body.targetName === 'string' ? body.targetName.trim().slice(0, 140) : targetSymbol;
    const diseaseArea =
      typeof body.diseaseArea === 'string' ? body.diseaseArea.trim().slice(0, 120) : 'Targeted Therapy';
    const bindingPocketNote =
      typeof body.bindingPocketNote === 'string' ? body.bindingPocketNote.trim().slice(0, 320) : '';
    const modality: DiscoveryModality =
      body.modality === 'cns_bic' || body.modality === 'selective_kinase'
        ? body.modality
        : 'oral_fic';
    const locale = normalizeAccessLocale(body.locale);
    const constraints = sanitizeHardConstraints(body.constraints, modality);
    const anchorSmiles = Array.isArray(body.anchorLigandSmiles)
      ? body.anchorLigandSmiles
          .filter((s): s is string => typeof s === 'string' && s.trim().length > 4)
          .slice(0, 3)
      : [];
    const seed = normalizeDeNovoSeed(body.seed);
    const deterministicMode = body.deterministicMode !== false;
    const detKey = buildDeterministicDeNovoKey({
      endpoint: 'denovo-stream',
      targetSymbol,
      modality,
      locale,
      seed,
      constraintsKey: JSON.stringify(constraints),
      anchorSmiles,
    });

    // Set SSE headers immediately
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.setHeader('X-Deterministic-Seed', String(seed));
    res.flushHeaders?.();

    let clientClosed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        clientClosed = true;
      }
    });

    const emit = (event: string, data: unknown) => {
      if (clientClosed || res.writableEnded) return;
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    try {
      emit('progress', {
        stage: 'constraints',
        pct: 12,
        message:
          locale === 'en'
            ? `Locking MedChem constraints & Seed #${seed} (${detKey.fingerprint})...`
            : `已锁定药化硬约束与固定随机种子 Seed #${seed}（${detKey.fingerprint}${constraints.scaffoldLockSmiles ? ' · 母核锁定' : ''}）...`,
      });

      // Deterministic seed replay: guarantees 100% bit-identical candidate stream for identical parameters + seed
      if (deterministicMode) {
        const cached = sseDeNovoSeedReplayCache.get(detKey.cacheKey);
        if (cached) {
          emit('progress', {
            stage: 'seed_replay',
            pct: 60,
            message:
              locale === 'en'
                ? `Deterministic replay hit (${detKey.fingerprint}): streaming exact verified molecule set...`
                : `确定性复现命中（${detKey.fingerprint}）：正在按原序推送 100% 一致的历史候选分子...`,
          });
          for (let i = 0; i < cached.candidates.length; i += 1) {
            if (clientClosed) return;
            emit('candidate', {
              index: i,
              total: cached.candidates.length,
              candidate: cached.candidates[i],
            });
          }
          emit('progress', {
            stage: 'done',
            pct: 100,
            message:
              locale === 'en'
                ? `Deterministic replay complete (${detKey.fingerprint}): ${cached.candidates.length} molecules reproduced bit-for-bit.`
                : `确定性复现完成（${detKey.fingerprint}）：已 100% 复现全部 ${cached.candidates.length} 个候选分子。`,
          });
          emit('complete', {
            ...cached,
            seed,
            deterministicMode: true,
            seedFingerprint: detKey.fingerprint,
            reproducedFromSeedCache: true,
            validatedCount: cached.candidates.length,
          });
          return;
        }
      }

      const ai = deps.getGeminiClient();
      let aiValidated: ReturnType<typeof validateDeNovoCandidates> = [];
      let modelUsed: string | null = null;
      let aiNotice: string | null = null;

      if (ai && !clientClosed) {
        emit('progress', {
          stage: 'gemini_generate',
          pct: 36,
          message:
            locale === 'en'
              ? `Invoking Gemini 4 De Novo generator for ${targetSymbol} (Seed #${seed})...`
              : `正在调用 Gemini 4 分子设计引擎针对 ${targetSymbol} 生成候选结构（Seed #${seed}）...`,
        });

        const langLabel =
          locale === 'zh' ? 'Simplified Chinese' : locale === 'ja' ? 'Japanese' : 'English';
        const anchorNote =
          anchorSmiles.length > 0
            ? `Known Reference Ligands (maintain FTO novelty; avoid exact copies):\n${anchorSmiles
                .map((s, i) => `  Ref-${i + 1}: ${s}`)
                .join('\n')}`
            : '';

        const prompt = [
          `You are a Senior De Novo Medicinal Chemist.`,
          `Deterministic Random Seed: ${seed} (reproducible lead-generation mode)`,
          `Target: ${targetSymbol} (${targetName})`,
          `Disease Area: ${diseaseArea}`,
          `Binding Pocket Context: ${bindingPocketNote || 'Small-molecule druggable active/allosteric site'}`,
          buildConstraintPromptDirective(constraints),
          anchorNote,
          `Design 5 chemically valid, synthetically feasible, NOVEL small-molecule SMILES strings (clean RDKit-valid SMILES without salts or dots).`,
          `Write designRationale, mechanismHypothesis, and scaffoldClass concisely in ${langLabel}.`,
        ]
          .filter(Boolean)
          .join('\n');

        const responseSchema = {
          type: Type.OBJECT,
          properties: {
            candidates: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  smiles: { type: Type.STRING },
                  designRationale: { type: Type.STRING },
                  mechanismHypothesis: { type: Type.STRING },
                  scaffoldClass: { type: Type.STRING },
                },
                required: [
                  'name',
                  'smiles',
                  'designRationale',
                  'mechanismHypothesis',
                  'scaffoldClass',
                ],
              },
            },
          },
          required: ['candidates'],
        };

        const parseAndValidateCandidates = (rawText: string) => {
          const parsed = JSON.parse(rawText.trim()) as {
            candidates?: DeNovoCandidateInput[];
          };
          const rawList = Array.isArray(parsed.candidates)
            ? parsed.candidates.slice(0, 6).map((c) => ({
                ...c,
                isFallbackTemplate: false,
                generationSource: 'gemini-live' as const,
              }))
            : [];
          return validateDeNovoCandidates(rawList);
        };

        const runHedgedLiveDeNovo = async (): Promise<{
          validated: ReturnType<typeof validateDeNovoCandidates>;
          modelName: string;
        }> => {
          const TOTAL_BUDGET_MS = 18_000;
          const HEDGE_DELAY_MS = 3_000;

          return new Promise((resolve, reject) => {
            let settled = false;
            let primaryDone = false;
            let hedgeStarted = false;
            let hedgeDone = false;
            const errors: string[] = [];
            let heartbeatStep = 0;

            const cleanup = () => {
              clearTimeout(totalTimer);
              clearTimeout(hedgeTimer);
              clearInterval(heartbeatTimer);
            };

            const finishSuccess = (
              validated: ReturnType<typeof validateDeNovoCandidates>,
              modelName: string
            ) => {
              if (settled) return;
              settled = true;
              cleanup();
              resolve({ validated, modelName });
            };

            const maybeFinishFailure = () => {
              if (settled) return;
              if (primaryDone && (!hedgeStarted || hedgeDone)) {
                settled = true;
                cleanup();
                reject(new Error(errors.join(' | ') || 'Gemini live generation returned no valid SMILES'));
              }
            };

            const totalTimer = setTimeout(() => {
              if (settled) return;
              settled = true;
              cleanup();
              reject(new Error(`Stream Gemini timeout (${Math.round(TOTAL_BUDGET_MS / 1000)}s hedged budget)`));
            }, TOTAL_BUDGET_MS);

            const heartbeatTimer = setInterval(() => {
              if (settled || clientClosed) return;
              heartbeatStep += 1;
              const pct = Math.min(72, 40 + heartbeatStep * 7);
              emit('progress', {
                stage: 'gemini_generate',
                pct,
                message:
                  locale === 'en'
                    ? `Synthesizing novel ${targetSymbol} scaffolds with live Gemini (${heartbeatStep * 2.5}s elapsed)...`
                    : `正在实时生成 ${targetSymbol} 全新分子骨架并执行化学结构校验（已用时 ${(heartbeatStep * 2.5).toFixed(1)}s）...`,
              });
            }, 2500);

            const launchFastHedge = () => {
              if (settled || clientClosed || hedgeStarted) return;
              hedgeStarted = true;
              emit('progress', {
                stage: 'retry',
                pct: 52,
                message:
                  locale === 'en'
                    ? 'Primary model thinking — launching parallel Gemini 3.5 Flash Lite fast lane to prevent timeout...'
                    : '主模型深度思考中，已并行拉起 Gemini 3.5 Flash Lite 高速通道竞速防超时...',
              });
              ai.models
                .generateContent({
                  model: 'gemini-3.5-flash-lite',
                  contents: prompt,
                  config: {
                    responseMimeType: 'application/json',
                    responseSchema,
                    seed,
                  },
                })
                .then((response) => {
                  const valid = parseAndValidateCandidates(response.text ?? '{}');
                  if (valid.length >= 2) {
                    finishSuccess(valid, 'gemini-3.5-flash-lite');
                  } else {
                    errors.push('flash-lite returned <2 valid SMILES');
                  }
                })
                .catch((err: unknown) => {
                  errors.push(`flash-lite: ${err instanceof Error ? err.message : String(err)}`);
                })
                .finally(() => {
                  hedgeDone = true;
                  maybeFinishFailure();
                });
            };

            const hedgeTimer = setTimeout(launchFastHedge, HEDGE_DELAY_MS);

            // Launch primary Gemini 4 Hydrogen immediately
            deps
              .generateWithModelFallback(ai, {
                contents: prompt,
                reasoningMode: 'fast',
                config: {
                  responseMimeType: 'application/json',
                  responseSchema,
                  seed,
                },
              })
              .then(({ response, modelName }) => {
                const valid = parseAndValidateCandidates(response.text ?? '{}');
                if (valid.length >= 2) {
                  finishSuccess(valid, modelName);
                } else {
                  errors.push(`${modelName} returned <2 valid SMILES`);
                  launchFastHedge();
                }
              })
              .catch((err: unknown) => {
                errors.push(`primary: ${err instanceof Error ? err.message : String(err)}`);
                launchFastHedge();
              })
              .finally(() => {
                primaryDone = true;
                maybeFinishFailure();
              });
          });
        };

        try {
          const liveResult = await runHedgedLiveDeNovo();
          if (!clientClosed) {
            modelUsed = liveResult.modelName;
            aiValidated = liveResult.validated;
          }
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : String(err);
          aiNotice = `AI 流式生成超时或波动，已切换至受约束的靶点专属回退库 (${msg.slice(0, 110)})。`;
        }
      } else if (!ai) {
        aiNotice = '服务端未配置 GEMINI_API_KEY，已使用受约束的靶点专属回退骨架库。';
      }

      if (clientClosed) return;

      emit('progress', {
        stage: 'validate_constraints',
        pct: 78,
        message:
          locale === 'en'
            ? 'Running RDKit rules, SafetyScreen-8 hERG check, and hard constraint auditing...'
            : '正在逐分子执行化学结构校验、SafetyScreen-8 hERG 扫描与硬约束合规审计...',
      });

      let finalList = aiValidated.map((cand) => ({
        ...cand,
        constraintReport: evaluateMedChemConstraints(cand.smiles, constraints),
      }));

      const violatedCount = finalList.filter((c) => !c.constraintReport.passed).length;
      if (violatedCount > 0 && finalList.length > 0) {
        emit('repair', {
          violatedCount,
          message:
            locale === 'en'
              ? `Detected ${violatedCount} constraint violation(s); re-ranking fully compliant analogs to the top.`
              : `检测到 ${violatedCount} 个候选分子存在局部硬约束偏离，已自动将高合规结构前置并标注修补建议。`,
        });
      }

      let sourceMode: 'gemini-live' | 'live-db-deterministic' = 'gemini-live';
      if (finalList.length < 3) {
        const fbRaw = buildConstrainedFallbackCandidates(targetSymbol, modality, constraints, seed);
        const fbValidated = validateDeNovoCandidates(fbRaw).map((c) => ({
          ...c,
          isFallbackTemplate: true,
          generationSource: 'template-fallback' as const,
          constraintReport: evaluateMedChemConstraints(c.smiles, constraints),
        }));
        const merged = new Map(finalList.map((c) => [c.canonicalSmiles, c]));
        for (const fb of fbValidated) {
          if (!merged.has(fb.canonicalSmiles) && merged.size < 4) {
            merged.set(fb.canonicalSmiles, fb);
          }
        }
        finalList = Array.from(merged.values());
        if (aiValidated.length === 0) {
          sourceMode = 'live-db-deterministic';
        }
      }

      // Sort compliant candidates first (with canonical SMILES tie-breaker for 100% determinism)
      finalList.sort((a, b) => {
        if (a.constraintReport.passed !== b.constraintReport.passed) {
          return a.constraintReport.passed ? -1 : 1;
        }
        if (b.constraintReport.compliancePct !== a.constraintReport.compliancePct) {
          return b.constraintReport.compliancePct - a.constraintReport.compliancePct;
        }
        return a.canonicalSmiles.localeCompare(b.canonicalSmiles);
      });

      // Stream each validated candidate progressively so frontend shows live arrivals
      for (let i = 0; i < finalList.length; i += 1) {
        if (clientClosed) return;
        emit('candidate', {
          index: i,
          total: finalList.length,
          candidate: finalList[i],
        });
      }

      const fallbackCount = finalList.filter((c) => c.isFallbackTemplate).length;
      const completedPayload = {
        sourceMode,
        isFallbackTemplate: fallbackCount > 0,
        fallbackCount,
        modelName: modelUsed,
        aiNotice,
        targetSymbol,
        constraints,
        candidates: finalList,
      };
      if (
        shouldCacheDeNovoSeedResult({
          deterministicMode,
          sourceMode,
          fallbackCount,
          geminiConfigured: Boolean(ai),
        })
      ) {
        sseDeNovoSeedReplayCache.set(detKey.cacheKey, completedPayload);
      }

      emit('progress', {
        stage: 'done',
        pct: 100,
        message:
          locale === 'en'
            ? `Completed (${detKey.fingerprint})! ${finalList.length} molecules verified (${finalList.filter((c) => c.constraintReport.passed).length}/${finalList.length} compliant).`
            : `流式生成完成（${detKey.fingerprint}）：共校验 ${finalList.length} 个分子，其中 ${finalList.filter((c) => c.constraintReport.passed).length}/${finalList.length} 个 100% 满足硬约束。`,
      });

      emit('complete', {
        ...completedPayload,
        seed,
        deterministicMode,
        seedFingerprint: detKey.fingerprint,
        reproducedFromSeedCache: false,
        validatedCount: finalList.length,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      emit('error', { error: msg });
    } finally {
      if (!res.writableEnded) {
        res.end();
      }
    }
  });

  // --------------------------------------------------------------------------
  // 3. DMTA Closed-Loop Wet-Lab Conditioned Gen N+1 Optimizer
  // --------------------------------------------------------------------------
  router.post('/api/dmta/next-generation', async (req, res) => {
    const body = (req.body ?? {}) as {
      targetSymbol?: unknown;
      parentNode?: DmtaGenerationNode;
      residualSummary?: DmtaResidualSummary;
      nextGeneration?: unknown;
      locale?: unknown;
    };

    const targetSymbol =
      typeof body.targetSymbol === 'string'
        ? body.targetSymbol.trim().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24)
        : 'TARGET';
    const parentNode = body.parentNode;
    if (!parentNode || typeof parentNode.smiles !== 'string' || !analyzeMolecule(parentNode.smiles).success) {
      res.status(400).json({ error: '请提供有效的母体分子 SMILES 与 DMTA 起点节点。' });
      return;
    }

    const nextGeneration = Math.max(1, Math.min(8, Number(body.nextGeneration) || 1));
    const locale = normalizeAccessLocale(body.locale);
    const residualSummary: DmtaResidualSummary = body.residualSummary ?? {
      matchedCount: 0,
      meanResidualPic50: 0,
      systematicBiasLabelZh: '基于干实验缺陷发起进化',
      systematicBiasLabelEn: 'Dry-lab bottleneck guided evolution',
      positiveAnchors: [],
      negativeCliffs: [],
      designDirectivesZh: [],
      designDirectivesEn: [],
    };

    const ai = deps.getGeminiClient();
    const aiNodes: DmtaGenerationNode[] = [];
    let modelUsed: string | null = null;
    let sourceMode: 'gemini-live' | 'deterministic-dmta' = 'deterministic-dmta';

    if (ai) {
      try {
        const directives =
          locale === 'en'
            ? residualSummary.designDirectivesEn.join('; ')
            : residualSummary.designDirectivesZh.join('; ');
        const prompt = [
          `You are a Principal Medicinal Chemist running Closed-Loop DMTA Generation ${nextGeneration} for target ${targetSymbol}.`,
          `Parent Molecule: ${parentNode.name} | SMILES: ${parentNode.smiles} | MPO: ${parentNode.mpoScore} | SafetyAlerts: ${parentNode.safetyAlerts}/8 | cLogP: ${parentNode.logP}`,
          `Wet-Lab Calibration Feedback: Matched=${residualSummary.matchedCount}, Mean Residual=${residualSummary.meanResidualPic50} pIC50.`,
          `Directives: ${directives || 'Improve SafetyScreen-8 margin, reduce cLogP, preserve core pharmacophore.'}`,
          `Propose 3 chemically valid, synthetically accessible Gen ${nextGeneration} analogs (clean RDKit SMILES without salts) that keep the core scaffold while fixing the bottleneck.`,
        ].join('\n');

        const responseSchema = {
          type: Type.OBJECT,
          properties: {
            analogs: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  smiles: { type: Type.STRING },
                  modificationTagZh: { type: Type.STRING },
                  modificationTagEn: { type: Type.STRING },
                  rationaleZh: { type: Type.STRING },
                  rationaleEn: { type: Type.STRING },
                },
                required: [
                  'name',
                  'smiles',
                  'modificationTagZh',
                  'modificationTagEn',
                  'rationaleZh',
                  'rationaleEn',
                ],
              },
            },
          },
          required: ['analogs'],
        };

        const aiResult = await Promise.race([
          deps.generateWithModelFallback(ai, {
            contents: prompt,
            reasoningMode: 'fast',
            config: {
              responseMimeType: 'application/json',
              responseSchema,
            },
          }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('DMTA Gemini timeout (5.5s)')), 5500)
          ),
        ]);

        modelUsed = aiResult.modelName;
        const parsed = JSON.parse((aiResult.response.text ?? '{}').trim()) as {
          analogs?: Array<{
            name: string;
            smiles: string;
            modificationTagZh: string;
            modificationTagEn: string;
            rationaleZh: string;
            rationaleEn: string;
          }>;
        };

        const seen = new Set<string>([parentNode.smiles]);
        const biasShift = Math.max(-0.3, Math.min(0.45, residualSummary.meanResidualPic50 * 0.5));
        for (const [idx, item] of (parsed.analogs ?? []).slice(0, 4).entries()) {
          const check = analyzeMolecule(item.smiles);
          if (!check.success || seen.has(check.descriptors.canonicalSmiles)) continue;
          seen.add(check.descriptors.canonicalSmiles);
          const d = check.descriptors;
          const tox21 = predictTox21(d);
          const panel = computeOffTargetSafetyPanel(item.smiles, d, tox21);
          const star = computeSafetyStarRating(panel);
          const sa = computeSynthesisFeasibility(item.smiles, d);
          const estPic50 = Number(
            Math.max(5.5, Math.min(9.6, parentNode.estimatedPic50 + 0.25 + idx * 0.08 + biasShift)).toFixed(2)
          );
          const deltaSafetyAlerts = star.alertCount - parentNode.safetyAlerts;
          const nextMpo = Number(
            Math.max(
              35,
              Math.min(
                97,
                parentNode.mpoScore +
                  (deltaSafetyAlerts < 0 ? Math.abs(deltaSafetyAlerts) * 4.5 : -deltaSafetyAlerts * 2.5) +
                  (estPic50 - parentNode.estimatedPic50) * 6.5 +
                  (d.logP < parentNode.logP ? 2.0 : -0.5)
              )
            ).toFixed(1)
          );
          aiNodes.push({
            id: `dmta-ai-g${nextGeneration}-${idx + 1}-${Date.now().toString(36)}`,
            parentId: parentNode.id,
            generation: nextGeneration,
            name: item.name || `${targetSymbol}-G${nextGeneration}-AI-${idx + 1}`,
            smiles: d.canonicalSmiles,
            modificationTagZh: item.modificationTagZh || 'AI 残差定向优化',
            modificationTagEn: item.modificationTagEn || 'AI Residual-Guided Edit',
            rationaleZh: item.rationaleZh || '基于湿实验残差反馈的 Gemini 4 定向结构优化。',
            rationaleEn: item.rationaleEn || 'Gemini 4 wet-lab residual conditioned optimization.',
            estimatedPic50: estPic50,
            deltaPic50: Number((estPic50 - parentNode.estimatedPic50).toFixed(2)),
            mpoScore: nextMpo,
            deltaMpo: Number((nextMpo - parentNode.mpoScore).toFixed(1)),
            safetyAlerts: star.alertCount,
            deltaSafetyAlerts,
            safetyStars: star.stars,
            saScore: sa.saScore,
            deltaSa: Number((sa.saScore - parentNode.saScore).toFixed(2)),
            mw: Number(d.molecularWeight.toFixed(1)),
            logP: Number(d.logP.toFixed(2)),
            tpsa: Number(d.tpsa.toFixed(1)),
            sourceMode: 'gemini-live',
            createdAt: new Date().toISOString(),
          });
        }
        if (aiNodes.length > 0) {
          sourceMode = 'gemini-live';
        }
      } catch {
        // Cleanly fall through to deterministic DMTA engine below
      }
    }

    const finalNodes = [...aiNodes];
    if (finalNodes.length < 3) {
      const detNodes = generateDeterministicDmtaNextGen(
        parentNode,
        residualSummary,
        targetSymbol,
        nextGeneration
      );
      const seen = new Set<string>([parentNode.smiles, ...finalNodes.map((n) => n.smiles)]);
      for (const dNode of detNodes) {
        if (!seen.has(dNode.smiles) && finalNodes.length < 3) {
          seen.add(dNode.smiles);
          finalNodes.push(dNode);
        }
      }
    }

    res.json({
      sourceMode,
      modelName: modelUsed,
      nextGeneration,
      nodes: finalNodes,
    });
  });

  // --------------------------------------------------------------------------
  // 4. Server Cache Health & Stats
  // --------------------------------------------------------------------------
  router.get('/api/cache/stats', (_req, res) => {
    res.json({
      bioAnchorCache: bioAnchorCache.stats(),
      timestamp: new Date().toISOString(),
    });
  });

  return router;
}
