import { analyzeMolecule, tanimotoSimilarity } from './smiles';
import { evaluateAndRankCandidates } from './predictions';
import { runMolecularDocking } from './docking';
import { computeSafetyPharmacology } from './preclinicalEngine';
import { computeHumanDoseAndTi } from './clinicalDoseAndSketcher';
import { computePkaAndLogDProfile } from './pkaAllometryAndRateLimit';
import { applyMpoScoring, MPO_PRESETS, type MpoConfig } from './medicinalChemistry';
import {
  computeOffTargetSafetyPanel,
  computePatentNovelty,
  computeSynthesisFeasibility,
  type DiscoveryModality,
  type DryLabCandidateSummary,
  type ExecutiveDryLabDossier,
  type OffTargetSafetyPanelResult,
  type PatentNoveltyResult,
} from './discoveryEngine';
import type { CandidateEvaluation, ProteinTarget } from './types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round(v: number, digits = 2): number {
  const f = Math.pow(10, digits);
  return Math.round(v * f) / f;
}

// ============================================================================
// 1. Defect-Driven Multi-Round Lead Evolution Engine (R0 -> R1 -> R2 -> R3)
// ============================================================================

export interface EvolutionBottleneck {
  code: 'OFF_TARGET_HERG' | 'OFF_TARGET_PANEL' | 'HIGH_FIH_DOSE' | 'LOGD_WINDOW' | 'LOW_SOLUBILITY' | 'TPP_GATE' | 'OPTIMIZE_MPO';
  severity: 'HIGH' | 'MEDIUM';
  metricSummary: string;
  remediationDirective: string;
}

export interface EvolutionCandidateInput {
  round: number;
  name: string;
  smiles: string;
  editRationale: string;
  targetedBottleneck: string;
}

export interface EvolutionRoundSnapshot {
  round: number; // 0 = Parent, 1..3 = Evolved
  name: string;
  smiles: string;
  editRationale: string;
  targetedBottleneck: string;
  mpoScore: number;
  logS: number;
  logD74: number;
  fihDailyDoseMg: number;
  tiFold: number;
  dockingKcal: number;
  offTargetCleanCount: number;
  offTargetTotal: number;
  ftoNoveltyPct: number;
  saScore: number;
  improvedOverParent: boolean;
}

export interface MultiRoundEvolutionResult {
  parentName: string;
  parentSmiles: string;
  bottlenecks: EvolutionBottleneck[];
  rounds: EvolutionRoundSnapshot[];
  bestSnapshot: EvolutionRoundSnapshot;
  mpoGain: number;
  fihDoseReductionPct: number;
  safetyGainCount: number;
}

export function diagnoseLeadBottlenecks(
  lead: DryLabCandidateSummary,
  modality: DiscoveryModality
): EvolutionBottleneck[] {
  const issues: EvolutionBottleneck[] = [];

  const hergHit = lead.offTarget.hits.find((h) => h.targetCode === 'hERG');
  if (hergHit && hergHit.riskBand !== 'LOW') {
    issues.push({
      code: 'OFF_TARGET_HERG',
      severity: hergHit.riskBand === 'HIGH' ? 'HIGH' : 'MEDIUM',
      metricSummary: `hERG IC50 ${hergHit.predictedIc50uM} µM (${hergHit.riskBand})`,
      remediationDirective:
        'Attenuate basic amine pKa (replace basic N-methyl piperazine with morpholine, oxetane, or difluoropyrrolidine) or add polar heteroatom to raise TPSA by 10–18 Å².',
    });
  }

  if (lead.offTarget.cleanTargetsCount < 6) {
    issues.push({
      code: 'OFF_TARGET_PANEL',
      severity: 'HIGH',
      metricSummary: `SafetyScreen-8 clean ${lead.offTarget.cleanTargetsCount}/8 (${lead.offTarget.panelVerdict})`,
      remediationDirective:
        'Reduce aromatic lipophilicity (cLogP −0.6 to −1.2) and swap poly-aromatic phenyl rings for pyridine/pyrimidine or sp³ saturated heterocycles.',
    });
  }

  if (lead.humanDose.predictedDailyDoseQdMg > 180) {
    issues.push({
      code: 'HIGH_FIH_DOSE',
      severity: lead.humanDose.predictedDailyDoseQdMg > 400 ? 'HIGH' : 'MEDIUM',
      metricSummary: `FIH QD ${lead.humanDose.predictedDailyDoseQdMg} mg/day (TI ${lead.humanDose.therapeuticIndexFold}×)`,
      remediationDirective:
        'Block CYP3A4 metabolic soft spots with aryl fluorination or cyclopropyl/CF3 capping to cut CL_int and enhance hinge/pocket H-bond contacts.',
    });
  }

  if (modality === 'cns_bic' && (lead.pka.logD74 < 1.5 || lead.pka.logD74 > 3.5 || lead.evaluation.descriptors.tpsa > 82)) {
    issues.push({
      code: 'LOGD_WINDOW',
      severity: 'MEDIUM',
      metricSummary: `CNS LogD7.4 ${lead.pka.logD74.toFixed(2)}, TPSA ${lead.evaluation.descriptors.tpsa.toFixed(1)} Å²`,
      remediationDirective:
        'Tune CNS LogD7.4 into 1.8–3.2 and keep TPSA between 45–75 Å² by replacing excess HBD/NH groups with N-methyl or oxadiazole bioisosteres.',
    });
  }

  if (lead.evaluation.esol.logS < -4.8) {
    issues.push({
      code: 'LOW_SOLUBILITY',
      severity: 'MEDIUM',
      metricSummary: `ESOL LogS ${lead.evaluation.esol.logS.toFixed(2)}`,
      remediationDirective:
        'Disrupt crystal packing by increasing Fsp³ (introduce methyl/cyclopropyl twist or morpholine/tetrahydropyran solubilizing tail).',
    });
  }

  if (lead.tppPassedGates < 5) {
    issues.push({
      code: 'TPP_GATE',
      severity: 'HIGH',
      metricSummary: `TPP ${lead.tppPassedGates}/${lead.tppTotalGates} gates passed`,
      remediationDirective:
        'Balance Lipinski/QED drug-likeness (MW < 460 Da, cLogP < 3.6) while preserving high FTO novelty.',
    });
  }

  if (issues.length === 0) {
    issues.push({
      code: 'OPTIMIZE_MPO',
      severity: 'MEDIUM',
      metricSummary: `MPO ${lead.evaluation.compositeScore.toFixed(1)}, SafetyScreen-8 ${lead.offTarget.cleanTargetsCount}/8`,
      remediationDirective:
        'Perform fine MedChem potency-polarity optimization (para-F / ortho-F tuning, pyridine N-walk, or morpholine tail) to widen TI margin and reduce human dose.',
    });
  }

  return issues.slice(0, 4);
}

/** Race an async task against a strict deadline while always clearing the timer to prevent leaks */
export async function withAsyncTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  timeoutMessage: string
): Promise<T> {
  const safeMs = Math.max(250, Math.round(timeoutMs));
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          const err = new Error(timeoutMessage);
          err.name = 'TimeoutError';
          reject(err);
        }, safeMs);
      }),
    ]);
  } finally {
    if (timer !== null) {
      clearTimeout(timer);
    }
  }
}

export function buildEvolutionCacheKey(params: {
  targetSymbol: string;
  parentCanonicalSmiles: string;
  modality: DiscoveryModality;
  locale: string;
  bottleneckCodes: string[];
  seed?: number;
}): string {
  const normTarget = params.targetSymbol.trim().toUpperCase();
  const normCodes = [...params.bottleneckCodes].sort().join(',');
  const normSeed = Number.isFinite(params.seed) ? Math.trunc(Number(params.seed)) : 42;
  return `evolve:${normTarget}:${params.modality}:${params.locale}:${normSeed}:${normCodes}:${params.parentCanonicalSmiles}`;
}

interface DeterministicEditOp {
  suffix: string;
  apply: (smiles: string) => string[];
  rationaleZh: string;
  rationaleEn: string;
}

const EVOLUTION_ROUND_OPS: Array<{ round: number; ops: DeterministicEditOp[] }> = [
  {
    round: 1,
    ops: [
      {
        suffix: 'R1-Morph',
        apply: (s) => [
          s.replace(/N(\d)CCN\(C\)CC\1/, 'N$1CCOCC$1'),
          s.replace(/N(\d)CCCC\1/, 'N$1CCOCC$1'),
          s.replace(/\(Cl\)/, '(F)'),
          s.replace(/c1ccccc1/, 'c1ccncc1'),
          s.replace(/c2ccccc2/, 'c2ccncc2'),
          s.replace(/c3ccccc3/, 'c3ccncc3'),
          s.replace(/cc1$/, 'nc1'),
          s.replace(/cc2$/, 'nc2'),
          s.replace(/cc3$/, 'nc3'),
        ],
        rationaleZh: 'R1 氮杂/吗啉/氯→氟生物电子等排修饰：降低碱性胺 pKa 与芳香亲脂性，缓解 hERG 与 SafetyScreen-8 脱靶警示。',
        rationaleEn: 'R1 aza-scan / morpholine / Cl→F bioisostere: lowers basic amine pKa and lipophilicity to attenuate hERG & off-target alerts.',
      },
      {
        suffix: 'R1-Aza',
        apply: (s) => [
          s.replace(/c1ccc\(/, 'c1ncc('),
          s.replace(/c2ccc\(/, 'c2ncc('),
          s.replace(/c3ccc\(/, 'c3ncc('),
          s.replace(/ccc1/, 'cnc1'),
          s.replace(/ccc2/, 'cnc2'),
          s.replace(/CCCC/, 'CCOC'),
        ],
        rationaleZh: 'R1 杂环氮原子引入（CH→N）：在不破坏核心药效团前提下提升 TPSA（+12 Å²）并压低 cLogP。',
        rationaleEn: 'R1 ring nitrogen walk (CH→N): raises TPSA (+12 Å²) and lowers cLogP while preserving core pharmacophore.',
      },
    ],
  },
  {
    round: 2,
    ops: [
      {
        suffix: 'R2-FBlock',
        apply: (s) => [
          s.replace(/c1ccccc1/, 'c1ccc(F)cc1'),
          s.replace(/c2ccccc2/, 'c2ccc(F)cc2'),
          s.replace(/c3ccccc3/, 'c3ccc(F)cc3'),
          s.replace(/cc1\)/, 'c(F)c1)'),
          s.replace(/cc2\)/, 'c(F)c2)'),
          s.replace(/cc3\)/, 'c(F)c3)'),
          s.replace(/cc1$/, 'c(F)c1'),
          s.replace(/cc2$/, 'c(F)c2'),
          s.replace(/\(Cl\)/, '(OC)'),
          s.replace(/C\(=O\)O/, 'C(=O)N(C)C'),
        ],
        rationaleZh: 'R2 CYP3A4 代谢软点氟封端与极性阻断：降低肝微粒体清除率 CL_int，压低人体预测首日给药剂量（FIH QD）。',
        rationaleEn: 'R2 metabolic soft-spot fluorination & polarity cap: cuts CYP3A4 CL_int and reduces predicted FIH daily human dose.',
      },
      {
        suffix: 'R2-PyrF',
        apply: (s) => [
          s.replace(/c1ccncc1/, 'c1cc(F)ncc1'),
          s.replace(/c2ccncc2/, 'c2cc(F)ncc2'),
          s.replace(/c1ccc\(/, 'c1cc(F)c('),
          s.replace(/c2ccc\(/, 'c2cc(F)c('),
          s.replace(/NC\(=O\)/, 'N(C)C(=O)'),
        ],
        rationaleZh: 'R2 氟代吡啶/酰胺构象锁定：封阻氧化代谢热点并强化口袋氢键稳定性，改善治疗窗 TI。',
        rationaleEn: 'R2 fluoro-pyridine / amide conformational lock: blocks oxidative metabolism and widens therapeutic index.',
      },
    ],
  },
  {
    round: 3,
    ops: [
      {
        suffix: 'R3-Sp3Sol',
        apply: (s) => [
          s.replace(/c1ccccc1/, 'c1cc(OC)cnc1'),
          s.replace(/c2ccccc2/, 'c2cc(OC)cnc2'),
          s.replace(/c3ccccc3/, 'c3cc(OC)cnc3'),
          s.replace(/\(Cl\)/, '(CO)'),
          s.replace(/\(F\)/, '(OC)'),
          s.replace(/cc1\)/, 'c(OC)c1)'),
          s.replace(/cc2\)/, 'c(OC)c2)'),
          s.replace(/cc1$/, 'c(CO)c1'),
          s.replace(/cc2$/, 'c(CO)c2'),
          s.replace(/C\(=O\)NC/, 'C(=O)N(CCO)C'),
        ],
        rationaleZh: 'R3 sp³ 极性增溶修饰（甲氧基/羟甲基/羟乙基）：打断晶格堆叠显著提升 ESOL 水溶性，同时保持洁净 SafetyScreen-8 谱。',
        rationaleEn: 'R3 sp³ solubilizing cap (methoxy / hydroxymethyl / hydroxyethyl): disrupts crystal packing to improve ESOL LogS with clean safety.',
      },
      {
        suffix: 'R3-Pyrim',
        apply: (s) => [
          s.replace(/c1ncc/, 'c1ncn'),
          s.replace(/c2ncc/, 'c2ncn'),
          s.replace(/c1ccc/, 'c1cnc'),
          s.replace(/c2ccc/, 'c2cnc'),
          s.replace(/c3ccc/, 'c3cnc'),
          s.replace(/CC\(/, 'C(CO)('),
        ],
        rationaleZh: 'R3 嘧啶/极性杂环综合平衡：进一步提升 QED 与口服生物利用度，实现 R0→R3 多参数 MPO 收敛。',
        rationaleEn: 'R3 pyrimidine / polar heterocycle balance: raises QED and oral bioavailability for R0→R3 MPO convergence.',
      },
    ],
  },
];

const SAFE_BACKUP_ROUNDS: Array<{ round: number; suffix: string; smiles: string; rationaleZh: string; rationaleEn: string }> = [
  {
    round: 1,
    suffix: 'R1-AzaRef',
    smiles: 'Fc1ccc(C(=O)Nc2cc(N3CCOCC3)ncn2)cc1',
    rationaleZh: 'R1 氟代芳酰胺-吗啉嘧啶低毒优化体：控制碱性胺 pKa 与芳香脂溶性，改善 hERG 安全窗口。',
    rationaleEn: 'R1 fluoro-benzamide morpholino-pyrimidine analog: moderates pKa and lipophilicity for improved hERG margin.',
  },
  {
    round: 2,
    suffix: 'R2-FBlockRef',
    smiles: 'COc1ncc(C(=O)Nc2ccc(F)c(F)c2)cn1',
    rationaleZh: 'R2 双氟代谢阻断-甲氧基吡嗪优化体：阻断 CYP3A4 氧化软点并降低预测人体 FIH 日剂量。',
    rationaleEn: 'R2 difluoro metabolic-block methoxy-pyrazine analog: blocks CYP3A4 oxidation and cuts predicted FIH dose.',
  },
  {
    round: 3,
    suffix: 'R3-Sp3OptRef',
    smiles: 'COc1ncc(NC(=O)c2ccc(F)cc2C2CC2)cn1',
    rationaleZh: 'R3 环丙基 sp³ 构象扭转与水溶性平衡体：提升 Fsp³ 与溶解度，保持高洁净度脱靶谱。',
    rationaleEn: 'R3 cyclopropyl sp³ twist & solubility-balanced analog: raises Fsp³ and LogS while keeping off-target panel clean.',
  },
];

/** Deterministic fallback evolution rounds if Gemini times out, circuit-breaks, or yields invalid SMILES */
export function buildDeterministicEvolutionFallback(
  parentName: string,
  parentSmiles: string,
  bottlenecks: EvolutionBottleneck[],
  locale: 'zh' | 'ja' | 'en' = 'zh'
): EvolutionCandidateInput[] {
  const b0 = bottlenecks[0]?.code ?? 'OPTIMIZE_MPO';
  const b1 = bottlenecks[1]?.code ?? b0;
  const b2 = bottlenecks[2]?.code ?? b0;
  const targetByRound = [b0, b1, b2];
  const isEn = locale === 'en';

  const parentCheck = analyzeMolecule(parentSmiles);
  const canonicalParent = parentCheck.success ? parentCheck.descriptors.canonicalSmiles : parentSmiles.trim();
  const seen = new Set<string>([canonicalParent, parentSmiles.trim()]);
  const variants: EvolutionCandidateInput[] = [];

  // Progressive lineage: each round tries edits on the previous valid round AND parentSmiles
  let lineageSmiles = parentSmiles.trim();

  for (let rIdx = 0; rIdx < EVOLUTION_ROUND_OPS.length; rIdx += 1) {
    const roundSpec = EVOLUTION_ROUND_OPS[rIdx];
    let matched: EvolutionCandidateInput | null = null;
    const sources = lineageSmiles === parentSmiles.trim()
      ? [parentSmiles.trim(), canonicalParent]
      : [lineageSmiles, parentSmiles.trim(), canonicalParent];

    for (const op of roundSpec.ops) {
      if (matched) break;
      for (const src of sources) {
        if (matched) break;
        const proposals = op.apply(src);
        for (const prop of proposals) {
          if (!prop || prop === src || prop.includes('.')) continue;
          const check = analyzeMolecule(prop);
          if (!check.success) continue;
          const canon = check.descriptors.canonicalSmiles;
          if (seen.has(canon)) continue;
          seen.add(canon);
          lineageSmiles = prop;
          matched = {
            round: roundSpec.round,
            name: `${parentName}-${op.suffix}`,
            smiles: canon,
            editRationale: isEn ? op.rationaleEn : op.rationaleZh,
            targetedBottleneck: targetByRound[rIdx] ?? b0,
          };
          break;
        }
      }
    }

    if (!matched) {
      const backup = SAFE_BACKUP_ROUNDS[rIdx];
      const backupCheck = analyzeMolecule(backup.smiles);
      if (backupCheck.success && !seen.has(backupCheck.descriptors.canonicalSmiles)) {
        seen.add(backupCheck.descriptors.canonicalSmiles);
        matched = {
          round: backup.round,
          name: `${parentName}-${backup.suffix}`,
          smiles: backupCheck.descriptors.canonicalSmiles,
          editRationale: isEn ? backup.rationaleEn : backup.rationaleZh,
          targetedBottleneck: targetByRound[rIdx] ?? b0,
        };
      }
    }

    if (matched) {
      variants.push(matched);
    }
  }

  return variants;
}

export function evaluateEvolutionTrajectory(
  target: ProteinTarget,
  parentLead: DryLabCandidateSummary,
  evolvedInputs: EvolutionCandidateInput[],
  modality: DiscoveryModality
): MultiRoundEvolutionResult {
  const mpoConfig: MpoConfig =
    modality === 'cns_bic'
      ? MPO_PRESETS.cns_penetrant
      : modality === 'selective_kinase'
        ? MPO_PRESETS.covalent_kinase
        : MPO_PRESETS.oral_peripheral;

  const bottlenecks = diagnoseLeadBottlenecks(parentLead, modality);

  const parentSynth = parentLead.synthesis;
  const parentSnapshot: EvolutionRoundSnapshot = {
    round: 0,
    name: parentLead.evaluation.name,
    smiles: parentLead.evaluation.smiles,
    editRationale: 'Initial De Novo Lead (Baseline)',
    targetedBottleneck: 'BASELINE',
    mpoScore: round(parentLead.evaluation.compositeScore, 1),
    logS: round(parentLead.evaluation.esol.logS, 2),
    logD74: round(parentLead.pka.logD74, 2),
    fihDailyDoseMg: round(parentLead.humanDose.predictedDailyDoseQdMg, 1),
    tiFold: round(parentLead.humanDose.therapeuticIndexFold, 1),
    dockingKcal: round(parentLead.dockingAffinityKcal, 2),
    offTargetCleanCount: parentLead.offTarget.cleanTargetsCount,
    offTargetTotal: parentLead.offTarget.hits.length,
    ftoNoveltyPct: parentLead.novelty.noveltyScorePct,
    saScore: round(parentSynth.saScore, 2),
    improvedOverParent: false,
  };

  // Validate & deduplicate evolved candidates
  const seen = new Set<string>([parentSnapshot.smiles]);
  const validInputs: EvolutionCandidateInput[] = [];
  for (const item of evolvedInputs) {
    const parsed = analyzeMolecule(item.smiles);
    if (!parsed.success) continue;
    const canon = parsed.descriptors.canonicalSmiles;
    if (seen.has(canon)) continue;
    seen.add(canon);
    validInputs.push({
      ...item,
      smiles: canon,
      round: clamp(Math.round(item.round) || validInputs.length + 1, 1, 3),
    });
  }

  const rounds: EvolutionRoundSnapshot[] = [parentSnapshot];

  if (validInputs.length > 0) {
    const evalInputs = validInputs.map((v, idx) => ({
      id: `EVO-R${v.round}-${idx + 1}`,
      name: v.name,
      smiles: v.smiles,
    }));
    const { evaluations: rawEvals } = evaluateAndRankCandidates(evalInputs, target, []);
    const mpoRanked = applyMpoScoring(rawEvals, target, mpoConfig).reRankedEvaluations;
    const evalBySmiles = new Map(mpoRanked.map((e) => [e.smiles, e]));

    // Pick best candidate per round (1, 2, 3)
    const byRound = new Map<number, EvolutionRoundSnapshot[]>();
    for (const v of validInputs) {
      const ev = evalBySmiles.get(v.smiles);
      if (!ev) continue;
      const pka = computePkaAndLogDProfile(ev.smiles, ev.descriptors);
      const safety = computeSafetyPharmacology(ev, target, null);
      const dose = computeHumanDoseAndTi(ev, target, null);
      const offTarget = computeOffTargetSafetyPanel(ev.smiles, ev.descriptors, ev.tox21, safety);
      const synth = computeSynthesisFeasibility(ev.smiles, ev.descriptors);
      const novelty = computePatentNovelty(ev.smiles);
      const docking = runMolecularDocking(ev, target);

      const snap: EvolutionRoundSnapshot = {
        round: v.round,
        name: v.name,
        smiles: ev.smiles,
        editRationale: v.editRationale,
        targetedBottleneck: v.targetedBottleneck,
        mpoScore: round(ev.compositeScore, 1),
        logS: round(ev.esol.logS, 2),
        logD74: round(pka.logD74, 2),
        fihDailyDoseMg: round(dose.predictedDailyDoseQdMg, 1),
        tiFold: round(dose.therapeuticIndexFold, 1),
        dockingKcal: round(docking.bestAffinityKcalMol, 2),
        offTargetCleanCount: offTarget.cleanTargetsCount,
        offTargetTotal: offTarget.hits.length,
        ftoNoveltyPct: novelty.noveltyScorePct,
        saScore: round(synth.saScore, 2),
        improvedOverParent:
          ev.compositeScore > parentSnapshot.mpoScore ||
          offTarget.cleanTargetsCount > parentSnapshot.offTargetCleanCount ||
          dose.predictedDailyDoseQdMg < parentSnapshot.fihDailyDoseMg * 0.85,
      };
      const list = byRound.get(v.round) ?? [];
      list.push(snap);
      byRound.set(v.round, list);
    }

    for (const r of [1, 2, 3]) {
      const candidatesForRound = byRound.get(r);
      if (!candidatesForRound || candidatesForRound.length === 0) continue;
      candidatesForRound.sort(
        (a, b) =>
          b.mpoScore + b.offTargetCleanCount * 2.5 - (a.mpoScore + a.offTargetCleanCount * 2.5)
      );
      rounds.push(candidatesForRound[0]);
    }
  }

  // Pick best overall snapshot prioritizing composite improvement + SafetyScreen-8 clean count
  const scoredRounds = [...rounds].sort((a, b) => {
    const scoreA = a.mpoScore + a.offTargetCleanCount * 2.8 - Math.min(20, a.fihDailyDoseMg / 50);
    const scoreB = b.mpoScore + b.offTargetCleanCount * 2.8 - Math.min(20, b.fihDailyDoseMg / 50);
    return scoreB - scoreA;
  });
  const bestSnapshot = scoredRounds[0] ?? parentSnapshot;

  const mpoGain = round(bestSnapshot.mpoScore - parentSnapshot.mpoScore, 1);
  const fihDoseReductionPct =
    parentSnapshot.fihDailyDoseMg > 0
      ? round(
          ((parentSnapshot.fihDailyDoseMg - bestSnapshot.fihDailyDoseMg) /
            parentSnapshot.fihDailyDoseMg) *
            100,
          1
        )
      : 0;
  const safetyGainCount = bestSnapshot.offTargetCleanCount - parentSnapshot.offTargetCleanCount;

  return {
    parentName: parentSnapshot.name,
    parentSmiles: parentSnapshot.smiles,
    bottlenecks,
    rounds,
    bestSnapshot,
    mpoGain,
    fihDoseReductionPct,
    safetyGainCount,
  };
}

// ============================================================================
// 2. Next-Gen Modality Engine: PROTAC Degrader & ADC Payload-Linker Dry-Lab
// ============================================================================

export type ProtacE3Id = 'crbn_thalidomide' | 'crbn_lenalidomide' | 'vhl_vh032';
export type ProtacLinkerId = 'peg2' | 'peg4' | 'alkyl_c6' | 'rigid_piperazine';

export interface ProtacHookPoint {
  concNm: number;
  logConcNm: number;
  degradationPct: number;
}

export interface ProtacAssessment {
  warheadName: string;
  e3Id: ProtacE3Id;
  e3Label: string;
  linkerId: ProtacLinkerId;
  linkerLabel: string;
  assembledSmiles: string;
  totalMw: number;
  totalTpsa: number;
  totalLogP: number;
  totalHbd: number;
  totalRotBonds: number;
  abbvieMps: number; // AbbVie Multi-Parameter Score (<= 14 favorable for bRo5 oral)
  oralPermeabilityBand: 'FAVORABLE_BRO5' | 'MODERATE_BRO5' | 'IV_OR_ENABLING_FORMULATION';
  cooperativityAlpha: number;
  predictedDc50Nm: number;
  predictedDmaxPct: number;
  hookOnsetUm: number;
  hookCurve: ProtacHookPoint[];
  designNotes: string[];
}

const E3_LIGANDS: Record<
  ProtacE3Id,
  { label: string; mwDelta: number; tpsaDelta: number; logPDelta: number; hbdDelta: number; rotDelta: number; fragment: string; alphaBase: number }
> = {
  crbn_thalidomide: {
    label: 'CRBN (Pomalidomide)',
    mwDelta: 273.2,
    tpsaDelta: 96.4,
    logPDelta: 0.45,
    hbdDelta: 2,
    rotDelta: 2,
    fragment: 'Nc1cccc2C(=O)N(C3CCC(=O)NC3=O)C(=O)c12',
    alphaBase: 1.85,
  },
  crbn_lenalidomide: {
    label: 'CRBN (Lenalidomide)',
    mwDelta: 259.3,
    tpsaDelta: 82.1,
    logPDelta: 0.28,
    hbdDelta: 2,
    rotDelta: 2,
    fragment: 'Nc1cccc2C(=O)N(C3CCC(=O)NC3=O)Cc12',
    alphaBase: 2.15,
  },
  vhl_vh032: {
    label: 'VHL (VH032)',
    mwDelta: 430.6,
    tpsaDelta: 112.5,
    logPDelta: 1.95,
    hbdDelta: 3,
    rotDelta: 7,
    fragment: 'Cc1ncsc1c1ccc(CNC(=O)C2CC(O)CN2C(=O)C(NC(=O)C)C(C)(C)C)cc1',
    alphaBase: 2.65,
  },
};

const PROTAC_LINKERS: Record<
  ProtacLinkerId,
  { label: string; mwDelta: number; tpsaDelta: number; logPDelta: number; rotDelta: number; fragment: string; alphaMod: number; flexPenalty: number }
> = {
  peg2: {
    label: 'PEG-2 Flexible (8 atoms)',
    mwDelta: 116.1,
    tpsaDelta: 27.7,
    logPDelta: -0.45,
    rotDelta: 7,
    fragment: 'OCCOCCO',
    alphaMod: 0.95,
    flexPenalty: 1.4,
  },
  peg4: {
    label: 'PEG-4 Extended (14 atoms)',
    mwDelta: 204.2,
    tpsaDelta: 46.2,
    logPDelta: -0.9,
    rotDelta: 13,
    fragment: 'OCCOCCOCCOCCO',
    alphaMod: 0.78,
    flexPenalty: 2.8,
  },
  alkyl_c6: {
    label: 'Alkyl C6 Hydrophobic',
    mwDelta: 98.2,
    tpsaDelta: 9.2,
    logPDelta: 1.85,
    rotDelta: 6,
    fragment: 'OCCCCCC',
    alphaMod: 1.12,
    flexPenalty: 1.1,
  },
  rigid_piperazine: {
    label: 'Rigid Piperazine-Spiro',
    mwDelta: 138.2,
    tpsaDelta: 18.6,
    logPDelta: 0.65,
    rotDelta: 2,
    fragment: 'N1CCN(CC1)C2CCC2',
    alphaMod: 1.42,
    flexPenalty: -0.8,
  },
};

export function evaluateProtacDegrader(
  warhead: CandidateEvaluation,
  e3Id: ProtacE3Id,
  linkerId: ProtacLinkerId
): ProtacAssessment {
  const e3 = E3_LIGANDS[e3Id];
  const linker = PROTAC_LINKERS[linkerId];
  const d = warhead.descriptors;

  const totalMw = round(d.molecularWeight + e3.mwDelta + linker.mwDelta - 18.02, 1);
  const totalTpsa = round(d.tpsa + e3.tpsaDelta + linker.tpsaDelta - 12.0, 1);
  const totalLogP = round(d.logP + e3.logPDelta + linker.logPDelta, 2);
  const totalHbd = d.hBondDonors + e3.hbdDelta;
  const totalRotBonds = d.rotatableBonds + e3.rotDelta + linker.rotDelta;

  // AbbVie MPS = abs(cLogD - 3) + #ArRings + #RotBonds (lower is better; <= 14 favors oral bRo5)
  const arRingsTotal = d.aromaticRingCount + (e3Id === 'vhl_vh032' ? 2 : 1);
  const abbvieMps = round(Math.abs(totalLogP - 3.2) + arRingsTotal + totalRotBonds * 0.65, 1);

  const oralPermeabilityBand: ProtacAssessment['oralPermeabilityBand'] =
    totalMw <= 880 && totalHbd <= 4 && abbvieMps <= 14.5
      ? 'FAVORABLE_BRO5'
      : totalMw <= 1020 && totalHbd <= 5 && abbvieMps <= 18.5
        ? 'MODERATE_BRO5'
        : 'IV_OR_ENABLING_FORMULATION';

  // Cooperativity alpha & Hook-Effect model
  const potencyBonus = clamp((warhead.compositeScore - 55) / 40, 0, 1.2);
  const cooperativityAlpha = round(
    clamp(e3.alphaBase * linker.alphaMod * (0.85 + potencyBonus * 0.4), 0.45, 5.2),
    2
  );
  const predictedDc50Nm = round(
    clamp(48 / (cooperativityAlpha * (0.6 + potencyBonus * 0.9)) + Math.max(0, totalTpsa - 180) * 0.35, 1.8, 420),
    1
  );
  const predictedDmaxPct = round(
    clamp(68 + cooperativityAlpha * 8.5 - (oralPermeabilityBand === 'IV_OR_ENABLING_FORMULATION' ? 9 : 0), 52, 97),
    1
  );
  const hookOnsetUm = round(clamp(0.45 * cooperativityAlpha * 2.1, 0.4, 12.5), 2);

  // Bell-shaped Hook-Effect curve from 0.1 nM to 10,000 nM (10 uM)
  const concGridNm = [0.1, 0.3, 1, 3, 10, 30, 100, 300, 1000, 3000, 10000];
  const hookConcNm = hookOnsetUm * 1000;
  const hookCurve: ProtacHookPoint[] = concGridNm.map((c) => {
    const formation = c / (c + predictedDc50Nm);
    const hookSuppression = 1 / (1 + Math.pow(c / Math.max(120, hookConcNm), 1.35));
    const deg = round(clamp(predictedDmaxPct * formation * hookSuppression * 1.12, 0, predictedDmaxPct), 1);
    return {
      concNm: c,
      logConcNm: round(Math.log10(c), 2),
      degradationPct: deg,
    };
  });

  const designNotes: string[] = [];
  if (linkerId === 'rigid_piperazine') {
    designNotes.push('Rigid piperazine linker lowers entropic penalty (ΔS), boosting ternary cooperativity α and oral AbbVie MPS.');
  } else if (linkerId === 'peg4') {
    designNotes.push('Long PEG-4 linker raises rotatable bond count and TPSA; consider shortening to PEG-2 or rigidifying for oral bioavailability.');
  }
  if (e3Id === 'vhl_vh032') {
    designNotes.push('VHL ligand avoids CRBN neosubstrate degradation (IKZF1/3, SALL4) but increases MW (~900+ Da) and HBD count.');
  } else {
    designNotes.push('CRBN recruiter keeps total MW compact for oral bRo5 space; monitor IKZF1/3 & GSPT1 selectivity counter-screen.');
  }
  designNotes.push(
    `Predicted Hook-Effect onset above ${hookOnsetUm} µM (${Math.round(hookConcNm / Math.max(1, predictedDc50Nm))}× DC50 therapeutic window).`
  );

  // Representative concatenated SMILES string (notation showing warhead-linker-E3 assembly)
  const assembledSmiles = `${warhead.smiles}.${linker.fragment}.${e3.fragment}`;

  return {
    warheadName: warhead.name,
    e3Id,
    e3Label: e3.label,
    linkerId,
    linkerLabel: linker.label,
    assembledSmiles,
    totalMw,
    totalTpsa,
    totalLogP,
    totalHbd,
    totalRotBonds,
    abbvieMps,
    oralPermeabilityBand,
    cooperativityAlpha,
    predictedDc50Nm,
    predictedDmaxPct,
    hookOnsetUm,
    hookCurve,
    designNotes,
  };
}

export type AdcLinkerId = 'val_cit_pabc' | 'ggfg_dxd' | 'smcc_noncleavable';

export interface AdcAssessment {
  payloadName: string;
  linkerId: AdcLinkerId;
  linkerLabel: string;
  dar: 2 | 4 | 8;
  bystanderScore: number; // 0-100
  bystanderVerdict: 'STRONG_BYSTANDER' | 'MODERATE_BYSTANDER' | 'LOW_CONFINED';
  plasmaHalfLifeDays: number;
  lysosomalReleasePct: number;
  aggregationRisk: 'LOW' | 'MODERATE' | 'HIGH';
  adcTherapeuticIndex: number;
  designNotes: string[];
}

export function evaluateAdcPayloadLinker(
  payload: CandidateEvaluation,
  linkerId: AdcLinkerId,
  dar: 2 | 4 | 8
): AdcAssessment {
  const d = payload.descriptors;
  const isCleavable = linkerId !== 'smcc_noncleavable';
  const linkerLabel =
    linkerId === 'val_cit_pabc'
      ? 'Val-Cit-PABC (Cathepsin B Cleavable)'
      : linkerId === 'ggfg_dxd'
        ? 'GGFG Tetrapeptide (DXd-Class Hydrophilic)'
        : 'SMCC Thioether (Non-Cleavable)';

  // Bystander effect requires cleavable release + membrane-permeable neutral/lipophilic payload
  const permScore = clamp(
    55 + (d.logP - 1.5) * 14 - Math.max(0, d.tpsa - 95) * 0.45 - Math.max(0, d.molecularWeight - 520) * 0.08,
    12,
    96
  );
  const bystanderScore = Math.round(isCleavable ? permScore : clamp(permScore * 0.25, 6, 28));
  const bystanderVerdict: AdcAssessment['bystanderVerdict'] =
    bystanderScore >= 68 ? 'STRONG_BYSTANDER' : bystanderScore >= 40 ? 'MODERATE_BYSTANDER' : 'LOW_CONFINED';

  const basePlasmaHalfLife = linkerId === 'smcc_noncleavable' ? 11.5 : linkerId === 'ggfg_dxd' ? 8.2 : 5.8;
  const darClearancePenalty = dar === 8 ? (linkerId === 'ggfg_dxd' ? 0.88 : 0.65) : dar === 4 ? 0.92 : 1.0;
  const plasmaHalfLifeDays = round(clamp(basePlasmaHalfLife * darClearancePenalty, 2.5, 13.5), 1);

  const lysosomalReleasePct =
    linkerId === 'val_cit_pabc' ? 91 : linkerId === 'ggfg_dxd' ? 87 : 64;

  const hydroIndex = d.logP * (dar / 4) - (linkerId === 'ggfg_dxd' ? 1.1 : 0);
  const aggregationRisk: AdcAssessment['aggregationRisk'] =
    hydroIndex >= 4.2 ? 'HIGH' : hydroIndex >= 2.6 ? 'MODERATE' : 'LOW';

  const payloadPotencyFactor = clamp(payload.compositeScore / 70, 0.7, 1.45);
  const toxPenalty = clamp(1 - payload.tox21.overallRiskScore * 0.45, 0.45, 1.0);
  const adcTherapeuticIndex = round(
    clamp(
      (plasmaHalfLifeDays * 1.4 + lysosomalReleasePct * 0.08) *
        payloadPotencyFactor *
        toxPenalty *
        (aggregationRisk === 'HIGH' ? 0.72 : 1.0),
      2.4,
      36.0
    ),
    1
  );

  const designNotes: string[] = [];
  if (dar === 8 && linkerId !== 'ggfg_dxd') {
    designNotes.push('DAR 8 with hydrophobic payload/Val-Cit linker elevates HIC retention and hepatic clearance; prefer GGFG hydrophilic linker.');
  } else {
    designNotes.push(`DAR ${dar} paired with ${linkerLabel} balances antigen-driven delivery and systemic clearance.`);
  }
  designNotes.push(
    bystanderVerdict === 'STRONG_BYSTANDER'
      ? 'Free payload exhibits optimal membrane permeability for bystander killing in heterogeneous antigen-low tumors.'
      : bystanderVerdict === 'LOW_CONFINED'
        ? 'Confined intracellular payload minimizes off-target bystander toxicity in antigen-negative healthy tissues.'
        : 'Moderate bystander diffusion expected; tune payload TPSA/cLogP based on tumor antigen heterogeneity.'
  );

  return {
    payloadName: payload.name,
    linkerId,
    linkerLabel,
    dar,
    bystanderScore,
    bystanderVerdict,
    plasmaHalfLifeDays,
    lysosomalReleasePct,
    aggregationRisk,
    adcTherapeuticIndex,
    designNotes,
  };
}

// ============================================================================
// 3. ClinicalTrials.gov v2 Types & Pre-IND / Markush Dossier Generator
// ============================================================================

export interface ClinicalTrialStudy {
  nctId: string;
  title: string;
  phase: string;
  status: string;
  sponsor: string;
  conditions: string[];
  enrollment: number | null;
  url: string;
}

export interface ClinicalTrialsSummary {
  query: string;
  totalFetched: number;
  phaseCounts: Record<string, number>;
  studies: ClinicalTrialStudy[];
  source: 'ClinicalTrials.gov API v2' | 'Unavailable';
  fetchedAt: string;
  notice?: string | null;
}

export function buildPreIndMarkdownDossier(params: {
  target: ProteinTarget;
  diseaseQuery: string;
  dossier?: ExecutiveDryLabDossier | null;
  topEvaluation?: CandidateEvaluation | null;
  trials?: ClinicalTrialsSummary | null;
  evolution?: MultiRoundEvolutionResult | null;
  bcsSummary?: {
    bcsClass: string;
    doseNumberDo: number;
    foodEffectFold: number;
    recommendedSalt: string;
    enablingStrategyTitle: string;
    excipientSystem: string;
    baselineOralFPct: number;
    formulatedOralFPct: number;
  } | null;
  popPkSummary?: {
    designType: string;
    mabelStartDoseMg: number;
    recommendedRp2dMg: number;
    estimatedMtdMg: number;
    therapeuticWindowFold: number;
    cypPmExposureFold: number;
    companionDiagnostic: string;
    pdBiomarker: string;
  } | null;
  indGlpSummary?: {
    rat28dNoaelMgKg: number;
    nonRodentSpecies: string;
    nonRodent28dNoaelMgKg: number;
    hedSafetyMarginFold: number;
    readinessVerdict: string;
    totalTimelineMonths: number;
    totalBudgetUsdK: number;
  } | null;
  onTargetSafetySummary?: {
    gwasEvidenceTier: string;
    pliScore: number;
    overallOnTargetRisk: string;
    summaryLine: string;
  } | null;
  clinicalDdiSummary?: {
    fdaDdiVerdict: string;
    ppiAcidReductionRisk: string;
    ppiExposureDropPct: number;
    cyp3a4R1: number;
    topRecommendation: string;
  } | null;
  saltCmcSummary?: {
    topSaltRecommendation: string;
    foodEffectRatio: number;
    foodEffectLabel: string;
    shelfLifeReadiness: string;
  } | null;
  phase2EnpvSummary?: {
    totalEnrolledN: number;
    totalScreenedN: number;
    cumulativePosPct: number;
    baseEnpvUsdM: number;
    commercialVerdict: string;
  } | null;
  pbpkSummary?: {
    cnsMpoScore: number;
    kpuuBrain: number;
    vssLKg: number;
    phospholipidosisFlag: string;
    primaryOrganName: string;
    primaryOrganIc50Hours: number;
  } | null;
  ichM7Summary?: {
    cpcaCategory: string;
    acceptableIntakeNgDay: number;
    apiLimitPpm: number;
    complianceVerdict: string;
  } | null;
  reactiveDiliSummary?: {
    ruleOfTwoTriggered: boolean;
    dailyCovalentBurdenMg: number;
    bsepIc50Um: number;
    idiliRiskScore: number;
    idiliVerdict: string;
  } | null;
  foodPopSummary?: {
    fedAucRatio: number;
    foodDirective: string;
    feRenalFraction: number;
    severeHepaticDoseLabel: string;
  } | null;
  ichS10S5Summary?: {
    peakUvNm: number;
    mecAt290To700LmolCm: number;
    phototoxVerdict: string;
    efdRiskBand: string;
    wocbpContraceptionDays: number;
  } | null;
  cdxFunnelSummary?: {
    biomarkerName: string;
    totalScreenedN: number;
    screenFailureRatePct: number;
    diagnosticBudgetUsdK: number;
    estimatedEnrollmentMonths: number;
  } | null;
}): string {
  const {
    target,
    diseaseQuery,
    dossier,
    topEvaluation,
    trials,
    evolution,
    bcsSummary,
    popPkSummary,
    indGlpSummary,
    onTargetSafetySummary,
    clinicalDdiSummary,
    saltCmcSummary,
    phase2EnpvSummary,
    pbpkSummary,
    ichM7Summary,
    reactiveDiliSummary,
    foodPopSummary,
    ichS10S5Summary,
    cdxFunnelSummary,
  } = params;
  const leadName = evolution?.bestSnapshot.name ?? dossier?.lead.evaluation.name ?? topEvaluation?.name ?? 'Lead Candidate';
  const leadSmiles = evolution?.bestSnapshot.smiles ?? dossier?.lead.evaluation.smiles ?? topEvaluation?.smiles ?? '';
  const leadScore = evolution?.bestSnapshot.mpoScore ?? dossier?.lead.evaluation.compositeScore ?? topEvaluation?.compositeScore ?? 0;
  const novelty: PatentNoveltyResult | null = leadSmiles ? computePatentNovelty(leadSmiles) : null;
  const dateStr = new Date().toISOString().slice(0, 10);

  const lines: string[] = [
    `# Pre-IND Candidate Nomination & Markush IP Summary`,
    ``,
    `- **Generated**: ${dateStr} (旺财工作室 · DrugDiscovery AI Platform v1.31.0)`,
    `- **Disease / Indication**: ${diseaseQuery || target.diseaseArea}`,
    `- **Nominated Target**: ${target.symbol} (${target.name}) | UniProt: \`${target.uniprotId}\` | PDB: \`${target.pdbId}\``,
    `- **Nominated Lead Compound**: **${leadName}**`,
    `- **Canonical SMILES**: \`${leadSmiles}\``,
    `- **Overall Verdict**: **${dossier?.verdict ?? 'PRECLINICAL_CANDIDATE_EVALUATION'}** (MPO Composite: ${leadScore.toFixed(1)}/100)`,
    ``,
    `---`,
    ``,
    `## 1. Executive Scientific & Translational Rationale`,
    `- **Target Pathway / Function**: ${target.pathway}`,
    `- **Binding Pocket Strategy**: ${target.bindingPocketNote}`,
  ];

  if (dossier) {
    lines.push(
      `- **3D Complex Affinity**: Docking ΔG \`${dossier.lead.dockingAffinityKcal.toFixed(1)} kcal/mol\`, AF3-style ipTM \`${dossier.lead.af3IpTm.toFixed(2)}\``,
      `- **Translational Human PK / FIH**: Predicted QD Human Dose \`${dossier.lead.humanDose.predictedDailyDoseQdMg} mg/day\`, FDA MABEL FIH Starting Dose \`${dossier.lead.humanDose.fihStartingDoseMg} mg\`, Therapeutic Index \`${dossier.lead.humanDose.therapeuticIndexFold}×\``,
      `- **Physiological pH 7.4 Profile**: \`LogD7.4 = ${dossier.lead.pka.logD74.toFixed(2)}\` (\`${dossier.lead.pka.ionClass}\`, net charge \`${dossier.lead.pka.netChargeAt74}\`)`,
      `- **Off-Target SafetyScreen-8**: \`${dossier.lead.offTarget.cleanTargetsCount}/8\` low-risk targets (\`${dossier.lead.offTarget.panelVerdict}\`)`,
      `- **CMC & Retrosynthetic Feasibility**: \`${dossier.lead.synthesis.stepCount} steps\`, overall yield \`~${dossier.lead.synthesis.overallYieldPct}%\`, estimated API cost \`$${dossier.lead.synthesis.estimatedCostPerGramUsd}/g\` (SA Score \`${dossier.lead.synthesis.saScore}/10\`)`
    );
  }

  if (evolution && evolution.rounds.length > 1) {
    lines.push(
      ``,
      `## 2. Multi-Round AI Lead Evolution Summary (R0 → R${evolution.rounds.length - 1})`,
      `- **Diagnosed Bottlenecks**: ${evolution.bottlenecks.map((b) => b.metricSummary).join(' | ')}`,
      `- **Best Evolved Analog**: **${evolution.bestSnapshot.name}** (\`${evolution.bestSnapshot.smiles}\`)`,
      `- **Quantified Gains vs Baseline**: ΔMPO \`${evolution.mpoGain >= 0 ? '+' : ''}${evolution.mpoGain}\`, ΔSafetyScreen-8 \`${evolution.safetyGainCount >= 0 ? '+' : ''}${evolution.safetyGainCount}\`, FIH Dose Reduction \`${evolution.fihDoseReductionPct}%\``
    );
  }

  lines.push(
    ``,
    `## 3. Freedom-to-Operate (FTO) & Markush Core Patent Summary`,
    novelty
      ? `- **Novelty Score (1 − Max Tanimoto vs 18 Approved Drugs)**: **${novelty.noveltyScorePct}%** (\`${novelty.ftoStatus}\`)`
      : `- **Novelty Score**: Pending canonical SMILES check`,
    novelty
      ? `- **Nearest Approved Prior Art**: ${novelty.nearestApprovedDrug} (Morgan Tanimoto \`${novelty.maxTanimoto}\`)`
      : `- **Nearest Approved Prior Art**: N/A`,
    `- **Draft Claim Scope (Claim 1 Concept)**: A compound of Formula (I) featuring the central heteroaromatic scaffold of **${leadName}** with R1 = H/F/CF3/CH3, R2 = substituted aryl/heteroaryl, and R3 = polar sp³ solubilizing heterocycle, or a pharmaceutically acceptable salt thereof, for treating ${diseaseQuery || target.diseaseArea} via ${target.symbol} modulation.`
  );

  lines.push(``, `## 4. Global Clinical Competitive Landscape (ClinicalTrials.gov v2)`);
  if (trials && trials.studies.length > 0) {
    const phaseSummary = Object.entries(trials.phaseCounts)
      .map(([k, v]) => `${k}: ${v}`)
      .join(', ');
    lines.push(`- **Retrieved Active Studies**: ${trials.studies.length} (${phaseSummary || 'Phase distribution tracked'})`);
    for (const st of trials.studies.slice(0, 6)) {
      lines.push(`  - **${st.nctId}** [${st.phase} · ${st.status}] — ${st.title} (*${st.sponsor}*)`);
    }
  } else {
    lines.push(`- Live ClinicalTrials.gov v2 lookup not yet executed or returned 0 matching studies for this query.`);
  }

  let nextSecNum = 5;
  if (bcsSummary) {
    lines.push(
      ``,
      `## ${nextSecNum}. CMC Biopharmaceutics (BCS) & Oral Formulation Strategy`,
      `- **BCS Classification**: **${bcsSummary.bcsClass}** (FDA Dose Number \`Do = ${bcsSummary.doseNumberDo}\`, FeSSIF/FaSSIF Food Effect \`${bcsSummary.foodEffectFold}×\`)`,
      `- **Priority Salt / Cocrystal Form**: ${bcsSummary.recommendedSalt}`,
      `- **Enabling Formulation Platform**: ${bcsSummary.enablingStrategyTitle} (\`${bcsSummary.excipientSystem}\`)`,
      `- **Projected Oral Bioavailability Uplift**: \`${bcsSummary.baselineOralFPct}% → ${bcsSummary.formulatedOralFPct}%\``
    );
    nextSecNum += 1;
  }

  if (popPkSummary) {
    lines.push(
      ``,
      `## ${nextSecNum}. Phase I Clinical Dose Escalation, PopPK & CDx Strategy`,
      `- **Trial Design & Escalation Ladder**: \`${popPkSummary.designType}\` — MABEL Start \`${popPkSummary.mabelStartDoseMg} mg QD\` → Recommended RP2D \`${popPkSummary.recommendedRp2dMg} mg QD\` → Est. MTD \`${popPkSummary.estimatedMtdMg} mg QD\` (Clinical Window \`${popPkSummary.therapeuticWindowFold}×\`)`,
      `- **CYP Poor-Metabolizer Exposure Risk**: Predicted \`${popPkSummary.cypPmExposureFold}×\` AUC elevation in CYP3A4/2D6 PM genotype subgroup`,
      `- **Companion Diagnostic (CDx)**: ${popPkSummary.companionDiagnostic}`,
      `- **Pharmacodynamic Biomarker**: ${popPkSummary.pdBiomarker}`
    );
    nextSecNum += 1;
  }

  if (indGlpSummary) {
    lines.push(
      ``,
      `## ${nextSecNum}. IND-Enabling GLP Toxicology, Critical-Path Gantt & Budget`,
      `- **28-Day GLP NOAEL**: Rat \`${indGlpSummary.rat28dNoaelMgKg} mg/kg/day\` | ${indGlpSummary.nonRodentSpecies} \`${indGlpSummary.nonRodent28dNoaelMgKg} mg/kg/day\``,
      `- **FDA HED Safety Margin vs FIH Starting Dose**: \`${indGlpSummary.hedSafetyMarginFold}×\` (\`${indGlpSummary.readinessVerdict}\`)`,
      `- **PCC → IND Critical-Path Timeline & Budget**: \`${indGlpSummary.totalTimelineMonths} months\` | Estimated GLP + GMP Budget \`$${indGlpSummary.totalBudgetUsdK}K\``
    );
    nextSecNum += 1;
  }

  if (onTargetSafetySummary) {
    lines.push(
      ``,
      `## ${nextSecNum}. On-Target Safety, Organ Expression & Genetic Evidence`,
      `- **Human Genetics Validation**: ${onTargetSafetySummary.gwasEvidenceTier} (gnomAD \`pLI = ${onTargetSafetySummary.pliScore}\`)`,
      `- **Mechanism-Based Safety Risk**: \`${onTargetSafetySummary.overallOnTargetRisk}\``,
      `- **Translational Summary**: ${onTargetSafetySummary.summaryLine}`
    );
    nextSecNum += 1;
  }

  if (clinicalDdiSummary || saltCmcSummary || phase2EnpvSummary) {
    lines.push(``, `## ${nextSecNum}. Clinical DDI, Solid-State CMC & Phase II PoC / eNPV Summary`);
    if (clinicalDdiSummary) {
      lines.push(
        `- **FDA Clinical DDI Verdict**: \`${clinicalDdiSummary.fdaDdiVerdict}\` (CYP3A4 \`R1 = ${clinicalDdiSummary.cyp3a4R1}\`, PPI gastric pH risk \`${clinicalDdiSummary.ppiAcidReductionRisk}\` / −${clinicalDdiSummary.ppiExposureDropPct}% AUC)`,
        `- **Clinical DDI Protocol Guidance**: ${clinicalDdiSummary.topRecommendation}`
      );
    }
    if (saltCmcSummary) {
      lines.push(
        `- **Solid-State Salt / Food Effect / ICH Q1A**: Priority \`${saltCmcSummary.topSaltRecommendation}\` | FeSSIF/FaSSIF \`${saltCmcSummary.foodEffectRatio}×\` (\`${saltCmcSummary.foodEffectLabel}\`) | Shelf-life \`${saltCmcSummary.shelfLifeReadiness}\``
      );
    }
    if (phase2EnpvSummary) {
      lines.push(
        `- **Phase II PoC & Commercial Valuation**: Est. \`N = ${phase2EnpvSummary.totalEnrolledN}\` enrolled (\`${phase2EnpvSummary.totalScreenedN}\` CDx screened) | Cumulative LOA \`${phase2EnpvSummary.cumulativePosPct}%\` | Base rNPV/eNPV \`$${phase2EnpvSummary.baseEnpvUsdM}M\` (\`${phase2EnpvSummary.commercialVerdict}\`)`
      );
    }
    nextSecNum += 1;
  }

  if (pbpkSummary || ichM7Summary || reactiveDiliSummary) {
    lines.push(``, `## ${nextSecNum}. PBPK Tissue Distribution, ICH M7 Nitrosamine & iDILI Risk Summary`);
    if (pbpkSummary) {
      lines.push(
        `- **Multi-Organ PBPK & CNS-MPO**: Pfizer CNS-MPO \`${pbpkSummary.cnsMpoScore}/6.0\` | \`Kp,uu,brain = ${pbpkSummary.kpuuBrain}\` | Human \`Vss = ${pbpkSummary.vssLKg} L/kg\` | Phospholipidosis \`${pbpkSummary.phospholipidosisFlag}\` | ${pbpkSummary.primaryOrganName} IC50 coverage \`${pbpkSummary.primaryOrganIc50Hours}h/24h\``
      );
    }
    if (ichM7Summary) {
      lines.push(
        `- **ICH M7 / NDSRI Nitrosamine Compliance**: CPCA \`${ichM7Summary.cpcaCategory}\` | Acceptable Intake \`AI = ${ichM7Summary.acceptableIntakeNgDay} ng/day\` | API Spec Limit \`${ichM7Summary.apiLimitPpm} ppm\` (\`${ichM7Summary.complianceVerdict}\`)`
      );
    }
    if (reactiveDiliSummary) {
      lines.push(
        `- **Reactive Metabolite & iDILI (DILI-Sim / BSEP)**: FDA Rule-of-Two \`${reactiveDiliSummary.ruleOfTwoTriggered ? 'POSITIVE' : 'NEGATIVE'}\` | Daily Covalent Burden \`${reactiveDiliSummary.dailyCovalentBurdenMg} mg/day\` | BSEP \`IC50 = ${reactiveDiliSummary.bsepIc50Um} µM\` | iDILI Score \`${reactiveDiliSummary.idiliRiskScore}/100\` (\`${reactiveDiliSummary.idiliVerdict}\`)`
      );
    }
    nextSecNum += 1;
  }

  if (foodPopSummary || ichS10S5Summary || cdxFunnelSummary) {
    lines.push(``, `## ${nextSecNum}. Clinical Pharmacology (Food/Special Pop), ICH S10/S5 & CDx Enrollment`);
    if (foodPopSummary) {
      lines.push(
        `- **Food Effect & Special Populations**: Fed/Fasted AUC \`${foodPopSummary.fedAucRatio}×\` (\`${foodPopSummary.foodDirective}\`) | Renal \`fe = ${Math.round(foodPopSummary.feRenalFraction * 100)}%\` | Child-Pugh C \`${foodPopSummary.severeHepaticDoseLabel}\``
      );
    }
    if (ichS10S5Summary) {
      lines.push(
        `- **ICH S10 Phototoxicity & ICH S5 EFD**: UV \`λmax = ${ichS10S5Summary.peakUvNm} nm\`, \`MEC = ${ichS10S5Summary.mecAt290To700LmolCm} L/mol·cm\` (\`${ichS10S5Summary.phototoxVerdict}\`) | EFD Risk \`${ichS10S5Summary.efdRiskBand}\`, WOCBP Contraception \`${ichS10S5Summary.wocbpContraceptionDays} days\``
      );
    }
    if (cdxFunnelSummary) {
      lines.push(
        `- **Companion Diagnostics (CDx) Funnel**: \`${cdxFunnelSummary.biomarkerName}\` | Total Screened \`${cdxFunnelSummary.totalScreenedN}\` (\`${cdxFunnelSummary.screenFailureRatePct}%\` screen fail) | Diagnostic Budget \`$${cdxFunnelSummary.diagnosticBudgetUsdK}K\` | Est. Enrollment \`${cdxFunnelSummary.estimatedEnrollmentMonths} mo\``
      );
    }
    nextSecNum += 1;
  }

  lines.push(
    ``,
    `## ${nextSecNum}. Recommended IND-Enabling Preclinical Assay Plan`,
    `1. Biochemical ${target.symbol} enzymatic/binding IC50 + cellular target engagement (NanoBRET / phospho-biomarker).`,
    `2. Automated patch-clamp hERG & Eurofins SafetyScreen-8 secondary pharmacology counter-screen.`,
    `3. Human & rodent hepatocyte CL_int, plasma protein binding (fu,p), Caco-2/MDCK-MDR1 efflux ratio, and 7-day mouse/rat PK-PD exposure.`,
    `4. Salt/polymorph screening and 10 g non-GMP route scouting via the recommended ${dossier?.lead.synthesis.stepCount ?? 4}-step sequence.`
  );

  return lines.join('\n');
}

// ============================================================================
// 4. Combination Therapy Synergy / DDI Clash & Batch Wet-Lab CSV Parity Benchmark
// ============================================================================

export interface StandardOfCarePartner {
  id: string;
  name: string;
  smiles: string;
  mechanism: string;
  indication: string;
  cyp3a4InhibitionPct: number;
  hergQtcLiability: 'LOW' | 'MODERATE' | 'HIGH';
  pathwayTags: string[];
}

export const STANDARD_OF_CARE_PARTNERS: StandardOfCarePartner[] = [
  {
    id: 'olaparib',
    name: 'Olaparib (PARP1/2 Inhibitor)',
    smiles: 'O=C(c1cc(Cc2n[nH]c(=O)c3ccccc23)ccc1F)N4CCN(C(=O)C5CC5)CC4',
    mechanism: 'DNA Damage Repair / Synthetic Lethality (PARP trapping)',
    indication: 'TNBC / BRCA-Mutant Solid Tumors',
    cyp3a4InhibitionPct: 38,
    hergQtcLiability: 'LOW',
    pathwayTags: ['ddr', 'tnbc', 'brca', 'wee1', 'atr', 'parp', 'oncology', 'kinase'],
  },
  {
    id: 'sotorasib',
    name: 'Sotorasib (KRAS G12C Inhibitor)',
    smiles: 'C=CC(=O)N1CCN(c2nc(=O)n(c3c(C)ccnc3C(C)C)c4nc(c5c(F)cccc5O)c(F)cc24)CC1C',
    mechanism: 'MAPK / RAS-GTP Covalent Blockade',
    indication: 'KRAS-Mutant NSCLC / Pancreatic Cancer',
    cyp3a4InhibitionPct: 45,
    hergQtcLiability: 'LOW',
    pathwayTags: ['kras', 'mapk', 'sos1', 'shp2', 'braf', 'egfr', 'pancreatic', 'oncology'],
  },
  {
    id: 'osimertinib',
    name: 'Osimertinib (3rd-Gen EGFR TKI)',
    smiles: 'COc1cc(N(C)CCN(C)C)c(NC(=O)C=C)cc1Nc2nccc(n2)c3cn(C)c4ccccc34',
    mechanism: 'Irreversible EGFR T790M/L858R Kinase Inhibition',
    indication: 'EGFR-Mutant NSCLC',
    cyp3a4InhibitionPct: 62,
    hergQtcLiability: 'MODERATE',
    pathwayTags: ['egfr', 'kinase', 'nsclc', 'met', 'her2', 'oncology'],
  },
  {
    id: 'donepezil',
    name: 'Donepezil (AChE Inhibitor)',
    smiles: 'COc1cc2c(cc1OC)C(=O)C(CC3CCN(Cc4ccccc4)CC3)C2',
    mechanism: 'Cholinergic Synaptic Transmission Enhancement',
    indication: 'Alzheimer’s Disease / Neuroinflammation',
    cyp3a4InhibitionPct: 28,
    hergQtcLiability: 'MODERATE',
    pathwayTags: ['alzheimer', 'cns', 'nlrp3', 'ripk1', 'trem2', 'neuro', 'tau'],
  },
  {
    id: 'metformin',
    name: 'Metformin (AMPK / Hepatic Gluconeogenesis)',
    smiles: 'CN(C)C(=N)NC(=N)N',
    mechanism: 'Mitochondrial Complex I / AMPK Activation',
    indication: 'Type 2 Diabetes / Metabolic Syndrome',
    cyp3a4InhibitionPct: 8,
    hergQtcLiability: 'LOW',
    pathwayTags: ['gck', 'pparg', 'glp1r', 'diabetes', 'metabolic', 'nash', 'fibrosis'],
  },
];

export interface CombinationSynergyAssessment {
  leadName: string;
  partner: StandardOfCarePartner;
  blissSynergyScore: number; // 0-100
  synergyClass: 'HIGH_SYNTHETIC_LETHALITY' | 'ADDITIVE_COMPLEMENTARY' | 'REDUNDANT_OVERLAP';
  cypDdiOverlapRiskPct: number;
  qtcAdditiveRisk: 'LOW' | 'MODERATE' | 'HIGH';
  structuralTanimoto: number;
  verdict: 'SYNERGISTIC_CLEAN' | 'CAUTION_DDI_MONITOR' | 'AVOID_OVERLAPPING_TOX';
  rationale: string[];
}

export function evaluateCombinationSynergy(
  lead: CandidateEvaluation,
  target: ProteinTarget,
  partnerId: string
): CombinationSynergyAssessment {
  const partner =
    STANDARD_OF_CARE_PARTNERS.find((p) => p.id === partnerId) ?? STANDARD_OF_CARE_PARTNERS[0];
  const safety = computeSafetyPharmacology(lead, target, null);
  const offTarget = computeOffTargetSafetyPanel(lead.smiles, lead.descriptors, lead.tox21, safety);

  const partnerParsed = analyzeMolecule(partner.smiles);
  const structuralTanimoto =
    partnerParsed.success
      ? round(
          tanimotoSimilarity(
            lead.descriptors.morganOnBits,
            partnerParsed.descriptors.morganOnBits
          ),
          3
        )
      : 0;

  const targetText = `${target.symbol} ${target.name} ${target.diseaseArea} ${target.pathway}`.toLowerCase();
  const matchedTags = partner.pathwayTags.filter((tag) => targetText.includes(tag));
  const pathwayComplementarity = matchedTags.length > 0 ? Math.min(34, 18 + matchedTags.length * 6) : 8;
  const orthogonalBonus = structuralTanimoto < 0.28 ? 16 : structuralTanimoto < 0.45 ? 6 : -14;
  const blissSynergyScore = Math.round(
    clamp(42 + pathwayComplementarity + orthogonalBonus + (lead.compositeScore - 65) * 0.25, 22, 95)
  );

  const synergyClass: CombinationSynergyAssessment['synergyClass'] =
    blissSynergyScore >= 72
      ? 'HIGH_SYNTHETIC_LETHALITY'
      : blissSynergyScore >= 52
        ? 'ADDITIVE_COMPLEMENTARY'
        : 'REDUNDANT_OVERLAP';

  const leadCyp3a4 = safety.cypDdi.find((c) => c.isoform === 'CYP3A4')?.inhibitionRiskPct ?? 25;
  const cypDdiOverlapRiskPct = Math.round(
    clamp(100 * (1 - (1 - leadCyp3a4 / 100) * (1 - partner.cyp3a4InhibitionPct / 100)), 10, 96)
  );

  const leadHergBand = offTarget.hits.find((h) => h.targetCode === 'hERG')?.riskBand ?? 'LOW';
  const qtcAdditiveRisk: 'LOW' | 'MODERATE' | 'HIGH' =
    (leadHergBand === 'HIGH' && partner.hergQtcLiability !== 'LOW') ||
    (leadHergBand === 'MODERATE' && partner.hergQtcLiability === 'HIGH')
      ? 'HIGH'
      : leadHergBand !== 'LOW' || partner.hergQtcLiability !== 'LOW'
        ? 'MODERATE'
        : 'LOW';

  const verdict: CombinationSynergyAssessment['verdict'] =
    qtcAdditiveRisk === 'HIGH' || cypDdiOverlapRiskPct >= 78
      ? 'AVOID_OVERLAPPING_TOX'
      : cypDdiOverlapRiskPct >= 52 || qtcAdditiveRisk === 'MODERATE'
        ? 'CAUTION_DDI_MONITOR'
        : 'SYNERGISTIC_CLEAN';

  const rationale: string[] = [
    matchedTags.length > 0
      ? `Mechanistic complementarity detected across ${target.symbol} and ${partner.name} (${matchedTags.slice(0, 3).join(', ')} axis).`
      : `Cross-pathway combination (${target.symbol} + ${partner.name}); validate Bliss excess in 2D dose-response matrix.`,
    `Combined CYP3A4 DDI inhibition risk estimated at ${cypDdiOverlapRiskPct}% (Lead ${leadCyp3a4}% + Partner ${partner.cyp3a4InhibitionPct}%).`,
    `Additive cardiac QTc/hERG liability assessed as ${qtcAdditiveRisk} (Lead hERG ${leadHergBand}, Partner ${partner.hergQtcLiability}).`,
  ];

  return {
    leadName: lead.name,
    partner,
    blissSynergyScore,
    synergyClass,
    cypDdiOverlapRiskPct,
    qtcAdditiveRisk,
    structuralTanimoto,
    verdict,
    rationale,
  };
}

// --- Batch Wet-Lab CSV Parity & Calibration Benchmark ---

export type BenchmarkMetric = 'pIC50' | 'logS' | 'herg_pIC50';

export interface BenchmarkPoint {
  name: string;
  predicted: number;
  measured: number;
  residual: number;
  withinHalfLog: boolean;
}

export interface WetLabParityBenchmarkResult {
  metric: BenchmarkMetric;
  matchedCount: number;
  totalRows: number;
  rSquared: number;
  rmse: number;
  mae: number;
  spearmanRho: number;
  withinHalfLogPct: number;
  points: BenchmarkPoint[];
  error?: string;
}

const MAX_BENCHMARK_CSV_BYTES = 256 * 1024;
const MAX_BENCHMARK_ROWS = 100;

export function buildSampleWetLabBenchmarkCsv(
  evaluations: CandidateEvaluation[],
  target: ProteinTarget
): string {
  const header = 'name,measured_ic50_nm,measured_logs,measured_herg_um';
  const rows = evaluations.slice(0, 8).map((ev, idx) => {
    const dose = computeHumanDoseAndTi(ev, target, null);
    const safety = computeSafetyPharmacology(ev, target, null);
    // Deterministic realistic experimental scatter around predicted values
    const seedFactor = [0.82, 1.24, 0.91, 1.38, 0.74, 1.15, 0.88, 1.28][idx % 8];
    const logSOffset = [-0.28, 0.34, -0.16, 0.42, -0.38, 0.21, -0.19, 0.31][idx % 8];
    const measIc50 = round(clamp(dose.effectiveKiNm * seedFactor, 0.5, 50000), 1);
    const measLogS = round(ev.esol.logS + logSOffset, 2);
    const measHerg = round(clamp(safety.hergIc50Um * (2 - seedFactor * 0.85), 0.3, 120), 2);
    const safeName = ev.name.replace(/,/g, ' ');
    return `${safeName},${measIc50},${measLogS},${measHerg}`;
  });
  return [header, ...rows].join('\n');
}

function rankArray(values: number[]): number[] {
  const indexed = values.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
  const ranks = new Array<number>(values.length);
  for (let i = 0; i < indexed.length; i++) {
    ranks[indexed[i].i] = i + 1;
  }
  return ranks;
}

export function computeWetLabParityBenchmark(
  csvText: string,
  evaluations: CandidateEvaluation[],
  target: ProteinTarget,
  metric: BenchmarkMetric
): WetLabParityBenchmarkResult {
  const empty = (error: string): WetLabParityBenchmarkResult => ({
    metric,
    matchedCount: 0,
    totalRows: 0,
    rSquared: 0,
    rmse: 0,
    mae: 0,
    spearmanRho: 0,
    withinHalfLogPct: 0,
    points: [],
    error,
  });

  if (!csvText || !csvText.trim()) {
    return empty('CSV input is empty.');
  }
  if (csvText.length > MAX_BENCHMARK_CSV_BYTES) {
    return empty('CSV exceeds 256 KB safety limit.');
  }

  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return empty('Provide a header row plus at least 1 measurement row.');
  }

  const headerCells = lines[0].toLowerCase().split(',').map((h) => h.trim());
  const nameIdx = headerCells.findIndex((h) => h.includes('name') || h.includes('compound') || h.includes('id'));
  const ic50Idx = headerCells.findIndex((h) => h.includes('ic50') || h.includes('ki'));
  const logSIdx = headerCells.findIndex((h) => h.includes('logs') || h.includes('solub'));
  const hergIdx = headerCells.findIndex((h) => h.includes('herg'));

  if (nameIdx < 0) {
    return empty('CSV header must include a "name" column matching active candidate names.');
  }

  const dataRows = lines.slice(1, MAX_BENCHMARK_ROWS + 1);
  const points: BenchmarkPoint[] = [];

  for (const row of dataRows) {
    const cells = row.split(',').map((c) => c.trim());
    const rawName = (cells[nameIdx] ?? '').replace(/^[=+\-@]+/, '');
    if (!rawName) continue;

    const matchedEval = evaluations.find(
      (ev) =>
        ev.name.toLowerCase() === rawName.toLowerCase() ||
        ev.moleculeId.toLowerCase() === rawName.toLowerCase() ||
        ev.name.toLowerCase().includes(rawName.toLowerCase())
    );
    if (!matchedEval) continue;

    let predicted: number | null = null;
    let measured: number | null = null;

    if (metric === 'pIC50' && ic50Idx >= 0) {
      const mNm = Number(cells[ic50Idx]);
      if (Number.isFinite(mNm) && mNm > 0) {
        const dose = computeHumanDoseAndTi(matchedEval, target, null);
        predicted = round(9 - Math.log10(Math.max(0.1, dose.effectiveKiNm)), 2);
        measured = round(9 - Math.log10(Math.max(0.1, mNm)), 2);
      }
    } else if (metric === 'logS' && logSIdx >= 0) {
      const mLogS = Number(cells[logSIdx]);
      if (Number.isFinite(mLogS) && mLogS >= -12 && mLogS <= 3) {
        predicted = round(matchedEval.esol.logS, 2);
        measured = round(mLogS, 2);
      }
    } else if (metric === 'herg_pIC50' && hergIdx >= 0) {
      const mUm = Number(cells[hergIdx]);
      if (Number.isFinite(mUm) && mUm > 0) {
        const safety = computeSafetyPharmacology(matchedEval, target, null);
        predicted = round(6 - Math.log10(Math.max(0.01, safety.hergIc50Um)), 2);
        measured = round(6 - Math.log10(Math.max(0.01, mUm)), 2);
      }
    }

    if (predicted !== null && measured !== null) {
      const residual = round(predicted - measured, 2);
      points.push({
        name: matchedEval.name,
        predicted,
        measured,
        residual,
        withinHalfLog: Math.abs(residual) <= 0.5,
      });
    }
  }

  if (points.length === 0) {
    return empty('No rows matched current candidate names with valid numeric values for this metric.');
  }

  const n = points.length;
  const meanY = points.reduce((s, p) => s + p.measured, 0) / n;
  const ssRes = points.reduce((s, p) => s + Math.pow(p.measured - p.predicted, 2), 0);
  const ssTot = points.reduce((s, p) => s + Math.pow(p.measured - meanY, 2), 0);
  const rSquared = ssTot > 1e-6 ? round(clamp(1 - ssRes / ssTot, -1, 1), 3) : 1;
  const rmse = round(Math.sqrt(ssRes / n), 3);
  const mae = round(points.reduce((s, p) => s + Math.abs(p.residual), 0) / n, 3);
  const withinHalfLogPct = Math.round((points.filter((p) => p.withinHalfLog).length / n) * 100);

  // Spearman rank correlation
  let spearmanRho = 1;
  if (n >= 2) {
    const rPred = rankArray(points.map((p) => p.predicted));
    const rMeas = rankArray(points.map((p) => p.measured));
    const d2Sum = rPred.reduce((s, rp, i) => s + Math.pow(rp - rMeas[i], 2), 0);
    spearmanRho = round(clamp(1 - (6 * d2Sum) / (n * (n * n - 1)), -1, 1), 3);
  }

  return {
    metric,
    matchedCount: n,
    totalRows: dataRows.length,
    rSquared,
    rmse,
    mae,
    spearmanRho,
    withinHalfLogPct,
    points,
  };
}
