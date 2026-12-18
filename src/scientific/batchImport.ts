import { analyzeMolecule } from './smiles';
import type { CandidateInputItem } from './types';

export interface ParsedInvalidRow {
  lineNumber: number;
  rawLine: string;
  reason: string;
}

export interface ParsedDuplicateRow {
  lineNumber: number;
  name: string;
  smiles: string;
}

export interface BatchImportResult {
  validItems: CandidateInputItem[];
  invalidRows: ParsedInvalidRow[];
  duplicateRows: ParsedDuplicateRow[];
  truncatedCount: number;
}

export const MAX_WORKSPACE_CANDIDATES = 500;

export const SAMPLE_BATCH_CSV = `Name,SMILES
Aspirin,CC(=O)OC1=CC=CC=C1C(=O)O
Caffeine,CN1C=NC2=C1C(=O)N(C(=O)N2C)C
Acetaminophen,CC(=O)NC1=CC=C(O)C=C1
Ibuprofen,CC(C)CC1=CC=C(C=C1)C(C)C(=O)O
Sorafenib,CNC(=O)c1cc(Oc2ccc(NC(=O)Nc3ccc(Cl)c(C(F)(F)F)c3)cc2)ccn1`;

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if ((ch === ',' || ch === '\t' || ch === ';') && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function looksLikeHeader(cols: string[]): boolean {
  const joined = cols.map((c) => c.toLowerCase()).join(' ');
  return (
    (joined.includes('smiles') && (joined.includes('name') || joined.includes('id') || joined.includes('compound') || cols.length === 1)) ||
    joined === 'name smiles'
  );
}

/**
 * Parses CSV, TSV, or plain SMILES-per-line text into validated CandidateInputItem[]
 * with deterministic deduplication and per-line error reporting.
 */
export function parseBatchSmilesInput(
  rawText: string,
  existingSmiles: string[],
  maxTotal = MAX_WORKSPACE_CANDIDATES
): BatchImportResult {
  const lines = rawText.split(/\r?\n/);
  const seen = new Set<string>(existingSmiles.map((s) => s.trim()));
  const validItems: CandidateInputItem[] = [];
  const invalidRows: ParsedInvalidRow[] = [];
  const duplicateRows: ParsedDuplicateRow[] = [];
  let truncatedCount = 0;

  let smilesColIdx = -1;
  let nameColIdx = -1;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i].trim();
    if (!rawLine || rawLine.startsWith('#')) continue;

    const lineNumber = i + 1;
    const cols = rawLine.includes(',') || rawLine.includes('\t') || rawLine.includes(';')
      ? splitCsvLine(rawLine)
      : rawLine.split(/\s+/);

    if (smilesColIdx === -1 && looksLikeHeader(cols)) {
      const lower = cols.map((c) => c.toLowerCase());
      smilesColIdx = lower.findIndex((c) => c.includes('smiles'));
      nameColIdx = lower.findIndex((c) => c.includes('name') || c.includes('compound') || c.includes('id') || c.includes('title'));
      continue;
    }

    let candidateSmiles = '';
    let candidateName = '';

    if (smilesColIdx >= 0 && cols[smilesColIdx]) {
      candidateSmiles = cols[smilesColIdx].trim();
      candidateName = nameColIdx >= 0 && cols[nameColIdx] ? cols[nameColIdx].trim() : '';
    } else if (cols.length === 1) {
      candidateSmiles = cols[0].trim();
    } else {
      // Auto-detect which column is SMILES vs Name (try col[1] first for Name,SMILES format, then col[0] for SMILES Name format)
      const trySecond = analyzeMolecule(cols[1]);
      if (trySecond.success) {
        candidateName = cols[0].trim();
        candidateSmiles = cols[1].trim();
      } else {
        const tryFirst = analyzeMolecule(cols[0]);
        if (tryFirst.success) {
          candidateSmiles = cols[0].trim();
          candidateName = cols.slice(1).join(' ').trim();
        } else {
          candidateName = cols[0].trim();
          candidateSmiles = cols[1].trim();
        }
      }
    }

    const analysis = analyzeMolecule(candidateSmiles, { name: candidateName || undefined });
    if (analysis.success === false) {
      invalidRows.push({
        lineNumber,
        rawLine: rawLine.slice(0, 100),
        reason: analysis.error,
      });
      continue;
    }

    const canonical = analysis.descriptors.canonicalSmiles;
    if (seen.has(canonical)) {
      duplicateRows.push({
        lineNumber,
        name: candidateName || analysis.moleculeId,
        smiles: canonical,
      });
      continue;
    }

    if (existingSmiles.length + validItems.length >= maxTotal) {
      truncatedCount++;
      continue;
    }

    seen.add(canonical);
    validItems.push({
      id: analysis.moleculeId,
      name: (candidateName || analysis.moleculeId).slice(0, 80),
      smiles: canonical,
    });
  }

  return {
    validItems,
    invalidRows,
    duplicateRows,
    truncatedCount,
  };
}
