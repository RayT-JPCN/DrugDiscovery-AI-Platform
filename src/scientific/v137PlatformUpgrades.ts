import { analyzeMolecule } from './smiles';
import { exportSingleMoleculeSdf } from './chemExport';
import type {
  DeNovoValidatedCandidate,
  DiscoveredTargetCandidate,
  DiscoveryModality,
  DryLabRankingMode,
  GenerationSourceMode,
} from './discoveryEngine';
import type { MultiRoundEvolutionResult } from './v114Engine';
import type { ProgramPipelineCandidate } from './v115Engine';
import type { MedChemHardConstraints } from './v132Engine';
import type { AdoptedEvolutionState } from './pipelinePromotion';

// ============================================================================
// 1. Multi-Site Parent-Preserving Medicinal Chemistry Scanner & Pareto Filter
// ============================================================================

export type ParetoGainTier = 'POSITIVE_GAIN' | 'PARETO_TRADEOFF' | 'SUBOPTIMAL';

export interface MultiSiteAnalogProposal {
  suffix: string;
  siteLabel: string;
  nameZh: string;
  nameEn: string;
  smiles: string;
  strategyZh: string;
  strategyEn: string;
  editSummaryZh: string;
  editSummaryEn: string;
  isParentDerived: boolean;
}

/**
 * Enumerates chemically valid, parent-scaffold-preserving medicinal chemistry
 * edits across ALL distinct modifiable positions in a parent SMILES (not just
 * the first regex match):
 *  - Multi-site aromatic CH -> N aza-scan (reduces cLogP & improves ESOL LogS)
 *  - Multi-site aromatic CH -> C(F) metabolic soft-spot blocking
 *  - Multi-site aromatic CH -> C(O) / C(OC) polar solubility tuning
 *  - Halogen bioisosteres (Cl -> F, Br -> F) across every site
 *  - Aliphatic / carboxylate / amine / ether micro-edits (acid alpha-shielding,
 *    N-demethylation, cycloalkane -> oxane/THP, propyl -> hydroxyethyl, etc.)
 */
export function scanParentMultiSiteAnalogs(
  parentSmiles: string,
  parentName: string,
  targetSymbol: string
): MultiSiteAnalogProposal[] {
  const cleanParent = parentSmiles.trim();
  const parentParsed = analyzeMolecule(cleanParent);
  if (!parentParsed.success) return [];

  const parentCanon = parentParsed.descriptors.canonicalSmiles;
  const baseShort = parentName.split(/[\s(（]/)[0].slice(0, 14) || 'Lead';
  const targetLabel = targetSymbol.toUpperCase();
  const seen = new Set<string>([cleanParent, parentCanon]);
  const proposals: MultiSiteAnalogProposal[] = [];

  const tryPush = (item: Omit<MultiSiteAnalogProposal, 'isParentDerived'>) => {
    const raw = item.smiles.trim();
    if (!raw || raw.includes('.') || seen.has(raw)) return;
    try {
      const check = analyzeMolecule(raw);
      if (!check.success || check.descriptors.heavyAtomCount < 6) return;
      const canon = check.descriptors.canonicalSmiles;
      if (seen.has(canon)) return;
      seen.add(raw);
      seen.add(canon);
      proposals.push({
        ...item,
        smiles: canon,
        isParentDerived: true,
      });
    } catch {
      // Skip invalid SMILES gracefully
    }
  };

  // A. Multi-site Aromatic CH -> N (Aza-Scan) across all unsubstituted aromatic carbons
  let azaCount = 0;
  for (let i = 0; i < cleanParent.length && azaCount < 6; i += 1) {
    const ch = cleanParent[i];
    if (ch !== 'c') continue;
    // Skip 'Cl' or ring-junction carbons followed directly by '(' branch or '-' bond
    const next = cleanParent[i + 1] ?? '';
    const prev = cleanParent[i - 1] ?? '';
    if (next === '(' || next === '-' || prev === ']') continue;
    const candidate = `${cleanParent.slice(0, i)}n${cleanParent.slice(i + 1)}`;
    const beforeLen = proposals.length;
    tryPush({
      suffix: `AZA-S${azaCount + 1}`,
      siteLabel: `Ar-pos${i + 1}`,
      nameZh: `${baseShort}-吡啶氮杂扫描位点 ${azaCount + 1}`,
      nameEn: `${baseShort}-Aza-Scan Site ${azaCount + 1}`,
      smiles: candidate,
      strategyZh: `母核多位点氮杂扫描 (CH→N @pos${i + 1})`,
      strategyEn: `Multi-Site Aza-Scan (CH->N @pos${i + 1})`,
      editSummaryZh: `保留 ${baseShort} 完整药效骨架，在第 ${i + 1} 号芳香碳位精准替换吡啶氮原子以压低 cLogP、提升 ${targetLabel} 水溶性与 MPO`,
      editSummaryEn: `Preserves ${baseShort} pharmacophore while performing CH->N pyridine scan at aromatic site ${i + 1} to lower cLogP and lift ${targetLabel} ESOL/MPO`,
    });
    if (proposals.length > beforeLen) azaCount += 1;
  }

  // B. Multi-site Aromatic CH -> C(F) (Fluoro Metabolic Soft-Spot Blocking)
  let fluoroCount = 0;
  for (let i = 0; i < cleanParent.length && fluoroCount < 5; i += 1) {
    if (cleanParent[i] !== 'c') continue;
    const next = cleanParent[i + 1] ?? '';
    if (next === '(' || next === '-' || next === '=') continue;
    const candidate = `${cleanParent.slice(0, i + 1)}(F)${cleanParent.slice(i + 1)}`;
    const beforeLen = proposals.length;
    tryPush({
      suffix: `FLU-S${fluoroCount + 1}`,
      siteLabel: `ArF-pos${i + 1}`,
      nameZh: `${baseShort}-代谢氟封端位点 ${fluoroCount + 1}`,
      nameEn: `${baseShort}-Fluoro-Block Site ${fluoroCount + 1}`,
      smiles: candidate,
      strategyZh: `多位点芳香氟封端 (CH→CF @pos${i + 1})`,
      strategyEn: `Multi-Site Fluoro-Block (CH->CF @pos${i + 1})`,
      editSummaryZh: `在 ${baseShort} 芳香位点 ${i + 1} 引入氟原子阻断 CYP 氧化软点，保持母核几何构象并改善 ${targetLabel} 代谢稳定性`,
      editSummaryEn: `Blocks CYP oxidative soft spot at aromatic site ${i + 1} of ${baseShort} with fluorine while maintaining ${targetLabel} binding geometry`,
    });
    if (proposals.length > beforeLen) fluoroCount += 1;
  }

  // C. Multi-site Aromatic CH -> C(O) (Polar Hydroxyl Handle for ESOL & H-Bond)
  let ohCount = 0;
  for (let i = 0; i < cleanParent.length && ohCount < 4; i += 1) {
    if (cleanParent[i] !== 'c') continue;
    const next = cleanParent[i + 1] ?? '';
    if (next === '(' || next === '-' || next === '=') continue;
    const candidate = `${cleanParent.slice(0, i + 1)}(O)${cleanParent.slice(i + 1)}`;
    const beforeLen = proposals.length;
    tryPush({
      suffix: `OH-S${ohCount + 1}`,
      siteLabel: `ArOH-pos${i + 1}`,
      nameZh: `${baseShort}-极性酚羟增溶位点 ${ohCount + 1}`,
      nameEn: `${baseShort}-Polar Hydroxyl Site ${ohCount + 1}`,
      smiles: candidate,
      strategyZh: `多位点芳香羟基极性增溶 (CH→C-OH @pos${i + 1})`,
      strategyEn: `Multi-Site Polar Hydroxyl Boost (CH->C-OH @pos${i + 1})`,
      editSummaryZh: `在 ${baseShort} 溶剂暴露位点 ${i + 1} 引入羟基显著降低 cLogP 并提升 ESOL LogS，优化 ${targetLabel} 口服溶出`,
      editSummaryEn: `Introduces polar hydroxyl at site ${i + 1} of ${baseShort} to lower cLogP and improve ${targetLabel} ESOL solubility`,
    });
    if (proposals.length > beforeLen) ohCount += 1;
  }

  // D. Multi-site Halogen & Lipophilic Bioisostere Replacements (every occurrence)
  const applyAllMatches = (
    re: RegExp,
    replacer: (m: RegExpExecArray) => string,
    buildMeta: (idx: number) => {
      suffix: string;
      siteLabel: string;
      nameZh: string;
      nameEn: string;
      strategyZh: string;
      strategyEn: string;
      editSummaryZh: string;
      editSummaryEn: string;
    },
    maxHits = 3
  ) => {
    const globalRe = new RegExp(re.source, re.flags.includes('g') ? re.flags : `${re.flags}g`);
    let match: RegExpExecArray | null;
    let hit = 0;
    while ((match = globalRe.exec(cleanParent)) !== null && hit < maxHits) {
      const replacement = replacer(match);
      const candidate =
        cleanParent.slice(0, match.index) +
        replacement +
        cleanParent.slice(match.index + match[0].length);
      const meta = buildMeta(hit + 1);
      tryPush({ ...meta, smiles: candidate });
      hit += 1;
    }
  };

  applyAllMatches(
    /\(Cl\)|Cl/,
    (m) => (m[0] === '(Cl)' ? '(F)' : 'F'),
    (k) => ({
      suffix: `CLF-${k}`,
      siteLabel: `Cl->F#${k}`,
      nameZh: `${baseShort}-氯转氟电子等排 #${k}`,
      nameEn: `${baseShort}-Cl->F Bioisostere #${k}`,
      strategyZh: `母核 Cl→F 卤素等排降脂减毒`,
      strategyEn: `Parent Cl->F Bioisostere (Lower cLogP & Tox21)`,
      editSummaryZh: `将 ${baseShort} 第 ${k} 处氯原子替换为氟原子，同步降低分子量、cLogP 与亲脂性毒性风险`,
      editSummaryEn: `Swaps chlorine #${k} on ${baseShort} to fluorine to trim MW, cLogP, and lipophilic toxicity risk`,
    })
  );

  applyAllMatches(
    /C\(F\)\(F\)F/,
    () => 'F',
    (k) => ({
      suffix: `CF3F-${k}`,
      siteLabel: `CF3->F#${k}`,
      nameZh: `${baseShort}-去三氟甲基轻量化 #${k}`,
      nameEn: `${baseShort}-CF3->F De-Lipophilize #${k}`,
      strategyZh: `母核 CF3→F 减重降脂提 QED`,
      strategyEn: `Parent CF3->F MW/cLogP Trim`,
      editSummaryZh: `以单氟替代 ${baseShort} 的三氟甲基，大幅减轻分子量与亲脂负荷并提升 ${targetLabel} QED/ESOL 平衡`,
      editSummaryEn: `Replaces CF3 with single fluorine on ${baseShort} to cut MW/cLogP and lift ${targetLabel} QED/ESOL`,
    })
  );

  applyAllMatches(
    /\(C\)/,
    () => '(O)',
    (k) => ({
      suffix: `MEOH-${k}`,
      siteLabel: `Me->OH#${k}`,
      nameZh: `${baseShort}-甲基转羟基降脂 #${k}`,
      nameEn: `${baseShort}-Me->OH Polar Swap #${k}`,
      strategyZh: `母核甲基 → 羟基极性微调`,
      strategyEn: `Parent Methyl -> Hydroxyl Polar Tuning`,
      editSummaryZh: `将 ${baseShort} 第 ${k} 处甲基支链转为羟基，降低亲脂性并增强 ${targetLabel} 口袋氢键潜力`,
      editSummaryEn: `Converts methyl branch #${k} on ${baseShort} to hydroxyl to lower lipophilicity and add polar H-bonding`,
    }),
    3
  );

  applyAllMatches(
    /C\(=O\)O(?=$|\)|[^A-Za-z])/,
    () => 'C(=O)N',
    (k) => ({
      suffix: `ACAM-${k}`,
      siteLabel: `Acid->Amide#${k}`,
      nameZh: `${baseShort}-伯酰胺电子等排 #${k}`,
      nameEn: `${baseShort}-Acid->Amide #${k}`,
      strategyZh: `羧酸 → 伯酰胺等排（提升膜渗透与 QED）`,
      strategyEn: `Carboxylate -> Primary Amide Bioisostere`,
      editSummaryZh: `将 ${baseShort} 羧基转为中性伯酰胺，避免酰基葡糖醛酸代谢并改善 ${targetLabel} 渗透与类药性`,
      editSummaryEn: `Converts carboxylate on ${baseShort} to neutral primary amide, eliminating acyl-glucuronide risk`,
    }),
    2
  );

  applyAllMatches(
    /CC\(=O\)O(?=$|\)|[^A-Za-z])/,
    () => 'C(C)C(=O)O',
    (k) => ({
      suffix: `ASHD-${k}`,
      siteLabel: `Alpha-Me#${k}`,
      nameZh: `${baseShort}-羧酸α位盾护体 #${k}`,
      nameEn: `${baseShort}-Carboxylate α-Shield #${k}`,
      strategyZh: `羧酸 α-位甲基空间盾护（阻断 UGT 代谢）`,
      strategyEn: `Carboxylate α-Methyl Steric Shield (Cut UGT Risk)`,
      editSummaryZh: `在 ${baseShort} 羧酸 α-位引入空间屏蔽，保留 ${targetLabel} 离子锚定同时降低 UGT 肝胆代谢负荷`,
      editSummaryEn: `Adds steric α-shielding to carboxylate on ${baseShort}, preserving ${targetLabel} ionic anchor while reducing UGT liability`,
    }),
    2
  );

  applyAllMatches(
    /C(\d)CCCCC\1/,
    (m) => `C${m[1]}CCOCC${m[1]}`,
    (k) => ({
      suffix: `THP-${k}`,
      siteLabel: `Cy->THP#${k}`,
      nameZh: `${baseShort}-四氢吡喃氧杂增溶 #${k}`,
      nameEn: `${baseShort}-Cyclohexyl->THP #${k}`,
      strategyZh: `环己基 → 四氢吡喃氧杂饱和环（降 cLogP / 保 Fsp³）`,
      strategyEn: `Cyclohexyl -> THP Oxa-Ring (Lower cLogP, Keep Fsp3)`,
      editSummaryZh: `将 ${baseShort} 疏水环己基替换为中性四氢吡喃环，保持三维构象并大幅提升 ESOL 水溶性`,
      editSummaryEn: `Swaps hydrophobic cyclohexyl on ${baseShort} to neutral THP ring to boost ESOL solubility while keeping 3D geometry`,
    }),
    2
  );

  applyAllMatches(
    /OC(?=$|\)|[^A-Za-z])/,
    () => 'O',
    (k) => ({
      suffix: `OMEOH-${k}`,
      siteLabel: `OMe->OH#${k}`,
      nameZh: `${baseShort}-去甲基极性精简体 #${k}`,
      nameEn: `${baseShort}-O-Demethylated Analog #${k}`,
      strategyZh: `甲氧基 → 羟基去脂化微调`,
      strategyEn: `Methoxy -> Hydroxyl De-Lipophilization`,
      editSummaryZh: `精简 ${baseShort} 冗余甲氧基碳原子以压低 MW 与 cLogP，增强 ${targetLabel} 水溶性与 QED`,
      editSummaryEn: `Trims methoxy methyl on ${baseShort} to lower MW/cLogP and lift ${targetLabel} LogS/QED`,
    }),
    2
  );

  // E. Terminal / Ring Methyl Removal (de-methylation trims MW & cLogP cleanly)
  applyAllMatches(
    /\(C\)/,
    () => '',
    (k) => ({
      suffix: `DEME-${k}`,
      siteLabel: `DeMe#${k}`,
      nameZh: `${baseShort}-轻量化去甲基体 #${k}`,
      nameEn: `${baseShort}-De-Methylated Compact #${k}`,
      strategyZh: `母核轻量化去甲基（降 MW / 降 cLogP）`,
      strategyEn: `Parent De-Methylation (Compact MW / Lower cLogP)`,
      editSummaryZh: `裁剪 ${baseShort} 非必需甲基支链，降低疏水负担与 CYP 氧化位点，提升 ${targetLabel} 综合成药性`,
      editSummaryEn: `Trims non-essential methyl branch on ${baseShort} to cut lipophilicity and CYP oxidation`,
    }),
    3
  );

  return proposals;
}

export function classifyAnalogParetoGain(deltas: {
  deltaCompositeScore: number;
  deltaMoaScore: number;
  deltaLogS: number;
  deltaToxRisk: number;
}): {
  tier: ParetoGainTier;
  improvedAxes: string[];
  labelZh: string;
  labelEn: string;
} {
  const improvedAxes: string[] = [];
  if (deltas.deltaCompositeScore > 0.05) improvedAxes.push('Score');
  if (deltas.deltaMoaScore >= 1) improvedAxes.push('MoA');
  if (deltas.deltaLogS >= 0.15) improvedAxes.push('LogS');
  if (deltas.deltaToxRisk <= -0.015) improvedAxes.push('Tox21');

  if (deltas.deltaCompositeScore >= 0.1) {
    return {
      tier: 'POSITIVE_GAIN',
      improvedAxes,
      labelZh: `正向增益 (+${deltas.deltaCompositeScore.toFixed(1)})`,
      labelEn: `Positive Gain (+${deltas.deltaCompositeScore.toFixed(1)})`,
    };
  }
  if (deltas.deltaCompositeScore >= -2.5 && improvedAxes.length > 0) {
    return {
      tier: 'PARETO_TRADEOFF',
      improvedAxes,
      labelZh: `帕累托权衡 (${improvedAxes.join('/')})`,
      labelEn: `Pareto Trade-off (${improvedAxes.join('/')})`,
    };
  }
  return {
    tier: 'SUBOPTIMAL',
    improvedAxes,
    labelZh: '探索备选',
    labelEn: 'Exploratory',
  };
}

// ============================================================================
// 2. Discovery Cross-Refresh Session Draft Persistence
// ============================================================================

export const DISCOVERY_SESSION_STORAGE_KEY = 'wangcai_discovery_session_v137';

export type DiscoveryStageTuple = ['idle' | 'running' | 'done', 'idle' | 'running' | 'done', 'idle' | 'running' | 'done', 'idle' | 'running' | 'done', 'idle' | 'running' | 'done'];

export interface DiscoverySessionDraft {
  version: 1;
  savedAtIso: string;
  diseaseQuery: string;
  modality: DiscoveryModality;
  stages: DiscoveryStageTuple;
  sourceBadgeMode: 'gemini-live' | 'live-db-deterministic' | null;
  aiNotice: string | null;
  targets: DiscoveredTargetCandidate[];
  selectedTargetId: string | null;
  deNovoCandidates: DeNovoValidatedCandidate[];
  deNovoSourceMode: GenerationSourceMode | null;
  deNovoSeed: number;
  deterministicDeNovoMode: boolean;
  lastSeedFingerprint: string | null;
  lastSeedReplayHit: boolean;
  hardConstraints: MedChemHardConstraints;
  rankingMode: DryLabRankingMode;
  inspectedMoleculeId: string | null;
  evolution: MultiRoundEvolutionResult | null;
  adoptedEvolution: AdoptedEvolutionState | null;
  promoteBaselineOverride: boolean;
  hasDossier: boolean;
}

export function serializeDiscoverySessionDraft(draft: DiscoverySessionDraft): string {
  // Normalize any 'running' stage to 'idle' on disk so reloading never freezes a spinner
  const normalizedStages = draft.stages.map((s) => (s === 'running' ? 'idle' : s)) as DiscoveryStageTuple;
  return JSON.stringify({
    ...draft,
    version: 1,
    stages: normalizedStages,
    targets: draft.targets.slice(0, 8),
    deNovoCandidates: draft.deNovoCandidates.slice(0, 12),
  });
}

export function parseDiscoverySessionDraft(raw: string | null): DiscoverySessionDraft | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<DiscoverySessionDraft>;
    if (parsed.version !== 1 || typeof parsed.diseaseQuery !== 'string') return null;
    if (!Array.isArray(parsed.stages) || parsed.stages.length !== 5) return null;
    if (!Array.isArray(parsed.targets)) return null;
    const normalizedStages = parsed.stages.map((s) =>
      s === 'done' ? 'done' : 'idle'
    ) as DiscoveryStageTuple;
    return {
      version: 1,
      savedAtIso: typeof parsed.savedAtIso === 'string' ? parsed.savedAtIso : new Date().toISOString(),
      diseaseQuery: parsed.diseaseQuery.slice(0, 200),
      modality:
        parsed.modality === 'cns_bic' || parsed.modality === 'selective_kinase'
          ? parsed.modality
          : 'oral_fic',
      stages: normalizedStages,
      sourceBadgeMode:
        parsed.sourceBadgeMode === 'gemini-live' || parsed.sourceBadgeMode === 'live-db-deterministic'
          ? parsed.sourceBadgeMode
          : null,
      aiNotice: typeof parsed.aiNotice === 'string' ? parsed.aiNotice.slice(0, 300) : null,
      targets: parsed.targets.slice(0, 8),
      selectedTargetId: typeof parsed.selectedTargetId === 'string' ? parsed.selectedTargetId : null,
      deNovoCandidates: Array.isArray(parsed.deNovoCandidates) ? parsed.deNovoCandidates.slice(0, 12) : [],
      deNovoSourceMode:
        parsed.deNovoSourceMode === 'gemini-live' ||
        parsed.deNovoSourceMode === 'template-fallback' ||
        parsed.deNovoSourceMode === 'deterministic-rescore'
          ? parsed.deNovoSourceMode
          : null,
      deNovoSeed: Number.isFinite(Number(parsed.deNovoSeed)) ? Number(parsed.deNovoSeed) : 42,
      deterministicDeNovoMode: parsed.deterministicDeNovoMode !== false,
      lastSeedFingerprint: typeof parsed.lastSeedFingerprint === 'string' ? parsed.lastSeedFingerprint : null,
      lastSeedReplayHit: parsed.lastSeedReplayHit === true,
      hardConstraints: parsed.hardConstraints as MedChemHardConstraints,
      rankingMode: parsed.rankingMode === 'safety_first' ? 'safety_first' : 'balanced_mpo',
      inspectedMoleculeId: typeof parsed.inspectedMoleculeId === 'string' ? parsed.inspectedMoleculeId : null,
      evolution: parsed.evolution ?? null,
      adoptedEvolution: parsed.adoptedEvolution ?? null,
      promoteBaselineOverride: parsed.promoteBaselineOverride === true,
      hasDossier: parsed.hasDossier === true,
    };
  } catch {
    return null;
  }
}

export function saveDiscoverySessionDraft(draft: DiscoverySessionDraft): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(DISCOVERY_SESSION_STORAGE_KEY, serializeDiscoverySessionDraft(draft));
  } catch {
    // Ignore storage quota / sandbox restrictions
  }
}

export function loadDiscoverySessionDraft(): DiscoverySessionDraft | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return parseDiscoverySessionDraft(window.localStorage.getItem(DISCOVERY_SESSION_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function clearDiscoverySessionDraft(): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(DISCOVERY_SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

// ============================================================================
// 3. Pipeline Provenance Badges, R0->Rk Lineage Parser & Chemist Delivery Pack
// ============================================================================

export type PipelineProvenanceKind = 'evolved' | 'gemini_live' | 'template_fallback' | 'workspace';

export interface ParsedPipelineProvenance {
  sourceKind: PipelineProvenanceKind;
  badgeLabelZh: string;
  badgeLabelEn: string;
  evolvedRound: number | null;
  parentName: string | null;
  parentSmiles: string | null;
  deltaMpoLabel: string | null;
  fihDeltaLabel: string | null;
  safetyLabel: string | null;
  ftoLabel: string | null;
  rationaleSnippet: string | null;
}

/**
 * Extracts structured provenance & R0 -> Rk evolution lineage from
 * ProgramPipelineCandidate without requiring any extra Firestore schema keys
 * (100% compatible with hardened firestore.rules).
 */
export function parsePipelineProvenance(
  item: Pick<ProgramPipelineCandidate, 'moleculeName' | 'reviewNote'>
): ParsedPipelineProvenance {
  const name = item.moleculeName ?? '';
  const note = item.reviewNote ?? '';

  const roundMatch =
    name.match(/\[进化\s*R(\d)\]/i) ??
    name.match(/\[Evolved\s*R(\d)\]/i) ??
    note.match(/多轮先导进化\s*R(\d)/i) ??
    note.match(/Lead Evolution\s*R(\d)/i);
  const evolvedRound = roundMatch ? Number(roundMatch[1]) : null;

  const isFallback = /模板分子|fallback|template-fallback/i.test(`${name} ${note}`);
  const isDiscovery = /AI Discovery|Gemini|多轮先导进化/i.test(`${name} ${note}`);

  let sourceKind: PipelineProvenanceKind = 'workspace';
  let badgeLabelZh = '工作台精选';
  let badgeLabelEn = 'Workspace Curated';

  if (evolvedRound && evolvedRound > 0) {
    sourceKind = 'evolved';
    badgeLabelZh = `进化 R${evolvedRound}`;
    badgeLabelEn = `Evolved R${evolvedRound}`;
  } else if (isFallback) {
    sourceKind = 'template_fallback';
    badgeLabelZh = '模板参考';
    badgeLabelEn = 'Template Ref';
  } else if (isDiscovery) {
    sourceKind = 'gemini_live';
    badgeLabelZh = 'Gemini 实时发现';
    badgeLabelEn = 'Gemini Live Discovery';
  }

  const parentNameMatch = note.match(/基线\s*R0:\s*([^→|)（]+?)(?:\s*→|\s*\||\s*\))/);
  const parentSmilesMatch = note.match(/\[R0_SMILES:([^\]]+)\]/);
  const deltaMpoMatch = note.match(/ΔMPO\s*([+\-]?\d+(?:\.\d+)?)/);
  const fihMatch = note.match(/(FIH\s*[+\-]?\d+(?:\.\d+)?(?:%|mg))/i);
  const safetyMatch = note.match(/(SafetyScreen-8\s*\d+\/\d+(?:\s*\[[+\-]?\d+\])?)/i);
  const ftoMatch = note.match(/(FTO\s*\d+%)/i);

  // Extract human-readable rationale after final middle dot, excluding hidden R0_SMILES tag
  const cleanNote = note.replace(/\s*\[R0_SMILES:[^\]]+\]/g, '').trim();
  const dotParts = cleanNote.split('·').map((s) => s.trim()).filter(Boolean);
  const rationaleSnippet =
    dotParts.length > 1 ? dotParts[dotParts.length - 1] : null;

  return {
    sourceKind,
    badgeLabelZh,
    badgeLabelEn,
    evolvedRound,
    parentName: parentNameMatch ? parentNameMatch[1].trim() : null,
    parentSmiles: parentSmilesMatch ? parentSmilesMatch[1].trim() : null,
    deltaMpoLabel: deltaMpoMatch ? `ΔMPO ${deltaMpoMatch[1]}` : null,
    fihDeltaLabel: fihMatch ? fihMatch[1] : null,
    safetyLabel: safetyMatch ? safetyMatch[1] : null,
    ftoLabel: ftoMatch ? ftoMatch[1] : null,
    rationaleSnippet,
  };
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const s = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * Generates a multi-record SDF V2000 library for all active pipeline candidates
 * ready for medicinal chemists / CRO synthesis teams (ChemDraw, Maestro, RDKit, DataWarrior).
 */
export function buildPipelineChemistSdf(items: ProgramPipelineCandidate[]): string {
  const blocks: string[] = [];
  for (const item of items) {
    const baseSdf = exportSingleMoleculeSdf(item.smiles, item.moleculeName);
    if (!baseSdf) continue;
    const prov = parsePipelineProvenance(item);
    const extraTags = [
      `>  <PROGRAM>`,
      item.programName,
      '',
      `>  <TARGET_SYMBOL>`,
      item.targetSymbol,
      '',
      `>  <PIPELINE_STAGE>`,
      item.stage,
      '',
      `>  <GOVERNANCE_DECISION>`,
      item.decision,
      '',
      `>  <PROVENANCE>`,
      prov.badgeLabelEn,
      '',
      `>  <MPO_SCORE>`,
      item.mpoScore.toFixed(1),
      '',
      `>  <FIH_DOSE_QD_MG>`,
      String(item.fihDoseMg),
      '',
      `>  <LOGD_7_4>`,
      item.logD74.toFixed(2),
      '',
      `>  <BCS_CLASS>`,
      item.bcsClass,
      '',
      ...(prov.parentName
        ? [`>  <PARENT_R0_NAME>`, prov.parentName, '']
        : []),
      ...(prov.parentSmiles
        ? [`>  <PARENT_R0_SMILES>`, prov.parentSmiles, '']
        : []),
      `>  <REVIEW_NOTE>`,
      item.reviewNote.replace(/\s*\[R0_SMILES:[^\]]+\]/g, '').trim(),
      '',
    ].join('\n');

    blocks.push(baseSdf.replace(/\$\$\$\$\s*$/, () => `${extraTags}\n$$$$\n`));
  }
  return blocks.join('');
}

/**
 * Generates a UTF-8 BOM CSV synthesis manifest for active pipeline candidates,
 * including SMILES, formula, MW, cLogP, MPO, FIH QD dose, BCS class, provenance,
 * R0 parent lineage, and review notes.
 */
export function buildPipelineChemistCsv(items: ProgramPipelineCandidate[]): string {
  const header = [
    'Molecule_Name',
    'Target_Symbol',
    'Program',
    'Stage',
    'Decision',
    'Provenance',
    'Evolved_Round',
    'SMILES',
    'Formula',
    'MW_Da',
    'cLogP',
    'TPSA_A2',
    'QED',
    'MPO_Score',
    'FIH_QD_mg',
    'LogD_7_4',
    'BCS_Class',
    'Parent_R0_Name',
    'Parent_R0_SMILES',
    'Delta_MPO',
    'SafetyScreen_8',
    'FTO_Novelty',
    'Review_Note',
    'Updated_Date',
  ];

  const rows = items.map((item) => {
    const prov = parsePipelineProvenance(item);
    const parsed = analyzeMolecule(item.smiles);
    const d = parsed.success ? parsed.descriptors : null;
    return [
      item.moleculeName,
      item.targetSymbol,
      item.programName,
      item.stage,
      item.decision,
      prov.badgeLabelEn,
      prov.evolvedRound ?? 0,
      item.smiles,
      d?.formula ?? '',
      d ? d.molecularWeight.toFixed(2) : '',
      d ? d.logP.toFixed(2) : '',
      d ? d.tpsa.toFixed(1) : '',
      d ? d.qedEstimate.toFixed(3) : '',
      item.mpoScore.toFixed(1),
      item.fihDoseMg,
      item.logD74.toFixed(2),
      item.bcsClass,
      prov.parentName ?? '',
      prov.parentSmiles ?? '',
      prov.deltaMpoLabel ?? '',
      prov.safetyLabel ?? '',
      prov.ftoLabel ?? '',
      item.reviewNote.replace(/\s*\[R0_SMILES:[^\]]+\]/g, '').trim(),
      item.updatedAtIso.slice(0, 10),
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return `\uFEFF${header.map(escapeCsvCell).join(',')}\n${rows.join('\n')}\n`;
}
