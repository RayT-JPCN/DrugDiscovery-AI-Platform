import { analyzeMolecule } from './smiles';
import { predictEsolSolubility } from './predictions';
import { computeSafetyPharmacology } from './preclinicalEngine';
import { computeHumanDoseAndTi } from './clinicalDoseAndSketcher';
import { computePkaAndLogDProfile } from './pkaAllometryAndRateLimit';
import { computePatentNovelty } from './discoveryEngine';
import { evaluateBcsAndFormulation } from './v115Engine';
import { simulateIndGlpToxAndGantt } from './v117Engine';
import { evaluateOnTargetSafetyProfile } from './v118Engine';
import type { CandidateEvaluation, MoleculeAnalysisResult, ProteinTarget } from './types';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function round(val: number, digits = 2): number {
  const f = Math.pow(10, digits);
  return Math.round(val * f) / f;
}

// ============================================================================
// 1. Clinical DDI (CYP Inhibition/TDI/Induction + Transporters + Co-Medications)
// ============================================================================

export type DdiRiskLevel = 'LOW' | 'MODERATE' | 'HIGH';

export interface CypDdiEnzymeRow {
  isoform: 'CYP3A4' | 'CYP2D6' | 'CYP2C9' | 'CYP2C19' | 'CYP1A2';
  ic50Um: number;
  fdaR1Ratio: number; // 1 + Imax,u / Ki (FDA trigger >= 1.02)
  tdiMbiRisk: DdiRiskLevel;
  inductionRisk: DdiRiskLevel;
  victimFmPct: number;
  clinicalTrigger: 'CLEAR' | 'MONITOR' | 'CLINICAL_STUDY';
}

export interface TransporterDdiRow {
  transporter: 'P-gp (ABCB1)' | 'BCRP (ABCG2)' | 'OATP1B1 (SLCO1B1)';
  substrateRisk: DdiRiskLevel;
  inhibitorIc50Um: number;
  inhibitorRisk: DdiRiskLevel;
  clinicalNote: string;
}

export interface CoMedicationScenario {
  id: string;
  drugName: string;
  clinicalClass: string;
  role: 'PERPETRATOR' | 'VICTIM';
  pathway: string;
  aucFoldChange: number; // e.g., 2.4x or 0.42x
  severity: 'GREEN' | 'AMBER' | 'RED';
  fdaLabelAction: string;
}

export interface ClinicalDdiAssessment {
  moleculeName: string;
  targetSymbol: string;
  cmaxUnboundUm: number;
  cypTable: CypDdiEnzymeRow[];
  transporters: TransporterDdiRow[];
  coMedications: CoMedicationScenario[];
  tdiStructuralAlerts: string[];
  ppiAcidReductionRisk: DdiRiskLevel;
  ppiExposureDropPct: number;
  fdaDdiVerdict:
    | 'NO_CLINICAL_DDI_NEEDED'
    | 'CLINICAL_DDI_STUDY_REQUIRED'
    | 'CONTRAINDICATED_OR_LABEL_RESTRICTION';
  protocolRecommendations: string[];
}

export function evaluateClinicalDdiProfile(
  evaluation: CandidateEvaluation,
  target: ProteinTarget
): ClinicalDdiAssessment {
  const d = evaluation.descriptors;
  const sm = evaluation.smiles;
  const smUpper = sm.toUpperCase();
  const safety = computeSafetyPharmacology(evaluation, target, null);
  const dose = computeHumanDoseAndTi(evaluation, target, null);
  const pka = computePkaAndLogDProfile(sm, d);

  // Free Cmax in uM
  const cmaxUnboundUm = round(clamp(dose.predictedCmaxFreeNm / 1000, 0.005, 25), 3);

  // Structural alerts for Time-Dependent Inhibition (TDI / Mechanism-Based Inactivation)
  const tdiStructuralAlerts: string[] = [];
  if (/c1ccoc1|C1=COC=C1/i.test(sm)) tdiStructuralAlerts.push('Furan ring (epoxide/cis-enedial MBI alert)');
  if (/c1ccsc1|C1=CSC=C1/i.test(sm)) tdiStructuralAlerts.push('Thiophene ring (S-oxide reactive metabolite alert)');
  if (/C#C/.test(sm)) tdiStructuralAlerts.push('Terminal/internal alkyne (ketene CYP inactivation alert)');
  if (/OCOc1|c1cc2OCOc2/i.test(sm)) tdiStructuralAlerts.push('Methylenedioxyphenyl (MIC carbene complex alert)');
  if (/NC1CC1|N\(.*\)C1CC1/i.test(sm)) tdiStructuralAlerts.push('Cyclopropylamine (ring-opening radical MBI alert)');
  if (/c1ccc\(N\)cc1|Nc1ccccc1/i.test(sm) && d.logP > 2.8) {
    tdiStructuralAlerts.push('Electron-rich aniline (quinoneimine reactive oxidation alert)');
  }

  const hasBasicN = pka.ionClass === 'BASE' || pka.ionClass === 'ZWITTERION';
  const hasAcid = pka.ionClass === 'ACID';
  const hasTdiAlert = tdiStructuralAlerts.length > 0;

  const getBaseRisk = (iso: CypDdiEnzymeRow['isoform']) =>
    safety.cypDdi.find((x) => x.isoform === iso)?.inhibitionRiskPct ?? 22;

  const isoList: CypDdiEnzymeRow['isoform'][] = ['CYP3A4', 'CYP2D6', 'CYP2C9', 'CYP2C19', 'CYP1A2'];

  // Distribute victim fm% realistically (summing <= 95%)
  const rawFm: Record<CypDdiEnzymeRow['isoform'], number> = {
    CYP3A4: clamp(Math.round(32 + Math.max(0, d.molecularWeight - 340) * 0.14 + Math.max(0, d.logP - 2) * 6), 15, 72),
    CYP2D6: hasBasicN ? clamp(Math.round(24 + Math.max(0, d.logP - 1.5) * 5), 10, 42) : 6,
    CYP2C9: hasAcid ? clamp(Math.round(30 + Math.max(0, d.logP - 1.5) * 4), 12, 48) : 8,
    CYP2C19: clamp(Math.round(8 + (d.hBondAcceptors >= 5 ? 6 : 0)), 4, 20),
    CYP1A2: d.aromaticRingCount >= 3 && d.molecularWeight < 400 ? 18 : 5,
  };
  const fmTotal = Object.values(rawFm).reduce((s, v) => s + v, 0);
  const fmScale = fmTotal > 92 ? 92 / fmTotal : 1;

  const cypTable: CypDdiEnzymeRow[] = isoList.map((isoform) => {
    const riskPct = getBaseRisk(isoform);
    const ic50Um = round(clamp(48 * Math.pow(10, -((riskPct - 12) / 38)), 0.18, 60), 2);
    const kiEst = ic50Um / 2;
    const fdaR1Ratio = round(1 + cmaxUnboundUm / Math.max(0.05, kiEst), 3);

    const tdiMbiRisk: DdiRiskLevel =
      isoform === 'CYP3A4' && hasTdiAlert
        ? 'HIGH'
        : hasTdiAlert && (isoform === 'CYP2D6' || isoform === 'CYP2C9')
          ? 'MODERATE'
          : riskPct >= 65
            ? 'MODERATE'
            : 'LOW';

    const inductionRisk: DdiRiskLevel =
      isoform === 'CYP3A4' && d.logP >= 3.8 && d.molecularWeight >= 420
        ? 'HIGH'
        : isoform === 'CYP3A4' && d.logP >= 3.0
          ? 'MODERATE'
          : isoform === 'CYP1A2' && d.aromaticRingCount >= 3
            ? 'MODERATE'
            : 'LOW';

    const clinicalTrigger: CypDdiEnzymeRow['clinicalTrigger'] =
      fdaR1Ratio >= 1.1 || tdiMbiRisk === 'HIGH' || inductionRisk === 'HIGH'
        ? 'CLINICAL_STUDY'
        : fdaR1Ratio >= 1.02 || tdiMbiRisk === 'MODERATE' || inductionRisk === 'MODERATE'
          ? 'MONITOR'
          : 'CLEAR';

    return {
      isoform,
      ic50Um,
      fdaR1Ratio,
      tdiMbiRisk,
      inductionRisk,
      victimFmPct: Math.round(rawFm[isoform] * fmScale),
      clinicalTrigger,
    };
  });

  // Transporters: P-gp, BCRP, OATP1B1
  const pgpSubRisk: DdiRiskLevel =
    d.tpsa > 90 || d.hBondDonors >= 3 || d.molecularWeight > 460
      ? 'HIGH'
      : d.tpsa > 68 || d.molecularWeight > 380
        ? 'MODERATE'
        : 'LOW';
  const pgpInhIc50 = round(clamp(32 - Math.max(0, d.logP - 2.2) * 8 - (hasBasicN ? 6 : 0), 0.6, 50), 2);
  const pgpInhRisk: DdiRiskLevel = pgpInhIc50 < 3 ? 'HIGH' : pgpInhIc50 < 12 ? 'MODERATE' : 'LOW';

  const bcrpSubRisk: DdiRiskLevel =
    d.aromaticRingCount >= 2 && (d.tpsa > 75 || /S\(=O\)\(=O\)/i.test(sm)) ? 'MODERATE' : 'LOW';
  const bcrpInhIc50 = round(clamp(28 - Math.max(0, d.logP - 2.0) * 6.5 - d.aromaticRingCount * 2, 0.8, 50), 2);
  const bcrpInhRisk: DdiRiskLevel = bcrpInhIc50 < 3 ? 'HIGH' : bcrpInhIc50 < 12 ? 'MODERATE' : 'LOW';

  const oatpSubRisk: DdiRiskLevel = hasAcid && d.molecularWeight > 400 ? 'HIGH' : hasAcid ? 'MODERATE' : 'LOW';
  const oatpInhIc50 = round(clamp(hasAcid ? 18 - d.logP * 3 : 38 - d.logP * 4.5, 0.5, 60), 2);
  const oatpInhRisk: DdiRiskLevel = oatpInhIc50 < 2.5 ? 'HIGH' : oatpInhIc50 < 10 ? 'MODERATE' : 'LOW';

  const transporters: TransporterDdiRow[] = [
    {
      transporter: 'P-gp (ABCB1)',
      substrateRisk: pgpSubRisk,
      inhibitorIc50Um: pgpInhIc50,
      inhibitorRisk: pgpInhRisk,
      clinicalNote:
        pgpInhRisk === 'HIGH'
          ? 'Gut [I2]/IC50 > 10 threshold likely exceeded; check digoxin/dabigatran co-dosing.'
          : pgpSubRisk === 'HIGH'
            ? 'Significant efflux liability may cap CNS penetration and oral Fa.'
            : 'Low efflux and gut P-gp inhibition risk.',
    },
    {
      transporter: 'BCRP (ABCG2)',
      substrateRisk: bcrpSubRisk,
      inhibitorIc50Um: bcrpInhIc50,
      inhibitorRisk: bcrpInhRisk,
      clinicalNote:
        bcrpInhRisk === 'HIGH'
          ? 'Monitor rosuvastatin/topotecan AUC elevation via intestinal BCRP blockade.'
          : 'Acceptable intestinal BCRP interaction profile.',
    },
    {
      transporter: 'OATP1B1 (SLCO1B1)',
      substrateRisk: oatpSubRisk,
      inhibitorIc50Um: oatpInhIc50,
      inhibitorRisk: oatpInhRisk,
      clinicalNote:
        oatpInhRisk === 'HIGH'
          ? 'Hepatic statin uptake blockade risk; monitor myopathy / CPK with atorvastatin.'
          : oatpSubRisk === 'HIGH'
            ? 'Active hepatic uptake; check SLCO1B1*15 polymorphism & cyclosporine DDI.'
            : 'Low hepatic OATP1B1 interaction risk.',
    },
  ];

  // Gastric pH / PPI Acid-Reduction Victim Risk
  const ppiExposureDropPct = hasBasicN
    ? Math.round(clamp(18 + Math.max(0, d.logP - 2.2) * 14 + (evaluation.esol.logS < -4 ? 18 : 0), 8, 68))
    : Math.round(clamp(4 + (evaluation.esol.logS < -5 ? 8 : 0), 2, 18));
  const ppiAcidReductionRisk: DdiRiskLevel =
    ppiExposureDropPct >= 40 ? 'HIGH' : ppiExposureDropPct >= 20 ? 'MODERATE' : 'LOW';

  const cyp3a4 = cypTable[0];
  const cyp2c9 = cypTable[2];

  // Classic 6 Co-Medication AUC Fold-Change Matrix
  const midazolamFold = round(
    clamp(
      1 + (cyp3a4.fdaR1Ratio - 1) * 5.2 + (cyp3a4.tdiMbiRisk === 'HIGH' ? 1.85 : cyp3a4.tdiMbiRisk === 'MODERATE' ? 0.55 : 0),
      1.0,
      7.5
    ),
    2
  );
  const statinFold = round(
    clamp(
      1 + (oatpInhRisk === 'HIGH' ? 1.45 : oatpInhRisk === 'MODERATE' ? 0.45 : 0.08) + (bcrpInhRisk === 'HIGH' ? 0.65 : 0.12) + (midazolamFold - 1) * 0.25,
      1.0,
      5.2
    ),
    2
  );
  const warfarinFold = round(
    clamp(1 + (cyp2c9.fdaR1Ratio - 1) * 4.5 + (cyp2c9.ic50Um < 5 ? 0.45 : 0.05), 1.0, 3.8),
    2
  );
  const ppiFold = round(clamp(1 - ppiExposureDropPct / 100, 0.28, 0.98), 2);
  const ketoVictimFold = round(clamp(1 / Math.max(0.18, 1 - (cyp3a4.victimFmPct / 100) * 0.88), 1.08, 5.4), 2);
  const rifampinVictimFold = round(
    clamp(1 - (cyp3a4.victimFmPct / 100) * 0.82 - (pgpSubRisk === 'HIGH' ? 0.08 : 0), 0.16, 0.88),
    2
  );

  const coMedications: CoMedicationScenario[] = [
    {
      id: 'midazolam',
      drugName: 'Midazolam',
      clinicalClass: 'CYP3A4 Sensitive Substrate',
      role: 'PERPETRATOR',
      pathway: 'CYP3A4 (Reversible + TDI)',
      aucFoldChange: midazolamFold,
      severity: midazolamFold >= 2.0 ? 'RED' : midazolamFold >= 1.25 ? 'AMBER' : 'GREEN',
      fdaLabelAction:
        midazolamFold >= 2.0
          ? 'Clinical Midazolam DDI study required; avoid narrow-TI CYP3A4 co-meds.'
          : midazolamFold >= 1.25
            ? 'Mild/Moderate perpetrator; monitor sensitive CYP3A4 substrates.'
            : 'No clinical CYP3A4 perpetrator study required.',
    },
    {
      id: 'statin',
      drugName: 'Rosuvastatin / Atorvastatin',
      clinicalClass: 'OATP1B1 + BCRP + CYP3A4',
      role: 'PERPETRATOR',
      pathway: 'OATP1B1 / BCRP',
      aucFoldChange: statinFold,
      severity: statinFold >= 2.0 ? 'RED' : statinFold >= 1.35 ? 'AMBER' : 'GREEN',
      fdaLabelAction:
        statinFold >= 2.0
          ? 'Cap statin dose or evaluate in clinical cocktail DDI arm.'
          : statinFold >= 1.35
            ? 'Monitor myalgia/CPK when co-prescribed with high-dose statins.'
            : 'Safe to co-administer with standard statins.',
    },
    {
      id: 'warfarin',
      drugName: 'S-Warfarin',
      clinicalClass: 'CYP2C9 Narrow-TI Anticoagulant',
      role: 'PERPETRATOR',
      pathway: 'CYP2C9',
      aucFoldChange: warfarinFold,
      severity: warfarinFold >= 1.5 ? 'RED' : warfarinFold >= 1.2 ? 'AMBER' : 'GREEN',
      fdaLabelAction:
        warfarinFold >= 1.5
          ? 'INR monitoring mandatory; consider excluding warfarin in Phase I/II.'
          : warfarinFold >= 1.2
            ? 'Check INR closely during initiation/discontinuation.'
            : 'Low CYP2C9 interaction risk.',
    },
    {
      id: 'ppi',
      drugName: 'Omeprazole (PPI)',
      clinicalClass: 'Gastric Acid Reducer (pH ≥ 4.5)',
      role: 'VICTIM',
      pathway: 'Gastric pH Solubility',
      aucFoldChange: ppiFold,
      severity: ppiFold <= 0.6 ? 'RED' : ppiFold <= 0.8 ? 'AMBER' : 'GREEN',
      fdaLabelAction:
        ppiFold <= 0.6
          ? 'Avoid PPIs or run rabeprazole/famotidine clinical pH-effect study.'
          : ppiFold <= 0.8
            ? 'Stagger H2-blocker dosing or formulate with acidic microenvironment.'
            : 'pH-independent absorption; PPIs allowed in clinical protocol.',
    },
    {
      id: 'itraconazole',
      drugName: 'Itraconazole / Ketoconazole',
      clinicalClass: 'Strong CYP3A4 Inhibitor',
      role: 'VICTIM',
      pathway: `Victim fmCYP3A4 ≈ ${cyp3a4.victimFmPct}%`,
      aucFoldChange: ketoVictimFold,
      severity: ketoVictimFold >= 2.5 ? 'RED' : ketoVictimFold >= 1.5 ? 'AMBER' : 'GREEN',
      fdaLabelAction:
        ketoVictimFold >= 2.5
          ? 'Mandatory strong CYP3A4 inhibitor victim study; reduce dose 50% if co-dosed.'
          : ketoVictimFold >= 1.5
            ? 'Moderate victim sensitivity; exclude strong 3A4 inhibitors in FIH.'
            : 'Minimal victim sensitivity to CYP3A4 blockade.',
    },
    {
      id: 'rifampin',
      drugName: 'Rifampin',
      clinicalClass: 'Strong CYP3A4 / P-gp Inducer',
      role: 'VICTIM',
      pathway: 'CYP3A4 / P-gp Induction',
      aucFoldChange: rifampinVictimFold,
      severity: rifampinVictimFold <= 0.4 ? 'RED' : rifampinVictimFold <= 0.7 ? 'AMBER' : 'GREEN',
      fdaLabelAction:
        rifampinVictimFold <= 0.4
          ? 'Avoid strong CYP3A4 inducers; >60% efficacy loss expected.'
          : rifampinVictimFold <= 0.7
            ? 'Caution with chronic enzyme inducers (carbamazepine, phenytoin).'
            : 'Low induction victim liability.',
    },
  ];

  const redCount = coMedications.filter((m) => m.severity === 'RED').length;
  const clinicalTriggers = cypTable.filter((c) => c.clinicalTrigger === 'CLINICAL_STUDY').length;

  const fdaDdiVerdict: ClinicalDdiAssessment['fdaDdiVerdict'] =
    redCount >= 3 || (hasTdiAlert && midazolamFold >= 2.5)
      ? 'CONTRAINDICATED_OR_LABEL_RESTRICTION'
      : redCount >= 1 || clinicalTriggers >= 1
        ? 'CLINICAL_DDI_STUDY_REQUIRED'
        : 'NO_CLINICAL_DDI_NEEDED';

  const protocolRecommendations: string[] = [];
  const triggeredCyps = cypTable.filter((c) => c.clinicalTrigger === 'CLINICAL_STUDY');
  if (triggeredCyps.length > 0) {
    const summary = triggeredCyps.map((c) => `${c.isoform} (R1=${c.fdaR1Ratio.toFixed(2)})`).join(', ');
    protocolRecommendations.push(
      `FDA basic-model perpetrator trigger on ${summary} (Midazolam ${midazolamFold.toFixed(2)}× AUC); include cocktail CYP probe arm or PBPK mechanistic DDI model before Phase IIb.`
    );
  }
  if (hasTdiAlert) {
    protocolRecommendations.push(
      `Run 30-min pre-incubation IC50-shift / kinact/KI TDI assay on CYP3A4 (${tdiStructuralAlerts[0]}).`
    );
  }
  if (ketoVictimFold >= 1.8) {
    protocolRecommendations.push(
      `Victim fmCYP3A4 ≈ ${cyp3a4.victimFmPct}% (Itraconazole ${ketoVictimFold.toFixed(2)}× AUC); exclude strong CYP3A4 inhibitors/inducers in FIH and plan clinical victim study prior to Phase III.`
    );
  }
  if (pgpSubRisk === 'HIGH' || bcrpInhRisk === 'HIGH' || oatpInhRisk === 'HIGH') {
    protocolRecommendations.push(
      `Transporter flag (${pgpSubRisk === 'HIGH' ? 'P-gp efflux substrate' : 'BCRP/OATP1B1 inhibition'}); verify Caco-2 ER with zosuquidar and monitor statin/digoxin co-medications.`
    );
  }
  if (ppiAcidReductionRisk !== 'LOW') {
    protocolRecommendations.push(
      `Weak base gastric pH sensitivity (~${ppiExposureDropPct}% AUC drop with PPI); evaluate fumarate/citrate salt or ASD.`
    );
  }
  if (protocolRecommendations.length === 0) {
    protocolRecommendations.push(
      fdaDdiVerdict === 'NO_CLINICAL_DDI_NEEDED'
        ? 'Clean FDA basic-model DDI profile (R1 < 1.02 across major CYPs); confirm with human hepatocyte induction + recombinant CYP phenotyping.'
        : 'Moderate DDI watchpoints detected; confirm reversible IC50 & transporter Ki in GLP in vitro panel before FIH.'
    );
  }

  return {
    moleculeName: evaluation.name,
    targetSymbol: target.symbol,
    cmaxUnboundUm,
    cypTable,
    transporters,
    coMedications,
    tdiStructuralAlerts,
    ppiAcidReductionRisk,
    ppiExposureDropPct,
    fdaDdiVerdict,
    protocolRecommendations,
  };
}

// ============================================================================
// 2. CMC Salt / Co-Crystal Screening, pH/FaSSIF Curve & ICH Q1A Forced Degradation
// ============================================================================

export interface SaltCounterionOption {
  id: string;
  name: string;
  counterionPka: number;
  formType: 'SALT' | 'COCRYSTAL';
  deltaPka: number;
  feasibility: 'SALT_CONFIRMED' | 'COCRYSTAL_CANDIDATE' | 'NOT_APPLICABLE';
  solubilityGainFold: number;
  hygroscopicity: DdiRiskLevel;
  genotoxicAlert: string | null;
  overallScore: number;
  recommended: boolean;
}

export interface PhDissolutionPoint {
  mediaId: string;
  label: string;
  ph: number;
  solubilityUgMl: number;
  dissolved45MinPct: number;
  isBiorelevant: boolean;
}

export interface ForcedDegradationPathway {
  id: 'acid' | 'base' | 'oxidative' | 'photolysis' | 'thermal';
  condition: string;
  predictedLoss7dPct: number;
  risk: DdiRiskLevel;
  vulnerableMotif: string;
  packagingMitigation: string;
}

export interface SaltSolidStateCmcReport {
  moleculeName: string;
  ionClass: 'ACID' | 'BASE' | 'NEUTRAL' | 'ZWITTERION';
  primaryPka: number;
  bcsClass: string;
  topSaltRecommendation: string;
  counterions: SaltCounterionOption[];
  dissolutionProfile: PhDissolutionPoint[];
  foodEffectRatio: number; // FeSSIF / FaSSIF
  foodEffectLabel: 'FAST_OR_FED' | 'TAKE_WITH_FOOD' | 'TAKE_FASTED';
  forcedDegradation: ForcedDegradationPathway[];
  shelfLifeReadiness: 'ROBUST_24M_ICH' | 'REQUIRES_PROTECTIVE_PACKAGING' | 'STABILITY_LIABILITY';
}

export function evaluateSaltAndSolidStateCmc(
  evaluation: CandidateEvaluation,
  target: ProteinTarget
): SaltSolidStateCmcReport {
  const d = evaluation.descriptors;
  const sm = evaluation.smiles;
  const pka = computePkaAndLogDProfile(sm, d);
  const bcs = evaluateBcsAndFormulation(evaluation, target);

  const isBasic = pka.ionClass === 'BASE' || pka.ionClass === 'ZWITTERION';
  const isAcidic = pka.ionClass === 'ACID';
  const primaryPka = isBasic ? pka.strongestBasePka ?? 7.8 : isAcidic ? pka.strongestAcidPka ?? 4.6 : 7.0;

  const hasSecondaryOrTertiaryAmine = /N1CC|CN\(C\)|CCN|NCC/i.test(sm);

  const rawCounterions: Array<{
    id: string;
    name: string;
    counterionPka: number;
    targetIon: 'BASE' | 'ACID' | 'NEUTRAL';
    baseSolGain: number;
    hygro: DdiRiskLevel;
    genotox: string | null;
  }> = [
    {
      id: 'hcl',
      name: 'Hydrochloride (HCl)',
      counterionPka: -6.1,
      targetIon: 'BASE',
      baseSolGain: 14.5,
      hygro: 'MODERATE',
      genotox: hasSecondaryOrTertiaryAmine ? 'Monitor NDSRI nitrosamine (<26.5 ng/day) with nitrite-free excipients' : null,
    },
    {
      id: 'mesylate',
      name: 'Mesylate (Methanesulfonate)',
      counterionPka: -1.9,
      targetIon: 'BASE',
      baseSolGain: 22.0,
      hygro: 'HIGH',
      genotox: 'ICH M7 watch: avoid MeOH/EtOH crystallization to prevent alkyl mesylate esters',
    },
    {
      id: 'besylate',
      name: 'Besylate (Benzenesulfonate)',
      counterionPka: -2.5,
      targetIon: 'BASE',
      baseSolGain: 11.2,
      hygro: 'LOW',
      genotox: 'ICH M7 watch: control residual alcohols during salt isolation',
    },
    {
      id: 'tosylate',
      name: 'Tosylate (p-Toluenesulfonate)',
      counterionPka: -1.3,
      targetIon: 'BASE',
      baseSolGain: 9.8,
      hygro: 'LOW',
      genotox: 'ICH M7 watch: screen ethyl/methyl tosylate by GC-MS (<1.5 µg/day)',
    },
    {
      id: 'fumarate',
      name: 'Fumarate (Hemifumarate)',
      counterionPka: 3.03,
      targetIon: 'BASE',
      baseSolGain: 8.6,
      hygro: 'LOW',
      genotox: null,
    },
    {
      id: 'citrate',
      name: 'Citrate',
      counterionPka: 3.13,
      targetIon: 'BASE',
      baseSolGain: 10.4,
      hygro: 'MODERATE',
      genotox: null,
    },
    {
      id: 'succinate',
      name: 'Succinate',
      counterionPka: 4.21,
      targetIon: 'BASE',
      baseSolGain: 7.4,
      hygro: 'LOW',
      genotox: null,
    },
    {
      id: 'tartrate',
      name: 'L-Tartrate',
      counterionPka: 2.98,
      targetIon: 'BASE',
      baseSolGain: 9.1,
      hygro: 'MODERATE',
      genotox: null,
    },
    {
      id: 'sodium',
      name: 'Sodium (Na+)',
      counterionPka: 14.0,
      targetIon: 'ACID',
      baseSolGain: 18.5,
      hygro: 'MODERATE',
      genotox: null,
    },
    {
      id: 'tromethamine',
      name: 'Tromethamine (Tris) / Nicotinamide Co-crystal',
      counterionPka: 8.07,
      targetIon: 'NEUTRAL',
      baseSolGain: 5.4,
      hygro: 'LOW',
      genotox: null,
    },
  ];

  const counterions: SaltCounterionOption[] = rawCounterions
    .map((ci) => {
      let deltaPka = 0;
      let feasibility: SaltCounterionOption['feasibility'] = 'NOT_APPLICABLE';
      let formType: SaltCounterionOption['formType'] = 'SALT';

      if (ci.targetIon === 'BASE' && isBasic) {
        deltaPka = round(primaryPka - ci.counterionPka, 1);
        feasibility = deltaPka >= 3.0 ? 'SALT_CONFIRMED' : deltaPka >= 0.5 ? 'COCRYSTAL_CANDIDATE' : 'NOT_APPLICABLE';
        if (feasibility === 'COCRYSTAL_CANDIDATE') formType = 'COCRYSTAL';
      } else if (ci.targetIon === 'ACID' && isAcidic) {
        deltaPka = round(ci.counterionPka - primaryPka, 1);
        feasibility = deltaPka >= 3.0 ? 'SALT_CONFIRMED' : 'COCRYSTAL_CANDIDATE';
      } else if (ci.targetIon === 'NEUTRAL') {
        if (isAcidic) {
          deltaPka = round(ci.counterionPka - primaryPka, 1);
          feasibility = deltaPka >= 3.0 ? 'SALT_CONFIRMED' : 'COCRYSTAL_CANDIDATE';
        } else {
          deltaPka = 0.0;
          feasibility = 'COCRYSTAL_CANDIDATE';
          formType = 'COCRYSTAL';
        }
      }

      const solGain =
        feasibility === 'SALT_CONFIRMED'
          ? round(ci.baseSolGain * (evaluation.esol.logS < -4 ? 1.15 : 0.85), 1)
          : feasibility === 'COCRYSTAL_CANDIDATE'
            ? round(Math.max(2.2, ci.baseSolGain * 0.45), 1)
            : 1.0;

      const hygroPenalty = ci.hygro === 'HIGH' ? 16 : ci.hygro === 'MODERATE' ? 7 : 0;
      const genotoxPenalty = ci.genotox ? 10 : 0;
      const feasBonus = feasibility === 'SALT_CONFIRMED' ? 68 : feasibility === 'COCRYSTAL_CANDIDATE' ? 52 : 12;
      const overallScore = Math.round(
        clamp(feasBonus + Math.min(28, solGain * 1.4) - hygroPenalty - genotoxPenalty, 10, 96)
      );

      return {
        id: ci.id,
        name: ci.name,
        counterionPka: ci.counterionPka,
        formType,
        deltaPka,
        feasibility,
        solubilityGainFold: solGain,
        hygroscopicity: ci.hygro,
        genotoxicAlert: feasibility === 'NOT_APPLICABLE' ? null : ci.genotox,
        overallScore,
        recommended: false,
      };
    })
    .sort((a, b) => b.overallScore - a.overallScore);

  if (counterions.length > 0) {
    counterions[0].recommended = true;
  }

  // Biorelevant pH-Solubility & Dissolution Curve (pH 1.2 -> 4.5 -> 6.8 -> FaSSIF -> FeSSIF)
  const intrinsicSolUgMl = clamp(Math.pow(10, evaluation.esol.logS) * d.molecularWeight * 1000, 0.8, 4500);
  const calcPhSol = (ph: number, bileMicelleBoost: number) => {
    let ionFactor = 1;
    if (isBasic) {
      ionFactor = 1 + Math.pow(10, clamp(primaryPka - ph, -3, 3.2));
    } else if (isAcidic) {
      ionFactor = 1 + Math.pow(10, clamp(ph - primaryPka, -3, 3.2));
    }
    const micelle = 1 + bileMicelleBoost * Math.max(0.2, d.logP - 1.2);
    return round(clamp(intrinsicSolUgMl * Math.min(45, ionFactor) * micelle, 1.2, 12000), 1);
  };

  const doseMg = Math.max(10, bcs.doseNumberDo > 0 ? 100 : 50);
  const toDissolvedPct = (solUgMl: number) =>
    round(clamp((solUgMl * 250) / (doseMg * 1000) * 100, 6, 100), 1);

  const sol12 = calcPhSol(1.2, 0);
  const sol45 = calcPhSol(4.5, 0);
  const sol68 = calcPhSol(6.8, 0);
  const solFassif = calcPhSol(6.5, 0.55);
  const solFessif = calcPhSol(5.0, 2.35);

  const dissolutionProfile: PhDissolutionPoint[] = [
    { mediaId: 'sgf12', label: 'pH 1.2 (SGF)', ph: 1.2, solubilityUgMl: sol12, dissolved45MinPct: toDissolvedPct(sol12), isBiorelevant: false },
    { mediaId: 'ace45', label: 'pH 4.5 (Acetate)', ph: 4.5, solubilityUgMl: sol45, dissolved45MinPct: toDissolvedPct(sol45), isBiorelevant: false },
    { mediaId: 'sif68', label: 'pH 6.8 (SIF)', ph: 6.8, solubilityUgMl: sol68, dissolved45MinPct: toDissolvedPct(sol68), isBiorelevant: false },
    { mediaId: 'fassif', label: 'FaSSIF (Fasted)', ph: 6.5, solubilityUgMl: solFassif, dissolved45MinPct: toDissolvedPct(solFassif), isBiorelevant: true },
    { mediaId: 'fessif', label: 'FeSSIF (Fed)', ph: 5.0, solubilityUgMl: solFessif, dissolved45MinPct: toDissolvedPct(solFessif), isBiorelevant: true },
  ];

  const foodEffectRatio = round(clamp(solFessif / Math.max(0.5, solFassif), 0.7, 9.5), 2);
  const foodEffectLabel: SaltSolidStateCmcReport['foodEffectLabel'] =
    foodEffectRatio >= 2.2
      ? 'TAKE_WITH_FOOD'
      : isBasic && sol12 / Math.max(1, sol68) > 12 && foodEffectRatio < 1.2
        ? 'TAKE_FASTED'
        : 'FAST_OR_FED';

  // ICH Q1A Forced Degradation Vulnerability Map
  const hasEster = /C\(=O\)O[A-Za-z]/.test(sm);
  const hasAmide = /C\(=O\)N/.test(sm);
  const hasThioetherOrSulfur = /S(?!\(=O\)\(=O\))/.test(sm);
  const hasMichaelOrAlkene = /C=C/.test(sm);
  const hasArylHalideOrNitro = /\[N\+\]\(=O\)|c1.*(Br|I|Cl)/i.test(sm);
  const hasPhenolOrAniline = /c1.*(O|N)/i.test(sm);

  const acidLoss = round(clamp(1.2 + (hasEster ? 9.5 : 0) + (hasAmide ? 2.4 : 0) + (hasMichaelOrAlkene ? 3.2 : 0), 0.4, 24), 1);
  const baseLoss = round(clamp(1.4 + (hasEster ? 14.5 : 0) + (hasAmide ? 3.1 : 0) + (/C#N/.test(sm) ? 4.2 : 0), 0.5, 28), 1);
  const oxLoss = round(clamp(1.5 + (hasThioetherOrSulfur ? 11.0 : 0) + (hasSecondaryOrTertiaryAmine ? 6.2 : 0) + (hasPhenolOrAniline ? 3.8 : 0), 0.6, 26), 1);
  const photoLoss = round(clamp(0.9 + (d.aromaticRingCount >= 3 ? 6.8 : 1.5) + (hasArylHalideOrNitro ? 4.5 : 0) + (hasMichaelOrAlkene ? 3.2 : 0), 0.4, 22), 1);
  const thermLoss = round(clamp(0.8 + (hasEster ? 3.5 : 0) + (d.rotatableBonds > 7 ? 2.8 : 0) + (hasMichaelOrAlkene ? 2.6 : 0), 0.4, 15), 1);

  const toDegRisk = (loss: number): DdiRiskLevel => (loss >= 10 ? 'HIGH' : loss >= 4.5 ? 'MODERATE' : 'LOW');

  const forcedDegradation: ForcedDegradationPathway[] = [
    {
      id: 'acid',
      condition: 'Acid Hydrolysis (0.1N HCl, 60°C)',
      predictedLoss7dPct: acidLoss,
      risk: toDegRisk(acidLoss),
      vulnerableMotif: hasEster ? 'Carboxylic ester cleavage' : hasAmide ? 'Amide bond slow hydrolysis' : 'Stable core scaffold',
      packagingMitigation: acidLoss >= 5 ? 'Avoid low-pH liquid vehicles; enteric film coat if needed' : 'Standard dry tablet/capsule acceptable',
    },
    {
      id: 'base',
      condition: 'Base Hydrolysis (0.1N NaOH, 60°C)',
      predictedLoss7dPct: baseLoss,
      risk: toDegRisk(baseLoss),
      vulnerableMotif: hasEster ? 'Rapid saponification of ester' : /C#N/.test(sm) ? 'Nitrile hydration to amide' : 'Mild amide/heterocycle hydrolysis',
      packagingMitigation: baseLoss >= 5 ? 'Exclude alkaline lubricants (Mg stearate >1%, NaHCO3)' : 'Standard neutral excipients compatible',
    },
    {
      id: 'oxidative',
      condition: 'Oxidative Stress (3% H2O2, 40°C)',
      predictedLoss7dPct: oxLoss,
      risk: toDegRisk(oxLoss),
      vulnerableMotif: hasThioetherOrSulfur
        ? 'Thioether → sulfoxide/sulfone oxidation'
        : hasSecondaryOrTertiaryAmine
          ? 'Tertiary amine N-oxide / benzylic oxidation'
          : 'Aromatic electron-rich ring trace oxidation',
      packagingMitigation: oxLoss >= 5 ? 'Add 0.1% BHT/ascorbate + low-peroxide PVP/PEG + N2 headspace' : 'Routine peroxide control on excipients',
    },
    {
      id: 'photolysis',
      condition: 'Photostability (ICH Q1B 1.2M lux·h)',
      predictedLoss7dPct: photoLoss,
      risk: toDegRisk(photoLoss),
      vulnerableMotif:
        d.aromaticRingCount >= 3 || hasArylHalideOrNitro
          ? 'Extended aromatic chromophore / aryl-halide photodehalogenation'
          : 'Low UV-Vis absorption cross-section',
      packagingMitigation: photoLoss >= 5 ? 'Opaque Alu-Alu blister or HDPE bottle + TiO2 film coat' : 'Standard amber HDPE sufficient',
    },
    {
      id: 'thermal',
      condition: 'Thermal / Humidity (60°C / 75% RH)',
      predictedLoss7dPct: thermLoss,
      risk: toDegRisk(thermLoss),
      vulnerableMotif: d.rotatableBonds > 7 ? 'Amorphous conversion / moisture-accelerated cleavage' : 'Thermally robust crystalline core',
      packagingMitigation: thermLoss >= 5 ? 'Silica gel desiccant canister + moisture-barrier Alu blister' : '24-month Zone IVb shelf-life projected',
    },
  ];

  const highDegCount = forcedDegradation.filter((f) => f.risk === 'HIGH').length;
  const modDegCount = forcedDegradation.filter((f) => f.risk === 'MODERATE').length;
  const shelfLifeReadiness: SaltSolidStateCmcReport['shelfLifeReadiness'] =
    highDegCount >= 2
      ? 'STABILITY_LIABILITY'
      : highDegCount === 1 || modDegCount >= 2
        ? 'REQUIRES_PROTECTIVE_PACKAGING'
        : 'ROBUST_24M_ICH';

  return {
    moleculeName: evaluation.name,
    ionClass: pka.ionClass,
    primaryPka: round(primaryPka, 1),
    bcsClass: bcs.bcsClass,
    topSaltRecommendation: counterions[0]?.name ?? 'Free Base / Co-crystal',
    counterions,
    dissolutionProfile,
    foodEffectRatio,
    foodEffectLabel,
    forcedDegradation,
    shelfLifeReadiness,
  };
}

// ============================================================================
// 3. Phase II PoC Sample Size, Biomarker Stratification & PoS / eNPV Engine
// ============================================================================

export interface Phase2InputParams {
  designMode: 'two_arm_rct' | 'single_arm_simon';
  biomarkerPrevalencePct: number; // 10..100
  cdxSensitivityPct: number; // 70..99
  controlResponsePct: number; // 5..60
  treatmentResponsePct: number; // 15..90
  alphaOneSided: 0.025 | 0.05 | 0.1;
  powerPct: 75 | 80 | 85 | 90;
  dropoutPct: number; // 5..25
  peakSalesUsdM: number; // 200..6000
  discountRatePct: number; // 8..15
}

export interface PosWaterfallStep {
  stage: string;
  stageProbPct: number;
  cumulativeProbPct: number;
  driverNote: string;
}

export interface EnpvScenario {
  label: 'Bear' | 'Base' | 'Bull';
  peakSalesUsdM: number;
  cumulativePosPct: number;
  enpvUsdM: number;
}

export interface Phase2AndEnpvResult {
  params: Phase2InputParams;
  effectDeltaPct: number;
  enrichmentUpliftPct: number;
  evaluablePerArm: number;
  enrolledPerArm: number;
  totalEnrolledN: number;
  totalScreenedN: number;
  screenFailRatePct: number;
  recommendedSites: number;
  enrollmentMonths: number;
  phase2TrialCostUsdM: number;
  posSteps: PosWaterfallStep[];
  cumulativePosPct: number;
  geneticPosMultiplier: number;
  baseEnpvUsdM: number;
  expectedTotalRAndDUsdM: number;
  scenarios: EnpvScenario[];
  commercialVerdict:
    | 'HIGH_VALUE_PRIORITY'
    | 'VIABLE_COMMERCIAL_CASE'
    | 'REQUIRES_PARTNERING_OR_OPTIMIZATION';
}

const Z_ALPHA_MAP: Record<0.025 | 0.05 | 0.1, number> = {
  0.025: 1.96,
  0.05: 1.645,
  0.1: 1.282,
};

const Z_POWER_MAP: Record<75 | 80 | 85 | 90, number> = {
  75: 0.674,
  80: 0.842,
  85: 1.036,
  90: 1.282,
};

export function getDefaultPhase2Params(target: ProteinTarget): Phase2InputParams {
  const txt = `${target.symbol} ${target.diseaseArea}`.toLowerCase();
  const isOncology = /cancer|nsclc|melanoma|tumor|tnbc|kras|egfr|braf|wee1|parp/.test(txt);
  const isMetabolic = /diabetes|t2dm|gck|pparg|glp1r|nash|metabolic/.test(txt);

  return {
    designMode: 'two_arm_rct',
    biomarkerPrevalencePct: isOncology ? 38 : isMetabolic ? 65 : 55,
    cdxSensitivityPct: 92,
    controlResponsePct: isOncology ? 18 : isMetabolic ? 24 : 20,
    treatmentResponsePct: isOncology ? 42 : isMetabolic ? 48 : 44,
    alphaOneSided: 0.05,
    powerPct: 80,
    dropoutPct: 12,
    peakSalesUsdM: isMetabolic ? 2400 : isOncology ? 1850 : 1400,
    discountRatePct: 11,
  };
}

export function evaluatePhase2AndEnpv(
  evaluation: CandidateEvaluation,
  target: ProteinTarget,
  inputParams?: Partial<Phase2InputParams>
): Phase2AndEnpvResult {
  const defaults = getDefaultPhase2Params(target);
  const params: Phase2InputParams = {
    ...defaults,
    ...inputParams,
    biomarkerPrevalencePct: clamp(inputParams?.biomarkerPrevalencePct ?? defaults.biomarkerPrevalencePct, 10, 100),
    cdxSensitivityPct: clamp(inputParams?.cdxSensitivityPct ?? defaults.cdxSensitivityPct, 70, 99),
    controlResponsePct: clamp(inputParams?.controlResponsePct ?? defaults.controlResponsePct, 5, 60),
    treatmentResponsePct: clamp(inputParams?.treatmentResponsePct ?? defaults.treatmentResponsePct, 15, 90),
    dropoutPct: clamp(inputParams?.dropoutPct ?? defaults.dropoutPct, 5, 25),
    peakSalesUsdM: clamp(inputParams?.peakSalesUsdM ?? defaults.peakSalesUsdM, 200, 6000),
    discountRatePct: clamp(inputParams?.discountRatePct ?? defaults.discountRatePct, 8, 15),
  };

  // Biomarker enrichment boosts effective treatment response slightly when targeting a sharper subset
  const enrichmentUpliftPct = round(
    clamp((100 - params.biomarkerPrevalencePct) * 0.08 * (params.cdxSensitivityPct / 100), 0, 7.5),
    1
  );
  const p0 = params.controlResponsePct / 100;
  const p1 = clamp((params.treatmentResponsePct + enrichmentUpliftPct) / 100, p0 + 0.05, 0.94);
  const effectDeltaPct = round((p1 - p0) * 100, 1);

  const zAlpha = Z_ALPHA_MAP[params.alphaOneSided];
  const zBeta = Z_POWER_MAP[params.powerPct];

  let evaluablePerArm = 30;
  if (params.designMode === 'two_arm_rct') {
    const pBar = (p0 + p1) / 2;
    const num = Math.pow(
      zAlpha * Math.sqrt(2 * pBar * (1 - pBar)) + zBeta * Math.sqrt(p0 * (1 - p0) + p1 * (1 - p1)),
      2
    );
    evaluablePerArm = Math.ceil(clamp(num / Math.pow(p1 - p0, 2), 14, 320));
  } else {
    // Single-arm Fleming / A'Hern normal approximation
    const num = Math.pow(zAlpha * Math.sqrt(p0 * (1 - p0)) + zBeta * Math.sqrt(p1 * (1 - p1)), 2);
    evaluablePerArm = Math.ceil(clamp(num / Math.pow(p1 - p0, 2), 16, 180));
  }

  const enrolledPerArm = Math.ceil(evaluablePerArm / (1 - params.dropoutPct / 100));
  const totalEnrolledN = params.designMode === 'two_arm_rct' ? enrolledPerArm * 2 : enrolledPerArm;

  const effectiveEligibilityFrac = clamp(
    (params.biomarkerPrevalencePct / 100) * (params.cdxSensitivityPct / 100) * 0.85, // 15% general clinical screen fail
    0.07,
    0.92
  );
  const totalScreenedN = Math.ceil(totalEnrolledN / effectiveEligibilityFrac);
  const screenFailRatePct = round((1 - totalEnrolledN / Math.max(1, totalScreenedN)) * 100, 1);

  const recommendedSites = Math.max(8, Math.min(85, Math.ceil(totalEnrolledN / 4.2)));
  const enrollmentRatePerSitePerMonth = clamp(0.28 + (params.biomarkerPrevalencePct / 100) * 0.32, 0.25, 0.65);
  const enrollmentMonths = Math.max(
    8,
    Math.min(36, Math.ceil(totalEnrolledN / (recommendedSites * enrollmentRatePerSitePerMonth)))
  );

  // Per-patient Phase II clinical cost ($88K enrolled + $3.8K CDx screen per screened patient + $2.4M startup)
  const phase2TrialCostUsdM = round(
    2.4 + (totalEnrolledN * 0.088) + (totalScreenedN * 0.0038),
    1
  );

  // Calibrated Phase I -> NDA PoS Waterfall using live candidate metrics
  const onTarget = evaluateOnTargetSafetyProfile(target);
  const glp = simulateIndGlpToxAndGantt(evaluation, target);
  const novelty = computePatentNovelty(evaluation.smiles);
  const bcs = evaluateBcsAndFormulation(evaluation, target);

  const geneticPosMultiplier = onTarget.gwasEvidenceTier.startsWith('Tier 1')
    ? 1.48
    : onTarget.gwasEvidenceTier.startsWith('Tier 2')
      ? 1.18
      : 0.92;

  const p1Prob = round(
    clamp(
      52 + (glp.hedSafetyMarginFold >= 15 ? 14 : glp.hedSafetyMarginFold >= 8 ? 6 : -10) - evaluation.tox21.overallRiskScore * 20,
      28,
      78
    ),
    1
  );
  const p2Prob = round(
    clamp(
      (26 + (evaluation.compositeScore - 55) * 0.45 + (params.biomarkerPrevalencePct < 75 ? 5 : 0)) * geneticPosMultiplier,
      14,
      62
    ),
    1
  );
  const p3Prob = round(
    clamp(
      54 + (onTarget.geneticSupportScore >= 85 ? 8 : 0) + (bcs.formulatedOralFPct >= 55 ? 5 : -4),
      36,
      74
    ),
    1
  );
  const ndaProb = round(
    clamp(
      85 + (novelty.noveltyScorePct >= 45 ? 4 : -5) - (onTarget.overallOnTargetRisk === 'HIGH' ? 7 : 0),
      72,
      93
    ),
    1
  );

  const cum1 = p1Prob;
  const cum2 = round((cum1 * p2Prob) / 100, 1);
  const cum3 = round((cum2 * p3Prob) / 100, 1);
  const cumNda = round((cum3 * ndaProb) / 100, 1);

  const posSteps: PosWaterfallStep[] = [
    {
      stage: 'Phase I → II',
      stageProbPct: p1Prob,
      cumulativeProbPct: cum1,
      driverNote: `HED safety margin ${glp.hedSafetyMarginFold}× & Tox21 risk ${Math.round(evaluation.tox21.overallRiskScore * 100)}%`,
    },
    {
      stage: 'Phase II → III',
      stageProbPct: p2Prob,
      cumulativeProbPct: cum2,
      driverNote: `${onTarget.gwasEvidenceTier} (${geneticPosMultiplier}× genetic PoS factor)`,
    },
    {
      stage: 'Phase III → NDA',
      stageProbPct: p3Prob,
      cumulativeProbPct: cum3,
      driverNote: `Formulated Oral F% ${bcs.formulatedOralFPct}% & CDx stratified PoC`,
    },
    {
      stage: 'NDA Approval',
      stageProbPct: ndaProb,
      cumulativeProbPct: cumNda,
      driverNote: `FTO Novelty ${novelty.noveltyScorePct}% & On-target risk ${onTarget.overallOnTargetRisk}`,
    },
  ];

  // Simplified Institutional rNPV / eNPV model (10-year commercial exclusivity, 68% EBIT margin, discounted to IND)
  const calcEnpv = (peakSales: number, cumPosPct: number) => {
    const r = params.discountRatePct / 100;
    const pos = cumPosPct / 100;
    const launchYear = 6.5; // IND -> NDA ~6.5 yrs
    const rampFactors = [0.18, 0.42, 0.72, 0.92, 1.0, 1.0, 0.94, 0.85, 0.68, 0.35];
    let pvRevenue = 0;
    for (let yr = 0; yr < rampFactors.length; yr++) {
      const cashFlow = peakSales * rampFactors[yr] * 0.68 * (1 - 0.21); // 68% operating margin, 21% tax
      pvRevenue += cashFlow / Math.pow(1 + r, launchYear + yr + 0.5);
    }
    const pvP1Cost = 14 / Math.pow(1 + r, 1.0);
    const pvP2Cost = (phase2TrialCostUsdM * (cum1 / 100)) / Math.pow(1 + r, 2.5);
    const pvP3Cost = (115 * (cum2 / 100)) / Math.pow(1 + r, 4.5);
    const pvNdaCost = (12 * (cum3 / 100)) / Math.pow(1 + r, 6.0);
    const totalExpectedCost = pvP1Cost + pvP2Cost + pvP3Cost + pvNdaCost;
    return {
      enpv: round(pvRevenue * pos - totalExpectedCost, 1),
      expectedCost: round(totalExpectedCost, 1),
    };
  };

  const baseCalc = calcEnpv(params.peakSalesUsdM, cumNda);
  const bearCalc = calcEnpv(round(params.peakSalesUsdM * 0.65, 0), round(cumNda * 0.72, 1));
  const bullCalc = calcEnpv(round(params.peakSalesUsdM * 1.4, 0), round(Math.min(45, cumNda * 1.28), 1));

  const scenarios: EnpvScenario[] = [
    { label: 'Bear', peakSalesUsdM: round(params.peakSalesUsdM * 0.65, 0), cumulativePosPct: round(cumNda * 0.72, 1), enpvUsdM: bearCalc.enpv },
    { label: 'Base', peakSalesUsdM: params.peakSalesUsdM, cumulativePosPct: cumNda, enpvUsdM: baseCalc.enpv },
    { label: 'Bull', peakSalesUsdM: round(params.peakSalesUsdM * 1.4, 0), cumulativePosPct: round(Math.min(45, cumNda * 1.28), 1), enpvUsdM: bullCalc.enpv },
  ];

  const commercialVerdict: Phase2AndEnpvResult['commercialVerdict'] =
    baseCalc.enpv >= 180
      ? 'HIGH_VALUE_PRIORITY'
      : baseCalc.enpv >= 45
        ? 'VIABLE_COMMERCIAL_CASE'
        : 'REQUIRES_PARTNERING_OR_OPTIMIZATION';

  return {
    params,
    effectDeltaPct,
    enrichmentUpliftPct,
    evaluablePerArm,
    enrolledPerArm,
    totalEnrolledN,
    totalScreenedN,
    screenFailRatePct,
    recommendedSites,
    enrollmentMonths,
    phase2TrialCostUsdM,
    posSteps,
    cumulativePosPct: cumNda,
    geneticPosMultiplier,
    baseEnpvUsdM: baseCalc.enpv,
    expectedTotalRAndDUsdM: baseCalc.expectedCost,
    scenarios,
    commercialVerdict,
  };
}

// ============================================================================
// 4. Visual MedChem Fragment Builder (Click-to-Attach with Live Property Deltas)
// ============================================================================

export type VisualFragmentGroup = 'solubility' | 'metabolic_shield' | 'cns_compact' | 'hinge_hbond';

export interface VisualBuilderFragment {
  id: string;
  group: VisualFragmentGroup;
  formulaTag: string;
  labelZh: string;
  labelJa: string;
  labelEn: string;
  smilesBranch: string;
  rationaleZh: string;
  rationaleJa: string;
  rationaleEn: string;
}

export const VISUAL_BUILDER_FRAGMENTS: VisualBuilderFragment[] = [
  {
    id: 'morpholine',
    group: 'solubility',
    formulaTag: 'Morpholine',
    labelZh: '吗啉增溶尾链',
    labelJa: 'モルホリン可溶化尾',
    labelEn: 'Morpholine Solubilizer',
    smilesBranch: 'CN1CCOCC1',
    rationaleZh: '提升 Fsp³ 与水溶性，温和碱度避开强 hERG 风险',
    rationaleJa: 'Fsp³と水溶性を改善し強塩基hERGリスクを抑制',
    rationaleEn: 'Boosts Fsp³ & LogS with mild pKa (~6.8) avoiding hERG',
  },
  {
    id: 'n_me_piperazine',
    group: 'solubility',
    formulaTag: 'N-Me-Pip',
    labelZh: 'N-甲基哌嗪',
    labelJa: 'N-メチルピペラジン',
    labelEn: 'N-Methylpiperazine',
    smilesBranch: 'N1CCN(C)CC1',
    rationaleZh: '强力改善溶剂暴露区溶解度并利于成盐酸/富马酸盐',
    rationaleJa: '溶媒露出部の溶解度改善・製塩性を向上',
    rationaleEn: 'Strong solvent-exposed solubility & salt formation handle',
  },
  {
    id: 'oxetane',
    group: 'solubility',
    formulaTag: 'Oxetane',
    labelZh: '氧杂环丁烷',
    labelJa: 'オキセタン',
    labelEn: 'Oxetane Bioisostere',
    smilesBranch: 'C1COC1',
    rationaleZh: '经典羰基/偕二甲基生物电子等排体，降 LogP 提代谢稳定',
    rationaleJa: 'カルボニル等価体：LogP低下と代謝安定化',
    rationaleEn: 'Gem-dimethyl/carbonyl bioisostere lowering LogP & CL_int',
  },
  {
    id: 'hydroxyethyl',
    group: 'solubility',
    formulaTag: '-CH2CH2OH',
    labelZh: '羟乙基极性臂',
    labelJa: 'ヒドロキシエチル',
    labelEn: 'Hydroxyethyl Polar Arm',
    smilesBranch: 'CCO',
    rationaleZh: '温和增加氢键供体与极性，快速拉升水溶性 LogS',
    rationaleJa: '穏やかに極性・HBDを付与しLogSを改善',
    rationaleEn: 'Gentle polar H-bond handle to rescue aqueous LogS',
  },
  {
    id: 'fluoro',
    group: 'metabolic_shield',
    formulaTag: '-F',
    labelZh: '氟原子代谢封堵',
    labelJa: 'フッ素代謝ブロック',
    labelEn: 'Fluoro Metabolic Block',
    smilesBranch: 'F',
    rationaleZh: '封堵芳环 CYP 羟化软点，几乎不增加分子量',
    rationaleJa: '芳香環のCYP水酸化ソフトスポットを最小MW増で遮断',
    rationaleEn: 'Blocks aromatic CYP oxidation with minimal steric bulk',
  },
  {
    id: 'cf3',
    group: 'metabolic_shield',
    formulaTag: '-CF3',
    labelZh: '三氟甲基疏水盾',
    labelJa: 'トリフルオロメチル',
    labelEn: 'Trifluoromethyl Shield',
    smilesBranch: 'C(F)(F)F',
    rationaleZh: '强吸电子钝化芳环氧化，增强疏水口袋范德华结合',
    rationaleJa: '強電子求引で酸化抑制・疎水ポケット親和性向上',
    rationaleEn: 'Electron-withdrawing metabolic shield & lipophilic pocket fill',
  },
  {
    id: 'chf2',
    group: 'metabolic_shield',
    formulaTag: '-CHF2',
    labelZh: '二氟甲基弱供体',
    labelJa: 'ジフルオロメチル',
    labelEn: 'Difluoromethyl H-Donor',
    smilesBranch: 'C(F)F',
    rationaleZh: '兼具代谢阻断与亲脂性弱氢键供体（-OH 等排体）',
    rationaleJa: '代謝遮断と親油性弱HBD（-OH等価体）を両立',
    rationaleEn: 'Lipophilic H-bond donor (-OH bioisostere) with low TPSA',
  },
  {
    id: 'cyclopropyl',
    group: 'metabolic_shield',
    formulaTag: 'c-Pr',
    labelZh: '环丙基刚性帽',
    labelJa: 'シクロプロピル',
    labelEn: 'Cyclopropyl Rigid Cap',
    smilesBranch: 'C1CC1',
    rationaleZh: '替代异丙基减少代谢脱烷基并提升三维立体构象刚性',
    rationaleJa: 'イソプロピル代替で代謝低減と立体剛直性を付与',
    rationaleEn: 'Replaces isopropyl to cut CYP clearance & add 3D rigidity',
  },
  {
    id: 'methyl',
    group: 'cns_compact',
    formulaTag: '-Me',
    labelZh: '魔法甲基 (Magic Me)',
    labelJa: 'マジックメチル',
    labelEn: 'Magic Methyl',
    smilesBranch: 'C',
    rationaleZh: '诱导扭转角构象锁定，常带来 5–10 倍活性跃升',
    rationaleJa: '二面角ねじれ固定による活性飛躍を狙う',
    rationaleEn: 'Conformational twist lock for potency gain in tight pockets',
  },
  {
    id: 'methoxy',
    group: 'cns_compact',
    formulaTag: '-OMe',
    labelZh: '甲氧基氢键受体',
    labelJa: 'メトキシ基',
    labelEn: 'Methoxy Acceptor',
    smilesBranch: 'OC',
    rationaleZh: '紧凑 HBA 基团，维持 TPSA < 75 Å² 利于中枢透脑',
    rationaleJa: 'TPSA<75Å²を維持しつつHBA相互作用を追加',
    rationaleEn: 'Compact HBA maintaining CNS-friendly TPSA < 75 Å²',
  },
  {
    id: 'cyano',
    group: 'cns_compact',
    formulaTag: '-CN',
    labelZh: '氰基偶极锚定',
    labelJa: 'シアノ基',
    labelEn: 'Cyano Dipole Anchor',
    smilesBranch: 'C#N',
    rationaleZh: '线性无位阻强偶极氢键受体，降低 LogP 改善口服',
    rationaleJa: '直線状強双極子HBA：LogP低下とポケット水置換',
    rationaleEn: 'Linear dipole HBA displacing trapped pocket waters & cutting LogP',
  },
  {
    id: 'pyridyl',
    group: 'hinge_hbond',
    formulaTag: 'Pyridine',
    labelZh: '吡啶铰链锚',
    labelJa: 'ピリジン環',
    labelEn: 'Pyridyl Hinge Anchor',
    smilesBranch: 'c1ccncc1',
    rationaleZh: '激酶铰链区经典氮氢键受体，兼顾芳香堆积与降脂溶性',
    rationaleJa: 'キナーゼヒンジHBAとLogP低減を両立',
    rationaleEn: 'Classic kinase hinge H-bond acceptor lowering cLogP vs phenyl',
  },
];

export interface VisualFragmentAttachResult {
  success: boolean;
  nextSmiles: string;
  fragment: VisualBuilderFragment;
  deltaMw: number;
  deltaLogP: number;
  deltaTpsa: number;
  deltaLogS: number;
  deltaQed: number;
  nextAnalysis?: MoleculeAnalysisResult;
  error?: string;
}

function buildCandidateAttachmentSmiles(parentSmiles: string, branch: string): string[] {
  const clean = parentSmiles.trim();
  const candidates: string[] = [];

  // Re-number ring closures inside branch to avoid colliding with parent ring numbers (1..5 -> 6..9)
  const renumberedBranch = branch
    .replace(/1/g, '8')
    .replace(/2/g, '9');

  // 1. Insert as branch after an aromatic carbon 'c' or aliphatic 'C' near middle/end
  const lastAromIdx = clean.lastIndexOf('c');
  if (lastAromIdx > 0 && lastAromIdx < clean.length - 1) {
    // Avoid breaking digit immediately following c
    let pos = lastAromIdx + 1;
    while (pos < clean.length && /\d/.test(clean[pos])) pos++;
    candidates.push(`${clean.slice(0, pos)}(${renumberedBranch})${clean.slice(pos)}`);
  }

  // 2. Append directly at terminal atom
  candidates.push(`${clean}(${renumberedBranch})`);
  candidates.push(`${clean}${renumberedBranch}`);

  // 3. Fallback: attach via methylene linker
  candidates.push(`${clean}C${renumberedBranch}`);

  return candidates;
}

export function attachVisualBuilderFragment(
  parentSmiles: string,
  fragmentId: string
): VisualFragmentAttachResult {
  const fragment =
    VISUAL_BUILDER_FRAGMENTS.find((f) => f.id === fragmentId) ?? VISUAL_BUILDER_FRAGMENTS[0];
  const baseParsed = analyzeMolecule(parentSmiles);
  if (!baseParsed.success) {
    return {
      success: false,
      nextSmiles: parentSmiles,
      fragment,
      deltaMw: 0,
      deltaLogP: 0,
      deltaTpsa: 0,
      deltaLogS: 0,
      deltaQed: 0,
      error: baseParsed.error,
    };
  }
  const baseEsol = predictEsolSolubility(baseParsed.descriptors);

  const trials = buildCandidateAttachmentSmiles(
    baseParsed.descriptors.canonicalSmiles || parentSmiles,
    fragment.smilesBranch
  );

  for (const cand of trials) {
    const parsed = analyzeMolecule(cand);
    if (parsed.success && parsed.descriptors.heavyAtomCount > baseParsed.descriptors.heavyAtomCount) {
      const nextEsol = predictEsolSolubility(parsed.descriptors);
      return {
        success: true,
        nextSmiles: parsed.descriptors.canonicalSmiles,
        fragment,
        deltaMw: round(parsed.descriptors.molecularWeight - baseParsed.descriptors.molecularWeight, 1),
        deltaLogP: round(parsed.descriptors.logP - baseParsed.descriptors.logP, 2),
        deltaTpsa: round(parsed.descriptors.tpsa - baseParsed.descriptors.tpsa, 1),
        deltaLogS: round(nextEsol.logS - baseEsol.logS, 2),
        deltaQed: round(parsed.descriptors.qedEstimate - baseParsed.descriptors.qedEstimate, 3),
        nextAnalysis: parsed,
      };
    }
  }

  return {
    success: false,
    nextSmiles: parentSmiles,
    fragment,
    deltaMw: 0,
    deltaLogP: 0,
    deltaTpsa: 0,
    deltaLogS: 0,
    deltaQed: 0,
    error: 'Could not attach fragment without violating valence on this scaffold.',
  };
}
