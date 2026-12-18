import type { WetLabMeasurement } from './dmtaEngine';
import type { ResearchProjectRun } from './types';

export interface XlsxWorksheetSpec {
  name: string;
  headers: string[];
  rows: Array<Array<string | number | boolean | null | undefined>>;
}

// Standard IEEE 802.3 CRC-32 lookup table for PKZIP framing
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC32_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '');
}

function colIndexToLetters(indexZeroBased: number): string {
  let n = indexZeroBased + 1;
  let letters = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters;
}

function buildWorksheetXml(sheet: XlsxWorksheetSpec): string {
  const allRows: Array<Array<string | number | boolean | null | undefined>> = [
    sheet.headers,
    ...sheet.rows,
  ];
  const rowXmlParts: string[] = [];

  allRows.forEach((row, rIdx) => {
    const rowNum = rIdx + 1;
    const isHeader = rIdx === 0;
    const cellsXml = row
      .map((val, cIdx) => {
        const ref = `${colIndexToLetters(cIdx)}${rowNum}`;
        const styleAttr = isHeader ? ' s="1"' : '';
        if (val === null || val === undefined || val === '') {
          return `<c r="${ref}"${styleAttr} t="inlineStr"><is><t></t></is></c>`;
        }
        if (typeof val === 'number' && Number.isFinite(val)) {
          return `<c r="${ref}"${styleAttr}><v>${val}</v></c>`;
        }
        const str = escapeXml(String(val));
        return `<c r="${ref}"${styleAttr} t="inlineStr"><is><t xml:space="preserve">${str}</t></is></c>`;
      })
      .join('');
    rowXmlParts.push(`<row r="${rowNum}">${cellsXml}</row>`);
  });

  const colCount = Math.max(1, sheet.headers.length);
  const colsXml = Array.from({ length: colCount }, (_, i) => {
    const width = i === 0 ? 18 : i === 2 ? 32 : 16;
    return `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"/>`;
  }).join('');

  return [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">',
    `<cols>${colsXml}</cols>`,
    '<sheetData>',
    ...rowXmlParts,
    '</sheetData>',
    '</worksheet>',
  ].join('');
}

function sanitizeSheetName(raw: string, index: number): string {
  const cleaned = raw.replace(/[\\/*?:[\]]/g, '_').trim().slice(0, 31);
  return cleaned || `Sheet${index + 1}`;
}

interface ZipEntryInput {
  path: string;
  data: Uint8Array;
}

/**
 * Builds a valid PKZIP (Store / method 0) archive in pure TypeScript with CRC-32 checksums.
 */
function buildZipArchive(entries: ZipEntryInput[]): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.path);
    const dataBytes = entry.data;
    const checksum = crc32(dataBytes);
    const size = dataBytes.length;

    // Local File Header (30 bytes + filename)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true); // Local header signature
    lv.setUint16(4, 20, true); // Version needed
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // Store (no compression)
    lv.setUint16(10, 0, true); // Mod time
    lv.setUint16(12, 0x5821, true); // Mod date
    lv.setUint32(14, checksum, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    // Central Directory Header (46 bytes + filename)
    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true); // Central dir signature
    cv.setUint16(4, 20, true); // Version made by
    cv.setUint16(6, 20, true); // Version needed
    cv.setUint16(8, 0x0800, true); // UTF-8 flag
    cv.setUint16(10, 0, true); // Store
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5821, true);
    cv.setUint32(16, checksum, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);
    centralParts.push(centralHeader);

    offset += localHeader.length + dataBytes.length;
  }

  const centralDirSize = centralParts.reduce((acc, p) => acc + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true); // End of central directory signature
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralDirSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLength = offset + centralDirSize + eocd.length;
  const output = new Uint8Array(totalLength);
  let cursor = 0;
  for (const part of [...localParts, ...centralParts, eocd]) {
    output.set(part, cursor);
    cursor += part.length;
  }
  return output;
}

export function buildMultiSheetXlsx(sheets: XlsxWorksheetSpec[]): Uint8Array {
  const encoder = new TextEncoder();
  const safeSheets = sheets.map((s, idx) => ({
    ...s,
    name: sanitizeSheetName(s.name, idx),
  }));

  const contentTypesXml = [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">',
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>',
    '<Default Extension="xml" ContentType="application/xml"/>',
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>',
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>',
    ...safeSheets.map(
      (_, i) =>
        `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    ),
    '</Types>',
  ].join('');

  const rootRelsXml = [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">',
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>',
    '</Relationships>',
  ].join('');

  const workbookXml = [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">',
    '<sheets>',
    ...safeSheets.map(
      (s, i) =>
        `<sheet name="${escapeXml(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`
    ),
    '</sheets>',
    '</workbook>',
  ].join('');

  const workbookRelsXml = [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">',
    ...safeSheets.map(
      (_, i) =>
        `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
    ),
    `<Relationship Id="rId${safeSheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`,
    '</Relationships>',
  ].join('');

  const stylesXml = [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">',
    '<fonts count="2">',
    '<font><sz val="11"/><name val="Calibri"/></font>',
    '<font><b/><sz val="11"/><color rgb="FF0F172A"/><name val="Calibri"/></font>',
    '</fonts>',
    '<fills count="3">',
    '<fill><patternFill patternType="none"/></fill>',
    '<fill><patternFill patternType="gray125"/></fill>',
    '<fill><patternFill patternType="solid"><fgColor rgb="FFE2E8F0"/><bgColor indexed="64"/></patternFill></fill>',
    '</fills>',
    '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>',
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>',
    '<cellXfs count="2">',
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>',
    '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>',
    '</cellXfs>',
    '</styleSheet>',
  ].join('');

  const zipEntries: ZipEntryInput[] = [
    { path: '[Content_Types].xml', data: encoder.encode(contentTypesXml) },
    { path: '_rels/.rels', data: encoder.encode(rootRelsXml) },
    { path: 'xl/workbook.xml', data: encoder.encode(workbookXml) },
    { path: 'xl/_rels/workbook.xml.rels', data: encoder.encode(workbookRelsXml) },
    { path: 'xl/styles.xml', data: encoder.encode(stylesXml) },
    ...safeSheets.map((sheet, i) => ({
      path: `xl/worksheets/sheet${i + 1}.xml`,
      data: encoder.encode(buildWorksheetXml(sheet)),
    })),
  ];

  return buildZipArchive(zipEntries);
}

export interface ResearchDossierXlsxParams {
  run: ResearchProjectRun;
  researchGoal: string;
  wetLabMeasurements?: WetLabMeasurement[];
  governanceDecision?: 'PENDING' | 'GO' | 'HOLD' | 'KILL';
  decisionRationale?: string;
}

export function buildResearchDossierXlsx(params: ResearchDossierXlsxParams): Uint8Array {
  const {
    run,
    researchGoal,
    wetLabMeasurements = [],
    governanceDecision = 'PENDING',
    decisionRationale = '',
  } = params;

  const evals = run.evaluations;
  const top = evals[0];
  const meanLogS =
    evals.length > 0
      ? Number((evals.reduce((acc, e) => acc + e.esol.logS, 0) / evals.length).toFixed(2))
      : 0;
  const meanTox =
    evals.length > 0
      ? Number((evals.reduce((acc, e) => acc + e.tox21.overallRiskScore, 0) / evals.length).toFixed(3))
      : 0;

  const overviewSheet: XlsxWorksheetSpec = {
    name: '01_Project_Overview',
    headers: ['Field', 'Value'],
    rows: [
      ['Research ID', run.researchId],
      ['Target Symbol', run.target.symbol],
      ['Target Name', run.target.name],
      ['UniProt ID', run.target.uniprotId],
      ['PDB ID', run.target.pdbId],
      ['Governance Decision', governanceDecision],
      ['Decision Rationale', decisionRationale || '—'],
      ['Research Goal', researchGoal],
      ['Total Candidates', evals.length],
      ['Top Ranked Candidate', top ? `${top.name} (${top.compositeScore.toFixed(1)})` : '—'],
      ['Mean ESOL LogS', meanLogS],
      ['Mean Tox21 Risk', meanTox],
      ['Exported At (UTC)', new Date().toISOString()],
    ],
  };

  const candidatesSheet: XlsxWorksheetSpec = {
    name: '02_All_Candidates',
    headers: [
      'Rank',
      'Molecule ID',
      'Name',
      'SMILES',
      'Formula',
      'MW (Da)',
      'LogP',
      'TPSA',
      'QED',
      'Lipinski Violations',
      'ESOL LogS',
      'ESOL AD',
      'Tox21 Risk',
      'Tox21 Level',
      'Composite Score',
      'Priority Tier',
    ],
    rows: evals.map((e) => [
      e.rank,
      e.moleculeId,
      e.name,
      e.smiles,
      e.descriptors.formula,
      Number(e.descriptors.molecularWeight.toFixed(2)),
      Number(e.descriptors.logP.toFixed(2)),
      Number(e.descriptors.tpsa.toFixed(1)),
      Number(e.descriptors.qedEstimate.toFixed(3)),
      e.descriptors.lipinski.violations,
      Number(e.esol.logS.toFixed(2)),
      e.esol.applicabilityDomain,
      Number(e.tox21.overallRiskScore.toFixed(3)),
      e.tox21.overallRiskLevel,
      Number(e.compositeScore.toFixed(1)),
      e.priorityTier,
    ]),
  };

  const moaSheet: XlsxWorksheetSpec = {
    name: '03_Clinical_MoA',
    headers: [
      'Rank',
      'Molecule ID',
      'Name',
      'Mechanism Axis',
      'MoA Score',
      'Clinical Verdict',
      '4mM Fold (GCK)',
      'Hill nH (GCK)',
      'Clinical Outcome Reference',
    ],
    rows: evals.map((e) => {
      const mp = e.mechanismProfile;
      return [
        e.rank,
        e.moleculeId,
        e.name,
        mp?.mechanismAxisKey ?? 'GENERAL_MOA_FITNESS',
        mp?.moaScore ?? 50,
        mp?.verdict ?? 'OPTIMAL',
        mp?.gckKinetics ? Number(mp.gckKinetics.foldOverWtAt4mM.toFixed(2)) : '—',
        mp?.gckKinetics ? Number(mp.gckKinetics.hillN.toFixed(2)) : '—',
        mp?.clinicalBenchmarkNote?.zh ?? mp?.rationale?.zh ?? '—',
      ];
    }),
  };

  const evalById = new Map(evals.map((e) => [e.moleculeId, e]));
  const dmtaSheet: XlsxWorksheetSpec = {
    name: '04_WetLab_DMTA',
    headers: [
      'Molecule ID',
      'Candidate Name',
      'Measured Ki/IC50 (nM)',
      'Measured LogS',
      'Measured Tox (%)',
      'DMTA Round',
    ],
    rows:
      wetLabMeasurements.length > 0
        ? wetLabMeasurements.map((m) => [
            m.moleculeId,
            evalById.get(m.moleculeId)?.name ?? m.moleculeId,
            m.measuredKiNm ?? '—',
            m.measuredLogS ?? '—',
            m.measuredToxPct ?? '—',
            m.dmtaRound ?? 1,
          ])
        : [['—', 'No wet-lab calibration points recorded yet', '—', '—', '—', '—']],
  };

  return buildMultiSheetXlsx([overviewSheet, candidatesSheet, moaSheet, dmtaSheet]);
}

export function downloadResearchDossierXlsx(params: ResearchDossierXlsxParams): string {
  const bytes = buildResearchDossierXlsx(params);
  const filename = `${params.run.researchId}_${params.run.target.symbol}_Research_Dossier.xlsx`;
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  return filename;
}
