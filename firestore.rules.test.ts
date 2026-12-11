import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');

const rules = fs.readFileSync(rulesPath, 'utf-8');
const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf-8')) as {
  entities: Record<string, { required: string[]; properties: Record<string, { maxLength?: number; pattern?: string }> }>;
  firestore: Record<string, unknown>;
};

test('firestore.rules enforces default-deny catch-all and rules_version 2', () => {
  assert.match(rules, /rules_version\s*=\s*'2';/);
  assert.match(rules, /match\s+\/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
});

test('firestore.rules covers every collection declared in firebase-blueprint.json', () => {
  assert.ok(blueprint.firestore['/researchRuns/{runId}']);
  assert.ok(blueprint.firestore['/researchRuns/{runId}/chatMessages/{messageId}']);
  assert.match(rules, /match\s+\/researchRuns\/\{runId\}/);
  assert.match(rules, /match\s+\/chatMessages\/\{messageId\}/);
});

test('Dirty Dozen security invariants are enforced by firestore.rules', () => {
  // 1 & 2: Authenticated + email_verified gate on writes
  assert.match(rules, /request\.auth\.token\.email_verified\s*==\s*true/);
  // 3 & 4: Ownership enforced on get and list (no blanket reads)
  assert.match(rules, /allow list:\s*if isSignedIn\(\)\s*&&\s*existing\(\)\.ownerId\s*==\s*request\.auth\.uid/);
  // 5: Strict keys (hasAll + hasOnly) to defeat Shadow Updates
  assert.match(rules, /data\.keys\(\)\.hasAll\(/);
  assert.match(rules, /data\.keys\(\)\.hasOnly\(/);
  // 6: Path Variable Hardening (ID Poisoning Guard)
  assert.match(rules, /id\.matches\('\^\[a-zA-Z0-9_\\\\-\]\+\$'\)/);
  // 7: Temporal Integrity (server timestamp)
  assert.match(rules, /incoming\(\)\.createdAt\s*==\s*request\.time/);
  assert.match(rules, /incoming\(\)\.updatedAt\s*==\s*request\.time/);
  // 8: Immutable ownerId & createdAt
  assert.match(rules, /incoming\(\)\.ownerId\s*==\s*existing\(\)\.ownerId/);
  assert.match(rules, /incoming\(\)\.createdAt\s*==\s*existing\(\)\.createdAt/);
  // 9: Terminal state lock on archived runs
  assert.match(rules, /existing\(\)\.status\s*!=\s*'archived'/);
  // 10 & 11: Bounded arrays & action-based affectedKeys().hasOnly() with validation helper
  assert.match(rules, /data\.candidates\.size\(\)\s*<=\s*20/);
  assert.match(rules, /incoming\(\)\.diff\(existing\(\)\)\.affectedKeys\(\)\.hasOnly\(\['aiReport', 'hasAiReport', 'updatedAt'\]\)/);
  // 12: Master Gate parent check on subcollection chatMessages
  assert.match(rules, /exists\(\/databases\/\$\(database\)\/documents\/researchRuns\/\$\(runId\)\)/);
  assert.match(rules, /get\(\/databases\/\$\(database\)\/documents\/researchRuns\/\$\(runId\)\)\.data\.ownerId\s*==\s*request\.auth\.uid/);
});

test('blueprint maxLength constraints match firestore.rules validation bounds', () => {
  const runProps = blueprint.entities.ResearchRun.properties;
  assert.equal(runProps.researchGoal.maxLength, 600);
  assert.match(rules, /isValidString\(data\.researchGoal,\s*1,\s*600\)/);
  assert.equal(blueprint.entities.AgentChatMessage.properties.content.maxLength, 6000);
  assert.match(rules, /isValidString\(data\.content,\s*1,\s*6000\)/);
});
