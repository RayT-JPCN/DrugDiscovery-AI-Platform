import type { TargetMechanismProfile } from './targetMechanismEngine';

export type NavigationTab =
  | 'workspace'
  | 'discovery'
  | 'explorer'
  | 'predictions'
  | 'docking'
  | 'report'
  | 'history'
  | 'platform'
  | 'product'
  | 'auth';

export interface MolecularAtom {
  id: number;
  element: string;
  aromatic: boolean;
  charge: number;
  implicitH: number;
  degree: number;
  inRing: boolean;
  x: number;
  y: number;
}

export interface MolecularBond {
  id: number;
  from: number;
  to: number;
  order: 1 | 2 | 3 | 1.5;
  inRing: boolean;
}

export interface MolecularGraph {
  atoms: MolecularAtom[];
  bonds: MolecularBond[];
  ringCount: number;
  aromaticRingCount: number;
}

export interface LipinskiResult {
  passed: boolean;
  violations: number;
  rules: {
    mwOk: boolean;
    logpOk: boolean;
    hbdOk: boolean;
    hbaOk: boolean;
  };
}

export interface MolecularDescriptors {
  inputSmiles: string;
  canonicalSmiles: string;
  formula: string;
  molecularWeight: number;
  logP: number;
  tpsa: number;
  hBondDonors: number;
  hBondAcceptors: number;
  rotatableBonds: number;
  heavyAtomCount: number;
  aromaticAtomCount: number;
  aromaticRingCount: number;
  ringCount: number;
  fractionCsp3: number;
  qedEstimate: number;
  lipinski: LipinskiResult;
  morganOnBits: number[];
  morganBitCount: number;
}

export interface MoleculeAnalysisResult {
  success: true;
  moleculeId: string;
  name?: string;
  descriptors: MolecularDescriptors;
  graph: MolecularGraph;
  analyzedAt: string;
}

export interface MoleculeAnalysisError {
  success: false;
  error: string;
}

export interface EsolPrediction {
  logS: number; // mol/L
  solubilityMgL: number;
  solubilityClass: '高水溶性' | '中等水溶性' | '低水溶性' | '难溶';
  uncertainty: number; // ± log units
  applicabilityDomain: '域内 (高置信)' | '边界 (中置信)' | '域外 (需谨慎)';
  nearestTanimoto: number;
  modelName: string;
  modelVersion: string;
  featureVersion: string;
  splitter: 'scaffold';
}

export interface Tox21Endpoint {
  endpoint: 'NR-AR' | 'NR-AhR' | 'SR-ARE' | 'SR-MMP' | 'hERG' | 'DILI';
  label: string;
  probability: number; // 0..1
  riskLevel: '低风险' | '中等关注' | '高风险警戒';
  alertReason: string;
}

export interface Tox21Prediction {
  overallRiskScore: number; // 0..1
  overallRiskLevel: '低风险' | '中等关注' | '高风险警戒';
  uncertainty: number;
  structuralAlerts: string[];
  endpoints: Tox21Endpoint[];
  modelName: string;
  modelVersion: string;
  splitter: 'scaffold';
}

export interface AdmetProfile {
  giAbsorption: '高吸收' | '低吸收';
  bbbPermeant: boolean;
  cyp3a4Risk: '低' | '中' | '高';
  veberCompliant: boolean;
  oralBioavailabilityScore: number; // 0..1
  radarMetrics: {
    solubility: number; // 0..100
    absorption: number; // 0..100
    bbbBalance: number; // 0..100
    drugLikeness: number; // 0..100
    safety: number; // 0..100
    lipinskiFit: number; // 0..100
  };
}

export interface CandidateEvaluation {
  moleculeId: string;
  name: string;
  smiles: string;
  descriptors: MolecularDescriptors;
  graph: MolecularGraph;
  esol: EsolPrediction;
  tox21: Tox21Prediction;
  admet: AdmetProfile;
  compositeScore: number; // 0..100 mechanism-calibrated translational prioritization
  /** Pure physicochemical / ESOL / Tox21 / QED / Lipinski score prior to target MoA calibration */
  physChemScore?: number;
  /** Target-specific pharmacology & mechanism-of-action fitness profile (e.g., GCK glucose-dependence) */
  mechanismProfile?: TargetMechanismProfile;
  rank: number;
  priorityTier: '优先推进' | '备选优化' | '风险复核';
  evidenceCount: number;
  rationaleSummary: string;
}

export interface ProteinTarget {
  targetId: string;
  symbol: string;
  name: string;
  diseaseArea: string;
  uniprotId: string;
  pdbId: string;
  structureSource: 'RCSB PDB (X-Ray)' | 'RCSB PDB (Cryo-EM)' | 'AlphaFold DB v4';
  resolutionAngstrom: number | null;
  pLddtScore: number;
  sequenceLength: number;
  sequencePreview: string;
  bindingPocketNote: string;
  pathway: string;
}

export interface ResearchDocument {
  documentId: string;
  source: 'PubMed' | 'ChEMBL' | 'UniProt' | 'RCSB PDB';
  pmid: string;
  title: string;
  publicationYear: number;
  targetId: string;
  moleculeIds: string[];
  chunkId: string;
  evidenceType: '实验验证' | '计算研究' | '临床前数据';
  text: string;
  sourceUrl: string;
  keywords: string[];
}

export interface RetrievedDocument extends ResearchDocument {
  relevanceScore: number;
}

export interface AgentExecutionLog {
  executionId: string;
  researchId: string;
  agentName:
    | 'Supervisor Agent'
    | 'vHTS Triage Agent'
    | 'Research Agent'
    | 'Target Agent'
    | 'Molecule Agent'
    | 'Evaluation Agent'
    | 'Report Agent';
  roleZh: string;
  toolName: string;
  executionMode: '编排' | '并行执行' | '依赖执行';
  inputSummary: string;
  outputSummary: string;
  durationMs: number;
  status: '已完成' | '运行中' | '待执行' | '告警';
  timestamp: string;
}

export interface ResearchTaskFlags {
  molecularProperties: boolean;
  esolSolubility: boolean;
  tox21Screening: boolean;
  admetPrediction: boolean;
  literatureReview: boolean;
  candidatePrioritization: boolean;
}

export interface CandidateInputItem {
  id: string;
  name: string;
  smiles: string;
}

export interface ReasoningTraceStep {
  stage: string;
  evidence: string;
  conclusion: string;
  confidencePct: number;
}

export interface RedTeamCritique {
  decisionGate: 'GO' | 'CONDITIONAL_GO' | 'NO_GO';
  counterArguments: string[];
  unresolvedRisks: string[];
  criticalAssayGate: string;
}

export interface GeminiResearchReport {
  generatedByModel: string;
  generatedAt: string;
  reasoningMode?: 'standard' | 'deep';
  executiveSummary: string;
  keyFindings: string[];
  reasoningTrace?: ReasoningTraceStep[];
  redTeamCritique?: RedTeamCritique;
  candidateRationales: {
    moleculeName: string;
    assessment: string;
    caution: string;
  }[];
  uncertaintyAndDomainNote: string;
  recommendedExperiments: string[];
  citedDocumentIds: string[];
  scientificDisclaimer: string;
}

export interface VhtsSyncSummary {
  source: 'builtin' | 'custom';
  targetId: string;
  targetSymbol: string;
  totalInputCount: number;
  validCount: number;
  passedCount: number;
  clusterCount: number;
  syncedCount: number;
  syncMode: 'replace' | 'append';
  durationMs: number;
}

export interface ResearchProjectRun {
  researchId: string;
  target: ProteinTarget;
  tasks: ResearchTaskFlags;
  evaluations: CandidateEvaluation[];
  retrievedDocuments: RetrievedDocument[];
  agentLogs: AgentExecutionLog[];
  createdAt: string;
  aiReport: GeminiResearchReport | null;
  vhtsSummary?: VhtsSyncSummary | null;
}
