import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CANDIDATES_BY_TARGET, PROTEIN_TARGETS, SCIENTIFIC_RAG_CORPUS } from './datasets';
import { evaluateAndRankCandidates } from './predictions';
import {
  analyzeMultiLigandCoPose,
  buildElnLedgerCsv,
  buildPortfolioComparisonCsv,
  buildPortfolioHeadToHeadMatrix,
  BUILTIN_TPP_PROFILES,
  convertElnBatchToWetLabMeasurement,
  createElnBatchFromEvaluation,
  evaluateCandidatesUnderTppProfile,
  evaluateElnAssayStatus,
  evaluateElnQcStatus,
  type TppRuleProfile,
} from './v130PortfolioElnEngine';
import type { SavedResearchRun } from './historyService';
import type { ResearchProjectRun } from './types';

const gckTarget = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-GCK') ?? PROTEIN_TARGETS[0];
const gckCandidates = DEFAULT_CANDIDATES_BY_TARGET[gckTarget.targetId] ?? [];
const gckEvaluations = evaluateAndRankCandidates(gckCandidates, gckTarget, SCIENTIFIC_RAG_CORPUS).evaluations;

describe('v1.30.0 Multi-Ligand 3D Co-Pose & Pharmacophore Alignment Engine', () => {
  it('overlays primary + up to 2 peer ligands inside the same pocket with pharmacophore metrics', () => {
    assert.ok(gckEvaluations.length >= 3, 'GCK dataset should have >=3 candidates');
    const report = analyzeMultiLigandCoPose(
      gckEvaluations[0],
      [gckEvaluations[1], gckEvaluations[2], gckEvaluations[3]].filter(Boolean),
      gckTarget
    );

    assert.equal(report.ligands.length, 3, 'Should cap at primary + 2 overlays (3 total)');
    assert.equal(report.ligands[0].role, 'PRIMARY');
    assert.equal(report.ligands[1].role, 'OVERLAY_1');
    assert.equal(report.ligands[2].role, 'OVERLAY_2');
    assert.equal(report.ligands[0].deltaDeltaGKcal, 0);
    assert.ok(report.ligands[1].overlayMetrics !== null);
    assert.ok(report.meanPharmacophoreOverlapPct >= 0 && report.meanPharmacophoreOverlapPct <= 100);
    assert.ok(report.consensusResidues.length >= 1);
  });

  it('handles single-ligand view gracefully when no overlays are chosen', () => {
    const report = analyzeMultiLigandCoPose(gckEvaluations[0], [], gckTarget);
    assert.equal(report.ligands.length, 1);
    assert.equal(report.meanPharmacophoreOverlapPct, 100);
    assert.ok(report.summaryZh.includes('单配体'));
  });
});

describe('v1.30.0 Multi-Target Portfolio Head-to-Head Matrix Engine', () => {
  it('combines live run, saved runs, and fallback benchmarks into a ranked matrix + safe CSV', () => {
    const liveRun: ResearchProjectRun = {
      researchId: 'RUN-GCK-LIVE',
      target: gckTarget,
      tasks: {
        molecularProperties: true,
        esolSolubility: true,
        tox21Screening: true,
        admetPrediction: true,
        literatureReview: true,
        candidatePrioritization: true,
      },
      evaluations: gckEvaluations,
      retrievedDocuments: [],
      agentLogs: [],
      createdAt: '2026-12-20T00:00:00.000Z',
      aiReport: null,
    };

    const savedRun: SavedResearchRun = {
      id: 'SAVED-PPARG-1',
      researchId: 'RUN-PPARG-1',
      ownerId: 'u1',
      source: 'local',
      targetId: 'TARGET-PPARG',
      targetSymbol: 'PPARG',
      targetName: 'PPAR-gamma',
      researchGoal: '=HYPERLINK("bad") T2DM partial agonist',
      locale: 'zh',
      candidateCount: 4,
      topCandidateName: 'INT131',
      topCandidateScore: 81.2,
      meanLogS: -4.2,
      meanToxRisk: 0.22,
      bestDockingKcal: -9.3,
      candidates: [],
      evaluationSummaries: [],
      retrievedDocIds: [],
      hasAiReport: false,
      status: 'active',
      governanceDecision: 'GO',
      createdAtIso: '2026-12-19T00:00:00.000Z',
      updatedAtIso: '2026-12-19T00:00:00.000Z',
    };

    const matrix = buildPortfolioHeadToHeadMatrix([savedRun], liveRun);
    assert.ok(matrix.length >= 3);
    assert.ok(matrix[0].portfolioPriorityScore >= matrix[1].portfolioPriorityScore);
    assert.ok(matrix.some((r) => r.sourceLabel === 'LIVE'));
    assert.ok(matrix.some((r) => r.sourceLabel === 'SAVED'));

    const csv = buildPortfolioComparisonCsv(matrix);
    assert.ok(csv.includes('ProgramID'));
    assert.ok(csv.includes(`"'=HYPERLINK`), 'Should guard spreadsheet formula injection');
  });
});

describe('v1.30.0 Custom TPP & Corporate Rule Engine', () => {
  it('flags stricter rule violations when switching from Oral FIC to CNS BIC or custom ultra-strict profile', () => {
    const oralProfile = BUILTIN_TPP_PROFILES.find((p) => p.id === 'ORAL_FIC_V1')!;
    const cnsProfile = BUILTIN_TPP_PROFILES.find((p) => p.id === 'CNS_BIC_V1')!;
    const customStrict: TppRuleProfile = {
      ...cnsProfile,
      id: 'CUSTOM_ULTRA_STRICT',
      nameZh: '内部超严格标准',
      nameEn: 'Internal Ultra-Strict',
      version: 'CUSTOM-2.0',
      isBuiltin: false,
      thresholds: {
        maxMw: 300,
        maxLogP: 2.5,
        minLogS: -2.0,
        maxTpsa: 60,
        maxToxPct: 10,
        maxSaScore: 2.5,
        maxLipinskiViolations: 0,
      },
    };

    const oralResult = evaluateCandidatesUnderTppProfile(gckEvaluations, oralProfile);
    const strictResult = evaluateCandidatesUnderTppProfile(gckEvaluations, customStrict);

    assert.equal(oralResult.orderedCandidates.length, gckEvaluations.length);
    assert.ok(strictResult.failCount >= oralResult.failCount);
    assert.ok(strictResult.topViolationLabel !== null);
    assert.ok(strictResult.orderedCandidates.every((c) => c.customMpoScore >= 5 && c.customMpoScore <= 99));
  });
});

describe('v1.30.0 Structured ELN Experiment Ledger & Wet-Lab Closure Engine', () => {
  it('creates an ELN batch, evaluates Tier-1 assay gates & Z-prime QC, and converts to WetLabMeasurement + CSV', () => {
    const batch = createElnBatchFromEvaluation(gckEvaluations[0], gckTarget, []);
    assert.ok(batch.batchId.startsWith('WC-'));
    assert.ok(batch.batchId.includes('-GCK-B01'));
    assert.equal(batch.assays.length, 4);
    assert.equal(evaluateElnQcStatus(null), 'PENDING');
    assert.equal(evaluateElnQcStatus(0.42), 'QC_FAIL');
    assert.equal(evaluateElnQcStatus(0.74), 'QC_PASS');

    assert.equal(evaluateElnAssayStatus('ic50_nM', '42'), 'PASS');
    assert.equal(evaluateElnAssayStatus('ic50_nM', '350'), 'FAIL');
    assert.equal(evaluateElnAssayStatus('logS', '-3.85'), 'PASS');
    assert.equal(evaluateElnAssayStatus('hlm_t12_min', '62'), 'PASS');
    assert.equal(evaluateElnAssayStatus('herg_uM', '25'), 'PASS');

    const populated = {
      ...batch,
      zPrimeFactor: 0.74,
      qcStatus: evaluateElnQcStatus(0.74),
      assays: batch.assays.map((a) =>
        a.key === 'ic50_nM'
          ? { ...a, measuredValue: '42', status: evaluateElnAssayStatus('ic50_nM', '42') }
          : a.key === 'logS'
            ? { ...a, measuredValue: '-3.85', status: evaluateElnAssayStatus('logS', '-3.85') }
            : a
      ),
    };

    const measurement = convertElnBatchToWetLabMeasurement(populated);
    assert.ok(measurement !== null);
    assert.equal(measurement.moleculeId, gckEvaluations[0].moleculeId);
    assert.equal(measurement.measuredKiNm, 42);
    assert.equal(measurement.measuredLogS, -3.85);
    assert.ok(measurement.assayNote?.includes("Z'=0.74 QC_PASS"));

    const csv = buildElnLedgerCsv([populated]);
    assert.ok(csv.includes(batch.batchId));
    assert.ok(csv.includes('QC_PASS'));
  });
});
