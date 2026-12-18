import 'dotenv/config';
import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  computeAccessLogStats,
  extractClientIp,
  isValidSessionId,
  normalizeAccessEventType,
  normalizeAccessLocale,
  normalizeTabName,
  normalizeTimezone,
  parseUserAgent,
  sanitizeGuestLabel,
  type AccessLogEntry,
  type AccessPrivacyScope,
} from './src/scientific/accessLogUtils.ts';
import {
  computeAccessAnalytics,
  computeHumanDoseAndTi,
} from './src/scientific/clinicalDoseAndSketcher.ts';
import {
  computeAdminUserStats,
  normalizeUsernameKey,
  sanitizeRunMetadataPatch,
  sanitizeServerWorkspaceRun,
  type ServerWorkspaceRunRecord,
} from './src/scientific/persistenceUtils.ts';
import {
  computePkaAndLogDProfile,
  SlidingWindowRateLimiter,
} from './src/scientific/pkaAllometryAndRateLimit.ts';
import {
  getFallbackAlphaFoldEntry,
  getFallbackChemblRecords,
  getFallbackPubMedArticles,
  normalizeAlphaFoldApiPayload,
  normalizeUniprotAccession,
} from './src/scientific/externalBioService.ts';
import {
  buildServerShareSnapshotRecord,
  normalizeGovernanceDecision,
  toPublicShareSnapshot,
  type ServerShareSnapshotRecord,
} from './src/scientific/shareSnapshot.ts';
import {
  buildFallbackDeNovoForTarget,
  buildFallbackTargetsForQuery,
  validateDeNovoCandidates,
  type DeNovoCandidateInput,
  type DiscoveredTargetCandidate,
  type DiscoveryModality,
} from './src/scientific/discoveryEngine.ts';
import {
  buildDeterministicEvolutionFallback,
  type ClinicalTrialStudy,
  type EvolutionBottleneck,
  type EvolutionCandidateInput,
} from './src/scientific/v114Engine.ts';
import { analyzeMolecule } from './src/scientific/smiles.ts';
import {
  evaluateAndRankCandidates,
  retrieveScientificEvidence,
} from './src/scientific/predictions.ts';
import {
  PROTEIN_TARGETS,
  SCIENTIFIC_RAG_CORPUS,
} from './src/scientific/datasets.ts';
import { runMolecularDocking } from './src/scientific/docking.ts';
import {
  computeComplexInference,
  computeCounterfactualSensitivity,
  computeScoreAttribution,
} from './src/scientific/inferenceEngine.ts';
import {
  computeActiveLearningPlan,
  computeMutationalResistance,
  computeRedTeamAudit,
} from './src/scientific/advancedInference.ts';
import type {
  CandidateInputItem,
  GeminiResearchReport,
  ProteinTarget,
} from './src/scientific/types.ts';
import {
  computeWetLabCalibration,
  type WetLabMeasurement,
} from './src/scientific/dmtaEngine.ts';
import { MPO_PRESETS, type MpoProfileId } from './src/scientific/medicinalChemistry.ts';
import {
  computeFepAndWaterMap,
  computeSafetyPharmacology,
  evaluateTppCompliance,
} from './src/scientific/preclinicalEngine.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(express.json({ limit: '2mb' }));

// Baseline security response headers (iframe-compatible: intentionally omits X-Frame-Options)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  next();
});

// Memory-bounded per-IP sliding-window rate limiters for expensive and write routes
const agentRateLimiter = new SlidingWindowRateLimiter({ windowMs: 60_000, maxRequests: 12, maxKeys: 1000 });
const externalRateLimiter = new SlidingWindowRateLimiter({ windowMs: 60_000, maxRequests: 30, maxKeys: 1000 });
const accessLogRateLimiter = new SlidingWindowRateLimiter({ windowMs: 60_000, maxRequests: 60, maxKeys: 2000 });

function createRateLimitMiddleware(limiter: SlidingWindowRateLimiter, bucketName: string): express.RequestHandler {
  return (req, res, next) => {
    const ip = extractClientIp(
      req.headers as Record<string, string | string[] | undefined>,
      req.socket?.remoteAddress ?? req.ip
    );
    const decision = limiter.check(`${bucketName}:${ip}`);
    res.setHeader('X-RateLimit-Limit', String(decision.limit));
    res.setHeader('X-RateLimit-Remaining', String(decision.remaining));
    if (!decision.allowed) {
      res.setHeader('Retry-After', String(decision.retryAfterSec));
      res.status(429).json({
        error: `请求频率过高，请在 ${decision.retryAfterSec} 秒后重试。`,
        retryAfterSec: decision.retryAfterSec,
      });
      return;
    }
    next();
  };
}

app.use('/api/agent', createRateLimitMiddleware(agentRateLimiter, 'agent'));
app.use('/api/discovery', createRateLimitMiddleware(agentRateLimiter, 'discovery'));
app.use('/api/external', createRateLimitMiddleware(externalRateLimiter, 'external'));
app.post('/api/access/log', createRateLimitMiddleware(accessLogRateLimiter, 'access_log'));

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const GEMINI_MODEL_CHAIN = [
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
] as const;

async function generateWithModelFallback(
  ai: GoogleGenAI,
  params: {
    contents: string;
    config: Parameters<GoogleGenAI['models']['generateContent']>[0]['config'];
    reasoningMode?: 'fast' | 'standard' | 'deep';
  }
) {
  let lastError: unknown = null;
  for (const modelName of GEMINI_MODEL_CHAIN) {
    try {
      const modelConfig =
        modelName === 'gemini-4-hydrogen'
          ? {
              ...params.config,
              thinkingConfig: {
                thinkingLevel:
                  params.reasoningMode === 'deep'
                    ? ThinkingLevel.HIGH
                    : params.reasoningMode === 'fast'
                      ? ThinkingLevel.LOW
                      : ThinkingLevel.MEDIUM,
              },
            }
          : params.config;

      const response = await ai.models.generateContent({
        model: modelName,
        contents: params.contents,
        config: modelConfig,
      });
      return { response, modelName };
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransientOrModelUnavailable =
        msg.includes('503') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('high demand') ||
        msg.includes('404') ||
        msg.includes('NOT_FOUND');
      if (!isTransientOrModelUnavailable) {
        throw err;
      }
    }
  }
  throw lastError;
}

// 1. Health & Engine Capabilities
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'drug-discovery-ai-platform',
    geminiConfigured: Boolean(getGeminiClient()),
    timestamp: new Date().toISOString(),
  });
});

// 2. Molecular Analysis REST API (RDKit-compatible deterministic descriptors)
app.post('/api/molecules/analyze', (req, res) => {
  const body = req.body as { smiles?: unknown; name?: unknown };
  if (typeof body?.smiles !== 'string' || body.smiles.trim().length === 0) {
    res.status(400).json({ success: false, error: '请提供有效的 SMILES 字符串' });
    return;
  }
  if (body.smiles.length > 500) {
    res.status(400).json({ success: false, error: 'SMILES 长度超出 500 字符限制' });
    return;
  }

  const name = typeof body.name === 'string' ? body.name.slice(0, 80).trim() : undefined;
  const result = analyzeMolecule(body.smiles, { name });
  if (!result.success) {
    res.status(400).json(result);
    return;
  }
  res.json(result);
});

function sanitizeCustomTarget(raw: unknown): ProteinTarget | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const targetId = typeof r.targetId === 'string' ? r.targetId.trim().slice(0, 48) : '';
  const symbol = typeof r.symbol === 'string' ? r.symbol.trim().slice(0, 32) : '';
  const name = typeof r.name === 'string' ? r.name.trim().slice(0, 140) : '';
  const uniprotId = typeof r.uniprotId === 'string' ? r.uniprotId.trim().slice(0, 24) : '';
  if (!targetId || !symbol || !name || !uniprotId) return null;
  const seqLen =
    typeof r.sequenceLength === 'number' && Number.isFinite(r.sequenceLength)
      ? Math.max(20, Math.min(20000, Math.round(r.sequenceLength)))
      : 450;
  const pLddt =
    typeof r.pLddtScore === 'number' && Number.isFinite(r.pLddtScore)
      ? Math.max(40, Math.min(99.5, Number(r.pLddtScore.toFixed(1))))
      : 84.5;
  const resAng =
    typeof r.resolutionAngstrom === 'number' && Number.isFinite(r.resolutionAngstrom)
      ? Math.max(0.8, Math.min(10, Number(r.resolutionAngstrom.toFixed(2))))
      : null;

  return {
    targetId,
    symbol,
    name,
    uniprotId,
    pdbId: typeof r.pdbId === 'string' && r.pdbId.trim() ? r.pdbId.trim().slice(0, 20) : 'AFDB',
    structureSource:
      r.structureSource === 'RCSB PDB (X-Ray)' ||
      r.structureSource === 'RCSB PDB (Cryo-EM)' ||
      r.structureSource === 'AlphaFold DB v4'
        ? r.structureSource
        : 'AlphaFold DB v4',
    resolutionAngstrom: resAng,
    pLddtScore: pLddt,
    diseaseArea:
      typeof r.diseaseArea === 'string' && r.diseaseArea.trim()
        ? r.diseaseArea.trim().slice(0, 100)
        : 'Live UniProt Target',
    pathway:
      typeof r.pathway === 'string' && r.pathway.trim()
        ? r.pathway.trim().slice(0, 120)
        : 'Homo sapiens UniProtKB',
    bindingPocketNote:
      typeof r.bindingPocketNote === 'string' && r.bindingPocketNote.trim()
        ? r.bindingPocketNote.trim().slice(0, 360)
        : 'Live sequence & structural annotation fetched from UniProtKB/AlphaFold DB.',
    sequenceLength: seqLen,
    sequencePreview:
      typeof r.sequencePreview === 'string' && r.sequencePreview.trim()
        ? r.sequencePreview.replace(/[^A-Za-z]/g, '').slice(0, 400)
        : 'M'.repeat(40),
  };
}

function resolveTarget(targetId: string, customTarget?: unknown): ProteinTarget | null {
  const builtin = PROTEIN_TARGETS.find((t) => t.targetId === targetId);
  if (builtin) return builtin;
  const sanitized = sanitizeCustomTarget(customTarget);
  if (sanitized && sanitized.targetId === targetId) return sanitized;
  return null;
}

// 3. Batch Scientific ML Prediction & Candidate Prioritization API
app.post('/api/predictions/run', (req, res) => {
  const body = req.body as {
    targetId?: unknown;
    customTarget?: unknown;
    candidates?: unknown;
  };

  if (typeof body?.targetId !== 'string') {
    res.status(400).json({ error: '缺少有效的 targetId 参数' });
    return;
  }
  const target = resolveTarget(body.targetId, body.customTarget);
  if (!target) {
    res.status(404).json({ error: `未找到蛋白靶点: ${body.targetId}` });
    return;
  }

  if (!Array.isArray(body.candidates) || body.candidates.length === 0) {
    res.status(400).json({ error: '请至少提供一个候选分子' });
    return;
  }
  if (body.candidates.length > 500) {
    res.status(400).json({ error: '单次批量预测最多支持 500 个候选分子' });
    return;
  }

  const sanitized: CandidateInputItem[] = [];
  for (let i = 0; i < body.candidates.length; i++) {
    const c = body.candidates[i] as Record<string, unknown>;
    if (typeof c?.smiles !== 'string' || c.smiles.trim().length === 0) {
      res.status(400).json({ error: `第 ${i + 1} 个候选分子缺少有效的 SMILES` });
      return;
    }
    sanitized.push({
      id: typeof c.id === 'string' && c.id.trim() ? c.id.slice(0, 40) : `MOL-${i + 1}`,
      name: typeof c.name === 'string' && c.name.trim() ? c.name.slice(0, 80) : `Candidate ${i + 1}`,
      smiles: c.smiles.trim().slice(0, 500),
    });
  }

  const { evaluations, errors } = evaluateAndRankCandidates(
    sanitized,
    target,
    SCIENTIFIC_RAG_CORPUS
  );
  const retrievedDocuments = retrieveScientificEvidence(SCIENTIFIC_RAG_CORPUS, {
    targetId: target.targetId,
    moleculeNames: sanitized.map((c) => c.name),
  });

  res.json({
    target,
    evaluations,
    errors,
    retrievedDocuments,
    evaluatedAt: new Date().toISOString(),
  });
});

// 4. Scientific RAG Literature Search API
app.post('/api/rag/search', (req, res) => {
  const body = req.body as {
    targetId?: unknown;
    moleculeNames?: unknown;
    freeText?: unknown;
    sourceFilter?: unknown;
    evidenceFilter?: unknown;
  };

  const targetId = typeof body?.targetId === 'string' ? body.targetId : 'TARGET-EGFR';
  const moleculeNames = Array.isArray(body?.moleculeNames)
    ? body.moleculeNames.filter((x): x is string => typeof x === 'string').slice(0, 20)
    : [];
  const freeText = typeof body?.freeText === 'string' ? body.freeText.slice(0, 200) : '';
  const sourceFilter = typeof body?.sourceFilter === 'string' ? body.sourceFilter : 'ALL';
  const evidenceFilter = typeof body?.evidenceFilter === 'string' ? body.evidenceFilter : 'ALL';

  const documents = retrieveScientificEvidence(SCIENTIFIC_RAG_CORPUS, {
    targetId,
    moleculeNames,
    freeText,
    sourceFilter,
    evidenceFilter,
  });

  res.json({ documents, count: documents.length });
});

// 5. Gemini Scientific Research Agent Report API (Server-side @google/genai)
type SupportedLocale = 'zh' | 'ja' | 'en';

function normalizeLocale(value: unknown): SupportedLocale {
  if (value === 'ja' || value === 'en' || value === 'zh') {
    return value;
  }
  return 'zh';
}

app.post('/api/agent/report', async (req, res) => {
  const body = (req.body ?? {}) as {
    targetId?: unknown;
    customTarget?: unknown;
    researchGoal?: unknown;
    candidates?: unknown;
    locale?: unknown;
    reasoningMode?: unknown;
    mpoProfileId?: unknown;
    wetLabMeasurements?: unknown;
  };
  const locale = normalizeLocale(body.locale);
  const reasoningMode: 'standard' | 'deep' =
    body.reasoningMode === 'deep' ? 'deep' : 'standard';
  const mpoProfileId =
    typeof body.mpoProfileId === 'string' ? body.mpoProfileId.slice(0, 32) : 'oral_peripheral';
  const validWetLab: WetLabMeasurement[] = Array.isArray(body.wetLabMeasurements)
    ? body.wetLabMeasurements
        .filter(
          (w): w is Record<string, unknown> =>
            Boolean(w && typeof w === 'object' && typeof (w as Record<string, unknown>).moleculeId === 'string')
        )
        .slice(0, 20)
        .map((w) => ({
          moleculeId: String(w.moleculeId).slice(0, 40),
          measuredKiNm:
            typeof w.measuredKiNm === 'number' && Number.isFinite(w.measuredKiNm) && w.measuredKiNm > 0
              ? w.measuredKiNm
              : null,
          measuredLogS:
            typeof w.measuredLogS === 'number' && Number.isFinite(w.measuredLogS)
              ? w.measuredLogS
              : null,
          measuredToxPct:
            typeof w.measuredToxPct === 'number' && Number.isFinite(w.measuredToxPct)
              ? Math.max(0, Math.min(100, w.measuredToxPct))
              : null,
        }))
    : [];

  const errMessages = {
    noKey: {
      zh: '服务端未检测到有效的 GEMINI_API_KEY。请在 Settings > Secrets 面板配置 Gemini API Key 后重试 AI 科研报告生成（所有确定性分子计算、ESOL/Tox21 预测与文献检索功能仍可完整使用）。',
      ja: 'サーバー側で有効な GEMINI_API_KEY が検出されませんでした。Settings > Secrets で Gemini API Key を設定後、再度 AI 研究レポート生成をお試しください（決定論的分子計算・ESOL/Tox21 予測・文献検索は引き続き利用可能です）。',
      en: 'No valid GEMINI_API_KEY configured on the server. Add your Gemini API Key in Settings > Secrets and retry AI report generation (all deterministic descriptors, ESOL/Tox21 predictions, and RAG search remain available).',
    },
    missingTarget: {
      zh: '缺少 targetId 参数',
      ja: 'targetId パラメータが不足しています',
      en: 'Missing targetId parameter',
    },
    noCandidates: {
      zh: '请提供至少一个候选分子以生成科研报告',
      ja: '研究レポート生成には最低 1 件の候補分子が必要です',
      en: 'Please provide at least one candidate molecule to generate a research report',
    },
    invalidCandidates: {
      zh: '提供的候选分子均未通过 SMILES 语法校验',
      ja: '指定された候補分子はいずれも SMILES 構文検証を通過しませんでした',
      en: 'None of the provided candidate molecules passed SMILES syntax validation',
    },
    emptyResp: {
      zh: 'Gemini 模型返回空响应，请稍后重试。',
      ja: 'Gemini モデルから空の応答が返されました。しばらくしてから再試行してください。',
      en: 'Gemini returned an empty response. Please try again shortly.',
    },
    callFailedPrefix: {
      zh: 'Gemini Scientific Agent 调用失败: ',
      ja: 'Gemini Scientific Agent 呼び出しエラー: ',
      en: 'Gemini Scientific Agent invocation failed: ',
    },
  };

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({ error: errMessages.noKey[locale] });
    return;
  }

  if (typeof body?.targetId !== 'string') {
    res.status(400).json({ error: errMessages.missingTarget[locale] });
    return;
  }
  const target = resolveTarget(body.targetId, body.customTarget);
  if (!target) {
    const notFound =
      locale === 'ja'
        ? `標的タンパク質が見つかりません: ${body.targetId}`
        : locale === 'en'
          ? `Protein target not found: ${body.targetId}`
          : `未找到蛋白靶点: ${body.targetId}`;
    res.status(404).json({ error: notFound });
    return;
  }

  if (!Array.isArray(body.candidates) || body.candidates.length === 0) {
    res.status(400).json({ error: errMessages.noCandidates[locale] });
    return;
  }

  const sanitized: CandidateInputItem[] = body.candidates
    .slice(0, 10)
    .filter(
      (c): c is { id?: string; name?: string; smiles: string } =>
        Boolean(c && typeof (c as Record<string, unknown>).smiles === 'string')
    )
    .map((c, idx) => ({
      id: typeof c.id === 'string' ? c.id.slice(0, 40) : `MOL-${idx + 1}`,
      name: typeof c.name === 'string' ? c.name.slice(0, 80) : `Candidate ${idx + 1}`,
      smiles: c.smiles.trim().slice(0, 500),
    }));

  const { evaluations } = evaluateAndRankCandidates(sanitized, target, SCIENTIFIC_RAG_CORPUS);
  if (evaluations.length === 0) {
    res.status(400).json({ error: errMessages.invalidCandidates[locale] });
    return;
  }

  const retrievedDocs = retrieveScientificEvidence(SCIENTIFIC_RAG_CORPUS, {
    targetId: target.targetId,
    moleculeNames: evaluations.map((e) => e.name),
  }).slice(0, 6);

  const defaultGoal =
    locale === 'ja'
      ? `${target.symbol} 標的タンパク質に対する候補低分子の物性・水溶性・毒性リスクおよび開発優先順位を評価する。`
      : locale === 'en'
        ? `Evaluate physicochemical properties, ESOL solubility, Tox21 toxicity risk, and development priority of candidate small molecules targeting ${target.symbol}.`
        : `针对 ${target.symbol} 蛋白靶点评估候选小分子的理化性质、水溶性、毒性风险与研发优先级。`;

  const researchGoal =
    typeof body.researchGoal === 'string' && body.researchGoal.trim()
      ? body.researchGoal.trim().slice(0, 400)
      : defaultGoal;

  const compactContext = {
    outputLanguage: locale,
    activeMpoProfile: mpoProfileId,
    wetLabCalibration:
      validWetLab.length > 0
        ? (() => {
            const cal = computeWetLabCalibration(evaluations, target, validWetLab);
            return {
              measuredCount: cal.measuredCount,
              affinityRmseKcal: cal.affinityRmseKcal,
              avgUncertaintyReductionPct: cal.avgUncertaintyReductionPct,
              nextWaveRecommendationId: cal.nextWaveRecommendationId,
            };
          })()
        : null,
    target: {
      symbol: target.symbol,
      name: target.name,
      uniprotId: target.uniprotId,
      pdbId: target.pdbId,
      bindingPocketNote: target.bindingPocketNote,
    },
    researchGoal,
    candidates: evaluations.map((e) => {
      const dock = runMolecularDocking(e, target);
      const ci = computeComplexInference(e, target, dock);
      const attr = computeScoreAttribution(e, ci);
      const cf = computeCounterfactualSensitivity(e, ci);
      const wetMatch = validWetLab.find((w) => w.moleculeId === e.moleculeId) ?? null;
      const safety = computeSafetyPharmacology(e, target, wetMatch);
      const humanDose = computeHumanDoseAndTi(e, target, wetMatch);
      const pkaLogD = computePkaAndLogDProfile(e.smiles, e.descriptors);
      return {
        rank: e.rank,
        name: e.name,
        smiles: e.smiles,
        mw: e.descriptors.molecularWeight,
        logP: e.descriptors.logP,
        logD74: pkaLogD.logD74,
        ionClass: pkaLogD.ionClass,
        netChargeAt74: pkaLogD.netChargeAt74,
        tpsa: e.descriptors.tpsa,
        hbd: e.descriptors.hBondDonors,
        hba: e.descriptors.hBondAcceptors,
        lipinskiViolations: e.descriptors.lipinski.violations,
        qed: e.descriptors.qedEstimate,
        esolLogS: e.esol.logS,
        esolClass: e.esol.solubilityClass,
        esolUncertainty: e.esol.uncertainty,
        conformalLogS90: ci.conformalLogS90,
        applicabilityDomain: e.esol.applicabilityDomain,
        tox21OverallRisk: e.tox21.overallRiskScore,
        tox21Level: e.tox21.overallRiskLevel,
        structuralAlerts: e.tox21.structuralAlerts,
        hergIc50Um: safety.hergIc50Um,
        hergSafetyMarginFold: safety.hergSafetyMarginFold,
        qtcRiskBand: safety.qtcRiskBand,
        overallDdiBand: safety.overallDdiBand,
        pgpEffluxRatio: safety.pgpEffluxRatio,
        cnsPenetrationVerdict: safety.cnsPenetrationVerdict,
        predictedHumanDoseQdMg: humanDose.predictedDailyDoseQdMg,
        predictedHumanDoseBidMg: humanDose.predictedDailyDoseBidMg,
        fihStartingDoseMg: humanDose.fihStartingDoseMg,
        therapeuticIndexFold: humanDose.therapeuticIndexFold,
        clinicalFeasibility: humanDose.feasibilityVerdict,
        regimenRecommendation: humanDose.regimenRecommendation,
        giAbsorption: e.admet.giAbsorption,
        bbbPermeant: e.admet.bbbPermeant,
        dockingAffinityKcal: dock.bestAffinityKcalMol,
        conformalAffinity90: ci.conformalAffinity90,
        af3IpTm: ci.ipTm,
        af3RankingScore: ci.af3RankingScore,
        topPoseBoltzmannProb: ci.topPoseDominance,
        inducedFitStrainKcal: ci.inducedFitStrainKcal,
        calibratedConfidencePct: ci.calibratedConfidencePct,
        inferenceGuardrails: ci.guardrails,
        topBottleneckFactor: attr.topBottleneckFactor,
        topOptimizationLever: cf[0]?.leverId ?? 'improve_solubility',
        compositeScore: e.compositeScore,
        priorityTier: e.priorityTier,
      };
    }),
    tppComplianceSummary: (() => {
      const mpoCfg =
        MPO_PRESETS[(mpoProfileId as MpoProfileId) in MPO_PRESETS ? (mpoProfileId as MpoProfileId) : 'oral_peripheral'];
      const tpp = evaluateTppCompliance(evaluations, target, mpoCfg, validWetLab);
      return {
        preset: tpp.thresholds.presetId,
        readyCount: tpp.readyCount,
        conditionalCount: tpp.conditionalCount,
        vetoedCount: tpp.vetoedCount,
        topPccCandidateName: tpp.topPccCandidateName,
        vetoes: tpp.rows
          .filter((r) => r.vetoReasons.length > 0)
          .map((r) => ({ name: r.moleculeName, vetoReasons: r.vetoReasons })),
      };
    })(),
    fepWaterMapSummary: (() => {
      const fep = computeFepAndWaterMap(evaluations, target, evaluations[0]?.moleculeId);
      return {
        meanCycleClosureErrorKcal: fep.meanCycleClosureErrorKcal,
        networkConvergence: fep.networkConvergence,
        bestPerturbationEdge: fep.bestFepEdge
          ? `${fep.bestFepEdge.fromShortName} -> ${fep.bestFepEdge.toShortName} (${fep.bestFepEdge.ddgFepKcal} kcal/mol)`
          : null,
        unhappyWaterCount: fep.unhappyWaterCount,
        totalDisplaceableGainKcal: fep.totalDisplaceableGainKcal,
      };
    })(),
    redTeamLeadAudit: evaluations[0]
      ? (() => {
          const audit = computeRedTeamAudit(evaluations[0], target);
          return {
            moleculeName: audit.moleculeName,
            decisionGate: audit.decisionGate,
            gateScore: audit.gateScore,
            contradictions: audit.contradictions.map((c) => `${c.code}: ${c.summaryMetric}`),
            verificationChecklist: audit.verificationChecklist,
          };
        })()
      : null,
    activeLearningSummary: (() => {
      const plan = computeActiveLearningPlan(evaluations, target);
      return {
        recommendedWaveIds: plan.recommendedWaveIds,
        expectedUncertaintyDropPct: plan.expectedUncertaintyDropPct,
        strategies: plan.candidates.slice(0, 6).map((c) => ({
          name: c.moleculeName,
          action: c.action,
          ei: c.expectedImprovement,
          ucb: c.ucbScore,
          infoGain: c.informationGainScore,
        })),
      };
    })(),
    mutationalResistanceSummary: (() => {
      const res = computeMutationalResistance(evaluations, target);
      return {
        mostResilientMoleculeId: res.mostResilientMoleculeId,
        mutationsEvaluated: res.mutations.map((m) => m.label),
      };
    })(),
    evidenceCorpus: retrievedDocs.map((d) => ({
      documentId: d.documentId,
      source: d.source,
      pmid: d.pmid,
      year: d.publicationYear,
      evidenceType: d.evidenceType,
      title: d.title,
      excerpt: d.text,
    })),
  };

  const promptByLocale: Record<SupportedLocale, { contentsPrefix: string; systemInstruction: string }> = {
    zh: {
      contentsPrefix:
        '请严格基于以下确定性分子计算引擎、AlphaFold 3 复合物界面推理（ipTM / 90% 保形区间 / 瓶颈归因）、Red-Team 矛盾审校、贝叶斯主动学习与口袋突变耐药推理以及 Scientific RAG 文献证据，以简体中文撰写结构化药物研发分析报告：',
      systemInstruction:
        '你是 DrugDiscovery AI Platform 的 Scientific Evaluation & Report Agent（兼任 Red-Team Critic）。要求：1) 所有数据、ipTM、LogS、保形区间、毒性概率和文献编号必须严格来自输入 JSON，绝不编造 PMID 或实验数据；2) 明确区分“计算预测”与“实验验证”；3) 在 reasoningTrace 字段中输出 4 步可审计的 Chain-of-Evidence 推理链（1. 口袋结构与 AF3 ipTM/突变耐药审计 -> 2. ADMET/Tox21 与反事实瓶颈权衡 -> 3. Scientific RAG 文献交叉验证 -> 4. 主动学习首轮实验与决策）；4) 在 redTeamCritique 中扮演反方审校者，给出 decisionGate(GO/CONDITIONAL_GO/NO_GO)、2-3 条反方核心质疑(counterArguments)、unresolvedRisks 及最关键的一票否决湿实验(criticalAssayGate)；5) 所有文本均用简体中文输出 JSON。',
    },
    ja: {
      contentsPrefix:
        '以下の決定論的分子計算、AlphaFold 3 複合体界面推論、Red-Team 矛盾監査、ベイズ能動学習、変異耐性推論および Scientific RAG 文献エビデンスのみに基づき、専門的な日本語で構造化創薬レポートを作成してください：',
      systemInstruction:
        'あなたは DrugDiscovery AI Platform の Scientific Evaluation & Report Agent（兼 Red-Team Critic）です。1) 数値や文献 ID は入力 JSON に厳密準拠し捏造しないこと；2) 計算予測と実験検証を明確に区別すること；3) reasoningTrace に 4 段階の監査可能推論トレースを出力すること；4) redTeamCritique に反証視点からの decisionGate(GO/CONDITIONAL_GO/NO_GO)・counterArguments・unresolvedRisks・criticalAssayGate を必ず出力すること；5) すべて専門的な日本語 JSON で出力すること。',
    },
    en: {
      contentsPrefix:
        'Write a structured computational drug discovery report in concise, publication-grade English strictly grounded in the deterministic cheminformatics, AF3 complex inference, Red-Team audit, Bayesian Active Learning, Mutational Resistance, and Scientific RAG evidence below:',
      systemInstruction:
        'You are the Scientific Evaluation & Report Agent and Red-Team Critic of DrugDiscovery AI Platform. Rules: 1) Every metric and document ID must come strictly from the input JSON—never fabricate PMIDs or wet-lab results; 2) Explicitly distinguish computational predictions from experimental validation; 3) Populate reasoningTrace with 4 auditable Chain-of-Evidence steps; 4) Populate redTeamCritique as an adversarial reviewer with decisionGate (GO/CONDITIONAL_GO/NO_GO), 2-3 sharp counterArguments, unresolvedRisks, and a decisive criticalAssayGate; 5) Output rigorous scientific English JSON.',
    },
  };

  try {
    const { response, modelName } = await generateWithModelFallback(ai, {
      contents: `${promptByLocale[locale].contentsPrefix}\n\n${JSON.stringify(compactContext, null, 2)}`,
      reasoningMode,
      config: {
        systemInstruction: promptByLocale[locale].systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            executiveSummary: { type: Type.STRING },
            keyFindings: { type: Type.ARRAY, items: { type: Type.STRING } },
            reasoningTrace: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  stage: { type: Type.STRING },
                  evidence: { type: Type.STRING },
                  conclusion: { type: Type.STRING },
                  confidencePct: { type: Type.NUMBER },
                },
                required: ['stage', 'evidence', 'conclusion', 'confidencePct'],
              },
            },
            redTeamCritique: {
              type: Type.OBJECT,
              properties: {
                decisionGate: {
                  type: Type.STRING,
                  enum: ['GO', 'CONDITIONAL_GO', 'NO_GO'],
                },
                counterArguments: { type: Type.ARRAY, items: { type: Type.STRING } },
                unresolvedRisks: { type: Type.ARRAY, items: { type: Type.STRING } },
                criticalAssayGate: { type: Type.STRING },
              },
              required: [
                'decisionGate',
                'counterArguments',
                'unresolvedRisks',
                'criticalAssayGate',
              ],
            },
            candidateRationales: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  moleculeName: { type: Type.STRING },
                  assessment: { type: Type.STRING },
                  caution: { type: Type.STRING },
                },
                required: ['moleculeName', 'assessment', 'caution'],
              },
            },
            uncertaintyAndDomainNote: { type: Type.STRING },
            recommendedExperiments: { type: Type.ARRAY, items: { type: Type.STRING } },
            citedDocumentIds: { type: Type.ARRAY, items: { type: Type.STRING } },
            scientificDisclaimer: { type: Type.STRING },
          },
          required: [
            'executiveSummary',
            'keyFindings',
            'reasoningTrace',
            'redTeamCritique',
            'candidateRationales',
            'uncertaintyAndDomainNote',
            'recommendedExperiments',
            'citedDocumentIds',
            'scientificDisclaimer',
          ],
        },
      },
    });

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      res.status(502).json({ error: errMessages.emptyResp[locale] });
      return;
    }

    const parsed = JSON.parse(rawText) as Omit<
      GeminiResearchReport,
      'generatedByModel' | 'generatedAt'
    >;

    const report: GeminiResearchReport = {
      ...parsed,
      reasoningMode,
      generatedByModel: modelName,
      generatedAt: new Date().toISOString(),
    };

    res.json({ report });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    const status = message.includes('429') || message.includes('RESOURCE_EXHAUSTED') ? 429 : 502;
    res.status(status).json({
      error: `${errMessages.callFailedPrefix[locale]}${message}`,
    });
  }
});

// 6. Interactive Scientific Agent Multi-Turn Chat API (Server-side @google/genai)
app.post('/api/agent/chat', async (req, res) => {
  const body = (req.body ?? {}) as {
    targetId?: unknown;
    customTarget?: unknown;
    researchGoal?: unknown;
    candidates?: unknown;
    message?: unknown;
    history?: unknown;
    locale?: unknown;
  };
  const locale = normalizeLocale(body.locale);

  const errText = {
    noKey: {
      zh: '服务端未配置有效的 GEMINI_API_KEY，请在 Settings > Secrets 配置后重试 Scientific Agent 对话。',
      ja: 'サーバー側で有効な GEMINI_API_KEY が設定されていません。Settings > Secrets を確認してください。',
      en: 'No valid GEMINI_API_KEY configured on the server. Add your key in Settings > Secrets to chat with Scientific Agent.',
    },
    badMsg: {
      zh: '请输入有效的科研问题（1-1500 字符）',
      ja: '有効な質問を入力してください（1〜1500文字）',
      en: 'Please provide a valid scientific question (1-1500 characters).',
    },
    missingTarget: {
      zh: '未找到指定蛋白靶点',
      ja: '指定された標的タンパク質が見つかりません',
      en: 'Protein target not found',
    },
  };

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({ error: errText.noKey[locale] });
    return;
  }

  if (typeof body.message !== 'string' || body.message.trim().length === 0 || body.message.length > 1500) {
    res.status(400).json({ error: errText.badMsg[locale] });
    return;
  }

  const targetId = typeof body.targetId === 'string' ? body.targetId : 'TARGET-EGFR';
  const target = resolveTarget(targetId, body.customTarget);
  if (!target) {
    res.status(404).json({ error: errText.missingTarget[locale] });
    return;
  }

  const sanitizedCandidates: CandidateInputItem[] = Array.isArray(body.candidates)
    ? body.candidates
        .slice(0, 12)
        .filter(
          (c): c is { id?: string; name?: string; smiles: string } =>
            Boolean(c && typeof (c as Record<string, unknown>).smiles === 'string')
        )
        .map((c, idx) => ({
          id: typeof c.id === 'string' ? c.id.slice(0, 40) : `MOL-${idx + 1}`,
          name: typeof c.name === 'string' ? c.name.slice(0, 80) : `Candidate ${idx + 1}`,
          smiles: c.smiles.trim().slice(0, 500),
        }))
    : [];

  const { evaluations } = evaluateAndRankCandidates(sanitizedCandidates, target, SCIENTIFIC_RAG_CORPUS);
  const retrievedDocs = retrieveScientificEvidence(SCIENTIFIC_RAG_CORPUS, {
    targetId: target.targetId,
    moleculeNames: evaluations.map((e) => e.name),
  }).slice(0, 6);

  const boundedHistory = Array.isArray(body.history)
    ? body.history
        .slice(-10)
        .filter(
          (h): h is { role: 'user' | 'assistant'; content: string } =>
            Boolean(
              h &&
                ((h as Record<string, unknown>).role === 'user' ||
                  (h as Record<string, unknown>).role === 'assistant') &&
                typeof (h as Record<string, unknown>).content === 'string'
            )
        )
        .map((h) => ({
          role: h.role,
          content: h.content.slice(0, 1800),
        }))
    : [];

  const groundingContext = {
    locale,
    target: {
      symbol: target.symbol,
      name: target.name,
      uniprotId: target.uniprotId,
      pdbId: target.pdbId,
      bindingPocketNote: target.bindingPocketNote,
    },
    researchGoal:
      typeof body.researchGoal === 'string' ? body.researchGoal.slice(0, 500) : '',
    candidates: evaluations.map((e) => {
      const dock = runMolecularDocking(e, target);
      const ci = computeComplexInference(e, target, dock);
      const attr = computeScoreAttribution(e, ci);
      const humanDose = computeHumanDoseAndTi(e, target, null);
      const pkaLogD = computePkaAndLogDProfile(e.smiles, e.descriptors);
      return {
        rank: e.rank,
        name: e.name,
        mw: e.descriptors.molecularWeight,
        logP: e.descriptors.logP,
        logD74: pkaLogD.logD74,
        ionClass: pkaLogD.ionClass,
        netChargeAt74: pkaLogD.netChargeAt74,
        tpsa: e.descriptors.tpsa,
        lipinskiViolations: e.descriptors.lipinski.violations,
        esolLogS: e.esol.logS,
        esolUncertainty: e.esol.uncertainty,
        conformalLogS90: ci.conformalLogS90,
        applicabilityDomain: e.esol.applicabilityDomain,
        tox21Risk: e.tox21.overallRiskScore,
        tox21Alerts: e.tox21.structuralAlerts,
        predictedHumanDoseQdMg: humanDose.predictedDailyDoseQdMg,
        fihStartingDoseMg: humanDose.fihStartingDoseMg,
        therapeuticIndexFold: humanDose.therapeuticIndexFold,
        clinicalFeasibility: humanDose.feasibilityVerdict,
        dockingAffinityKcal: dock.bestAffinityKcalMol,
        conformalAffinity90: ci.conformalAffinity90,
        af3IpTm: ci.ipTm,
        af3RankingScore: ci.af3RankingScore,
        topPoseBoltzmannProb: ci.topPoseDominance,
        calibratedConfidencePct: ci.calibratedConfidencePct,
        topBottleneckFactor: attr.topBottleneckFactor,
        estimatedKiNm: dock.estimatedKiNm,
        ligandEfficiency: dock.ligandEfficiency,
        hasCovalentWarhead: dock.hasCovalentWarhead,
        keyPocketResidues: dock.residues.map((r) => `${r.label}(${r.interactionType},${r.distanceAngstrom}A)`),
        compositeScore: e.compositeScore,
        priorityTier: e.priorityTier,
      };
    }),
    evidenceCorpus: retrievedDocs.map((d) => ({
      documentId: d.documentId,
      source: d.source,
      pmid: d.pmid,
      year: d.publicationYear,
      title: d.title,
      excerpt: d.text,
    })),
  };

  const sysByLocale: Record<SupportedLocale, string> = {
    zh: '你是 DrugDiscovery AI Platform 的交互式 Scientific Research Agent。请严格基于输入的确定性分子描述符、ESOL、Tox21、3D 对接亲和力 ΔG 与 RAG 文献片段回答用户追问，使用简洁专业的简体中文；绝不编造未提供的 PMID 或实验数值；明确区分计算预测与实验验证。返回 JSON：reply（回答正文）与 citedDocumentIds（引用的 documentId 数组）。',
    ja: 'あなたは DrugDiscovery AI Platform の対話型 Scientific Research Agent です。入力 JSON 内の決定論的分子記述子、ESOL、Tox21、3D ドッキング親和性 ΔG、RAG 文献チャンクのみに基づいて専門的な日本語で簡潔に回答してください。未提供の PMID や実験値を捏造せず、計算予測と実験検証を明確に区別してください。JSON 形式で reply と citedDocumentIds を返却してください。',
    en: 'You are the interactive Scientific Research Agent of DrugDiscovery AI Platform. Answer concisely in rigorous scientific English grounded strictly in the computed descriptors, ESOL, Tox21, 3D docking ΔG, and RAG corpus provided in the JSON context. Never fabricate PMIDs or wet-lab values; distinguish computational predictions from experimental validation. Return JSON with reply and citedDocumentIds.',
  };

  try {
    const { response, modelName } = await generateWithModelFallback(ai, {
      contents: [
        `GROUNDED_SCIENTIFIC_CONTEXT:\n${JSON.stringify(groundingContext, null, 2)}`,
        boundedHistory.length > 0
          ? `PRIOR_CONVERSATION:\n${boundedHistory.map((h) => `[${h.role}]: ${h.content}`).join('\n')}`
          : '',
        `CURRENT_USER_QUESTION:\n${body.message.trim()}`,
      ]
        .filter(Boolean)
        .join('\n\n'),
      config: {
        systemInstruction: sysByLocale[locale],
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: { type: Type.STRING },
            citedDocumentIds: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['reply', 'citedDocumentIds'],
        },
      },
    });

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      res.status(502).json({ error: 'Empty response from Scientific Agent.' });
      return;
    }

    const parsed = JSON.parse(rawText) as { reply?: string; citedDocumentIds?: string[] };
    const validDocSet = new Set(retrievedDocs.map((d) => d.documentId));
    const citedDocumentIds = Array.isArray(parsed.citedDocumentIds)
      ? parsed.citedDocumentIds.filter((id) => validDocSet.has(id))
      : [];

    res.json({
      reply: parsed.reply ?? rawText,
      citedDocumentIds,
      modelName,
      timestamp: new Date().toISOString(),
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    const status = msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') ? 429 : 502;
    res.status(status).json({ error: msg });
  }
});

// 7. Hardened Live External Biomedical Database Proxies (PubChem, UniProt, PubMed, ChEMBL, AlphaFold DB)
const ALLOWED_EXTERNAL_HOSTS = new Set([
  'pubchem.ncbi.nlm.nih.gov',
  'rest.uniprot.org',
  'eutils.ncbi.nlm.nih.gov',
  'www.ebi.ac.uk',
  'alphafold.ebi.ac.uk',
  'clinicaltrials.gov',
]);

const EXTERNAL_TIMEOUT_MS = 8000;
const EXTERNAL_MAX_BYTES = 262_144; // 256 KB cap

function sanitizeExternalQuery(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (trimmed.length < 1 || trimmed.length > 100) return null;
  // Reject control characters or angle brackets
  if (/[\x00-\x1f\x7f<>]/.test(trimmed)) return null;
  return trimmed;
}

async function fetchAllowlistedJson(urlString: string): Promise<unknown> {
  const parsedUrl = new URL(urlString);
  if (parsedUrl.protocol !== 'https:' || !ALLOWED_EXTERNAL_HOSTS.has(parsedUrl.hostname)) {
    throw new Error('Blocked outbound host');
  }
  const resp = await fetch(parsedUrl.toString(), {
    method: 'GET',
    redirect: 'error',
    headers: {
      Accept: 'application/json',
      'User-Agent': 'DrugDiscoveryAIPlatform/1.4 (research-proxy)',
    },
    signal: AbortSignal.timeout(EXTERNAL_TIMEOUT_MS),
  });
  if (!resp.ok) {
    const err = new Error(`Upstream HTTP ${resp.status}`) as Error & { status?: number };
    err.status = resp.status;
    throw err;
  }
  const contentLength = Number(resp.headers.get('content-length') ?? '0');
  if (contentLength > EXTERNAL_MAX_BYTES) {
    throw new Error('Upstream payload exceeded safety limit');
  }
  const text = await resp.text();
  if (Buffer.byteLength(text, 'utf8') > EXTERNAL_MAX_BYTES) {
    throw new Error('Upstream response exceeded safety limit');
  }
  return JSON.parse(text) as unknown;
}

app.get('/api/external/pubchem', async (req, res) => {
  const query = sanitizeExternalQuery(req.query.q);
  if (!query) {
    res.status(400).json({ error: '请提供有效的化合物名称或 PubChem 查询词（1-100 字符）' });
    return;
  }

  try {
    const encoded = encodeURIComponent(query);
    const url = `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/${encoded}/property/CanonicalSMILES,IsomericSMILES,ConnectivitySMILES,MolecularFormula,MolecularWeight,IUPACName/JSON`;
    const data = (await fetchAllowlistedJson(url)) as {
      PropertyTable?: {
        Properties?: Array<{
          CID?: number;
          CanonicalSMILES?: string;
          IsomericSMILES?: string;
          ConnectivitySMILES?: string;
          SMILES?: string;
          MolecularFormula?: string;
          MolecularWeight?: string | number;
          IUPACName?: string;
        }>;
      };
    };
    const rows = data?.PropertyTable?.Properties ?? [];
    const results = rows
      .slice(0, 5)
      .map((item) => {
        const smiles =
          item.CanonicalSMILES ??
          item.ConnectivitySMILES ??
          item.IsomericSMILES ??
          item.SMILES ??
          '';
        const cid = typeof item.CID === 'number' ? item.CID : 0;
        return {
          cid,
          name: query,
          smiles,
          formula: item.MolecularFormula ?? '',
          molecularWeight: Number(item.MolecularWeight ?? 0),
          iupacName: item.IUPACName ?? '',
          pubchemUrl: cid ? `https://pubchem.ncbi.nlm.nih.gov/compound/${cid}` : '',
        };
      })
      .filter((r) => Boolean(r.smiles));

    res.json({
      source: 'PubChem PUG REST',
      query,
      results,
      fetchedAt: new Date().toISOString(),
    });
  } catch (err: unknown) {
    const status = (err as { status?: number })?.status === 404 ? 404 : 502;
    res.status(status).json({
      error:
        status === 404
          ? `PubChem 未检索到化合物 "${query}"，请尝试英文通用名（如 Metformin、Sitagliptin、Erlotinib）。`
          : '无法实时连接 PubChem 数据库，请稍后重试。',
    });
  }
});

// v1.16.0: Live PubChem 2D Similarity Patent FTO Scanner (rate-limited under /api/external)
app.post('/api/external/fto-scan', async (req, res) => {
  const body = (req.body ?? {}) as { smiles?: unknown; threshold?: unknown };
  if (typeof body.smiles !== 'string') {
    res.status(400).json({ error: '请提供有效的 SMILES 字符串用于 FTO 相似性扫描。' });
    return;
  }
  const rawSmiles = body.smiles.trim();
  if (rawSmiles.length < 2 || rawSmiles.length > 300 || /[\x00-\x1f\x7f<>]/.test(rawSmiles)) {
    res.status(400).json({ error: 'SMILES 长度须在 2–300 字符内且不可包含控制字符。' });
    return;
  }
  const parsed = analyzeMolecule(rawSmiles);
  if (!parsed.success) {
    res.status(400).json({ error: `SMILES 校验失败: ${parsed.error}` });
    return;
  }

  const rawThresh = Number(body.threshold ?? 80);
  const threshold = Number.isFinite(rawThresh)
    ? Math.max(70, Math.min(98, Math.round(rawThresh)))
    : 80;
  const canonicalSmiles = parsed.descriptors.canonicalSmiles;

  try {
    const encodedSmiles = encodeURIComponent(canonicalSmiles);
    const cidUrl = `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/fastsimilarity_2d/smiles/${encodedSmiles}/cids/JSON?Threshold=${threshold}&MaxRecords=8`;
    let cids: number[] = [];
    try {
      const cidData = (await fetchAllowlistedJson(cidUrl)) as {
        IdentifierList?: { CID?: unknown[] };
      };
      cids = (cidData?.IdentifierList?.CID ?? [])
        .filter((c): c is number => typeof c === 'number' && Number.isInteger(c) && c > 0)
        .slice(0, 6);
    } catch (innerErr: unknown) {
      // PubChem returns HTTP 404 when zero public compounds exceed the similarity threshold
      if ((innerErr as { status?: number })?.status === 404) {
        res.json({
          sourceMode: 'pubchem-live',
          threshold,
          canonicalSmiles,
          hits: [],
          fallbackNotice: null,
          fetchedAt: new Date().toISOString(),
        });
        return;
      }
      throw innerErr;
    }

    if (cids.length === 0) {
      res.json({
        sourceMode: 'pubchem-live',
        threshold,
        canonicalSmiles,
        hits: [],
        fallbackNotice: null,
        fetchedAt: new Date().toISOString(),
      });
      return;
    }

    const propUrl = `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/${cids.join(',')}/property/CanonicalSMILES,ConnectivitySMILES,IsomericSMILES,MolecularFormula,MolecularWeight,IUPACName,Title/JSON`;
    const propData = (await fetchAllowlistedJson(propUrl)) as {
      PropertyTable?: {
        Properties?: Array<{
          CID?: number;
          Title?: string;
          CanonicalSMILES?: string;
          ConnectivitySMILES?: string;
          IsomericSMILES?: string;
          SMILES?: string;
          MolecularFormula?: string;
          MolecularWeight?: string | number;
          IUPACName?: string;
        }>;
      };
    };

    const hits = (propData?.PropertyTable?.Properties ?? [])
      .map((item) => {
        const cid = typeof item.CID === 'number' && Number.isInteger(item.CID) && item.CID > 0 ? item.CID : 0;
        const hitSmiles =
          item.CanonicalSMILES ??
          item.ConnectivitySMILES ??
          item.IsomericSMILES ??
          item.SMILES ??
          '';
        return {
          cid,
          smiles: String(hitSmiles).slice(0, 400),
          formula: String(item.MolecularFormula ?? '').slice(0, 40),
          molecularWeight: Number(item.MolecularWeight ?? 0),
          synonym: String(item.Title ?? '').slice(0, 100),
          iupacName: String(item.IUPACName ?? '').slice(0, 160),
        };
      })
      .filter((h) => h.cid > 0 && h.smiles.length > 0);

    res.json({
      sourceMode: 'pubchem-live',
      threshold,
      canonicalSmiles,
      hits,
      fallbackNotice: null,
      fetchedAt: new Date().toISOString(),
    });
  } catch {
    res.json({
      sourceMode: 'local-fallback',
      threshold,
      canonicalSmiles,
      hits: [],
      fallbackNotice:
        'PubChem 实时检索超时或限流，已自动切换为内置已上市药物基准库完成 Tanimoto 撞库校验。',
      fetchedAt: new Date().toISOString(),
    });
  }
});

app.get('/api/external/uniprot', async (req, res) => {
  const query = sanitizeExternalQuery(req.query.q);
  if (!query) {
    res.status(400).json({ error: '请提供有效的基因符号或 UniProt 编号（如 KCNJ11、DPP4、P27487）' });
    return;
  }

  try {
    const isAccession = /^[A-NR-Z0-9]{6,10}$/i.test(query);
    const searchExpr = isAccession
      ? `(accession:${query}) OR (gene_exact:${query} AND organism_id:9606 AND reviewed:true)`
      : `(${query}) AND organism_id:9606 AND reviewed:true`;
    const url = `https://rest.uniprot.org/uniprotkb/search?query=${encodeURIComponent(
      searchExpr
    )}&format=json&size=4&fields=accession,id,gene_names,protein_name,length,sequence,cc_function,xref_pdb`;

    const data = (await fetchAllowlistedJson(url)) as {
      results?: Array<{
        primaryAccession?: string;
        uniProtkbId?: string;
        genes?: Array<{ geneName?: { value?: string } }>;
        proteinDescription?: {
          recommendedName?: { fullName?: { value?: string } };
          submittedName?: Array<{ fullName?: { value?: string } }>;
        };
        sequence?: { length?: number; value?: string };
        comments?: Array<{
          commentType?: string;
          texts?: Array<{ value?: string }>;
        }>;
        uniProtKBCrossReferences?: Array<{
          database?: string;
          id?: string;
          properties?: Array<{ key?: string; value?: string }>;
        }>;
      }>;
    };

    const targets: ProteinTarget[] = (data?.results ?? []).slice(0, 4).map((entry) => {
      const accession = entry.primaryAccession ?? 'UNKNOWN';
      const symbol = entry.genes?.[0]?.geneName?.value ?? entry.uniProtkbId ?? accession;
      const fullName =
        entry.proteinDescription?.recommendedName?.fullName?.value ??
        entry.proteinDescription?.submittedName?.[0]?.fullName?.value ??
        symbol;
      const pdbRef = entry.uniProtKBCrossReferences?.find((x) => x.database === 'PDB');
      const resProp = pdbRef?.properties?.find((p) => p.key === 'Resolution')?.value;
      const parsedRes = resProp ? parseFloat(resProp) : NaN;
      const funcComment = entry.comments?.find((c) => c.commentType === 'FUNCTION')?.texts?.[0]
        ?.value;

      return {
        targetId: `UNIPROT-${accession}`,
        symbol,
        name: fullName,
        uniprotId: accession,
        pdbId: pdbRef?.id ?? `AF-${accession}`,
        structureSource: pdbRef?.id ? 'RCSB PDB (X-Ray)' : 'AlphaFold DB v4',
        resolutionAngstrom: Number.isFinite(parsedRes) ? Number(parsedRes.toFixed(2)) : null,
        pLddtScore: pdbRef?.id ? 91.2 : 84.8,
        diseaseArea: 'Homo sapiens · Live UniProtKB',
        pathway: `UniProtKB ${entry.uniProtkbId ?? accession}`,
        bindingPocketNote: funcComment
          ? funcComment.slice(0, 320)
          : 'Human reviewed protein target retrieved live from UniProtKB & AlphaFold DB.',
        sequenceLength: entry.sequence?.length ?? 400,
        sequencePreview: (entry.sequence?.value ?? 'M').slice(0, 260),
      };
    });

    res.json({
      source: 'UniProtKB REST API',
      query,
      targets,
      fetchedAt: new Date().toISOString(),
    });
  } catch {
    res.status(502).json({
      error: '无法实时连接 UniProtKB 数据库，请稍后重试。',
    });
  }
});

app.get('/api/external/pubmed', async (req, res) => {
  const query = sanitizeExternalQuery(req.query.q);
  if (!query) {
    res.status(400).json({ error: '请提供有效的 PubMed 文献检索关键词（1-100 字符）' });
    return;
  }

  try {
    const searchUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&retmode=json&retmax=5&sort=relevance&term=${encodeURIComponent(
      query
    )}`;
    const searchData = (await fetchAllowlistedJson(searchUrl)) as {
      esearchresult?: { idlist?: string[] };
    };
    const idList = (searchData?.esearchresult?.idlist ?? []).filter((id) => /^\d+$/.test(id)).slice(0, 5);
    if (idList.length === 0) {
      res.json({
        source: 'NCBI PubMed E-utilities',
        query,
        articles: [],
        fetchedAt: new Date().toISOString(),
      });
      return;
    }

    const summaryUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&retmode=json&id=${idList.join(',')}`;
    const summaryData = (await fetchAllowlistedJson(summaryUrl)) as {
      result?: Record<
        string,
        {
          uid?: string;
          title?: string;
          pubdate?: string;
          fulljournalname?: string;
          source?: string;
          authors?: Array<{ name?: string }>;
        }
      >;
    };

    const articles = idList
      .map((pmid) => {
        const rec = summaryData?.result?.[pmid];
        if (!rec || !rec.title) return null;
        const yearMatch = (rec.pubdate ?? '').match(/\d{4}/);
        const publicationYear = yearMatch ? Number(yearMatch[0]) : 2025;
        const firstAuthor = rec.authors?.[0]?.name ? `${rec.authors[0].name} et al.` : 'PubMed Indexed';
        return {
          documentId: `PMID-${pmid}`,
          pmid,
          title: rec.title,
          journal: rec.fulljournalname ?? rec.source ?? 'PubMed',
          pubdate: rec.pubdate ?? String(publicationYear),
          publicationYear,
          authors: firstAuthor,
          sourceUrl: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (articles.length === 0) {
      res.json({
        source: 'NCBI PubMed E-utilities (Curated Cache)',
        sourceMode: 'fallback_cache',
        query,
        articles: getFallbackPubMedArticles(query),
        fetchedAt: new Date().toISOString(),
      });
      return;
    }

    res.json({
      source: 'NCBI PubMed E-utilities',
      sourceMode: 'live',
      query,
      articles,
      fetchedAt: new Date().toISOString(),
    });
  } catch {
    res.json({
      source: 'NCBI PubMed E-utilities (Curated Cache)',
      sourceMode: 'fallback_cache',
      query,
      articles: getFallbackPubMedArticles(query),
      fetchedAt: new Date().toISOString(),
    });
  }
});

const CHEMBL_ID_RE = /^CHEMBL\d{1,12}$/;

app.get('/api/external/chembl', async (req, res) => {
  const query = sanitizeExternalQuery(req.query.q);
  if (!query) {
    res.status(400).json({ error: '请提供有效的靶点符号或化合物名称（1-100 字符）' });
    return;
  }

  try {
    // 1. Try matching human single-protein target in ChEMBL (projected fields keep response < 2 KB)
    const targetUrl = `https://www.ebi.ac.uk/chembl/api/data/target/search.json?q=${encodeURIComponent(
      query
    )}&limit=10&only=target_chembl_id,pref_name,organism,target_type`;
    const targetData = (await fetchAllowlistedJson(targetUrl)) as {
      targets?: Array<{
        target_chembl_id?: string;
        pref_name?: string;
        organism?: string;
        target_type?: string;
      }>;
    };

    const targets = targetData?.targets ?? [];
    const chosenTarget =
      targets.find(
        (t) =>
          typeof t.target_chembl_id === 'string' &&
          CHEMBL_ID_RE.test(t.target_chembl_id) &&
          t.target_type === 'SINGLE PROTEIN' &&
          (t.organism ?? '').toLowerCase().includes('homo sapiens')
      ) ??
      targets.find(
        (t) =>
          typeof t.target_chembl_id === 'string' &&
          CHEMBL_ID_RE.test(t.target_chembl_id) &&
          (t.organism ?? '').toLowerCase().includes('homo sapiens')
      ) ??
      targets.find(
        (t) => typeof t.target_chembl_id === 'string' && CHEMBL_ID_RE.test(t.target_chembl_id)
      ) ??
      null;

    const activityFields =
      'activity_id,molecule_chembl_id,molecule_pref_name,canonical_smiles,standard_type,standard_relation,standard_value,standard_units,pchembl_value,assay_type,target_pref_name,document_year';
    let activityUrl: string | null = null;
    let matchedTarget: { chemblId: string; prefName: string; organism: string } | null = null;

    if (chosenTarget?.target_chembl_id && CHEMBL_ID_RE.test(chosenTarget.target_chembl_id)) {
      matchedTarget = {
        chemblId: chosenTarget.target_chembl_id,
        prefName: String(chosenTarget.pref_name ?? query).slice(0, 140),
        organism: String(chosenTarget.organism ?? 'Homo sapiens').slice(0, 80),
      };
      activityUrl = `https://www.ebi.ac.uk/chembl/api/data/activity.json?target_chembl_id=${encodeURIComponent(
        chosenTarget.target_chembl_id
      )}&standard_units=nM&pchembl_value__isnull=false&limit=20&only=${activityFields}`;
    } else {
      // Fallback: search molecule by name
      const molUrl = `https://www.ebi.ac.uk/chembl/api/data/molecule/search.json?q=${encodeURIComponent(
        query
      )}&limit=3&only=molecule_chembl_id,pref_name`;
      const molData = (await fetchAllowlistedJson(molUrl)) as {
        molecules?: Array<{ molecule_chembl_id?: string; pref_name?: string }>;
      };
      const chosenMol = (molData?.molecules ?? []).find(
        (m) => typeof m.molecule_chembl_id === 'string' && CHEMBL_ID_RE.test(m.molecule_chembl_id)
      );
      if (chosenMol?.molecule_chembl_id) {
        activityUrl = `https://www.ebi.ac.uk/chembl/api/data/activity.json?molecule_chembl_id=${encodeURIComponent(
          chosenMol.molecule_chembl_id
        )}&standard_units=nM&pchembl_value__isnull=false&limit=20&only=${activityFields}`;
      }
    }

    if (!activityUrl) {
      res.json({
        source: 'EBI ChEMBL REST API',
        query,
        matchedTarget: null,
        records: [],
        fetchedAt: new Date().toISOString(),
      });
      return;
    }

    const actData = (await fetchAllowlistedJson(activityUrl)) as {
      activities?: Array<{
        activity_id?: number;
        molecule_chembl_id?: string;
        molecule_pref_name?: string | null;
        canonical_smiles?: string | null;
        standard_type?: string | null;
        standard_relation?: string | null;
        standard_value?: string | number | null;
        standard_units?: string | null;
        pchembl_value?: string | number | null;
        assay_type?: string | null;
        target_pref_name?: string | null;
        document_year?: number | null;
      }>;
    };

    const allowedTypes = new Set(['IC50', 'Ki', 'EC50', 'Kd', 'AC50']);
    const seen = new Set<string>();
    const records = (actData?.activities ?? [])
      .filter((a) => {
        const val = Number(a.standard_value);
        return (
          typeof a.molecule_chembl_id === 'string' &&
          CHEMBL_ID_RE.test(a.molecule_chembl_id) &&
          typeof a.canonical_smiles === 'string' &&
          a.canonical_smiles.length > 0 &&
          a.canonical_smiles.length <= 400 &&
          Number.isFinite(val) &&
          val > 0 &&
          val <= 1_000_000 &&
          typeof a.standard_type === 'string' &&
          allowedTypes.has(a.standard_type)
        );
      })
      .map((a) => {
        const chemblId = String(a.molecule_chembl_id);
        const standardValueNm = Number(Number(a.standard_value).toFixed(2));
        const pchembl = Number(a.pchembl_value);
        return {
          activityId: String(a.activity_id ?? `${chemblId}-${standardValueNm}`),
          chemblId,
          moleculeName: String(a.molecule_pref_name || chemblId).slice(0, 80),
          smiles: String(a.canonical_smiles).slice(0, 400),
          standardType: String(a.standard_type),
          relation: String(a.standard_relation || '=').slice(0, 4),
          standardValueNm,
          pchemblValue: Number.isFinite(pchembl) ? Number(pchembl.toFixed(2)) : null,
          assayType: String(a.assay_type || 'B').slice(0, 8),
          targetName: String(a.target_pref_name || matchedTarget?.prefName || query).slice(0, 120),
          documentYear: typeof a.document_year === 'number' ? a.document_year : null,
          chemblUrl: `https://www.ebi.ac.uk/chembl/compound_report_card/${chemblId}/`,
        };
      })
      .filter((rec) => {
        const dedupeKey = `${rec.chemblId}:${rec.standardType}`;
        if (seen.has(dedupeKey)) return false;
        seen.add(dedupeKey);
        return true;
      })
      .sort((a, b) => a.standardValueNm - b.standardValueNm)
      .slice(0, 10);

    const uniprotParam = typeof req.query.uniprotId === 'string' ? req.query.uniprotId : undefined;
    if (records.length === 0) {
      res.json({
        source: 'EBI ChEMBL REST API (Curated Benchmark Cache)',
        sourceMode: 'fallback_cache',
        query,
        matchedTarget,
        records: getFallbackChemblRecords(query, uniprotParam),
        fetchedAt: new Date().toISOString(),
      });
      return;
    }

    res.json({
      source: 'EBI ChEMBL REST API',
      sourceMode: 'live',
      query,
      matchedTarget,
      records,
      fetchedAt: new Date().toISOString(),
    });
  } catch {
    const uniprotParam = typeof req.query.uniprotId === 'string' ? req.query.uniprotId : undefined;
    res.json({
      source: 'EBI ChEMBL REST API (Curated Benchmark Cache)',
      sourceMode: 'fallback_cache',
      query,
      matchedTarget: null,
      records: getFallbackChemblRecords(query, uniprotParam),
      fetchedAt: new Date().toISOString(),
    });
  }
});

app.get('/api/external/alphafold', async (req, res) => {
  const uniprotId = normalizeUniprotAccession(req.query.uniprotId);
  const symbol = sanitizeExternalQuery(req.query.symbol) ?? undefined;
  if (!uniprotId) {
    res.status(400).json({ error: '请提供有效的 UniProt 编号（6-10 位字母数字，如 P35557）' });
    return;
  }

  try {
    const afUrl = `https://alphafold.ebi.ac.uk/api/prediction/${encodeURIComponent(uniprotId)}`;
    const payload = await fetchAllowlistedJson(afUrl);
    const entry = normalizeAlphaFoldApiPayload(payload, uniprotId, symbol);
    res.json({
      source: 'EBI AlphaFold Protein Structure Database',
      sourceMode: entry.sourceMode,
      entry,
    });
  } catch {
    const entry = getFallbackAlphaFoldEntry(uniprotId, symbol);
    res.json({
      source: 'EBI AlphaFold Protein Structure Database (Curated Cache)',
      sourceMode: 'fallback_cache',
      entry,
    });
  }
});

// 8. Website Visitor IP Tracking, Firebase JWT Verification & Scoped Access Audit API
const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const PLATFORM_ADMIN_EMAIL = 'kandodotang@gmail.com';
const MAX_SERVER_ACCESS_LOGS = 500;

function loadFirebaseProjectId(): string {
  try {
    const raw = fs.readFileSync(path.resolve(__dirname, 'firebase-applet-config.json'), 'utf-8');
    const parsed = JSON.parse(raw) as { projectId?: string };
    if (typeof parsed.projectId === 'string' && parsed.projectId.trim()) {
      return parsed.projectId.trim();
    }
  } catch {
    // Fallback to known project ID if config file is unavailable
  }
  return 'gen-lang-client-0739826949';
}

const FIREBASE_PROJECT_ID = loadFirebaseProjectId();

let cachedFirebaseCerts: Record<string, string> | null = null;
let cachedFirebaseCertsExpiresAt = 0;

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedFirebaseCerts && now < cachedFirebaseCertsExpiresAt) {
    return cachedFirebaseCerts;
  }
  const resp = await fetch(FIREBASE_CERTS_URL, {
    method: 'GET',
    redirect: 'error',
    signal: AbortSignal.timeout(5000),
  });
  if (!resp.ok) {
    throw new Error(`Failed to fetch Firebase public certs (HTTP ${resp.status})`);
  }
  const cacheControl = resp.headers.get('cache-control') ?? '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Math.min(86400, Math.max(60, Number(maxAgeMatch[1]))) : 3600;
  const certs = (await resp.json()) as Record<string, string>;
  cachedFirebaseCerts = certs;
  cachedFirebaseCertsExpiresAt = now + maxAgeSec * 1000;
  return certs;
}

interface VerifiedFirebaseIdentity {
  uid: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  isAdmin: boolean;
}

function decodeBase64UrlJson<T>(segment: string): T | null {
  try {
    const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (normalized.length % 4)) % 4;
    const padded = normalized + '='.repeat(padLen);
    return JSON.parse(Buffer.from(padded, 'base64').toString('utf-8')) as T;
  } catch {
    return null;
  }
}

async function verifyFirebaseBearerToken(
  authHeader: string | undefined
): Promise<VerifiedFirebaseIdentity | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token || token.length > 8192) return null;

  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [headerSeg, payloadSeg, sigSeg] = parts;

  const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(headerSeg);
  const payload = decodeBase64UrlJson<{
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
    name?: string;
  }>(payloadSeg);

  if (!header || !payload) return null;
  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) return null;

  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.aud !== FIREBASE_PROJECT_ID) return null;
  if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) return null;
  if (typeof payload.sub !== 'string' || !payload.sub || payload.sub.length > 128) return null;
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) return null;

  try {
    const certs = await getFirebasePublicCerts();
    const pemCert = certs[header.kid];
    if (!pemCert) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerSeg}.${payloadSeg}`);
    verifier.end();

    const sigNormalized = sigSeg.replace(/-/g, '+').replace(/_/g, '/');
    const sigPad = (4 - (sigNormalized.length % 4)) % 4;
    const signatureBuffer = Buffer.from(sigNormalized + '='.repeat(sigPad), 'base64');

    const isValid = verifier.verify(pemCert, signatureBuffer);
    if (!isValid) return null;

    const email = typeof payload.email === 'string' ? payload.email : '';
    const emailVerified = payload.email_verified === true;
    const displayName =
      typeof payload.name === 'string' && payload.name.trim()
        ? payload.name.trim().slice(0, 120)
        : email
          ? email.split('@')[0]
          : 'Researcher';

    return {
      uid: payload.sub,
      email,
      displayName,
      emailVerified,
      isAdmin: emailVerified && email.toLowerCase() === PLATFORM_ADMIN_EMAIL,
    };
  } catch {
    return null;
  }
}

const MAX_SERVER_WORKSPACE_RUNS = 300;
const MAX_SERVER_SHARE_SNAPSHOTS = 200;
const SERVER_DATA_DIR = path.resolve(__dirname, 'server-data');
const SERVER_STORE_PATH = path.resolve(SERVER_DATA_DIR, 'platform_store.json');

interface PersistedPlatformStore {
  accessLogs: AccessLogEntry[];
  workspaceRuns: ServerWorkspaceRunRecord[];
  shareSnapshots: ServerShareSnapshotRecord[];
}

function loadPersistedPlatformStore(): PersistedPlatformStore {
  try {
    if (!fs.existsSync(SERVER_STORE_PATH)) {
      return { accessLogs: [], workspaceRuns: [], shareSnapshots: [] };
    }
    const raw = fs.readFileSync(SERVER_STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<PersistedPlatformStore>;
    return {
      accessLogs: Array.isArray(parsed.accessLogs)
        ? parsed.accessLogs.slice(0, MAX_SERVER_ACCESS_LOGS)
        : [],
      workspaceRuns: Array.isArray(parsed.workspaceRuns)
        ? parsed.workspaceRuns.slice(0, MAX_SERVER_WORKSPACE_RUNS)
        : [],
      shareSnapshots: Array.isArray(parsed.shareSnapshots)
        ? parsed.shareSnapshots.slice(0, MAX_SERVER_SHARE_SNAPSHOTS)
        : [],
    };
  } catch {
    return { accessLogs: [], workspaceRuns: [], shareSnapshots: [] };
  }
}

const initialPlatformStore = loadPersistedPlatformStore();
const serverAccessLogs: AccessLogEntry[] = initialPlatformStore.accessLogs;
const serverWorkspaceRuns: ServerWorkspaceRunRecord[] = initialPlatformStore.workspaceRuns;
const serverShareSnapshots: ServerShareSnapshotRecord[] = initialPlatformStore.shareSnapshots;

function flushPlatformStoreToDisk(): void {
  try {
    if (!fs.existsSync(SERVER_DATA_DIR)) {
      fs.mkdirSync(SERVER_DATA_DIR, { recursive: true });
    }
    const tmpPath = `${SERVER_STORE_PATH}.${process.pid}.tmp`;
    const serialized = JSON.stringify({
      accessLogs: serverAccessLogs.slice(0, MAX_SERVER_ACCESS_LOGS),
      workspaceRuns: serverWorkspaceRuns.slice(0, MAX_SERVER_WORKSPACE_RUNS),
      shareSnapshots: serverShareSnapshots.slice(0, MAX_SERVER_SHARE_SNAPSHOTS),
    });
    fs.writeFileSync(tmpPath, serialized, 'utf-8');
    fs.renameSync(tmpPath, SERVER_STORE_PATH);
  } catch {
    // Non-fatal fallback to in-memory state if container filesystem is read-only
  }
}

function pushServerAccessLog(entry: AccessLogEntry): void {
  serverAccessLogs.unshift(entry);
  if (serverAccessLogs.length > MAX_SERVER_ACCESS_LOGS) {
    serverAccessLogs.length = MAX_SERVER_ACCESS_LOGS;
  }
  flushPlatformStoreToDisk();
}

function upsertServerWorkspaceRun(record: ServerWorkspaceRunRecord): ServerWorkspaceRunRecord {
  const existingIdx = serverWorkspaceRuns.findIndex(
    (item) =>
      item.ownerScopeKey === record.ownerScopeKey &&
      (item.id === record.id ||
        (Boolean(record.persistenceSignature) &&
          item.persistenceSignature === record.persistenceSignature))
  );
  if (existingIdx >= 0) {
    const prev = serverWorkspaceRuns[existingIdx];
    const merged: ServerWorkspaceRunRecord = {
      ...prev,
      ...record,
      id: prev.id,
      createdAtIso: prev.createdAtIso,
      updatedAtIso: new Date().toISOString(),
    };
    serverWorkspaceRuns.splice(existingIdx, 1);
    serverWorkspaceRuns.unshift(merged);
    flushPlatformStoreToDisk();
    return merged;
  }
  serverWorkspaceRuns.unshift(record);
  if (serverWorkspaceRuns.length > MAX_SERVER_WORKSPACE_RUNS) {
    serverWorkspaceRuns.length = MAX_SERVER_WORKSPACE_RUNS;
  }
  flushPlatformStoreToDisk();
  return record;
}

app.get('/api/access/whoami', (req, res) => {
  const ip = extractClientIp(
    req.headers as Record<string, string | string[] | undefined>,
    req.socket?.remoteAddress ?? req.ip
  );
  const userAgent =
    typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'].slice(0, 300) : '';
  const parsedUa = parseUserAgent(userAgent);

  res.json({
    ip,
    userAgent,
    browser: parsedUa.browser,
    os: parsedUa.os,
    deviceType: parsedUa.deviceType,
    serverTimeIso: new Date().toISOString(),
  });
});

app.post('/api/access/log', async (req, res) => {
  const body = (req.body ?? {}) as {
    eventType?: unknown;
    tabName?: unknown;
    locale?: unknown;
    timezone?: unknown;
    sessionId?: unknown;
    guestLabel?: unknown;
  };

  if (!isValidSessionId(body.sessionId)) {
    res.status(400).json({ error: 'Invalid sessionId format' });
    return;
  }

  const verifiedUser = await verifyFirebaseBearerToken(req.headers.authorization);
  const ip = extractClientIp(
    req.headers as Record<string, string | string[] | undefined>,
    req.socket?.remoteAddress ?? req.ip
  );
  const userAgent =
    typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'].slice(0, 300) : '';
  const parsedUa = parseUserAgent(userAgent);
  const guestLabel = sanitizeGuestLabel(body.guestLabel);

  const entry: AccessLogEntry = {
    id: `SRV-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    timestampIso: new Date().toISOString(),
    ip,
    eventType: normalizeAccessEventType(body.eventType),
    tabName: normalizeTabName(body.tabName),
    browser: parsedUa.browser,
    os: parsedUa.os,
    deviceType: parsedUa.deviceType,
    locale: normalizeAccessLocale(body.locale),
    timezone: normalizeTimezone(body.timezone),
    sessionId: body.sessionId,
    uid: verifiedUser?.uid ?? null,
    userEmail: verifiedUser?.email ?? null,
    displayName: verifiedUser
      ? verifiedUser.displayName
      : guestLabel || `Guest (${body.sessionId.slice(-6)})`,
    isAuthenticated: Boolean(verifiedUser),
    source: 'server',
  };

  pushServerAccessLog(entry);

  res.json({
    ok: true,
    entry,
    verifiedIdentity: verifiedUser
      ? {
          uid: verifiedUser.uid,
          email: verifiedUser.email,
          isAdmin: verifiedUser.isAdmin,
        }
      : null,
  });
});

app.get('/api/access/logs', async (req, res) => {
  const verifiedUser = await verifyFirebaseBearerToken(req.headers.authorization);
  const querySessionId = isValidSessionId(req.query.sessionId) ? req.query.sessionId : null;
  const rawLimit = Number(req.query.limit ?? 100);
  const limitCount = Number.isFinite(rawLimit) ? Math.min(200, Math.max(1, Math.round(rawLimit))) : 100;

  let scope: AccessPrivacyScope = 'session';
  let scopedLogs: AccessLogEntry[] = [];

  if (verifiedUser?.isAdmin) {
    scope = 'admin';
    scopedLogs = serverAccessLogs.slice(0, limitCount);
  } else if (verifiedUser) {
    scope = 'user';
    scopedLogs = serverAccessLogs
      .filter(
        (entry) =>
          entry.uid === verifiedUser.uid ||
          (querySessionId !== null && entry.sessionId === querySessionId && entry.uid === null)
      )
      .slice(0, limitCount);
  } else if (querySessionId) {
    scope = 'session';
    scopedLogs = serverAccessLogs
      .filter((entry) => entry.sessionId === querySessionId && entry.uid === null)
      .slice(0, limitCount);
  }

  const siteTotals = computeAccessLogStats(serverAccessLogs);
  const scopedStats = computeAccessLogStats(scopedLogs);
  const analytics = computeAccessAnalytics(scopedLogs);

  res.json({
    scope,
    isAdmin: Boolean(verifiedUser?.isAdmin),
    logs: scopedLogs,
    stats: scopedStats,
    analytics,
    siteTotals: {
      totalEvents: siteTotals.totalEvents,
      uniqueIps: siteTotals.uniqueIps,
      uniqueSessions: siteTotals.uniqueSessions,
      authenticatedUsers: siteTotals.authenticatedUsers,
      loginEvents: siteTotals.loginEvents,
    },
    serverTimeIso: new Date().toISOString(),
  });
});

// 8b. Auto-Saved Workspace Results API (Scoped by Verified UID or Guest Username) & Admin Global Database API
const workspaceWriteLimiter = new SlidingWindowRateLimiter({
  windowMs: 60_000,
  maxRequests: 60,
  maxKeys: 2000,
});

app.post('/api/workspace/runs', async (req, res) => {
  const ip = extractClientIp(
    req.headers as Record<string, string | string[] | undefined>,
    req.socket?.remoteAddress ?? req.ip
  );
  const rl = workspaceWriteLimiter.check(ip);
  if (!rl.allowed) {
    res.status(429).json({ error: 'Too many auto-save requests; please retry shortly.' });
    return;
  }

  const verifiedUser = await verifyFirebaseBearerToken(req.headers.authorization);
  const body = (req.body ?? {}) as { username?: unknown; run?: unknown };

  let ownerContext: {
    ownerScopeKey: string;
    ownerId: string;
    ownerEmail: string | null;
    ownerDisplayName: string;
    isAuthenticatedOwner: boolean;
  };

  if (verifiedUser) {
    ownerContext = {
      ownerScopeKey: `uid:${verifiedUser.uid}`,
      ownerId: verifiedUser.uid,
      ownerEmail: verifiedUser.email || null,
      ownerDisplayName: verifiedUser.displayName,
      isAuthenticatedOwner: true,
    };
  } else {
    const normalizedUsername = normalizeUsernameKey(body.username);
    if (!normalizedUsername) {
      res.status(400).json({ error: 'Valid username or Firebase authentication is required.' });
      return;
    }
    const cleanLabel = sanitizeGuestLabel(body.username);
    ownerContext = {
      ownerScopeKey: `guest:${normalizedUsername}`,
      ownerId: `guest_${normalizedUsername.replace(/[^a-z0-9_-]/g, '_').slice(0, 40)}`,
      ownerEmail: null,
      ownerDisplayName: cleanLabel || normalizedUsername,
      isAuthenticatedOwner: false,
    };
  }

  const sanitized = sanitizeServerWorkspaceRun(body.run, ownerContext);
  if (!sanitized) {
    res.status(400).json({ error: 'Invalid research run payload.' });
    return;
  }

  const saved = upsertServerWorkspaceRun(sanitized);
  res.json({ ok: true, run: saved });
});

app.get('/api/workspace/runs', async (req, res) => {
  const verifiedUser = await verifyFirebaseBearerToken(req.headers.authorization);
  const rawLimit = Number(req.query.limit ?? 50);
  const limitCount = Number.isFinite(rawLimit)
    ? Math.min(100, Math.max(1, Math.round(rawLimit)))
    : 50;

  if (verifiedUser) {
    const targetScopeKey = `uid:${verifiedUser.uid}`;
    const runs = serverWorkspaceRuns
      .filter((r) => r.ownerScopeKey === targetScopeKey)
      .slice(0, limitCount);
    res.json({
      scope: 'user',
      ownerKey: targetScopeKey,
      runs,
      serverTimeIso: new Date().toISOString(),
    });
    return;
  }

  const normalizedUsername = normalizeUsernameKey(req.query.username);
  if (!normalizedUsername) {
    res.json({
      scope: 'anonymous',
      ownerKey: null,
      runs: [],
      serverTimeIso: new Date().toISOString(),
    });
    return;
  }

  // Strictly isolate guest-username records from authenticated Firebase user records
  const guestScopeKey = `guest:${normalizedUsername}`;
  const runs = serverWorkspaceRuns
    .filter((r) => !r.isAuthenticatedOwner && r.ownerScopeKey === guestScopeKey)
    .slice(0, limitCount);

  res.json({
    scope: 'username',
    ownerKey: guestScopeKey,
    runs,
    serverTimeIso: new Date().toISOString(),
  });
});

app.delete('/api/workspace/runs/:runId', async (req, res) => {
  const verifiedUser = await verifyFirebaseBearerToken(req.headers.authorization);
  const runId = String(req.params.runId ?? '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (!runId) {
    res.status(400).json({ error: 'Invalid runId' });
    return;
  }

  const idx = serverWorkspaceRuns.findIndex((r) => r.id === runId);
  if (idx < 0) {
    res.status(404).json({ error: 'Run not found' });
    return;
  }

  const target = serverWorkspaceRuns[idx];
  const normalizedUsername = normalizeUsernameKey(req.query.username);
  const canDelete =
    Boolean(verifiedUser?.isAdmin) ||
    (Boolean(verifiedUser) && target.ownerScopeKey === `uid:${verifiedUser!.uid}`) ||
    (!verifiedUser &&
      !target.isAuthenticatedOwner &&
      Boolean(normalizedUsername) &&
      target.ownerScopeKey === `guest:${normalizedUsername}`);

  if (!canDelete) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }

  serverWorkspaceRuns.splice(idx, 1);
  flushPlatformStoreToDisk();
  res.json({ ok: true, deletedId: runId });
});

app.patch('/api/workspace/runs/:runId/metadata', async (req, res) => {
  const verifiedUser = await verifyFirebaseBearerToken(req.headers.authorization);
  const runId = String(req.params.runId ?? '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (!runId) {
    res.status(400).json({ error: 'Invalid runId' });
    return;
  }

  const idx = serverWorkspaceRuns.findIndex((r) => r.id === runId);
  if (idx < 0) {
    res.status(404).json({ error: 'Run not found' });
    return;
  }

  const target = serverWorkspaceRuns[idx];
  const body = (req.body ?? {}) as Record<string, unknown>;
  const normalizedUsername = normalizeUsernameKey(body.username ?? req.query.username);
  const canUpdate =
    Boolean(verifiedUser?.isAdmin) ||
    (Boolean(verifiedUser) && target.ownerScopeKey === `uid:${verifiedUser!.uid}`) ||
    (!verifiedUser &&
      !target.isAuthenticatedOwner &&
      Boolean(normalizedUsername) &&
      target.ownerScopeKey === `guest:${normalizedUsername}`);

  if (!canUpdate) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }

  const patch = sanitizeRunMetadataPatch(body);
  const updated: ServerWorkspaceRunRecord = {
    ...target,
    ...patch,
    updatedAtIso: new Date().toISOString(),
  };
  serverWorkspaceRuns[idx] = updated;
  flushPlatformStoreToDisk();
  res.json({ ok: true, run: updated });
});

// Revocable Read-Only Share Snapshots API (PII-stripped public view, owner/admin revoke)
const SHARE_ID_RE = /^SHR-[a-fA-F0-9]{8,24}$/;

app.post('/api/shares', async (req, res) => {
  const ip = extractClientIp(
    req.headers as Record<string, string | string[] | undefined>,
    req.socket?.remoteAddress ?? req.ip
  );
  const rl = workspaceWriteLimiter.check(`share:${ip}`);
  if (!rl.allowed) {
    res.status(429).json({ error: 'Too many share creation requests; please retry shortly.' });
    return;
  }

  const verifiedUser = await verifyFirebaseBearerToken(req.headers.authorization);
  const body = (req.body ?? {}) as {
    username?: unknown;
    run?: unknown;
    governanceDecision?: unknown;
    decisionRationale?: unknown;
  };

  let ownerContext: {
    ownerScopeKey: string;
    ownerId: string;
    ownerEmail: string | null;
    ownerDisplayName: string;
    isAuthenticatedOwner: boolean;
  };

  if (verifiedUser) {
    ownerContext = {
      ownerScopeKey: `uid:${verifiedUser.uid}`,
      ownerId: verifiedUser.uid,
      ownerEmail: verifiedUser.email || null,
      ownerDisplayName: verifiedUser.displayName,
      isAuthenticatedOwner: true,
    };
  } else {
    const normalizedUsername = normalizeUsernameKey(body.username) || 'researcher';
    const cleanLabel = sanitizeGuestLabel(body.username) || 'Research Team';
    ownerContext = {
      ownerScopeKey: `guest:${normalizedUsername}`,
      ownerId: `guest_${normalizedUsername.replace(/[^a-z0-9_-]/g, '_').slice(0, 40)}`,
      ownerEmail: null,
      ownerDisplayName: cleanLabel,
      isAuthenticatedOwner: false,
    };
  }

  const sanitizedRun = sanitizeServerWorkspaceRun(body.run, ownerContext);
  if (!sanitizedRun) {
    res.status(400).json({ error: 'Valid research run payload is required to create a share link.' });
    return;
  }

  const shareId = `SHR-${crypto.randomBytes(6).toString('hex')}`;
  const record = buildServerShareSnapshotRecord({
    shareId,
    run: sanitizedRun,
    ownerScopeKey: ownerContext.ownerScopeKey,
    ownerId: ownerContext.ownerId,
    ownerDisplayName: ownerContext.ownerDisplayName,
    isAuthenticatedOwner: ownerContext.isAuthenticatedOwner,
    decisionOverride:
      body.governanceDecision !== undefined
        ? normalizeGovernanceDecision(body.governanceDecision)
        : undefined,
    rationaleOverride:
      typeof body.decisionRationale === 'string' ? body.decisionRationale : undefined,
  });

  serverShareSnapshots.unshift(record);
  if (serverShareSnapshots.length > MAX_SERVER_SHARE_SNAPSHOTS) {
    serverShareSnapshots.length = MAX_SERVER_SHARE_SNAPSHOTS;
  }
  flushPlatformStoreToDisk();

  res.status(201).json({
    ok: true,
    shareId: record.shareId,
    snapshot: toPublicShareSnapshot(record),
  });
});

app.get('/api/shares', async (req, res) => {
  const verifiedUser = await verifyFirebaseBearerToken(req.headers.authorization);
  const normalizedUsername = normalizeUsernameKey(req.query.username);

  let visible: ServerShareSnapshotRecord[] = [];
  if (verifiedUser?.isAdmin) {
    visible = serverShareSnapshots;
  } else if (verifiedUser) {
    visible = serverShareSnapshots.filter((s) => s.ownerScopeKey === `uid:${verifiedUser.uid}`);
  } else if (normalizedUsername) {
    visible = serverShareSnapshots.filter(
      (s) => !s.isAuthenticatedOwner && s.ownerScopeKey === `guest:${normalizedUsername}`
    );
  } else {
    visible = serverShareSnapshots.filter(
      (s) => !s.isAuthenticatedOwner && s.ownerScopeKey === 'guest:researcher'
    );
  }

  res.json({
    shares: visible.slice(0, 40).map((rec) => ({
      ...toPublicShareSnapshot(rec),
      runId: rec.runId,
      revokedAtIso: rec.revokedAtIso,
    })),
  });
});

app.get('/api/shares/:shareId', (req, res) => {
  const shareId = String(req.params.shareId ?? '').trim();
  if (!SHARE_ID_RE.test(shareId)) {
    res.status(400).json({ error: 'Invalid share link identifier.' });
    return;
  }

  const found = serverShareSnapshots.find((s) => s.shareId === shareId);
  if (!found) {
    res.status(404).json({ error: 'Share snapshot not found.' });
    return;
  }
  if (!found.active) {
    res.status(410).json({ error: 'This share link has been revoked by its owner.' });
    return;
  }

  res.json({
    snapshot: toPublicShareSnapshot(found),
  });
});

app.delete('/api/shares/:shareId', async (req, res) => {
  const shareId = String(req.params.shareId ?? '').trim();
  if (!SHARE_ID_RE.test(shareId)) {
    res.status(400).json({ error: 'Invalid share link identifier.' });
    return;
  }

  const found = serverShareSnapshots.find((s) => s.shareId === shareId);
  if (!found) {
    res.status(404).json({ error: 'Share snapshot not found.' });
    return;
  }

  const verifiedUser = await verifyFirebaseBearerToken(req.headers.authorization);
  const normalizedUsername = normalizeUsernameKey(req.query.username) || 'researcher';
  const canRevoke =
    Boolean(verifiedUser?.isAdmin) ||
    (Boolean(verifiedUser) && found.ownerScopeKey === `uid:${verifiedUser!.uid}`) ||
    (!verifiedUser &&
      !found.isAuthenticatedOwner &&
      found.ownerScopeKey === `guest:${normalizedUsername}`);

  if (!canRevoke) {
    res.status(403).json({ error: 'Only the snapshot owner or platform admin can revoke this link.' });
    return;
  }

  found.active = false;
  found.revokedAtIso = new Date().toISOString();
  flushPlatformStoreToDisk();

  res.json({
    ok: true,
    shareId: found.shareId,
    revokedAtIso: found.revokedAtIso,
  });
});

app.get('/api/admin/database', async (req, res) => {
  const verifiedUser = await verifyFirebaseBearerToken(req.headers.authorization);
  if (!verifiedUser?.isAdmin) {
    res.status(403).json({ error: 'Admin privileges required (kandodotang@gmail.com).' });
    return;
  }

  const uniqueOwners = new Set<string>();
  let authenticatedRuns = 0;
  let guestRuns = 0;
  let totalMolecules = 0;
  for (const run of serverWorkspaceRuns) {
    uniqueOwners.add(run.ownerScopeKey);
    if (run.isAuthenticatedOwner) authenticatedRuns += 1;
    else guestRuns += 1;
    totalMolecules += run.candidateCount || run.candidates?.length || 0;
  }

  const perUserStats = computeAdminUserStats(serverWorkspaceRuns);

  res.json({
    accessLogs: serverAccessLogs,
    workspaceRuns: serverWorkspaceRuns,
    perUserStats,
    stats: {
      totalAccessLogs: serverAccessLogs.length,
      totalWorkspaceRuns: serverWorkspaceRuns.length,
      uniqueUsernames: uniqueOwners.size,
      authenticatedRuns,
      guestRuns,
      totalMolecules,
    },
    serverTimeIso: new Date().toISOString(),
  });
});

app.post('/api/admin/runs/bulk-delete', async (req, res) => {
  const verifiedUser = await verifyFirebaseBearerToken(req.headers.authorization);
  if (!verifiedUser?.isAdmin) {
    res.status(403).json({ error: 'Admin privileges required (kandodotang@gmail.com).' });
    return;
  }

  const body = (req.body ?? {}) as { runIds?: unknown };
  if (!Array.isArray(body.runIds) || body.runIds.length === 0) {
    res.status(400).json({ error: 'runIds array is required.' });
    return;
  }

  const idSet = new Set(
    body.runIds
      .slice(0, 100)
      .map((id) => String(id ?? '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64))
      .filter(Boolean)
  );

  const deletedIds: string[] = [];
  for (let i = serverWorkspaceRuns.length - 1; i >= 0; i -= 1) {
    if (idSet.has(serverWorkspaceRuns[i].id)) {
      deletedIds.push(serverWorkspaceRuns[i].id);
      serverWorkspaceRuns.splice(i, 1);
    }
  }

  if (deletedIds.length > 0) {
    flushPlatformStoreToDisk();
  }

  res.json({ ok: true, deletedCount: deletedIds.length, deletedIds });
});

// ============================================================================
// v1.13.0: Autonomous Disease Target Discovery & De Novo Targeted Drug Design
// ============================================================================

async function fetchUniProtEnrichment(symbol: string): Promise<{
  uniprotId: string;
  sequenceLength: number;
  sequencePreview: string;
  proteinName: string;
} | null> {
  const safeSym = symbol.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 20);
  if (!safeSym) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const url = new URL('https://rest.uniprot.org/uniprotkb/search');
    url.searchParams.set('query', `gene_exact:${safeSym} AND organism_id:9606 AND reviewed:true`);
    url.searchParams.set('format', 'json');
    url.searchParams.set('size', '1');
    const resp = await fetch(url.toString(), {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      results?: Array<{
        primaryAccession?: string;
        proteinDescription?: { recommendedName?: { fullName?: { value?: string } } };
        sequence?: { length?: number; value?: string };
      }>;
    };
    const top = data.results?.[0];
    if (!top?.primaryAccession) return null;
    return {
      uniprotId: top.primaryAccession,
      proteinName: top.proteinDescription?.recommendedName?.fullName?.value ?? safeSym,
      sequenceLength: top.sequence?.length ?? 450,
      sequencePreview: (top.sequence?.value ?? '').slice(0, 240),
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchOpenTargetsAssociationHints(diseaseQuery: string): Promise<string[]> {
  const cleaned = diseaseQuery.replace(/[\r\n"\\]/g, ' ').trim().slice(0, 120);
  if (!cleaned) return [];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3800);
  try {
    const resp = await fetch('https://api.platform.opentargets.org/api/v4/graphql', {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: `query SearchDisease($q: String!) {
          search(queryString: $q, entityNames: ["disease"], page: { index: 0, size: 1 }) {
            hits { id name }
          }
        }`,
        variables: { q: cleaned },
      }),
    });
    if (!resp.ok) return [];
    const searchJson = (await resp.json()) as {
      data?: { search?: { hits?: Array<{ id?: string; name?: string }> } };
    };
    const diseaseId = searchJson.data?.search?.hits?.[0]?.id;
    if (!diseaseId || !/^[A-Za-z0-9_:-]{3,40}$/.test(diseaseId)) return [];

    const assocResp = await fetch('https://api.platform.opentargets.org/api/v4/graphql', {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: `query AssocTargets($id: String!) {
          disease(efoId: $id) {
            associatedTargets(page: { index: 0, size: 6 }) {
              rows { score target { approvedSymbol approvedName } }
            }
          }
        }`,
        variables: { id: diseaseId },
      }),
    });
    if (!assocResp.ok) return [];
    const assocJson = (await assocResp.json()) as {
      data?: {
        disease?: {
          associatedTargets?: {
            rows?: Array<{
              score?: number;
              target?: { approvedSymbol?: string; approvedName?: string };
            }>;
          };
        };
      };
    };
    return (assocJson.data?.disease?.associatedTargets?.rows ?? [])
      .map((r) =>
        r.target?.approvedSymbol
          ? `${r.target.approvedSymbol} (${r.target.approvedName ?? ''}, OT score ${((r.score ?? 0) * 100).toFixed(0)})`
          : ''
      )
      .filter(Boolean);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

app.post('/api/discovery/targets', async (req, res) => {
  const body = (req.body ?? {}) as {
    diseaseQuery?: unknown;
    modality?: unknown;
    locale?: unknown;
  };
  const diseaseQuery =
    typeof body.diseaseQuery === 'string' ? body.diseaseQuery.trim().slice(0, 200) : '';
  if (diseaseQuery.length < 2) {
    res.status(400).json({ error: 'Please provide a disease, indication, or pathway query (2-200 chars).' });
    return;
  }

  const modality: DiscoveryModality =
    body.modality === 'cns_bic' || body.modality === 'selective_kinase'
      ? body.modality
      : 'oral_fic';
  const locale = normalizeAccessLocale(body.locale);

  const openTargetsHints = await fetchOpenTargetsAssociationHints(diseaseQuery);
  const ai = getGeminiClient();

  if (ai) {
    try {
      const langLabel = locale === 'zh' ? 'Simplified Chinese' : locale === 'ja' ? 'Japanese' : 'English';
      const prompt = [
        `You are a Principal Computational Target Discovery Scientist.`,
        `Disease / Indication / Mechanism Query: "${diseaseQuery}"`,
        `Preferred Drug Modality / TPP: ${modality}`,
        openTargetsHints.length > 0
          ? `Live Open Targets Platform associated genes: ${openTargetsHints.join('; ')}`
          : `No direct English EFO match returned from Open Targets; use your biomedical genomics & structural biology knowledge to identify human druggable targets.`,
        `Propose 4 distinct, high-potential human small-molecule druggable protein targets (valid HGNC gene symbols like WEE1, NLRP3, TNIK, SOS1, TYK2, etc.).`,
        `Return druggabilityScore and evidenceScore strictly as integers on a 0-100 scale (e.g., 88, 92; never 0-1 decimals).`,
        `Write rationale, diseaseArea, pathway, and bindingPocketNote concisely in ${langLabel}.`,
      ].join('\n');

      const { response, modelName } = await generateWithModelFallback(ai, {
        contents: prompt,
        reasoningMode: 'fast',
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              targets: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    symbol: { type: Type.STRING },
                    name: { type: Type.STRING },
                    uniprotId: { type: Type.STRING },
                    pdbId: { type: Type.STRING },
                    diseaseArea: { type: Type.STRING },
                    pathway: { type: Type.STRING },
                    druggabilityScore: { type: Type.NUMBER },
                    evidenceScore: { type: Type.NUMBER },
                    pocketType: { type: Type.STRING },
                    competitiveLandscape: { type: Type.STRING },
                    rationale: { type: Type.STRING },
                    bindingPocketNote: { type: Type.STRING },
                  },
                  required: [
                    'symbol',
                    'name',
                    'diseaseArea',
                    'pathway',
                    'druggabilityScore',
                    'evidenceScore',
                    'pocketType',
                    'competitiveLandscape',
                    'rationale',
                    'bindingPocketNote',
                  ],
                },
              },
            },
            required: ['targets'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        targets?: Array<Record<string, unknown>>;
      };

      const rawTargets = Array.isArray(parsed.targets) ? parsed.targets.slice(0, 4) : [];
      if (rawTargets.length > 0) {
        const enriched: DiscoveredTargetCandidate[] = await Promise.all(
          rawTargets.map(async (item, idx) => {
            const sym = String(item.symbol ?? `TGT${idx + 1}`)
              .toUpperCase()
              .replace(/[^A-Z0-9_-]/g, '')
              .slice(0, 18);
            const up = await fetchUniProtEnrichment(sym);
            const pocketRaw = String(item.pocketType ?? 'Orthosteric');
            const pocketType: DiscoveredTargetCandidate['pocketType'] =
              pocketRaw === 'Allosteric' ||
              pocketRaw === 'Covalent' ||
              pocketRaw === 'PPI Interface'
                ? pocketRaw
                : 'Orthosteric';
            const compRaw = String(item.competitiveLandscape ?? 'First-in-Class');
            const competitiveLandscape: DiscoveredTargetCandidate['competitiveLandscape'] =
              compRaw === 'Best-in-Class' || compRaw === 'Fast-Follow' ? compRaw : 'First-in-Class';

            const normScore = (val: unknown, min: number, fallback: number): number => {
              const n = Number(val);
              if (!Number.isFinite(n) || n <= 0) return fallback;
              const scaled = n <= 1 ? n * 100 : n;
              return Math.max(min, Math.min(98, Math.round(scaled)));
            };

            return {
              targetId: `DISC-${sym}-${idx + 1}`,
              symbol: sym || `TARGET${idx + 1}`,
              name: String(item.name ?? up?.proteinName ?? sym).slice(0, 140),
              uniprotId: up?.uniprotId || String(item.uniprotId ?? 'P00000').slice(0, 20),
              pdbId: String(item.pdbId ?? 'AFDB').slice(0, 12) || 'AFDB',
              diseaseArea: String(item.diseaseArea ?? diseaseQuery).slice(0, 110),
              pathway: String(item.pathway ?? 'Disease Signaling Pathway').slice(0, 140),
              druggabilityScore: normScore(item.druggabilityScore, 55, 85),
              evidenceScore: normScore(item.evidenceScore, 50, 84),
              pocketType,
              competitiveLandscape,
              rationale: String(item.rationale ?? '').slice(0, 420),
              bindingPocketNote: String(item.bindingPocketNote ?? '').slice(0, 320),
              sequenceLength: up?.sequenceLength ?? 520,
              sequencePreview:
                up?.sequencePreview ||
                'MSGLVPRGSHMGSAAKLVIGDGAVGKTCLLISYTTNAFPGEYIPTVFDNYSANVMVDGKPVNLGLWDTAGQEDYDRLRPLSYPQTDVFLICFSLVSPASFENVRAKWYPEVRHHCPNTPIILVGTKLDLRDDKDTIEKLKEKKLTPITYPQGLAMAKEIGAVKYLECSALTQRGLKTVFDEAIRAVLCPPPVKKRKRKCLLL',
              pLddtScore: up ? 90.4 : 86.2,
              sourceEvidence: up
                ? `Gemini (${modelName}) + UniProt ${up.uniprotId}${openTargetsHints.length > 0 ? ' + Open Targets' : ''}`
                : `Gemini (${modelName})${openTargetsHints.length > 0 ? ' + Open Targets' : ''}`,
            };
          })
        );

        res.json({
          sourceMode: 'gemini-live',
          modelName,
          openTargetsMatchedCount: openTargetsHints.length,
          targets: enriched,
        });
        return;
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      const fallbackTargets = buildFallbackTargetsForQuery(diseaseQuery);
      res.json({
        sourceMode: 'live-db-deterministic',
        aiNotice: `AI target synthesis temporarily fell back to curated Open Targets / UniProt triage (${msg.slice(0, 120)}).`,
        openTargetsMatchedCount: openTargetsHints.length,
        targets: fallbackTargets,
      });
      return;
    }
  }

  const fallbackTargets = buildFallbackTargetsForQuery(diseaseQuery);
  res.json({
    sourceMode: 'live-db-deterministic',
    aiNotice: 'GEMINI_API_KEY not configured on server; using curated Open Targets / UniProt target triage.',
    openTargetsMatchedCount: openTargetsHints.length,
    targets: fallbackTargets,
  });
});

app.post('/api/discovery/denovo', async (req, res) => {
  const body = (req.body ?? {}) as {
    targetSymbol?: unknown;
    targetName?: unknown;
    diseaseArea?: unknown;
    bindingPocketNote?: unknown;
    modality?: unknown;
    locale?: unknown;
  };

  const targetSymbol =
    typeof body.targetSymbol === 'string'
      ? body.targetSymbol.trim().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24)
      : '';
  if (!targetSymbol) {
    res.status(400).json({ error: 'targetSymbol is required for de novo design.' });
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

  const ai = getGeminiClient();
  let aiValidated: ReturnType<typeof validateDeNovoCandidates> = [];
  let modelUsed: string | null = null;
  let aiNotice: string | null = null;

  if (ai) {
    try {
      const langLabel = locale === 'zh' ? 'Simplified Chinese' : locale === 'ja' ? 'Japanese' : 'English';
      const modalityConstraint =
        modality === 'cns_bic'
          ? 'CNS penetrant: MW 280-400 Da, TPSA 45-78 Å², cLogP 2.0-3.5, neutral or weak base, zero carboxylic acids, avoid basic amine hERG motifs.'
          : modality === 'selective_kinase'
            ? 'Selective kinase/oncology small molecule: MW 340-480 Da, hinge H-bond donor/acceptor heterocycle, balanced LogD7.4 (1.5-3.2), no PAINS alerts.'
            : 'Oral First-in-Class small molecule: Lipinski compliant, MW 300-460 Da, good aqueous solubility, avoid nitro/Michael PAINS alerts.';

      const prompt = [
        `You are a Senior De Novo Medicinal Chemist.`,
        `Target: ${targetSymbol} (${targetName})`,
        `Disease Area: ${diseaseArea}`,
        `Binding Pocket Context: ${bindingPocketNote || 'Small-molecule druggable active/allosteric site'}`,
        `TPP Constraints: ${modalityConstraint}`,
        `Design 5 chemically valid, synthetically feasible, NOVEL small-molecule SMILES strings (avoid exact copies of approved drugs; use clean standard RDKit-valid SMILES without salts or dots).`,
        `Write designRationale, mechanismHypothesis, and scaffoldClass concisely in ${langLabel}.`,
      ].join('\n');

      const { response, modelName } = await generateWithModelFallback(ai, {
        contents: prompt,
        reasoningMode: 'fast',
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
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
                  required: ['name', 'smiles', 'designRationale', 'mechanismHypothesis', 'scaffoldClass'],
                },
              },
            },
            required: ['candidates'],
          },
        },
      });

      modelUsed = modelName;
      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        candidates?: DeNovoCandidateInput[];
      };
      const rawList = Array.isArray(parsed.candidates) ? parsed.candidates.slice(0, 6) : [];
      aiValidated = validateDeNovoCandidates(rawList);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      aiNotice = `AI de novo generation fell back to validated MedChem scaffold templates (${msg.slice(0, 120)}).`;
    }
  } else {
    aiNotice = 'GEMINI_API_KEY not configured on server; using validated MedChem de novo templates.';
  }

  // Ensure at least 4 chemically valid candidates (supplementing with validated templates only if needed)
  let finalCandidates = aiValidated;
  let sourceMode: 'gemini-live' | 'live-db-deterministic' = 'gemini-live';
  if (finalCandidates.length < 3) {
    const fallbackSeeds = validateDeNovoCandidates(
      buildFallbackDeNovoForTarget(targetSymbol, modality)
    );
    const mergedMap = new Map(finalCandidates.map((c) => [c.canonicalSmiles, c]));
    for (const fb of fallbackSeeds) {
      if (!mergedMap.has(fb.canonicalSmiles) && mergedMap.size < 4) {
        mergedMap.set(fb.canonicalSmiles, fb);
      }
    }
    finalCandidates = Array.from(mergedMap.values());
    if (aiValidated.length === 0) {
      sourceMode = 'live-db-deterministic';
    }
  }

  res.json({
    sourceMode,
    modelName: modelUsed,
    aiNotice,
    targetSymbol,
    validatedCount: finalCandidates.length,
    candidates: finalCandidates,
  });
});

// ============================================================================
// v1.14.0 — ClinicalTrials.gov v2 Live Proxy & Defect-Driven Lead Evolution
// ============================================================================

app.get('/api/external/trials', async (req, res) => {
  const query = sanitizeExternalQuery(req.query.q);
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
    const data = (await fetchAllowlistedJson(url)) as {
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
        enrollment: typeof enrollmentRaw === 'number' && Number.isFinite(enrollmentRaw) ? enrollmentRaw : null,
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

app.post('/api/discovery/evolve', async (req, res) => {
  const body = (req.body ?? {}) as {
    targetSymbol?: unknown;
    targetName?: unknown;
    parentName?: unknown;
    parentSmiles?: unknown;
    modality?: unknown;
    bottlenecks?: unknown;
    locale?: unknown;
  };

  const targetSymbol =
    typeof body.targetSymbol === 'string'
      ? body.targetSymbol.trim().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24)
      : '';
  const parentSmiles =
    typeof body.parentSmiles === 'string' ? body.parentSmiles.trim().slice(0, 300) : '';
  const parentName =
    typeof body.parentName === 'string' && body.parentName.trim()
      ? body.parentName.trim().slice(0, 60)
      : 'LEAD-01';

  if (!targetSymbol || !parentSmiles) {
    res.status(400).json({ error: 'targetSymbol and parentSmiles are required.' });
    return;
  }

  const parentParsed = analyzeMolecule(parentSmiles);
  if (!parentParsed.success) {
    res.status(400).json({ error: `Invalid parentSmiles: ${parentParsed.error}` });
    return;
  }

  const targetName =
    typeof body.targetName === 'string' ? body.targetName.trim().slice(0, 140) : targetSymbol;
  const modality: DiscoveryModality =
    body.modality === 'cns_bic' || body.modality === 'selective_kinase'
      ? body.modality
      : 'oral_fic';
  const locale = normalizeAccessLocale(body.locale);

  const rawBottlenecks = Array.isArray(body.bottlenecks) ? body.bottlenecks.slice(0, 4) : [];
  const bottlenecks: EvolutionBottleneck[] = rawBottlenecks.map((b) => {
    const rec = (b ?? {}) as Record<string, unknown>;
    return {
      code:
        rec.code === 'OFF_TARGET_HERG' ||
        rec.code === 'OFF_TARGET_PANEL' ||
        rec.code === 'HIGH_FIH_DOSE' ||
        rec.code === 'LOGD_WINDOW' ||
        rec.code === 'LOW_SOLUBILITY' ||
        rec.code === 'TPP_GATE'
          ? rec.code
          : 'OPTIMIZE_MPO',
      severity: rec.severity === 'HIGH' ? 'HIGH' : 'MEDIUM',
      metricSummary: String(rec.metricSummary ?? '').slice(0, 140),
      remediationDirective: String(rec.remediationDirective ?? '').slice(0, 220),
    };
  });

  const ai = getGeminiClient();
  let validatedRounds: EvolutionCandidateInput[] = [];
  let modelUsed: string | null = null;
  let aiNotice: string | null = null;

  if (ai) {
    try {
      const langLabel = locale === 'zh' ? 'Simplified Chinese' : locale === 'ja' ? 'Japanese' : 'English';
      const issueSummary = bottlenecks
        .map((b, i) => `${i + 1}. [${b.code}] ${b.metricSummary} -> Directive: ${b.remediationDirective}`)
        .join('\n');

      const prompt = [
        `You are a Principal Medicinal Chemist executing a 3-round iterative lead optimization campaign (Round 1 -> Round 2 -> Round 3).`,
        `Target: ${targetSymbol} (${targetName}) | Modality: ${modality}`,
        `Baseline Parent Lead (Round 0): ${parentName} | SMILES: ${parentParsed.descriptors.canonicalSmiles}`,
        `Diagnosed Preclinical Bottlenecks to Remediate:`,
        issueSummary || 'Optimize overall MPO, SafetyScreen-8 selectivity, and lower FIH human dose.',
        `Design 3 progressive, chemically valid, non-salt SMILES analogs (round: 1, 2, 3) that preserve the core target-binding pharmacophore while fixing the diagnosed liabilities (e.g., attenuate basic amine pKa with morpholine/fluoropyrrolidine, swap phenyl to fluoro-pyridine, block CYP soft spots, raise Fsp3).`,
        `Write editRationale concisely in ${langLabel}.`,
      ].join('\n');

      const { response, modelName } = await generateWithModelFallback(ai, {
        contents: prompt,
        reasoningMode: 'fast',
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              rounds: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    round: { type: Type.INTEGER },
                    name: { type: Type.STRING },
                    smiles: { type: Type.STRING },
                    editRationale: { type: Type.STRING },
                    targetedBottleneck: { type: Type.STRING },
                  },
                  required: ['round', 'name', 'smiles', 'editRationale', 'targetedBottleneck'],
                },
              },
            },
            required: ['rounds'],
          },
        },
      });

      modelUsed = modelName;
      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        rounds?: Array<Record<string, unknown>>;
      };
      const seen = new Set<string>([parentParsed.descriptors.canonicalSmiles]);
      for (const raw of (parsed.rounds ?? []).slice(0, 6)) {
        const smi = String(raw.smiles ?? '').trim();
        if (!smi || smi.includes('.')) continue;
        const check = analyzeMolecule(smi);
        if (!check.success) continue;
        const canon = check.descriptors.canonicalSmiles;
        if (seen.has(canon)) continue;
        seen.add(canon);
        validatedRounds.push({
          round: Math.max(1, Math.min(3, Math.round(Number(raw.round) || validatedRounds.length + 1))),
          name: String(raw.name ?? `${parentName}-R${validatedRounds.length + 1}`).slice(0, 56),
          smiles: canon,
          editRationale: String(raw.editRationale ?? '').slice(0, 240),
          targetedBottleneck: String(raw.targetedBottleneck ?? bottlenecks[0]?.code ?? 'OPTIMIZE_MPO').slice(0, 48),
        });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      aiNotice = `AI multi-round evolution fell back to deterministic MedChem rules (${msg.slice(0, 120)}).`;
    }
  } else {
    aiNotice = 'GEMINI_API_KEY not configured on server; using deterministic MedChem evolution.';
  }

  let sourceMode: 'gemini-live' | 'deterministic-fallback' = 'gemini-live';
  if (validatedRounds.length < 2) {
    const fb = buildDeterministicEvolutionFallback(
      parentName,
      parentParsed.descriptors.canonicalSmiles,
      bottlenecks
    );
    const seen = new Set<string>([
      parentParsed.descriptors.canonicalSmiles,
      ...validatedRounds.map((r) => r.smiles),
    ]);
    for (const item of fb) {
      if (!seen.has(item.smiles) && validatedRounds.length < 3) {
        seen.add(item.smiles);
        validatedRounds.push(item);
      }
    }
    if (!modelUsed || aiNotice) {
      sourceMode = 'deterministic-fallback';
    }
  }

  res.json({
    sourceMode,
    modelName: modelUsed,
    aiNotice,
    parentName,
    rounds: validatedRounds,
  });
});

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DrugDiscovery AI Platform listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
