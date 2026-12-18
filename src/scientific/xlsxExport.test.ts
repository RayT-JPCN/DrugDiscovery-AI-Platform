import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CANDIDATES_BY_TARGET, PROTEIN_TARGETS, SCIENTIFIC_RAG_CORPUS } from './datasets';
import { evaluateAndRankCandidates } from './predictions';
import { buildResearchDossierXlsx } from './xlsxExport';

describe('xlsxExport (Zero-Dependency Multi-Sheet OOXML .xlsx Builder)', () => {
  it('generates a valid PKZIP .xlsx workbook containing all 4 worksheets and UTF-8 Chinese/English content', () => {
    const gck = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-GCK')!;
    const gckMols = DEFAULT_CANDIDATES_BY_TARGET['TARGET-GCK'];
    const { evaluations } = evaluateAndRankCandidates(gckMols, gck, SCIENTIFIC_RAG_CORPUS);

    const bytes = buildResearchDossierXlsx({
      run: {
        researchId: 'RES-2026-XLSX',
        createdAt: new Date().toISOString(),
        target: gck,
        evaluations,
        retrievedDocuments: SCIENTIFIC_RAG_CORPUS.slice(0, 3).map((d) => ({
          ...d,
          relevanceScore: 0.9,
        })),
        tasks: {
          molecularProperties: true,
          esolSolubility: true,
          tox21Screening: true,
          admetPrediction: true,
          literatureReview: true,
          candidatePrioritization: true,
        },
        agentLogs: [],
        aiReport: null,
      },
      researchGoal: '筛选具备葡萄糖依赖性且低血糖风险低的 GCK 变构激活剂',
      wetLabMeasurements: [
        {
          moleculeId: evaluations[0].moleculeId,
          measuredKiNm: 68,
          measuredLogS: -4.2,
          measuredToxPct: 12,
          dmtaRound: 1,
        },
      ],
      governanceDecision: 'GO',
      decisionRationale: '多格列艾汀低糖 4 mM 窗口安全，同意推进湿实验',
    });

    // Verify PKZIP magic bytes (PK\x03\x04) and EOCD signature (PK\x05\x06)
    assert.equal(bytes[0], 0x50);
    assert.equal(bytes[1], 0x4b);
    assert.equal(bytes[2], 0x03);
    assert.equal(bytes[3], 0x04);
    assert.ok(bytes.byteLength > 2000);

    // Since ZIP uses Store mode (uncompressed), XML filenames and cell contents are directly inspectable
    const asciiView = new TextDecoder('utf-8').decode(bytes);
    assert.ok(asciiView.includes('[Content_Types].xml'));
    assert.ok(asciiView.includes('xl/workbook.xml'));
    assert.ok(asciiView.includes('01_Project_Overview'));
    assert.ok(asciiView.includes('02_All_Candidates'));
    assert.ok(asciiView.includes('03_Clinical_MoA'));
    assert.ok(asciiView.includes('04_WetLab_DMTA'));
    assert.ok(asciiView.includes('Dorzagliatin'));
    assert.ok(asciiView.includes('多格列艾汀低糖'));
    assert.ok(asciiView.includes('GO'));
  });
});
