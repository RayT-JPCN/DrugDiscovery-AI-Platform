import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';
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
import type { CandidateInputItem, GeminiResearchReport } from './src/scientific/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '512kb' }));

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
  }
) {
  let lastError: unknown = null;
  for (const modelName of GEMINI_MODEL_CHAIN) {
    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents: params.contents,
        config: params.config,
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

// 3. Batch Scientific ML Prediction & Candidate Prioritization API
app.post('/api/predictions/run', (req, res) => {
  const body = req.body as {
    targetId?: unknown;
    candidates?: unknown;
  };

  if (typeof body?.targetId !== 'string') {
    res.status(400).json({ error: '缺少有效的 targetId 参数' });
    return;
  }
  const target = PROTEIN_TARGETS.find((t) => t.targetId === body.targetId);
  if (!target) {
    res.status(404).json({ error: `未找到蛋白靶点: ${body.targetId}` });
    return;
  }

  if (!Array.isArray(body.candidates) || body.candidates.length === 0) {
    res.status(400).json({ error: '请至少提供一个候选分子' });
    return;
  }
  if (body.candidates.length > 20) {
    res.status(400).json({ error: '单次批量预测最多支持 20 个候选分子' });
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
    researchGoal?: unknown;
    candidates?: unknown;
    locale?: unknown;
  };
  const locale = normalizeLocale(body.locale);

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
  const target = PROTEIN_TARGETS.find((t) => t.targetId === body.targetId);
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
    target: {
      symbol: target.symbol,
      name: target.name,
      uniprotId: target.uniprotId,
      pdbId: target.pdbId,
      bindingPocketNote: target.bindingPocketNote,
    },
    researchGoal,
    candidates: evaluations.map((e) => ({
      rank: e.rank,
      name: e.name,
      smiles: e.smiles,
      mw: e.descriptors.molecularWeight,
      logP: e.descriptors.logP,
      tpsa: e.descriptors.tpsa,
      hbd: e.descriptors.hBondDonors,
      hba: e.descriptors.hBondAcceptors,
      lipinskiViolations: e.descriptors.lipinski.violations,
      qed: e.descriptors.qedEstimate,
      esolLogS: e.esol.logS,
      esolClass: e.esol.solubilityClass,
      esolUncertainty: e.esol.uncertainty,
      applicabilityDomain: e.esol.applicabilityDomain,
      tox21OverallRisk: e.tox21.overallRiskScore,
      tox21Level: e.tox21.overallRiskLevel,
      structuralAlerts: e.tox21.structuralAlerts,
      giAbsorption: e.admet.giAbsorption,
      bbbPermeant: e.admet.bbbPermeant,
      compositeScore: e.compositeScore,
      priorityTier: e.priorityTier,
    })),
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
        '请严格基于以下确定性分子计算引擎输出与 Scientific RAG 文献证据，以简体中文撰写结构化药物研发分析报告：',
      systemInstruction:
        '你是 DrugDiscovery AI Platform 的 Scientific Evaluation & Report Agent。要求：1) 所有数据、分子量、LogS、毒性概率和文献编号必须严格来自输入 JSON，绝不编造 PMID 或实验数据；2) 明确区分“计算预测”与“实验验证”，绝不宣称分子描述符或计算模型证明了真实临床疗效；3) 重点分析模型适用域 (Applicability Domain)、预测不确定性、共价/毒性警示结构及下一步湿实验建议；4) 所有文本字段均使用简洁专业的简体中文输出 JSON。',
    },
    ja: {
      contentsPrefix:
        '以下の決定論的分子計算エンジン出力および Scientific RAG 文献エビデンスのみに基づき、自然で専門的な日本語で構造化創薬研究レポートを作成してください：',
      systemInstruction:
        'あなたは DrugDiscovery AI Platform の Scientific Evaluation & Report Agent です。規則：1) すべての数値（分子量・LogS・毒性確率）および文献 ID は入力 JSON に厳密に準拠し、PMID や実験データを捏造しないこと；2) 「計算予測」と「実験検証」を明確に区別し、臨床的有効性を断定しないこと；3) モデル適用領域 (Applicability Domain)、予測不確実性、共有結合／毒性アラート構造、および次段階のウェット実験提案を重視すること；4) JSON 内のすべての文章フィールドを簡潔で専門的な日本語で出力すること。',
    },
    en: {
      contentsPrefix:
        'Write a structured computational drug discovery research report in concise, publication-grade English strictly grounded in the deterministic cheminformatics outputs and Scientific RAG evidence below:',
      systemInstruction:
        'You are the Scientific Evaluation & Report Agent of DrugDiscovery AI Platform. Rules: 1) Every metric (MW, LogS, toxicity probability) and document ID must come strictly from the input JSON—never fabricate PMIDs or wet-lab results; 2) Explicitly distinguish computational predictions from experimental validation and never claim clinical efficacy; 3) Highlight Applicability Domain, uncertainty bounds, reactive/covalent alerts, and concrete next-step wet-lab assays; 4) Write every narrative field in concise, rigorous scientific English JSON.',
    },
  };

  try {
    const { response, modelName } = await generateWithModelFallback(ai, {
      contents: `${promptByLocale[locale].contentsPrefix}\n\n${JSON.stringify(compactContext, null, 2)}`,
      config: {
        systemInstruction: promptByLocale[locale].systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            executiveSummary: { type: Type.STRING },
            keyFindings: { type: Type.ARRAY, items: { type: Type.STRING } },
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
  const target = PROTEIN_TARGETS.find((t) => t.targetId === targetId);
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
      return {
        rank: e.rank,
        name: e.name,
        mw: e.descriptors.molecularWeight,
        logP: e.descriptors.logP,
        tpsa: e.descriptors.tpsa,
        lipinskiViolations: e.descriptors.lipinski.violations,
        esolLogS: e.esol.logS,
        esolUncertainty: e.esol.uncertainty,
        applicabilityDomain: e.esol.applicabilityDomain,
        tox21Risk: e.tox21.overallRiskScore,
        tox21Alerts: e.tox21.structuralAlerts,
        dockingAffinityKcal: dock.bestAffinityKcalMol,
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
