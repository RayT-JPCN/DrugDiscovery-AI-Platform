import { analyzeMolecule, tanimotoSimilarity } from './smiles';
import { evaluateAndRankCandidates, predictEsolSolubility, predictTox21 } from './predictions';
import { computeSafetyPharmacology } from './preclinicalEngine';
import { computeHumanDoseAndTi } from './clinicalDoseAndSketcher';
import { evaluateBcsAndFormulation } from './v115Engine';
import { evaluateTargetMechanismProfile } from './targetMechanismEngine';
import type { DockingSimulationResult } from './docking';
import type {
  CandidateEvaluation,
  CandidateInputItem,
  MolecularGraph,
  ProteinTarget,
} from './types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round(v: number, digits = 2): number {
  const f = 10 ** digits;
  return Math.round(v * f) / f;
}

// ============================================================================
// 1. Stereochemistry, Chiral Switch & Atropisomer Analyzer
// ============================================================================

export type StereochemRiskLevel = 'LOW' | 'MODERATE' | 'HIGH';

export interface ChiralCenterAudit {
  atomId: number;
  element: string;
  specifiedConfig: 'R/S Specified (@/@@)' | 'Unspecified (Prochiral / Racemic)';
  racemizationRisk: StereochemRiskLevel;
  note: string;
}

export interface ChiralStrategyComparison {
  strategy: 'Single Enantiomer' | 'Racemate' | 'Achiral Redesign';
  ipProtectionStrength: string;
  cmcComplexity: string;
  estimatedCoGUpliftPct: number;
  regulatoryPosture: string;
  recommended: boolean;
}

export interface StereochemistryReport {
  moleculeName: string;
  smiles: string;
  specifiedChiralCenters: number;
  unspecifiedStereocenters: number;
  totalStereocenters: number;
  ezDoubleBonds: number;
  hasAtropisomerRisk: boolean;
  atropisomerBarrierKcalMol: number | null;
  atropisomerClass: 'None' | 'Class 1 (Fast Rotation <20)' | 'Class 2 (Unstable 20–30)' | 'Class 3 (Stable Axis >30)';
  inVivoRacemizationRisk: StereochemRiskLevel;
  racemizationDrivers: string[];
  eudysmicRatioFold: number;
  distomerLiabilityNote: string;
  centers: ChiralCenterAudit[];
  chiralSwitchStrategies: ChiralStrategyComparison[];
}

export function analyzeStereochemistry(
  smiles: string,
  moleculeName: string,
  target?: ProteinTarget
): StereochemistryReport | null {
  const parsed = analyzeMolecule(smiles, { name: moleculeName });
  if (!parsed.success) return null;

  const { graph, descriptors } = parsed;
  const rawSmiles = smiles.trim();

  // Count explicit @ / @@ stereo annotations in input SMILES
  const explicitAtMatches = rawSmiles.match(/@@?/g) ?? [];
  const specifiedCount = explicitAtMatches.length;

  // Build adjacency list from graph
  const adj = new Map<number, Array<{ to: number; order: number }>>();
  for (const atom of graph.atoms) adj.set(atom.id, []);
  for (const b of graph.bonds) {
    adj.get(b.from)?.push({ to: b.to, order: b.order });
    adj.get(b.to)?.push({ to: b.from, order: b.order });
  }

  // Detect candidate tetrahedral stereocenters: sp3 C with 3 or 4 heavy neighbors (or 3 + 1H) and distinct local environments
  const detectedCenters: ChiralCenterAudit[] = [];
  const racemizationDrivers: string[] = [];

  const envSignature = (atomId: number, excludeId: number): string => {
    const atom = graph.atoms[atomId];
    if (!atom) return '';
    const nbs = (adj.get(atomId) ?? [])
      .filter((e) => e.to !== excludeId)
      .map((e) => `${e.order}:${graph.atoms[e.to]?.element ?? '?'}${graph.atoms[e.to]?.aromatic ? 'a' : ''}${graph.atoms[e.to]?.degree ?? 0}`)
      .sort()
      .join(',');
    return `${atom.element}${atom.aromatic ? 'a' : ''}(${atom.implicitH})[${nbs}]`;
  };

  let remainingExplicit = specifiedCount;
  for (const atom of graph.atoms) {
    if (atom.element !== 'C' || atom.aromatic) continue;
    const edges = adj.get(atom.id) ?? [];
    const hasUnsaturated = edges.some((e) => e.order >= 2 || e.order === 1.5);
    if (hasUnsaturated) continue;
    if (edges.length < 3 || edges.length > 4) continue;
    if (edges.length === 3 && atom.implicitH !== 1) continue;

    const sigs = edges.map((e) => envSignature(e.to, atom.id));
    if (edges.length === 3) sigs.push('H');
    const uniqueSigs = new Set(sigs);
    if (uniqueSigs.size < 4) continue;

    // Check if alpha to a carbonyl/imide/nitrile/sulfone (acidic alpha-C-H racemization risk)
    const adjacentToEwg = edges.some((e) => {
      const nb = graph.atoms[e.to];
      if (!nb) return false;
      const nbEdges = adj.get(nb.id) ?? [];
      const hasDoubleO = nbEdges.some(
        (ne) => ne.order === 2 && (graph.atoms[ne.to]?.element === 'O' || graph.atoms[ne.to]?.element === 'N')
      );
      return (nb.element === 'C' && hasDoubleO) || nb.element === 'S';
    });
    const adjacentToHetero = edges.some((e) => {
      const el = graph.atoms[e.to]?.element;
      return el === 'N' || el === 'O';
    });

    const hasAcidicH = atom.implicitH === 1 && adjacentToEwg;
    const isImideLike = hasAcidicH && adjacentToHetero;
    const risk: StereochemRiskLevel = isImideLike
      ? 'HIGH'
      : hasAcidicH
        ? 'MODERATE'
        : 'LOW';

    if (isImideLike) {
      racemizationDrivers.push(
        `Atom #${atom.id}: α-CH flanked by carbonyl/heteroatom (thalidomide/glutarimide-type in vivo epimerization risk)`
      );
    } else if (hasAcidicH) {
      racemizationDrivers.push(
        `Atom #${atom.id}: α-CH adjacent to carbonyl/sulfone (potential pH-dependent enolization)`
      );
    }

    const isSpecified = remainingExplicit > 0;
    if (isSpecified) remainingExplicit--;

    detectedCenters.push({
      atomId: atom.id,
      element: atom.element,
      specifiedConfig: isSpecified
        ? 'R/S Specified (@/@@)'
        : 'Unspecified (Prochiral / Racemic)',
      racemizationRisk: risk,
      note: isImideLike
        ? 'High in vivo racemization liability — consider α-deuteration or α-methyl quaternary blocking'
        : hasAcidicH
          ? 'Monitor chiral plasma stability (pH 7.4 buffer + human plasma 24h)'
          : 'Configurationally stable tetrahedral center',
    });
  }

  // If SMILES had more explicit @ annotations than detected heuristically, include them cleanly
  for (let i = 0; i < remainingExplicit; i++) {
    detectedCenters.push({
      atomId: -1 - i,
      element: 'C',
      specifiedConfig: 'R/S Specified (@/@@)',
      racemizationRisk: 'LOW',
      note: 'Explicit SMILES stereochemical specification (@/@@)',
    });
  }

  // Detect E/Z non-ring C=C double bonds
  let ezDoubleBonds = 0;
  for (const b of graph.bonds) {
    if (b.order !== 2) continue;
    const a = graph.atoms[b.from];
    const c = graph.atoms[b.to];
    if (!a || !c || a.element !== 'C' || c.element !== 'C' || (a.inRing && c.inRing)) continue;
    const aNbs = (adj.get(a.id) ?? []).filter((e) => e.to !== c.id);
    const cNbs = (adj.get(c.id) ?? []).filter((e) => e.to !== a.id);
    if (aNbs.length >= 1 && cNbs.length >= 1) {
      ezDoubleBonds++;
    }
  }

  // Detect hindered biaryl single bonds between two aromatic rings (Atropisomerism Class 1/2/3)
  let hinderedBiarylScore = 0;
  for (const b of graph.bonds) {
    if (b.order !== 1) continue;
    const a = graph.atoms[b.from];
    const c = graph.atoms[b.to];
    if (!a || !c || !a.aromatic || !c.aromatic) continue;
    // Check ortho substituents on both aromatic rings
    const orthoSubstituents = (centerId: number, otherId: number): number => {
      const ringNeighbors = (adj.get(centerId) ?? [])
        .map((e) => graph.atoms[e.to])
        .filter((nb): nb is NonNullable<typeof nb> => Boolean(nb && nb.id !== otherId && nb.aromatic));
      let count = 0;
      for (const rn of ringNeighbors) {
        const exo = (adj.get(rn.id) ?? []).filter((e) => !graph.atoms[e.to]?.aromatic);
        if (exo.length > 0) count++;
      }
      return count;
    };
    const totalOrtho = orthoSubstituents(a.id, c.id) + orthoSubstituents(c.id, a.id);
    if (totalOrtho >= 2) {
      hinderedBiarylScore = Math.max(hinderedBiarylScore, totalOrtho);
    }
  }

  const hasAtropisomerRisk = hinderedBiarylScore >= 2;
  const atropisomerBarrierKcalMol = hasAtropisomerRisk
    ? round(hinderedBiarylScore >= 4 ? 32.4 : hinderedBiarylScore === 3 ? 25.8 : 21.5, 1)
    : null;
  const atropisomerClass: StereochemistryReport['atropisomerClass'] = !hasAtropisomerRisk
    ? 'None'
    : atropisomerBarrierKcalMol! >= 30
      ? 'Class 3 (Stable Axis >30)'
      : atropisomerBarrierKcalMol! >= 20
        ? 'Class 2 (Unstable 20–30)'
        : 'Class 1 (Fast Rotation <20)';

  const totalStereocenters = detectedCenters.length;
  const specifiedChiralCenters = detectedCenters.filter(
    (c) => c.specifiedConfig === 'R/S Specified (@/@@)'
  ).length;
  const unspecifiedStereocenters = totalStereocenters - specifiedChiralCenters;

  const inVivoRacemizationRisk: StereochemRiskLevel = detectedCenters.some(
    (c) => c.racemizationRisk === 'HIGH'
  )
    ? 'HIGH'
    : detectedCenters.some((c) => c.racemizationRisk === 'MODERATE') ||
        atropisomerClass === 'Class 2 (Unstable 20–30)'
      ? 'MODERATE'
      : 'LOW';

  // Estimate Eudysmic Ratio (eutomer/distomer potency ratio) based on chirality & pocket complementarity
  const pocketBias = target?.symbol.toUpperCase().includes('GCK') || target?.symbol.toUpperCase().includes('KRAS')
    ? 1.4
    : 1.0;
  const eudysmicRatioFold =
    totalStereocenters === 0 && !hasAtropisomerRisk
      ? 1.0
      : round(
          clamp(
            (12 + totalStereocenters * 24 + (hasAtropisomerRisk ? 18 : 0) + descriptors.hBondDonors * 5) *
              pocketBias,
            8,
            180
          ),
          1
        );

  const distomerLiabilityNote =
    totalStereocenters === 0 && !hasAtropisomerRisk
      ? 'Achiral scaffold — zero enantiomer burden, simplest CMC analytical control and lowest GMP CoG.'
      : inVivoRacemizationRisk === 'HIGH'
        ? `High racemization risk at α-CH center: pure eutomer may interconvert in vivo, eroding the ${eudysmicRatioFold}× eudysmic advantage and exposing patients to distomer off-target toxicity.`
        : `Predicted ${eudysmicRatioFold}× eutomer potency preference; developing the pure eutomer halves metabolic/off-target load and strengthens composition-of-matter & Chiral Switch patent claims.`;

  const isAchiral = totalStereocenters === 0 && !hasAtropisomerRisk;
  const chiralSwitchStrategies: ChiralStrategyComparison[] = [
    {
      strategy: 'Single Enantiomer',
      ipProtectionStrength: isAchiral ? 'N/A (Achiral)' : 'Strong (Distinct NCE / Chiral Switch Patent)',
      cmcComplexity: isAchiral
        ? 'Low'
        : totalStereocenters >= 2
          ? 'High (Chiral HPLC + Asymmetric Synthesis / SFC)'
          : 'Moderate (Chiral Resolution / Asymmetric Reduction)',
      estimatedCoGUpliftPct: isAchiral ? 0 : 18 + totalStereocenters * 11,
      regulatoryPosture: 'FDA/EMA preferred standard when eudysmic ratio ≥ 5× and configurationally stable',
      recommended: !isAchiral && inVivoRacemizationRisk !== 'HIGH',
    },
    {
      strategy: 'Racemate',
      ipProtectionStrength: 'Weak (Vulnerable to 3rd-party Chiral Switch)',
      cmcComplexity: 'Low (No Chiral Separation Required)',
      estimatedCoGUpliftPct: 0,
      regulatoryPosture:
        inVivoRacemizationRisk === 'HIGH'
          ? 'Acceptable ONLY if rapid in vivo interconversion is proven (must tox-test both enantiomers)'
          : 'Requires dual-enantiomer PK/Tox bridging package under FDA Stereoisomer Guidance',
      recommended: !isAchiral && inVivoRacemizationRisk === 'HIGH',
    },
    {
      strategy: 'Achiral Redesign',
      ipProtectionStrength: 'High (Novel Flat-to-3D Symmetric Scaffold)',
      cmcComplexity: 'Lowest (Standard Achiral GMP Synthesis)',
      estimatedCoGUpliftPct: -12,
      regulatoryPosture: 'Ideal if target potency is retained without stereocenter overhead',
      recommended: isAchiral,
    },
  ];

  return {
    moleculeName,
    smiles: descriptors.canonicalSmiles,
    specifiedChiralCenters,
    unspecifiedStereocenters,
    totalStereocenters,
    ezDoubleBonds,
    hasAtropisomerRisk,
    atropisomerBarrierKcalMol,
    atropisomerClass,
    inVivoRacemizationRisk,
    racemizationDrivers,
    eudysmicRatioFold,
    distomerLiabilityNote,
    centers: detectedCenters,
    chiralSwitchStrategies,
  };
}

// ============================================================================
// 2. IND-Enabling 28-Day GLP Toxicology, Critical-Path Gantt & Budget Planner
// ============================================================================

export type ToxRiskTag = 'LOW' | 'MODERATE' | 'HIGH';

export interface OrganToxHazardItem {
  endpoint: string;
  risk: ToxRiskTag;
  driver: string;
  mitigation: string;
}

export interface IndGanttTask {
  id: string;
  phase: 'CMC / API' | 'GLP Toxicology' | 'Safety Pharm' | 'Regulatory';
  title: string;
  startMonth: number;
  durationMonths: number;
  estimatedCostUsdK: number;
  isCriticalPath: boolean;
}

export interface IndGlpToxGanttReport {
  candidateName: string;
  targetSymbol: string;
  rat28dNoaelMgKg: number;
  nonRodentSpecies: 'Beagle Dog' | 'Cynomolgus Monkey';
  nonRodent28dNoaelMgKg: number;
  hedSafetyMarginFold: number;
  amesMutagenicityRisk: ToxRiskTag;
  phototoxicityRisk: ToxRiskTag;
  diliRisk: ToxRiskTag;
  myelotoxicityRisk: ToxRiskTag;
  organHazards: OrganToxHazardItem[];
  totalTimelineMonths: number;
  totalBudgetUsdK: number;
  ganttTasks: IndGanttTask[];
  readinessVerdict: 'IND-READY TRACK' | 'CONDITIONAL (ADD DRF MITIGATION)' | 'DE-RISK BEFORE GLP';
}

export function simulateIndGlpToxAndGantt(
  candidate: CandidateEvaluation,
  target: ProteinTarget
): IndGlpToxGanttReport {
  const doseInfo = computeHumanDoseAndTi(candidate, target, null);
  const safety = computeSafetyPharmacology(candidate, target, null);
  const bcs = evaluateBcsAndFormulation(candidate, target);

  const sm = candidate.smiles;
  const logP = candidate.descriptors.logP;
  const mw = candidate.descriptors.molecularWeight;
  const toxScore = candidate.tox21.overallRiskScore;
  const alertsText = candidate.tox21.structuralAlerts.join(' ').toLowerCase();

  // Ames mutagenicity heuristics (nitroaromatics, aniline, epoxide, Michael acceptor, hydrazines)
  const hasAmesMotif =
    /\[N\+\]\(=O\)\[O-\]|N=N|C1OC1|nitro|aniline|michael|epoxide/i.test(`${sm} ${alertsText}`);
  const amesMutagenicityRisk: ToxRiskTag = hasAmesMotif
    ? 'HIGH'
    : toxScore >= 0.42
      ? 'MODERATE'
      : 'LOW';

  // Phototoxicity (high aromatic conjugation >= 4 aromatic rings or fluoroquinolone/tricyclic motifs)
  const phototoxicityRisk: ToxRiskTag =
    candidate.descriptors.aromaticRingCount >= 4
      ? 'HIGH'
      : candidate.descriptors.aromaticRingCount === 3 && logP > 3.5
        ? 'MODERATE'
        : 'LOW';

  // DILI (Rule of Two: daily dose >= 100 mg AND LogP >= 3, or high Tox21)
  const ruleOfTwoHit = doseInfo.predictedDailyDoseQdMg >= 100 && logP >= 3.0;
  const diliRisk: ToxRiskTag =
    (ruleOfTwoHit && toxScore >= 0.35) || toxScore >= 0.55
      ? 'HIGH'
      : ruleOfTwoHit || logP >= 3.8
        ? 'MODERATE'
        : 'LOW';

  // Myelotoxicity (oncology DDR / cell cycle / kinase broad targets)
  const isOncologyCytotoxic = /wee1|cdk|parp|kras|egfr|braf|tnbc|cancer|nsclc/i.test(
    `${target.symbol} ${target.diseaseArea}`
  );
  const myelotoxicityRisk: ToxRiskTag =
    isOncologyCytotoxic && toxScore >= 0.38
      ? 'HIGH'
      : isOncologyCytotoxic
        ? 'MODERATE'
        : 'LOW';

  // Non-rodent species selection (NHP for biologics/select CNS/kinases with dog CYP mismatch; Dog default for small mol)
  const nonRodentSpecies: IndGlpToxGanttReport['nonRodentSpecies'] =
    /glp1r|cns|alzheimer|parkinson/i.test(`${target.symbol} ${target.diseaseArea}`)
      ? 'Cynomolgus Monkey'
      : 'Beagle Dog';

  // 28-Day NOAEL estimates (mg/kg/day)
  const hergPenalty = safety.hergIc50Um < 3 ? 0.5 : safety.hergIc50Um < 10 ? 0.78 : 1.0;
  const toxPenalty = clamp(1.15 - toxScore * 1.15, 0.25, 1.05);
  const rat28dNoaelMgKg = round(
    clamp(145 * toxPenalty * hergPenalty * (diliRisk === 'HIGH' ? 0.6 : 1.0), 10, 300),
    0
  );
  const nonRodent28dNoaelMgKg = round(
    clamp(rat28dNoaelMgKg * (nonRodentSpecies === 'Beagle Dog' ? 0.42 : 0.5), 5, 150),
    0
  );

  // Convert most sensitive species NOAEL to Human Equivalent Dose (HED) via FDA Km ratios (Rat /6.2, Dog /1.8, Monkey /3.1)
  const ratHedMgKg = rat28dNoaelMgKg / 6.2;
  const nonRodentHedMgKg =
    nonRodent28dNoaelMgKg / (nonRodentSpecies === 'Beagle Dog' ? 1.8 : 3.1);
  const limitingHedMg = Math.min(ratHedMgKg, nonRodentHedMgKg) * 60; // 60 kg adult
  const fihStartMg = Math.max(1, doseInfo.fihStartingDoseMg);
  const hedSafetyMarginFold = round(clamp(limitingHedMg / fihStartMg, 1.2, 60), 1);

  const organHazards: OrganToxHazardItem[] = [
    {
      endpoint: 'Genetic Toxicology (Ames + Micronucleus)',
      risk: amesMutagenicityRisk,
      driver: hasAmesMotif ? 'Reactive/aromatic amine or electrophilic motif detected' : 'Clean core without classical mutagenic alert',
      mitigation: amesMutagenicityRisk === 'HIGH' ? 'Run 5-strain Ames mini-screen pre-DRF' : 'Standard ICH S2(R1) GLP battery',
    },
    {
      endpoint: 'Hepatotoxicity (DILI / BSEP)',
      risk: diliRisk,
      driver: ruleOfTwoHit
        ? `Rule-of-Two hit (QD ${doseInfo.predictedDailyDoseQdMg} mg + cLogP ${logP.toFixed(1)})`
        : `Moderate daily burden (${doseInfo.predictedDailyDoseQdMg} mg QD)`,
      mitigation: 'Include ALT/AST/bilirubin + hepatocyte GSH trapping in 14-day DRF',
    },
    {
      endpoint: 'Cardiovascular / ICH S7B (hERG / QTc)',
      risk: safety.hergIc50Um < 3 ? 'HIGH' : safety.hergIc50Um < 10 ? 'MODERATE' : 'LOW',
      driver: `Predicted hERG IC50 ${safety.hergIc50Um.toFixed(1)} µM (${safety.hergSafetyMarginFold}× margin)`,
      mitigation: 'GLP patch-clamp hERG + conscious dog/NHP jacketed telemetry (ICH S7B)',
    },
    {
      endpoint: 'Hematology / Bone Marrow (Myelotoxicity)',
      risk: myelotoxicityRisk,
      driver: isOncologyCytotoxic ? `${target.symbol} pathway proliferation exposure` : 'Low off-target marrow liability',
      mitigation: 'Monitor ANC/platelets + recovery arm in 28-day GLP study',
    },
    {
      endpoint: 'Phototoxicity (ICH S10 / 3T3 NRU)',
      risk: phototoxicityRisk,
      driver: `${candidate.descriptors.aromaticRingCount} aromatic rings · MW ${mw.toFixed(0)} Da`,
      mitigation: phototoxicityRisk === 'LOW' ? 'UV-Vis molar extinction check (<1000 L·mol⁻¹·cm⁻¹)' : 'Run in vitro 3T3 NRU phototoxicity assay',
    },
  ];

  // Build 12-18 month IND-enabling Gantt schedule & budget ($K)
  const needsEnablingCmc =
    bcs.bcsClass === 'BCS IIa' || bcs.bcsClass === 'BCS IIb' || bcs.bcsClass === 'BCS IV';
  const extraToxDelay = amesMutagenicityRisk === 'HIGH' || diliRisk === 'HIGH' ? 2 : 0;

  const ganttTasks: IndGanttTask[] = [
    {
      id: 'ind-1',
      phase: 'CMC / API',
      title: 'Non-GMP 2 kg Tox Batch & Salt/Polymorph Lock',
      startMonth: 1,
      durationMonths: needsEnablingCmc ? 4 : 3,
      estimatedCostUsdK: needsEnablingCmc ? 340 : 240,
      isCriticalPath: true,
    },
    {
      id: 'ind-2',
      phase: 'GLP Toxicology',
      title: `14-Day Non-GLP DRF (Rat + ${nonRodentSpecies}) + Mini-Ames`,
      startMonth: needsEnablingCmc ? 4 : 3,
      durationMonths: 2 + extraToxDelay,
      estimatedCostUsdK: 280 + extraToxDelay * 45,
      isCriticalPath: true,
    },
    {
      id: 'ind-3',
      phase: 'CMC / API',
      title: needsEnablingCmc
        ? 'GMP 10 kg API + Spray-Dried ASD Clinical Formulation'
        : 'GMP 10 kg API Campaign + ICH Stability Initiation',
      startMonth: 5,
      durationMonths: needsEnablingCmc ? 6 : 5,
      estimatedCostUsdK: needsEnablingCmc ? 880 : 650,
      isCriticalPath: true,
    },
    {
      id: 'ind-4',
      phase: 'Safety Pharm',
      title: 'ICH S7A/S7B Safety Pharm (hERG, Telemetry, CNS/Resp)',
      startMonth: 6 + extraToxDelay,
      durationMonths: 3,
      estimatedCostUsdK: 290,
      isCriticalPath: false,
    },
    {
      id: 'ind-5',
      phase: 'GLP Toxicology',
      title: `28-Day Pivotal GLP Tox + TK + Pathology (Rat & ${nonRodentSpecies})`,
      startMonth: 7 + extraToxDelay,
      durationMonths: 5,
      estimatedCostUsdK: nonRodentSpecies === 'Cynomolgus Monkey' ? 1450 : 1080,
      isCriticalPath: true,
    },
    {
      id: 'ind-6',
      phase: 'Regulatory',
      title: 'FDA / NMPA Pre-IND Briefing & eCTD Module 2–5 Compilation',
      startMonth: 11 + extraToxDelay,
      durationMonths: 3,
      estimatedCostUsdK: 220,
      isCriticalPath: true,
    },
    {
      id: 'ind-7',
      phase: 'Regulatory',
      title: 'IND Filing & 30-Day Clinical Hold Clearance',
      startMonth: 13 + extraToxDelay,
      durationMonths: 2,
      estimatedCostUsdK: 110,
      isCriticalPath: true,
    },
  ];

  const totalTimelineMonths = Math.max(
    ...ganttTasks.map((t) => t.startMonth + t.durationMonths - 1)
  );
  const totalBudgetUsdK = ganttTasks.reduce((sum, t) => sum + t.estimatedCostUsdK, 0);

  const highHazards = organHazards.filter((h) => h.risk === 'HIGH').length;
  const readinessVerdict: IndGlpToxGanttReport['readinessVerdict'] =
    highHazards === 0 && hedSafetyMarginFold >= 10
      ? 'IND-READY TRACK'
      : highHazards <= 1 && hedSafetyMarginFold >= 5
        ? 'CONDITIONAL (ADD DRF MITIGATION)'
        : 'DE-RISK BEFORE GLP';

  return {
    candidateName: candidate.name,
    targetSymbol: target.symbol,
    rat28dNoaelMgKg,
    nonRodentSpecies,
    nonRodent28dNoaelMgKg,
    hedSafetyMarginFold,
    amesMutagenicityRisk,
    phototoxicityRisk,
    diliRisk,
    myelotoxicityRisk,
    organHazards,
    totalTimelineMonths,
    totalBudgetUsdK,
    ganttTasks,
    readinessVerdict,
  };
}

// ============================================================================
// 3. Interactive 2D Graph-to-SMILES Atom Editor & 3D Pharmacophore Overlay
// ============================================================================

export type AtomMutationAction =
  | { kind: 'replace'; element: 'C' | 'N' | 'O' | 'F' | 'Cl' | 'S' }
  | { kind: 'attach'; group: 'CH3' | 'OH' | 'F' | 'NH2' | 'CN' }
  | { kind: 'delete' };

const MAX_VALENCE: Record<string, number> = {
  C: 4,
  N: 3,
  O: 2,
  S: 6,
  P: 5,
  F: 1,
  Cl: 1,
  Br: 1,
  I: 1,
};

const ORGANIC_SUBSET = new Set(['B', 'C', 'N', 'O', 'P', 'S', 'F', 'Cl', 'Br', 'I']);

/**
 * Deterministic DFS Graph-to-SMILES serializer supporting rings, branches,
 * double/triple/aromatic bonds, and valid organic subset symbols.
 */
export function graphToSmiles(graph: MolecularGraph): string {
  if (graph.atoms.length === 0) return '';

  const adj = new Map<number, Array<{ to: number; order: number; bondId: number }>>();
  for (const a of graph.atoms) adj.set(a.id, []);
  for (const b of graph.bonds) {
    if (!adj.has(b.from) || !adj.has(b.to)) continue;
    adj.get(b.from)!.push({ to: b.to, order: b.order, bondId: b.id });
    adj.get(b.to)!.push({ to: b.from, order: b.order, bondId: b.id });
  }

  const visited = new Set<number>();
  const parent = new Map<number, number>();
  const ringClosuresByAtom = new Map<number, Array<{ ringIdx: number; order: number }>>();
  const treeChildren = new Map<number, Array<{ to: number; order: number }>>();
  const usedRingBonds = new Set<number>();
  let nextRingIdx = 1;

  const atomById = new Map(graph.atoms.map((a) => [a.id, a]));

  const dfsSpan = (u: number) => {
    visited.add(u);
    treeChildren.set(u, []);
    const edges = adj.get(u) ?? [];
    for (const e of edges) {
      if (parent.get(u) === e.to) continue;
      if (!visited.has(e.to)) {
        parent.set(e.to, u);
        treeChildren.get(u)!.push({ to: e.to, order: e.order });
        dfsSpan(e.to);
      } else if (!usedRingBonds.has(e.bondId)) {
        usedRingBonds.add(e.bondId);
        const rIdx = nextRingIdx++;
        if (!ringClosuresByAtom.has(u)) ringClosuresByAtom.set(u, []);
        if (!ringClosuresByAtom.has(e.to)) ringClosuresByAtom.set(e.to, []);
        ringClosuresByAtom.get(u)!.push({ ringIdx: rIdx, order: e.order });
        ringClosuresByAtom.get(e.to)!.push({ ringIdx: rIdx, order: 1 });
      }
    }
  };

  const formatBond = (order: number, fromArom: boolean, toArom: boolean): string => {
    if (order === 1.5 || (fromArom && toArom)) return '';
    if (order === 2) return '=';
    if (order === 3) return '#';
    return '';
  };

  const formatAtom = (id: number): string => {
    const a = atomById.get(id);
    if (!a) return 'C';
    if (a.aromatic && (a.element === 'C' || a.element === 'N' || a.element === 'O' || a.element === 'S')) {
      return a.element.toLowerCase();
    }
    if (ORGANIC_SUBSET.has(a.element)) {
      return a.element;
    }
    return `[${a.element}]`;
  };

  const formatRingDigit = (n: number): string => (n >= 10 ? `%${n}` : String(n));

  const serializeTree = (u: number): string => {
    const atom = atomById.get(u)!;
    let out = formatAtom(u);

    const closures = ringClosuresByAtom.get(u) ?? [];
    for (const cl of closures) {
      const bSym = cl.order === 2 ? '=' : cl.order === 3 ? '#' : '';
      out += `${bSym}${formatRingDigit(cl.ringIdx)}`;
    }

    const kids = treeChildren.get(u) ?? [];
    for (let i = 0; i < kids.length; i++) {
      const kid = kids[i];
      const kidAtom = atomById.get(kid.to)!;
      const bondSym = formatBond(kid.order, atom.aromatic, kidAtom.aromatic);
      const sub = serializeTree(kid.to);
      if (i < kids.length - 1) {
        out += `(${bondSym}${sub})`;
      } else {
        out += `${bondSym}${sub}`;
      }
    }
    return out;
  };

  const components: string[] = [];
  for (const a of graph.atoms) {
    if (!visited.has(a.id)) {
      dfsSpan(a.id);
      components.push(serializeTree(a.id));
    }
  }
  return components.join('.');
}

export interface AtomMutationResult {
  success: boolean;
  nextSmiles?: string;
  label?: string;
  error?: string;
}

export function mutateAtomInGraphToSmiles(
  smiles: string,
  atomId: number,
  action: AtomMutationAction
): AtomMutationResult {
  const parsed = analyzeMolecule(smiles);
  if (!parsed.success) {
    return { success: false, error: 'Parent SMILES is invalid' };
  }

  // Deep clone atoms and bonds so parent graph is never mutated
  const atoms = parsed.graph.atoms.map((a) => ({ ...a }));
  const bonds = parsed.graph.bonds.map((b) => ({ ...b }));
  const targetAtom = atoms.find((a) => a.id === atomId);
  if (!targetAtom) {
    return { success: false, error: `Atom #${atomId} not found` };
  }

  const incidentBonds = bonds.filter((b) => b.from === atomId || b.to === atomId);
  const bondOrderSum = incidentBonds.reduce((s, b) => s + (b.order === 1.5 ? 1.5 : b.order), 0);

  let label = '';

  if (action.kind === 'replace') {
    const newMaxVal = MAX_VALENCE[action.element] ?? 4;
    if (bondOrderSum > newMaxVal + 0.01) {
      return {
        success: false,
        error: `Cannot replace Atom #${atomId} (${targetAtom.element}, valence ${bondOrderSum}) with ${action.element} (max valence ${newMaxVal})`,
      };
    }
    const prevEl = targetAtom.element;
    targetAtom.element = action.element;
    // Halogens or O with single bonds break aromaticity on that atom if invalid
    if (action.element === 'F' || action.element === 'Cl') {
      targetAtom.aromatic = false;
    } else if (action.element === 'O' || action.element === 'S') {
      if (incidentBonds.length > 2) {
        return {
          success: false,
          error: `Atom #${atomId} has ${incidentBonds.length} bonds; cannot become ${action.element}`,
        };
      }
      targetAtom.aromatic = false;
    }
    label = `#${atomId} ${prevEl}→${action.element}`;
  } else if (action.kind === 'attach') {
    const maxVal = MAX_VALENCE[targetAtom.element] ?? 4;
    if (bondOrderSum + 1 > maxVal + 0.01) {
      return {
        success: false,
        error: `Atom #${atomId} (${targetAtom.element}) has no free valence to attach -${action.group}`,
      };
    }
    const nextAtomId = Math.max(...atoms.map((a) => a.id)) + 1;
    const nextBondId = bonds.length > 0 ? Math.max(...bonds.map((b) => b.id)) + 1 : 0;

    if (action.group === 'CN') {
      const cId = nextAtomId;
      const nId = nextAtomId + 1;
      atoms.push(
        { id: cId, element: 'C', aromatic: false, charge: 0, degree: 2, implicitH: 0, inRing: false, x: targetAtom.x + 28, y: targetAtom.y },
        { id: nId, element: 'N', aromatic: false, charge: 0, degree: 1, implicitH: 0, inRing: false, x: targetAtom.x + 56, y: targetAtom.y }
      );
      bonds.push(
        { id: nextBondId, from: atomId, to: cId, order: 1, inRing: false },
        { id: nextBondId + 1, from: cId, to: nId, order: 3, inRing: false }
      );
    } else {
      const elMap: Record<'CH3' | 'OH' | 'F' | 'NH2', string> = {
        CH3: 'C',
        OH: 'O',
        F: 'F',
        NH2: 'N',
      };
      const el = elMap[action.group];
      atoms.push({
        id: nextAtomId,
        element: el,
        aromatic: false,
        charge: 0,
        degree: 1,
        implicitH: el === 'C' ? 3 : el === 'N' ? 2 : el === 'O' ? 1 : 0,
        inRing: false,
        x: targetAtom.x + 28,
        y: targetAtom.y - 16,
      });
      bonds.push({
        id: nextBondId,
        from: atomId,
        to: nextAtomId,
        order: 1,
        inRing: false,
      });
    }
    label = `#${atomId} +${action.group}`;
  } else if (action.kind === 'delete') {
    if (atoms.length <= 3) {
      return { success: false, error: 'Cannot delete atom: minimum scaffold size reached' };
    }
    if (incidentBonds.length > 1) {
      return {
        success: false,
        error: `Only terminal (degree-1) atoms can be safely deleted (Atom #${atomId} has degree ${incidentBonds.length})`,
      };
    }
    const remainingAtoms = atoms.filter((a) => a.id !== atomId);
    const remainingBonds = bonds.filter((b) => b.from !== atomId && b.to !== atomId);
    const candidateSmiles = graphToSmiles({
      ...parsed.graph,
      atoms: remainingAtoms,
      bonds: remainingBonds,
    });
    const recheck = analyzeMolecule(candidateSmiles);
    if (!recheck.success) {
      return { success: false, error: 'Resulting structure failed chemical validation' };
    }
    return {
      success: true,
      nextSmiles: recheck.descriptors.canonicalSmiles,
      label: `Del #${atomId} (${targetAtom.element})`,
    };
  }

  const candidateSmiles = graphToSmiles({
    ...parsed.graph,
    atoms,
    bonds,
  });
  const recheck = analyzeMolecule(candidateSmiles);
  if (!recheck.success) {
    return {
      success: false,
      error: `Generated SMILES (${candidateSmiles}) failed valence validation`,
    };
  }
  return {
    success: true,
    nextSmiles: recheck.descriptors.canonicalSmiles,
    label,
  };
}

export type PharmacophoreFeatureKind = 'HBD' | 'HBA' | 'AROMATIC' | 'HYDROPHOBIC';

export interface PharmacophoreFeature3D {
  id: string;
  kind: PharmacophoreFeatureKind;
  x: number;
  y: number;
  z: number;
  radius: number;
  label: string;
}

export interface DualLigandOverlayMetrics {
  referenceName: string;
  candidateName: string;
  alignedRmsdAngstrom: number;
  pharmacophoreMatchPct: number;
  shapeOverlapPct: number;
  sharedFeaturesCount: number;
  totalReferenceFeatures: number;
}

export function extract3DPharmacophoreFeatures(
  docking: DockingSimulationResult,
  poseOffset: [number, number, number] = [0, 0, 0]
): PharmacophoreFeature3D[] {
  const features: PharmacophoreFeature3D[] = [];
  const [ox, oy, oz] = poseOffset;

  // Group atoms into pharmacophore features (limit to clean top 10 features so 3D viewport stays uncluttered)
  const aromaticAtoms = docking.atoms3D.filter((a) => a.aromatic);
  if (aromaticAtoms.length >= 4) {
    const cx = aromaticAtoms.reduce((s, a) => s + a.x, 0) / aromaticAtoms.length + ox;
    const cy = aromaticAtoms.reduce((s, a) => s + a.y, 0) / aromaticAtoms.length + oy;
    const cz = aromaticAtoms.reduce((s, a) => s + a.z, 0) / aromaticAtoms.length + oz;
    features.push({
      id: 'pharm-arom-core',
      kind: 'AROMATIC',
      x: round(cx, 3),
      y: round(cy, 3),
      z: round(cz, 3),
      radius: 0.72,
      label: 'Aromatic Core (π-Stack)',
    });
  }

  const seenPositions: Array<[number, number, number]> = [];
  const isFarEnough = (x: number, y: number, z: number) =>
    seenPositions.every(([px, py, pz]) => Math.hypot(x - px, y - py, z - pz) > 1.15);

  for (const atom of docking.atoms3D) {
    const x = atom.x + ox;
    const y = atom.y + oy;
    const z = atom.z + oz;
    if (!isFarEnough(x, y, z)) continue;

    if (atom.element === 'N' || atom.element === 'O') {
      const isDonor = atom.element === 'N' && !atom.aromatic;
      features.push({
        id: `pharm-${atom.id}`,
        kind: isDonor ? 'HBD' : 'HBA',
        x: round(x, 3),
        y: round(y, 3),
        z: round(z, 3),
        radius: 0.56,
        label: isDonor ? `H-Bond Donor (${atom.element}#${atom.id})` : `H-Bond Acceptor (${atom.element}#${atom.id})`,
      });
      seenPositions.push([x, y, z]);
    } else if (atom.element === 'F' || atom.element === 'Cl' || (!atom.aromatic && atom.element === 'C')) {
      if (features.filter((f) => f.kind === 'HYDROPHOBIC').length < 3) {
        features.push({
          id: `pharm-hyd-${atom.id}`,
          kind: 'HYDROPHOBIC',
          x: round(x, 3),
          y: round(y, 3),
          z: round(z, 3),
          radius: 0.62,
          label: `Hydrophobic (${atom.element}#${atom.id})`,
        });
        seenPositions.push([x, y, z]);
      }
    }
    if (features.length >= 10) break;
  }

  return features;
}

export function computeDualLigandOverlayMetrics(
  primaryDocking: DockingSimulationResult,
  overlayDocking: DockingSimulationResult,
  primarySmiles: string,
  overlaySmiles: string
): DualLigandOverlayMetrics {
  const pFeats = extract3DPharmacophoreFeatures(primaryDocking, primaryDocking.poses[0]?.offset ?? [0, 0, 0]);
  const oFeats = extract3DPharmacophoreFeatures(overlayDocking, overlayDocking.poses[0]?.offset ?? [0, 0, 0]);

  let matched = 0;
  let distSqSum = 0;
  for (const pf of pFeats) {
    const sameKind = oFeats.filter((of) => of.kind === pf.kind);
    if (sameKind.length === 0) continue;
    const minDist = Math.min(
      ...sameKind.map((of) => Math.hypot(pf.x - of.x, pf.y - of.y, pf.z - of.z))
    );
    if (minDist <= 2.4) {
      matched++;
      distSqSum += minDist * minDist;
    }
  }

  const parsedA = analyzeMolecule(primarySmiles);
  const parsedB = analyzeMolecule(overlaySmiles);
  const tan =
    parsedA.success && parsedB.success
      ? tanimotoSimilarity(parsedA.descriptors.morganOnBits, parsedB.descriptors.morganOnBits)
      : 0.35;

  const pharmacophoreMatchPct =
    pFeats.length > 0 ? Math.round((matched / pFeats.length) * 100) : 0;
  const alignedRmsdAngstrom = round(
    matched > 0
      ? clamp(Math.sqrt(distSqSum / matched) * 0.65, 0.35, 3.2)
      : clamp(2.8 - tan * 1.4, 0.9, 3.4),
    2
  );
  const shapeOverlapPct = Math.round(clamp(pharmacophoreMatchPct * 0.55 + tan * 45 + 15, 22, 98));

  return {
    referenceName: overlayDocking.moleculeName,
    candidateName: primaryDocking.moleculeName,
    alignedRmsdAngstrom,
    pharmacophoreMatchPct,
    shapeOverlapPct,
    sharedFeaturesCount: matched,
    totalReferenceFeatures: pFeats.length,
  };
}

// ============================================================================
// 4. Batch Virtual High-Throughput Screening (vHTS) Funnel & Chemical Space Map
// ============================================================================

export interface VhtsInputCompound {
  id: string;
  name: string;
  smiles: string;
  scaffoldFamily?: string;
}

export interface VhtsFunnelStage {
  stageIndex: number;
  label: string;
  remainingCount: number;
  passRatePct: number;
  criterion: string;
}

export interface VhtsChemicalSpacePoint {
  id: string;
  name: string;
  smiles: string;
  scaffoldCluster: string;
  clusterColor: string;
  x: number; // 0..100 normalized PC1 (Lipophilicity / Size axis)
  y: number; // 0..100 normalized PC2 (Polarity / Solubility / Drug-likeness axis)
  mw: number;
  logP: number;
  logS: number;
  toxRiskPct: number;
  qed: number;
  mpoScore: number;
  passedAllGates: boolean;
  eliminatedAtStage: number | null;
}

export interface VhtsScreeningResult {
  targetSymbol: string;
  totalInputCount: number;
  passedCount: number;
  clusterCount: number;
  funnelStages: VhtsFunnelStage[];
  points: VhtsChemicalSpacePoint[];
  topClusterHits: VhtsChemicalSpacePoint[];
}

const CLUSTER_PALETTE = [
  '#2563EB', // Blue - Quinazoline / Pyrimidine
  '#0D9488', // Teal - Indazole / Pyrazole
  '#7C3AED', // Violet - Sulfonamide / Benzamide
  '#D97706', // Amber - Thiazole / Oxazole
  '#059669', // Emerald - Pyridine / Piperazine
  '#DC2626', // Rose - Miscellaneous / Outlier
];

interface ScaffoldTemplate {
  family: string;
  base: string;
  prefix: string;
}

const VHTS_SCAFFOLD_TEMPLATES: ScaffoldTemplate[] = [
  { family: 'Quinazoline Kinase Core', base: 'c1ccc2ncncc2c1', prefix: 'QNZ' },
  { family: 'Pyrazolopyrimidine Core', base: 'c1cc(N)nc2[nH]ncc12', prefix: 'PZP' },
  { family: 'Indazole-Amide Core', base: 'O=C(Nc1ccc2[nH]ncc2c1)', prefix: 'IND' },
  { family: 'Pyridyl-Sulfonamide Core', base: 'O=S(=O)(Nc1ccncc1)c2ccccc2', prefix: 'PSA' },
  { family: 'Aminothiazole GKA Core', base: 'O=C(Nc1nccs1)c2ccccc2', prefix: 'ATZ' },
  { family: 'Piperazinyl-Benzamide Core', base: 'O=C(c1ccccc1)N2CCNCC2', prefix: 'PBZ' },
];

const VHTS_DECORATORS: Array<{ suffix: string; tag: string }> = [
  { suffix: '', tag: 'Parent' },
  { suffix: 'F', tag: 'Fluoro' },
  { suffix: 'C', tag: 'Methyl' },
  { suffix: 'OC', tag: 'Methoxy' },
  { suffix: 'C(F)(F)F', tag: 'CF3' },
  { suffix: 'Cl', tag: 'Chloro' },
  { suffix: 'O', tag: 'Hydroxyl' },
  { suffix: 'N', tag: 'Amino' },
  { suffix: 'CC', tag: 'Ethyl' },
  { suffix: 'C#N', tag: 'Cyano' },
  { suffix: 'CO', tag: 'Hydroxymethyl' },
  { suffix: 'OCC', tag: 'Ethoxy' },
  { suffix: 'NC', tag: 'Methylamino' },
  { suffix: 'C(C)C', tag: 'Isopropyl' },
  { suffix: 'N1CCOCC1', tag: 'Morpholino' },
  { suffix: 'C1CC1', tag: 'Cyclopropyl' },
  { suffix: 'S(=O)(=O)C', tag: 'Mesyl' },
  { suffix: 'C(=O)N', tag: 'Carboxamide' },
  { suffix: 'c1ccncc1', tag: 'Pyridyl' },
  { suffix: 'c1ccccc1', tag: 'Phenyl' },
];

/**
 * Deterministically builds a chemically valid 120–500 compound virtual screening library
 * spanning 6 distinct medicinal-chemistry scaffold families for instant vHTS benchmarking.
 */
export function generateCuratedVhtsLibrary(size = 120): VhtsInputCompound[] {
  const targetSize = clamp(Math.floor(size), 24, 500);
  const items: VhtsInputCompound[] = [];
  let idx = 1;

  const variants: Array<{ family: string; prefix: string; build: (dec: string, cap?: string) => string }> = [
    {
      family: 'Quinazoline Kinase Core',
      prefix: 'QNZ',
      build: (dec, cap = '') =>
        dec
          ? `c1cc(${dec})c2ncnc(Nc3ccc(${cap || 'H'})cc3)c2c1`.replace('([H])', '').replace('(H)', '')
          : cap
            ? `c1ccc2ncnc(Nc3ccc(${cap})cc3)c2c1`
            : 'c1ccc2ncnc(Nc3ccccc3)c2c1',
    },
    {
      family: 'Pyrazolopyrimidine Core',
      prefix: 'PZP',
      build: (dec, cap = '') =>
        dec
          ? cap
            ? `c1cc(${dec})cc(c1)c2cn(${cap})c3ncnc(N)c23`
            : `c1cc(${dec})cc(c1)c2cn[nH]c3ncnc(N)c23`
          : cap
            ? `c1ccccc1c2cn(${cap})c3ncnc(N)c23`
            : 'c1ccccc1c2cn[nH]c3ncnc(N)c23',
    },
    {
      family: 'Indazole-Amide Core',
      prefix: 'IND',
      build: (dec, cap = '') =>
        dec
          ? cap
            ? `O=C(Nc1ccc2n(${cap})ncc2c1)c3ccc(${dec})cc3`
            : `O=C(Nc1ccc2[nH]ncc2c1)c3ccc(${dec})cc3`
          : cap
            ? `O=C(Nc1ccc2n(${cap})ncc2c1)c3ccccc3`
            : 'O=C(Nc1ccc2[nH]ncc2c1)c3ccccc3',
    },
    {
      family: 'Pyridyl-Sulfonamide Core',
      prefix: 'PSA',
      build: (dec, cap = '') =>
        dec
          ? cap
            ? `O=S(=O)(Nc1cc(${cap})ncc1)c2ccc(${dec})cc2`
            : `O=S(=O)(Nc1ccncc1)c2ccc(${dec})cc2`
          : cap
            ? `O=S(=O)(Nc1cc(${cap})ncc1)c2ccccc2`
            : 'O=S(=O)(Nc1ccncc1)c2ccccc2',
    },
    {
      family: 'Aminothiazole GKA Core',
      prefix: 'ATZ',
      build: (dec, cap = '') =>
        dec
          ? cap
            ? `O=C(Nc1nc(${cap})cs1)c2ccc(${dec})cc2`
            : `O=C(Nc1nccs1)c2ccc(${dec})cc2`
          : cap
            ? `O=C(Nc1nc(${cap})cs1)c2ccccc2`
            : 'O=C(Nc1nccs1)c2ccccc2',
    },
    {
      family: 'Piperazinyl-Benzamide Core',
      prefix: 'PBZ',
      build: (dec, cap = '') =>
        dec
          ? `O=C(c1ccc(${dec})cc1)N2CCN(${cap || 'C'})CC2`
          : `O=C(c1ccccc1)N2CCN(${cap || 'C'})CC2`,
    },
  ];

  const capPasses: Array<{ cap: string; capTag: string }> = [
    { cap: '', capTag: '' },
    { cap: 'C', capTag: 'N-Me' },
    { cap: 'CCO', capTag: 'Hydroxyethyl' },
    { cap: 'CC', capTag: 'Ethyl' },
    { cap: 'COC', capTag: 'Methoxymethyl' },
  ];

  // Add a few deliberately lipophilic / toxic / out-of-Ro5 compounds so the funnel visibly filters realistic attrition
  for (let p = 0; p < capPasses.length && items.length < targetSize; p++) {
    const { cap, capTag } = capPasses[p];
    for (let d = 0; d < VHTS_DECORATORS.length && items.length < targetSize; d++) {
      const dec = VHTS_DECORATORS[d];
      for (let v = 0; v < variants.length && items.length < targetSize; v++) {
        const tmpl = variants[v];
        let sm = tmpl.build(dec.suffix, cap);
        if (d === 19 && v % 2 === 0) {
          // Oversized hydrophobic outlier for Ro5 filter demonstration
          sm =
            p === 0
              ? 'CCCCCCCc1ccc(cc1)C(=O)Nc2ccc(cc2)c3ccc(cc3)C(=O)Nc4ccccc4'
              : `CCCC${'C'.repeat(p)}c1ccc(cc1)C(=O)Nc2ccc(cc2)c3ccc(cc3)C(=O)Nc4ccccc4`;
        } else if (d === 18 && v === 0) {
          // Michael acceptor + nitro alert for PAINS/Tox filter demonstration
          sm =
            p === 0
              ? 'C=CC(=O)Nc1ccc([N+](=O)[O-])cc1'
              : `C=CC(=O)Nc1ccc([N+](=O)[O-])c(${'C'.repeat(p)})c1`;
        }
        items.push({
          id: `VHTS-${String(idx).padStart(3, '0')}`,
          name: `${tmpl.prefix}-${String(idx).padStart(3, '0')} (${capTag ? `${capTag}-${dec.tag}` : dec.tag})`,
          smiles: sm,
          scaffoldFamily: tmpl.family,
        });
        idx++;
      }
    }
  }

  return items;
}

export function formatVhtsLibraryAsSmilesText(compounds: VhtsInputCompound[]): string {
  return compounds.map((c) => `${c.smiles},${c.name}`).join('\n');
}

function inferScaffoldCluster(smiles: string, provided?: string): string {
  if (provided) return provided;
  if (/ncnc/i.test(smiles)) return 'Quinazoline / Pyrimidine';
  if (/\[nH\]n|nn/i.test(smiles)) return 'Indazole / Pyrazole';
  if (/S\(=O\)\(=O\)/i.test(smiles)) return 'Sulfonamide Series';
  if (/nccs|scn/i.test(smiles)) return 'Aminothiazole Series';
  if (/N\dCCN/i.test(smiles)) return 'Piperazine-Amide Series';
  return 'Diverse / Novel Scaffold';
}

export function parseCustomVhtsText(rawText: string): VhtsInputCompound[] {
  const rawLines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#'));

  const out: VhtsInputCompound[] = [];
  for (let i = 0; i < rawLines.length && out.length < 500; i++) {
    const line = rawLines[i];
    // Preserve spaces inside molecule names when comma/tab/semicolon delimited
    const hasStructuredDelim = /[,\t;]/.test(line);
    const parts = (hasStructuredDelim ? line.split(/[,\t;]+/) : line.split(/\s+/))
      .map((p) => p.trim().replace(/^["']|["']$/g, ''))
      .filter(Boolean);
    if (parts.length === 0) continue;

    // Skip CSV/TSV header lines (e.g. "smiles,name" or "id,smiles")
    if (
      i === 0 &&
      parts.every((p) => /^(smiles|canonical_smiles|structure|name|compound|compound_id|mol_id|id)$/i.test(p))
    ) {
      continue;
    }

    // Accept "SMILES,Name" or "Name,SMILES" or "ID,Name,SMILES" or bare "SMILES"
    let smiles = parts[0];
    let name = parts[1] ?? `LIB-${String(out.length + 1).padStart(3, '0')}`;
    if (parts.length >= 2) {
      const checkFirst = analyzeMolecule(parts[0]);
      if (!checkFirst.success) {
        const checkSecond = analyzeMolecule(parts[1]);
        if (checkSecond.success) {
          name = parts[0];
          smiles = parts[1];
        } else if (parts.length >= 3 && analyzeMolecule(parts[2]).success) {
          name = parts[1] || parts[0];
          smiles = parts[2];
        }
      }
    }
    out.push({
      id: `LIB-${String(out.length + 1).padStart(3, '0')}`,
      name: name.slice(0, 48),
      smiles: smiles.slice(0, 260),
    });
  }
  return out;
}

export function runVirtualHtsFunnel(
  compounds: VhtsInputCompound[],
  target: ProteinTarget,
  options?: {
    maxMw?: number;
    maxLogP?: number;
    minMpoScore?: number;
    maxToxPct?: number;
  }
): VhtsScreeningResult {
  const maxMw = options?.maxMw ?? 500;
  const maxLogP = options?.maxLogP ?? 5.0;
  const minMpoScore = options?.minMpoScore ?? 58;
  const maxToxPct = options?.maxToxPct ?? 45;

  const capped = compounds.slice(0, 500);
  const totalInputCount = capped.length;

  // Stage 1: Valid Chemical Structure & Canonical Deduplication
  const validItems: Array<{
    input: VhtsInputCompound;
    mw: number;
    logP: number;
    tpsa: number;
    qed: number;
    logS: number;
    toxPct: number;
    lipinskiOk: boolean;
    hasPainsAlert: boolean;
    mpoScore: number;
    scaffoldCluster: string;
  }> = [];

  const seenCanonical = new Set<string>();
  const targetBias = /gck|pparg|glp1r/i.test(target.symbol)
    ? 4
    : /egfr|kras|braf|wee1/i.test(target.symbol)
      ? 6
      : 3;

  for (const item of capped) {
    const parsed = analyzeMolecule(item.smiles, { name: item.name });
    if (!parsed.success) continue;
    if (seenCanonical.has(parsed.descriptors.canonicalSmiles)) continue;
    seenCanonical.add(parsed.descriptors.canonicalSmiles);

    const esol = predictEsolSolubility(parsed.descriptors);
    const tox = predictTox21(parsed.descriptors);
    const toxPct = round(tox.overallRiskScore * 100, 1);
    const lipinskiOk =
      parsed.descriptors.molecularWeight <= maxMw &&
      parsed.descriptors.logP <= maxLogP &&
      parsed.descriptors.lipinski.violations <= 1 &&
      parsed.descriptors.tpsa <= 140;
    const hasPainsAlert = tox.structuralAlerts.length > 0;

    // Fast deterministic MPO score aligned with evaluateAndRankCandidates + target MoA profile
    const solNorm = clamp(((esol.logS + 7.5) / 7.5) * 100, 5, 100);
    const safNorm = clamp((1 - tox.overallRiskScore) * 100, 5, 100);
    const qedNorm = clamp(parsed.descriptors.qedEstimate * 100, 5, 100);
    const lipPenalty = parsed.descriptors.lipinski.violations * 8;
    const scaffoldBonus =
      (/egfr|kras|braf|wee1/i.test(target.symbol) && /ncnc|\[nH\]n/i.test(parsed.descriptors.canonicalSmiles)) ||
      (/gck|pparg/i.test(target.symbol) && /nccs|c1n[nH]?cc1|C\(=O\)O/i.test(parsed.descriptors.canonicalSmiles))
        ? targetBias
        : 0;
    const physMpo = clamp(
      solNorm * 0.25 + safNorm * 0.35 + qedNorm * 0.35 + scaffoldBonus - lipPenalty + 6,
      10,
      96
    );
    const moaProfile = evaluateTargetMechanismProfile(
      parsed.descriptors,
      parsed.descriptors.canonicalSmiles,
      target,
      item.name
    );
    const mpoScore = round(
      moaProfile.mechanismAxisKey !== 'GENERAL_MOA_FITNESS'
        ? clamp(physMpo * 0.65 + moaProfile.moaScore * 0.35 - moaProfile.safetyVetoPenalty * 0.7, 10, 96)
        : physMpo,
      1
    );

    validItems.push({
      input: { ...item, smiles: parsed.descriptors.canonicalSmiles },
      mw: parsed.descriptors.molecularWeight,
      logP: parsed.descriptors.logP,
      tpsa: parsed.descriptors.tpsa,
      qed: parsed.descriptors.qedEstimate,
      logS: esol.logS,
      toxPct,
      lipinskiOk,
      hasPainsAlert,
      mpoScore,
      scaffoldCluster: inferScaffoldCluster(parsed.descriptors.canonicalSmiles, item.scaffoldFamily),
    });
  }

  // Evaluate 5 funnel gates
  let s2Count = 0;
  let s3Count = 0;
  let s4Count = 0;

  const clusterIndexMap = new Map<string, number>();
  const getClusterColor = (cluster: string): string => {
    if (!clusterIndexMap.has(cluster)) {
      clusterIndexMap.set(cluster, clusterIndexMap.size);
    }
    return CLUSTER_PALETTE[clusterIndexMap.get(cluster)! % CLUSTER_PALETTE.length];
  };

  // Compute descriptor bounds for clean 2D chemical-space projection (PC1: Size/LogP, PC2: Polarity/QED)
  const rawCoords = validItems.map((v) => ({
    pc1: v.logP * 14 + (v.mw - 300) * 0.14,
    pc2: v.tpsa * 0.55 + v.qed * 55 + v.logS * 6,
  }));
  const minX = rawCoords.length > 0 ? Math.min(...rawCoords.map((c) => c.pc1)) : 0;
  const maxX = rawCoords.length > 0 ? Math.max(...rawCoords.map((c) => c.pc1)) : 1;
  const minY = rawCoords.length > 0 ? Math.min(...rawCoords.map((c) => c.pc2)) : 0;
  const maxY = rawCoords.length > 0 ? Math.max(...rawCoords.map((c) => c.pc2)) : 1;
  const spanX = Math.max(0.01, maxX - minX);
  const spanY = Math.max(0.01, maxY - minY);

  const points: VhtsChemicalSpacePoint[] = validItems.map((v, i) => {
    let eliminatedAtStage: number | null = null;
    if (!v.lipinskiOk) {
      eliminatedAtStage = 2;
    } else {
      s2Count++;
      if (v.hasPainsAlert || v.toxPct > maxToxPct) {
        eliminatedAtStage = 3;
      } else {
        s3Count++;
        if (v.mpoScore < minMpoScore) {
          eliminatedAtStage = 4;
        } else {
          s4Count++;
        }
      }
    }

    const x = round(6 + ((rawCoords[i].pc1 - minX) / spanX) * 88, 1);
    const y = round(6 + ((rawCoords[i].pc2 - minY) / spanY) * 88, 1);

    return {
      id: v.input.id,
      name: v.input.name,
      smiles: v.input.smiles,
      scaffoldCluster: v.scaffoldCluster,
      clusterColor: getClusterColor(v.scaffoldCluster),
      x,
      y,
      mw: round(v.mw, 1),
      logP: round(v.logP, 2),
      logS: round(v.logS, 2),
      toxRiskPct: v.toxPct,
      qed: round(v.qed, 2),
      mpoScore: v.mpoScore,
      passedAllGates: eliminatedAtStage === null,
      eliminatedAtStage,
    };
  });

  // Stage 5: Scaffold-diverse cluster representatives (top 2 per passing scaffold cluster, max 12 hits)
  const passing = points
    .filter((p) => p.passedAllGates)
    .sort((a, b) => b.mpoScore - a.mpoScore);

  const byCluster = new Map<string, VhtsChemicalSpacePoint[]>();
  for (const p of passing) {
    if (!byCluster.has(p.scaffoldCluster)) byCluster.set(p.scaffoldCluster, []);
    byCluster.get(p.scaffoldCluster)!.push(p);
  }

  const topClusterHits: VhtsChemicalSpacePoint[] = [];
  for (const [, list] of byCluster) {
    topClusterHits.push(...list.slice(0, 2));
  }
  topClusterHits.sort((a, b) => b.mpoScore - a.mpoScore);
  const finalHits = topClusterHits.slice(0, 12);

  const pct = (n: number) =>
    totalInputCount > 0 ? Math.round((n / totalInputCount) * 100) : 0;

  const funnelStages: VhtsFunnelStage[] = [
    {
      stageIndex: 1,
      label: 'Valid SMILES & Dedup',
      remainingCount: validItems.length,
      passRatePct: pct(validItems.length),
      criterion: `Canonicalized unique structures (≤500)`,
    },
    {
      stageIndex: 2,
      label: 'Lipinski Ro5 & Veber Filter',
      remainingCount: s2Count,
      passRatePct: pct(s2Count),
      criterion: `MW ≤ ${maxMw}, cLogP ≤ ${maxLogP}, TPSA ≤ 140 Å²`,
    },
    {
      stageIndex: 3,
      label: 'PAINS & Tox21 Clean Screen',
      remainingCount: s3Count,
      passRatePct: pct(s3Count),
      criterion: `0 structural alerts, Tox21 ≤ ${maxToxPct}%`,
    },
    {
      stageIndex: 4,
      label: `${target.symbol} MPO Enrichment`,
      remainingCount: s4Count,
      passRatePct: pct(s4Count),
      criterion: `Target MPO Score ≥ ${minMpoScore}`,
    },
    {
      stageIndex: 5,
      label: 'Scaffold-Diverse Cluster Hits',
      remainingCount: finalHits.length,
      passRatePct: pct(finalHits.length),
      criterion: `Top 2 representatives / scaffold cluster (${byCluster.size} clusters)`,
    },
  ];

  // Keep reference import used for clean module boundary
  void evaluateAndRankCandidates;

  return {
    targetSymbol: target.symbol,
    totalInputCount,
    passedCount: s4Count,
    clusterCount: byCluster.size,
    funnelStages,
    points,
    topClusterHits: finalHits,
  };
}

/**
 * Selects up to `maxHits` (1..500) scaffold-diverse screened hits from a vHTS result
 * for direct synchronization into the Workspace candidate batch & multi-agent pipeline.
 * Falls back gracefully to highest-MPO valid molecules if strict funnel gates pass fewer hits.
 */
export function selectVhtsWorkspaceSyncHits(
  result: VhtsScreeningResult,
  maxHits = 12
): CandidateInputItem[] {
  const limit = clamp(Math.floor(maxHits), 1, 500);
  const picked: CandidateInputItem[] = [];
  const seenSmiles = new Set<string>();

  const tryPush = (pt: VhtsChemicalSpacePoint) => {
    if (picked.length >= limit) return;
    if (seenSmiles.has(pt.smiles)) return;
    seenSmiles.add(pt.smiles);
    picked.push({
      id: pt.id,
      name: pt.name,
      smiles: pt.smiles,
    });
  };

  for (const hit of result.topClusterHits) {
    tryPush(hit);
  }
  if (picked.length < limit) {
    const passingSorted = result.points
      .filter((p) => p.passedAllGates)
      .sort((a, b) => b.mpoScore - a.mpoScore);
    for (const pt of passingSorted) {
      tryPush(pt);
    }
  }
  if (picked.length < limit) {
    const allSorted = [...result.points].sort((a, b) => b.mpoScore - a.mpoScore);
    for (const pt of allSorted) {
      tryPush(pt);
    }
  }

  return picked;
}
