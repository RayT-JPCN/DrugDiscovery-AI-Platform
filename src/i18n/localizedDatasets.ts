import {
  DEFAULT_CANDIDATES_BY_TARGET,
  EIGHT_WEEK_ROADMAP,
  GCP_ARCHITECTURE_LAYERS,
  MODEL_REGISTRY_BENCHMARKS,
  MOLECULE_PRESETS,
  PROTEIN_TARGETS,
  SCIENTIFIC_RAG_CORPUS,
  WEEK1_CHECKLIST_ITEMS,
  type GcpArchitectureLayer,
  type RoadmapWeek,
} from '../scientific/datasets';
import type { CandidateInputItem, ProteinTarget, ResearchDocument } from '../scientific/types';
import type { Locale } from './types';

const TARGET_LOCALE_OVERRIDES: Record<
  string,
  Record<
    'ja' | 'en',
    Pick<ProteinTarget, 'name' | 'diseaseArea' | 'bindingPocketNote' | 'pathway'>
  >
> = {
  'TARGET-EGFR': {
    ja: {
      name: '上皮成長因子受容体チロシンキナーゼ (Epidermal Growth Factor Receptor)',
      diseaseArea: '非小細胞肺がん (NSCLC) 分子標的治療',
      bindingPocketNote: 'ATP 競合的結合ポケット (Met793 ヒンジ領域水素結合、T790M ゲートキーパー変異および C797 共有結合部位)',
      pathway: 'ErbB / MAPK / PI3K-AKT シグナル伝達経路',
    },
    en: {
      name: 'Epidermal Growth Factor Receptor Tyrosine Kinase',
      diseaseArea: 'Non-Small Cell Lung Cancer (NSCLC) Targeted Therapy',
      bindingPocketNote: 'ATP-competitive kinase pocket (Met793 hinge H-bond, T790M gatekeeper residue, and C797 covalent site)',
      pathway: 'ErbB / MAPK / PI3K-AKT Signaling Pathway',
    },
  },
  'TARGET-BRAF': {
    ja: {
      name: 'セリン／スレオニンプロテインキナーゼ B-Raf (V600E 変異体)',
      diseaseArea: '悪性黒色腫・大腸がん分子標的治療',
      bindingPocketNote: 'DFG-in / αC-helix-out アロステリックキナーゼポケット (Cys532 ヒンジ領域および疎水性バックポケット)',
      pathway: 'RAS-RAF-MEK-ERK 細胞増殖経路',
    },
    en: {
      name: 'Serine/Threonine-Protein Kinase B-Raf (V600E Mutant)',
      diseaseArea: 'Melanoma & Colorectal Cancer Targeted Therapy',
      bindingPocketNote: 'DFG-in / αC-helix-out allosteric kinase pocket (Cys532 hinge region and hydrophobic back pocket)',
      pathway: 'RAS-RAF-MEK-ERK Proliferation Pathway',
    },
  },
  'TARGET-KRAS': {
    ja: {
      name: 'GTP アーゼ KRAS (G12C 共有結合スイッチポケット)',
      diseaseArea: 'KRAS 変異固形がん低分子阻害薬',
      bindingPocketNote: 'Switch-II 誘導型疎水性ポケット (GDP 結合固定状態、Cys12 共有結合標的部位)',
      pathway: 'GTPase / MAPK 細胞周期制御経路',
    },
    en: {
      name: 'GTPase KRAS (G12C Covalent Switch-II Pocket)',
      diseaseArea: 'KRAS-Mutant Solid Tumor Small-Molecule Inhibition',
      bindingPocketNote: 'Inducible Switch-II hydrophobic pocket (GDP-locked state, covalent Cys12 target site)',
      pathway: 'GTPase / MAPK Cell-Cycle Pathway',
    },
  },
  'TARGET-MPRO': {
    ja: {
      name: '新型コロナウイルス メインプロテアーゼ 3CLpro (Main Protease)',
      diseaseArea: '広域抗コロナウイルス低分子創薬',
      bindingPocketNote: 'S1/S2/S4 基質結合サブサイト (His41–Cys145 触媒ダイアド)',
      pathway: 'ウイルス多タンパク質切断・複製サイクル',
    },
    en: {
      name: 'SARS-CoV-2 Main Protease (3CLpro)',
      diseaseArea: 'Broad-Spectrum Anti-Coronavirus Drug Discovery',
      bindingPocketNote: 'S1/S2/S4 substrate binding subsites (His41–Cys145 catalytic dyad)',
      pathway: 'Viral Polyprotein Cleavage & Replication Cycle',
    },
  },
  'TARGET-GCK': {
    ja: {
      name: 'グルコキナーゼ (Glucokinase · MODY2 / 遺伝性2型糖尿病グルコースセンサー)',
      diseaseArea: '遺伝性2型糖尿病 (T2DM / MODY2) 膵β細胞機能修復',
      bindingPocketNote: 'アロステリック活性化部位 (Arg63 主鎖水素結合、Tyr214/Tyr215 芳香族スタック、Val455 疎水性安定化領域)',
      pathway: '膵β細胞解糖系 / グルコース応答性インスリン分泌 (GSIS) および肝グリコーゲン合成経路',
    },
    en: {
      name: 'Glucokinase (Hexokinase-4 · MODY2 & Genetic Type 2 Diabetes Glucose Sensor)',
      diseaseArea: 'Hereditary Type 2 Diabetes (T2DM / MODY2) β-Cell Function Restoration',
      bindingPocketNote: 'Allosteric activator cleft (Arg63 backbone H-bond, Tyr214/Tyr215 π-clamp, Val455 hydrophobic core; MODY2 loss-of-function elevates glycemic threshold)',
      pathway: 'Pancreatic β-Cell Glycolysis / Glucose-Stimulated Insulin Secretion (GSIS) & Hepatic Glycogen Synthesis',
    },
  },
  'TARGET-PPARG': {
    ja: {
      name: 'ペルオキシソーム増殖因子活性化受容体γ (PPAR-γ · Pro12Ala 遺伝性2型糖尿病標的)',
      diseaseArea: '遺伝性2型糖尿病 (T2DM) インスリン抵抗性・糖脂質代謝改善',
      bindingPocketNote: 'Y字型リガンド結合ドメイン (His323/His449/Tyr473 AF-2 水素結合ネットワーク、Ser289/Cys285 選択性制御部位)',
      pathway: '核内受容体転写制御 / インスリン感受性・脂肪細胞分化経路',
    },
    en: {
      name: 'Peroxisome Proliferator-Activated Receptor Gamma (PPAR-γ · Pro12Ala rs1801282 Genetic T2DM)',
      diseaseArea: 'Hereditary Type 2 Diabetes (T2DM) Insulin Sensitization & Metabolic Control',
      bindingPocketNote: 'Y-shaped ligand-binding domain (His323/His449/Tyr473 AF-2 H-bond triad; Ser289/Cys285 full vs partial agonist switch)',
      pathway: 'Nuclear Receptor Transcription / Insulin Sensitivity & Adipogenesis Pathway',
    },
  },
  'TARGET-GLP1R': {
    ja: {
      name: 'グルカゴン様ペプチド-1 受容体 (GLP-1R · 遺伝性2型糖尿病 経口低分子作動標的)',
      diseaseArea: '遺伝性2型糖尿病 (T2DM) インクレチン経路・血糖恒常性制御',
      bindingPocketNote: 'クラスB GPCR 膜貫通結合ポケット (霊長類特異的 Trp33 キャップ、Arg380 塩橋、Lys197/Tyr205 水分子ネットワーク)',
      pathway: 'cAMP-PKA / グルコース依存性インスリン分泌 (Incretin) 経路',
    },
    en: {
      name: 'Glucagon-Like Peptide-1 Receptor (GLP-1R · Genetic T2DM Oral Small-Molecule GPCR)',
      diseaseArea: 'Hereditary Type 2 Diabetes (T2DM) Incretin & Glycemic Homeostasis',
      bindingPocketNote: 'Class B GPCR upper transmembrane cleft (primate-specific Trp33 lid, Arg380 salt bridge, Lys197/Tyr205 water network)',
      pathway: 'cAMP-PKA / Glucose-Dependent Insulin Secretion (Incretin) Pathway',
    },
  },
};

export function getLocalizedTargets(locale: Locale): ProteinTarget[] {
  if (locale === 'zh') return PROTEIN_TARGETS;
  return PROTEIN_TARGETS.map((t) => ({
    ...t,
    ...(TARGET_LOCALE_OVERRIDES[t.targetId]?.[locale] ?? {}),
  }));
}

export function getLocalizedTarget(target: ProteinTarget, locale: Locale): ProteinTarget {
  if (locale === 'zh') return target;
  return {
    ...target,
    ...(TARGET_LOCALE_OVERRIDES[target.targetId]?.[locale] ?? {}),
  };
}

const CANDIDATE_NAME_MAP: Record<string, { ja: string; en: string }> = {
  'MOL-ERLO': { ja: 'Erlotinib (エルロチニブ)', en: 'Erlotinib' },
  'MOL-GEFI': { ja: 'Gefitinib (ゲフィチニブ)', en: 'Gefitinib' },
  'MOL-OSIM': { ja: 'Osimertinib (オシメルチニブ)', en: 'Osimertinib' },
  'MOL-LAPA': { ja: 'Afatinib Analog (キナゾリン誘導体)', en: 'Afatinib Analog (Quinazoline)' },
  'MOL-VEMU': { ja: 'Vemurafenib Core (ベムラフェニブ骨格)', en: 'Vemurafenib Core' },
  'MOL-SORA': { ja: 'Sorafenib (ソラフェニブ)', en: 'Sorafenib' },
  'MOL-ENCO': { ja: 'Pyrimidine BRAF Lead (ピリミジン先導化合物)', en: 'Pyrimidine BRAF Lead' },
  'MOL-SOTO': { ja: 'Sotorasib Core (ソトラシブ骨格)', en: 'Sotorasib Core' },
  'MOL-ADAG': { ja: 'Switch-II Covalent Lead (共有結合候補)', en: 'Switch-II Covalent Lead' },
  'MOL-KRAS3': { ja: 'Non-Covalent Quinazoline (非共有結合候補)', en: 'Non-Covalent Quinazoline' },
  'MOL-NIRM': { ja: 'Nirmatrelvir Core (ニルマトレルビル骨格)', en: 'Nirmatrelvir Core' },
  'MOL-ENSI': { ja: 'Non-Covalent Triazine (非共有トリアジン候補)', en: 'Non-Covalent Triazine' },
  'MOL-BAIC': { ja: 'Baicalein (バイカレイン天然物)', en: 'Baicalein (Natural Product)' },
  'MOL-DORZ': { ja: 'Dorzagliatin (ドルザグリアチン · HMS5552)', en: 'Dorzagliatin (HMS5552)' },
  'MOL-PIRA': { ja: 'Piragliatin (ピラグリアチン · RO4389620)', en: 'Piragliatin (RO4389620)' },
  'MOL-TTP399': { ja: 'TTP399 (カディセグリアチン · 肝選択的 GKA)', en: 'TTP399 (Cadisegliatin, Hepato-Selective)' },
  'MOL-GLOB': { ja: 'Globalagliatin (LY2608204)', en: 'Globalagliatin (LY2608204)' },
  'MOL-PIOG': { ja: 'Pioglitazone (ピオグリタゾン · TZD)', en: 'Pioglitazone (TZD)' },
  'MOL-ROSI': { ja: 'Rosiglitazone (ロシグリタゾン · TZD)', en: 'Rosiglitazone (TZD)' },
  'MOL-TELM': { ja: 'Telmisartan (テルミサルタン · 部分作動薬)', en: 'Telmisartan (Partial Agonist)' },
  'MOL-DANU': { ja: 'Danuglipron (ダヌグリプロン · PF-06882961)', en: 'Danuglipron (PF-06882961)' },
  'MOL-OAD2': { ja: 'TT-OAD2 Core (非ペプチド先導化合物)', en: 'TT-OAD2 Core (Non-Peptide Lead)' },
  'MOL-BOC5': { ja: 'Boc5 Analog (低分子 GLP-1R 作動骨格)', en: 'Boc5 Analog (GLP-1R Agonist Core)' },
};

export function localizeCandidateName(id: string, fallbackName: string, locale: Locale): string {
  if (locale === 'zh') return fallbackName;
  return CANDIDATE_NAME_MAP[id]?.[locale] ?? fallbackName;
}

export function getLocalizedDefaultCandidates(targetId: string, locale: Locale): CandidateInputItem[] {
  const list = DEFAULT_CANDIDATES_BY_TARGET[targetId] ?? [];
  return list.map((item) => ({
    ...item,
    name: localizeCandidateName(item.id, item.name, locale),
  }));
}

export function getDefaultResearchGoal(target: ProteinTarget, locale: Locale): string {
  const loc = getLocalizedTarget(target, locale);
  if (locale === 'ja') {
    return `${loc.symbol} (${loc.diseaseArea}) を標的として、候補低分子の水溶性 (ESOL)、Tox21 毒性リスクおよび ADMET 特性を評価し、関連文献根拠に基づく優先順位付けを行う。`;
  }
  if (locale === 'en') {
    return `Evaluate candidate small molecules targeting ${loc.symbol} (${loc.diseaseArea}) for ESOL solubility, Tox21 toxicity alerts, and ADMET drug-likeness, grounded in PubMed/ChEMBL literature evidence.`;
  }
  return `针对 ${loc.symbol} (${loc.diseaseArea}) 靶点评估候选小分子的水溶性、Tox21 毒性风险与 ADMET 属性，并检索相关科研文献形成优先级排序。`;
}

const PRESET_OVERRIDES: Record<string, { ja: { name: string; category: string }; en: { name: string; category: string } }> = {
  'CC(=O)OC1=CC=CC=C1C(=O)O': {
    ja: { name: 'Aspirin (アスピリン)', category: 'ESOL 基準対照' },
    en: { name: 'Aspirin', category: 'ESOL Benchmark' },
  },
  'COCCOc1cc2ncnc(Nc3cccc(C#C)c3)c2cc1OCCOC': {
    ja: { name: 'Erlotinib (エルロチニブ)', category: 'EGFR キナーゼ阻害薬' },
    en: { name: 'Erlotinib', category: 'EGFR Kinase Inhibitor' },
  },
  'COc1cc2ncnc(Nc3ccc(F)c(Cl)c3)c2cc1OCCCN1CCOCC1': {
    ja: { name: 'Gefitinib (ゲフィチニブ)', category: 'EGFR キナーゼ阻害薬' },
    en: { name: 'Gefitinib', category: 'EGFR Kinase Inhibitor' },
  },
  'COc1cc(N(C)CCN(C)C)c(NC(=O)C=C)cc1Nc2nccc(n2)c3cn(C)c4ccccc34': {
    ja: { name: 'Osimertinib (オシメルチニブ)', category: '第3世代 EGFR 共有結合阻害薬' },
    en: { name: 'Osimertinib', category: '3rd-Gen Covalent EGFR TKI' },
  },
  'CN1C=NC2=C1C(=O)N(C(=O)N2C)C': {
    ja: { name: 'Caffeine (カフェイン)', category: '高水溶性中枢対照' },
    en: { name: 'Caffeine', category: 'High-Solubility CNS Ref' },
  },
  'CC(C)CC1=CC=C(C=C1)C(C)C(=O)O': {
    ja: { name: 'Ibuprofen (イブプロフェン)', category: '標準経口低分子' },
    en: { name: 'Ibuprofen', category: 'Classic Oral Small Molecule' },
  },
  'CNC(=O)c1cc(Oc2ccc(NC(=O)Nc3ccc(Cl)c(C(F)(F)F)c3)cc2)ccn1': {
    ja: { name: 'Sorafenib (ソラフェニブ)', category: '多標的 RAF 阻害薬' },
    en: { name: 'Sorafenib', category: 'Multi-Kinase RAF Inhibitor' },
  },
  'CC(=O)NC1=CC=C(O)C=C1': {
    ja: { name: 'Acetaminophen (アセトアミノフェン)', category: '基礎解熱鎮痛基準' },
    en: { name: 'Acetaminophen', category: 'Reference Analgesic' },
  },
  'CC(C)C[C@@H](C(=O)NC1=NN(C=C1)C[C@H](CO)O)N2CC(=CC2=O)OC3=CC=CC=C3Cl': {
    ja: { name: 'Dorzagliatin (ドルザグリアチン)', category: 'GCK アロステリック活性化薬 (T2DM)' },
    en: { name: 'Dorzagliatin (HMS5552)', category: 'GCK Allosteric Activator (T2DM)' },
  },
  'CCC1=CN=C(C=C1)CCOC2=CC=C(C=C2)CC3C(=O)NC(=O)S3': {
    ja: { name: 'Pioglitazone (ピオグリタゾン)', category: 'PPAR-γ インスリン抵抗性改善薬 (T2DM)' },
    en: { name: 'Pioglitazone', category: 'PPAR-γ Insulin Sensitizer (T2DM)' },
  },
};

export function getLocalizedPresets(locale: Locale) {
  if (locale === 'zh') return MOLECULE_PRESETS;
  return MOLECULE_PRESETS.map((p) => ({
    ...p,
    ...(PRESET_OVERRIDES[p.smiles]?.[locale] ?? {}),
  }));
}

const DOC_TEXT_OVERRIDES: Record<string, { ja: string; en: string }> = {
  'DOC-PM-001': {
    ja: 'X線結晶構造 (PDB: 1M17, 2.6 Å) により、4-アニリノキナゾリン骨格の N1 原子が EGFR ヒンジ領域 Met793 主鎖と重要な水素結合を形成し、エトキシメトキシ側鎖が溶媒露出部へ伸びて水溶性および薬物動態を制御することが実証されています。',
    en: 'X-ray crystallography (PDB: 1M17, 2.6 Å) confirms that the 4-anilinoquinazoline N1 atom forms a key hydrogen bond with the EGFR hinge Met793 backbone, while the methoxyethoxy side chains extend toward solvent and modulate aqueous solubility and pharmacokinetics.',
  },
  'DOC-PM-002': {
    ja: '第3世代不可逆阻害薬オシメルチニブはピリミジン骨格とアクリルアミド型マイケル受容体で EGFR Cys797 に共有結合し、T790M 耐性変異にナノモル選択性を示します。一方で反応性弾頭のオフターゲット酸化ストレス (SR-ARE) 評価が前臨床で重要です。',
    en: 'Third-generation irreversible TKI osimertinib uses a pyrimidine core and an acrylamide Michael acceptor to covalently target EGFR Cys797 with nanomolar selectivity over T790M resistance mutants; preclinical profiling of off-target oxidative stress (SR-ARE) remains essential.',
  },
  'DOC-CH-003': {
    ja: 'CHEMBL203 キナーゼ阻害データセットにおいて、ゲフィチニブは野生型および L858R EGFR に対し高い in vitro 活性 (IC50 約 2〜33 nM) を示します。モルホリノプロポキシ側鎖は膜透過性を改善しますが、LogP が約 4.0 であり CYP3A4 代謝依存性と軽度肝酵素上昇リスクを伴います。',
    en: 'Across CHEMBL203 kinase assays, gefitinib demonstrates strong in vitro potency against wild-type and L858R EGFR (IC50 ~2–33 nM). Its morpholinopropoxy tail aids permeability, though LogP near 4.0 carries CYP3A4 metabolic dependence and mild hepatic enzyme risk.',
  },
  'DOC-PM-004': {
    ja: 'BRAF V600E 結晶構造 (PDB: 3OG7) はスルホンアミド基が αC-helix 移動により形成される疎水性サブポケットに適合することを示します。多フッ素・塩素置換芳香環は親和性を高める一方、ESOL 水溶性を大幅に低下させるため製剤最適化が必要です。',
    en: 'The BRAF V600E crystal structure (PDB: 3OG7) shows the sulfonamide occupying the hydrophobic subpocket opened by αC-helix movement. Polyhalogenated aryl rings enhance affinity while lowering ESOL solubility, requiring amorphous solid dispersion strategies.',
  },
  'DOC-PM-005': {
    ja: 'AMG 510 (PDB: 6OIM) はアクリルアミドによる Cys12 共有結合と His95 溝の活用により KRAS G12C 結合効率を大幅に高めます。候補選抜では共有結合弾頭の反応性と非特異的修飾 (Tox21 SR-ARE) の安全域バランスが鍵となります。',
    en: 'AMG 510 (PDB: 6OIM) exploits a cryptic His95 groove alongside acrylamide covalent engagement of Cys12 to boost KRAS G12C potency. Candidate triage must balance warhead reactivity against non-specific protein modification (Tox21 SR-ARE).',
  },
  'DOC-PM-006': {
    ja: 'ニルマトレルビルはニトリル可逆的共有結合弾頭で SARS-CoV-2 Mpro 触媒残基 Cys145 に結合し、ピロリジノン環で P1 グルタミンを模倣します。水素結合供与体数の削減により TPSA と Veber 則が改善し、高い経口バイオアベイラビリティを達成しました。',
    en: 'Nirmatrelvir uses a reversible covalent nitrile warhead targeting SARS-CoV-2 Mpro catalytic Cys145 and a pyrrolidone mimicking P1 glutamine. Reducing H-bond donors improved TPSA/Veber compliance and oral bioavailability.',
  },
  'DOC-PM-007': {
    ja: 'Delaney ESOL ベンチマークは cLogP・分子量・回転可能結合数・芳香原子比率から解釈性の高い水溶性ベースラインを構築できることを示します。DeepChem MoleculeNet では Scaffold Split を用い、類似骨格のテストリークを防止します。',
    en: 'The Delaney ESOL benchmark demonstrates an interpretable aqueous solubility baseline using cLogP, MW, rotatable bonds, and aromatic proportion. Using Scaffold Split in DeepChem MoleculeNet prevents scaffold leakage and measures out-of-scaffold generalization.',
  },
  'DOC-UN-008': {
    ja: {
      text: 'MoleculeNet ベンチマークでは Tox21 多タスク毒性分類や ESOL 回帰において、GNN や Morgan 指紋ランダムフォレストに加え予測不確実性と適用領域 (Applicability Domain) を併記すべきであり、計算予測は実験検証を代替できないと強調しています。',
    }.text,
    en: 'MoleculeNet emphasizes reporting prediction uncertainty and Applicability Domain alongside GraphConv GNN and Morgan-FP Random Forest benchmarks for Tox21 and ESOL, noting computational predictions cannot substitute for experimental validation.',
  },
  'DOC-PM-009': {
    ja: 'ヒトグルコキナーゼ (GCK, UniProt P35557) のヘテロ接合性機能喪失変異は単一遺伝子糖尿病 MODY2 を引き起こし、GWAS 共通変異も 2 型糖尿病発症リスクを高めます。X 線結晶構造 (PDB: 1V4S / 4IXC) はドルザグリアチン等の GKA が Arg63–Tyr214–Tyr215 アロステリックポケットへ結合し活性閉構造を安定化することを実証しています。',
    en: 'Heterozygous loss-of-function mutations in human Glucokinase (GCK, UniProt P35557) cause monogenic MODY2, and GWAS variants at GCK increase Type 2 Diabetes susceptibility. Crystal structures (PDB: 1V4S / 4IXC) reveal how allosteric activators (dorzagliatin, piragliatin) engage the Arg63–Tyr214–Tyr215 pocket to restore β-cell glucose sensing.',
  },
  'DOC-PM-010': {
    ja: 'PPARG (UniProt P37231) の Pro12Ala (rs1801282) 変異は 2 型糖尿病に対する代表的な遺伝的保護ローカスです。結晶構造 (PDB: 2PRG) では完全作動薬ピオグリタゾン・ロシグリタゾンが His323/His449/Tyr473 と強固な水素結合を形成する一方、部分作動薬テルミサルタンはリン酸化制御により副作用を抑えつつ感受性を改善します。',
    en: 'The PPARG (UniProt P37231) Pro12Ala (rs1801282) polymorphism is a classic GWAS-validated Type 2 Diabetes locus. Crystal structure PDB 2PRG demonstrates how full TZD agonists (pioglitazone, rosiglitazone) lock helix H12 via His323/His449/Tyr473 H-bonds, whereas partial agonist telmisartan modulates phosphorylation with fewer edema liabilities.',
  },
  'DOC-PM-011': {
    ja: 'GLP1R (UniProt P43220) 遺伝子変異は空腹時血糖および 2 型糖尿病リスクと密接に関連します。クライオ電顕構造 (PDB: 6XOX, PMID: 33177239) および創薬研究 (PMID: 35647711) より、経口低分子作動薬ダヌグリプロンは霊長類特異的 Trp33 と Arg380 を介して cAMP シグナルを活性化することが示されています。',
    en: 'GLP1R (UniProt P43220) coding variants influence fasting glycemia and T2DM risk. Cryo-EM (PDB: 6XOX, PMID: 33177239) and medicinal chemistry studies (PMID: 35647711) show non-peptide oral agonist danuglipron engages primate-specific Trp33 and Arg380 to drive cAMP signaling while requiring careful MW/LogP solubility trade-offs.',
  },
  'DOC-PM-012': {
    ja: '2024–2025 年の DIAMANTE・UK Biobank・FinnGen 統合メンデルランダム化 (cis-pQTL MR) と共定位解析により、GCK・PPARG・GLP1R・KCNJ11・SLC30A8 に加え、膵β細胞高発現タンパク質 PAM が 2 型糖尿病の因果的創薬標的として優先順位付けされました。',
    en: '2024–2025 multi-omics cis-pQTL Mendelian randomization and Bayesian colocalization across DIAMANTE, UK Biobank, and FinnGen corroborate classic genetic T2DM targets (GCK, PPARG, GLP1R, KCNJ11, SLC30A8) alongside pancreatic β-cell survival target PAM.',
  },
};

export function localizeDocument<T extends ResearchDocument>(doc: T, locale: Locale): T {
  if (locale === 'zh') return doc;
  const text = DOC_TEXT_OVERRIDES[doc.documentId]?.[locale];
  return text ? { ...doc, text } : doc;
}

export function getLocalizedRagCorpus(locale: Locale): ResearchDocument[] {
  return SCIENTIFIC_RAG_CORPUS.map((d) => localizeDocument(d, locale));
}

export function getLocalizedBenchmarks(locale: Locale) {
  if (locale === 'zh') return MODEL_REGISTRY_BENCHMARKS;
  const overrides: Record<string, { ja: { task: string; dataset: string }; en: { task: string; dataset: string } }> = {
    'ESOL-RandomForest-Delaney': {
      ja: { task: '水溶性回帰予測 (LogS)', dataset: 'MoleculeNet ESOL (1,128 分子)' },
      en: { task: 'Aqueous Solubility Regression (LogS)', dataset: 'MoleculeNet ESOL (1,128 mols)' },
    },
    'Tox21-GraphConv-GNN': {
      ja: { task: '多経路毒性分類 (6 エンドポイント)', dataset: 'MoleculeNet Tox21 (7,831 分子)' },
      en: { task: 'Multi-Task Toxicity (6 Endpoints)', dataset: 'MoleculeNet Tox21 (7,831 mols)' },
    },
    'ADMET-BOILED-Egg-Profiler': {
      ja: { task: '吸収・BBB・類薬性プロファイリング', dataset: 'ChEMBL Oral Drug Reference' },
      en: { task: 'Absorption, BBB & Drug-likeness', dataset: 'ChEMBL Oral Drug Reference' },
    },
  };
  return MODEL_REGISTRY_BENCHMARKS.map((m) => ({
    ...m,
    ...(overrides[m.modelName]?.[locale] ?? {}),
  }));
}

export function getLocalizedGcpLayers(locale: Locale): GcpArchitectureLayer[] {
  if (locale === 'zh') return GCP_ARCHITECTURE_LAYERS;

  const map: Record<
    string,
    Record<
      'ja' | 'en',
      {
        designPrinciple: string;
        services: { responsibility: string; tier: '开发阶段' | '生产扩展'; tierLabel: string }[];
      }
    >
  > = {
    'layer-1': {
      ja: {
        designPrinciple: 'フロントエンドと Agent API を軽量・ステートレスに配置し、重い GPU 科学計算タスクから厳密に分離します。',
        services: [
          { responsibility: 'Web ダッシュボードと Agent API をホストし、無負荷時は 0 台へ自動スケールダウン', tier: '开发阶段', tierLabel: '開発フェーズ' },
          { responsibility: '軽量 RDKit 分子解析・記述子算出マイクロサービスを独立デプロイ', tier: '开发阶段', tierLabel: '開発フェーズ' },
          { responsibility: '統一認証・クォータ制御・ルーティング。本番 API への匿名アクセスを禁止', tier: '生产扩展', tierLabel: '本番拡張' },
        ],
      },
      en: {
        designPrinciple: 'Keep web UI and Agent APIs stateless and lightweight, decoupled from heavy GPU scientific compute.',
        services: [
          { responsibility: 'Hosts web dashboard and Agent APIs with serverless scale-to-zero', tier: '开发阶段', tierLabel: 'Dev Phase' },
          { responsibility: 'Dedicated microservice for lightweight RDKit molecular descriptors', tier: '开发阶段', tierLabel: 'Dev Phase' },
          { responsibility: 'Central auth, quota enforcement, and routing; no unauthenticated prod access', tier: '生产扩展', tierLabel: 'Prod Scale' },
        ],
      },
    },
    'layer-2': {
      ja: {
        designPrinciple: 'まず単一 Agent の安定ツール呼び出しを確立し、並列層 (文献・標的・特徴) と依存層 (評価→レポート) へ発展させます。',
        services: [
          { responsibility: '研究課題の構造化、ツール選定、予測限界の解説および根拠付きレポート生成', tier: '开发阶段', tierLabel: '開発フェーズ' },
          { responsibility: 'Supervisor が Research / Target / Molecule / Evaluation / Report Agent を協調制御', tier: '开发阶段', tierLabel: '開発フェーズ' },
          { responsibility: 'PubMed / ChEMBL / UniProt のハイブリッド検索と PMID 引用チェーン保持', tier: '开发阶段', tierLabel: '開発フェーズ' },
        ],
      },
      en: {
        designPrinciple: 'Start with reliable single-agent tool calling, then evolve into parallel (RAG/Target/Mol) + dependent (Eval → Report) orchestration.',
        services: [
          { responsibility: 'Task decomposition, tool routing, limitation analysis, and grounded reporting', tier: '开发阶段', tierLabel: 'Dev Phase' },
          { responsibility: 'Supervisor orchestrating Research, Target, Molecule, Evaluation, and Report agents', tier: '开发阶段', tierLabel: 'Dev Phase' },
          { responsibility: 'Hybrid retrieval across PubMed/ChEMBL/UniProt with strict PMID citation lineage', tier: '开发阶段', tierLabel: 'Dev Phase' },
        ],
      },
    },
    'layer-3': {
      ja: {
        designPrinciple: 'すべての予測レコードに model_version・feature_version・dataset_split・research_id を必須紐付けし再現性を担保します。',
        services: [
          { responsibility: 'molecules / proteins / predictions / research_documents / agent_executions を構造化管理', tier: '开发阶段', tierLabel: '開発フェーズ' },
          { responsibility: '原データセット (ESOL/Tox21)、モデル成果物、PDB 構造およびレポートを保管', tier: '开发阶段', tierLabel: '開発フェーズ' },
          { responsibility: '初期は BigQuery Vector Search で低コスト運用し、規模拡大時に Vertex AI へ拡張', tier: '生产扩展', tierLabel: '本番拡張' },
        ],
      },
      en: {
        designPrinciple: 'Bind every model prediction to model_version, feature_version, dataset_split, and research_id for strict reproducibility.',
        services: [
          { responsibility: 'Structured warehouse for molecules, proteins, predictions, documents & agent logs', tier: '开发阶段', tierLabel: 'Dev Phase' },
          { responsibility: 'Data lake archiving raw ESOL/Tox21 datasets, model artifacts, PDB files & reports', tier: '开发阶段', tierLabel: 'Dev Phase' },
          { responsibility: 'Start with BigQuery Vector Search for low ops overhead; scale to Vertex AI as needed', tier: '生产扩展', tierLabel: 'Prod Scale' },
        ],
      },
    },
    'layer-4': {
      ja: {
        designPrinciple: 'Serverless 優先・必要時のみ GKE GPU 拡張の方針でクラウドコストを最適制御します。',
        services: [
          { responsibility: 'バッチ分子物性予測 (molecule-batch-job) や PubMed データ取込を非同期実行', tier: '开发阶段', tierLabel: '開発フェーズ' },
          { responsibility: '長時間計算で HTTP をブロックせず Job ID で進捗を非同期追跡', tier: '开发阶段', tierLabel: '開発フェーズ' },
          { responsibility: 'GNN 学習・ESM 埋め込み・大規模分子ドッキング (AutoDock Vina) をオンデマンド実行', tier: '生产扩展', tierLabel: '本番拡張' },
        ],
      },
      en: {
        designPrinciple: 'Serverless-first execution with on-demand GKE/Vertex GPU scaling to keep R&D cloud costs disciplined.',
        services: [
          { responsibility: 'Asynchronous batch molecular prediction jobs and PubMed corpus ingestion', tier: '开发阶段', tierLabel: 'Dev Phase' },
          { responsibility: 'Decouples long-running compute from HTTP requests via Job ID polling', tier: '开发阶段', tierLabel: 'Dev Phase' },
          { responsibility: 'On-demand GPU clusters for GNN training, ESM embeddings, and AutoDock Vina', tier: '生产扩展', tierLabel: 'Prod Scale' },
        ],
      },
    },
    'layer-5': {
      ja: {
        designPrinciple: 'Infrastructure・AI Model・Agent・Scientific Quality の 4 軸で可観測性を確保し、科学的検証をバイパスしません。',
        services: [
          { responsibility: 'Agent ツール呼び出し引数、処理時間、トークン消費、異常トレースを全量記録', tier: '开发阶段', tierLabel: '開発フェーズ' },
          { responsibility: '予測レイテンシ、失敗率、予測分布ドリフトおよび適用領域カバレッジを監視', tier: '开发阶段', tierLabel: '開発フェーズ' },
          { responsibility: '最小権限サービスアカウント運用と API キー・機密情報の集中管理', tier: '开发阶段', tierLabel: '開発フェーズ' },
        ],
      },
      en: {
        designPrinciple: 'Full-stack observability across Infrastructure, AI Model, Agent, and Scientific Quality without bypassing validation.',
        services: [
          { responsibility: 'Logs every tool call input/output, latency, token usage, and failure stack trace', tier: '开发阶段', tierLabel: 'Dev Phase' },
          { responsibility: 'Tracks prediction latency, job failure rates, distribution drift, and AD coverage', tier: '开发阶段', tierLabel: 'Dev Phase' },
          { responsibility: 'Least-privilege service accounts and centralized secret management', tier: '开发阶段', tierLabel: 'Dev Phase' },
        ],
      },
    },
  };

  return GCP_ARCHITECTURE_LAYERS.map((layer) => {
    const loc = map[layer.id]?.[locale];
    if (!loc) return layer;
    return {
      ...layer,
      designPrinciple: loc.designPrinciple,
      services: layer.services.map((s, idx) => ({
        ...s,
        responsibility: loc.services[idx]?.responsibility ?? s.responsibility,
        tier: (loc.services[idx]?.tierLabel as GcpArchitectureLayer['services'][number]['tier']) ?? s.tier,
      })),
    };
  });
}

export function getLocalizedRoadmap(locale: Locale): (Omit<RoadmapWeek, 'phase'> & { phaseLabel: string })[] {
  if (locale === 'zh') {
    return EIGHT_WEEK_ROADMAP.map((w) => ({ ...w, phaseLabel: w.phase }));
  }

  const jaMap: Record<number, { phaseLabel: string; learn: string[]; practice: string[]; deliverable: string }> = {
    1: {
      phaseLabel: '基礎',
      learn: ['Python 科学計算', 'RDKit', 'SMILES 構文', 'BigQuery データ設計'],
      practice: ['ESOL データ読込', '分子記述子抽出', 'Morgan 指紋算出', 'molecules テーブル作成'],
      deliverable: '分子データ解析 REST API',
    },
    2: {
      phaseLabel: 'モデル',
      learn: ['Scikit-learn', 'Random Forest', 'ECFP 特徴量', 'Scaffold Split 評価'],
      practice: ['ESOL 水溶性モデル学習', 'RMSE / MAE / R² 計測', '適用領域と不確実性評価'],
      deliverable: '初回 Scientific ML 推論サービス',
    },
    3: {
      phaseLabel: 'モデル',
      learn: ['PyTorch', 'GraphConv / GAT', 'Message Passing', 'Tox21 多経路分類'],
      practice: ['分子グラフニューラルネット構築', 'ROC-AUC / PR-AUC 比較', '骨格汎化性能分析'],
      deliverable: 'GNN 毒性分類マイクロサービス',
    },
    4: {
      phaseLabel: 'モデル',
      learn: ['UniProt API', 'RCSB PDB', 'AlphaFold DB', 'ESM タンパク質埋め込み'],
      practice: ['標的配列・結晶構造取得', 'Target Metadata 構築', '分子と標的の関連付け'],
      deliverable: 'Protein Analysis Service',
    },
    5: {
      phaseLabel: 'Agent',
      learn: ['Gemini SDK', 'Google ADK', 'Tool Calling', 'Supervisor 協調制御'],
      practice: ['Research / Target / Molecule Agent 実装', '決定論的計算 API 接続', '障害復旧ログ追加'],
      deliverable: '科学ツール連携マルチ Agent 原型',
    },
    6: {
      phaseLabel: 'Agent',
      learn: ['文献チャンク設計', 'Embedding インデックス', 'Hybrid Retrieval', 'Citation Grounding'],
      practice: ['PubMed / ChEMBL 文献取込', 'PMID と実験/計算区分保持', '根拠付き回答と引用検証'],
      deliverable: '根拠追跡可能な Scientific RAG',
    },
    7: {
      phaseLabel: 'Agent',
      learn: ['Agent Evaluation', '非同期ワークフロー', 'Batch 推論 API', '候補順位付け'],
      practice: ['全 Agent とモデル統合', '一括予測・不確実性集約', '研究レポート自動生成'],
      deliverable: 'End-to-End 創薬 AI Web アプリ',
    },
    8: {
      phaseLabel: 'クラウド',
      learn: ['Docker コンテナ化', 'Cloud Run / Jobs', 'IAM 最小権限', 'Monitoring & CI/CD'],
      practice: ['asia-northeast1 デプロイ', 'Cloud Logging・監視連携', 'モデル版管理とデモ'],
      deliverable: '本番運用可能な AI4S プラットフォーム',
    },
  };

  const enMap: Record<number, { phaseLabel: string; learn: string[]; practice: string[]; deliverable: string }> = {
    1: {
      phaseLabel: 'Foundation',
      learn: ['Scientific Python', 'RDKit', 'SMILES Grammar', 'BigQuery Modeling'],
      practice: ['Ingest ESOL dataset', 'Extract descriptors', 'Compute Morgan FP', 'Design molecules table'],
      deliverable: 'Molecular Analysis REST API',
    },
    2: {
      phaseLabel: 'ML Models',
      learn: ['Scikit-learn', 'Random Forest', 'ECFP Features', 'Scaffold Split'],
      practice: ['Train ESOL solubility model', 'Compute RMSE / MAE / R²', 'Audit applicability domain'],
      deliverable: 'First Scientific ML Inference Service',
    },
    3: {
      phaseLabel: 'ML Models',
      learn: ['PyTorch', 'GraphConv / GAT', 'Message Passing', 'Tox21 Multi-Task'],
      practice: ['Train molecular GNN', 'Compare ROC-AUC / PR-AUC', 'Analyze scaffold generalization'],
      deliverable: 'GNN Toxicity Classification Service',
    },
    4: {
      phaseLabel: 'ML Models',
      learn: ['UniProt API', 'RCSB PDB', 'AlphaFold DB', 'ESM Protein Embeddings'],
      practice: ['Fetch protein sequences & structures', 'Build Target Metadata', 'Link targets & ligands'],
      deliverable: 'Protein Analysis Service',
    },
    5: {
      phaseLabel: 'Agents',
      learn: ['Gemini SDK', 'Google ADK', 'Tool Calling', 'Supervisor Orchestration'],
      practice: ['Build Research/Target/Molecule Agents', 'Wire deterministic tools', 'Add failure recovery'],
      deliverable: 'Tool-Calling Multi-Agent Prototype',
    },
    6: {
      phaseLabel: 'Agents',
      learn: ['Metadata Chunking', 'Vector Indexing', 'Hybrid Retrieval', 'Citation Grounding'],
      practice: ['Ingest PubMed & ChEMBL', 'Preserve PMID & evidence types', 'Ground answers in citations'],
      deliverable: 'Traceable Scientific RAG Engine',
    },
    7: {
      phaseLabel: 'Agents',
      learn: ['Agent Evaluation', 'Async Workflows', 'Batch Inference API', 'Candidate Ranking'],
      practice: ['Integrate all agents & models', 'Run batch predictions', 'Generate traceable reports'],
      deliverable: 'End-to-End DrugDiscovery Web App',
    },
    8: {
      phaseLabel: 'Cloud Ops',
      learn: ['Docker', 'Cloud Run & Jobs', 'Least-Privilege IAM', 'Monitoring & CI/CD'],
      practice: ['Deploy to asia-northeast1', 'Wire Cloud Logging & Metrics', 'Version models & demo'],
      deliverable: 'Production Observable AI4S Platform',
    },
  };

  const dict = locale === 'ja' ? jaMap : enMap;
  return EIGHT_WEEK_ROADMAP.map((w) => ({
    ...w,
    ...dict[w.week],
  }));
}

export function getLocalizedWeek1Checklist(locale: Locale) {
  if (locale === 'zh') return WEEK1_CHECKLIST_ITEMS;
  const map: Record<string, { ja: { text: string; category: string }; en: { text: string; category: string } }> = {
    'w1-1': {
      ja: { text: 'Python 3.11・VS Code・Git 開発環境をセットアップ', category: '環境' },
      en: { text: 'Install Python 3.11, VS Code, and Git toolchain', category: 'Setup' },
    },
    'w1-2': {
      ja: { text: '独立した Python Virtual Environment を作成', category: '環境' },
      en: { text: 'Create isolated Python virtual environment', category: 'Setup' },
    },
    'w1-3': {
      ja: { text: 'RDKit・DeepChem・Pandas・Scikit-learn をインストール', category: '依存関係' },
      en: { text: 'Install RDKit, DeepChem, Pandas, and Scikit-learn', category: 'Deps' },
    },
    'w1-4': {
      ja: { text: 'MoleculeNet ESOL データセットを取得・読み込み', category: 'データ' },
      en: { text: 'Download and inspect MoleculeNet ESOL dataset', category: 'Data' },
    },
    'w1-5': {
      ja: { text: 'SMILES → 分子記述子算出関数を実装', category: '科学エンジン' },
      en: { text: 'Implement SMILES → Molecular Descriptors pipeline', category: 'Engine' },
    },
    'w1-6': {
      ja: { text: 'Morgan Fingerprint (Radius=2, 2048-bit) を実装', category: '科学エンジン' },
      en: { text: 'Implement Morgan Fingerprint (Radius=2, 2048-bit)', category: 'Engine' },
    },
    'w1-7': {
      ja: { text: 'Molecule Analysis REST API (/api/molecules/analyze) を構築', category: 'API' },
      en: { text: 'Build Molecule Analysis REST API (/api/molecules/analyze)', category: 'API' },
    },
    'w1-8': {
      ja: { text: 'BigQuery の molecules / predictions / agent_executions スキーマを設計', category: 'データ基盤' },
      en: { text: 'Design BigQuery molecules, predictions & agent_executions schemas', category: 'Data' },
    },
    'w1-9': {
      ja: { text: 'ユニットテスト (不正 SMILES 境界値含む) と README を整備', category: '品質' },
      en: { text: 'Write unit tests (including invalid SMILES) and README', category: 'QA' },
    },
  };
  return WEEK1_CHECKLIST_ITEMS.map((item) => ({
    ...item,
    ...(map[item.id]?.[locale] ?? {}),
  }));
}
