import { evaluateBcsAndFormulation, type BcsClass } from './v115Engine';
import { evaluateAndRankCandidates } from './predictions';
import type { DryLabCandidateSummary, ExecutiveDryLabDossier } from './discoveryEngine';
import type { MultiRoundEvolutionResult } from './v114Engine';

export interface AdoptedEvolutionState {
  round: number;
  name: string;
  smiles: string;
}

export interface PipelinePromotionPayload {
  programName: string;
  targetSymbol: string;
  moleculeName: string;
  smiles: string;
  mpoScore: number;
  fihDoseMg: number;
  logD74: number;
  bcsClass: BcsClass;
  reviewNote: string;
  promotedRound: number; // 0 = baseline, 1..3 = evolved round
  isEvolved: boolean;
}

/**
 * Prevents transient Gemini timeout/error template fallbacks from poisoning the
 * deterministic seed replay cache. Only caches live Gemini outputs (or pure
 * deterministic offline pools when GEMINI_API_KEY is not configured).
 */
export function shouldCacheDeNovoSeedResult(params: {
  deterministicMode: boolean;
  sourceMode: 'gemini-live' | 'live-db-deterministic';
  fallbackCount: number;
  geminiConfigured: boolean;
}): boolean {
  if (!params.deterministicMode) return false;
  if (params.sourceMode === 'gemini-live' && params.fallbackCount === 0) {
    return true;
  }
  if (!params.geminiConfigured && params.fallbackCount >= 0) {
    return true;
  }
  return false;
}

/**
 * Resolves which molecule should be promoted to the Cloud R&D Pipeline from
 * Discovery Autopilot so evolved molecules (adopted round or winning bestSnapshot
 * R1–R3) are promoted directly with complete evolution lineage in reviewNote,
 * rather than accidentally recording the R0 baseline.
 */
export function resolvePipelinePromotionPayload(params: {
  dossier: ExecutiveDryLabDossier;
  inspectedSummary: DryLabCandidateSummary;
  diseaseQuery: string;
  evolution: MultiRoundEvolutionResult | null;
  adoptedEvolution?: AdoptedEvolutionState | null;
  forceBaseline?: boolean;
}): PipelinePromotionPayload {
  const {
    dossier,
    inspectedSummary,
    diseaseQuery,
    evolution,
    adoptedEvolution = null,
    forceBaseline = false,
  } = params;

  const programName = `${diseaseQuery.slice(0, 48) || dossier.target.diseaseArea} · ${dossier.target.symbol}`;

  // Determine if an evolved round should take priority over the R0 baseline
  let chosenRoundSnap = null;
  if (!forceBaseline && evolution) {
    if (adoptedEvolution && adoptedEvolution.round > 0) {
      chosenRoundSnap =
        evolution.rounds.find(
          (r) => r.round === adoptedEvolution.round && r.smiles === adoptedEvolution.smiles
        ) ??
        evolution.rounds.find((r) => r.smiles === adoptedEvolution.smiles) ??
        null;
    }
    if (!chosenRoundSnap && evolution.bestSnapshot.round > 0) {
      chosenRoundSnap = evolution.bestSnapshot;
    }
    // Even if R0 had slightly higher raw MPO, if user explicitly ran evolution and
    // we have valid R1-R3 rounds where inspectedSummary matches an evolved round, respect it
    if (!chosenRoundSnap) {
      const matchingInspected = evolution.rounds.find(
        (r) => r.round > 0 && r.smiles === inspectedSummary.evaluation.smiles
      );
      if (matchingInspected) {
        chosenRoundSnap = matchingInspected;
      }
    }
  }

  if (chosenRoundSnap && evolution) {
    const { evaluations } = evaluateAndRankCandidates(
      [
        {
          id: `PROMO-R${chosenRoundSnap.round}`,
          name: chosenRoundSnap.name,
          smiles: chosenRoundSnap.smiles,
        },
      ],
      dossier.target,
      []
    );
    const evalForBcs = evaluations[0] ?? inspectedSummary.evaluation;
    const bcs = evaluateBcsAndFormulation(evalForBcs, dossier.target);
    const r0 = evolution.rounds[0];
    const deltaMpo = r0 ? chosenRoundSnap.mpoScore - r0.mpoScore : evolution.mpoGain;
    const deltaSafety = r0
      ? chosenRoundSnap.offTargetCleanCount - r0.offTargetCleanCount
      : evolution.safetyGainCount;
    const fihDeltaPct =
      r0 && r0.fihDailyDoseMg > 0
        ? Math.round(((r0.fihDailyDoseMg - chosenRoundSnap.fihDailyDoseMg) / r0.fihDailyDoseMg) * 100)
        : evolution.fihDoseReductionPct;

    const mpoSign = deltaMpo >= 0 ? '+' : '';
    const safetySign = deltaSafety >= 0 ? '+' : '';
    const fihLabel = fihDeltaPct > 0 ? `FIH -${fihDeltaPct}%` : `FIH ${chosenRoundSnap.fihDailyDoseMg}mg`;

    const r0SmilesTag =
      r0?.smiles && r0.smiles.length <= 160 ? ` [R0_SMILES:${r0.smiles}]` : '';
    const baseReviewNote = `多轮先导进化 R${chosenRoundSnap.round}（基线 R0: ${evolution.parentName} → ΔMPO ${mpoSign}${deltaMpo.toFixed(1)}, ${fihLabel}, SafetyScreen-8 ${chosenRoundSnap.offTargetCleanCount}/${chosenRoundSnap.offTargetTotal} [${safetySign}${deltaSafety}], FTO ${chosenRoundSnap.ftoNoveltyPct}%）· ${chosenRoundSnap.editRationale.slice(0, 110)}`;
    const reviewNote = `${baseReviewNote.slice(0, 585 - r0SmilesTag.length)}${r0SmilesTag}`;

    return {
      programName,
      targetSymbol: dossier.target.symbol,
      moleculeName: `${chosenRoundSnap.name} [进化 R${chosenRoundSnap.round}]`,
      smiles: chosenRoundSnap.smiles,
      mpoScore: chosenRoundSnap.mpoScore,
      fihDoseMg: chosenRoundSnap.fihDailyDoseMg,
      logD74: chosenRoundSnap.logD74,
      bcsClass: bcs.bcsClass,
      reviewNote,
      promotedRound: chosenRoundSnap.round,
      isEvolved: true,
    };
  }

  // Fallback to currently inspected baseline molecule
  const bcs = evaluateBcsAndFormulation(inspectedSummary.evaluation, dossier.target);
  return {
    programName,
    targetSymbol: dossier.target.symbol,
    moleculeName: inspectedSummary.evaluation.name,
    smiles: inspectedSummary.evaluation.smiles,
    mpoScore: inspectedSummary.evaluation.compositeScore,
    fihDoseMg: inspectedSummary.humanDose.predictedDailyDoseQdMg,
    logD74: inspectedSummary.pka.logD74,
    bcsClass: bcs.bcsClass,
    reviewNote: `AI Discovery Dossier (${dossier.verdict}) · SafetyScreen-8 ${inspectedSummary.offTarget.cleanTargetsCount}/8 · FTO ${inspectedSummary.novelty.noveltyScorePct}%`,
    promotedRound: 0,
    isEvolved: false,
  };
}
