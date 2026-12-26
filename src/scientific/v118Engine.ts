import { analyzeMolecule } from './smiles';
import { computeHumanDoseAndTi } from './clinicalDoseAndSketcher';
import { computePatentNovelty } from './discoveryEngine';
import { computeSafetyPharmacology } from './preclinicalEngine';
import { evaluateBcsAndFormulation, evaluateResistanceAndParalogProfile } from './v115Engine';
import { generateProcessChemAndRfq, simulatePopPkAndPhase1Escalation } from './v116Engine';
import { analyzeStereochemistry, simulateIndGlpToxAndGantt } from './v117Engine';
import type { DockingSimulationResult } from './docking';
import type { CandidateEvaluation, ProteinTarget } from './types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round(v: number, digits = 2): number {
  const f = 10 ** digits;
  return Math.round(v * f) / f;
}

// ============================================================================
// 1. Covalent Warhead Kinetics (k_inact / K_I) & Reversible-Covalent Lab
// ============================================================================

export type WarheadId =
  | 'acrylamide'
  | 'cyanoacrylamide'
  | 'chloroacetamide'
  | 'propiolamide'
  | 'vinylsulfonamide'
  | 'nitrile';

export interface WarheadSpec {
  id: WarheadId;
  name: string;
  reversibility: 'Irreversible' | 'Reversible-Covalent';
  smilesFragment: string;
  targetResidues: string;
  baseKInactPerMin: number;
  baseGshHalfLifeMin: number; // higher = cleaner / less off-target thiol reactivity
  selectivityBonus: number;
  clinicalPrecedent: string;
}

export const WARHEAD_LIBRARY: WarheadSpec[] = [
  {
    id: 'acrylamide',
    name: 'Acrylamide (α,β-Unsaturated Amide)',
    reversibility: 'Irreversible',
    smilesFragment: 'NC(=O)C=C',
    targetResidues: 'Cys (EGFR C797, BTK C481, KRAS G12C)',
    baseKInactPerMin: 0.42,
    baseGshHalfLifeMin: 310,
    selectivityBonus: 18,
    clinicalPrecedent: 'Osimertinib, Ibrutinib, Sotorasib',
  },
  {
    id: 'cyanoacrylamide',
    name: 'Cyanoacrylamide (Reversible-Covalent)',
    reversibility: 'Reversible-Covalent',
    smilesFragment: 'NC(=O)C(C#N)=C',
    targetResidues: 'Non-catalytic Cys (BTK, FGFR4, RSK2)',
    baseKInactPerMin: 0.28,
    baseGshHalfLifeMin: 520,
    selectivityBonus: 26,
    clinicalPrecedent: 'Rilzabrutinib (PRN1008)',
  },
  {
    id: 'propiolamide',
    name: 'Propiolamide / Butynamide (Alkyne)',
    reversibility: 'Irreversible',
    smilesFragment: 'NC(=O)C#CC',
    targetResidues: 'Cys (BTK C481, JAK3 C909)',
    baseKInactPerMin: 0.21,
    baseGshHalfLifeMin: 640,
    selectivityBonus: 24,
    clinicalPrecedent: 'Acalabrutinib, Tirabrutinib',
  },
  {
    id: 'vinylsulfonamide',
    name: 'Vinylsulfonamide',
    reversibility: 'Irreversible',
    smilesFragment: 'NS(=O)(=O)C=C',
    targetResidues: 'Cys / Lys (Proteases, Kinases)',
    baseKInactPerMin: 0.56,
    baseGshHalfLifeMin: 180,
    selectivityBonus: 8,
    clinicalPrecedent: 'Preclinical / Phase I Kinase Probes',
  },
  {
    id: 'nitrile',
    name: 'Nitrile / Peptidomimetic Cyanide',
    reversibility: 'Reversible-Covalent',
    smilesFragment: 'CC#N',
    targetResidues: 'Catalytic Cys / Ser (Mpro C145, DPP4, Cathepsin K)',
    baseKInactPerMin: 0.19,
    baseGshHalfLifeMin: 980,
    selectivityBonus: 28,
    clinicalPrecedent: 'Nirmatrelvir (Paxlovid), Saxagliptin',
  },
  {
    id: 'chloroacetamide',
    name: 'Chloroacetamide (High-Reactivity Probe)',
    reversibility: 'Irreversible',
    smilesFragment: 'NC(=O)CCl',
    targetResidues: 'Exposed Cys (Chemoproteomics Tool)',
    baseKInactPerMin: 1.35,
    baseGshHalfLifeMin: 24,
    selectivityBonus: -22,
    clinicalPrecedent: 'Chemical Probe Only (High Off-Target GSH Risk)',
  },
];

export interface WarheadComparisonRow {
  warheadId: WarheadId;
  name: string;
  reversibility: 'Irreversible' | 'Reversible-Covalent';
  kiNm: number;
  kInactPerMin: number;
  kInactOverKiM1s1: number; // M^-1 s^-1
  gshHalfLifeMin: number;
  proteomeSelectivityScore: number; // 0-100
  clinicalPrecedent: string;
  recommended: boolean;
}

export interface CovalentOccupancyPoint {
  hour: number;
  irreversiblePct: number;
  reversibleCovalentPct: number;
  nonCovalentPct: number;
}

export interface CovalentWarheadReport {
  moleculeName: string;
  smiles: string;
  targetSymbol: string;
  detectedNativeWarhead: WarheadId | null;
  selectedWarhead: WarheadSpec;
  kiNm: number;
  kInactPerMin: number;
  kInactOverKiM1s1: number;
  gshHalfLifeMin: number;
  proteomeSelectivityScore: number;
  proteinTurnoverHalfLifeH: number;
  reactivityClass: 'OPTIMAL_TUNED' | 'HYPER_REACTIVE_RISK' | 'LOW_REACTIVITY' | 'NON_COVALENT_VIRTUAL';
  warheadComparisons: WarheadComparisonRow[];
  occupancyCurve: CovalentOccupancyPoint[];
  designDirectives: string[];
}

export function detectNativeWarhead(smiles: string): WarheadId | null {
  const s = smiles || '';
  if (/C\(C#N\)=C|C=C\(C#N\)/i.test(s)) return 'cyanoacrylamide';
  if (/S\(=O\)\(=O\)C=C|C=CS\(=O\)\(=O\)/i.test(s)) return 'vinylsulfonamide';
  if (/C\(=O\)C=C|C=CC\(=O\)/i.test(s)) return 'acrylamide';
  if (/C\(=O\)C#C|C#CC\(=O\)/i.test(s)) return 'propiolamide';
  if (/C\(=O\)CCl|ClCC\(=O\)/i.test(s)) return 'chloroacetamide';
  if (/C#N/.test(s)) return 'nitrile';
  return null;
}

export function swapWarheadInSmiles(smiles: string, targetWarheadId: WarheadId): string {
  const targetSpec = WARHEAD_LIBRARY.find((w) => w.id === targetWarheadId) ?? WARHEAD_LIBRARY[0];
  let next = smiles.trim();
  // Replace common existing covalent electrophile motifs first
  if (/NC\(=O\)C\(C#N\)=C/.test(next)) {
    next = next.replace(/NC\(=O\)C\(C#N\)=C/, targetSpec.smilesFragment);
  } else if (/NC\(=O\)C=C/.test(next)) {
    next = next.replace(/NC\(=O\)C=C/, targetSpec.smilesFragment);
  } else if (/C=CC\(=O\)N/.test(next)) {
    const rev = targetSpec.smilesFragment.startsWith('N')
      ? targetSpec.smilesFragment.slice(1) + 'N'
      : targetSpec.smilesFragment;
    next = next.replace(/C=CC\(=O\)N/, rev);
  } else if (/NC\(=O\)C#CC/.test(next)) {
    next = next.replace(/NC\(=O\)C#CC/, targetSpec.smilesFragment);
  } else if (/NC\(=O\)CCl/.test(next)) {
    next = next.replace(/NC\(=O\)CCl/, targetSpec.smilesFragment);
  } else if (/NS\(=O\)\(=O\)C=C/.test(next)) {
    next = next.replace(/NS\(=O\)\(=O\)C=C/, targetSpec.smilesFragment);
  } else {
    // Append cleanly onto an aromatic carbon if non-covalent parent
    const aromaticIdx = next.indexOf('c1');
    if (aromaticIdx >= 0 && next.length < 180) {
      next = `${next.slice(0, aromaticIdx + 2)}(${targetSpec.smilesFragment})${next.slice(aromaticIdx + 2)}`;
    } else {
      next = `${next}${targetSpec.smilesFragment}`;
    }
  }
  const parsed = analyzeMolecule(next);
  return parsed.success ? parsed.descriptors.canonicalSmiles : smiles;
}

export function evaluateCovalentWarheadKinetics(
  smiles: string,
  moleculeName: string,
  target: ProteinTarget,
  selectedWarheadId?: WarheadId
): CovalentWarheadReport {
  const parsed = analyzeMolecule(smiles);
  const mw = parsed.success ? parsed.descriptors.molecularWeight : 420;
  const logP = parsed.success ? parsed.descriptors.logP : 3.2;
  const tpsa = parsed.success ? parsed.descriptors.tpsa : 78;

  const detectedNativeWarhead = detectNativeWarhead(smiles);
  const targetText = `${target.symbol} ${target.name} ${target.bindingPocketNote}`.toLowerCase();
  const hasPocketCys = /cys|c797|g12c|c145|c481|covalent|共价/.test(targetText);

  const effectiveId: WarheadId =
    selectedWarheadId ??
    detectedNativeWarhead ??
    (/mpro|protease|c145/.test(targetText) ? 'nitrile' : 'acrylamide');

  const selectedWarhead =
    WARHEAD_LIBRARY.find((w) => w.id === effectiveId) ?? WARHEAD_LIBRARY[0];

  // Estimate non-covalent binding Ki (nM) from physicochemical fit + pocket complementarity
  const sizePenalty = Math.abs(mw - 410) * 0.14;
  const lipoFactor = clamp(1.15 - Math.abs(logP - 3.1) * 0.18, 0.55, 1.25);
  const pocketBonus = hasPocketCys ? 0.55 : 1.35;
  const baseKiNm = round(clamp((38 + sizePenalty) * (1 / lipoFactor) * pocketBonus, 4.5, 420), 1);

  // Protein resynthesis turnover half-life (hours): KRAS ~24h, EGFR ~18h, BTK ~16h, Mpro/viral ~8h, metabolic ~14h
  const proteinTurnoverHalfLifeH = /kras/.test(targetText)
    ? 24
    : /egfr/.test(targetText)
      ? 18
      : /mpro|sars/.test(targetText)
        ? 8
        : 16;

  const evalRow = (spec: WarheadSpec): WarheadComparisonRow => {
    const stericShift = spec.id === 'cyanoacrylamide' ? 1.12 : spec.id === 'nitrile' ? 0.92 : 1.0;
    const kiNm = round(clamp(baseKiNm * stericShift, 3.0, 500), 1);
    const elecTune = clamp(1 + (tpsa - 75) * 0.0025, 0.78, 1.28);
    const kInactPerMin = round(spec.baseKInactPerMin * elecTune * (hasPocketCys ? 1.15 : 0.7), 3);
    // k_inact / K_I in M^-1 s^-1: (kInactPerMin / 60) / (kiNm * 1e-9)
    const kInactOverKiM1s1 = Math.round((kInactPerMin / 60) / (kiNm * 1e-9));
    const gshHalfLifeMin = Math.round(spec.baseGshHalfLifeMin * clamp(1.1 - logP * 0.03, 0.72, 1.18));
    const efficiencyComponent = clamp(Math.log10(Math.max(100, kInactOverKiM1s1)) * 13.5, 10, 72);
    const gshSafetyComponent = clamp(Math.log10(Math.max(10, gshHalfLifeMin)) * 14, 5, 42);
    const proteomeSelectivityScore = Math.round(
      clamp(efficiencyComponent * 0.45 + gshSafetyComponent + spec.selectivityBonus, 14, 96)
    );
    return {
      warheadId: spec.id,
      name: spec.name,
      reversibility: spec.reversibility,
      kiNm,
      kInactPerMin,
      kInactOverKiM1s1,
      gshHalfLifeMin,
      proteomeSelectivityScore,
      clinicalPrecedent: spec.clinicalPrecedent,
      recommended: false,
    };
  };

  const warheadComparisons = WARHEAD_LIBRARY.map(evalRow);
  const bestRow = [...warheadComparisons].sort(
    (a, b) => b.proteomeSelectivityScore - a.proteomeSelectivityScore
  )[0];
  if (bestRow) bestRow.recommended = true;

  const activeRow =
    warheadComparisons.find((r) => r.warheadId === selectedWarhead.id) ?? warheadComparisons[0];

  const reactivityClass: CovalentWarheadReport['reactivityClass'] = !detectedNativeWarhead && !selectedWarheadId
    ? 'NON_COVALENT_VIRTUAL'
    : activeRow.gshHalfLifeMin < 60
      ? 'HYPER_REACTIVE_RISK'
      : activeRow.kInactOverKiM1s1 >= 40000 && activeRow.gshHalfLifeMin >= 180
        ? 'OPTIMAL_TUNED'
        : 'LOW_REACTIVITY';

  // Simulate 0-48h target occupancy curves (assuming oral plasma t1/2 ~ 6h, Cmax ~ 250 nM)
  const hours = [0, 1, 2, 4, 8, 12, 18, 24, 36, 48];
  const kDeg = Math.LN2 / proteinTurnoverHalfLifeH; // h^-1 target protein resynthesis
  const kElim = Math.LN2 / 6.0; // h^-1 plasma clearance
  const occupancyCurve: CovalentOccupancyPoint[] = hours.map((h) => {
    if (h === 0) {
      return { hour: 0, irreversiblePct: 0, reversibleCovalentPct: 0, nonCovalentPct: 0 };
    }
    const cPlasmaNm = 320 * (Math.exp(-kElim * h) - Math.exp(-1.4 * h));
    const nonCov = (cPlasmaNm / (cPlasmaNm + activeRow.kiNm)) * 100;
    // Irreversible: rapid engagement up to ~95% then decays at protein resynthesis rate kDeg
    const peakEngage = clamp(1 - Math.exp(-(activeRow.kInactPerMin * 60 * 0.45) * Math.min(h, 4)), 0, 0.97);
    const irrev = h <= 3 ? peakEngage * 100 : peakEngage * 100 * Math.exp(-kDeg * (h - 3));
    // Reversible-covalent: slower off-rate (residence time ~12h), avoids permanent haptenization
    const revCov =
      h <= 2.5
        ? Math.min(92, peakEngage * 92)
        : Math.max(nonCov, 88 * Math.exp(-(Math.LN2 / 14) * (h - 2.5)));
    return {
      hour: h,
      irreversiblePct: round(clamp(irrev, 0, 99), 1),
      reversibleCovalentPct: round(clamp(revCov, 0, 99), 1),
      nonCovalentPct: round(clamp(nonCov, 0, 99), 1),
    };
  });

  const designDirectives: string[] = [];
  if (activeRow.gshHalfLifeMin < 60) {
    designDirectives.push(
      `GSH t½ (${activeRow.gshHalfLifeMin} min) indicates hyper-reactive electrophile risk; attenuate via α-substituted acrylamide, butynamide, or reversible cyanoacrylamide.`
    );
  } else {
    designDirectives.push(
      `Intrinsic thiol stability (GSH t½ = ${activeRow.gshHalfLifeMin} min) maintains clean whole-proteome selectivity while driving k_inact/K_I = ${activeRow.kInactOverKiM1s1.toLocaleString()} M⁻¹s⁻¹.`
    );
  }
  designDirectives.push(
    selectedWarhead.reversibility === 'Reversible-Covalent'
      ? `Reversible-covalent adduct avoids permanent protein haptenization (idiosyncratic immunogenicity) while sustaining >65% occupancy through 12–18 h.`
      : `Irreversible engagement decouples PD duration from plasma t½, tracking ${target.symbol} de novo resynthesis (t½ ≈ ${proteinTurnoverHalfLifeH} h).`
  );
  if (!hasPocketCys) {
    designDirectives.push(
      `${target.symbol} is primarily a non-covalent pocket; evaluate covalent warheads only if targeting a proximal mutated/non-catalytic Cys or Lys residue.`
    );
  }

  return {
    moleculeName,
    smiles,
    targetSymbol: target.symbol,
    detectedNativeWarhead,
    selectedWarhead,
    kiNm: activeRow.kiNm,
    kInactPerMin: activeRow.kInactPerMin,
    kInactOverKiM1s1: activeRow.kInactOverKiM1s1,
    gshHalfLifeMin: activeRow.gshHalfLifeMin,
    proteomeSelectivityScore: activeRow.proteomeSelectivityScore,
    proteinTurnoverHalfLifeH,
    reactivityClass,
    warheadComparisons,
    occupancyCurve,
    designDirectives,
  };
}

// ============================================================================
// 2. On-Target Safety, Organ Expression Atlas & Human Genetics Profiler
// ============================================================================

export type OnTargetRiskTier = 'LOW' | 'MODERATE' | 'HIGH';

export interface OrganExpressionItem {
  organ: string;
  expressionScore: number; // 0-100 normalized GTEx TPM scale
  safetyFlag: OnTargetRiskTier;
  clinicalNote: string;
}

export interface MechanismLiabilityItem {
  organ: string;
  adverseEvent: string;
  severity: OnTargetRiskTier;
  biomarkerMonitoring: string;
}

export interface OnTargetSafetyReport {
  targetSymbol: string;
  targetName: string;
  pliScore: number; // gnomAD pLI 0.00 - 1.00
  gwasEvidenceTier:
    | 'Tier 1 — Causal Human Genetics'
    | 'Tier 2 — GWAS + eQTL Supported'
    | 'Tier 3 — Pathway / Preclinical Evidence';
  geneticSupportScore: number; // 0-100
  overallOnTargetRisk: OnTargetRiskTier;
  organExpression: OrganExpressionItem[];
  mechanismLiabilities: MechanismLiabilityItem[];
  preIndSummary: string;
}

export function evaluateOnTargetSafetyProfile(target: ProteinTarget): OnTargetSafetyReport {
  const sym = target.symbol.toUpperCase();
  const txt = `${target.symbol} ${target.name} ${target.diseaseArea} ${target.pathway}`.toLowerCase();

  if (/GCK/.test(sym) || /glucokinase/.test(txt)) {
    return {
      targetSymbol: target.symbol,
      targetName: target.name,
      pliScore: 0.94,
      gwasEvidenceTier: 'Tier 1 — Causal Human Genetics',
      geneticSupportScore: 96,
      overallOnTargetRisk: 'MODERATE',
      organExpression: [
        { organ: 'Pancreas (β-cell)', expressionScore: 92, safetyFlag: 'MODERATE', clinicalNote: 'Primary glucose-sensing organ; over-activation lowers glycemic threshold' },
        { organ: 'Liver', expressionScore: 88, safetyFlag: 'LOW', clinicalNote: 'Hepatic glycogen synthesis & postprandial glucose uptake' },
        { organ: 'Brain / CNS', expressionScore: 28, safetyFlag: 'LOW', clinicalNote: 'Hypothalamic glucose-sensing neurons (keep Kp,uu low)' },
        { organ: 'GI / Skin', expressionScore: 14, safetyFlag: 'LOW', clinicalNote: 'Minimal enterocyte expression' },
        { organ: 'Heart', expressionScore: 6, safetyFlag: 'LOW', clinicalNote: 'Negligible cardiac expression' },
        { organ: 'Bone Marrow', expressionScore: 8, safetyFlag: 'LOW', clinicalNote: 'No hematologic liability' },
        { organ: 'Kidney', expressionScore: 12, safetyFlag: 'LOW', clinicalNote: 'Low renal tubular expression' },
        { organ: 'Lung', expressionScore: 9, safetyFlag: 'LOW', clinicalNote: 'Minimal pulmonary expression' },
      ],
      mechanismLiabilities: [
        {
          organ: 'Pancreas / Endocrine',
          adverseEvent: 'Mechanism-based hypoglycemia (especially fasting / sulfonylurea co-therapy)',
          severity: 'MODERATE',
          biomarkerMonitoring: 'Continuous glucose monitoring (CGM), fasting insulin/C-peptide & clamp study',
        },
        {
          organ: 'Liver',
          adverseEvent: 'Transient triglyceride elevation / hepatic steatosis with full agonists',
          severity: 'MODERATE',
          biomarkerMonitoring: 'Fasting TG, ALT/AST, MRI-PDFF liver fat in 12-week Phase II',
        },
      ],
      preIndSummary:
        'Tier 1 human genetics (MODY2 LoF & GCK-HI GoF mutations) confirms causal T2DM link (pLI 0.94); key on-target monitoring is fasting hypoglycemia and hepatic triglycerides.',
    };
  }

  if (/EGFR/.test(sym)) {
    return {
      targetSymbol: target.symbol,
      targetName: target.name,
      pliScore: 0.99,
      gwasEvidenceTier: 'Tier 1 — Causal Human Genetics',
      geneticSupportScore: 95,
      overallOnTargetRisk: 'HIGH',
      organExpression: [
        { organ: 'GI / Skin', expressionScore: 90, safetyFlag: 'HIGH', clinicalNote: 'High WT-EGFR in keratinocytes & gut epithelium drives acneiform rash / diarrhea' },
        { organ: 'Lung', expressionScore: 72, safetyFlag: 'MODERATE', clinicalNote: 'Alveolar repair; monitor for interstitial lung disease (ILD / pneumonitis)' },
        { organ: 'Liver', expressionScore: 54, safetyFlag: 'LOW', clinicalNote: 'Hepatocyte regeneration pathway' },
        { organ: 'Kidney', expressionScore: 48, safetyFlag: 'LOW', clinicalNote: 'Tubular Mg²⁺ reabsorption (hypomagnesemia watch)' },
        { organ: 'Brain / CNS', expressionScore: 22, safetyFlag: 'LOW', clinicalNote: 'Brain-penetrant agents still require WT-sparing selectivity' },
        { organ: 'Heart', expressionScore: 18, safetyFlag: 'LOW', clinicalNote: 'Low baseline expression; monitor QTc/LVEF' },
        { organ: 'Bone Marrow', expressionScore: 15, safetyFlag: 'LOW', clinicalNote: 'Low direct marrow expression' },
        { organ: 'Pancreas', expressionScore: 34, safetyFlag: 'LOW', clinicalNote: 'Ductal epithelium' },
      ],
      mechanismLiabilities: [
        {
          organ: 'Skin / GI Tract',
          adverseEvent: 'WT-EGFR inhibition causes Grade 2–3 acneiform rash, paronychia & diarrhea',
          severity: 'HIGH',
          biomarkerMonitoring: 'Mutant/WT cellular IC50 ratio (target >20×) + dermatology/GI prophylaxis',
        },
        {
          organ: 'Lung',
          adverseEvent: 'Interstitial lung disease (ILD) / pneumonitis (class risk ~2–4%)',
          severity: 'MODERATE',
          biomarkerMonitoring: 'Baseline & serial HRCT + SpO2 / pulmonary symptom screening',
        },
      ],
      preIndSummary:
        'Tier 1 oncogenic driver (pLI 0.99); primary on-target liability is WT-EGFR skin/GI toxicity and ILD, requiring >20× mutant-over-WT selectivity.',
    };
  }

  if (/KRAS|BRAF/.test(sym)) {
    return {
      targetSymbol: target.symbol,
      targetName: target.name,
      pliScore: 0.97,
      gwasEvidenceTier: 'Tier 1 — Causal Human Genetics',
      geneticSupportScore: 94,
      overallOnTargetRisk: 'MODERATE',
      organExpression: [
        { organ: 'GI / Skin', expressionScore: 76, safetyFlag: 'MODERATE', clinicalNote: 'MAPK pathway signaling in epithelial crypts; diarrhea/rash risk' },
        { organ: 'Liver', expressionScore: 58, safetyFlag: 'MODERATE', clinicalNote: 'Hepatic transaminase elevation observed in clinical MAPK/KRAS trials' },
        { organ: 'Bone Marrow', expressionScore: 64, safetyFlag: 'MODERATE', clinicalNote: 'Progenitor proliferation sensitive to pan-RAS/RAF blockade' },
        { organ: 'Lung', expressionScore: 55, safetyFlag: 'LOW', clinicalNote: 'Primary tumor tissue context' },
        { organ: 'Heart', expressionScore: 46, safetyFlag: 'LOW', clinicalNote: 'Monitor LVEF when combined with MEK inhibitors' },
        { organ: 'Brain / CNS', expressionScore: 52, safetyFlag: 'LOW', clinicalNote: 'Synaptic MAPK signaling' },
        { organ: 'Kidney', expressionScore: 44, safetyFlag: 'LOW', clinicalNote: 'Moderate ubiquitous expression' },
        { organ: 'Pancreas', expressionScore: 49, safetyFlag: 'LOW', clinicalNote: 'Exocrine/ductal signaling' },
      ],
      mechanismLiabilities: [
        {
          organ: 'GI / Liver',
          adverseEvent: 'MAPK-driven diarrhea & Grade 3 ALT/AST elevations (enhanced post-checkpoint therapy)',
          severity: 'MODERATE',
          biomarkerMonitoring: 'Weekly LFTs (ALT/AST/Bilirubin) in Cycles 1–2; mutant-specific targeting minimizes WT tox',
        },
        {
          organ: 'Bone Marrow / Skin',
          adverseEvent: 'Paradoxical MAPK activation (for Type I RAF) or mild cytopenias (pan-RAS)',
          severity: 'MODERATE',
          biomarkerMonitoring: 'CBC differential + pERK PBMC pharmacodynamic assay',
        },
      ],
      preIndSummary:
        'Tier 1 somatic driver genetics (pLI 0.97); allele-specific targeting (G12C / V600E) preserves wide therapeutic window while monitoring LFTs and GI tolerability.',
    };
  }

  if (/MPRO|SARS|VIR/.test(sym) || /coronavirus|viral/.test(txt)) {
    return {
      targetSymbol: target.symbol,
      targetName: target.name,
      pliScore: 0.05,
      gwasEvidenceTier: 'Tier 1 — Causal Human Genetics',
      geneticSupportScore: 98,
      overallOnTargetRisk: 'LOW',
      organExpression: [
        { organ: 'Lung', expressionScore: 5, safetyFlag: 'LOW', clinicalNote: 'Exogenous viral protease — zero human orthologue expression' },
        { organ: 'Liver', expressionScore: 4, safetyFlag: 'LOW', clinicalNote: 'Screen human Cathepsin L/B cross-reactivity only' },
        { organ: 'Heart', expressionScore: 2, safetyFlag: 'LOW', clinicalNote: 'No human homolog' },
        { organ: 'Brain / CNS', expressionScore: 2, safetyFlag: 'LOW', clinicalNote: 'No human homolog' },
        { organ: 'Bone Marrow', expressionScore: 2, safetyFlag: 'LOW', clinicalNote: 'No human homolog' },
        { organ: 'GI / Skin', expressionScore: 3, safetyFlag: 'LOW', clinicalNote: 'No human homolog' },
        { organ: 'Kidney', expressionScore: 2, safetyFlag: 'LOW', clinicalNote: 'No human homolog' },
        { organ: 'Pancreas', expressionScore: 2, safetyFlag: 'LOW', clinicalNote: 'No human homolog' },
      ],
      mechanismLiabilities: [
        {
          organ: 'Systemic / Protease Cross-Reactivity',
          adverseEvent: 'Low on-target liability (viral target); primary risk is off-target host Cathepsin L/B or CYP3A4 booster DDI',
          severity: 'LOW',
          biomarkerMonitoring: 'Human cysteine protease counter-screen (CatL/CatB/CatS IC50 >10 µM)',
        },
      ],
      preIndSummary:
        'Exogenous viral target with minimal host on-target toxicity risk; prioritize host cysteine protease selectivity and CYP3A4 DDI clean profile.',
    };
  }

  // General pathway-aware profile (PPARG, GLP1R, WEE1, NLRP3, custom UniProt/OpenTargets)
  const isOncology = /cancer|tumor|nsclc|tnbc|melanoma|kinase|wee1|parp|cdk/.test(txt);
  const isCns = /alzheimer|parkinson|cns|neuro|brain|nlrp3|trem2/.test(txt);
  const isMetabolic = /diabetes|pparg|glp1r|nash|metabolic|obesity/.test(txt);

  return {
    targetSymbol: target.symbol,
    targetName: target.name,
    pliScore: isOncology ? 0.91 : isCns ? 0.78 : 0.64,
    gwasEvidenceTier: isMetabolic || isOncology ? 'Tier 1 — Causal Human Genetics' : 'Tier 2 — GWAS + eQTL Supported',
    geneticSupportScore: isMetabolic ? 90 : isOncology ? 86 : 79,
    overallOnTargetRisk: isOncology ? 'MODERATE' : 'LOW',
    organExpression: [
      { organ: 'Liver', expressionScore: isMetabolic ? 74 : 42, safetyFlag: isMetabolic ? 'MODERATE' : 'LOW', clinicalNote: isMetabolic ? 'Primary metabolic regulator; monitor LFTs & lipids' : 'Baseline hepatic clearance organ' },
      { organ: 'Bone Marrow', expressionScore: isOncology ? 78 : 22, safetyFlag: isOncology ? 'HIGH' : 'LOW', clinicalNote: isOncology ? 'Rapidly dividing progenitors sensitive to cell-cycle blockade' : 'Low hematologic expression' },
      { organ: 'GI / Skin', expressionScore: isOncology ? 64 : isMetabolic ? 58 : 30, safetyFlag: isMetabolic ? 'MODERATE' : 'LOW', clinicalNote: isMetabolic ? 'Incretin/GI motility modulation (nausea/emesis titration)' : 'Moderate mucosal expression' },
      { organ: 'Brain / CNS', expressionScore: isCns ? 86 : 24, safetyFlag: isCns ? 'MODERATE' : 'LOW', clinicalNote: isCns ? 'Primary efficacy compartment; monitor neurobehavioral FOB' : 'Low CNS expression' },
      { organ: 'Heart', expressionScore: /pparg/.test(txt) ? 56 : 20, safetyFlag: /pparg/.test(txt) ? 'MODERATE' : 'LOW', clinicalNote: /pparg/.test(txt) ? 'Fluid retention / plasma volume expansion watch' : 'Low cardiac expression' },
      { organ: 'Kidney', expressionScore: /pparg/.test(txt) ? 62 : 28, safetyFlag: 'LOW', clinicalNote: 'Renal electrolyte & fluid balance check' },
      { organ: 'Pancreas', expressionScore: isMetabolic ? 76 : 22, safetyFlag: 'LOW', clinicalNote: isMetabolic ? 'Islet secretory / incretin responsiveness' : 'Low baseline expression' },
      { organ: 'Lung', expressionScore: 31, safetyFlag: 'LOW', clinicalNote: 'Moderate stromal expression' },
    ],
    mechanismLiabilities: isOncology
      ? [
          {
            organ: 'Bone Marrow',
            adverseEvent: 'Reversible neutropenia / thrombocytopenia at peak exposures',
            severity: 'HIGH',
            biomarkerMonitoring: 'Intermittent dosing schedule (e.g., 5d on / 2d off) + serial CBC monitoring',
          },
          {
            organ: 'GI Tract',
            adverseEvent: 'Mild-to-moderate nausea / mucositis',
            severity: 'MODERATE',
            biomarkerMonitoring: 'Prophylactic anti-emetics & GI safety tracking in Phase I',
          },
        ]
      : [
          {
            organ: isMetabolic ? 'GI / Fluid Balance' : isCns ? 'CNS / Neurobehavioral' : 'Systemic',
            adverseEvent: isMetabolic
              ? 'GI nausea/satiety (GLP1R) or fluid retention/weight shift (PPARG)'
              : isCns
                ? 'On-target sedation / microglial modulation monitoring'
                : 'Target-pathway homeostatic feedback modulation',
            severity: 'MODERATE',
            biomarkerMonitoring: isMetabolic
              ? 'Step-up dose titration + BNP/body weight & fasting metabolic panel'
              : 'Irwin / FOB neurobehavioral safety battery + CSF biomarker',
          },
        ],
    preIndSummary: `${target.symbol} carries ${
      isMetabolic || isOncology ? 'Tier 1' : 'Tier 2'
    } genetic validation with ${isOncology ? 'moderate marrow/GI' : 'manageable'} on-target safety profile; monitor mechanism biomarkers in 28-day GLP & FIH.`,
  };
}

// ============================================================================
// 3. 100 ns Molecular Dynamics (MD) Stability & Trajectory Simulator
// ============================================================================

export interface MdTrajectoryFrame {
  frameIndex: number;
  timeNs: number;
  ligandRmsdA: number;
  mmGbsaKcal: number;
  ligandOffset: [number, number, number];
  ligandRotDelta: [number, number, number];
  pocketBreathScale: number;
}

export interface MdResidueOccupancy {
  residueId: string;
  residueLabel: string;
  interactionType: string;
  occupancyPct: number;
  meanDistanceA: number;
}

export interface MdTrajectorySimulationResult {
  moleculeName: string;
  targetSymbol: string;
  totalDurationNs: number;
  meanRmsdA: number;
  maxRmsdA: number;
  finalRmsdA: number;
  meanMmGbsaKcal: number;
  stabilityVerdict: 'STABLE_LOCKED' | 'MODERATE_BREATHING' | 'UNSTABLE_DRIFT';
  frames: MdTrajectoryFrame[];
  residueContacts: MdResidueOccupancy[];
}

export function simulateMdTrajectory100Ns(
  docking: DockingSimulationResult,
  evaluation: CandidateEvaluation,
  target: ProteinTarget
): MdTrajectorySimulationResult {
  const topPose = docking.poses[0];
  const baseAff = topPose?.affinityKcalMol ?? -7.5;
  const rotBonds = evaluation.descriptors.rotatableBonds;
  const hbd = evaluation.descriptors.hBondDonors;
  const hba = evaluation.descriptors.hBondAcceptors;

  // Deterministic seed from moleculeId + targetId
  let hash = 2166136261;
  const seedKey = `${docking.moleculeId}:${target.targetId}`;
  for (let i = 0; i < seedKey.length; i++) {
    hash ^= seedKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const seededNoise = (step: number) => {
    const x = Math.sin((hash & 0xffff) * 0.017 + step * 1.73) * 10000;
    return (x - Math.floor(x)) * 2 - 1; // -1..1
  };

  // Stability profile driven by affinity, rotatable bond entropy, and H-bond anchoring
  const anchorStrength = clamp((-baseAff - 5.5) * 0.25 + (hbd + hba * 0.5) * 0.06, 0.2, 1.4);
  const flexPenalty = clamp(rotBonds * 0.08, 0.05, 0.95);
  const eqRmsd = clamp(1.1 + flexPenalty - anchorStrength * 0.45, 0.65, 3.15);

  const frameCount = 21; // 0, 5, 10, ..., 100 ns
  const frames: MdTrajectoryFrame[] = [];
  for (let i = 0; i < frameCount; i++) {
    const timeNs = i * 5;
    const equilRamp = 1 - Math.exp(-timeNs / 14);
    const n1 = seededNoise(i * 3 + 1);
    const n2 = seededNoise(i * 3 + 2);
    const n3 = seededNoise(i * 3 + 3);
    const drift = eqRmsd > 2.3 ? (timeNs / 100) * 0.55 : 0;
    const ligandRmsdA =
      i === 0 ? 0.0 : round(clamp(eqRmsd * equilRamp + n1 * 0.22 + drift, 0.35, 4.2), 2);
    const mmGbsaKcal = round(
      baseAff * 4.4 - 6.5 + (ligandRmsdA - 1.1) * 3.8 + n2 * 2.1,
      1
    );
    const amp = clamp(ligandRmsdA * 0.14, 0.02, 0.48);
    frames.push({
      frameIndex: i,
      timeNs,
      ligandRmsdA,
      mmGbsaKcal,
      ligandOffset: [round(n1 * amp, 3), round(n2 * amp * 0.85, 3), round(n3 * amp, 3)],
      ligandRotDelta: [round(n2 * amp * 0.35, 3), round(n3 * amp * 0.45, 3), round(n1 * amp * 0.3, 3)],
      pocketBreathScale: round(1 + Math.sin((timeNs / 100) * Math.PI * 4) * 0.025 + n3 * 0.008, 4),
    });
  }

  const nonZeroFrames = frames.slice(1);
  const meanRmsdA = round(
    nonZeroFrames.reduce((s, f) => s + f.ligandRmsdA, 0) / nonZeroFrames.length,
    2
  );
  const maxRmsdA = round(Math.max(...nonZeroFrames.map((f) => f.ligandRmsdA)), 2);
  const finalRmsdA = frames[frames.length - 1].ligandRmsdA;
  const meanMmGbsaKcal = round(
    frames.reduce((s, f) => s + f.mmGbsaKcal, 0) / frames.length,
    1
  );

  const stabilityVerdict: MdTrajectorySimulationResult['stabilityVerdict'] =
    meanRmsdA <= 1.65 && maxRmsdA <= 2.25
      ? 'STABLE_LOCKED'
      : meanRmsdA <= 2.35
        ? 'MODERATE_BREATHING'
        : 'UNSTABLE_DRIFT';

  const residueContacts: MdResidueOccupancy[] = docking.residues.map((res, idx) => {
    const baseOcc =
      res.interactionType === 'Covalent'
        ? 98
        : res.interactionType === 'H-Bond'
          ? 86
          : res.interactionType === 'Pi-Stacking'
            ? 78
            : 72;
    const rmsdLoss = Math.max(0, (meanRmsdA - 1.0) * 18);
    const jitter = seededNoise(idx + 50) * 6;
    const occupancyPct = Math.round(clamp(baseOcc - rmsdLoss + jitter, 24, 99));
    const meanDistanceA = round(
      clamp(res.distanceAngstrom + (100 - occupancyPct) * 0.012, 1.75, 4.6),
      2
    );
    return {
      residueId: res.id,
      residueLabel: res.label,
      interactionType: res.interactionType,
      occupancyPct,
      meanDistanceA,
    };
  });

  return {
    moleculeName: docking.moleculeName,
    targetSymbol: target.symbol,
    totalDurationNs: 100,
    meanRmsdA,
    maxRmsdA,
    finalRmsdA,
    meanMmGbsaKcal,
    stabilityVerdict,
    frames,
    residueContacts,
  };
}

// ============================================================================
// 4. Executive Go/No-Go 6-Slide Briefing Deck Aggregator
// ============================================================================

export interface ExecutiveBriefingDeckData {
  generatedDate: string;
  moleculeName: string;
  smiles: string;
  formula: string;
  targetSymbol: string;
  targetName: string;
  diseaseArea: string;
  boardVerdict:
    | 'GO — ADVANCE TO IND-ENABLING'
    | 'CONDITIONAL GO — TARGETED DE-RISKING'
    | 'HOLD — OPTIMIZE LIABILITIES';
  compositeScore: number;
  totalCandidatesScreened: number;
  // Slide 1: Target & Genetics
  onTargetSafety: OnTargetSafetyReport;
  // Slide 2: Structure, Stereochem & FTO Patent
  mw: number;
  logP: number;
  tpsa: number;
  qed: number;
  ftoNoveltyPct: number;
  ftoStatus: string;
  nearestApprovedDrug: string;
  chiralCenterCount: number;
  racemizationRisk: string;
  recommendedChiralStrategy: string;
  // Slide 3: Potency, Resistance & Covalent Kinetics
  effectiveKiNm: number;
  predictedDailyDoseQdMg: number;
  therapeuticIndexFold: number;
  hergIc50Um: number;
  toxRiskPct: number;
  resistanceWatchMutant: string;
  resistanceMaxFoldShift: number;
  covalentReactivityClass: string;
  // Slide 4: CMC Formulation (BCS) & Process Chemistry CRO
  bcsClass: string;
  enablingFormulation: string;
  oralFBaselinePct: number;
  oralFFormulatedPct: number;
  processSteps: number;
  processPmi: number;
  gmp10KgCostRangeUsd: string;
  cro1gLeadWeeks: number;
  // Slide 5: Phase I PopPK & IND GLP Gantt Budget
  phase1Design: string;
  mabelStartMg: number;
  recommendedRp2dMg: number;
  rat28dNoaelMgKg: number;
  nonRodentSpecies: string;
  nonRodent28dNoaelMgKg: number;
  hedSafetyMarginFold: number;
  indTimelineMonths: number;
  indBudgetUsdK: number;
  indReadinessVerdict: string;
  // Slide 6: Final Go/No-Go Key Strengths & Action Items
  keyStrengths: string[];
  keyRisks: string[];
  nextQuarterMilestones: string[];
}

export function buildExecutiveBriefingDeck(params: {
  evaluation: CandidateEvaluation;
  target: ProteinTarget;
  diseaseQuery?: string;
  totalCandidates?: number;
}): ExecutiveBriefingDeckData {
  const { evaluation, target, diseaseQuery, totalCandidates = 1 } = params;
  const onTargetSafety = evaluateOnTargetSafetyProfile(target);
  const novelty = computePatentNovelty(evaluation.smiles);
  const stereo = analyzeStereochemistry(evaluation.smiles, evaluation.name, target);
  const dose = computeHumanDoseAndTi(evaluation, target, null);
  const safety = computeSafetyPharmacology(evaluation, target, null);
  const resistance = evaluateResistanceAndParalogProfile(evaluation, target);
  const cov = evaluateCovalentWarheadKinetics(evaluation.smiles, evaluation.name, target);
  const bcs = evaluateBcsAndFormulation(evaluation, target);
  const proc = generateProcessChemAndRfq(evaluation.smiles, evaluation.name, target.symbol);
  const popPk = simulatePopPkAndPhase1Escalation(evaluation, target);
  const glp = simulateIndGlpToxAndGantt(evaluation, target);

  const worstMut = [...resistance.mutations].sort((a, b) => b.ic50FoldShift - a.ic50FoldShift)[0];
  const recChiral =
    stereo?.chiralSwitchStrategies.find((s) => s.recommended)?.strategy ?? 'Achiral Redesign';

  const boardVerdict: ExecutiveBriefingDeckData['boardVerdict'] =
    evaluation.compositeScore >= 68 &&
    glp.hedSafetyMarginFold >= 8 &&
    evaluation.tox21.overallRiskScore < 0.45
      ? 'GO — ADVANCE TO IND-ENABLING'
      : evaluation.compositeScore >= 52
        ? 'CONDITIONAL GO — TARGETED DE-RISKING'
        : 'HOLD — OPTIMIZE LIABILITIES';

  const procSteps = proc?.stepCount ?? 5;
  const procPmi = proc?.totalPmi ?? 38;
  const procLeadWeeks = proc?.croGramLeadTimeWeeks ?? 5;
  const procQuote1g = proc?.croGramQuoteUsd ?? 4800;
  const procGmpRange = proc?.gmpKgCogUsdRange ?? ([18000, 32000] as [number, number]);

  const keyStrengths: string[] = [
    `${target.symbol} genetic validation: ${onTargetSafety.gwasEvidenceTier} (score ${onTargetSafety.geneticSupportScore}/100).`,
    `Patent FTO novelty ${novelty.noveltyScorePct}% (${novelty.ftoStatus}) vs 18 approved reference drugs.`,
    `Predicted FIH QD human dose ${dose.predictedDailyDoseQdMg} mg/day with ${glp.hedSafetyMarginFold}× FDA HED safety margin.`,
    `CMC feasibility: ${procSteps}-step process (PMI ${procPmi}), ${bcs.bcsClass} enabling F% ${bcs.baselineOralFPct}% → ${bcs.formulatedOralFPct}%.`,
  ];

  const keyRisks: string[] = [];
  if (safety.hergIc50Um < 10) {
    keyRisks.push(`hERG IC50 estimated at ${safety.hergIc50Um} µM — prioritize automated patch-clamp counter-screen.`);
  }
  if (worstMut && worstMut.ic50FoldShift >= 8) {
    keyRisks.push(`Acquired resistance watch on ${worstMut.mutationCode} (${worstMut.ic50FoldShift}× predicted IC50 shift).`);
  }
  if (onTargetSafety.overallOnTargetRisk !== 'LOW') {
    keyRisks.push(`On-target mechanism monitoring: ${onTargetSafety.mechanismLiabilities[0]?.adverseEvent ?? 'Target class monitoring'}.`);
  }
  if (keyRisks.length === 0) {
    keyRisks.push('No major dry-lab blockers detected; confirm biochemical potency and 14-day DRF exposure.');
  }

  const nextQuarterMilestones = [
    `Execute 1 g CRO synthesis (${procLeadWeeks} weeks, $${procQuote1g.toLocaleString()}) & confirm ${target.symbol} biochemical/cellular IC50.`,
    `Run automated patch-clamp hERG, Mini-Ames & 7-day rodent PK (${bcs.enablingStrategyTitle}).`,
    `Lock salt/polymorph form and launch 14-day Non-GLP DRF (${glp.nonRodentSpecies} + Rat) on ${glp.totalTimelineMonths}-month IND critical path ($${glp.totalBudgetUsdK.toLocaleString()}K).`,
  ];

  return {
    generatedDate: new Date().toISOString().slice(0, 10),
    moleculeName: evaluation.name,
    smiles: evaluation.smiles,
    formula: evaluation.descriptors.formula,
    targetSymbol: target.symbol,
    targetName: target.name,
    diseaseArea: diseaseQuery?.trim() || target.diseaseArea,
    boardVerdict,
    compositeScore: evaluation.compositeScore,
    totalCandidatesScreened: totalCandidates,
    onTargetSafety,
    mw: evaluation.descriptors.molecularWeight,
    logP: evaluation.descriptors.logP,
    tpsa: evaluation.descriptors.tpsa,
    qed: evaluation.descriptors.qedEstimate,
    ftoNoveltyPct: novelty.noveltyScorePct,
    ftoStatus: novelty.ftoStatus,
    nearestApprovedDrug: novelty.nearestApprovedDrug,
    chiralCenterCount: stereo?.totalStereocenters ?? 0,
    racemizationRisk: stereo?.inVivoRacemizationRisk ?? 'LOW',
    recommendedChiralStrategy: recChiral,
    effectiveKiNm: dose.effectiveKiNm,
    predictedDailyDoseQdMg: dose.predictedDailyDoseQdMg,
    therapeuticIndexFold: dose.therapeuticIndexFold,
    hergIc50Um: safety.hergIc50Um,
    toxRiskPct: round(evaluation.tox21.overallRiskScore * 100, 1),
    resistanceWatchMutant: worstMut?.mutationCode ?? 'None',
    resistanceMaxFoldShift: worstMut?.ic50FoldShift ?? 1.0,
    covalentReactivityClass: cov.reactivityClass,
    bcsClass: bcs.bcsClass,
    enablingFormulation: bcs.enablingStrategyTitle,
    oralFBaselinePct: bcs.baselineOralFPct,
    oralFFormulatedPct: bcs.formulatedOralFPct,
    processSteps: procSteps,
    processPmi: procPmi,
    gmp10KgCostRangeUsd: `$${procGmpRange[0].toLocaleString()}–$${procGmpRange[1].toLocaleString()}/kg`,
    cro1gLeadWeeks: procLeadWeeks,
    phase1Design: popPk.designType,
    mabelStartMg: popPk.mabelStartDoseMg,
    recommendedRp2dMg: popPk.recommendedRp2dMg,
    rat28dNoaelMgKg: glp.rat28dNoaelMgKg,
    nonRodentSpecies: glp.nonRodentSpecies,
    nonRodent28dNoaelMgKg: glp.nonRodent28dNoaelMgKg,
    hedSafetyMarginFold: glp.hedSafetyMarginFold,
    indTimelineMonths: glp.totalTimelineMonths,
    indBudgetUsdK: glp.totalBudgetUsdK,
    indReadinessVerdict: glp.readinessVerdict,
    keyStrengths,
    keyRisks,
    nextQuarterMilestones,
  };
}

export function exportExecutiveBriefingMarkdown(deck: ExecutiveBriefingDeckData): string {
  return [
    `# Executive Go/No-Go Briefing Deck — ${deck.moleculeName} (${deck.targetSymbol})`,
    `- Date: ${deck.generatedDate} | Platform v1.31.0`,
    `- Indication: ${deck.diseaseArea}`,
    `- Board Verdict: **${deck.boardVerdict}** (MPO ${deck.compositeScore.toFixed(1)}/100)`,
    ``,
    `## Slide 1 — Target Genetics & On-Target Safety`,
    `- ${deck.targetSymbol} (${deck.targetName}) | ${deck.onTargetSafety.gwasEvidenceTier} (pLI ${deck.onTargetSafety.pliScore})`,
    `- ${deck.onTargetSafety.preIndSummary}`,
    ``,
    `## Slide 2 — Structure, Stereochemistry & FTO Patent`,
    `- Formula: ${deck.formula} | MW ${deck.mw.toFixed(1)} Da | cLogP ${deck.logP.toFixed(2)} | TPSA ${deck.tpsa.toFixed(1)} Å² | QED ${deck.qed.toFixed(3)}`,
    `- FTO Novelty: ${deck.ftoNoveltyPct}% (${deck.ftoStatus}, nearest: ${deck.nearestApprovedDrug})`,
    `- Stereocenters: ${deck.chiralCenterCount} | Racemization: ${deck.racemizationRisk} | Strategy: ${deck.recommendedChiralStrategy}`,
    ``,
    `## Slide 3 — Potency, Safety & Resistance`,
    `- Est. Ki: ${deck.effectiveKiNm} nM | Predicted QD Dose: ${deck.predictedDailyDoseQdMg} mg/day | TI: ${deck.therapeuticIndexFold}×`,
    `- hERG IC50: ${deck.hergIc50Um} µM | Tox21 Risk: ${deck.toxRiskPct}% | Top Resistance Watch: ${deck.resistanceWatchMutant} (${deck.resistanceMaxFoldShift}×)`,
    ``,
    `## Slide 4 — CMC Formulation (BCS) & Process Chemistry`,
    `- ${deck.bcsClass} | ${deck.enablingFormulation} (Oral F%: ${deck.oralFBaselinePct}% → ${deck.oralFFormulatedPct}%)`,
    `- Process Route: ${deck.processSteps} steps | PMI ${deck.processPmi} | 10 kg GMP CoG: ${deck.gmp10KgCostRangeUsd} | 1 g CRO: ${deck.cro1gLeadWeeks} wks`,
    ``,
    `## Slide 5 — Phase I PopPK & IND GLP Critical-Path Budget`,
    `- Phase I (${deck.phase1Design}): MABEL ${deck.mabelStartMg} mg → RP2D ${deck.recommendedRp2dMg} mg QD`,
    `- 28d GLP NOAEL: Rat ${deck.rat28dNoaelMgKg} mg/kg/d | ${deck.nonRodentSpecies} ${deck.nonRodent28dNoaelMgKg} mg/kg/d (HED Margin ${deck.hedSafetyMarginFold}×)`,
    `- PCC → IND Timeline: ${deck.indTimelineMonths} months | Budget: $${deck.indBudgetUsdK.toLocaleString()}K (${deck.indReadinessVerdict})`,
    ``,
    `## Slide 6 — Go/No-Go Decision & Next 90-Day Milestones`,
    ...deck.nextQuarterMilestones.map((m, i) => `${i + 1}. ${m}`),
  ].join('\n');
}
