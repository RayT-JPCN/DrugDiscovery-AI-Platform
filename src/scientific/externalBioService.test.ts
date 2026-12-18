import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getFallbackAlphaFoldEntry,
  getFallbackChemblRecords,
  getFallbackPubMedArticles,
  mapChemblRecordsToWetLab,
  normalizeAlphaFoldApiPayload,
  normalizeUniprotAccession,
} from './externalBioService';
import { DEFAULT_CANDIDATES_BY_TARGET, PROTEIN_TARGETS, SCIENTIFIC_RAG_CORPUS } from './datasets';
import { evaluateAndRankCandidates } from './predictions';

describe('externalBioService (ChEMBL / PubMed / AlphaFold DB)', () => {
  it('validates and normalizes UniProt accessions strictly', () => {
    assert.equal(normalizeUniprotAccession('p35557'), 'P35557');
    assert.equal(normalizeUniprotAccession('P00533'), 'P00533');
    assert.equal(normalizeUniprotAccession('../etc/passwd'), null);
    assert.equal(normalizeUniprotAccession('https://evil.com'), null);
    assert.equal(normalizeUniprotAccession(''), null);
  });

  it('normalizes live AlphaFold API payload and enforces official alphafold.ebi.ac.uk host', () => {
    const normalized = normalizeAlphaFoldApiPayload(
      [
        {
          entryId: 'AF-P35557-F1',
          uniprotAccession: 'P35557',
          gene: 'GCK',
          organismScientificName: 'Homo sapiens',
          latestVersion: 4,
          globalMetricValue: 92.38,
          fractionPlddtVeryHigh: 0.812,
          pdbUrl: 'https://alphafold.ebi.ac.uk/files/AF-P35557-F1-model_v4.pdb',
          cifUrl: 'https://evil.example.com/inject.cif',
        },
      ],
      'P35557',
      'GCK'
    );

    assert.equal(normalized.sourceMode, 'live');
    assert.equal(normalized.entryId, 'AF-P35557-F1');
    assert.equal(normalized.globalMetricValue, 92.4);
    assert.equal(normalized.fractionPlddtVeryHigh, 81.2);
    assert.ok(normalized.cifUrl.startsWith('https://alphafold.ebi.ac.uk/files/'));
  });

  it('provides curated fallback AlphaFold, ChEMBL, and PubMed data for GCK and EGFR', () => {
    const af = getFallbackAlphaFoldEntry('P35557', 'GCK');
    assert.equal(af.entryId, 'AF-P35557-F1');
    assert.equal(af.sourceMode, 'fallback_cache');

    const chemblGck = getFallbackChemblRecords('GCK', 'P35557');
    assert.ok(chemblGck.length >= 3);
    assert.ok(chemblGck.some((r) => r.moleculeName === 'Dorzagliatin'));

    const pubmedGck = getFallbackPubMedArticles('GCK Dorzagliatin');
    assert.ok(pubmedGck.some((a) => a.pmid === '35551292'));
  });

  it('maps ChEMBL experimental IC50/EC50 records onto GCK candidates for Wet-Lab calibration', () => {
    const gckTarget = PROTEIN_TARGETS.find((t) => t.targetId === 'TARGET-GCK')!;
    const gckCands = DEFAULT_CANDIDATES_BY_TARGET['TARGET-GCK'];
    const { evaluations: evals } = evaluateAndRankCandidates(gckCands, gckTarget, SCIENTIFIC_RAG_CORPUS);
    const chemblRecs = getFallbackChemblRecords('GCK', gckTarget.uniprotId);

    const mapped = mapChemblRecordsToWetLab(chemblRecs, evals, 1);
    assert.ok(mapped.measurements.length >= 3, 'Should map at least 3 GCK benchmark drugs');
    assert.ok(
      mapped.matchedPairs.some((p) => p.matchStrategy === 'exact_name_or_smiles'),
      'Should exact-match Dorzagliatin / Piragliatin / TTP399'
    );
  });
});
