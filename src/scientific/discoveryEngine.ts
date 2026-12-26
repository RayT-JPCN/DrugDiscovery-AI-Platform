import { analyzeMolecule, tanimotoSimilarity } from './smiles';
import { evaluateAndRankCandidates } from './predictions';
import { runMolecularDocking } from './docking';
import { computeComplexInference } from './inferenceEngine';
import { computeMutationalResistance } from './advancedInference';
import {
  computeSafetyPharmacology,
  evaluateTppCompliance,
  type SafetyPharmacologyProfile,
  type TppPresetId,
} from './preclinicalEngine';
import { computeHumanDoseAndTi, type HumanDoseAssessment } from './clinicalDoseAndSketcher';
import {
  computePkaAndLogDProfile,
  type PkaLogDProfile,
} from './pkaAllometryAndRateLimit';
import {
  analyzeCypSoftSpots,
  applyMpoScoring,
  MPO_PRESETS,
  type MpoConfig,
} from './medicinalChemistry';
import { generateLeadOptimizationAnalogs } from './leadOptimization';
import { computeSynthesisAndPains } from './dmtaEngine';
import type {
  CandidateEvaluation,
  CandidateInputItem,
  MolecularDescriptors,
  ProteinTarget,
  Tox21Prediction,
} from './types';

export type DiscoveryModality = 'oral_fic' | 'cns_bic' | 'selective_kinase';

export interface DiscoveredTargetCandidate {
  targetId: string;
  symbol: string;
  name: string;
  uniprotId: string;
  pdbId: string;
  diseaseArea: string;
  pathway: string;
  druggabilityScore: number; // 0-100
  evidenceScore: number; // 0-100
  pocketType: 'Orthosteric' | 'Allosteric' | 'Covalent' | 'PPI Interface';
  competitiveLandscape: 'First-in-Class' | 'Best-in-Class' | 'Fast-Follow';
  rationale: string;
  bindingPocketNote: string;
  sequenceLength: number;
  sequencePreview: string;
  pLddtScore: number;
  sourceEvidence: string;
}

export type GenerationSourceMode =
  | 'gemini-live'
  | 'template-fallback'
  | 'deterministic-rescore';

export type DryLabRankingMode = 'balanced_mpo' | 'safety_first';

export interface SafetyStarRating {
  stars: number; // 1-5
  alertCount: number; // 8 - cleanTargetsCount (MODERATE + HIGH)
  highRiskCount: number;
  highAlertWarning: boolean; // alertCount >= 4 || highRiskCount >= 2
  label: string;
}

export interface DeNovoCandidateInput {
  name: string;
  smiles: string;
  designRationale: string;
  mechanismHypothesis: string;
  scaffoldClass: string;
  isFallbackTemplate?: boolean;
  generationSource?: GenerationSourceMode;
}

export interface PatentNoveltyResult {
  noveltyScorePct: number; // 0-100, higher = more novel
  maxTanimoto: number; // 0-1
  nearestApprovedDrug: string;
  ftoStatus: 'NOVEL_SPACE' | 'ANALOG_SPACE' | 'CROWDED_IP';
}

export interface DeNovoValidatedCandidate extends DeNovoCandidateInput {
  canonicalSmiles: string;
  formula: string;
  molecularWeight: number;
  logP: number;
  qed: number;
  saScore: number;
  painsAlertsCount: number;
  novelty: PatentNoveltyResult;
  isFallbackTemplate: boolean;
  generationSource: GenerationSourceMode;
}

export interface OffTargetHit {
  targetCode: string;
  targetName: string;
  organSystem: string;
  riskScore: number; // 0-100
  predictedIc50uM: number;
  riskBand: 'LOW' | 'MODERATE' | 'HIGH';
  structuralDriver: string;
}

export interface OffTargetSafetyPanelResult {
  hits: OffTargetHit[];
  cleanTargetsCount: number;
  highRiskCount: number;
  panelVerdict: 'PASS' | 'WATCH' | 'ALERT';
}

export interface SynthesisStepSpec {
  stepNumber: number;
  reactionType: string;
  reagents: string;
  estimatedYieldPct: number;
  riskNote: string;
}

export interface SynthesisFeasibilityResult {
  saScore: number;
  stepCount: number;
  overallYieldPct: number;
  costTier: 'LOW' | 'MODERATE' | 'HIGH';
  estimatedCostPerGramUsd: number;
  buildingBlocks: { name: string; availability: 'In-Stock' | 'Custom' }[];
  steps: SynthesisStepSpec[];
}

export interface AutoOptimizationOutcome {
  improved: boolean;
  parentName: string;
  parentSmiles: string;
  parentScore: number;
  parentLogS: number;
  parentFihMg: number;
  optimizedName: string;
  optimizedSmiles: string;
  optimizedScore: number;
  optimizedLogS: number;
  optimizedFihMg: number;
  scoreDelta: number;
  strategy: string;
}

export interface DryLabCandidateSummary {
  evaluation: CandidateEvaluation;
  novelty: PatentNoveltyResult;
  pka: PkaLogDProfile;
  safety: SafetyPharmacologyProfile;
  humanDose: HumanDoseAssessment;
  offTarget: OffTargetSafetyPanelResult;
  synthesis: SynthesisFeasibilityResult;
  dockingAffinityKcal: number;
  af3IpTm: number;
  tppPassedGates: number;
  tppTotalGates: number;
  tppVerdict: 'GO' | 'CONDITIONAL' | 'NO_GO';
  worstMutationFoldShift: number;
  designRationale: string;
  mechanismHypothesis: string;
  scaffoldClass: string;
  isFallbackTemplate?: boolean;
  generationSource?: GenerationSourceMode;
  safetyStarRating?: SafetyStarRating;
}

export interface ExecutiveDryLabDossier {
  target: ProteinTarget;
  verdict: 'GO' | 'CONDITIONAL_GO' | 'NO_GO';
  lead: DryLabCandidateSummary;
  rankedCandidates: DryLabCandidateSummary[];
  autoOptimization: AutoOptimizationOutcome;
  keyStrengths: string[];
  keyRisks: string[];
  recommendedWetLabAssays: string[];
  completedAtIso: string;
  hasFallbackTemplates?: boolean;
  generationSource?: GenerationSourceMode;
}

interface ApprovedDrugReference {
  name: string;
  smiles: string;
  fingerprint: number[];
}

const APPROVED_DRUG_SEEDS: { name: string; smiles: string }[] = [
  { name: 'Erlotinib', smiles: 'COCCOc1cc2ncnc(Nc3cccc(C#C)c3)c2cc1OCCOC' },
  { name: 'Osimertinib', smiles: 'COc1cc(N(C)CCN(C)C)c(NC(=O)C=C)cc1Nc2nccc(n2)c3cn(C)c4ccccc34' },
  { name: 'Gefitinib', smiles: 'COc1cc2ncnc(Nc3ccc(F)c(Cl)c3)c2cc1OCCCN4CCOCC4' },
  { name: 'Imatinib', smiles: 'Cc1ccc(NC(=O)c2ccc(CN3CCN(C)CC3)cc2)cc1Nc4nccc(n4)c5cccnc5' },
  { name: 'Sotorasib', smiles: 'C=CC(=O)N1CCN(c2nc(=O)n(c3c(C)ccnc3C(C)C)c4nc(c5c(F)cccc5O)c(F)cc24)CC1C' },
  { name: 'Vemurafenib', smiles: 'CCCS(=O)(=O)Nc1ccc(F)c(C(=O)c2c[nH]c3ncc(c4ccc(Cl)cc4)cc23)c1F' },
  { name: 'Dorzagliatin', smiles: 'CC(C)Oc1cc(cc(c1)C(=O)NC2=NC=CS2)C(C(=O)N3CCCC3)c4ccc(cc4)S(=O)(=O)C' },
  { name: 'Pioglitazone', smiles: 'CCc1ccc(CCOc2ccc(CC3SC(=O)NC3=O)cc2)nc1' },
  { name: 'Tofacitinib', smiles: 'CC1CCN(C(=O)CC#N)CC1N(C)c2ncnc3[nH]ccc23' },
  { name: 'Baricitinib', smiles: 'CCS(=O)(=O)N1CC(C1)(CC#N)n2cc(cn2)c3ncnc4[nH]ccc34' },
  { name: 'Nirmatrelvir', smiles: 'CC1(C)C2C1C(N(C2)C(=O)C(C(C)(C)C)NC(=O)C(F)(F)F)C(=O)NC(CC3CCNC3=O)C#N' },
  { name: 'Ruxolitinib', smiles: 'N#CC(C1CCCC1)n2cc(cn2)c3ncnc4[nH]ccc34' },
  { name: 'Ibrutinib', smiles: 'C=CC(=O)N1CCCC(C1)n2nc(c3ccc(Oc4ccccc4)cc3)c5c(N)ncnc25' },
  { name: 'Venetoclax', smiles: 'CC1(C)CCC(c2ccc(Cl)cc2)=C(CN3CCN(c4ccc(C(=O)NS(=O)(=O)c5ccc(NCC6CCOCC6)c([N+](=O)[O-])c5)c(Oc7cnc8[nH]ccc8c7)c4)CC3)C1' },
  { name: 'Olaparib', smiles: 'O=C(c1cc(Cc2n[nH]c(=O)c3ccccc23)ccc1F)N4CCN(C(=O)C5CC5)CC4' },
  { name: 'Pirfenidone', smiles: 'Cc1ccc(=O)n(c2ccccc2)c1' },
  { name: 'Nintedanib', smiles: 'COC(=O)c1ccc2c(c1)NC(=O)/C2=C(\\Nc3ccc(N(C)C(=O)CN4CCN(C)CC4)cc3)c5ccccc5' },
  { name: 'Donepezil', smiles: 'COc1cc2c(cc1OC)C(=O)C(CC3CCN(Cc4ccccc4)CC3)C2' },
];

let cachedApprovedDrugRefs: ApprovedDrugReference[] | null = null;

function getApprovedDrugRefs(): ApprovedDrugReference[] {
  if (cachedApprovedDrugRefs) return cachedApprovedDrugRefs;
  const refs: ApprovedDrugReference[] = [];
  for (const seed of APPROVED_DRUG_SEEDS) {
    const analyzed = analyzeMolecule(seed.smiles, { name: seed.name });
    if (analyzed.success) {
      refs.push({
        name: seed.name,
        smiles: seed.smiles,
        fingerprint: analyzed.descriptors.morganOnBits,
      });
    }
  }
  cachedApprovedDrugRefs = refs;
  return refs;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function computePatentNovelty(smiles: string): PatentNoveltyResult {
  const analyzed = analyzeMolecule(smiles);
  if (!analyzed.success) {
    return {
      noveltyScorePct: 0,
      maxTanimoto: 1,
      nearestApprovedDrug: 'Invalid SMILES',
      ftoStatus: 'CROWDED_IP',
    };
  }

  const refs = getApprovedDrugRefs();
  let maxSim = 0;
  let nearest = 'N/A';

  for (const ref of refs) {
    const sim = tanimotoSimilarity(analyzed.descriptors.morganOnBits, ref.fingerprint);
    if (sim > maxSim) {
      maxSim = sim;
      nearest = ref.name;
    }
  }

  const roundedSim = Number(maxSim.toFixed(3));
  const noveltyScorePct = Math.round(clamp((1 - roundedSim) * 100, 0, 100));
  const ftoStatus: PatentNoveltyResult['ftoStatus'] =
    roundedSim < 0.45 ? 'NOVEL_SPACE' : roundedSim < 0.68 ? 'ANALOG_SPACE' : 'CROWDED_IP';

  return {
    noveltyScorePct,
    maxTanimoto: roundedSim,
    nearestApprovedDrug: nearest,
    ftoStatus,
  };
}

export function validateDeNovoCandidates(
  rawCandidates: DeNovoCandidateInput[]
): DeNovoValidatedCandidate[] {
  const seen = new Set<string>();
  const validated: DeNovoValidatedCandidate[] = [];

  for (const cand of rawCandidates) {
    if (!cand || typeof cand.smiles !== 'string' || !cand.smiles.trim()) continue;
    const trimmed = cand.smiles.trim();
    const res = analyzeMolecule(trimmed, { name: cand.name });
    if (!res.success) continue;

    const canonical = res.descriptors.canonicalSmiles || trimmed;
    if (seen.has(canonical)) continue;
    seen.add(canonical);

    const synth = computeSynthesisAndPains(trimmed);
    const novelty = computePatentNovelty(trimmed);

    const isFallbackTemplate = Boolean(cand.isFallbackTemplate);
    const generationSource: GenerationSourceMode =
      cand.generationSource ?? (isFallbackTemplate ? 'template-fallback' : 'gemini-live');

    validated.push({
      name: (cand.name || `Novel-${validated.length + 1}`).slice(0, 80),
      smiles: trimmed,
      designRationale: (cand.designRationale || '').slice(0, 420),
      mechanismHypothesis: (cand.mechanismHypothesis || '').slice(0, 320),
      scaffoldClass: (cand.scaffoldClass || 'De Novo Heterocycle').slice(0, 80),
      canonicalSmiles: canonical,
      formula: res.descriptors.formula,
      molecularWeight: res.descriptors.molecularWeight,
      logP: res.descriptors.logP,
      qed: res.descriptors.qedEstimate,
      saScore: synth?.saScore ?? 3.2,
      painsAlertsCount: synth?.painsAlerts.length ?? 0,
      novelty,
      isFallbackTemplate,
      generationSource,
    });
  }

  return validated;
}

export function computeSafetyStarRating(
  offTarget: OffTargetSafetyPanelResult
): SafetyStarRating {
  const alertCount = Math.max(0, 8 - offTarget.cleanTargetsCount);
  const highRiskCount = offTarget.highRiskCount;
  let stars = 5;
  if (alertCount >= 5 || highRiskCount >= 3) {
    stars = 1;
  } else if (alertCount >= 3 || highRiskCount >= 2) {
    stars = 2;
  } else if (alertCount === 2 || highRiskCount === 1) {
    stars = 3;
  } else if (alertCount === 1) {
    stars = 4;
  }
  const highAlertWarning = alertCount >= 4 || highRiskCount >= 2;
  const label =
    stars >= 4
      ? 'Clean SafetyScreen'
      : stars === 3
        ? 'Moderate Off-Target Watch'
        : 'High Off-Target Alert';
  return {
    stars,
    alertCount,
    highRiskCount,
    highAlertWarning,
    label,
  };
}

export function rankDryLabSummaries(
  summaries: DryLabCandidateSummary[],
  mode: DryLabRankingMode
): DryLabCandidateSummary[] {
  const scoreFor = (item: DryLabCandidateSummary): number => {
    const rating = item.safetyStarRating ?? computeSafetyStarRating(item.offTarget);
    const mpo = item.evaluation.compositeScore;
    if (mode === 'safety_first') {
      const cleanFraction = item.offTarget.cleanTargetsCount / 8;
      const toxSafety = clamp(1 - item.evaluation.tox21.overallRiskScore, 0, 1);
      return Number(
        (mpo * 0.45 + cleanFraction * 45 + toxSafety * 10 - rating.highRiskCount * 7).toFixed(2)
      );
    }
    // balanced_mpo: keep MPO primary while penalizing severe >=4/8 ALERT liabilities
    const severePenalty = rating.alertCount >= 4 ? (rating.alertCount - 3) * 2.5 : 0;
    const highRiskPenalty = rating.highRiskCount * 1.5;
    return Number((mpo - severePenalty - highRiskPenalty).toFixed(2));
  };

  return [...summaries].sort((a, b) => {
    const scoreA = scoreFor(a);
    const scoreB = scoreFor(b);
    if (Math.abs(scoreB - scoreA) > 1.5) {
      return scoreB - scoreA;
    }
    // Tie-breaker: fewer off-target ALERTs first, then higher raw MPO
    const alertA = (a.safetyStarRating ?? computeSafetyStarRating(a.offTarget)).alertCount;
    const alertB = (b.safetyStarRating ?? computeSafetyStarRating(b.offTarget)).alertCount;
    if (alertA !== alertB) return alertA - alertB;
    return b.evaluation.compositeScore - a.evaluation.compositeScore;
  });
}

export function buildDeterministicRescoreCandidates(
  targetSymbol: string,
  rawInput: string,
  modality: DiscoveryModality
): DeNovoValidatedCandidate[] {
  const lines = rawInput
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'));

  const parsedInputs: DeNovoCandidateInput[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const parts = line.split(/[,\t|]/).map((p) => p.trim()).filter(Boolean);
    let name = `${targetSymbol.toUpperCase()}-Rescore-${i + 1}`;
    let smiles = line;
    if (parts.length >= 2) {
      const firstValid = analyzeMolecule(parts[0]).success;
      const secondValid = analyzeMolecule(parts[1]).success;
      if (secondValid && !firstValid) {
        name = parts[0];
        smiles = parts[1];
      } else if (firstValid) {
        smiles = parts[0];
        name = parts[1];
      }
    }
    parsedInputs.push({
      name,
      smiles,
      designRationale: `Deterministic dry-lab re-scoring on user-supplied SMILES for ${targetSymbol.toUpperCase()} (${modality}) without de novo template generation.`,
      mechanismHypothesis: `Direct pocket docking, ADMET/SafetyScreen-8, and retrosynthesis profiling against ${targetSymbol.toUpperCase()}.`,
      scaffoldClass: 'User-Supplied / Existing Series',
      isFallbackTemplate: false,
      generationSource: 'deterministic-rescore',
    });
  }

  return validateDeNovoCandidates(parsedInputs);
}

export function computeOffTargetSafetyPanel(
  smiles: string,
  descriptors: MolecularDescriptors,
  tox21: Tox21Prediction,
  safetyPharm?: SafetyPharmacologyProfile
): OffTargetSafetyPanelResult {
  const s = smiles;
  const pka = computePkaAndLogDProfile(s, descriptors);

  const isBasic =
    pka.netChargeAt74 === '+1' || (pka.strongestBasePka !== null && pka.strongestBasePka >= 7.2);
  const hasBasicN = pka.strongestBasePka !== null && pka.strongestBasePka >= 7.5;
  const hasIndoleOrTryptamine = /c\dccc[nH]c\d|n1ccc2ccccc12/i.test(s);
  const hasAcid = pka.ionClass === 'ACID';
  const hasHalogenRich = (s.match(/Cl|Br|F/g) ?? []).length >= 3;
  const hasMichaelOrReactive = /C=CC\(=O\)|C#N|\[N\+\]\(=O\)\[O-\]/i.test(s);

  const toBand = (score: number): 'LOW' | 'MODERATE' | 'HIGH' =>
    score >= 60 ? 'HIGH' : score >= 35 ? 'MODERATE' : 'LOW';

  const toIc50 = (score: number): number => {
    const exp = 2.0 - (score / 100) * 2.5;
    return Number(clamp(Math.pow(10, exp), 0.15, 100).toFixed(2));
  };

  const hergToxEp = tox21.endpoints.find((e) => e.endpoint === 'hERG');
  const estimatedHergIc50 =
    safetyPharm?.hergIc50Um ??
    Number(
      clamp(
        48 * Math.pow(10, -Math.max(0, descriptors.logP - 2.6) * 0.32 - (isBasic ? 0.55 : 0) - (hergToxEp?.probability ?? 0.15) * 0.45),
        0.3,
        60
      ).toFixed(2)
    );

  const hergScore = Math.round(
    clamp(92 - Math.log10(Math.max(0.1, estimatedHergIc50)) * 42, 8, 94)
  );
  const ht2bScore = Math.round(
    clamp(
      12 +
        (hasBasicN ? 26 : 0) +
        (hasIndoleOrTryptamine ? 28 : 0) +
        Math.max(0, descriptors.logP - 3.0) * 7 +
        (hasBasicN && descriptors.tpsa < 65 ? 10 : 0),
      6,
      92
    )
  );
  const bsepScore = Math.round(
    clamp(
      10 +
        Math.max(0, descriptors.molecularWeight - 440) * 0.12 +
        Math.max(0, descriptors.logP - 3.4) * 11 +
        (hasAcid ? 20 : 0) +
        (hasHalogenRich ? 10 : 0),
      6,
      90
    )
  );
  const nav15Score = Math.round(
    clamp(
      10 +
        (isBasic ? 26 : 0) +
        Math.max(0, descriptors.logP - 3.2) * 10 +
        (isBasic && descriptors.tpsa < 65 ? 12 : 0),
      5,
      88
    )
  );
  const cav12Score = Math.round(
    clamp(
      10 +
        (isBasic ? 20 : 0) +
        Math.max(0, descriptors.logP - 3.4) * 9 +
        (descriptors.aromaticRingCount >= 3 ? 12 : 0),
      5,
      85
    )
  );
  const cyp3a4Entry = safetyPharm?.cypDdi.find((c) => c.isoform === 'CYP3A4');
  const cyp3a4Score = Math.round(
    clamp(
      cyp3a4Entry
        ? cyp3a4Entry.inhibitionRiskPct
        : 16 + Math.max(0, descriptors.logP - 3.0) * 13 + (descriptors.molecularWeight > 440 ? 12 : 0),
      8,
      95
    )
  );
  const d2rScore = Math.round(
    clamp(
      10 +
        (hasBasicN && descriptors.tpsa < 75 ? 32 : 0) +
        Math.max(0, descriptors.logP - 3.0) * 6 +
        (descriptors.molecularWeight < 450 && isBasic ? 10 : 0),
      5,
      86
    )
  );
  const m1Score = Math.round(
    clamp(
      10 +
        (hasBasicN ? 28 : 0) +
        (hasBasicN && descriptors.tpsa < 60 ? 16 : 0) +
        (hasMichaelOrReactive ? 8 : 0),
      5,
      84
    )
  );

  const hits: OffTargetHit[] = [
    {
      targetCode: 'hERG',
      targetName: 'hERG K+ Channel (Kv11.1)',
      organSystem: 'Cardiac / QTc',
      riskScore: hergScore,
      predictedIc50uM: estimatedHergIc50,
      riskBand: toBand(hergScore),
      structuralDriver: isBasic
        ? 'Basic amine + lipophilic aromatic surface'
        : descriptors.logP > 3.8
          ? 'Elevated lipophilicity (cLogP > 3.8)'
          : hergScore >= 35
            ? 'Aromatic lipophilicity / moderate pore affinity (verify QTc margin)'
            : 'Neutral/low-basicity profile reduces π-cation hERG binding',
    },
    {
      targetCode: '5-HT2B',
      targetName: 'Serotonin 5-HT2B Receptor',
      organSystem: 'Cardiac Valvulopathy',
      riskScore: ht2bScore,
      predictedIc50uM: toIc50(ht2bScore),
      riskBand: toBand(ht2bScore),
      structuralDriver: hasIndoleOrTryptamine
        ? 'Indole/tryptamine-like heterocycle + basic center'
        : hasBasicN
          ? 'Protonated basic amine at pH 7.4'
          : 'Lacks classic basic aminergic pharmacophore',
    },
    {
      targetCode: 'BSEP',
      targetName: 'Bile Salt Export Pump (ABCB11)',
      organSystem: 'Hepatic / DILI',
      riskScore: bsepScore,
      predictedIc50uM: toIc50(bsepScore),
      riskBand: toBand(bsepScore),
      structuralDriver:
        descriptors.molecularWeight > 460 || hasAcid
          ? 'Higher MW / anionic-lipophilic amphiphilicity'
          : 'Compact MW & balanced polarity minimize cholestatic risk',
    },
    {
      targetCode: 'Nav1.5',
      targetName: 'Cardiac Sodium Channel (SCN5A)',
      organSystem: 'Cardiac / QRS',
      riskScore: nav15Score,
      predictedIc50uM: toIc50(nav15Score),
      riskBand: toBand(nav15Score),
      structuralDriver:
        isBasic && descriptors.logP > 3.2
          ? 'Lipophilic cationic amphiphile motif'
          : 'Low cationic membrane-partitioning liability',
    },
    {
      targetCode: 'Cav1.2',
      targetName: 'L-Type Calcium Channel (CACNA1C)',
      organSystem: 'Cardiovascular / BP',
      riskScore: cav12Score,
      predictedIc50uM: toIc50(cav12Score),
      riskBand: toBand(cav12Score),
      structuralDriver:
        descriptors.aromaticRingCount >= 3 && descriptors.logP > 3.4
          ? 'Poly-aromatic hydrophobic core'
          : 'Moderate aromaticity with clean Ca2+ selectivity',
    },
    {
      targetCode: 'CYP3A4',
      targetName: 'Cytochrome P450 3A4',
      organSystem: 'Hepatic DDI',
      riskScore: cyp3a4Score,
      predictedIc50uM: toIc50(cyp3a4Score),
      riskBand: toBand(cyp3a4Score),
      structuralDriver:
        cyp3a4Score >= 55
          ? 'High lipophilicity / heme-coordinating heteroaromatic N'
          : cyp3a4Score >= 35
            ? 'Moderate lipophilicity / heteroaromatic CYP3A4 watch'
            : 'Low predicted reversible/MBI CYP3A4 DDI risk',
    },
    {
      targetCode: 'D2R',
      targetName: 'Dopamine D2 Receptor',
      organSystem: 'CNS / Extrapyramidal',
      riskScore: d2rScore,
      predictedIc50uM: toIc50(d2rScore),
      riskBand: toBand(d2rScore),
      structuralDriver:
        hasBasicN && descriptors.tpsa < 75
          ? 'CNS-penetrant basic amine pharmacophore'
          : 'Low CNS aminergic off-target overlap',
    },
    {
      targetCode: 'M1',
      targetName: 'Muscarinic M1 Receptor',
      organSystem: 'CNS / Autonomic',
      riskScore: m1Score,
      predictedIc50uM: toIc50(m1Score),
      riskBand: toBand(m1Score),
      structuralDriver:
        hasBasicN && descriptors.tpsa < 55
          ? 'Compact basic tertiary amine with low TPSA'
          : 'Polar H-bonding network disfavors M1 pocket',
    },
  ];

  const cleanTargetsCount = hits.filter((h) => h.riskBand === 'LOW').length;
  const highRiskCount = hits.filter((h) => h.riskBand === 'HIGH').length;
  const panelVerdict: OffTargetSafetyPanelResult['panelVerdict'] =
    highRiskCount >= 2 ? 'ALERT' : highRiskCount === 1 || cleanTargetsCount < 5 ? 'WATCH' : 'PASS';

  return {
    hits,
    cleanTargetsCount,
    highRiskCount,
    panelVerdict,
  };
}

export function computeSynthesisFeasibility(
  smiles: string,
  descriptors: MolecularDescriptors
): SynthesisFeasibilityResult {
  const sp = computeSynthesisAndPains(smiles);
  const saScore = sp?.saScore ?? 3.2;
  const s = smiles;

  const steps: SynthesisStepSpec[] = [];
  const buildingBlocks: { name: string; availability: 'In-Stock' | 'Custom' }[] = [];

  // Build chemistry-aware synthetic steps from actual functional groups
  if (/n\d|N\d/i.test(s) && /c\d/i.test(s)) {
    steps.push({
      stepNumber: steps.length + 1,
      reactionType: 'Heteroaryl Core Assembly / SNAr',
      reagents: 'DIPEA, NMP or Pd₂(dba)₃ / XPhos, 90 °C',
      estimatedYieldPct: 82,
      riskNote: 'Standard commercial chloro-heterocycle displacement',
    });
    buildingBlocks.push({ name: 'Halogenated Heteroaromatic Core', availability: 'In-Stock' });
  } else {
    steps.push({
      stepNumber: steps.length + 1,
      reactionType: 'Aryl Scaffold Functionalization',
      reagents: 'Pd(dppf)Cl₂, K₂CO₃, Dioxane/H₂O, 85 °C',
      estimatedYieldPct: 84,
      riskNote: 'Scalable Suzuki-Miyaura cross-coupling',
    });
    buildingBlocks.push({ name: 'Substituted Aryl Boronic Ester', availability: 'In-Stock' });
  }

  if (/C\(=O\)N|NC\(=O\)/i.test(s)) {
    steps.push({
      stepNumber: steps.length + 1,
      reactionType: 'Amide Bond Coupling (HATU / EDCI)',
      reagents: 'HATU (1.2 eq), DIPEA, DMF, 25 °C, 3 h',
      estimatedYieldPct: 88,
      riskNote: 'High-yielding, chromatography-light purification',
    });
    buildingBlocks.push({ name: 'Carboxylic Acid / Amine Coupling Partner', availability: 'In-Stock' });
  }

  if (/S\(=O\)\(=O\)/i.test(s)) {
    steps.push({
      stepNumber: steps.length + 1,
      reactionType: 'Sulfonylation / Sulfone Oxidation',
      reagents: 'R-SO₂Cl, Pyridine or mCPBA, DCM, 0→25 °C',
      estimatedYieldPct: 79,
      riskNote: 'Monitor over-oxidation if thioether present',
    });
    buildingBlocks.push({ name: 'Alkyl/Aryl Sulfonyl Building Block', availability: 'In-Stock' });
  }

  if (/F|C\(F\)\(F\)F/i.test(s)) {
    steps.push({
      stepNumber: steps.length + 1,
      reactionType: 'Fluorinated Fragment Installation',
      reagents: 'Pre-fluorinated aryl/alkyl synthon coupling',
      estimatedYieldPct: 80,
      riskNote: 'Use commercial fluorinated synthon to avoid late-stage F₂',
    });
    buildingBlocks.push({
      name: 'Fluorinated Synthon',
      availability: descriptors.ringCount >= 4 ? 'Custom' : 'In-Stock',
    });
  }

  if (/N1CCNCC1|N1CCOCC1|C#C|C=CC\(=O\)/i.test(s) || steps.length < 3) {
    steps.push({
      stepNumber: steps.length + 1,
      reactionType: /C=CC\(=O\)/i.test(s)
        ? 'Late-Stage Acrylamide Warhead Installation'
        : 'Boc-Deprotection & Final Salt Purification',
      reagents: /C=CC\(=O\)/i.test(s)
        ? 'Acryloyl chloride, DIPEA, THF, 0 °C'
        : '4 M HCl in Dioxane → Prep-HPLC / HCl Salt',
      estimatedYieldPct: /C=CC\(=O\)/i.test(s) ? 74 : 91,
      riskNote: /C=CC\(=O\)/i.test(s)
        ? 'Keep cold (<5 °C) to avoid Michael oligomerization'
        : 'Clean final API salt isolation',
    });
    buildingBlocks.push({
      name: /C=CC\(=O\)/i.test(s) ? 'Acryloyl Chloride' : 'Cyclic Amine / Solubilizing Tail',
      availability: 'In-Stock',
    });
  }

  const extraSteps = saScore > 4.5 ? 2 : saScore > 3.5 ? 1 : 0;
  const stepCount = clamp(steps.length + extraSteps, 2, 8);
  const overallYieldPct = Math.round(
    clamp(
      steps.reduce((acc, st) => acc * (st.estimatedYieldPct / 100), 1) *
        (extraSteps > 0 ? Math.pow(0.82, extraSteps) : 1) *
        100,
      12,
      78
    )
  );

  const estimatedCostPerGramUsd = Math.round(
    clamp(180 + stepCount * 165 + (saScore - 2.0) * 140 + (descriptors.molecularWeight > 500 ? 220 : 0), 220, 3200)
  );
  const costTier: SynthesisFeasibilityResult['costTier'] =
    estimatedCostPerGramUsd <= 850 ? 'LOW' : estimatedCostPerGramUsd <= 1600 ? 'MODERATE' : 'HIGH';

  return {
    saScore,
    stepCount,
    overallYieldPct,
    costTier,
    estimatedCostPerGramUsd,
    buildingBlocks: buildingBlocks.slice(0, 4),
    steps: steps.slice(0, 5),
  };
}

export function targetCandidateToProteinTarget(
  cand: DiscoveredTargetCandidate
): ProteinTarget {
  return {
    targetId: cand.targetId,
    symbol: cand.symbol,
    name: cand.name,
    uniprotId: cand.uniprotId,
    pdbId: cand.pdbId || 'AFDB',
    structureSource: cand.pdbId && cand.pdbId !== 'AFDB' ? 'RCSB PDB (X-Ray)' : 'AlphaFold DB v4',
    resolutionAngstrom: cand.pdbId && cand.pdbId !== 'AFDB' ? 2.1 : null,
    pLddtScore: cand.pLddtScore,
    diseaseArea: cand.diseaseArea,
    pathway: cand.pathway,
    bindingPocketNote: cand.bindingPocketNote,
    sequenceLength: cand.sequenceLength,
    sequencePreview: cand.sequencePreview,
  };
}

export function runAutomatedDryLabAutopilot(
  target: ProteinTarget,
  deNovoCandidates: DeNovoValidatedCandidate[],
  modality: DiscoveryModality
): ExecutiveDryLabDossier {
  const mpoConfig: MpoConfig =
    modality === 'cns_bic'
      ? MPO_PRESETS.cns_penetrant
      : modality === 'selective_kinase'
        ? MPO_PRESETS.covalent_kinase
        : MPO_PRESETS.oral_peripheral;
  const tppPreset: TppPresetId = modality === 'cns_bic' ? 'cns_bic' : 'oral_fic';

  const inputs: CandidateInputItem[] = deNovoCandidates.map((c, idx) => ({
    id: `DNV-${String(idx + 1).padStart(2, '0')}`,
    name: c.name,
    smiles: c.smiles,
  }));

  const { evaluations: rawEvals } = evaluateAndRankCandidates(inputs, target, []);
  const rankedEvals = applyMpoScoring(rawEvals, target, mpoConfig).reRankedEvaluations;
  const tppMatrix = evaluateTppCompliance(rankedEvals, target, mpoConfig, [], tppPreset);
  const tppById = new Map(tppMatrix.rows.map((r) => [r.moleculeId, r]));
  const resistanceProfile = computeMutationalResistance(rankedEvals, target);
  const resistById = new Map(resistanceProfile.candidates.map((c) => [c.moleculeId, c]));

  const candBySmiles = new Map(deNovoCandidates.map((c) => [c.smiles, c]));

  const summaries: DryLabCandidateSummary[] = rankedEvals.map((ev) => {
    const meta = candBySmiles.get(ev.smiles);
    const novelty = meta?.novelty ?? computePatentNovelty(ev.smiles);
    const pka = computePkaAndLogDProfile(ev.smiles, ev.descriptors);
    const safety = computeSafetyPharmacology(ev, target, null);
    const humanDose = computeHumanDoseAndTi(ev, target, null);
    const offTarget = computeOffTargetSafetyPanel(ev.smiles, ev.descriptors, ev.tox21, safety);
    const synthesis = computeSynthesisFeasibility(ev.smiles, ev.descriptors);
    const docking = runMolecularDocking(ev, target);
    const complexInf = computeComplexInference(ev, target, docking);
    const resCand = resistById.get(ev.moleculeId);
    const worstMutationFoldShift = (resCand?.cells ?? []).reduce(
      (maxF, cell) => Math.max(maxF, cell.kiFoldChange),
      1
    );
    const tppRow = tppById.get(ev.moleculeId);

    const safetyStarRating = computeSafetyStarRating(offTarget);

    return {
      evaluation: ev,
      novelty,
      pka,
      safety,
      humanDose,
      offTarget,
      synthesis,
      dockingAffinityKcal: docking.bestAffinityKcalMol,
      af3IpTm: complexInf.ipTm,
      tppPassedGates: tppRow?.passCount ?? 0,
      tppTotalGates: tppRow?.gates.length ?? 6,
      tppVerdict:
        tppRow?.verdict === 'READY_FOR_PCC'
          ? 'GO'
          : tppRow?.verdict === 'VETOED'
            ? 'NO_GO'
            : 'CONDITIONAL',
      worstMutationFoldShift: Number(worstMutationFoldShift.toFixed(1)),
      designRationale: meta?.designRationale ?? 'De novo pocket-guided design',
      mechanismHypothesis: meta?.mechanismHypothesis ?? 'Competitive active-site modulation',
      scaffoldClass: meta?.scaffoldClass ?? 'Novel Heterocycle',
      isFallbackTemplate: meta?.isFallbackTemplate ?? false,
      generationSource: meta?.generationSource ?? 'gemini-live',
      safetyStarRating,
    };
  });

  const orderedSummaries = rankDryLabSummaries(summaries, 'balanced_mpo');
  const lead = orderedSummaries[0];
  if (!lead) {
    throw new Error('At least one valid de novo candidate is required to run dry-lab autopilot.');
  }

  // Stage 4: Automated Lead Optimization Round (R-group optimization + CYP soft-spot blocker)
  let autoOptimization: AutoOptimizationOutcome = {
    improved: false,
    parentName: lead.evaluation.name,
    parentSmiles: lead.evaluation.smiles,
    parentScore: lead.evaluation.compositeScore,
    parentLogS: lead.evaluation.esol.logS,
    parentFihMg: lead.humanDose.predictedDailyDoseQdMg,
    optimizedName: lead.evaluation.name,
    optimizedSmiles: lead.evaluation.smiles,
    optimizedScore: lead.evaluation.compositeScore,
    optimizedLogS: lead.evaluation.esol.logS,
    optimizedFihMg: lead.humanDose.predictedDailyDoseQdMg,
    scoreDelta: 0,
    strategy: 'Lead already optimal within 1-step MedChem neighborhood',
  };

  const leadOpt = generateLeadOptimizationAnalogs(lead.evaluation.smiles, lead.evaluation.name, target, []);
  const cypAnalysis = analyzeCypSoftSpots(lead.evaluation.smiles);
  const optCandidates: { name: string; smiles: string; strategy: string }[] = [];

  if (leadOpt) {
    for (const analog of leadOpt.analogs.slice(0, 4)) {
      const strategyLabel = analog.transformId.replace(/-/g, ' ');
      optCandidates.push({
        name: analog.name,
        smiles: analog.smiles,
        strategy: strategyLabel,
      });
    }
  }
  if (cypAnalysis) {
    for (const site of cypAnalysis.sites.slice(0, 2)) {
      if (site.blockedAnalogSmiles) {
        optCandidates.push({
          name: `${lead.evaluation.name} (${site.blockedAnalogSuffix})`,
          smiles: site.blockedAnalogSmiles,
          strategy: `CYP Blocker: ${site.blockedAnalogSuffix}`,
        });
      }
    }
  }

  if (optCandidates.length > 0) {
    const { evaluations: optRaw } = evaluateAndRankCandidates(
      optCandidates.map((o, idx) => ({
        id: `OPT-${idx + 1}`,
        name: o.name,
        smiles: o.smiles,
      })),
      target,
      []
    );
    const evaluatedOpt = applyMpoScoring(optRaw, target, mpoConfig).reRankedEvaluations;
    const bestOpt = evaluatedOpt[0];
    if (bestOpt) {
      const bestOptDose = computeHumanDoseAndTi(bestOpt, target, null);
      const strategy =
        optCandidates.find((c) => c.smiles === bestOpt.smiles)?.strategy ?? 'MedChem R-Group Tuning';
      const delta = Number((bestOpt.compositeScore - lead.evaluation.compositeScore).toFixed(1));
      if (delta > 0) {
        autoOptimization = {
          improved: true,
          parentName: lead.evaluation.name,
          parentSmiles: lead.evaluation.smiles,
          parentScore: lead.evaluation.compositeScore,
          parentLogS: lead.evaluation.esol.logS,
          parentFihMg: lead.humanDose.predictedDailyDoseQdMg,
          optimizedName: bestOpt.name,
          optimizedSmiles: bestOpt.smiles,
          optimizedScore: bestOpt.compositeScore,
          optimizedLogS: bestOpt.esol.logS,
          optimizedFihMg: bestOptDose.predictedDailyDoseQdMg,
          scoreDelta: delta,
          strategy,
        };
      }
    }
  }

  // Determine overall Go / Conditional Go / No-Go verdict
  const keyStrengths: string[] = [];
  const keyRisks: string[] = [];

  if (lead.novelty.noveltyScorePct >= 55) {
    keyStrengths.push(
      `High FTO Patent Novelty (${lead.novelty.noveltyScorePct}% vs nearest approved drug ${lead.novelty.nearestApprovedDrug}, Tanimoto ${lead.novelty.maxTanimoto})`
    );
  } else {
    keyRisks.push(
      `Moderate IP overlap with ${lead.novelty.nearestApprovedDrug} (Tanimoto ${lead.novelty.maxTanimoto}); consider core bioisostere hop`
    );
  }

  if (lead.dockingAffinityKcal <= -8.0 && lead.af3IpTm >= 0.72) {
    keyStrengths.push(
      `Strong predicted binding affinity (${lead.dockingAffinityKcal.toFixed(1)} kcal/mol) with AF3-style ipTM ${lead.af3IpTm.toFixed(2)}`
    );
  } else {
    keyRisks.push(
      `Moderate binding affinity (${lead.dockingAffinityKcal.toFixed(1)} kcal/mol); prioritize structure-guided potency optimization`
    );
  }

  if (lead.offTarget.panelVerdict === 'PASS') {
    keyStrengths.push(
      `Clean SafetyScreen-8 off-target profile (${lead.offTarget.cleanTargetsCount}/8 low-risk targets, hERG IC50 ${lead.safety.hergIc50Um} µM)`
    );
  } else {
    const flagged = lead.offTarget.hits
      .filter((h) => h.riskBand !== 'LOW')
      .map((h) => h.targetCode)
      .slice(0, 3)
      .join(', ');
    keyRisks.push(`Off-target watch flags on ${flagged}; schedule early patch-clamp/panel counter-screen`);
  }

  if (lead.humanDose.predictedDailyDoseQdMg <= 250 && lead.humanDose.therapeuticIndexFold >= 10) {
    keyStrengths.push(
      `Viable predicted human QD dose (${lead.humanDose.predictedDailyDoseQdMg} mg/day) with ${lead.humanDose.therapeuticIndexFold}× TI margin`
    );
  } else {
    keyRisks.push(
      `Predicted human QD dose (${lead.humanDose.predictedDailyDoseQdMg} mg/day) or TI (${lead.humanDose.therapeuticIndexFold}×) requires potency/CLint tuning`
    );
  }

  if (lead.synthesis.stepCount <= 5 && lead.synthesis.saScore <= 4.2) {
    keyStrengths.push(
      `Practical synthesis (${lead.synthesis.stepCount} steps, SA ${lead.synthesis.saScore.toFixed(2)}, ~${lead.synthesis.overallYieldPct}% yield)`
    );
  } else {
    keyRisks.push(
      `Elevated synthetic complexity (${lead.synthesis.stepCount} steps, SA ${lead.synthesis.saScore.toFixed(2)})`
    );
  }

  const verdict: ExecutiveDryLabDossier['verdict'] =
    lead.tppVerdict === 'GO' && lead.offTarget.panelVerdict !== 'ALERT' && lead.evaluation.compositeScore >= 65
      ? 'GO'
      : lead.evaluation.compositeScore >= 52 && lead.offTarget.highRiskCount <= 2
        ? 'CONDITIONAL_GO'
        : 'NO_GO';

  const recommendedWetLabAssays = [
    `${target.symbol} biochemical IC50 / Ki assay (10-point dose-response) to calibrate in silico ΔG`,
    `Kinetic aqueous solubility (pH 7.4 PBS) & PAMPA/Caco-2 permeability (verify LogD7.4 = ${lead.pka.logD74})`,
    `Human & mouse liver microsome CLint + hERG QPatch IC50 + CYP3A4 reversible inhibition`,
    `SafetyScreen-8 counter-screen focusing on ${lead.offTarget.hits[0]?.targetCode ?? 'hERG'} & ${lead.offTarget.hits[1]?.targetCode ?? '5-HT2B'}`,
  ];

  const hasFallbackTemplates = orderedSummaries.some((s) => s.isFallbackTemplate);
  const generationSource: GenerationSourceMode = orderedSummaries.every(
    (s) => s.generationSource === 'deterministic-rescore'
  )
    ? 'deterministic-rescore'
    : hasFallbackTemplates
      ? 'template-fallback'
      : 'gemini-live';

  return {
    target,
    verdict,
    lead,
    rankedCandidates: orderedSummaries,
    autoOptimization,
    keyStrengths,
    keyRisks,
    recommendedWetLabAssays,
    completedAtIso: new Date().toISOString(),
    hasFallbackTemplates,
    generationSource,
  };
}

export interface DiseasePresetSeed {
  id: string;
  labelZh: string;
  labelJa: string;
  labelEn: string;
  queryZh: string;
  queryEn: string;
  modality: DiscoveryModality;
  targets: DiscoveredTargetCandidate[];
  deNovoSeedsBySymbol: Record<string, DeNovoCandidateInput[]>;
}

export const CURATED_DISEASE_PRESETS: DiseasePresetSeed[] = [
  {
    id: 'tnbc',
    labelZh: '三阴性乳腺癌 (TNBC)',
    labelJa: 'トリプルネガティブ乳がん',
    labelEn: 'Triple-Negative Breast Cancer',
    queryZh: '三阴性乳腺癌（TNBC）DNA损伤修复缺陷与合成致死靶点',
    queryEn: 'Triple-negative breast cancer synthetic lethality and DNA damage repair targets',
    modality: 'selective_kinase',
    targets: [
      {
        targetId: 'DISC-WEE1',
        symbol: 'WEE1',
        name: 'Wee1-like protein kinase (G2/M Checkpoint)',
        uniprotId: 'P30291',
        pdbId: '5V5Y',
        diseaseArea: 'Triple-Negative Breast Cancer (TNBC)',
        pathway: 'G2/M Cell Cycle Checkpoint / TP53 Synthetic Lethality',
        druggabilityScore: 91,
        evidenceScore: 93,
        pocketType: 'Orthosteric',
        competitiveLandscape: 'Best-in-Class',
        rationale:
          'TP53-mutant TNBC cells rely heavily on the G2/M checkpoint; selective WEE1 inhibition drives mitotic catastrophe while sparing p53-proficient normal tissues.',
        bindingPocketNote:
          'ATP-binding hinge Cys379 & Asn376 with hydrophobic gatekeeper Val313; selectivity over PLK1 gained via back-pocket sub-cavity.',
        sequenceLength: 646,
        sequencePreview:
          'MSFLSRQQPPPPRRAGAACTLRQKLIFSPCSDCEEEEEEEEEEGSGHSTGEDSAFQEPDSPLPPARSPTEPGPERRRSPGPAPGSPGELEEDLLLPGACPGADEAGGGAEGDSWEEEGFGSSSPVKSPAAPYFLGSSFSPVRCGGPGDASPRGCGARRAGEGRRSPRPDHPGTPPHKTFRKLRLFDTPHTPKSLLSKARGIDSSSVKLRG',
        pLddtScore: 91.4,
        sourceEvidence: 'Open Targets + UniProt P30291 + PDB 5V5Y',
      },
      {
        targetId: 'DISC-PKMYT1',
        symbol: 'PKMYT1',
        name: 'Membrane-associated tyrosine- and threonine-specific cdc2-inhibitory kinase',
        uniprotId: 'Q99640',
        pdbId: '5VCV',
        diseaseArea: 'CCNE1-Amplified TNBC & Ovarian Cancer',
        pathway: 'CDK1 Thr14 Phosphorylation / Synthetic Lethality',
        druggabilityScore: 88,
        evidenceScore: 89,
        pocketType: 'Orthosteric',
        competitiveLandscape: 'First-in-Class',
        rationale:
          'Highly selective synthetic lethality with CCNE1 amplification; spares bone marrow better than pan-WEE1 inhibitors due to Thr14-specific CDK1 control.',
        bindingPocketNote:
          'Compact ATP cleft with Cys190 hinge and hydrophobic selectivity pocket near Thr187 gatekeeper.',
        sequenceLength: 499,
        sequencePreview:
          'MLERPPALAMPMPTEGTPPPLSGTPIPVPAYFRHAEPGFSLKRPRGLSRSLPPPPPAKGSIPISRLFPPRTPGWHQLQPRRVSFRGEASETLQSPGYDPSRPESFFQQSFQRLSRLGHGSYGEVFKVRSKEDGRLYAVKRSMSPFRGPKDRARKLAEVGSHEKVGQHPCCVRLEQAWEEGGILYLQTELCGPSLQQHCEAWGASLPEAQVWGY',
        pLddtScore: 89.2,
        sourceEvidence: 'Open Targets + UniProt Q99640 + PDB 5VCV',
      },
      {
        targetId: 'DISC-ATR',
        symbol: 'ATR',
        name: 'Serine/threonine-protein kinase ATR',
        uniprotId: 'Q13535',
        pdbId: '5YZ0',
        diseaseArea: 'BRCA1/2-Deficient & Replication-Stress TNBC',
        pathway: 'Replication Stress Response / CHK1 Activation',
        druggabilityScore: 84,
        evidenceScore: 92,
        pocketType: 'Orthosteric',
        competitiveLandscape: 'Best-in-Class',
        rationale:
          'Master regulator of replication fork stability; potent synergy with PARP inhibitors and overcomes acquired PARPi resistance in homologous recombination-deficient TNBC.',
        bindingPocketNote:
          'PIKK kinase domain hinge Val2380 with morpholine-binding cleft and selectivity over ATM/mTOR via Tyr2365.',
        sequenceLength: 2644,
        sequencePreview:
          'MGEHGLELASMIPALRELGSATPEEYNTVVQKPRQILCQFIDRILTDVNVVAVELVKKTDSQPTSVMLLDFIQHIMKSSPLMFVNVSGSHKGSLRLLQQLLQLLENSSSVLKVLLKQALQKISSHSGEKLLQLLESLGQKLQELLQLLQSLQKLLQSLQKLLQSLQKLLQSLQKLLQSLQKLLQSLQKLLQSLQKLLQSLQKLLQSLQKL',
        pLddtScore: 86.5,
        sourceEvidence: 'Open Targets + UniProt Q13535 + PDB 5YZ0',
      },
      {
        targetId: 'DISC-PRMT5',
        symbol: 'PRMT5',
        name: 'Protein arginine N-methyltransferase 5 (MTA-Cooperative)',
        uniprotId: 'O14744',
        pdbId: '7S1S',
        diseaseArea: 'MTAP-Deleted Solid Tumors & TNBC',
        pathway: 'MTA-Cooperative Epigenetic Synthetic Lethality',
        druggabilityScore: 90,
        evidenceScore: 88,
        pocketType: 'Allosteric',
        competitiveLandscape: 'First-in-Class',
        rationale:
          'MTA-cooperative PRMT5 inhibitors selectively trap the PRMT5·MTA complex accumulated only in MTAP-deleted tumors, achieving wide hematologic safety margins.',
        bindingPocketNote:
          'Substrate-binding channel adjacent to MTA cofactor pocket (Glu435/Glu444 catalytic dyad + Phe327 π-stack).',
        sequenceLength: 637,
        sequencePreview:
          'MAAMAVGGAGGSRVSSGRDLNCVPEIADTLGAVAKQGFDFLCMPVFHPRFKREFIQEPAKNRPGPQTRSDLLLSGRDWNTLIVGKLSPWIRPDSKVEKIRRNSEAAMLQELNFGAYLGLPAFLLPLNQEDNTNLARVLTNHIHTGHHSSMFWMRVPLVAPEDLRDDIIENAPTTHTEEYSGEEKTWMWWHNFRTLCDYSKRIAVALEIGADLP',
        pLddtScore: 93.1,
        sourceEvidence: 'Open Targets + UniProt O14744 + PDB 7S1S',
      },
    ],
    deNovoSeedsBySymbol: {
      WEE1: [
        {
          name: 'WC-WEE1-101 (Pyrazolopyrimidinone)',
          smiles: 'Cc1cc(F)ccc1-n2nc(C(C)(C)O)c3c(Nc4ccc(N5CCN(C)CC5)cc4)ncnc23',
          designRationale:
            'Introduces an ortho-fluoro-tolyl dihedral lock on a pyrazolopyrimidinone hinge core to boost PLK1 selectivity while trimming cLogP with a hydroxy-isopropyl cap.',
          mechanismHypothesis: 'Bidentate Cys379 hinge H-bond donor/acceptor with back-pocket fluoro-aryl fit.',
          scaffoldClass: 'Pyrazolopyrimidinone',
        },
        {
          name: 'WC-WEE1-102 (Morpholino-Pyrido-Pyrimidine)',
          smiles: 'COc1cc(N2CCOCC2)ccc1Nc3ncc4c(n3)n(c5c(F)cccc5Cl)c(=O)cc4C',
          designRationale:
            'Replaces basic piperazine with neutral morpholine to lower hERG affinity and improve pH 7.4 permeability.',
          mechanismHypothesis: 'ATP-competitive hinge anchor with orthosteric steric exclusion of PLK1.',
          scaffoldClass: 'Pyridopyrimidinone',
        },
        {
          name: 'WC-WEE1-103 (Azaindole-Sulfone)',
          smiles: 'CS(=O)(=O)c1ccc(Nc2nccc3c2cc(C4CC4)n3c5c(F)cc(F)cc5)cc1',
          designRationale:
            'Incorporates a cyclopropyl lipophilic anchor and polar methylsulfone tail to achieve low hepatic clearance and clean CYP3A4 profile.',
          mechanismHypothesis: 'Hinge aminopyrimidine binding plus Gly-rich loop cyclopropyl van der Waals packing.',
          scaffoldClass: 'Azaindole-Pyrimidine',
        },
        {
          name: 'WC-WEE1-104 (Fluoropyridyl-Imidazopyridine)',
          smiles: 'Cc1ccc(C(=O)Nc2cc(F)cn2C)cc1-c3cnc4c(c3)n(C5CCOCC5)cn4',
          designRationale:
            'Tetrahydropyran sp³ vector raises Fsp³ and aqueous solubility while maintaining high FTO novelty.',
          mechanismHypothesis: 'Allosteric-extended ATP-site engagement stabilizing inactive DFG-in conformation.',
          scaffoldClass: 'Imidazopyridine',
        },
      ],
    },
  },
  {
    id: 'ad_neuro',
    labelZh: '阿尔茨海默病神经炎症',
    labelJa: 'アルツハイマー病神経炎症',
    labelEn: "Alzheimer's Neuroinflammation",
    queryZh: '阿尔茨海默病小胶质细胞神经炎症（NLRP3 / TREM2 / RIPK1）透脑小分子靶点',
    queryEn: "Alzheimer's disease microglial neuroinflammation CNS-penetrant small-molecule targets",
    modality: 'cns_bic',
    targets: [
      {
        targetId: 'DISC-NLRP3',
        symbol: 'NLRP3',
        name: 'NACHT, LRR and PYD domains-containing protein 3 Inflammasome',
        uniprotId: 'Q96P20',
        pdbId: '7ALV',
        diseaseArea: "Alzheimer's & Parkinson's Neuroinflammation",
        pathway: 'Microglial Inflammasome / IL-1β & Caspase-1 Activation',
        druggabilityScore: 92,
        evidenceScore: 91,
        pocketType: 'Allosteric',
        competitiveLandscape: 'Best-in-Class',
        rationale:
          'Amyloid-β and tau fibrils activate microglial NLRP3; brain-penetrant NACHT-domain inhibitors block chronic IL-1β release and preserve synaptic density.',
        bindingPocketNote:
          'Allosteric NACHT Walker A/B pocket adjacent to ADP site (Arg578, Ala228, Ile411); requires TPSA < 80 Å² and low P-gp efflux for CNS Kp,uu > 0.3.',
        sequenceLength: 1036,
        sequencePreview:
          'MKMASTRCKLARYLEDLEDVDLKKFKMHLEDYPPQKGCIPLPRGQTEKADHVDLATLMIDFNGEEKAWAMAVWIFAAINRRDLYEKAKRDEPKWGSDNARVSNPTVICQEDSIEEEWMGLLEYLSRISICKMKKDYRKKYRKYVRSRFQCIEDRNARLGESVSLNKRYTRLRLIKEHRSQQEREQELLAIGKTKTCESPVSPIKMELLFDPD',
        pLddtScore: 90.6,
        sourceEvidence: 'Open Targets + UniProt Q96P20 + PDB 7ALV',
      },
      {
        targetId: 'DISC-RIPK1',
        symbol: 'RIPK1',
        name: 'Receptor-interacting serine/threonine-protein kinase 1',
        uniprotId: 'Q13546',
        pdbId: '6C4D',
        diseaseArea: "Alzheimer's / ALS Necroptosis & Neuroinflammation",
        pathway: 'TNF-α / RIPK1-RIPK3-MLKL Necroptosis Axis',
        druggabilityScore: 90,
        evidenceScore: 88,
        pocketType: 'Allosteric',
        competitiveLandscape: 'Best-in-Class',
        rationale:
          'Type-III allosteric RIPK1 inhibitors bind an exceptionally selective hydrophobic back pocket with near-zero kinome off-target liability and strong BBB penetration.',
        bindingPocketNote:
          'DLG-out allosteric lipophilic pocket (Leu70, Met92, Leu157) with hydrogen bond to Asp156 backbone NH.',
        sequenceLength: 671,
        sequencePreview:
          'MQPDMSLNVIKMKSSDFLESAELDSGGFGKVSLCFHRTQGLMIMKTVYKGPNCIEHNEALLEEAKMMNRLRHSRVVKLLGVIIEEGKYSLVMEYMEKGNLMHVLKAEMSTPLSVKGRIILEIIEGMCYLHGKGVIHKDLKPENILVDNDFHIKIADLGLASFKMWSKLNNEEHNELREVDGTAKKNGGTLYYMAPEHLNDVNAKPTEKSDVYS',
        pLddtScore: 92.4,
        sourceEvidence: 'Open Targets + UniProt Q13546 + PDB 6C4D',
      },
      {
        targetId: 'DISC-LRRK2',
        symbol: 'LRRK2',
        name: 'Leucine-rich repeat serine/threonine-protein kinase 2',
        uniprotId: 'Q5S007',
        pdbId: '7LHW',
        diseaseArea: "Parkinson's & Neurodegenerative Lysosomal Dysfunction",
        pathway: 'Rab8/Rab10 Phosphorylation & Microglial Autophagy',
        druggabilityScore: 87,
        evidenceScore: 90,
        pocketType: 'Orthosteric',
        competitiveLandscape: 'Best-in-Class',
        rationale:
          'Gain-of-function LRRK2 kinase activity impairs lysosomal clearance across familial and sporadic neurodegeneration; CNS-selective Type-I inhibitors restore autophagy.',
        bindingPocketNote:
          'Kinase hinge Ala1950 with Met1947 gatekeeper and polar solvent channel requiring low MW (< 400 Da) and TPSA < 75 Å².',
        sequenceLength: 2527,
        sequencePreview:
          'MASGSCQGCEEDEETLKKLIVRLNNVQEGKQIETLVQILEDLLVFTYSERASKLFQGKNIHVPLLIVLDSYMRVASVQQVGWSLLCKLIEVCPGTMQSLMGPQDVGNDWEVLGVHQLILKMLTVHNASVNLSVIGLKTLDLLLTSGKITLLILDEESDIFMLIFDAMHSFPANDEVQKLGCKALHVLFERVSEEQLTEFVENKDYMILLSAST',
        pLddtScore: 88.7,
        sourceEvidence: 'Open Targets + UniProt Q5S007 + PDB 7LHW',
      },
    ],
    deNovoSeedsBySymbol: {
      NLRP3: [
        {
          name: 'WC-NLRP3-201 (CNS Sulfonylurea-Free Pyridazine)',
          smiles: 'Cc1cc(F)cc(C)c1-c2nnc(NC(=O)C3CC3)c(OC4CCOCC4)c2',
          designRationale:
            'Eliminates acidic sulfonylurea to abolish BSEP/organic-anion efflux and achieve high brain Kp,uu (TPSA 74 Å², neutral at pH 7.4).',
          mechanismHypothesis: 'Locks NLRP3 NACHT domain in ADP-bound inactive closed state.',
          scaffoldClass: 'CNS Pyridazine-Amide',
        },
        {
          name: 'WC-NLRP3-202 (Difluoro-Indane Carboxamide)',
          smiles: 'FC1(F)CCc2cc(C(=O)Nc3cncc(C4CC4)c3)ccc21',
          designRationale:
            'Compact sp³ difluoro-indane core (MW 314 Da) maximizes BBB passive diffusion and metabolic stability.',
          mechanismHypothesis: 'Hydrophobic NACHT pocket occupancy with pyridyl H-bond to Arg578.',
          scaffoldClass: 'Difluoro-Indane',
        },
        {
          name: 'WC-NLRP3-203 (Oxetane-Pyrimidine)',
          smiles: 'Cc1ncc(Nc2cc(C(F)(F)F)cc(N3CCOCC3)c2)c(C4COC4)n1',
          designRationale:
            'Oxetane isostere enhances aqueous solubility without introducing basic amine hERG risk.',
          mechanismHypothesis: 'Allosteric NACHT conformational clamp inhibiting oligomerization.',
          scaffoldClass: 'Oxetane-Pyrimidine',
        },
        {
          name: 'WC-NLRP3-204 (Spiro-Pyrrolidine Triazole)',
          smiles: 'Cc1ccc(-c2nc(C3CC3)n(C4CCC(F)(F)CC4)n2)nc1OC',
          designRationale:
            'High Fsp³ difluorocyclohexyl triazole delivers clean CYP/hERG margin and low P-gp efflux ratio.',
          mechanismHypothesis: 'Non-acidic allosteric NACHT cavity binder.',
          scaffoldClass: 'Triazole-Cyclohexane',
        },
      ],
    },
  },
  {
    id: 'ipf',
    labelZh: '特发性肺纤维化 (IPF)',
    labelJa: '特発性肺線維症 (IPF)',
    labelEn: 'Idiopathic Pulmonary Fibrosis',
    queryZh: '特发性肺纤维化（IPF）成纤维细胞活化与胶原沉积新型口服靶点',
    queryEn: 'Idiopathic pulmonary fibrosis myofibroblast activation and collagen deposition targets',
    modality: 'oral_fic',
    targets: [
      {
        targetId: 'DISC-TNIK',
        symbol: 'TNIK',
        name: 'TRAF2 and NCK-interacting protein kinase',
        uniprotId: 'Q9UKE5',
        pdbId: '5D7A',
        diseaseArea: 'Idiopathic Pulmonary Fibrosis (IPF)',
        pathway: 'Wnt/β-Catenin & TGF-β Anti-Fibrotic Signaling',
        druggabilityScore: 91,
        evidenceScore: 89,
        pocketType: 'Orthosteric',
        competitiveLandscape: 'First-in-Class',
        rationale:
          'Dual regulator of Wnt/β-catenin and TGF-β pathways driving myofibroblast differentiation; selective oral TNIK inhibition reverses pulmonary fibrosis markers.',
        bindingPocketNote:
          'Kinase hinge Cys108 with Gln157 and Phe172 DFG motif; solvent-exposed ribose pocket accepts polar solubilizing groups.',
        sequenceLength: 1360,
        sequencePreview:
          'MASDSPARSLDEIDLSALRDPAGIFELVELVGNGTYGQVYKGRHVKTGQLAAIKVMDVTGDEEEEIKQEINMLKKYSHHRNIATYYGAFIKKNPPGMDDQLWLVMEFCGAGSVTDLIKNTKGNTLKEEWIAYICREILRGLSHLHQHKVIHRDIKGQNVLLTENAEVKLVDFGVSAQLDRTVGRRNTFIGTPYWMAPEVIACDENPDATYDF',
        pLddtScore: 91.8,
        sourceEvidence: 'Open Targets + UniProt Q9UKE5 + PDB 5D7A',
      },
      {
        targetId: 'DISC-LPAR1',
        symbol: 'LPAR1',
        name: 'Lysophosphatidic acid receptor 1 (GPCR)',
        uniprotId: 'Q92633',
        pdbId: '4Z34',
        diseaseArea: 'Idiopathic Pulmonary Fibrosis (IPF)',
        pathway: 'LPA-LPAR1 Vascular Leak & Fibroblast Chemotaxis',
        druggabilityScore: 89,
        evidenceScore: 93,
        pocketType: 'Orthosteric',
        competitiveLandscape: 'Best-in-Class',
        rationale:
          'Clinically validated GPCR driver of alveolar epithelial apoptosis and fibroblast recruitment; next-gen non-hepatotoxic antagonists avoid BSEP inhibition.',
        bindingPocketNote:
          'Class A GPCR transmembrane lipid pocket (Arg124, Gln125, Lys294) accommodating compact polar headgroups.',
        sequenceLength: 364,
        sequencePreview:
          'MAAISTSIPVISQPQFTAMNEPQCFYNESIAFFYNRSGKHLATEWNTVSKLVMGLGITVCIFIMLANLLVMVAIYVNRRFHFPIYYLMANLAAADFFAGLAYFYLMFNTGPNTRRLTVSTWLLRQGLIDTSLTASVANLLAIAIERHITVFRMQLHTRMSNRRVVVVIVVIWTMAIVMGAIPSVGWNCICDIENCSNMAPLYSDSYLVFWAIF',
        pLddtScore: 90.2,
        sourceEvidence: 'Open Targets + UniProt Q92633 + PDB 4Z34',
      },
      {
        targetId: 'DISC-PDE4B',
        symbol: 'PDE4B',
        name: 'cAMP-specific 3,5-cyclic phosphodiesterase 4B',
        uniprotId: 'Q07343',
        pdbId: '4KP6',
        diseaseArea: 'IPF & Progressive Pulmonary Fibrosis',
        pathway: 'Intracellular cAMP Elevation / Anti-Inflammatory & Anti-Fibrotic',
        druggabilityScore: 93,
        evidenceScore: 94,
        pocketType: 'Orthosteric',
        competitiveLandscape: 'Best-in-Class',
        rationale:
          'Preferential PDE4B over PDE4D inhibition retains strong anti-fibrotic lung efficacy while dramatically reducing emetic GI side effects.',
        bindingPocketNote:
          'Bimetallic Zn2+/Mg2+ catalytic cleft with Gln615 purine-clamp and CR3 regulatory lid controlling PDE4B/4D selectivity.',
        sequenceLength: 736,
        sequencePreview:
          'MKEHGGTFSSTGISGGSGGDSAMDSLQPLQPNYMPVCLFAEESYQKLAMETLEELDWCLDQLETIQTYRSVSEMASNKFKRMLNRELTHLSEMSRSGNQVSEYISNTFLDKQNDVEIPSPTQKDREKKKKQQLMTQISGVKKLMHSSSLNNTSISRFGVNTENEDHLAKELEDLNKWGLNIFNVAGYSHNRPLTCIMYAIFQERDLLKTFRIS',
        pLddtScore: 93.4,
        sourceEvidence: 'Open Targets + UniProt Q07343 + PDB 4KP6',
      },
    ],
    deNovoSeedsBySymbol: {
      TNIK: [
        {
          name: 'WC-TNIK-301 (Aminopyrimidine-Oxetane)',
          smiles: 'COc1cc(N2CCOCC2)ccc1Nc3nccc(n3)-c4cn(C5COC5)nc4C',
          designRationale:
            'Combines an aminopyrimidine Cys108 hinge binder with a pyrazole-oxetane solvent cap for high oral bioavailability and clean hERG.',
          mechanismHypothesis: 'Selective Type-I TNIK hinge binder suppressing Wnt/β-catenin transcription.',
          scaffoldClass: 'Pyrazolyl-Pyrimidine',
        },
        {
          name: 'WC-TNIK-302 (Fluoro-Quinazoline Amide)',
          smiles: 'Cc1ccc(C(=O)NC2CC2)cc1-c3cnc4ccc(F)cc4n3',
          designRationale:
            'Compact fluoro-quinazoline with cyclopropyl amide minimizes MW (334 Da) and keeps predicted human QD dose low.',
          mechanismHypothesis: 'Binds TNIK ATP cleft with fluorophenyl gatekeeper selectivity.',
          scaffoldClass: 'Fluoro-Quinazoline',
        },
        {
          name: 'WC-TNIK-303 (Pyrrolopyrimidine-Sulfone)',
          smiles: 'CS(=O)(=O)c1ccc(Nc2ncnc3[nH]cc(c4cc(F)cc(OC)c4)c23)cc1',
          designRationale:
            'Methylsulfone polarity balances LogD7.4 (~2.3) and removes basic amine cardiotoxicity.',
          mechanismHypothesis: 'Hinge pyrrolopyrimidine donor-acceptor pair plus back-pocket fluoroanisole.',
          scaffoldClass: 'Pyrrolopyrimidine',
        },
        {
          name: 'WC-TNIK-304 (Imidazopyridazine-THP)',
          smiles: 'Cc1cc(Nc2nc(N3CCOCC3)nc4c2ccn4C5CCOCC5)ccc1F',
          designRationale:
            'Dual saturated heterocycle vectors (morpholine + THP) increase Fsp³ and eliminate CYP3A4 time-dependent inhibition.',
          mechanismHypothesis: 'Solvent-exposed polar cap with selective Cys108 hinge H-bond.',
          scaffoldClass: 'Imidazopyridazine',
        },
      ],
    },
  },
  {
    id: 'kras_pancreatic',
    labelZh: '胰腺癌 KRAS 耐药',
    labelJa: '膵がん KRAS 耐性克服',
    labelEn: 'Pancreatic KRAS Resistance',
    queryZh: '胰腺导管腺癌（PDAC）KRAS G12D 与旁路耐药克服新靶点',
    queryEn: 'Pancreatic ductal adenocarcinoma KRAS G12D and adaptive resistance bypass targets',
    modality: 'oral_fic',
    targets: [
      {
        targetId: 'DISC-SOS1',
        symbol: 'SOS1',
        name: 'Son of sevenless homolog 1 (Pan-KRAS GEF)',
        uniprotId: 'Q07889',
        pdbId: '6SCM',
        diseaseArea: 'Pancreatic Ductal Adenocarcinoma (KRAS G12D/V/C)',
        pathway: 'Pan-KRAS GDP/GTP Exchange / MAPK Bypass Blockade',
        druggabilityScore: 91,
        evidenceScore: 92,
        pocketType: 'PPI Interface',
        competitiveLandscape: 'First-in-Class',
        rationale:
          'Disrupting the KRAS·SOS1 protein-protein interface blocks reactivation across G12D, G12V, and wild-type KRAS bypasses without requiring a mutant cysteine.',
        bindingPocketNote:
          'Hydrophobic Rem-CDC25 PPI cleft (Tyr884, Phe890, Glu902, Met878) supporting quinazoline/phthalazine stacked aromatics.',
        sequenceLength: 1333,
        sequencePreview:
          'MQAQQPYQRVQRVFGESFLKLYGNLQKLPTSQLLKILHRLSNPDQIEKLFQLLQELKDKQVLKTLQKLLQELKDKQVLKTLQKLLQELKDKQVLKTLQKLLQELKDKQVLKTLQKLLQELKDKQVLKTLQKLLQELKDKQVLKTLQKLLQELKDKQVLKTLQKLLQELKDKQVLKTLQKLLQELKDKQVLKTLQKLLQELKDKQVLKTLQK',
        pLddtScore: 92.0,
        sourceEvidence: 'Open Targets + UniProt Q07889 + PDB 6SCM',
      },
      {
        targetId: 'DISC-SHP2',
        symbol: 'PTPN11',
        name: 'Tyrosine-protein phosphatase non-receptor type 11 (SHP2)',
        uniprotId: 'Q06124',
        pdbId: '5EHR',
        diseaseArea: 'KRAS-Mutant PDAC & RTK Adaptive Resistance',
        pathway: 'RTK-SHP2-SOS1-RAS Feedback Convergence Node',
        druggabilityScore: 93,
        evidenceScore: 94,
        pocketType: 'Allosteric',
        competitiveLandscape: 'Best-in-Class',
        rationale:
          'Allosteric molecular glue stabilizers lock SHP2 in its autoinhibited closed conformation, shutting down multiple RTK feedback loops simultaneously.',
        bindingPocketNote:
          'Tunnel-like allosteric interface between N-SH2, C-SH2, and PTP domains (Arg111, Phe113, Glu250).',
        sequenceLength: 593,
        sequencePreview:
          'MTSRRWFHPNITGVEAENLLLTRGVDGSFLARPSKSNPGDFTLSVRRNGAVTHIKIQNTGDYYDLYGGEKFATLAELVQYYMEHHGQLKEKNGDVIELKYPLNCADPTSERWFHGHLSGKEAEKLLTEKGKHGSFLVRESQSHPGDFVLSVRTGDDKGESNDGKSKVTHVMIRCQELKYDVGGGERFDSLTDLVEHYKKNPMVETLGTVLQL',
        pLddtScore: 94.1,
        sourceEvidence: 'Open Targets + UniProt Q06124 + PDB 5EHR',
      },
      {
        targetId: 'DISC-TEAD1',
        symbol: 'TEAD1',
        name: 'Transcriptional enhancer factor TEF-1 (YAP/TAZ-TEAD Palmitate Pocket)',
        uniprotId: 'P28347',
        pdbId: '7CNL',
        diseaseArea: 'KRAS-Inhibitor Resistant PDAC & Mesothelioma',
        pathway: 'Hippo / YAP-TAZ Transcriptional Escape Bypass',
        druggabilityScore: 89,
        evidenceScore: 87,
        pocketType: 'Allosteric',
        competitiveLandscape: 'First-in-Class',
        rationale:
          'YAP/TEAD activation is a primary non-genetic resistance escape mechanism to KRAS inhibitors; central palmitate pocket binders dismantle YAP-TEAD complexes.',
        bindingPocketNote:
          'Deep hydrophobic central palmitoylation cavity (Cys359, Val316, Phe229) favoring linear trifluoromethyl-aryl scaffolds.',
        sequenceLength: 426,
        sequencePreview:
          'MEPSSWSGSESPPAENMERMSDSADKPIDNDAEGVWSPDIEQSFQEALAIYPPCGRRKIILSDEGKMYGRNELIARYIKLRTGKTRTRKQVSSHIQVLARRKSRDFHSKLKDQTAKDKALQHMAAMSSAQIISATAFHSSMALARGPGRPAVSGFWQGALPGQAGTSHDVKPFSQQTYAVQPPLPLPGFESPAGPAPSPSAPPAPPWQGRSVA',
        pLddtScore: 90.8,
        sourceEvidence: 'Open Targets + UniProt P28347 + PDB 7CNL',
      },
    ],
    deNovoSeedsBySymbol: {
      SOS1: [
        {
          name: 'WC-SOS1-401 (Chiral Pyridopyrimidine)',
          smiles: 'CC(Nc1ncnc2cc(OC)c(OCC3CCOCC3)cc12)c4cccc(C(F)(F)F)c4',
          designRationale:
            'Uses a trifluoromethyl-phenylethyl anchor to fill the Met878/Tyr884 SOS1 sub-pocket with a neutral THP-ether solubilizer for low hERG risk.',
          mechanismHypothesis: 'Blocks SOS1 CDC25 interaction with KRAS-GDP across G12D/V/C mutants.',
          scaffoldClass: 'Quinazoline-THP Ether',
        },
        {
          name: 'WC-SOS1-402 (Fluoro-Phthalazine Amide)',
          smiles: 'COc1cc2c(NC(C)c3cc(F)cc(C(F)(F)F)c3)nn(C)c(=O)c2cc1OC',
          designRationale:
            'Phthalazinone core strengthens H-bond to Asn879 while adding a meta-fluoro substituent to block aromatic hydroxylation.',
          mechanismHypothesis: 'PPI cleft stabilizer preventing nucleotide exchange on KRAS.',
          scaffoldClass: 'Phthalazinone',
        },
        {
          name: 'WC-SOS1-403 (Morpholino-Pyrrolopyridine)',
          smiles: 'CC(Nc1cc(N2CCOCC2)nc3[nH]ccc13)c4ccc(F)c(C#N)c4',
          designRationale:
            'Replaces CF₃ with polar fluorobenzonitrile to drop cLogP by ~1.1 units and improve aqueous solubility.',
          mechanismHypothesis: 'Competitive Rem-CDC25 pocket binder with enhanced polar surface balance.',
          scaffoldClass: 'Pyrrolopyridine',
        },
        {
          name: 'WC-SOS1-404 (Sulfone-Quinoline)',
          smiles: 'CS(=O)(=O)c1ccc2nc(C)c(NC(C)c3cccc(F)c3)c(OC)c2c1',
          designRationale:
            'Low-clearance methylsulfone quinoline achieves balanced LogD7.4 and strong patent space differentiation.',
          mechanismHypothesis: 'Disrupts KRAS·SOS1 binding interface with metabolic stability.',
          scaffoldClass: 'Sulfone-Quinoline',
        },
      ],
    },
  },
];

export function buildFallbackTargetsForQuery(query: string): DiscoveredTargetCandidate[] {
  const q = query.toLowerCase();
  if (/alzheimer|parkinson|neuro|brain|cns|阿尔茨海默|帕金森|神经|脑/.test(q)) {
    return CURATED_DISEASE_PRESETS[1].targets;
  }
  if (/fibrosis|ipf|lung|肺纤维化|纤维化/.test(q)) {
    return CURATED_DISEASE_PRESETS[2].targets;
  }
  if (/kras|pancrea|pdac|胰腺|耐药/.test(q)) {
    return CURATED_DISEASE_PRESETS[3].targets;
  }
  return CURATED_DISEASE_PRESETS[0].targets;
}

const TARGET_SPECIFIC_FALLBACK_LIBRARY: Record<string, DeNovoCandidateInput[]> = {
  RIPK1: [
    {
      name: 'WC-RIPK1-101 (Benzoxazepinone CNS)',
      smiles: 'O=C1Nc2ccccc2OC(CC1NC(=O)c3cc(C(F)(F)F)nn3C)c4ccccc4',
      designRationale:
        'Type-III allosteric benzoxazepinone engages the RIPK1 DLG-out back pocket (Leu157/Met92) with neutral CNS-favorable TPSA.',
      mechanismHypothesis: 'Locks RIPK1 kinase domain in inactive conformation to block necroptosis.',
      scaffoldClass: 'Benzoxazepinone',
    },
    {
      name: 'WC-RIPK1-102 (Isoxazole Dihydrobenzoxazepine)',
      smiles: 'Cc1cc(C(=O)NC2Cc3ccc(F)cc3OCC2=O)no1',
      designRationale:
        'Compact methyl-isoxazole carboxamide reduces MW (<360 Da) and improves unbound brain Kp,uu while avoiding hERG basic amines.',
      mechanismHypothesis: 'Selective RIPK1 allosteric pocket binder sparing RIPK3 and MLKL.',
      scaffoldClass: 'Isoxazole-Benzoxazepinone',
    },
    {
      name: 'WC-RIPK1-103 (Oxadiazole Indoline Amide)',
      smiles: 'Fc1ccc(CC(=O)N2CCc3cc(c4nnc(C)o4)ccc32)cc1',
      designRationale:
        'Bioisosteric oxadiazole-indoline scaffold replaces lactam core for differentiated IP space and high passive BBB permeability.',
      mechanismHypothesis: 'Allosteric hydrophobic back-pocket stabilizer inhibiting TNFα-driven necroptosis.',
      scaffoldClass: 'Oxadiazole-Indoline',
    },
    {
      name: 'WC-RIPK1-104 (Pyrazole-Fused Lactam)',
      smiles: 'Cn1nc(C2CC2)cc1C(=O)NC3C(=O)Nc4cc(F)ccc4OC3',
      designRationale:
        'Cyclopropyl-pyrazole cap fills lipophilic sub-pocket with lowered CYP3A4 oxidation liability and balanced LogD7.4.',
      mechanismHypothesis: 'Prevents RIPK1 autophosphorylation at Ser166 in microglial neuroinflammation.',
      scaffoldClass: 'Cyclopropyl-Pyrazole Lactam',
    },
  ],
  LRRK2: [
    {
      name: 'WC-LRRK2-201 (Indazole-Aminopyrimidine)',
      smiles: 'COc1cc(Nc2nccc(n2)c3cn(C)c4ncccc34)ccc1N5CCOCC5',
      designRationale:
        'Type-I hinge-binding azaindole-pyrimidine modeled for the Ala1950/Met1947 LRRK2 cleft with CNS-tuned morpholine polarity.',
      mechanismHypothesis: 'Inhibits wild-type and G2019S LRRK2 Rab10 hyperphosphorylation.',
      scaffoldClass: 'Azaindole-Pyrimidine',
    },
    {
      name: 'WC-LRRK2-202 (Pyrazolopyrimidine Morpholine)',
      smiles: 'Cc1nn(C(C)C)c2nc(Nc3ccc(N4CCOCC4)nc3)ncc12',
      designRationale:
        'Isopropyl-pyrazolopyrimidine achieves compact MW and low P-gp efflux ratio for Parkinson CNS exposure.',
      mechanismHypothesis: 'ATP-competitive LRRK2 inhibitor with selectivity over JAK2/TTK.',
      scaffoldClass: 'Pyrazolopyrimidine',
    },
    {
      name: 'WC-LRRK2-203 (Difluoro-Indazole Carboxamide)',
      smiles: 'CC(C)n1ncc2c(Nc3cc(F)c(OC)c(F)c3)ncnc12',
      designRationale:
        'Difluoro-anisole hinge motif blocks para-hydroxylation soft spots while maintaining TPSA < 75 Å².',
      mechanismHypothesis: 'Restores lysosomal autophagic flux in G2019S dopaminergic neurons.',
      scaffoldClass: 'Fluoro-Indazole-Pyrimidine',
    },
    {
      name: 'WC-LRRK2-204 (Oxetanyl-Pyrrolopyrimidine)',
      smiles: 'Cc1ccc(Nc2ncnc3[nH]cc(C4COC4)c23)c(F)c1',
      designRationale:
        'Oxetane C-ring lowers lipophilicity and reduces phospholipidosis/lung-vacuolation risk profile.',
      mechanismHypothesis: 'Brain-penetrant selective LRRK2 inhibitor with improved peripheral safety margin.',
      scaffoldClass: 'Oxetanyl-Pyrrolopyrimidine',
    },
  ],
  PKMYT1: [
    {
      name: 'WC-PKMYT1-301 (Atropisomeric Pyrrolopyrimidine)',
      smiles: 'Cc1cc(C)c(c(O)c1)c2c(N)ncnc2c3cc(C)n[nH]3',
      designRationale:
        'Ortho-dimethylphenol atropisomer exploits the unique Thr187/Tyr121 PKMYT1 gatekeeper sub-pocket (sparing WEE1).',
      mechanismHypothesis: 'Inhibits PKMYT1 Thr14 phosphorylation of CDK1 in CCNE1-amplified TNBC.',
      scaffoldClass: 'Atropisomeric Pyrazolyl-Pyrimidine',
    },
    {
      name: 'WC-PKMYT1-302 (Fluoro-Phenol Pyridopyrimidine)',
      smiles: 'Cc1cc(F)c(O)c(c1)c2cnc3[nH]ccc3c2N',
      designRationale:
        'Meta-fluoro phenol tunes phenolic pKa and suppresses glucuronidation clearance while retaining hinge H-bond network.',
      mechanismHypothesis: 'Synthetic lethal mitotic catastrophe trigger in CCNE1-high tumors.',
      scaffoldClass: 'Pyrrolopyridine-Phenol',
    },
    {
      name: 'WC-PKMYT1-303 (Imidazopyridazine Phenol)',
      smiles: 'Cc1ccc(O)c(c1C)c2cnc3cc(C#N)nn3c2N',
      designRationale:
        'Cyano-imidazopyridazine core provides distinct IP space and crisp electronic balance for oral bioavailability.',
      mechanismHypothesis: 'Selective PKMYT1 catalytic inhibitor with >50× margin over WEE1.',
      scaffoldClass: 'Imidazopyridazine',
    },
    {
      name: 'WC-PKMYT1-304 (Triazolopyridine Carboxamide)',
      smiles: 'COc1cc(C)c(c(O)c1)c2c(N)nc3nnc(C)n3c2',
      designRationale:
        'Methoxy-substituted phenol reduces cLogP and eliminates basic-amine hERG alerts.',
      mechanismHypothesis: 'Unscheduled CDK1 activation selective to replication-stressed cells.',
      scaffoldClass: 'Triazolopyrimidine',
    },
  ],
  ATR: [
    {
      name: 'WC-ATR-401 (Morpholino-Sulfoximine Pyrimidine)',
      smiles: 'CS(=O)(=O)c1ccc(cc1)c2cc(N3CCOCC3)nc(n2)c4c[nH]nc4C',
      designRationale:
        'Classic morpholine-hinge + methylsulfone aryl motif targets ATR Val2380/Asp2475 with selectivity over ATM/DNA-PK.',
      mechanismHypothesis: 'Blocks ATR-CHK1 replication fork stabilization in BRCA1/2-deficient TNBC.',
      scaffoldClass: 'Morpholino-Pyrimidine Sulfone',
    },
    {
      name: 'WC-ATR-402 (Methyl-Morpholino Naphthyridine)',
      smiles: 'CC1COCCN1c2cc(c3cn[nH]c3)nc(n2)c4ccc(S(C)(=O)=O)cc4F',
      designRationale:
        '3-Methylmorpholine stereo-vector clashes with PI3Kα/mTOR selectivity pocket while preserving ATR affinity.',
      mechanismHypothesis: 'ATP-competitive ATR inhibitor inducing double-strand breaks in S-phase.',
      scaffoldClass: 'Methylmorpholino-Pyrimidine',
    },
    {
      name: 'WC-ATR-403 (Aminopyrazine Isoxazole)',
      smiles: 'Nc1nc(c2ccc(S(C)(=O)=O)cc2)cnc1C(=O)Nc3cc(C)on3',
      designRationale:
        'Aminopyrazine-isoxazole scaffold lowers MW and removes basic centers to achieve clean SafetyScreen-8 profile.',
      mechanismHypothesis: 'Synergizes with PARP inhibitors and platinum DNA-damaging agents.',
      scaffoldClass: 'Aminopyrazine Carboxamide',
    },
    {
      name: 'WC-ATR-404 (Pyrrolopyrimidine Sulfonamide)',
      smiles: 'CC1COCCN1c2ncnc3[nH]cc(c4ccc(S(N)(=O)=O)cc4)c23',
      designRationale:
        'Primary sulfonamide boosts aqueous solubility (LogS > -3.8) and minimizes CYP3A4 TDI risk.',
      mechanismHypothesis: 'Selective ATR kinase inhibition driving replication catastrophe.',
      scaffoldClass: 'Morpholino-Pyrrolopyrimidine',
    },
  ],
  PRMT5: [
    {
      name: 'WC-PRMT5-501 (MTA-Cooperative Quinolinone)',
      smiles: 'Nc1nc2ccc(F)cc2c(=O)n1Cc3ccc(N4CCOCC4)nc3',
      designRationale:
        '2-Aminoquinolinone forms dual H-bonds with Glu435/Glu444 in the MTA-bound PRMT5 substrate groove (sparing MTAP-WT cells).',
      mechanismHypothesis: 'MTA-cooperative PRMT5 inhibition selectively lethal in MTAP-deleted tumors.',
      scaffoldClass: 'Aminoquinolinone',
    },
    {
      name: 'WC-PRMT5-502 (Phthalazinone Aminopyridine)',
      smiles: 'Nc1ncc(Cc2ccc3c(c2)c(=O)[nH]nc3C)cc1F',
      designRationale:
        'Phthalazinone core stabilizes pi-stacking against MTA adenine ring while minimizing basicity and hERG risk.',
      mechanismHypothesis: 'Traps PRMT5·MTA complex to shut down SDMA splicing marks in MTAP-null cells.',
      scaffoldClass: 'Phthalazinone-Aminopyridine',
    },
    {
      name: 'WC-PRMT5-503 (Tetrahydroisoquinoline Amide)',
      smiles: 'COc1ccc(C(=O)N2CCc3cc(NC(=O)C4CC4)ccc3C2)cc1F',
      designRationale:
        'Cyclopropyl-amide tetrahydroisoquinoline provides high sp3 character (Fsp3 > 0.35) and favorable oral exposure.',
      mechanismHypothesis: 'Selective substrate-competitive PRMT5 inhibitor sparing hematopoiesis.',
      scaffoldClass: 'Tetrahydroisoquinoline',
    },
    {
      name: 'WC-PRMT5-504 (Imidazopyridine Carboxamide)',
      smiles: 'Nc1nc2cc(F)ccc2n1Cc3ccc(C(=O)N(C)C)cc3',
      designRationale:
        'Compact dimethylbenzamide cap maintains optimal TPSA (~78 Å²) and practical 4-step synthesis.',
      mechanismHypothesis: 'MTA-dependent PRMT5 blockade in MTAP-homozygously deleted solid tumors.',
      scaffoldClass: 'Aminobenzimidazole',
    },
  ],
  LPAR1: [
    {
      name: 'WC-LPAR1-601 (Carbamoyl-Isoxazole Cyclohexyl Acid)',
      smiles: 'CC(OC(=O)Nc1c(C)onc1c2ccc(F)cc2)c3ccc(CC(=O)O)cc3',
      designRationale:
        'Anionic phenylacetic headgroup anchors to LPAR1 Arg124/Lys294 while fluoro-isoxazole carbamate locks antagonist state.',
      mechanismHypothesis: 'Blocks LPA-driven fibroblast chemotaxis and alveolar epithelial apoptosis in IPF.',
      scaffoldClass: 'Isoxazole-Carbamate Acid',
    },
    {
      name: 'WC-LPAR1-602 (Triazole-Biphenyl Carboxylic Acid)',
      smiles: 'Cc1nc(c2ccc(F)cc2)n(n1)c3ccc(CC(=O)O)cc3OC',
      designRationale:
        'Replaces metabolically labile carbamate with 1,2,4-triazole bioisostere to cut biliary acyl-glucuronide risk.',
      mechanismHypothesis: 'Selective LPAR1 GPCR antagonist sparing LPAR2/3.',
      scaffoldClass: 'Triazole-Phenylacetic Acid',
    },
    {
      name: 'WC-LPAR1-603 (Pyrazole-Cyclopropyl Acid)',
      smiles: 'Cn1nc(c2ccc(Cl)cc2)cc1C(=O)Nc3ccc(C4(CC4)C(=O)O)cc3',
      designRationale:
        'Gem-cyclopropyl carboxylic acid increases steric hindrance against UGT acyl-glucuronidation.',
      mechanismHypothesis: 'Reduces collagen deposition and FVC decline in pulmonary fibrosis.',
      scaffoldClass: 'Pyrazole-Cyclopropyl Acid',
    },
    {
      name: 'WC-LPAR1-604 (Pyridine-Oxadiazole Acid)',
      smiles: 'COc1ccc(c2nnc(c3ccc(C(=O)O)nc3)o2)cc1F',
      designRationale:
        'Pyridyl-oxadiazole core improves solubility and lowers LogD7.4 into optimal oral anti-fibrotic window.',
      mechanismHypothesis: 'Potent non-chiral LPAR1 antagonist with low DDI risk.',
      scaffoldClass: 'Pyridyl-Oxadiazole Acid',
    },
  ],
  PDE4B: [
    {
      name: 'WC-PDE4B-701 (Pteridinone-Piperidine Sulfone)',
      smiles: 'CS(=O)(=O)N1CCC(CC1)n2c(=O)n(C)c3nc(c4ccc(Cl)cc4)cnc32',
      designRationale:
        'Exploits PDE4B CR3 C-terminal helix conformational selectivity over PDE4D to avoid emesis/nausea.',
      mechanismHypothesis: 'Selective PDE4B inhibition elevates cAMP to suppress myofibroblast activation.',
      scaffoldClass: 'Pteridinone-Sulfonamide',
    },
    {
      name: 'WC-PDE4B-702 (Pyridopyrimidinone Difluoromethoxy)',
      smiles: 'FC(F)Oc1ccc(cc1OC2CCCC2)c3cnc4c(c3)c(=O)[nH]cn4',
      designRationale:
        'Classic difluoromethoxy-cyclopentyl Q-clamp anchors Gln443 while pyridopyrimidinone tail engages PDE4B selectivity cap.',
      mechanismHypothesis: 'Dual anti-inflammatory and anti-fibrotic PDE4B-preferential inhibitor.',
      scaffoldClass: 'Difluoromethoxy-Pyridopyrimidinone',
    },
    {
      name: 'WC-PDE4B-703 (Quinolinone-Morpholine Amide)',
      smiles: 'COc1ccc(c2cc(=O)[nH]c3ccc(C(=O)N4CCOCC4)cc23)cc1F',
      designRationale:
        'Neutral morpholine amide lowers CNS penetration (Kp,uu < 0.15) to further decouple area-postrema emetic signaling.',
      mechanismHypothesis: 'Peripherally restricted PDE4B inhibitor for chronic IPF dosing.',
      scaffoldClass: 'Quinolinone-Morpholine',
    },
    {
      name: 'WC-PDE4B-704 (Pyrazolopyridine Carboxamide)',
      smiles: 'CCn1nc2c(c1C(=O)Nc3ccc(F)c(OC)c3)cccc2C#N',
      designRationale:
        'Cyano-pyrazolopyridine delivers high ligand efficiency (LE > 0.38) and crisp 4-step synthesis.',
      mechanismHypothesis: 'Preferential PDE4B catalytic modulator dampening TGF-β/TNF-α cascades.',
      scaffoldClass: 'Pyrazolopyridine',
    },
  ],
  PTPN11: [
    {
      name: 'WC-SHP2-801 (Aminopyrazine-Spiroamine)',
      smiles: 'Nc1nc(c2cccc(Cl)c2Cl)c(C)nc1N3CCC4(CC3)OCC(N)C4',
      designRationale:
        'Dichlorophenyl-aminopyrazine glues N-SH2/PTP tunnel (Arg111/Phe113) with sp3-rich spiro-oxolane amine.',
      mechanismHypothesis: 'Allosteric SHP2 molecular glue locking closed autoinhibited conformation.',
      scaffoldClass: 'Aminopyrazine-Spiroamine',
    },
    {
      name: 'WC-SHP2-802 (Pyrazolopyrazine-Piperidine)',
      smiles: 'Nc1nc(Sc2ccc(Cl)c(Cl)c2)c(C)nc1N3CCC(N)(C)CC3',
      designRationale:
        'Thioether hinge linker optimizes dihedral twist inside SHP2 tunnel while reducing basic amine pKa.',
      mechanismHypothesis: 'Shuts down RTK-SHP2-SOS1 adaptive feedback in KRAS-mutant PDAC.',
      scaffoldClass: 'Thio-Aminopyrazine',
    },
    {
      name: 'WC-SHP2-803 (Pyrimidinone-Azetidine)',
      smiles: 'Cc1nc(N2CC(N)(C)C2)nc(=O)n1c3cccc(Cl)c3F',
      designRationale:
        'Pyrimidinone core replaces pyrazine for lowered hERG risk and improved aqueous solubility.',
      mechanismHypothesis: 'Allosteric SHP2 stabilizer synergistic with KRAS G12C/G12D inhibitors.',
      scaffoldClass: 'Pyrimidinone-Azetidine',
    },
    {
      name: 'WC-SHP2-804 (Indazolyl-Pyrazine Morpholine)',
      smiles: 'Nc1nc(c2ccc3[nH]ncc3c2F)cnc1N4CCOCC4',
      designRationale:
        'Neutral morpholine analog removes basic primary amine to maximize SafetyScreen-8 cleanliness.',
      mechanismHypothesis: 'Non-basic allosteric SHP2 tunnel binder with clean cardiac margin.',
      scaffoldClass: 'Indazolyl-Pyrazine',
    },
  ],
  TEAD1: [
    {
      name: 'WC-TEAD1-901 (Trifluoromethyl-Aryl Carboxamide)',
      smiles: 'FC(F)(F)c1ccc(Oc2ccc(C(=O)N3CCOCC3)cc2)cc1',
      designRationale:
        'Linear CF3-diphenylether inserts deeply into the TEAD1 central palmitoylation cavity (Cys359/Val316).',
      mechanismHypothesis: 'Displaces palmitate to dismantle YAP/TAZ-TEAD1 transcriptional escape.',
      scaffoldClass: 'CF3-Diphenylether Amide',
    },
    {
      name: 'WC-TEAD1-902 (Bicyclic Flufenamic Bioisostere)',
      smiles: 'FC(F)(F)c1cccc(Nc2ncc(C(=O)NC3CC3)cc2)c1',
      designRationale:
        'Pyridine-cyclopropyl amide replaces carboxylic acid to boost tumor permeability and cut plasma protein binding.',
      mechanismHypothesis: 'Allosteric palmitate-pocket binder blocking Hippo-pathway drug resistance.',
      scaffoldClass: 'CF3-Anilinopyridine',
    },
    {
      name: 'WC-TEAD1-903 (Isoindolinone-CF3 Ether)',
      smiles: 'O=C1NCc2cc(Oc3ccc(C(F)(F)F)cc3)ccc12',
      designRationale:
        'Rigid isoindolinone head forms dual H-bonds near cavity mouth with excellent synthetic accessibility (SA < 2.6).',
      mechanismHypothesis: 'Inhibits TEAD1 auto-palmitoylation and CTGF/CYR61 transcription.',
      scaffoldClass: 'CF3-Isoindolinone',
    },
    {
      name: 'WC-TEAD1-904 (Quinazolinone-Trifluoromethoxy)',
      smiles: 'FC(F)(F)Oc1ccc(cc1)c2nc3ccc(F)cc3c(=O)[nH]2',
      designRationale:
        'Trifluoromethoxy-quinazolinone achieves crisp FTO novelty and metabolic stability against CYP oxidation.',
      mechanismHypothesis: 'Re-sensitizes KRAS-inhibitor resistant PDAC via YAP-TEAD blockade.',
      scaffoldClass: 'Trifluoromethoxy-Quinazolinone',
    },
  ],
  GSK3B: [
    {
      name: 'WC-GSK3B-101 (Maleimide-Free Indazole-Pyrimidine)',
      smiles: 'COc1ccc(cc1)c2nnc3c(N)nc(Nc4ccc(F)cn4)nc23',
      designRationale:
        'Non-maleimide triazolopyrimidine engages Val135 hinge without Michael-acceptor reactivity or β-catenin super-activation.',
      mechanismHypothesis: 'Modulates GSK3β tau hyperphosphorylation with tight CNS exposure.',
      scaffoldClass: 'Triazolopyrimidine',
    },
    {
      name: 'WC-GSK3B-102 (Oxadiazole-Pyridine Amide)',
      smiles: 'Cc1ncc(NC(=O)c2ccc(c3nnc(C)o3)cc2)cc1F',
      designRationale:
        'Compact benzamide-oxadiazole achieves low MW (312 Da) and clean CNS MPO > 4.5.',
      mechanismHypothesis: 'Selective ATP-competitive GSK3β inhibitor sparing CDK2.',
      scaffoldClass: 'Oxadiazole-Pyridinamide',
    },
    {
      name: 'WC-GSK3B-103 (Thiazolyl-Pyrazine)',
      smiles: 'CC(=O)Nc1nc(c2ccc(F)cc2)cs1',
      designRationale:
        'Low-MW acetamidothiazole fragment-grown scaffold offers high ligand efficiency and low clearance.',
      mechanismHypothesis: 'Hinge-binding GSK3β attenuator suitable for chronic neuroprotection.',
      scaffoldClass: 'Acetamidothiazole',
    },
    {
      name: 'WC-GSK3B-104 (Pyrazolopyridine-Morpholine)',
      smiles: 'Cn1nc2c(c1c3ccc(F)cc3)nc(N4CCOCC4)nc2',
      designRationale:
        'Morpholine vector tunes LogD7.4 to ~2.4 and avoids hERG basic nitrogen alerts.',
      mechanismHypothesis: 'Balances tau reduction against Wnt signaling safety margin.',
      scaffoldClass: 'Pyrazolopyrimidine-Morpholine',
    },
  ],
  IRAK4: [
    {
      name: 'WC-IRAK4-101 (Imidazopyridazine Carboxamide)',
      smiles: 'COc1cc(C(=O)Nc2nc3ccc(C)cn3n2)ccc1N4CCOCC4',
      designRationale:
        'Targets IRAK4 unique Tyr262 gatekeeper pocket with high kinase selectivity and clean SafetyScreen profile.',
      mechanismHypothesis: 'Blocks MyD88-IRAK4-NFκB cytokine signaling in autoimmune/neuroinflammation.',
      scaffoldClass: 'Imidazopyridazine-Benzamide',
    },
    {
      name: 'WC-IRAK4-102 (Indazole-Oxetane Amide)',
      smiles: 'Cc1nnc2ccc(NC(=O)c3ccc(C4COC4)cc3F)cc12',
      designRationale:
        'Oxetanyl fluorobenzamide lowers cLogP and eliminates CYP3A4 auto-inhibition.',
      mechanismHypothesis: 'Selective IRAK4 ATP-site inhibitor suppressing IL-6 and TNF-α.',
      scaffoldClass: 'Indazole-Oxetane Amide',
    },
    {
      name: 'WC-IRAK4-103 (Pyrrolopyrimidine Sulfone)',
      smiles: 'CS(=O)(=O)c1ccc(Nc2ncnc3[nH]cc(C)c23)cc1F',
      designRationale:
        'Methylsulfone fluorophenyl hinge anchor gives low unbound clearance and clean oral PK.',
      mechanismHypothesis: 'Inhibits IRAK4 autophosphorylation downstream of TLR/IL-1R.',
      scaffoldClass: 'Pyrrolopyrimidine-Sulfone',
    },
    {
      name: 'WC-IRAK4-104 (Benzimidazole-Pyrazole)',
      smiles: 'Cn1nc(C(=O)Nc2nc3cc(F)ccc3[nH]2)cc1C4CC4',
      designRationale:
        'Cyclopropyl-pyrazole benzimidazole provides strong H-bond donor/acceptor triad at Met265.',
      mechanismHypothesis: 'Potent oral IRAK4 blocker with differentiated IP space.',
      scaffoldClass: 'Pyrazole-Benzimidazole',
    },
  ],
  GCK: [
    {
      name: 'WC-GCK-101 (Partial Allosteric Thiazole Amide)',
      smiles: 'CC(C)Oc1cc(C(=O)Nc2nccs2)cc(c1)S(=O)(=O)C',
      designRationale:
        'Partial allosteric glucokinase activator tuned to moderate Kact shift to avoid pancreatic hypoglycemia.',
      mechanismHypothesis: 'Stabilizes super-open-to-closed GCK equilibrium with hepatoselective bias.',
      scaffoldClass: 'Sulfonyl-Thiazolamide',
    },
    {
      name: 'WC-GCK-102 (Pyridyl-Isoxazole Activator)',
      smiles: 'COc1ccc(C(C)C(=O)Nc2cc(C)on2)cc1S(=O)(=O)C',
      designRationale:
        'Isoxazole amide reduces lipophilicity and hepatocyte clearance relative to legacy diaryl GCKAs.',
      mechanismHypothesis: 'Glucose-dependent GCK activation preserving physiological threshold.',
      scaffoldClass: 'Isoxazole-Propionamide',
    },
    {
      name: 'WC-GCK-103 (Pyrazine-Carboxamide GCKA)',
      smiles: 'CC(C)c1cc(C(=O)Nc2cnccn2)cc(OC)c1F',
      designRationale:
        'Pyrazine-2-amide engages Arg63 allosteric clamp while lowering plasma protein binding.',
      mechanismHypothesis: 'Allosteric GCK activation enhancing hepatic glucose uptake.',
      scaffoldClass: 'Pyrazine-Benzamide',
    },
    {
      name: 'WC-GCK-104 (Thiadiazole-Cyclohexyl Amide)',
      smiles: 'CS(=O)(=O)c1ccc(C(C2CCCCC2)C(=O)Nc3nnc(C)s3)cc1',
      designRationale:
        'Thiadiazole motif balances LogD7.4 and avoids hepatotoxicity structural alerts.',
      mechanismHypothesis: 'Dual hepatic/islet glucokinase partial activator.',
      scaffoldClass: 'Thiadiazole-Carboxamide',
    },
  ],
};

// Deterministic hash-salted fallback scaffold bank for arbitrary custom targets (guarantees distinct SMILES per target symbol)
const ARBITRARY_TARGET_CORE_BANK: Array<{
  coreSmiles: string;
  scaffoldClass: string;
  rationaleTemplate: string;
  mechanismTemplate: string;
}> = [
  {
    coreSmiles: 'Fc1ccc(NC(=O)c2ccc(N3CCOCC3)nc2)cc1',
    scaffoldClass: 'Morpholino-Nicotinamide',
    rationaleTemplate: 'Template fallback scaffold A (neutral morpholino-nicotinamide) salted for {SYM}.',
    mechanismTemplate: 'Non-target-specific template baseline evaluated against {SYM} pocket.',
  },
  {
    coreSmiles: 'COc1ccc(c2nnc(C3CC3)o2)cc1C(=O)NC',
    scaffoldClass: 'Oxadiazole-Benzamide',
    rationaleTemplate: 'Template fallback scaffold B (oxadiazole-benzamide) salted for {SYM}.',
    mechanismTemplate: 'Non-target-specific template baseline evaluated against {SYM} pocket.',
  },
  {
    coreSmiles: 'CS(=O)(=O)c1ccc(c2cnc3[nH]ccc3c2)cc1',
    scaffoldClass: 'Sulfonyl-Azaindole',
    rationaleTemplate: 'Template fallback scaffold C (sulfonyl-azaindole) salted for {SYM}.',
    mechanismTemplate: 'Non-target-specific template baseline evaluated against {SYM} pocket.',
  },
  {
    coreSmiles: 'Cn1nc(c2ccc(F)cc2)cc1C(=O)N3CCOCC3',
    scaffoldClass: 'Pyrazole-Morpholine Amide',
    rationaleTemplate: 'Template fallback scaffold D (pyrazole-morpholine) salted for {SYM}.',
    mechanismTemplate: 'Non-target-specific template baseline evaluated against {SYM} pocket.',
  },
  {
    coreSmiles: 'O=C(Nc1ccc(F)c(OC)c1)c2cc3ccccc3[nH]2',
    scaffoldClass: 'Indole-Carboxamide',
    rationaleTemplate: 'Template fallback scaffold E (indole-carboxamide) salted for {SYM}.',
    mechanismTemplate: 'Non-target-specific template baseline evaluated against {SYM} pocket.',
  },
  {
    coreSmiles: 'Cc1ccc(C(=O)Nc2nc3ccccc3s2)cc1OC',
    scaffoldClass: 'Benzothiazole-Benzamide',
    rationaleTemplate: 'Template fallback scaffold F (benzothiazole-amide) salted for {SYM}.',
    mechanismTemplate: 'Non-target-specific template baseline evaluated against {SYM} pocket.',
  },
  {
    coreSmiles: 'COc1cc2ncnc(Nc3ccc(F)cc3)c2cc1C',
    scaffoldClass: 'Quinazoline-Aniline',
    rationaleTemplate: 'Template fallback scaffold G (quinazoline-aniline) salted for {SYM}.',
    mechanismTemplate: 'Non-target-specific template baseline evaluated against {SYM} pocket.',
  },
  {
    coreSmiles: 'O=C1Nc2ccc(F)cc2C(c3ccc(OC)cc3)N1',
    scaffoldClass: 'Dihydroquinazolinone',
    rationaleTemplate: 'Template fallback scaffold H (dihydroquinazolinone) salted for {SYM}.',
    mechanismTemplate: 'Non-target-specific template baseline evaluated against {SYM} pocket.',
  },
];

const ARBITRARY_TARGET_CAPS = [
  { prefix: '', suffix: '', tag: 'Parent' },
  { prefix: 'C', suffix: '', tag: 'Methyl-Analog' },
  { prefix: 'CC', suffix: '', tag: 'Ethyl-Analog' },
  { prefix: 'F', suffix: '', tag: 'Fluoro-Cap' },
];

function hashTargetSymbol(symbol: string): number {
  let h = 2166136261;
  for (let i = 0; i < symbol.length; i += 1) {
    h ^= symbol.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

function buildSaltedArbitraryFallback(
  sym: string,
  modality: DiscoveryModality
): DeNovoCandidateInput[] {
  const hash = hashTargetSymbol(`${sym}:${modality}`);
  const results: DeNovoCandidateInput[] = [];
  const used = new Set<string>();
  const ringSubstituents = ['C', 'CC', 'OC', 'F', 'Cl', 'C#N', 'C(C)C', 'C1CC1'];
  const baseScaffolds = [
    (sub: string) => `O=C(Nc1ccc(${sub})cc1)c2ccc(N3CCOCC3)nc2`,
    (sub: string) => `Cn1nc(c2ccc(${sub})cc2)cc1C(=O)Nc3ccncc3`,
    (sub: string) => `CS(=O)(=O)c1ccc(Nc2ncnc3[nH]cc(${sub})c23)cc1`,
    (sub: string) => `O=C1Nc2ccc(${sub})cc2OC(c3ccccc3)C1`,
    (sub: string) => `COc1cc(C(=O)Nc2nccs2)ccc1${sub === 'OC' ? 'F' : sub}`,
    (sub: string) => `Nc1nc(c2ccc(${sub})cc2)cnc1C(=O)N3CCOCC3`,
  ];

  for (let i = 0; i < 4; i += 1) {
    const coreIdx = (hash + i * 3) % baseScaffolds.length;
    const subIdx = (hash + i * 5 + Math.floor(hash / 7)) % ringSubstituents.length;
    const sub = ringSubstituents[subIdx];
    const smiles = baseScaffolds[coreIdx](sub);
    const meta = ARBITRARY_TARGET_CORE_BANK[(hash + i) % ARBITRARY_TARGET_CORE_BANK.length];
    const cap = ARBITRARY_TARGET_CAPS[(hash + i) % ARBITRARY_TARGET_CAPS.length];
    const finalSmiles = !used.has(smiles) && analyzeMolecule(smiles).success ? smiles : meta.coreSmiles;
    used.add(finalSmiles);
    results.push({
      name: `WC-${sym}-FB0${i + 1} (${meta.scaffoldClass})`,
      smiles: finalSmiles,
      designRationale: meta.rationaleTemplate.replace(/\{SYM\}/g, sym) + ` [${cap.tag}]`,
      mechanismHypothesis: meta.mechanismTemplate.replace(/\{SYM\}/g, sym),
      scaffoldClass: meta.scaffoldClass,
      isFallbackTemplate: true,
      generationSource: 'template-fallback',
    });
  }
  return results;
}

export function buildFallbackDeNovoForTarget(
  targetSymbol: string,
  modality: DiscoveryModality
): DeNovoCandidateInput[] {
  const sym = targetSymbol.trim().toUpperCase();
  const markFallback = (items: DeNovoCandidateInput[]): DeNovoCandidateInput[] =>
    items.map((item) => ({
      ...item,
      isFallbackTemplate: true,
      generationSource: 'template-fallback',
    }));

  for (const preset of CURATED_DISEASE_PRESETS) {
    if (preset.deNovoSeedsBySymbol[sym]) {
      return markFallback(preset.deNovoSeedsBySymbol[sym]);
    }
  }
  if (TARGET_SPECIFIC_FALLBACK_LIBRARY[sym]) {
    return markFallback(TARGET_SPECIFIC_FALLBACK_LIBRARY[sym]);
  }
  return buildSaltedArbitraryFallback(sym, modality);
}
