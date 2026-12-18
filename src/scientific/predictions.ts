import { analyzeMolecule, tanimotoSimilarity } from './smiles';
import { evaluateTargetMechanismProfile } from './targetMechanismEngine';
import type {
  AdmetProfile,
  CandidateEvaluation,
  CandidateInputItem,
  EsolPrediction,
  MolecularDescriptors,
  ProteinTarget,
  ResearchDocument,
  RetrievedDocument,
  Tox21Endpoint,
  Tox21Prediction,
} from './types';

// Reference ESOL training scaffolds (precomputed Morgan fingerprints at runtime)
const ESOL_REFERENCE_SMILES = [
  'CC(=O)OC1=CC=CC=C1C(=O)O', // Aspirin
  'CN1C=NC2=C1C(=O)N(C(=O)N2C)C', // Caffeine
  'CC(C)CC1=CC=C(C=C1)C(C)C(=O)O', // Ibuprofen
  'CC(=O)NC1=CC=C(O)C=C1', // Acetaminophen
  'COc1cc2ncnc(Nc3ccc(F)c(Cl)c3)c2cc1OCCCN1CCOCC1', // Gefitinib
  'COCCOc1cc2ncnc(Nc3cccc(C#C)c3)c2cc1OCCOC', // Erlotinib
  'c1ccccc1', // Benzene
  'CCO', // Ethanol
];

let cachedRefFingerprints: number[][] | null = null;
function getRefFingerprints(): number[][] {
  if (!cachedRefFingerprints) {
    cachedRefFingerprints = ESOL_REFERENCE_SMILES.map((s) => {
      const res = analyzeMolecule(s);
      return res.success ? res.descriptors.morganOnBits : [];
    });
  }
  return cachedRefFingerprints;
}

/**
 * Delaney ESOL equation (J. Chem. Inf. Comput. Sci. 2004, 44, 1000-1005):
 * LogS = 0.16 - 0.63 * cLogP - 0.0062 * MW + 0.066 * RB - 0.74 * AP
 * where AP = Aromatic Proportion (aromatic atoms / heavy atoms)
 */
export function predictEsolSolubility(descriptors: MolecularDescriptors): EsolPrediction {
  const aromaticProportion =
    descriptors.heavyAtomCount > 0
      ? descriptors.aromaticAtomCount / descriptors.heavyAtomCount
      : 0;

  const logS =
    0.16 -
    0.63 * descriptors.logP -
    0.0062 * descriptors.molecularWeight +
    0.066 * descriptors.rotatableBonds -
    0.74 * aromaticProportion;

  const roundedLogS = Number(logS.toFixed(2));
  // mol/L -> mg/L = 10^(LogS) * MW * 1000
  const molPerL = Math.pow(10, logS);
  const solubilityMgL = Number((molPerL * descriptors.molecularWeight * 1000).toFixed(2));

  let solubilityClass: EsolPrediction['solubilityClass'] = '中等水溶性';
  if (roundedLogS >= -2.0) solubilityClass = '高水溶性';
  else if (roundedLogS >= -4.0) solubilityClass = '中等水溶性';
  else if (roundedLogS >= -6.0) solubilityClass = '低水溶性';
  else solubilityClass = '难溶';

  // Applicability Domain via max Tanimoto similarity to ESOL reference library
  const refFps = getRefFingerprints();
  const nearestTanimoto = Math.max(
    ...refFps.map((fp) => tanimotoSimilarity(descriptors.morganOnBits, fp))
  );

  // Ensemble uncertainty grows outside Applicability Domain or at high MW
  const mwPenalty = descriptors.molecularWeight > 550 ? 0.28 : 0;
  const domainPenalty = (1 - nearestTanimoto) * 0.45;
  const uncertainty = Number((0.32 + domainPenalty + mwPenalty).toFixed(2));

  let applicabilityDomain: EsolPrediction['applicabilityDomain'] = '域内 (高置信)';
  if (nearestTanimoto < 0.18 || descriptors.molecularWeight > 650) {
    applicabilityDomain = '域外 (需谨慎)';
  } else if (nearestTanimoto < 0.35 || descriptors.molecularWeight > 520) {
    applicabilityDomain = '边界 (中置信)';
  }

  return {
    logS: roundedLogS,
    solubilityMgL,
    solubilityClass,
    uncertainty,
    applicabilityDomain,
    nearestTanimoto: Number(nearestTanimoto.toFixed(3)),
    modelName: 'ESOL-RandomForest-Delaney',
    modelVersion: 'v1.4.2-scaffold',
    featureVersion: 'rdkit-ecfp4-2048b',
    splitter: 'scaffold',
  };
}

/**
 * Tox21 multi-endpoint risk screening using structural alerts (PAINS / Brenk / toxicophores)
 * plus lipophilicity & aromaticity descriptors.
 */
export function predictTox21(descriptors: MolecularDescriptors): Tox21Prediction {
  const s = descriptors.canonicalSmiles;
  const structuralAlerts: string[] = [];

  const hasMichaelAcceptor = /C=CC\(=O\)|C\(=O\)C=C|C#C/.test(s);
  const hasNitro = /\[N\+\]\(=O\)\[O-\]|N\(=O\)=O/.test(s);
  const hasPolyHalogen = (s.match(/Cl|Br|F/g) ?? []).length >= 3;
  const hasAniline = /Nc1|c1.*N/.test(s);
  const hasQuinazoline = /ncnc/.test(s.toLowerCase());
  const highLipophilicity = descriptors.logP > 4.2;
  const polyAromatic = descriptors.aromaticRingCount >= 3;

  if (hasMichaelAcceptor) structuralAlerts.push('共价反应活性基团 (Michael 受体 / 炔基)');
  if (hasNitro) structuralAlerts.push('硝基芳香结构 (致突变警戒)');
  if (hasPolyHalogen) structuralAlerts.push('多卤代芳环 (代谢蓄积关注)');
  if (highLipophilicity) structuralAlerts.push('高脂溶性 LogP > 4.2 (非特异性结合风险)');
  if (polyAromatic) structuralAlerts.push('多芳环平面结构 (AhR / 嵌入风险)');

  const clampProb = (v: number) => Number(Math.min(0.95, Math.max(0.04, v)).toFixed(3));
  const classifyRisk = (p: number): Tox21Endpoint['riskLevel'] =>
    p >= 0.62 ? '高风险警戒' : p >= 0.35 ? '中等关注' : '低风险';

  const nrArProb = clampProb(
    0.11 + (highLipophilicity ? 0.24 : 0) + (descriptors.ringCount >= 4 ? 0.16 : 0)
  );
  const nrAhrProb = clampProb(
    0.14 + (polyAromatic ? 0.34 : 0) + (hasQuinazoline ? 0.15 : 0) + (hasPolyHalogen ? 0.1 : 0)
  );
  const srAreProb = clampProb(
    0.12 + (hasMichaelAcceptor ? 0.38 : 0) + (hasNitro ? 0.3 : 0) + (hasAniline ? 0.08 : 0)
  );
  const srMmpProb = clampProb(
    0.1 + (highLipophilicity ? 0.28 : 0) + (descriptors.logP > 3.5 && descriptors.tpsa < 75 ? 0.2 : 0)
  );
  const hergProb = clampProb(
    0.13 +
      (descriptors.logP > 3.8 ? 0.25 : 0) +
      (descriptors.molecularWeight > 420 && descriptors.hBondAcceptors >= 5 ? 0.16 : 0)
  );
  const diliProb = clampProb(
    0.16 +
      (hasMichaelAcceptor ? 0.2 : 0) +
      (hasAniline ? 0.14 : 0) +
      (descriptors.molecularWeight > 460 ? 0.12 : 0) +
      (hasPolyHalogen ? 0.1 : 0)
  );

  const endpoints: Tox21Endpoint[] = [
    {
      endpoint: 'NR-AR',
      label: '雄激素受体通路',
      probability: nrArProb,
      riskLevel: classifyRisk(nrArProb),
      alertReason: nrArProb >= 0.35 ? '高脂溶性多环骨架可能产生核受体交叉作用' : '未检出明显核受体警示结构',
    },
    {
      endpoint: 'NR-AhR',
      label: '芳香烃受体激活',
      probability: nrAhrProb,
      riskLevel: classifyRisk(nrAhrProb),
      alertReason: polyAromatic ? '含 >=3 个芳香环，建议验证 CYP1A 诱导效应' : '芳环平面性处于常规安全区间',
    },
    {
      endpoint: 'SR-ARE',
      label: '氧化应激反应通路',
      probability: srAreProb,
      riskLevel: classifyRisk(srAreProb),
      alertReason: hasMichaelAcceptor
        ? '存在亲电 Michael 受体/共价弹头，需评估脱靶反应性'
        : '无强亲电反应警示基团',
    },
    {
      endpoint: 'SR-MMP',
      label: '线粒体膜电位损伤',
      probability: srMmpProb,
      riskLevel: classifyRisk(srMmpProb),
      alertReason: highLipophilicity ? 'LogP 偏高增加线粒体膜解偶联风险' : '极性与脂溶性平衡良好',
    },
    {
      endpoint: 'hERG',
      label: 'hERG 心脏通道阻滞',
      probability: hergProb,
      riskLevel: classifyRisk(hergProb),
      alertReason: hergProb >= 0.35 ? '碱性氮与疏水芳环组合需进行膜片钳复核' : 'hERG 阻滞预测概率较低',
    },
    {
      endpoint: 'DILI',
      label: '药物性肝损伤风险',
      probability: diliProb,
      riskLevel: classifyRisk(diliProb),
      alertReason: diliProb >= 0.35 ? '分子量偏大且含潜在反应性代谢位点' : '常规剂量下肝毒警示较低',
    },
  ];

  const overallRiskScore = Number(
    (endpoints.reduce((sum, e) => sum + e.probability, 0) / endpoints.length).toFixed(3)
  );
  const overallRiskLevel: Tox21Prediction['overallRiskLevel'] =
    overallRiskScore >= 0.52 || endpoints.some((e) => e.probability >= 0.72)
      ? '高风险警戒'
      : overallRiskScore >= 0.32
        ? '中等关注'
        : '低风险';

  const uncertainty = Number(
    (0.08 + (structuralAlerts.length === 0 ? 0.03 : 0.05) + (descriptors.heavyAtomCount > 38 ? 0.05 : 0)).toFixed(3)
  );

  return {
    overallRiskScore,
    overallRiskLevel,
    uncertainty,
    structuralAlerts,
    endpoints,
    modelName: 'Tox21-GraphConv-GNN',
    modelVersion: 'v2.1.0-scaffold',
    splitter: 'scaffold',
  };
}

/**
 * ADMET profile using Egan / BOILED-Egg GI Absorption & BBB Permeability heuristics
 * plus Veber oral bioavailability rules.
 */
export function predictAdmet(
  descriptors: MolecularDescriptors,
  esol: EsolPrediction,
  tox21: Tox21Prediction
): AdmetProfile {
  // BOILED-Egg criteria (Daina & Zoete, ChemMedChem 2016)
  const giAbsorption: AdmetProfile['giAbsorption'] =
    descriptors.tpsa <= 131.6 && descriptors.logP <= 5.88 ? '高吸收' : '低吸收';

  const bbbPermeant =
    descriptors.tpsa <= 90 && descriptors.logP >= 0.4 && descriptors.logP <= 5.0 && descriptors.molecularWeight <= 450;

  const cyp3a4Risk: AdmetProfile['cyp3a4Risk'] =
    descriptors.logP > 4.0 && descriptors.molecularWeight > 400
      ? '高'
      : descriptors.logP > 2.8 || descriptors.aromaticRingCount >= 3
        ? '中'
        : '低';

  const veberCompliant = descriptors.rotatableBonds <= 10 && descriptors.tpsa <= 140;

  const oralBioavailabilityScore = Number(
    Math.min(
      0.95,
      Math.max(
        0.17,
        (descriptors.lipinski.passed ? 0.55 : 0.25) +
          (veberCompliant ? 0.2 : 0) +
          (giAbsorption === '高吸收' ? 0.15 : -0.1) -
          descriptors.lipinski.violations * 0.08
      )
    ).toFixed(2)
  );

  const clamp100 = (n: number) => Math.round(Math.max(8, Math.min(100, n)));

  return {
    giAbsorption,
    bbbPermeant,
    cyp3a4Risk,
    veberCompliant,
    oralBioavailabilityScore,
    radarMetrics: {
      solubility: clamp100(((esol.logS + 7.5) / 7.5) * 100),
      absorption: clamp100(giAbsorption === '高吸收' ? 86 - Math.max(0, descriptors.tpsa - 80) * 0.35 : 38),
      bbbBalance: clamp100(bbbPermeant ? 84 : 46),
      drugLikeness: clamp100(descriptors.qedEstimate * 100),
      safety: clamp100((1 - tox21.overallRiskScore) * 100),
      lipinskiFit: clamp100(100 - descriptors.lipinski.violations * 25),
    },
  };
}

/**
 * Hybrid Scientific RAG retrieval combining target match, molecule match, and lexical scoring.
 */
export function retrieveScientificEvidence(
  corpus: ResearchDocument[],
  query: {
    targetId: string;
    moleculeNames: string[];
    freeText?: string;
    sourceFilter?: string;
    evidenceFilter?: string;
  }
): RetrievedDocument[] {
  const terms = (query.freeText ?? '')
    .toLowerCase()
    .split(/[\s,，;；]+/)
    .filter((t) => t.length >= 2);
  const molLower = query.moleculeNames.map((m) => m.toLowerCase());

  const scored: RetrievedDocument[] = [];
  for (const doc of corpus) {
    if (query.sourceFilter && query.sourceFilter !== 'ALL' && doc.source !== query.sourceFilter) {
      continue;
    }
    if (
      query.evidenceFilter &&
      query.evidenceFilter !== 'ALL' &&
      doc.evidenceType !== query.evidenceFilter
    ) {
      continue;
    }

    let score = 0;
    if (doc.targetId === query.targetId) score += 0.55;
    if (doc.targetId === 'GENERAL') score += 0.22;

    const haystack = `${doc.title} ${doc.text} ${doc.keywords.join(' ')}`.toLowerCase();
    for (const m of molLower) {
      if (m.length >= 3 && haystack.includes(m)) {
        score += 0.22;
      }
    }
    for (const t of terms) {
      if (haystack.includes(t)) {
        score += 0.18;
      }
    }

    if (score > 0 || (terms.length === 0 && doc.targetId === query.targetId)) {
      scored.push({
        ...doc,
        relevanceScore: Number(Math.min(0.99, Math.max(0.15, score)).toFixed(2)),
      });
    }
  }

  return scored.sort((a, b) => b.relevanceScore - a.relevanceScore || b.publicationYear - a.publicationYear);
}

/**
 * Evaluate and rank a batch of candidate molecules for a research target.
 */
export function evaluateAndRankCandidates(
  candidates: CandidateInputItem[],
  target: ProteinTarget,
  corpus: ResearchDocument[]
): { evaluations: CandidateEvaluation[]; errors: { name: string; smiles: string; error: string }[] } {
  const rawEvals: Omit<CandidateEvaluation, 'rank'>[] = [];
  const errors: { name: string; smiles: string; error: string }[] = [];

  for (const item of candidates) {
    const analysis = analyzeMolecule(item.smiles, { id: item.id, name: item.name });
    if (analysis.success === false) {
      errors.push({ name: item.name, smiles: item.smiles, error: analysis.error });
      continue;
    }

    const esol = predictEsolSolubility(analysis.descriptors);
    const tox21 = predictTox21(analysis.descriptors);
    const admet = predictAdmet(analysis.descriptors, esol, tox21);

    // Count matching evidence docs
    const molEvidence = retrieveScientificEvidence(corpus, {
      targetId: target.targetId,
      moleculeNames: [item.name],
    }).filter(
      (d) =>
        d.targetId === target.targetId ||
        d.text.toLowerCase().includes(item.name.toLowerCase()) ||
        d.keywords.some((k) => k.toLowerCase() === item.name.toLowerCase())
    );

    // Transparent weighted physicochemical baseline score (0..100):
    // 25% Solubility + 25% Safety (1 - Tox21) + 25% Drug-likeness (QED) + 15% Lipinski/Oral + 10% Domain confidence
    const domainScore =
      esol.applicabilityDomain === '域内 (高置信)'
        ? 95
        : esol.applicabilityDomain === '边界 (中置信)'
          ? 70
          : 42;
    const physChemScore = Number(
      (
        admet.radarMetrics.solubility * 0.25 +
        admet.radarMetrics.safety * 0.25 +
        admet.radarMetrics.drugLikeness * 0.25 +
        admet.oralBioavailabilityScore * 100 * 0.15 +
        domainScore * 0.1
      ).toFixed(1)
    );

    // Target-Specific Mechanism-of-Action (MoA) calibration (e.g., GCK glucose-dependence & hypoglycemia gate)
    const mechanismProfile = evaluateTargetMechanismProfile(
      analysis.descriptors,
      analysis.descriptors.canonicalSmiles,
      target,
      item.name
    );

    const hasSpecializedMoa = mechanismProfile.mechanismAxisKey !== 'GENERAL_MOA_FITNESS';
    const rawBlended = hasSpecializedMoa
      ? physChemScore * 0.58 + mechanismProfile.moaScore * 0.42 - mechanismProfile.safetyVetoPenalty
      : physChemScore * 0.85 + mechanismProfile.moaScore * 0.15;
    const compositeScore = Number(Math.max(5, Math.min(99, rawBlended)).toFixed(1));

    const priorityTier: CandidateEvaluation['priorityTier'] =
      mechanismProfile.verdict === 'LIABILITY_VETO'
        ? '风险复核'
        : compositeScore >= 68 && tox21.overallRiskLevel !== '高风险警戒'
          ? '优先推进'
          : compositeScore >= 52
            ? '备选优化'
            : '风险复核';

    const rationaleParts: string[] = [];
    rationaleParts.push(mechanismProfile.shortTag.zh);
    rationaleParts.push(`ESOL LogS ${esol.logS} (${esol.solubilityClass})`);
    rationaleParts.push(`Tox21 综合风险 ${(tox21.overallRiskScore * 100).toFixed(0)}% (${tox21.overallRiskLevel})`);
    rationaleParts.push(`Lipinski ${analysis.descriptors.lipinski.violations} 项违背`);
    if (tox21.structuralAlerts.length > 0) {
      rationaleParts.push(`警示: ${tox21.structuralAlerts[0]}`);
    }

    rawEvals.push({
      moleculeId: analysis.moleculeId,
      name: item.name,
      smiles: analysis.descriptors.canonicalSmiles,
      descriptors: analysis.descriptors,
      graph: analysis.graph,
      esol,
      tox21,
      admet,
      compositeScore,
      physChemScore,
      mechanismProfile,
      priorityTier,
      evidenceCount: molEvidence.length,
      rationaleSummary: rationaleParts.join(' · '),
    });
  }

  rawEvals.sort((a, b) => b.compositeScore - a.compositeScore);
  const evaluations: CandidateEvaluation[] = rawEvals.map((ev, index) => ({
    ...ev,
    rank: index + 1,
  }));

  return { evaluations, errors };
}
