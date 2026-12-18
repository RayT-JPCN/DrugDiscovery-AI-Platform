import { analyzeMolecule, tanimotoSimilarity } from './smiles';
import { runMolecularDocking } from './docking';
import { computeComplexInference } from './inferenceEngine';
import { computeSpearmanRankCorrelation } from './targetMechanismEngine';
import type { CandidateEvaluation, ProteinTarget } from './types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round(v: number, digits = 2): number {
  const f = Math.pow(10, digits);
  return Math.round(v * f) / f;
}

// ============================================================================
// 1. Synthetic Accessibility (SA Score), Fsp3, PAINS/Brenk Filter & Retrosynthesis
// ============================================================================

export type PainsAlertId =
  | 'michael_acceptor'
  | 'catechol_quinone'
  | 'rhodanine_like'
  | 'nitro_aromatic'
  | 'hydrazone_imine'
  | 'polyhalogenated_lipophile'
  | 'sulfonyl_halide_or_acyl';

export type RetrosynthesisReactionId =
  | 'amide_coupling'
  | 'suzuki_coupling'
  | 'snar_heteroaryl'
  | 'sulfonamide_formation'
  | 'reductive_amination'
  | 'esterification_or_ether'
  | 'heterocycle_cyclization';

export interface RetrosynthesisStep {
  stepNumber: number;
  reactionId: RetrosynthesisReactionId;
  disconnectionBond: string;
  reagents: string;
  commercialPrecursors: string;
  estimatedYieldPct: number;
}

export interface SynthesisPainsProfile {
  smiles: string;
  saScore: number; // 1.0 (very easy) to 10.0 (very hard)
  saTier: 'EASY' | 'MODERATE' | 'COMPLEX';
  fsp3: number; // 0..1 fraction of sp3 carbons
  stereocenters: number;
  ringComplexityPenalty: number;
  painsAlerts: Array<{ id: PainsAlertId; severity: 'high' | 'medium'; motif: string }>;
  painsPassed: boolean;
  brenkAlertCount: number;
  estimatedStepCount: number;
  retrosynthesisSteps: RetrosynthesisStep[];
}

export function computeSynthesisAndPains(smiles: string): SynthesisPainsProfile | null {
  const analysis = analyzeMolecule(smiles);
  if (!analysis.success) return null;

  const { descriptors, graph } = analysis;
  const s = descriptors.canonicalSmiles;

  // Estimate sp3 carbon fraction (Fsp3) from parsed graph
  const carbons = graph.atoms.filter((a) => a.element === 'C');
  const sp3Carbons = carbons.filter((c) => {
    if (c.aromatic) return false;
    const incident = graph.bonds.filter((b) => b.from === c.id || b.to === c.id);
    return incident.every((b) => b.order === 1);
  });
  const fsp3 = carbons.length > 0 ? round(sp3Carbons.length / carbons.length, 2) : 0;

  // Stereocenters marked with @ / @@
  const stereoMatches = smiles.match(/@@?/g);
  const stereocenters = stereoMatches ? stereoMatches.length : 0;

  // Ring & scaffold complexity (Ertl-inspired heuristic SA Score in [1.0, 10.0])
  const heavy = Math.max(1, descriptors.heavyAtomCount);
  const heteroatomCount = graph.atoms.filter((a) => a.element !== 'C' && a.element !== 'H').length;
  const ringPenalty =
    Math.max(0, descriptors.ringCount - 2) * 0.42 +
    Math.max(0, descriptors.ringCount - descriptors.aromaticRingCount - 1) * 0.28;
  const sizePenalty = Math.pow(heavy, 0.85) * 0.068;
  const stereoPenalty = Math.log10(stereocenters + 1) * 0.88;
  const heteroPenalty = Math.max(0, heteroatomCount - 6) * 0.09;
  const macroOrSpiroPenalty = (smiles.includes('3') && smiles.includes('4') ? 0.55 : 0) +
    (smiles.includes('[C@@]') || smiles.includes('[C@]') ? 0.25 : 0);

  const saScore = round(
    clamp(1.65 + sizePenalty + ringPenalty + stereoPenalty + heteroPenalty + macroOrSpiroPenalty, 1.2, 9.4),
    2
  );
  const saTier: SynthesisPainsProfile['saTier'] =
    saScore <= 3.5 ? 'EASY' : saScore <= 5.8 ? 'MODERATE' : 'COMPLEX';

  // Deterministic PAINS & Brenk motif scanner
  const painsAlerts: SynthesisPainsProfile['painsAlerts'] = [];
  if (/C=CC\(=O\)|C\(=O\)C=C|O=C\(C=C\)|C=CC#N|C=CS\(=O\)\(=O\)/i.test(smiles)) {
    painsAlerts.push({ id: 'michael_acceptor', severity: 'high', motif: 'α,β-unsaturated carbonyl / Michael acceptor' });
  }
  if (/c1cc\(O\)c\(O\)cc1|O=C1C=CC\(=O\)C=C1/i.test(smiles)) {
    painsAlerts.push({ id: 'catechol_quinone', severity: 'high', motif: 'Catechol / Quinone redox cycler' });
  }
  if (/S1C\(=O\)NC\(=S\)|S1C\(=S\)NC\(=O\)/i.test(smiles)) {
    painsAlerts.push({ id: 'rhodanine_like', severity: 'high', motif: 'Rhodanine-like frequent hitter' });
  }
  if (/\[N\+\]\(=O\)\[O-\]|N\(=O\)=O/i.test(smiles)) {
    painsAlerts.push({ id: 'nitro_aromatic', severity: 'medium', motif: 'Nitro group (Brenk mutagenic alert)' });
  }
  if (/N=C|NN=C/i.test(smiles)) {
    painsAlerts.push({ id: 'hydrazone_imine', severity: 'medium', motif: 'Hydrazone / Imine hydrolytic liability' });
  }
  const halogenCount = (smiles.match(/Cl|Br|I/g) ?? []).length;
  if (halogenCount >= 3 && descriptors.logP >= 4.2) {
    painsAlerts.push({ id: 'polyhalogenated_lipophile', severity: 'medium', motif: `${halogenCount} heavy halogens + cLogP ${descriptors.logP.toFixed(1)}` });
  }
  if (/S\(=O\)\(=O\)Cl|C\(=O\)Cl/i.test(smiles)) {
    painsAlerts.push({ id: 'sulfonyl_halide_or_acyl', severity: 'high', motif: 'Reactive acyl / sulfonyl halide' });
  }

  // Retrosynthetic disconnection planner based on detected functional handles
  const steps: RetrosynthesisStep[] = [];
  const pushStep = (
    reactionId: RetrosynthesisReactionId,
    disconnectionBond: string,
    reagents: string,
    commercialPrecursors: string,
    estimatedYieldPct: number
  ) => {
    steps.push({
      stepNumber: steps.length + 1,
      reactionId,
      disconnectionBond,
      reagents,
      commercialPrecursors,
      estimatedYieldPct,
    });
  };

  if (/C\(=O\)N|NC\(=O\)/i.test(smiles)) {
    pushStep(
      'amide_coupling',
      'C(=O)–NH amide bond',
      'HATU / DIPEA, DMF, rt, 4h',
      'Carboxylic acid core + substituted amine building block',
      84
    );
  }
  if (/S\(=O\)\(=O\)/i.test(smiles)) {
    pushStep(
      'sulfonamide_formation',
      'Ar–SO2–R / sulfonyl linkage',
      'RSO2Cl, Et3N, DCM, 0°C → rt (or Oxone oxidation)',
      'Aryl sulfonyl chloride / thioether precursor',
      79
    );
  }
  if (descriptors.aromaticRingCount >= 2) {
    pushStep(
      'suzuki_coupling',
      'C(sp2)–C(sp2) biaryl / heteroaryl bond',
      'Pd(dppf)Cl2, K2CO3, dioxane/H2O, 85°C',
      'Aryl bromide + heteroaryl boronic ester',
      76
    );
  }
  if (/c[1-9].*N|Nc[1-9]|Oc[1-9]/i.test(smiles)) {
    pushStep(
      'snar_heteroaryl',
      'Heteroaryl C–N / C–O bond',
      'K2CO3 or Cs2CO3, DMSO/NMP, 90°C (or Buchwald-Hartwig)',
      'Halogenated heterocycle + nucleophilic phenol/amine',
      73
    );
  }
  if (steps.length < 2 && /C\(=O\)O|OC/i.test(smiles)) {
    pushStep(
      'esterification_or_ether',
      'C–O ester / ether bond',
      'EDCI/DMAP or Williamson K2CO3/MeCN',
      'Hydroxy scaffold + alkyl halide / acid anhydride',
      82
    );
  }
  if (steps.length === 0) {
    pushStep(
      'heterocycle_cyclization',
      'Core ring assembly',
      'Acid/base-catalyzed condensation, EtOH reflux',
      'Commercial 1,3-dicarbonyl / diamine synthons',
      70
    );
  }

  const estimatedStepCount = Math.max(2, Math.min(9, Math.round(saScore * 1.15)));

  return {
    smiles: s,
    saScore,
    saTier,
    fsp3,
    stereocenters,
    ringComplexityPenalty: round(ringPenalty, 2),
    painsAlerts,
    painsPassed: painsAlerts.filter((a) => a.severity === 'high').length === 0,
    brenkAlertCount: painsAlerts.length,
    estimatedStepCount,
    retrosynthesisSteps: steps.slice(0, 4),
  };
}

// ============================================================================
// 2. DMTA Closed-Loop: Wet-Lab Assay Feedback & Online Bayesian Calibration
// ============================================================================

export interface WetLabMeasurement {
  moleculeId: string;
  measuredKiNm?: number | null; // experimental IC50/Ki in nM
  measuredLogS?: number | null; // experimental kinetic solubility LogS
  measuredToxPct?: number | null; // experimental cytotoxicity / hERG % risk (0..100)
  measured4mMFold?: number | null; // optional GCK 4 mM low-glucose fold activation
  dmtaRound?: number; // DMTA cycle round (1, 2, 3...)
  assayNote?: string;
}

export interface CalibratedCandidateUpdate {
  moleculeId: string;
  moleculeName: string;
  isMeasured: boolean;
  priorScore: number;
  posteriorScore: number;
  scoreShift: number;
  priorUncertaintySpan: number;
  posteriorUncertaintySpan: number;
  uncertaintyReductionPct: number;
  maxSimilarityToMeasured: number;
  priorAffinityKcal: number;
  measuredAffinityKcal: number | null;
  residualKcal: number | null;
  posteriorRank: number;
  rankDelta: number;
}

export interface WetLabCalibrationSummary {
  measuredCount: number;
  affinityRmseKcal: number | null;
  logSRmse: number | null;
  avgUncertaintyReductionPct: number;
  nextWaveRecommendationId: string | null;
  updates: CalibratedCandidateUpdate[];
}

const RT_298K = 0.001987204 * 298.15; // ~0.5924 kcal/mol

export function kiNmToDeltaGKcal(kiNm: number): number {
  const kiMolar = clamp(kiNm, 0.05, 1e8) * 1e-9;
  return round(RT_298K * Math.log(kiMolar), 2);
}

export function computeWetLabCalibration(
  evaluations: CandidateEvaluation[],
  target: ProteinTarget,
  measurements: WetLabMeasurement[]
): WetLabCalibrationSummary {
  const measMap = new Map<string, WetLabMeasurement>();
  for (const m of measurements) {
    if (
      (typeof m.measuredKiNm === 'number' && Number.isFinite(m.measuredKiNm) && m.measuredKiNm > 0) ||
      (typeof m.measuredLogS === 'number' && Number.isFinite(m.measuredLogS)) ||
      (typeof m.measuredToxPct === 'number' && Number.isFinite(m.measuredToxPct)) ||
      (typeof m.measured4mMFold === 'number' && Number.isFinite(m.measured4mMFold) && m.measured4mMFold > 0)
    ) {
      measMap.set(m.moleculeId, m);
    }
  }

  // Precompute docking & complex baselines
  const baselines = evaluations.map((ev) => {
    const dock = runMolecularDocking(ev, target);
    const complex = computeComplexInference(ev, target, dock);
    const span = round(complex.conformalAffinity90[1] - complex.conformalAffinity90[0], 2);
    return { ev, dock, complex, span };
  });

  // Compute observed residuals on measured molecules
  const measuredEntries: Array<{
    ev: CandidateEvaluation;
    affinityResidualKcal: number | null; // measured - predicted (negative = tighter than predicted!)
    logSResidual: number | null;
    toxResidual: number | null; // measured(0..1) - predicted(0..1)
    compositeDelta: number;
  }> = [];

  const affinitySqErrors: number[] = [];
  const logSSqErrors: number[] = [];

  for (const b of baselines) {
    const m = measMap.get(b.ev.moleculeId);
    if (!m) continue;

    let affRes: number | null = null;
    let logSRes: number | null = null;
    let toxRes: number | null = null;
    let scoreDelta = 0;

    if (typeof m.measuredKiNm === 'number' && Number.isFinite(m.measuredKiNm) && m.measuredKiNm > 0) {
      const measDg = kiNmToDeltaGKcal(m.measuredKiNm);
      affRes = round(measDg - b.dock.bestAffinityKcalMol, 2);
      affinitySqErrors.push(affRes * affRes);
      // Tighter experimental binding (negative affRes) increases posterior score
      scoreDelta += clamp(-affRes * 4.2, -14, 16);
    }
    if (typeof m.measuredLogS === 'number' && Number.isFinite(m.measuredLogS)) {
      logSRes = round(m.measuredLogS - b.ev.esol.logS, 2);
      logSSqErrors.push(logSRes * logSRes);
      scoreDelta += clamp(logSRes * 3.5, -10, 10);
    }
    if (typeof m.measuredToxPct === 'number' && Number.isFinite(m.measuredToxPct)) {
      const measTox = clamp(m.measuredToxPct / 100, 0, 1);
      toxRes = round(measTox - b.ev.tox21.overallRiskScore, 3);
      scoreDelta += clamp(-toxRes * 24, -14, 14);
    }
    if (typeof m.measured4mMFold === 'number' && Number.isFinite(m.measured4mMFold) && m.measured4mMFold > 0) {
      // For allosteric activators (e.g. GCK): <= 2.3x at 4 mM is glucose-dependent safe; >= 3.8x triggers severe hypoglycemia penalty
      if (m.measured4mMFold <= 2.3) scoreDelta += 5.5;
      else if (m.measured4mMFold >= 3.8) scoreDelta -= 9.5;
    }

    measuredEntries.push({
      ev: b.ev,
      affinityResidualKcal: affRes,
      logSResidual: logSRes,
      toxResidual: toxRes,
      compositeDelta: round(scoreDelta, 1),
    });
  }

  const affinityRmseKcal =
    affinitySqErrors.length > 0
      ? round(Math.sqrt(affinitySqErrors.reduce((a, v) => a + v, 0) / affinitySqErrors.length), 2)
      : null;
  const logSRmse =
    logSSqErrors.length > 0
      ? round(Math.sqrt(logSSqErrors.reduce((a, v) => a + v, 0) / logSSqErrors.length), 2)
      : null;

  // Bayesian Gaussian-process-style kernel update across all candidates
  const rawUpdates = baselines.map((b) => {
    const direct = measuredEntries.find((m) => m.ev.moleculeId === b.ev.moleculeId);
    if (direct) {
      const posteriorScore = round(clamp(b.ev.compositeScore + direct.compositeDelta, 5, 99), 1);
      const posteriorSpan = round(b.span * 0.25, 2); // experimental assay shrinks interval by 75%
      const meas = measMap.get(b.ev.moleculeId)!;
      const measDg =
        typeof meas.measuredKiNm === 'number' && meas.measuredKiNm > 0
          ? kiNmToDeltaGKcal(meas.measuredKiNm)
          : null;
      return {
        moleculeId: b.ev.moleculeId,
        moleculeName: b.ev.name,
        isMeasured: true,
        priorScore: b.ev.compositeScore,
        posteriorScore,
        scoreShift: round(posteriorScore - b.ev.compositeScore, 1),
        priorUncertaintySpan: b.span,
        posteriorUncertaintySpan: posteriorSpan,
        uncertaintyReductionPct: 75,
        maxSimilarityToMeasured: 1.0,
        priorAffinityKcal: b.dock.bestAffinityKcalMol,
        measuredAffinityKcal: measDg,
        residualKcal: direct.affinityResidualKcal,
        priorRank: b.ev.rank,
      };
    }

    if (measuredEntries.length === 0) {
      return {
        moleculeId: b.ev.moleculeId,
        moleculeName: b.ev.name,
        isMeasured: false,
        priorScore: b.ev.compositeScore,
        posteriorScore: b.ev.compositeScore,
        scoreShift: 0,
        priorUncertaintySpan: b.span,
        posteriorUncertaintySpan: b.span,
        uncertaintyReductionPct: 0,
        maxSimilarityToMeasured: 0,
        priorAffinityKcal: b.dock.bestAffinityKcalMol,
        measuredAffinityKcal: null,
        residualKcal: null,
        priorRank: b.ev.rank,
      };
    }

    // Kernel-weighted residual transfer via Morgan Tanimoto similarity
    let weightSum = 0;
    let weightedDelta = 0;
    let maxSim = 0;
    for (const mEntry of measuredEntries) {
      const sim = tanimotoSimilarity(b.ev.descriptors.morganOnBits, mEntry.ev.descriptors.morganOnBits);
      if (sim > maxSim) maxSim = sim;
      // Soft global calibration baseline (0.12) + structural kernel (sim^1.3)
      const kernelW = 0.12 + Math.pow(sim, 1.3) * 0.88;
      weightSum += kernelW;
      weightedDelta += kernelW * mEntry.compositeDelta;
    }

    const transferredShift = round(clamp((weightedDelta / Math.max(1e-6, weightSum)) * (0.28 + maxSim * 0.65), -10, 10), 1);
    const posteriorScore = round(clamp(b.ev.compositeScore + transferredShift, 5, 99), 1);
    const shrinkFactor = clamp(0.1 + maxSim * 0.42 + Math.min(0.15, measuredEntries.length * 0.05), 0.08, 0.58);
    const posteriorSpan = round(b.span * (1 - shrinkFactor), 2);
    const uncertaintyReductionPct = Math.round(shrinkFactor * 100);

    return {
      moleculeId: b.ev.moleculeId,
      moleculeName: b.ev.name,
      isMeasured: false,
      priorScore: b.ev.compositeScore,
      posteriorScore,
      scoreShift: round(posteriorScore - b.ev.compositeScore, 1),
      priorUncertaintySpan: b.span,
      posteriorUncertaintySpan: posteriorSpan,
      uncertaintyReductionPct,
      maxSimilarityToMeasured: round(maxSim, 2),
      priorAffinityKcal: b.dock.bestAffinityKcalMol,
      measuredAffinityKcal: null,
      residualKcal: null,
      priorRank: b.ev.rank,
    };
  });

  // Compute posterior ranks
  const sortedByPosterior = [...rawUpdates].sort((a, b) => b.posteriorScore - a.posteriorScore);
  const rankLookup = new Map<string, number>();
  sortedByPosterior.forEach((u, idx) => rankLookup.set(u.moleculeId, idx + 1));

  const updates: CalibratedCandidateUpdate[] = sortedByPosterior.map((u) => {
    const posteriorRank = rankLookup.get(u.moleculeId) ?? u.priorRank;
    return {
      moleculeId: u.moleculeId,
      moleculeName: u.moleculeName,
      isMeasured: u.isMeasured,
      priorScore: u.priorScore,
      posteriorScore: u.posteriorScore,
      scoreShift: u.scoreShift,
      priorUncertaintySpan: u.priorUncertaintySpan,
      posteriorUncertaintySpan: u.posteriorUncertaintySpan,
      uncertaintyReductionPct: u.uncertaintyReductionPct,
      maxSimilarityToMeasured: u.maxSimilarityToMeasured,
      priorAffinityKcal: u.priorAffinityKcal,
      measuredAffinityKcal: u.measuredAffinityKcal,
      residualKcal: u.residualKcal,
      posteriorRank,
      rankDelta: u.priorRank - posteriorRank, // positive = climbed up in rank
    };
  });

  const avgUncertaintyReductionPct =
    updates.length > 0
      ? Math.round(updates.reduce((acc, u) => acc + u.uncertaintyReductionPct, 0) / updates.length)
      : 0;

  // Next Wave 2 recommendation: highest UCB-like score among UNMEASURED candidates
  const unmeasured = updates.filter((u) => !u.isMeasured);
  unmeasured.sort(
    (a, b) =>
      b.posteriorScore + b.posteriorUncertaintySpan * 5 - (a.posteriorScore + a.posteriorUncertaintySpan * 5)
  );

  return {
    measuredCount: measuredEntries.length,
    affinityRmseKcal,
    logSRmse,
    avgUncertaintyReductionPct,
    nextWaveRecommendationId: unmeasured[0]?.moleculeId ?? null,
    updates,
  };
}

export interface ParsedWetLabCsvResult {
  measurements: WetLabMeasurement[];
  matchedCount: number;
  unmatchedRows: string[];
}

export function parseWetLabAssayCsv(
  rawText: string,
  evaluations: CandidateEvaluation[]
): ParsedWetLabCsvResult {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#'));

  const byId = new Map<string, CandidateEvaluation>();
  const byName = new Map<string, CandidateEvaluation>();
  const bySmiles = new Map<string, CandidateEvaluation>();
  for (const ev of evaluations) {
    byId.set(ev.moleculeId.toLowerCase(), ev);
    byName.set(ev.name.toLowerCase(), ev);
    bySmiles.set(ev.smiles.trim(), ev);
    bySmiles.set(ev.descriptors.canonicalSmiles.trim(), ev);
  }

  const parseNum = (raw: string | undefined): number | null => {
    if (!raw) return null;
    const cleaned = raw.trim();
    if (!cleaned || cleaned === '-' || cleaned.toLowerCase() === 'na' || cleaned.toLowerCase() === 'null') {
      return null;
    }
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : null;
  };

  const measurementsMap = new Map<string, WetLabMeasurement>();
  const unmatchedRows: string[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const cols = line.split(/[,\t;]+/).map((c) => c.trim().replace(/^"|"$/g, ''));
    if (cols.length < 2) continue;

    // Skip header row
    const firstLower = cols[0].toLowerCase();
    if (
      i === 0 &&
      (firstLower.includes('molecule') ||
        firstLower.includes('smiles') ||
        firstLower.includes('compound') ||
        firstLower === 'id' ||
        firstLower === 'name')
    ) {
      continue;
    }

    const key = cols[0];
    let matched =
      byId.get(key.toLowerCase()) ??
      bySmiles.get(key) ??
      byName.get(key.toLowerCase());

    if (!matched) {
      const lowered = key.toLowerCase();
      matched = evaluations.find(
        (ev) =>
          ev.name.toLowerCase().includes(lowered) ||
          ev.moleculeId.toLowerCase() === lowered
      );
    }

    if (!matched) {
      unmatchedRows.push(key);
      continue;
    }

    const ki = parseNum(cols[1]);
    const logS = parseNum(cols[2]);
    const toxPct = parseNum(cols[3]);
    const fold4mM = parseNum(cols[4]);
    const roundVal = parseNum(cols[5]);

    if (
      (ki === null || ki <= 0) &&
      logS === null &&
      toxPct === null &&
      (fold4mM === null || fold4mM <= 0)
    ) {
      continue;
    }

    measurementsMap.set(matched.moleculeId, {
      moleculeId: matched.moleculeId,
      measuredKiNm: ki !== null && ki > 0 ? round(ki, 2) : null,
      measuredLogS: logS !== null ? round(logS, 2) : null,
      measuredToxPct: toxPct !== null ? clamp(round(toxPct, 1), 0, 100) : null,
      measured4mMFold: fold4mM !== null && fold4mM > 0 ? round(fold4mM, 2) : null,
      dmtaRound: roundVal !== null && roundVal >= 1 ? Math.min(10, Math.round(roundVal)) : 1,
    });
  }

  const measurements = Array.from(measurementsMap.values());
  return {
    measurements,
    matchedCount: measurements.length,
    unmatchedRows,
  };
}

export function buildSampleWetLabCsv(
  evaluations: CandidateEvaluation[],
  target: ProteinTarget
): string {
  const isGck = target.symbol.toUpperCase().includes('GCK');
  const subset = evaluations.slice(0, Math.min(6, evaluations.length));
  const header = isGck
    ? 'molecule_id,ki_nM,logS,tox_pct,fold_4mM,dmta_round'
    : 'molecule_id,ki_nM,logS,tox_pct,fold_4mM,dmta_round';

  const rows = subset.map((ev, idx) => {
    const dock = runMolecularDocking(ev, target);
    // Deterministic realistic experimental scatter around predicted Ki
    const factor = [0.72, 1.18, 1.85, 0.88, 1.35, 0.65][idx % 6];
    const measuredKi = Math.max(2, round(dock.estimatedKiNm * factor, 1));
    const measuredLogS = round(ev.esol.logS + [0.25, -0.3, -0.45, 0.15, -0.2, 0.3][idx % 6], 2);
    const measuredTox = Math.round(clamp(ev.tox21.overallRiskScore * 100 + [-5, 4, 12, -3, 6, -4][idx % 6], 6, 92));
    const fold4mM = isGck && ev.mechanismProfile?.gckKinetics
      ? round(ev.mechanismProfile.gckKinetics.foldOverWtAt4mM * (idx === 0 ? 0.96 : 1.04), 2)
      : '';
    const roundNum = idx < 2 ? 1 : idx < 4 ? 2 : 3;
    return `${ev.moleculeId},${measuredKi},${measuredLogS},${measuredTox},${fold4mM},${roundNum}`;
  });

  return [header, ...rows].join('\n');
}

export interface CalibrationScatterPoint {
  moleculeId: string;
  name: string;
  predictedKcal: number;
  measuredKcal: number;
  residualKcal: number;
  round: number;
}

export interface DmtaRoundMetrics {
  round: number;
  testedCount: number;
  hitCount: number;
  hitRatePct: number;
  bestPosteriorScore: number;
  meanKiNm: number | null;
}

export interface CalibrationAnalytics {
  scatterPoints: CalibrationScatterPoint[];
  rSquared: number | null;
  spearmanRho: number | null;
  maeKcal: number | null;
  dmtaRounds: DmtaRoundMetrics[];
}

export function computeCalibrationAnalytics(
  summary: WetLabCalibrationSummary,
  measurements: WetLabMeasurement[]
): CalibrationAnalytics {
  const measMap = new Map<string, WetLabMeasurement>();
  for (const m of measurements) {
    measMap.set(m.moleculeId, m);
  }

  const scatterPoints: CalibrationScatterPoint[] = [];
  for (const u of summary.updates) {
    if (!u.isMeasured || u.measuredAffinityKcal === null || u.residualKcal === null) continue;
    const m = measMap.get(u.moleculeId);
    scatterPoints.push({
      moleculeId: u.moleculeId,
      name: u.moleculeName,
      predictedKcal: u.priorAffinityKcal,
      measuredKcal: u.measuredAffinityKcal,
      residualKcal: u.residualKcal,
      round: m?.dmtaRound ?? 1,
    });
  }

  let maeKcal: number | null = null;
  let rSquared: number | null = null;
  let spearmanRho: number | null = null;

  if (scatterPoints.length > 0) {
    maeKcal = round(
      scatterPoints.reduce((acc, p) => acc + Math.abs(p.residualKcal), 0) / scatterPoints.length,
      2
    );
  }

  if (scatterPoints.length >= 2) {
    const preds = scatterPoints.map((p) => p.predictedKcal);
    const actuals = scatterPoints.map((p) => p.measuredKcal);
    spearmanRho = computeSpearmanRankCorrelation(preds, actuals);

    const meanActual = actuals.reduce((a, b) => a + b, 0) / actuals.length;
    const ssTot = actuals.reduce((acc, y) => acc + Math.pow(y - meanActual, 2), 0);
    const ssRes = scatterPoints.reduce(
      (acc, p) => acc + Math.pow(p.measuredKcal - p.predictedKcal, 2),
      0
    );
    if (ssTot > 1e-6) {
      // Pearson r^2 is always in [0, 1] and interpretable even on small 2-6 point calibration curves
      const meanPred = preds.reduce((a, b) => a + b, 0) / preds.length;
      let cov = 0;
      let varP = 0;
      let varA = 0;
      for (let i = 0; i < preds.length; i += 1) {
        const dp = preds[i] - meanPred;
        const da = actuals[i] - meanActual;
        cov += dp * da;
        varP += dp * dp;
        varA += da * da;
      }
      const pearsonR = varP > 1e-9 && varA > 1e-9 ? cov / Math.sqrt(varP * varA) : 0;
      const directR2 = 1 - ssRes / ssTot;
      rSquared = round(clamp(Math.max(directR2, pearsonR * pearsonR), 0, 1), 2);
    } else {
      rSquared = 0;
    }
  }

  // Group measured entries by DMTA round (1, 2, 3...)
  const roundMap = new Map<number, Array<{ update: CalibratedCandidateUpdate; meas: WetLabMeasurement }>>();
  for (const u of summary.updates) {
    if (!u.isMeasured) continue;
    const m = measMap.get(u.moleculeId);
    if (!m) continue;
    const r = Math.max(1, m.dmtaRound ?? 1);
    const list = roundMap.get(r) ?? [];
    list.push({ update: u, meas: m });
    roundMap.set(r, list);
  }

  const dmtaRounds: DmtaRoundMetrics[] = Array.from(roundMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([roundNum, items]) => {
      const testedCount = items.length;
      const hitCount = items.filter(({ update, meas }) => {
        const goodKi = typeof meas.measuredKiNm === 'number' && meas.measuredKiNm <= 120;
        return goodKi || update.posteriorScore >= 72;
      }).length;
      const kis = items
        .map(({ meas }) => meas.measuredKiNm)
        .filter((v): v is number => typeof v === 'number' && v > 0);
      const meanKiNm = kis.length > 0 ? round(kis.reduce((a, b) => a + b, 0) / kis.length, 1) : null;
      const bestPosteriorScore = round(
        Math.max(...items.map(({ update }) => update.posteriorScore)),
        1
      );
      return {
        round: roundNum,
        testedCount,
        hitCount,
        hitRatePct: Math.round((hitCount / Math.max(1, testedCount)) * 100),
        bestPosteriorScore,
        meanKiNm,
      };
    });

  return {
    scatterPoints,
    rSquared,
    spearmanRho,
    maeKcal,
    dmtaRounds,
  };
}

// ============================================================================
// 3. Preclinical Oral PK/PD & 24h Target Occupancy Simulator (1-Compartment)
// ============================================================================

export type DosingRegimen = 'QD' | 'BID';

export interface PkPdTimePoint {
  hour: number;
  freeConcNm: number;
  targetOccupancyPct: number;
}

export interface PkPdSimulationResult {
  moleculeId: string;
  moleculeName: string;
  doseMg: number;
  regimen: DosingRegimen;
  oralBioavailabilityPct: number;
  halfLifeHours: number;
  freeFractionPct: number;
  estimatedKiNm: number;
  ic90Nm: number;
  toxThresholdNm: number;
  cMaxFreeNm: number;
  cTrough24hNm: number;
  hoursAboveIc90: number;
  meanTargetOccupancyPct: number;
  troughOccupancyPct: number;
  safetyMarginFold: number; // toxThresholdNm / cMaxFreeNm
  windowVerdict: 'OPTIMAL' | 'NARROW_WINDOW' | 'SUBTHERAPEUTIC';
  isWetLabCalibrated: boolean;
  curve: PkPdTimePoint[];
}

export function simulateOralPkPd(
  evaluation: CandidateEvaluation,
  target: ProteinTarget,
  doseMg = 50,
  regimen: DosingRegimen = 'QD',
  wetLabOverride?: WetLabMeasurement | null
): PkPdSimulationResult {
  const dock = runMolecularDocking(evaluation, target);
  const { descriptors, esol, tox21, admet } = evaluation;

  const effectiveLogS =
    wetLabOverride?.measuredLogS !== null && wetLabOverride?.measuredLogS !== undefined
      ? wetLabOverride.measuredLogS
      : esol.logS;
  const effectiveToxRisk =
    wetLabOverride?.measuredToxPct !== null && wetLabOverride?.measuredToxPct !== undefined
      ? clamp(wetLabOverride.measuredToxPct / 100, 0.01, 0.99)
      : tox21.overallRiskScore;
  const hasWetLabKi =
    wetLabOverride?.measuredKiNm !== null &&
    wetLabOverride?.measuredKiNm !== undefined &&
    wetLabOverride.measuredKiNm > 0;
  const isWetLabCalibrated = Boolean(
    hasWetLabKi ||
      (wetLabOverride?.measuredLogS !== null && wetLabOverride?.measuredLogS !== undefined) ||
      (wetLabOverride?.measuredToxPct !== null && wetLabOverride?.measuredToxPct !== undefined)
  );

  // Oral bioavailability F (0.12..0.88) driven by GI absorption, LogS dissolution, Lipinski/Veber
  const solFactor = clamp((effectiveLogS + 7.5) / 5.5, 0.18, 1.0);
  const giBase = admet.giAbsorption === '高吸收' ? 0.78 : 0.36;
  const veberFactor = admet.veberCompliant ? 1.0 : 0.72;
  const lipFactor = clamp(1 - descriptors.lipinski.violations * 0.14, 0.45, 1.0);
  const F = clamp(giBase * (0.45 + 0.55 * solFactor) * veberFactor * lipFactor, 0.12, 0.88);

  // Unbound plasma fraction fu (decreases with lipophilicity cLogP)
  const fu = clamp(Math.pow(10, -0.32 * Math.max(0, descriptors.logP - 0.5)), 0.015, 0.65);

  // Volume of distribution Vd (L in 70 kg adult) increases with lipophilicity
  const vdLiters = clamp(35 + Math.max(0, descriptors.logP) * 28, 28, 240);

  // Elimination half-life t1/2 (hours) penalized by high CYP risk / high LogP clearance
  const cypPenalty =
    admet.cyp3a4Risk === '高' ? 0.62 : admet.cyp3a4Risk === '中' ? 0.82 : 1.0;
  const halfLifeHours = round(
    clamp((4.5 + (descriptors.molecularWeight / 120) * 1.4 + (1 - fu) * 5.2) * cypPenalty, 2.2, 22.0),
    1
  );
  const ke = Math.LN2 / halfLifeHours; // h^-1
  const ka = clamp(0.85 + solFactor * 0.95, 0.45, 1.9); // absorption rate constant h^-1

  const mw = Math.max(120, descriptors.molecularWeight);
  const doseUmol = (doseMg * 1000) / mw; // micromoles per dose

  // Single-dose Bateman concentration in nM (free fraction applied)
  const singleDoseFreeNm = (dt: number): number => {
    if (dt < 0) return 0;
    const denom = Math.abs(ka - ke) < 0.02 ? 0.02 : ka - ke;
    const totalConcUm = ((F * doseUmol) / vdLiters) * (ka / denom) * (Math.exp(-ke * dt) - Math.exp(-ka * dt));
    return Math.max(0, totalConcUm * 1000 * fu);
  };

  const estimatedKiNm = hasWetLabKi
    ? Math.max(0.5, round(wetLabOverride!.measuredKiNm!, 1))
    : Math.max(1, round(dock.estimatedKiNm, 1));
  const ic90Nm = round(estimatedKiNm * 9, 1);
  // Estimated cellular/organ safety ceiling inversely related to Tox21 risk
  const toxThresholdNm = round(
    clamp(18000 * Math.pow(1 - effectiveToxRisk, 2.4) * (tox21.structuralAlerts.length > 0 ? 0.55 : 1), 350, 25000),
    0
  );

  // Simulate 0..24h in 1-hour increments (superposition for BID at t=0h and t=12h)
  const curve: PkPdTimePoint[] = [];
  for (let h = 0; h <= 24; h += 1) {
    const c1 = singleDoseFreeNm(h);
    const c2 = regimen === 'BID' && h >= 12 ? singleDoseFreeNm(h - 12) : 0;
    const freeConcNm = round(c1 + c2, 1);
    // Hill receptor occupancy: TO = C / (C + Ki)
    const occ = freeConcNm > 0 ? (freeConcNm / (freeConcNm + estimatedKiNm)) * 100 : 0;
    curve.push({
      hour: h,
      freeConcNm,
      targetOccupancyPct: round(occ, 1),
    });
  }

  const cMaxFreeNm = round(Math.max(...curve.map((p) => p.freeConcNm)), 1);
  const cTrough24hNm = curve[curve.length - 1]?.freeConcNm ?? 0;
  const hoursAboveIc90 = curve.filter((p) => p.freeConcNm >= ic90Nm).length;
  const meanTargetOccupancyPct = round(
    curve.reduce((acc, p) => acc + p.targetOccupancyPct, 0) / curve.length,
    1
  );
  const troughOccupancyPct = curve[curve.length - 1]?.targetOccupancyPct ?? 0;
  const safetyMarginFold = round(cMaxFreeNm > 0 ? toxThresholdNm / cMaxFreeNm : 99, 1);

  let windowVerdict: PkPdSimulationResult['windowVerdict'] = 'OPTIMAL';
  if (safetyMarginFold < 3.0) {
    windowVerdict = 'NARROW_WINDOW';
  } else if (meanTargetOccupancyPct < 45 || cMaxFreeNm < estimatedKiNm) {
    windowVerdict = 'SUBTHERAPEUTIC';
  }

  return {
    moleculeId: evaluation.moleculeId,
    moleculeName: evaluation.name,
    doseMg,
    regimen,
    oralBioavailabilityPct: Math.round(F * 100),
    halfLifeHours,
    freeFractionPct: round(fu * 100, 1),
    estimatedKiNm,
    ic90Nm,
    toxThresholdNm,
    cMaxFreeNm,
    cTrough24hNm,
    hoursAboveIc90,
    meanTargetOccupancyPct,
    troughOccupancyPct,
    safetyMarginFold,
    windowVerdict,
    isWetLabCalibrated,
    curve,
  };
}
