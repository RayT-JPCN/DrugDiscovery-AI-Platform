import { analyzeMolecule } from './smiles';
import { evaluateAndRankCandidates } from './predictions';
import { runMolecularDocking } from './docking';
import type {
  CandidateEvaluation,
  CandidateInputItem,
  GeminiResearchReport,
  ProteinTarget,
  ResearchDocument,
} from './types';
import type { ChatTurn } from './historyService';
import type { WetLabMeasurement } from './dmtaEngine';
import type { MpoProfileId } from './medicinalChemistry';

// ============================================================================
// 1. Lead Optimization / Medicinal Chemistry R-Group Modification Simulator
// ============================================================================

export type RGroupTransformId =
  | 'fluorination'
  | 'hydroxylation'
  | 'methylation'
  | 'methoxylation'
  | 'trifluoromethyl'
  | 'solubilizing-amide'
  | 'cl-to-f-bioisostere'
  | 'acid-to-amide';

export interface LeadOptimizationAnalog {
  id: string;
  transformId: RGroupTransformId;
  name: string;
  smiles: string;
  deltaMw: number;
  deltaLogP: number;
  deltaLogS: number;
  deltaQed: number;
  deltaToxRisk: number;
  deltaDockingKcal: number;
  mw: number;
  logP: number;
  logS: number;
  qed: number;
  toxRisk: number;
  dockingKcal: number;
  compositeScore: number;
  lipinskiViolations: number;
  improvedMetrics: number;
}

export interface LeadOptimizationResult {
  parentName: string;
  parentSmiles: string;
  parentMw: number;
  parentLogP: number;
  parentLogS: number;
  parentQed: number;
  parentToxRisk: number;
  parentDockingKcal: number;
  parentCompositeScore: number;
  targetSymbol: string;
  analogs: LeadOptimizationAnalog[];
}

function appendSubstituentToSmiles(parentSmiles: string, substituent: string): string | null {
  const s = parentSmiles.trim();
  if (!s) return null;

  // Prefer attaching to an unsubstituted aromatic carbon `c` inside a ring (e.g. `c1ccccc1` -> `c1cc(F)ccc1`)
  const aromaticIdx = s.search(/c(?=[c1-9])/);
  if (aromaticIdx >= 0) {
    const candidate = `${s.slice(0, aromaticIdx + 1)}(${substituent})${s.slice(aromaticIdx + 1)}`;
    if (analyzeMolecule(candidate).success) return candidate;
  }

  // Fallback: attach to a non-terminal aliphatic carbon `C` followed by `C` or `1`
  const aliphIdx = s.search(/C(?=[C1-9])/);
  if (aliphIdx >= 0) {
    const candidate = `${s.slice(0, aliphIdx + 1)}(${substituent})${s.slice(aliphIdx + 1)}`;
    if (analyzeMolecule(candidate).success) return candidate;
  }

  // Terminal C fallback
  if (s.endsWith('C')) {
    const candidate = `${s}${substituent}`;
    if (analyzeMolecule(candidate).success) return candidate;
  }

  return null;
}

function buildTransformCandidates(
  parentSmiles: string,
  parentName: string
): Array<{ transformId: RGroupTransformId; suffix: string; smiles: string }> {
  const raw: Array<{ transformId: RGroupTransformId; suffix: string; smiles: string | null }> = [
    {
      transformId: 'fluorination',
      suffix: 'Fluoro (-F)',
      smiles: appendSubstituentToSmiles(parentSmiles, 'F'),
    },
    {
      transformId: 'hydroxylation',
      suffix: 'Hydroxy (-OH)',
      smiles: appendSubstituentToSmiles(parentSmiles, 'O'),
    },
    {
      transformId: 'methylation',
      suffix: 'Magic Methyl (-CH3)',
      smiles: appendSubstituentToSmiles(parentSmiles, 'C'),
    },
    {
      transformId: 'methoxylation',
      suffix: 'Methoxy (-OCH3)',
      smiles: appendSubstituentToSmiles(parentSmiles, 'OC'),
    },
    {
      transformId: 'trifluoromethyl',
      suffix: 'Trifluoromethyl (-CF3)',
      smiles: appendSubstituentToSmiles(parentSmiles, 'C(F)(F)F'),
    },
    {
      transformId: 'solubilizing-amide',
      suffix: 'Carboxamide (-CONH2)',
      smiles: appendSubstituentToSmiles(parentSmiles, 'C(=O)N'),
    },
  ];

  // Bioisostere Chlorine -> Fluorine swap if parent contains Cl
  if (parentSmiles.includes('Cl')) {
    const swapped = parentSmiles.replace('Cl', 'F');
    if (analyzeMolecule(swapped).success) {
      raw.push({
        transformId: 'cl-to-f-bioisostere',
        suffix: 'Cl→F Bioisostere',
        smiles: swapped,
      });
    }
  }

  // Carboxylic acid -> primary amide bioisostere if parent contains C(=O)O
  if (parentSmiles.includes('C(=O)O') && !parentSmiles.includes('C(=O)OC')) {
    const swapped = parentSmiles.replace('C(=O)O', 'C(=O)N');
    if (analyzeMolecule(swapped).success) {
      raw.push({
        transformId: 'acid-to-amide',
        suffix: 'Acid→Amide (-CONH2)',
        smiles: swapped,
      });
    }
  }

  const seen = new Set<string>([parentSmiles]);
  const valid: Array<{ transformId: RGroupTransformId; suffix: string; smiles: string }> = [];
  for (const item of raw) {
    if (!item.smiles) continue;
    const check = analyzeMolecule(item.smiles, { name: `${parentName} [${item.suffix}]` });
    if (!check.success) continue;
    const canon = check.descriptors.canonicalSmiles;
    if (seen.has(canon)) continue;
    seen.add(canon);
    valid.push({
      transformId: item.transformId,
      suffix: item.suffix,
      smiles: canon,
    });
  }
  return valid;
}

export function generateLeadOptimizationAnalogs(
  parentSmiles: string,
  parentName: string,
  target: ProteinTarget,
  corpus: ResearchDocument[] = []
): LeadOptimizationResult | null {
  const parentCheck = analyzeMolecule(parentSmiles, { name: parentName });
  if (!parentCheck.success) return null;

  const cleanParentSmiles = parentCheck.descriptors.canonicalSmiles;
  const transformItems = buildTransformCandidates(cleanParentSmiles, parentName);

  const batchInput: CandidateInputItem[] = [
    { id: 'PARENT', name: parentName, smiles: cleanParentSmiles },
    ...transformItems.map((item, idx) => ({
      id: `ANALOG-${idx + 1}`,
      name: `${parentName} · ${item.suffix}`,
      smiles: item.smiles,
    })),
  ];

  const { evaluations } = evaluateAndRankCandidates(batchInput, target, corpus);
  const parentEval = evaluations.find((e) => e.moleculeId === 'PARENT');
  if (!parentEval) return null;
  const parentDock = runMolecularDocking(parentEval, target);

  const analogs: LeadOptimizationAnalog[] = transformItems
    .map((item, idx) => {
      const ev = evaluations.find((e) => e.moleculeId === `ANALOG-${idx + 1}`);
      if (!ev) return null;
      const dock = runMolecularDocking(ev, target);
      const deltaMw = Number(
        (ev.descriptors.molecularWeight - parentEval.descriptors.molecularWeight).toFixed(2)
      );
      const deltaLogP = Number(
        (ev.descriptors.logP - parentEval.descriptors.logP).toFixed(2)
      );
      const deltaLogS = Number((ev.esol.logS - parentEval.esol.logS).toFixed(2));
      const deltaQed = Number(
        (ev.descriptors.qedEstimate - parentEval.descriptors.qedEstimate).toFixed(3)
      );
      const deltaToxRisk = Number(
        (ev.tox21.overallRiskScore - parentEval.tox21.overallRiskScore).toFixed(3)
      );
      const deltaDockingKcal = Number(
        (dock.bestAffinityKcalMol - parentDock.bestAffinityKcalMol).toFixed(2)
      );

      let improvedMetrics = 0;
      if (deltaLogS > 0.05) improvedMetrics += 1;
      if (deltaQed > 0.005) improvedMetrics += 1;
      if (deltaToxRisk < -0.005) improvedMetrics += 1;
      if (deltaDockingKcal < -0.05) improvedMetrics += 1;

      return {
        id: `OPT-${item.transformId}`,
        transformId: item.transformId,
        name: `${parentName} [${item.suffix}]`,
        smiles: ev.smiles,
        deltaMw,
        deltaLogP,
        deltaLogS,
        deltaQed,
        deltaToxRisk,
        deltaDockingKcal,
        mw: ev.descriptors.molecularWeight,
        logP: ev.descriptors.logP,
        logS: ev.esol.logS,
        qed: ev.descriptors.qedEstimate,
        toxRisk: ev.tox21.overallRiskScore,
        dockingKcal: dock.bestAffinityKcalMol,
        compositeScore: ev.compositeScore,
        lipinskiViolations: ev.descriptors.lipinski.violations,
        improvedMetrics,
      };
    })
    .filter((a): a is LeadOptimizationAnalog => a !== null)
    .sort((a, b) => b.compositeScore - a.compositeScore);

  return {
    parentName,
    parentSmiles: cleanParentSmiles,
    parentMw: parentEval.descriptors.molecularWeight,
    parentLogP: parentEval.descriptors.logP,
    parentLogS: parentEval.esol.logS,
    parentQed: parentEval.descriptors.qedEstimate,
    parentToxRisk: parentEval.tox21.overallRiskScore,
    parentDockingKcal: parentDock.bestAffinityKcalMol,
    parentCompositeScore: parentEval.compositeScore,
    targetSymbol: target.symbol,
    analogs,
  };
}

// ============================================================================
// 2. Multi-Target Cross-Selectivity Matrix (Selectivity Heatmap & ΔΔG)
// ============================================================================

export type SelectivityStatus = '高选择性' | '选择性均衡' | '脱靶警示';

export interface SelectivityCell {
  targetId: string;
  targetSymbol: string;
  affinityKcalMol: number;
  estimatedKiNm: number;
  ligandEfficiency: number;
  isPrimaryTarget: boolean;
}

export interface SelectivityMatrixRow {
  moleculeId: string;
  name: string;
  rank: number;
  primaryAffinityKcalMol: number;
  bestOffTargetSymbol: string;
  bestOffTargetAffinityKcalMol: number;
  /** primaryAffinity - bestOffTargetAffinity; negative = stronger binding on primary target */
  selectivityDeltaDeltaG: number;
  selectivityStatus: SelectivityStatus;
  cells: SelectivityCell[];
}

export interface MultiTargetSelectivityMatrix {
  primaryTargetId: string;
  primaryTargetSymbol: string;
  targets: Array<{ targetId: string; symbol: string; name: string }>;
  rows: SelectivityMatrixRow[];
}

export function computeMultiTargetSelectivity(
  evaluations: CandidateEvaluation[],
  targets: ProteinTarget[],
  primaryTargetId: string
): MultiTargetSelectivityMatrix {
  const uniqueTargets: ProteinTarget[] = [];
  const seenIds = new Set<string>();
  for (const t of targets) {
    if (!seenIds.has(t.targetId)) {
      seenIds.add(t.targetId);
      uniqueTargets.push(t);
    }
  }

  // Ensure primary target appears first in columns
  uniqueTargets.sort((a, b) => {
    if (a.targetId === primaryTargetId) return -1;
    if (b.targetId === primaryTargetId) return 1;
    return 0;
  });

  const primaryTarget =
    uniqueTargets.find((t) => t.targetId === primaryTargetId) ?? uniqueTargets[0];

  const rows: SelectivityMatrixRow[] = evaluations.map((ev) => {
    const cells: SelectivityCell[] = uniqueTargets.map((target) => {
      const dock = runMolecularDocking(ev, target);
      return {
        targetId: target.targetId,
        targetSymbol: target.symbol,
        affinityKcalMol: dock.bestAffinityKcalMol,
        estimatedKiNm: dock.estimatedKiNm,
        ligandEfficiency: dock.ligandEfficiency,
        isPrimaryTarget: target.targetId === primaryTarget?.targetId,
      };
    });

    const primaryCell = cells.find((c) => c.isPrimaryTarget) ?? cells[0];
    const offTargets = cells.filter((c) => !c.isPrimaryTarget);
    // Most negative kcal/mol is strongest off-target binding
    const strongestOffTarget =
      offTargets.length > 0
        ? offTargets.reduce((best, cur) =>
            cur.affinityKcalMol < best.affinityKcalMol ? cur : best
          )
        : primaryCell;

    const deltaDeltaG = Number(
      ((primaryCell?.affinityKcalMol ?? 0) - (strongestOffTarget?.affinityKcalMol ?? 0)).toFixed(2)
    );

    const selectivityStatus: SelectivityStatus =
      deltaDeltaG <= -0.35
        ? '高选择性'
        : deltaDeltaG <= 0.25
          ? '选择性均衡'
          : '脱靶警示';

    return {
      moleculeId: ev.moleculeId,
      name: ev.name,
      rank: ev.rank,
      primaryAffinityKcalMol: primaryCell?.affinityKcalMol ?? 0,
      bestOffTargetSymbol: strongestOffTarget?.targetSymbol ?? '—',
      bestOffTargetAffinityKcalMol: strongestOffTarget?.affinityKcalMol ?? 0,
      selectivityDeltaDeltaG: deltaDeltaG,
      selectivityStatus,
      cells,
    };
  });

  return {
    primaryTargetId: primaryTarget?.targetId ?? primaryTargetId,
    primaryTargetSymbol: primaryTarget?.symbol ?? '',
    targets: uniqueTargets.map((t) => ({
      targetId: t.targetId,
      symbol: t.symbol,
      name: t.name,
    })),
    rows,
  };
}

// ============================================================================
// 3. Standardized Research Project Bundle (.json) Export & Validated Import
// ============================================================================

export const RESEARCH_BUNDLE_SCHEMA_VERSION = '1.4.0';
const MAX_BUNDLE_BYTES = 512_000;

export interface ResearchProjectBundle {
  schemaVersion: string;
  platform: string;
  exportedAt: string;
  researchId: string;
  locale: 'zh' | 'ja' | 'en';
  target: ProteinTarget;
  researchGoal: string;
  candidates: CandidateInputItem[];
  aiReport: GeminiResearchReport | null;
  chatTurns: ChatTurn[];
  wetLabMeasurements?: WetLabMeasurement[];
  mpoProfileId?: MpoProfileId;
}

export function serializeResearchBundle(params: {
  researchId: string;
  locale: 'zh' | 'ja' | 'en';
  target: ProteinTarget;
  researchGoal: string;
  candidates: CandidateInputItem[];
  aiReport: GeminiResearchReport | null;
  chatTurns: ChatTurn[];
  wetLabMeasurements?: WetLabMeasurement[];
  mpoProfileId?: MpoProfileId;
}): string {
  const bundle: ResearchProjectBundle = {
    schemaVersion: RESEARCH_BUNDLE_SCHEMA_VERSION,
    platform: 'DrugDiscovery AI Platform (Wangcai Studio)',
    exportedAt: new Date().toISOString(),
    researchId: params.researchId,
    locale: params.locale,
    target: params.target,
    researchGoal: params.researchGoal,
    candidates: params.candidates.slice(0, 20),
    aiReport: params.aiReport ?? null,
    chatTurns: params.chatTurns.slice(-30),
    ...(params.wetLabMeasurements && params.wetLabMeasurements.length > 0
      ? { wetLabMeasurements: params.wetLabMeasurements.slice(0, 20) }
      : {}),
    ...(params.mpoProfileId ? { mpoProfileId: params.mpoProfileId } : {}),
  };
  return JSON.stringify(bundle, null, 2);
}

export type ParseBundleResult =
  | { ok: true; bundle: ResearchProjectBundle }
  | { ok: false; error: string };

export function parseResearchBundle(rawJson: string): ParseBundleResult {
  if (typeof rawJson !== 'string' || rawJson.trim().length === 0) {
    return { ok: false, error: 'Bundle file is empty.' };
  }
  if (rawJson.length > MAX_BUNDLE_BYTES) {
    return { ok: false, error: 'Bundle exceeds 512 KB safety limit.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'Invalid JSON syntax in project bundle.' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Project bundle must be a JSON object.' };
  }

  const obj = parsed as Record<string, unknown>;
  if (typeof obj.schemaVersion !== 'string' || !obj.schemaVersion.startsWith('1.')) {
    return { ok: false, error: 'Unsupported or missing schemaVersion field.' };
  }

  const rawTarget = obj.target as Record<string, unknown> | undefined;
  if (
    !rawTarget ||
    typeof rawTarget !== 'object' ||
    typeof rawTarget.targetId !== 'string' ||
    typeof rawTarget.symbol !== 'string' ||
    typeof rawTarget.name !== 'string' ||
    typeof rawTarget.uniprotId !== 'string'
  ) {
    return { ok: false, error: 'Missing valid protein target metadata in bundle.' };
  }

  const target: ProteinTarget = {
    targetId: rawTarget.targetId.trim().slice(0, 48),
    symbol: rawTarget.symbol.trim().slice(0, 32),
    name: rawTarget.name.trim().slice(0, 140),
    uniprotId: rawTarget.uniprotId.trim().slice(0, 24),
    pdbId: typeof rawTarget.pdbId === 'string' ? rawTarget.pdbId.trim().slice(0, 20) : 'AFDB',
    structureSource:
      rawTarget.structureSource === 'RCSB PDB (X-Ray)' ||
      rawTarget.structureSource === 'RCSB PDB (Cryo-EM)' ||
      rawTarget.structureSource === 'AlphaFold DB v4'
        ? rawTarget.structureSource
        : 'AlphaFold DB v4',
    resolutionAngstrom:
      typeof rawTarget.resolutionAngstrom === 'number' && Number.isFinite(rawTarget.resolutionAngstrom)
        ? rawTarget.resolutionAngstrom
        : null,
    pLddtScore:
      typeof rawTarget.pLddtScore === 'number' && Number.isFinite(rawTarget.pLddtScore)
        ? rawTarget.pLddtScore
        : 85.0,
    diseaseArea:
      typeof rawTarget.diseaseArea === 'string'
        ? rawTarget.diseaseArea.slice(0, 100)
        : 'Imported Research Target',
    pathway:
      typeof rawTarget.pathway === 'string'
        ? rawTarget.pathway.slice(0, 120)
        : 'Imported Pathway',
    bindingPocketNote:
      typeof rawTarget.bindingPocketNote === 'string'
        ? rawTarget.bindingPocketNote.slice(0, 360)
        : '',
    sequenceLength:
      typeof rawTarget.sequenceLength === 'number' && Number.isFinite(rawTarget.sequenceLength)
        ? Math.max(20, Math.min(20000, Math.round(rawTarget.sequenceLength)))
        : 400,
    sequencePreview:
      typeof rawTarget.sequencePreview === 'string'
        ? rawTarget.sequencePreview.replace(/[^A-Za-z]/g, '').slice(0, 400)
        : 'M'.repeat(40),
  };

  if (!Array.isArray(obj.candidates) || obj.candidates.length === 0) {
    return { ok: false, error: 'Bundle must contain at least one candidate molecule.' };
  }

  const validCandidates: CandidateInputItem[] = [];
  const seenSmiles = new Set<string>();
  for (let i = 0; i < Math.min(obj.candidates.length, 20); i++) {
    const c = obj.candidates[i] as Record<string, unknown>;
    if (!c || typeof c.smiles !== 'string' || c.smiles.trim().length === 0) continue;
    const check = analyzeMolecule(c.smiles.trim().slice(0, 500));
    if (!check.success) continue;
    const canon = check.descriptors.canonicalSmiles;
    if (seenSmiles.has(canon)) continue;
    seenSmiles.add(canon);
    validCandidates.push({
      id: typeof c.id === 'string' && c.id.trim() ? c.id.trim().slice(0, 40) : `IMP-${i + 1}`,
      name:
        typeof c.name === 'string' && c.name.trim()
          ? c.name.trim().slice(0, 80)
          : `Imported ${i + 1}`,
      smiles: canon,
    });
  }

  if (validCandidates.length === 0) {
    return { ok: false, error: 'No candidates in bundle passed SMILES validation.' };
  }

  let aiReport: GeminiResearchReport | null = null;
  if (obj.aiReport && typeof obj.aiReport === 'object') {
    const r = obj.aiReport as Record<string, unknown>;
    if (typeof r.executiveSummary === 'string' && typeof r.generatedByModel === 'string') {
      aiReport = {
        generatedByModel: r.generatedByModel.slice(0, 60),
        generatedAt:
          typeof r.generatedAt === 'string' ? r.generatedAt.slice(0, 40) : new Date().toISOString(),
        reasoningMode: r.reasoningMode === 'deep' ? 'deep' : 'standard',
        executiveSummary: r.executiveSummary.slice(0, 3000),
        keyFindings: Array.isArray(r.keyFindings)
          ? r.keyFindings
              .filter((x): x is string => typeof x === 'string')
              .slice(0, 8)
              .map((s) => s.slice(0, 400))
          : [],
        reasoningTrace: Array.isArray(r.reasoningTrace)
          ? r.reasoningTrace
              .filter(
                (x): x is Record<string, unknown> =>
                  Boolean(x && typeof x === 'object' && typeof (x as Record<string, unknown>).stage === 'string')
              )
              .slice(0, 6)
              .map((x) => ({
                stage: String(x.stage).slice(0, 120),
                evidence: typeof x.evidence === 'string' ? x.evidence.slice(0, 600) : '',
                conclusion: typeof x.conclusion === 'string' ? x.conclusion.slice(0, 600) : '',
                confidencePct:
                  typeof x.confidencePct === 'number' && Number.isFinite(x.confidencePct)
                    ? Math.max(0, Math.min(100, Math.round(x.confidencePct)))
                    : 80,
              }))
          : undefined,
        redTeamCritique:
          r.redTeamCritique && typeof r.redTeamCritique === 'object'
            ? (() => {
                const rt = r.redTeamCritique as Record<string, unknown>;
                const gate =
                  rt.decisionGate === 'GO' ||
                  rt.decisionGate === 'CONDITIONAL_GO' ||
                  rt.decisionGate === 'NO_GO'
                    ? rt.decisionGate
                    : 'CONDITIONAL_GO';
                return {
                  decisionGate: gate,
                  counterArguments: Array.isArray(rt.counterArguments)
                    ? rt.counterArguments
                        .filter((x): x is string => typeof x === 'string')
                        .slice(0, 6)
                        .map((s) => s.slice(0, 400))
                    : [],
                  unresolvedRisks: Array.isArray(rt.unresolvedRisks)
                    ? rt.unresolvedRisks
                        .filter((x): x is string => typeof x === 'string')
                        .slice(0, 6)
                        .map((s) => s.slice(0, 400))
                    : [],
                  criticalAssayGate:
                    typeof rt.criticalAssayGate === 'string'
                      ? rt.criticalAssayGate.slice(0, 400)
                      : '',
                };
              })()
            : undefined,
        candidateRationales: Array.isArray(r.candidateRationales)
          ? r.candidateRationales
              .filter(
                (x): x is Record<string, unknown> =>
                  Boolean(x && typeof x === 'object' && typeof (x as Record<string, unknown>).moleculeName === 'string')
              )
              .slice(0, 10)
              .map((x) => ({
                moleculeName: String(x.moleculeName).slice(0, 80),
                assessment: typeof x.assessment === 'string' ? x.assessment.slice(0, 800) : '',
                caution: typeof x.caution === 'string' ? x.caution.slice(0, 800) : '',
              }))
          : [],
        uncertaintyAndDomainNote:
          typeof r.uncertaintyAndDomainNote === 'string'
            ? r.uncertaintyAndDomainNote.slice(0, 1600)
            : '',
        recommendedExperiments: Array.isArray(r.recommendedExperiments)
          ? r.recommendedExperiments
              .filter((x): x is string => typeof x === 'string')
              .slice(0, 8)
              .map((s) => s.slice(0, 400))
          : [],
        citedDocumentIds: Array.isArray(r.citedDocumentIds)
          ? r.citedDocumentIds.filter((x): x is string => typeof x === 'string').slice(0, 12)
          : [],
        scientificDisclaimer:
          typeof r.scientificDisclaimer === 'string' ? r.scientificDisclaimer.slice(0, 800) : '',
      };
    }
  }

  const chatTurns: ChatTurn[] = Array.isArray(obj.chatTurns)
    ? obj.chatTurns
        .slice(-30)
        .filter(
          (t): t is Record<string, unknown> =>
            Boolean(
              t &&
                typeof t === 'object' &&
                ((t as Record<string, unknown>).role === 'user' ||
                  (t as Record<string, unknown>).role === 'assistant') &&
                typeof (t as Record<string, unknown>).content === 'string'
            )
        )
        .map((t, idx) => ({
          id: typeof t.id === 'string' ? t.id.slice(0, 48) : `IMP-MSG-${idx + 1}`,
          runId:
            typeof obj.researchId === 'string'
              ? obj.researchId.slice(0, 40)
              : 'RES-IMPORTED',
          role: t.role as 'user' | 'assistant',
          content: String(t.content).slice(0, 3000),
          citedDocIds: Array.isArray(t.citedDocIds)
            ? t.citedDocIds.filter((x): x is string => typeof x === 'string').slice(0, 12)
            : [],
          modelName: typeof t.modelName === 'string' ? t.modelName.slice(0, 60) : 'imported',
          createdAtIso:
            typeof t.createdAtIso === 'string'
              ? t.createdAtIso.slice(0, 40)
              : new Date().toISOString(),
        }))
    : [];

  const wetLabMeasurements: WetLabMeasurement[] = Array.isArray(obj.wetLabMeasurements)
    ? obj.wetLabMeasurements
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

  const validMpoIds: MpoProfileId[] = [
    'oral_peripheral',
    'cns_penetrant',
    'covalent_kinase',
    'safety_first',
  ];
  const mpoProfileId = validMpoIds.includes(obj.mpoProfileId as MpoProfileId)
    ? (obj.mpoProfileId as MpoProfileId)
    : undefined;

  return {
    ok: true,
    bundle: {
      schemaVersion: obj.schemaVersion,
      platform: typeof obj.platform === 'string' ? obj.platform.slice(0, 80) : 'DrugDiscovery AI',
      exportedAt:
        typeof obj.exportedAt === 'string' ? obj.exportedAt.slice(0, 40) : new Date().toISOString(),
      researchId:
        typeof obj.researchId === 'string' && obj.researchId.trim()
          ? obj.researchId.trim().slice(0, 40)
          : `RES-IMP-${Date.now().toString(36).slice(-4).toUpperCase()}`,
      locale: obj.locale === 'ja' || obj.locale === 'en' ? obj.locale : 'zh',
      target,
      researchGoal:
        typeof obj.researchGoal === 'string' ? obj.researchGoal.slice(0, 500) : '',
      candidates: validCandidates,
      aiReport,
      chatTurns,
      ...(wetLabMeasurements.length > 0 ? { wetLabMeasurements } : {}),
      ...(mpoProfileId ? { mpoProfileId } : {}),
    },
  };
}
