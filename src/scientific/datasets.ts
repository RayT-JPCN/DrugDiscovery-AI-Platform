import type { CandidateInputItem, ProteinTarget, ResearchDocument } from './types';

export const PROTEIN_TARGETS: ProteinTarget[] = [
  {
    targetId: 'TARGET-EGFR',
    symbol: 'EGFR',
    name: '表皮生长因子受体酪氨酸激酶 (Epidermal Growth Factor Receptor)',
    diseaseArea: '非小细胞肺癌 (NSCLC) 靶向治疗',
    uniprotId: 'P00533',
    pdbId: '1M17',
    structureSource: 'RCSB PDB (X-Ray)',
    resolutionAngstrom: 2.6,
    pLddtScore: 91.4,
    sequenceLength: 1210,
    sequencePreview: 'MRPSGTAGAALLALLAALCPASRALEEKKVCQGTSNKLTQLGTFEDHFLSLQRMFNNCEVVLGNLEITYVQRNYDLSFLKTIQEVAGYVLIALNTVERIPLENLQIIRGNMYYENSYALAVLSNYDANKTGLKELPMRNLQEILHGAVRFSNNPALCNVESIQWRDIVSSDFLSNMSMDFQNHLGSCQKCDPSCPNGSCWGAGEENCQKLTKIICAQQCSGRCRGKSPSDCCHNQCAAGCTGPRESDCLVCRKFRDEATCKDTCPPLMLYNPTTYQMDVNPEGKYSFGATCVKKCPRNYVVTDHGSCVRACGADSYEMEEDGVRKCKKCEGPCRKVCNGIGIGEFKDSLSINATNIKHFKNCTSISGDLHILPVAFRGDSFTHTPPLDPQELDILKTVKEITGFLLIQAWPENRTDLHAFENLEIIRGRTKQHGQFSLAVVSLNITSLGLRSLKEISDGDVIISGNKNLCYANTINWKKLFGTSGQKTKIISNRGENSCKATGQVCHALCSPEGCWGPEPRDCVSCRNVSRGRECVDKCNLLEGEPREFVENSECIQCHPECLPQAMNITCTGRGPDNCIQCAHYIDGPHCVKTCPAGVMGENNTLVWKYADAGHVCHLCHPNCTYGCTGPGLEGCPTNGPKIPSIATGMVGALLLLLVVALGIGLFMRRRHIVRKRTLRRLLQERELVEPLTPSGEAPNQALLRILKETEFKKIKVLGSGAFGTVYKGLWIPEGEKVKIPVAIKELREATSPKANKEILDEAYVMASVDNPHVCRLLGICLTSTVQLITQLMPFGCLLDYVREHKDNIGSQYLLNWCVQIAKGMNYLEDRRLVHRDLAARNVLVKTPQHVKITDFGLAKLLGAEEKEYHAEGGKVPIKWMALESILHRIYTHQSDVWSYGVTVWELMTFGSKPYDGIPASEISSILEKGERLPQPPICTIDVYMIMVKCWMIDADSRPKFRELIIEFSKMARDPQRYLVIQGDERMHLPSPTDSNFYRALMDEEDMDDVVDADEYLIPQQGFFSSPSTSRTPLLSSLSATSNNSTVACIDRNGLQSCPIKEDSFLQRYSSDPTGALTEDSIDDTFLPVPEYINQSVPKRPAGSVQNPVYHNQPLNPAPSRDPHYQDPHSTAVGNPEYLNTVQPTCVNSTFDSPAHWAQKGSHQISLDNPDYQQDFFPKEAKPNGIFKGSTAENAEYLRVAPQSSEFIGA',
    bindingPocketNote: 'ATP 竞争性结合口袋 (Met793 铰链区氢键，T790M 守门残基与 C797 共价位点)',
    pathway: 'ErbB / MAPK / PI3K-AKT 信号通路',
  },
  {
    targetId: 'TARGET-BRAF',
    symbol: 'BRAF V600E',
    name: '丝氨酸/苏氨酸蛋白激酶 B-Raf (V600E 突变体)',
    diseaseArea: '恶性黑色素瘤与结直肠癌靶向治疗',
    uniprotId: 'P15056',
    pdbId: '3OG7',
    structureSource: 'RCSB PDB (X-Ray)',
    resolutionAngstrom: 2.45,
    pLddtScore: 89.2,
    sequenceLength: 766,
    sequencePreview: 'MAALSGGGGGGAEPGQALFNGDMEPEAGAGAGAAASSAADPAIPEEVWNIKQMIKLTQEHIEALLDKFGGEHNPPSIYLEAYEEYTSKLDALQQREQQLLESLGNGTDFSVSSSASMDTVTSSSSSSLSVLPSSLSVFQNPTDVARSNPKSPQKPIVRVFLPNKQRTVVPARCGVTVRDSLKKALMMRGLIPECCAVYRIQDGEKKPIGWDTDISWLTGEELHVEVLENVPLTTHNFVRKTFFTLAFCDFCRKLLFQGFRCQTCGYKFHQRCSTEVPLMCVNYDQLDLLFVSKFFEHHPIPQEEASLAETALTSGSSPSAPASDSIGPQILTSPSPSKSIPIPQPFRPADEDHRNQFGQRDRSSSAPNVHINTIEPVNIDDLIRDQGFRGDGGSTTGLSATPPASLPGSLTNVKALQKSPGPQRERKSSSSSEDRNRMKTLGRRDSSDDWEIPDGQITVGQRIGSGSFGTVYKGKWHGDVAVKMLNVTAPTPQQLQAFKNEVGVLRKTRHVNILLFMGYSTKPQLAIVTQWCEGSSLYHHLHIIETKFEMIKLIDIARQTAQGMDYLHAKSIIHRDLKSNNIFLHEDLTVKIGDFGLATVKSRWSGSHQFEQLSGSILWMAPEVIRMQDKNPYSFQSDVYAFGIVLYELMTGQLPYSNINNRDQIIFMVGRGYLSPDLSKVRSNCPKAMKRLMAECLKKKRDERPLFPQILASIELLARSLPKIHRSASEPSLNRAGFQTEDFSLYACASPKTPIQAGGYGAFPVH',
    bindingPocketNote: 'DFG-in / αC-helix-out 变构激酶口袋 (Cys532 铰链区与疏水后袋)',
    pathway: 'RAS-RAF-MEK-ERK 增殖信号通路',
  },
  {
    targetId: 'TARGET-KRAS',
    symbol: 'KRAS G12C',
    name: 'GTP 酶 KRAS (G12C 共价开关口袋)',
    diseaseArea: 'KRAS 突变实体瘤小分子抑制',
    uniprotId: 'P01116',
    pdbId: '6OIM',
    structureSource: 'RCSB PDB (X-Ray)',
    resolutionAngstrom: 1.65,
    pLddtScore: 94.8,
    sequenceLength: 189,
    sequencePreview: 'MTEYKLVVVGACGVGKSALTIQLIQNHFVDEYDPTIEDSYRKQVVIDGETCLLDILDTAGQEEYSAMRDQYMRTGEGFLCVFAINNTKSFEDIHHYREQIKRVKDSEDVPMVLVGNKCDLPSRTVDTKQAQDLARSYGIPFIETSAKTRQGVDDAFYTLVREIRKHKEKMSKDGKKKKKKSKTKCVIM',
    bindingPocketNote: 'Switch-II 诱导型疏水口袋 (GDP 锁定态，Cys12 共价结合位点)',
    pathway: 'GTPase / MAPK 细胞周期调控通路',
  },
  {
    targetId: 'TARGET-MPRO',
    symbol: 'SARS-CoV-2 Mpro',
    name: '新冠病毒主蛋白酶 3CLpro (Main Protease)',
    diseaseArea: '广谱抗冠状病毒小分子研发',
    uniprotId: 'P0DTD1',
    pdbId: '6LU7',
    structureSource: 'RCSB PDB (X-Ray)',
    resolutionAngstrom: 2.16,
    pLddtScore: 95.6,
    sequenceLength: 306,
    sequencePreview: 'SGFRKMAFPSGKVEGCMVQVTCGTTTLNGLWLDDVVYCPRHVICTSEDMLNPNYEDLLIRKSNHNFLVQAGNVQLRVIGHSMQNCVLKLKVDTANPKTPKYKFVRIQPGQTFSVLACYNGSPSGVYQCAMRPNFTIKGSFLNGSCGSVGFNIDYDCVSFCYMHHMELPTGVHAGTDLEGNFYGPFVDRQTAQAAGTDTTITVNVLAWLYAAVINGDRWFLNRFTTTLNDFNLVAMKYNYEPLTQDHVDILGPLSAQTGIAVLDMCASLKELLQNGMNGRTILGSALLEDEFTPFDVVRQCSGVTFQ',
    bindingPocketNote: 'S1/S2/S4 底物结合亚位点 (His41–Cys145 催化二联体)',
    pathway: '病毒多聚蛋白水解复制周期',
  },
];

export const DEFAULT_CANDIDATES_BY_TARGET: Record<string, CandidateInputItem[]> = {
  'TARGET-EGFR': [
    {
      id: 'MOL-ERLO',
      name: 'Erlotinib (厄洛替尼)',
      smiles: 'COCCOc1cc2ncnc(Nc3cccc(C#C)c3)c2cc1OCCOC',
    },
    {
      id: 'MOL-GEFI',
      name: 'Gefitinib (吉非替尼)',
      smiles: 'COc1cc2ncnc(Nc3ccc(F)c(Cl)c3)c2cc1OCCCN1CCOCC1',
    },
    {
      id: 'MOL-OSIM',
      name: 'Osimertinib (奥希替尼)',
      smiles: 'COc1cc(N(C)CCN(C)C)c(NC(=O)C=C)cc1Nc2nccc(n2)c3cn(C)c4ccccc34',
    },
    {
      id: 'MOL-LAPA',
      name: 'Afatinib Analog (喹唑啉衍生物)',
      smiles: 'CN(C)CC=CC(=O)Nc1cc2c(Nc3ccc(F)c(Cl)c3)ncnc2cc1OC',
    },
  ],
  'TARGET-BRAF': [
    {
      id: 'MOL-VEMU',
      name: 'Vemurafenib Core (威罗非尼核心)',
      smiles: 'CCCS(=O)(=O)Nc1ccc(F)c(C(=O)c2c[nH]c3ncc(cc23)c4ccc(Cl)cc4)c1F',
    },
    {
      id: 'MOL-SORA',
      name: 'Sorafenib (索拉非尼)',
      smiles: 'CNC(=O)c1cc(Oc2ccc(NC(=O)Nc3ccc(Cl)c(C(F)(F)F)c3)cc2)ccn1',
    },
    {
      id: 'MOL-ENCO',
      name: 'Pyrimidine BRAF Lead (嘧啶先导物)',
      smiles: 'CC(C)c1nc(Nc2cccc(NS(=O)(=O)C)c2)ncc1c3ccc(F)cc3',
    },
  ],
  'TARGET-KRAS': [
    {
      id: 'MOL-SOTO',
      name: 'Sotorasib Core (索托拉西布骨架)',
      smiles: 'C=CC(=O)N1CCN(C)CC1c2nc(c3c(F)cccc3O)c4cc(F)c(Cl)cc4n2',
    },
    {
      id: 'MOL-ADAG',
      name: 'Switch-II Covalent Lead (共价候选物)',
      smiles: 'C=CC(=O)N1CCN(CC1)c2ncnc3c2ccc(c3)c4cccc(O)c4',
    },
    {
      id: 'MOL-KRAS3',
      name: 'Non-Covalent Quinazoline (非共价候选物)',
      smiles: 'COc1cc2ncnc(N3CCN(C)CC3)c2cc1c4ccc(F)cc4',
    },
  ],
  'TARGET-MPRO': [
    {
      id: 'MOL-NIRM',
      name: 'Nirmatrelvir Core (奈玛特韦核心)',
      smiles: 'CC(C)(C)C(NC(=O)C(F)(F)F)C(=O)N1CC2(CC1C(=O)NC(CC3CCNC3=O)C#N)C2(C)C',
    },
    {
      id: 'MOL-ENSI',
      name: 'Non-Covalent Triazine (非共价三嗪候选)',
      smiles: 'Cc1cc(F)c(F)cc1Cn2c(=O)n(Cc3ccc(Cl)cc3)c(=O)n(C)c2=O',
    },
    {
      id: 'MOL-BAIC',
      name: 'Baicalein (黄芩素天然产物)',
      smiles: 'O=c1cc(oc2cc(O)c(O)c(O)c12)c3ccccc3',
    },
  ],
};

export const MOLECULE_PRESETS: { name: string; category: string; smiles: string }[] = [
  {
    name: 'Aspirin (阿司匹林)',
    category: 'ESOL 基准对照',
    smiles: 'CC(=O)OC1=CC=CC=C1C(=O)O',
  },
  {
    name: 'Erlotinib (厄洛替尼)',
    category: 'EGFR 激酶抑制剂',
    smiles: 'COCCOc1cc2ncnc(Nc3cccc(C#C)c3)c2cc1OCCOC',
  },
  {
    name: 'Gefitinib (吉非替尼)',
    category: 'EGFR 激酶抑制剂',
    smiles: 'COc1cc2ncnc(Nc3ccc(F)c(Cl)c3)c2cc1OCCCN1CCOCC1',
  },
  {
    name: 'Osimertinib (奥希替尼)',
    category: '第三代 EGFR 共价抑制剂',
    smiles: 'COc1cc(N(C)CCN(C)C)c(NC(=O)C=C)cc1Nc2nccc(n2)c3cn(C)c4ccccc34',
  },
  {
    name: 'Caffeine (咖啡因)',
    category: '高水溶性中枢对照',
    smiles: 'CN1C=NC2=C1C(=O)N(C(=O)N2C)C',
  },
  {
    name: 'Ibuprofen (布洛芬)',
    category: '经典口服小分子',
    smiles: 'CC(C)CC1=CC=C(C=C1)C(C)C(=O)O',
  },
  {
    name: 'Sorafenib (索拉非尼)',
    category: '多靶点 RAF 抑制剂',
    smiles: 'CNC(=O)c1cc(Oc2ccc(NC(=O)Nc3ccc(Cl)c(C(F)(F)F)c3)cc2)ccn1',
  },
  {
    name: 'Acetaminophen (对乙酰氨基酚)',
    category: '基础解热镇痛基准',
    smiles: 'CC(=O)NC1=CC=C(O)C=C1',
  },
];

export const SCIENTIFIC_RAG_CORPUS: ResearchDocument[] = [
  {
    documentId: 'DOC-PM-001',
    source: 'PubMed',
    pmid: '12196540',
    title: 'Structure of the Epidermal Growth Factor Receptor Kinase Domain Alone and in Complex with a 4-Anilinoquinazoline Inhibitor (Erlotinib)',
    publicationYear: 2002,
    targetId: 'TARGET-EGFR',
    moleculeIds: ['MOL-ERLO'],
    chunkId: 'chunk_001',
    evidenceType: '实验验证',
    text: 'X-ray 晶体学结构 (PDB: 1M17, 2.6 Å) 证实 4-苯胺基喹唑啉母核通过 N1 原子与 EGFR 铰链区 Met793 主链形成关键氢键，其乙氧基甲氧基侧链伸向溶剂暴露区，对水溶性与药代动力学性质具有显著调控作用。',
    sourceUrl: 'https://pubmed.ncbi.nlm.nih.gov/12196540/',
    keywords: ['EGFR', 'Erlotinib', '1M17', 'quinazoline', 'Met793', '水溶性', '厄洛替尼'],
  },
  {
    documentId: 'DOC-PM-002',
    source: 'PubMed',
    pmid: '24893891',
    title: 'AZD9291 (Osimertinib), an Irreversible EGFR TKI, Overcomes T790M-Mediated Resistance in EGFR-Mutant Lung Cancer',
    publicationYear: 2014,
    targetId: 'TARGET-EGFR',
    moleculeIds: ['MOL-OSIM'],
    chunkId: 'chunk_004',
    evidenceType: '临床前数据',
    text: '第三代不可逆抑制剂奥希替尼采用嘧啶核心与丙烯酰胺 Michael 受体共价靶向 EGFR Cys797 残基，对 T790M 耐药突变体保持纳摩尔级选择性；但丙烯酰胺反应性弹头需在临床前系统评估脱靶氧化应激 (SR-ARE) 与代谢稳定性。',
    sourceUrl: 'https://pubmed.ncbi.nlm.nih.gov/24893891/',
    keywords: ['EGFR', 'Osimertinib', 'T790M', 'Cys797', '奥希替尼', 'Michael受体', '毒性'],
  },
  {
    documentId: 'DOC-CH-003',
    source: 'ChEMBL',
    pmid: 'CHEMBL939',
    title: 'ChEMBL Bioactivity Summary for Gefitinib and 4-Anilinoquinazoline Series against Human EGFR (CHEMBL203)',
    publicationYear: 2024,
    targetId: 'TARGET-EGFR',
    moleculeIds: ['MOL-GEFI', 'MOL-LAPA'],
    chunkId: 'chunk_002',
    evidenceType: '实验验证',
    text: '在 CHEMBL203 激酶抑制测试集中，吉非替尼对野生型及 L858R EGFR 展现高体外活性 (IC50 约 2-33 nM)；吗啉丙氧基侧链改善了细胞通透性，但 LogP 接近 4.0，伴随一定程度的 CYP3A4 代谢依赖及轻中度肝酶升高风险。',
    sourceUrl: 'https://www.ebi.ac.uk/chembl/',
    keywords: ['EGFR', 'Gefitinib', '吉非替尼', 'ChEMBL', 'CYP3A4', 'ADMET', 'Afatinib'],
  },
  {
    documentId: 'DOC-PM-004',
    source: 'PubMed',
    pmid: '20811368',
    title: 'Clinical Efficacy of a RAF Inhibitor Needs Broad Target Blockade in BRAF-Mutant Melanoma (Vemurafenib / PDB 3OG7)',
    publicationYear: 2010,
    targetId: 'TARGET-BRAF',
    moleculeIds: ['MOL-VEMU', 'MOL-SORA'],
    chunkId: 'chunk_001',
    evidenceType: '实验验证',
    text: 'BRAF V600E 晶体结构 (PDB: 3OG7) 显示磺酰胺基团可精准占据 αC-helix 移动形成的疏水亚口袋，高氟/氯代芳环提升了靶点亲和力，但同时导致 ESOL 水溶性显著下降，需要无定形固体分散体等制剂手段优化生物利用度。',
    sourceUrl: 'https://pubmed.ncbi.nlm.nih.gov/20811368/',
    keywords: ['BRAF', 'Vemurafenib', 'Sorafenib', '3OG7', '水溶性', '索拉非尼'],
  },
  {
    documentId: 'DOC-PM-005',
    source: 'PubMed',
    pmid: '31658955',
    title: 'The Clinical KRAS(G12C) Inhibitor AMG 510 (Sotorasib) Drives Anti-Tumour Immunity',
    publicationYear: 2019,
    targetId: 'TARGET-KRAS',
    moleculeIds: ['MOL-SOTO', 'MOL-ADAG'],
    chunkId: 'chunk_003',
    evidenceType: '实验验证',
    text: 'AMG 510 (PDB: 6OIM) 通过丙烯酰胺共价结合 Cys12 并利用隐匿的 His95 沟槽显著提高 KRAS G12C 结合效率；候选分子筛选需重点权衡共价弹头反应性与非特异性蛋白修饰 (Tox21 SR-ARE) 之间的安全窗。',
    sourceUrl: 'https://pubmed.ncbi.nlm.nih.gov/31658955/',
    keywords: ['KRAS', 'Sotorasib', '6OIM', 'Cys12', 'Switch-II', '共价'],
  },
  {
    documentId: 'DOC-PM-006',
    source: 'PubMed',
    pmid: '34726479',
    title: 'An Oral SARS-CoV-2 Mpro Inhibitor Clinical Candidate (Nirmatrelvir) for the Treatment of COVID-19',
    publicationYear: 2021,
    targetId: 'TARGET-MPRO',
    moleculeIds: ['MOL-NIRM', 'MOL-ENSI', 'MOL-BAIC'],
    chunkId: 'chunk_002',
    evidenceType: '实验验证',
    text: '奈玛特韦利用腈基可逆共价弹头与 SARS-CoV-2 Mpro 催化半胱氨酸 Cys145 结合，并通过吡咯烷酮模拟 P1 谷氨酰胺；减少氢键供体数量显著改善了大鼠与猴口服生物利用度 (TPSA 与 Veber 规则优化)。',
    sourceUrl: 'https://pubmed.ncbi.nlm.nih.gov/34726479/',
    keywords: ['Mpro', 'SARS-CoV-2', 'Nirmatrelvir', '6LU7', 'Cys145', '口服生物利用度'],
  },
  {
    documentId: 'DOC-PM-007',
    source: 'PubMed',
    pmid: '15154768',
    title: 'ESOL: Estimating Aqueous Solubility Directly from Molecular Structure (Delaney Benchmark)',
    publicationYear: 2004,
    targetId: 'GENERAL',
    moleculeIds: [],
    chunkId: 'chunk_001',
    evidenceType: '计算研究',
    text: 'Delaney ESOL 基准表明，仅凭 cLogP、分子量、可旋转键数与芳香原子比例即可构建高解释性水溶性回归基线；在 DeepChem MoleculeNet 中采用 Scaffold Split 可防止相似骨架泄露至测试集，更真实地反映未知化学空间泛化误差。',
    sourceUrl: 'https://pubmed.ncbi.nlm.nih.gov/15154768/',
    keywords: ['ESOL', 'Solubility', 'Scaffold Split', 'MoleculeNet', '水溶性', 'DeepChem'],
  },
  {
    documentId: 'DOC-UN-008',
    source: 'UniProt',
    pmid: '29258852',
    title: 'MoleculeNet: A Benchmark for Molecular Machine Learning (ESOL, Tox21, BBBP Scaffold Evaluation)',
    publicationYear: 2018,
    targetId: 'GENERAL',
    moleculeIds: [],
    chunkId: 'chunk_005',
    evidenceType: '计算研究',
    text: 'MoleculeNet 基准指出，在 Tox21 多任务毒性分类与 ESOL 水溶性回归中，图神经网络 (GraphConv/MPNN) 与 Morgan 指纹随机森林需同时报告模型不确定性与适用域 (Applicability Domain)，计算预测不可直接替代体外毒理与药效实验。',
    sourceUrl: 'https://pubmed.ncbi.nlm.nih.gov/29258852/',
    keywords: ['Tox21', 'GNN', 'GraphConv', 'Applicability Domain', '不确定性', 'Scaffold Split'],
  },
];

export const MODEL_REGISTRY_BENCHMARKS = [
  {
    modelName: 'ESOL-RandomForest-Delaney',
    version: 'v1.4.2-scaffold',
    task: '水溶性回归 (LogS)',
    dataset: 'MoleculeNet ESOL (1,128 分子)',
    split: 'Scaffold Split',
    primaryMetricLabel: 'RMSE',
    primaryMetricValue: '0.58 logS',
    secondaryMetric: 'MAE 0.44 · R² 0.85',
    featurizer: 'ECFP4 (2048-bit) + Descriptors',
  },
  {
    modelName: 'Tox21-GraphConv-GNN',
    version: 'v2.1.0-scaffold',
    task: '多端点毒性分类 (6 通路)',
    dataset: 'MoleculeNet Tox21 (7,831 分子)',
    split: 'Scaffold Split',
    primaryMetricLabel: 'ROC-AUC',
    primaryMetricValue: '0.842',
    secondaryMetric: 'PR-AUC 0.49 · F1 0.56',
    featurizer: 'Molecular Graph + Structural Alerts',
  },
  {
    modelName: 'ADMET-BOILED-Egg-Profiler',
    version: 'v1.2.0',
    task: '吸收、入脑与类药性评估',
    dataset: 'ChEMBL Oral Drug Reference',
    split: 'External Validation',
    primaryMetricLabel: 'Accuracy',
    primaryMetricValue: '88.4%',
    secondaryMetric: 'Lipinski Ro5 · Veber · QED',
    featurizer: 'TPSA + Wildman-Crippen LogP',
  },
];

export interface GcpArchitectureLayer {
  id: string;
  layerNumber: string;
  title: string;
  subtitle: string;
  services: { name: string; responsibility: string; tier: '开发阶段' | '生产扩展' }[];
  cliSnippet: string;
  designPrinciple: string;
}

export const GCP_ARCHITECTURE_LAYERS: GcpArchitectureLayer[] = [
  {
    id: 'layer-1',
    layerNumber: '01',
    title: 'User Interface & API Gateway',
    subtitle: 'Web Dashboard · REST API · Identity & Least-Privilege Access',
    services: [
      { name: 'Cloud Run (drug-agent-api)', responsibility: '托管前端 Dashboard 与 Agent API 服务，按请求弹性缩容至 0', tier: '开发阶段' },
      { name: 'Cloud Run (molecule-api)', responsibility: '独立部署轻量级 RDKit 分子解析与描述符计算微服务', tier: '开发阶段' },
      { name: 'API Gateway / Identity Platform', responsibility: '统一鉴权、配额限制与请求路由，禁止匿名访问生产接口', tier: '生产扩展' },
    ],
    cliSnippet: `gcloud run deploy drug-agent-api \\
  --source . --region asia-northeast1 \\
  --service-account drug-agent-sa@drug-discovery-ai-prod.iam.gserviceaccount.com \\
  --memory 2Gi --cpu 2 --min 0 --max 5 --no-allow-unauthenticated`,
    designPrinciple: '前端与 Agent API 轻量无状态部署，与重度 GPU 科学计算任务严格解耦。',
  },
  {
    id: 'layer-2',
    layerNumber: '02',
    title: 'Scientific Agent Orchestration',
    subtitle: 'Gemini + Google ADK · Supervisor + Specialized Agents · Scientific RAG',
    services: [
      { name: 'Gemini on Vertex AI / GenAI SDK', responsibility: '科研任务拆解、工具路由、预测局限性解释与证据综合报告', tier: '开发阶段' },
      { name: 'Google ADK Multi-Agent', responsibility: 'Supervisor 编排 Research / Target / Molecule / Evaluation / Report Agent', tier: '开发阶段' },
      { name: 'Scientific RAG Engine', responsibility: '混合检索 PubMed / ChEMBL / UniProt 元数据块并强制保留 PMID 引用链', tier: '开发阶段' },
    ],
    cliSnippet: `# Agent 与科学计算引擎解耦原则：
# Gemini 负责任务理解、工具调度与结果解释；
# 所有分子描述符、ESOL/Tox21 预测由确定性科学计算服务执行。`,
    designPrinciple: '先单 Agent 稳定调用工具，再演进为并行（文献/靶点/特征）+ 依赖（结构→评估→报告）多 Agent 编排。',
  },
  {
    id: 'layer-3',
    layerNumber: '03',
    title: 'Scientific Data Platform',
    subtitle: 'BigQuery Warehouse · Cloud Storage Data Lake · Vector Search',
    services: [
      { name: 'BigQuery (molecular_data)', responsibility: '结构化存储 molecules、proteins、predictions、research_documents 与 agent_executions', tier: '开发阶段' },
      { name: 'Cloud Storage (gs://drug-discovery-ai-data)', responsibility: '归档原始数据集 (ESOL/Tox21)、模型权重、PDB 结构文件与导出报告', tier: '开发阶段' },
      { name: 'BigQuery / Vertex AI Vector Search', responsibility: '第一阶段使用 BigQuery Vector Search 降低运维成本，后期无缝扩展 Vertex AI', tier: '生产扩展' },
    ],
    cliSnippet: `gcloud storage buckets create gs://drug-discovery-ai-data \\
  --location=asia-northeast1 --uniform-bucket-level-access
bq --location=asia-northeast1 mk --dataset drug-discovery-ai-prod:molecular_data`,
    designPrinciple: '每一次模型预测强制绑定 model_version、feature_version、dataset_split 与 research_id，确保科研可复现。',
  },
  {
    id: 'layer-4',
    layerNumber: '04',
    title: 'Compute & MLOps Infrastructure',
    subtitle: 'Cloud Run Jobs · Vertex AI Pipelines · GKE GPU Inference',
    services: [
      { name: 'Cloud Run Jobs', responsibility: '异步执行批量分子性质预测 (molecule-batch-job) 与 PubMed 文献导入', tier: '开发阶段' },
      { name: 'Pub/Sub + Async Worker', responsibility: '避免长耗时计算阻塞 HTTP 请求，通过 Job ID 轮询或回调状态', tier: '开发阶段' },
      { name: 'Vertex AI / GKE GPU', responsibility: '按需拉起 GNN 训练、ESM 嵌入或大规模分子对接 (AutoDock Vina)', tier: '生产扩展' },
    ],
    cliSnippet: `# 成本控制策略：开发阶段优先 CPU 训练 Random Forest 与小型 GNN，
# 不常驻昂贵 GPU 集群，使用 Workload Identity Federation 完成 CI/CD。`,
    designPrinciple: '遵循先 Serverless、再按需扩展 GKE 的演进路径，精细控制云资源成本。',
  },
  {
    id: 'layer-5',
    layerNumber: '05',
    title: 'Governance, Evaluation & AI SRE Observability',
    subtitle: 'Cloud Logging · Monitoring · Audit Logs · Applicability Domain Drift',
    services: [
      { name: 'Cloud Logging & Trace', responsibility: '记录每次 Agent Tool Calling 参数、耗时、Token 消耗与异常堆栈', tier: '开发阶段' },
      { name: 'Cloud Monitoring', responsibility: '监控预测延迟、任务失败率、模型版本分布漂移与适用域覆盖率', tier: '开发阶段' },
      { name: 'Secret Manager & IAM', responsibility: '最小权限服务账号，API 凭证与模型密钥集中托管，零硬编码', tier: '开发阶段' },
    ],
    cliSnippet: `gcloud services enable run.googleapis.com aiplatform.googleapis.com \\
  bigquery.googleapis.com storage.googleapis.com \\
  secretmanager.googleapis.com logging.googleapis.com monitoring.googleapis.com`,
    designPrinciple: '可观测性覆盖 Infrastructure、AI Model、Agent 与 Scientific Quality 四大维度，绝不绕过科学验证。',
  },
];

export interface RoadmapWeek {
  week: number;
  phase: '基础' | '模型' | 'Agent' | '云端部署';
  title: string;
  learn: string[];
  practice: string[];
  deliverable: string;
  resource: string;
}

export const EIGHT_WEEK_ROADMAP: RoadmapWeek[] = [
  {
    week: 1,
    phase: '基础',
    title: 'Scientific Data Foundation',
    learn: ['Python 科学计算', 'RDKit', 'SMILES 语法', 'BigQuery 数据建模'],
    practice: ['导入 ESOL 数据集', '解析分子结构与描述符', '计算 Morgan Fingerprint', '设计 molecules 表'],
    deliverable: '分子数据处理服务 (Molecular Analysis REST API)',
    resource: 'RDKit Getting Started',
  },
  {
    week: 2,
    phase: '模型',
    title: 'Molecular ML (ESOL)',
    learn: ['Scikit-learn', 'Random Forest', 'ECFP 指纹', 'Scaffold Split 评估'],
    practice: ['训练 ESOL 水溶性预测模型', '计算 RMSE / MAE / R²', '评估适用域与不确定性'],
    deliverable: '首个 Scientific ML 推理服务与基准评估报告',
    resource: 'DeepChem Molecular ML Tutorials',
  },
  {
    week: 3,
    phase: '模型',
    title: 'Deep Learning / GNN (Tox21)',
    learn: ['PyTorch', 'GraphConv / GAT', 'Message Passing', 'Tox21 多任务分类'],
    practice: ['构建分子图神经网络', '完成毒性分类与 ROC-AUC / PR-AUC 对比', '分析骨架泛化能力'],
    deliverable: 'GNN 毒性分类预测微服务',
    resource: 'DeepChem Graph Tutorials',
  },
  {
    week: 4,
    phase: '模型',
    title: 'Protein & Drug Knowledge',
    learn: ['UniProt API', 'RCSB PDB', 'AlphaFold DB', 'ESM 蛋白质嵌入'],
    practice: ['查询靶点序列与晶体/预测结构', '构建 Target Metadata 表', '关联靶点与候选分子'],
    deliverable: 'Protein Analysis Service',
    resource: 'AlphaFold DB · ESM GitHub',
  },
  {
    week: 5,
    phase: 'Agent',
    title: 'Scientific Multi-Agent (ADK)',
    learn: ['Gemini SDK', 'Google ADK', 'Function / Tool Calling', 'Supervisor 编排'],
    practice: ['实现 Research / Target / Molecule Agent', '接入确定性科学计算 API', '添加失败恢复与追踪'],
    deliverable: '可执行科学工具调用的多 Agent 原型',
    resource: 'Google ADK Documentation',
  },
  {
    week: 6,
    phase: 'Agent',
    title: 'Scientific RAG Knowledge Base',
    learn: ['文献分块与元数据', 'Embedding 向量索引', 'Hybrid Retrieval', 'Citation Grounding'],
    practice: ['导入 PubMed / ChEMBL 文献', '保留 PMID 与实验/计算标签', '实现基于证据的问答与引用校验'],
    deliverable: '可溯源 Scientific RAG 检索服务',
    resource: 'Google Cloud RAG Architecture',
  },
  {
    week: 7,
    phase: 'Agent',
    title: 'End-to-End Research Workflow',
    learn: ['Agent Evaluation', '异步任务编排', 'Batch 推理 API', '候选优先级排序'],
    practice: ['整合全部 Agent 与模型服务', '批量分子预测与不确定性聚合', '自动生成可追踪科研报告'],
    deliverable: '端到端 DrugDiscovery AI Web 应用',
    resource: 'Vertex AI Generative AI',
  },
  {
    week: 8,
    phase: '云端部署',
    title: 'GCP Production Deployment & SRE',
    learn: ['Docker 容器化', 'Cloud Run / Jobs', 'IAM 最小权限', 'Monitoring & CI/CD'],
    practice: ['部署至 asia-northeast1', '接入 Cloud Logging 与指标看板', '配置模型版本与端到端演示'],
    deliverable: '可访问、可演示、可监控的企业级 AI4S 平台',
    resource: 'Cloud Run Documentation',
  },
];

export const WEEK1_CHECKLIST_ITEMS: { id: string; text: string; category: string }[] = [
  { id: 'w1-1', text: '安装 Python 3.11、VS Code、Git 开发环境', category: '环境' },
  { id: 'w1-2', text: '创建独立的 Python Virtual Environment', category: '环境' },
  { id: 'w1-3', text: '安装 RDKit、DeepChem、Pandas、Scikit-learn', category: '依赖' },
  { id: 'w1-4', text: '下载并读取 MoleculeNet ESOL 数据集', category: '数据' },
  { id: 'w1-5', text: '实现 SMILES → Molecular Descriptors 计算函数', category: '科学引擎' },
  { id: 'w1-6', text: '实现 Morgan Fingerprint (Radius=2, 2048-bit)', category: '科学引擎' },
  { id: 'w1-7', text: '建立 Molecule Analysis REST API (/api/molecules/analyze)', category: 'API' },
  { id: 'w1-8', text: '设计 BigQuery molecules / predictions / agent_executions 表结构', category: '数据平台' },
  { id: 'w1-9', text: '编写 Unit Tests (含无效 SMILES 边界测试) 与 README', category: '质量' },
];
