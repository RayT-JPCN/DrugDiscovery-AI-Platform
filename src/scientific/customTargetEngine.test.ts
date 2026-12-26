import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCustomProteinTarget,
  buildDeterministicFallbackBackbone,
  inferTargetFamily,
  parsePdbCaBackbone,
} from './customTargetEngine';

test('inferTargetFamily accurately classifies kinases, proteases, GPCRs, nuclear receptors, and allosteric enzymes', () => {
  assert.equal(inferTargetFamily('TYK2', 'Non-receptor tyrosine-protein kinase TYK2').family, 'kinase');
  assert.equal(inferTargetFamily('NLRP3', 'NACHT, LRR and PYD domains-containing protein 3 inflammasome').family, 'allosteric_enzyme');
  assert.equal(inferTargetFamily('GLP1R', 'Glucagon-like peptide 1 receptor').family, 'gpcr');
  assert.equal(inferTargetFamily('Mpro', 'SARS-CoV-2 main protease').family, 'protease');
  assert.equal(inferTargetFamily('ESR1', 'Estrogen receptor alpha').family, 'nuclear_receptor');
});

test('buildCustomProteinTarget sanitizes inputs and builds a valid ProteinTarget', () => {
  const target = buildCustomProteinTarget({
    symbol: ' tyk2 ',
    name: 'Tyrosine Kinase 2',
    uniprotId: 'p29597',
    pdbId: '6dbk',
    diseaseArea: 'Autoimmune / Psoriasis',
  });
  assert.ok(target);
  assert.equal(target.targetId, 'CUSTOM-TYK2');
  assert.equal(target.symbol, 'TYK2');
  assert.equal(target.uniprotId, 'P29597');
  assert.equal(target.pdbId, '6DBK');
  assert.equal(target.structureSource, 'RCSB PDB (X-Ray)');
  assert.equal(buildCustomProteinTarget({ symbol: '!' }), null);
});

test('parsePdbCaBackbone extracts, centers, and scales C-alpha coordinates cleanly', () => {
  const lines: string[] = [];
  for (let i = 1; i <= 30; i++) {
    const x = (10 + i * 1.5).toFixed(3).padStart(8, ' ');
    const y = (20 + Math.sin(i) * 4).toFixed(3).padStart(8, ' ');
    const z = (30 + Math.cos(i) * 4).toFixed(3).padStart(8, ' ');
    const b = (88.5).toFixed(2).padStart(6, ' ');
    const resNum = String(i).padStart(4, ' ');
    lines.push(`ATOM  ${String(i).padStart(5, ' ')}  CA  ALA A${resNum}    ${x}${y}${z}  1.00${b}           C`);
  }
  const parsed = parsePdbCaBackbone(lines.join('\n'), 20);
  assert.ok(parsed);
  assert.equal(parsed.residueCount, 30);
  assert.equal(parsed.sampledCount, 20);
  assert.equal(parsed.avgBfactor, 88.5);
  // Centered around origin within ~5.4 Å radius
  const maxR = Math.max(...parsed.caPoints.map(([x, y, z]) => Math.hypot(x, y, z)));
  assert.ok(maxR <= 5.45 && maxR >= 5.3, `Expected normalized radius ~5.4, got ${maxR}`);
});

test('buildDeterministicFallbackBackbone returns reproducible 3D coordinates', () => {
  const a = buildDeterministicFallbackBackbone('TYK2:6DBK');
  const b = buildDeterministicFallbackBackbone('TYK2:6DBK');
  assert.deepEqual(a, b);
  assert.ok(a.caPoints.length >= 60);
});
