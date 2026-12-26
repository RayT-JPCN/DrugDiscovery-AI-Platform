import assert from 'node:assert/strict';
import test from 'node:test';
import {
  detectPainsAndBrenkAlerts,
  SAMPLE_DIRTY_CHEMICAL_LIBRARY,
  sanitizeChemicalLibrary,
  stripSaltsAndSolvents,
} from './librarySanitizerEngine';

test('stripSaltsAndSolvents removes HCl, TFA, Na+, and water counterions cleanly', () => {
  const hcl = stripSaltsAndSolvents('COc1ccc(C(=O)Nc2nccs2)cc1.Cl');
  assert.equal(hcl.saltStripped, true);
  assert.equal(hcl.parentSmiles, 'COc1ccc(C(=O)Nc2nccs2)cc1');
  assert.deepEqual(hcl.strippedFragments, ['Cl']);

  const tfa = stripSaltsAndSolvents('OC(=O)C(F)(F)F.COc1ccc(C(=O)Nc2nccs2)cc1.[Na+]');
  assert.equal(tfa.saltStripped, true);
  assert.equal(tfa.parentSmiles, 'COc1ccc(C(=O)Nc2nccs2)cc1');
  assert.equal(tfa.strippedFragments.length, 2);
});

test('detectPainsAndBrenkAlerts flags nitroaromatics, Michael acceptors, catechols, and epoxides', () => {
  assert.ok(detectPainsAndBrenkAlerts('O=[N+]([O-])c1ccccc1').some((a) => a.ruleId === 'PAINS_NITRO_AROM'));
  assert.ok(detectPainsAndBrenkAlerts('C=CC(=O)Nc1ccccc1').some((a) => a.ruleId === 'PAINS_MICHAEL_ACC'));
  assert.ok(detectPainsAndBrenkAlerts('Oc1ccccc1O').some((a) => a.ruleId === 'PAINS_CATECHOL'));
  assert.ok(detectPainsAndBrenkAlerts('CC1OC1').some((a) => a.ruleId === 'BRENK_EPOXIDE'));
  assert.equal(detectPainsAndBrenkAlerts('COc1ccc(C(=O)Nc2cn[nH]c2C)cc1').length, 0);
});

test('sanitizeChemicalLibrary produces accurate before/after counts on dirty sample library', () => {
  const report = sanitizeChemicalLibrary(SAMPLE_DIRTY_CHEMICAL_LIBRARY);
  assert.equal(report.totalRawRows, 8);
  assert.equal(report.saltsStrippedCount, 4);
  assert.equal(report.duplicatesRemovedCount, 1);
  assert.equal(report.painsAlertCount, 3);
  assert.equal(report.invalidCount, 1);
  assert.equal(report.validUniqueCount, 6);
  assert.equal(report.cleanAlertFreeCount, 3);
  assert.equal(report.readyCandidatesAlertFree.length, 3);
});
