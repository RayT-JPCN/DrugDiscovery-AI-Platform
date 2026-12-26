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
  assert.ok(blueprint.firestore['/researchRuns/{runId}/assayFeedback/{entryId}']);
  assert.match(rules, /match\s+\/researchRuns\/\{runId\}/);
  assert.match(rules, /match\s+\/chatMessages\/\{messageId\}/);
  assert.match(rules, /match\s+\/assayFeedback\/\{entryId\}/);
});

test('Dirty Dozen security invariants are enforced by firestore.rules', () => {
  // 1 & 2: Authenticated + email_verified gate on reads and writes
  assert.match(rules, /request\.auth\.token\.email_verified\s*==\s*true/);
  assert.match(rules, /allow get:\s*if isVerifiedUser\(\)/);
  // 3 & 4: Ownership or verified Admin + bounded limit enforced on list (no blanket/unbounded reads)
  assert.match(rules, /allow list:\s*if isVerifiedUser\(\)\s*&&\s*\(existing\(\)\.ownerId\s*==\s*request\.auth\.uid\s*\|\|\s*isAdmin\(\)\)\s*&&\s*request\.query\.limit\s*!=\s*null\s*&&\s*request\.query\.limit\s*<=\s*100/);
  assert.match(rules, /allow get:\s*if isVerifiedUser\(\)\s*&&\s*isValidId\(runId\)\s*&&\s*\(existing\(\)\.ownerId\s*==\s*request\.auth\.uid\s*\|\|\s*isAdmin\(\)\)/);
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
  // 9: Terminal state lock on archived runs and their subcollections
  assert.match(rules, /existing\(\)\.status\s*!=\s*'archived'/);
  assert.match(rules, /function isParentRunActiveOwner\(runId\)/);
  assert.match(rules, /get\(parentRunPath\(runId\)\)\.data\.status\s*==\s*'active'/);
  // 10 & 11: Bounded arrays (<= 500), cross-field parity, & action-based affectedKeys().hasOnly()
  assert.match(rules, /data\.candidateCount\s+is\s+int\s+&&\s+data\.candidateCount\s*>=\s*1\s+&&\s+data\.candidateCount\s*<=\s*500/);
  assert.match(rules, /data\.candidates\s+is\s+list\s+&&\s+data\.candidates\.size\(\)\s*>=\s*1\s+&&\s+data\.candidates\.size\(\)\s*<=\s*500/);
  assert.match(rules, /item\.rank\s+is\s+int\s+&&\s+item\.rank\s*>=\s*1\s+&&\s+item\.rank\s*<=\s*500/);
  assert.match(rules, /data\.candidates\.size\(\)\s*==\s*data\.candidateCount/);
  assert.match(rules, /data\.evaluationSummaries\.size\(\)\s*==\s*data\.candidates\.size\(\)/);
  assert.match(rules, /data\.hasAiReport\s*==\s*\('aiReport' in data\)/);
  assert.match(rules, /incoming\(\)\.diff\(existing\(\)\)\.affectedKeys\(\)\.hasOnly\(\['aiReport', 'hasAiReport', 'updatedAt'\]\)/);
  // 12: Master Gate parent check on subcollections
  assert.match(rules, /exists\(parentRunPath\(runId\)\)/);
  assert.match(rules, /get\(parentRunPath\(runId\)\)\.data\.ownerId\s*==\s*request\.auth\.uid/);
});

test('blueprint maxLength constraints match firestore.rules validation bounds', () => {
  const runProps = blueprint.entities.ResearchRun.properties;
  assert.equal(runProps.researchGoal.maxLength, 600);
  assert.equal(runProps.ownerEmail.maxLength, 160);
  assert.equal(runProps.ownerDisplayName.maxLength, 120);
  assert.match(rules, /isValidString\(data\.researchGoal,\s*1,\s*600\)/);
  assert.match(rules, /isValidString\(data\.ownerDisplayName,\s*1,\s*120\)/);
  assert.equal(blueprint.entities.AgentChatMessage.properties.content.maxLength, 6000);
  assert.match(rules, /isValidString\(data\.content,\s*1,\s*6000\)/);
  assert.equal(blueprint.entities.AssayFeedback.properties.moleculeId.maxLength, 40);
  assert.match(rules, /isValidId\(data\.moleculeId\)\s*&&\s*data\.moleculeId\.size\(\)\s*<=\s*40/);
});

test('nested element blueprints and bounded string checks block value poisoning', () => {
  assert.match(rules, /function isValidCandidateItem\(item\)/);
  assert.match(rules, /function isValidEvaluationSummary\(item\)/);
  assert.match(rules, /function isValidCandidateRationale\(item\)/);
  assert.match(rules, /function isValidReasoningStep\(step\)/);
  assert.match(rules, /function isValidRedTeamCritique\(critique\)/);
  assert.match(rules, /critique\.decisionGate in \['GO', 'CONDITIONAL_GO', 'NO_GO'\]/);
  assert.match(rules, /report\.reasoningMode in \['standard', 'deep'\]/);
  assert.match(rules, /report\.reasoningTrace\.size\(\)\s*<=\s*6/);
  assert.match(rules, /isValidString\(critique\.criticalAssayGate,\s*1,\s*500\)/);
  // No unbounded `is string` checks on list first elements
  assert.doesNotMatch(rules, /\[0\]\s+is\s+string/);
});

test('v1.8.0+ assayFeedback subcollection enforces non-empty measurement and physiological bounds', () => {
  assert.ok(blueprint.entities.AssayFeedback);
  assert.match(rules, /function isValidAssayFeedback\(data,\s*parentRunId\)/);
  assert.match(rules, /\('measuredKiNm' in data \|\| 'measuredLogS' in data \|\| 'measuredToxPct' in data\)/);
  assert.match(rules, /data\.measuredKiNm\s*>=\s*0\.01\s*&&\s*data\.measuredKiNm\s*<=\s*1000000/);
  assert.match(rules, /data\.measuredLogS\s*>=\s*-15\s*&&\s*data\.measuredLogS\s*<=\s*5/);
  assert.match(rules, /data\.measuredToxPct\s*>=\s*0\s*&&\s*data\.measuredToxPct\s*<=\s*100/);
});

test('v1.10.0 users, accessLogs, and admins collections enforce PII isolation, verified admin RBAC, and append-only logging', () => {
  assert.ok(blueprint.entities.UserProfile);
  assert.ok(blueprint.entities.AccessLog);
  assert.ok(blueprint.entities.AdminRole);
  assert.ok(blueprint.firestore['/users/{userId}']);
  assert.ok(blueprint.firestore['/accessLogs/{logId}']);
  assert.ok(blueprint.firestore['/admins/{adminUid}']);

  // Verified admin check (blocks email spoofing without email_verified)
  assert.match(rules, /function isAdmin\(\)\s*\{\s*return isVerifiedUser\(\)/);
  assert.match(rules, /match\s+\/admins\/\{adminUid\}/);
  assert.match(rules, /allow list, write: if false;/);

  // UserProfile PII isolation & anti-privilege-escalation
  assert.match(rules, /match\s+\/users\/\{userId\}/);
  assert.match(rules, /function isValidUserProfile\(data,\s*userId\)/);
  assert.match(rules, /incoming\(\)\.role\s*==\s*'researcher'/);
  assert.match(rules, /incoming\(\)\.role\s*==\s*existing\(\)\.role/);
  assert.match(rules, /incoming\(\)\.loginCount\s*==\s*existing\(\)\.loginCount\s*\+\s*1/);
  assert.match(rules, /allow list:\s*if isAdmin\(\)\s*&&\s*request\.query\.limit\s*!=\s*null\s*&&\s*request\.query\.limit\s*<=\s*50/);

  // AccessLog append-only audit trail & strict owner-or-admin reads
  assert.match(rules, /match\s+\/accessLogs\/\{logId\}/);
  assert.match(rules, /function isValidAccessLog\(data\)/);
  assert.match(rules, /data\.userEmail\s*==\s*request\.auth\.token\.email/);
  assert.match(rules, /data\.eventType in \['page_visit', 'login', 'logout', 'tab_switch'\]/);
  assert.match(rules, /allow list:\s*if isVerifiedUser\(\)\s*&&\s*\(existing\(\)\.uid\s*==\s*request\.auth\.uid\s*\|\|\s*isAdmin\(\)\)\s*&&\s*request\.query\.limit\s*!=\s*null\s*&&\s*request\.query\.limit\s*<=\s*100/);
});

test('v1.15.0 programCandidates collection enforces Eight Pillars, blueprint maxLength, and action-based stage/decision updates', () => {
  assert.ok(blueprint.entities.ProgramCandidate);
  assert.ok(blueprint.firestore['/programCandidates/{itemId}']);
  assert.equal(blueprint.entities.ProgramCandidate.properties.programName.maxLength, 100);
  assert.equal(blueprint.entities.ProgramCandidate.properties.reviewNote.maxLength, 600);
  assert.match(rules, /function isValidProgramCandidate\(data\)/);
  assert.match(rules, /match\s+\/programCandidates\/\{itemId\}/);
  assert.match(rules, /isValidString\(data\.programName,\s*1,\s*100\)/);
  assert.match(rules, /isValidString\(data\.reviewNote,\s*0,\s*600\)/);
  assert.match(rules, /data\.stage in \['HIT', 'LEAD', 'PCC', 'PRE_IND'\]/);
  assert.match(rules, /data\.decision in \['PENDING', 'GO', 'HOLD', 'KILL'\]/);
  assert.match(rules, /incoming\(\)\.diff\(existing\(\)\)\.affectedKeys\(\)\.hasOnly\(\['stage', 'decision', 'reviewNote', 'programName', 'updatedAt'\]\)/);
  assert.match(rules, /allow list:\s*if isVerifiedUser\(\)\s*&&\s*\(existing\(\)\.ownerId\s*==\s*request\.auth\.uid\s*\|\|\s*isAdmin\(\)\)\s*&&\s*request\.query\.limit\s*!=\s*null\s*&&\s*request\.query\.limit\s*<=\s*50/);
});

test('ResearchRun metadata and Go/Hold/Kill decision gate fields enforce blueprint bounds and Action 3 update gate', () => {
  const runProps = blueprint.entities.ResearchRun.properties;
  assert.equal(runProps.projectFolder.maxLength, 60);
  assert.equal(runProps.reviewNote.maxLength, 600);
  assert.equal(runProps.decisionRationale.maxLength, 600);
  assert.equal(runProps.decisionBy.maxLength, 80);
  assert.equal(runProps.decisionUpdatedAtIso.maxLength, 64);
  assert.ok(runProps.tags);
  assert.ok(runProps.isStarred);
  assert.ok(runProps.governanceDecision);
  assert.match(rules, /isValidString\(data\.projectFolder,\s*0,\s*60\)/);
  assert.match(rules, /isValidString\(data\.reviewNote,\s*0,\s*600\)/);
  assert.match(rules, /data\.tags is list && data\.tags\.size\(\) <= 8/);
  assert.match(rules, /data\.isStarred is bool/);
  assert.match(rules, /data\.governanceDecision in \['PENDING', 'GO', 'HOLD', 'KILL'\]/);
  assert.match(rules, /isValidString\(data\.decisionRationale,\s*0,\s*600\)/);
  assert.match(rules, /isValidString\(data\.decisionBy,\s*1,\s*80\)/);
  assert.match(rules, /isValidString\(data\.decisionUpdatedAtIso,\s*1,\s*64\)/);
  assert.match(
    rules,
    /incoming\(\)\.diff\(existing\(\)\)\.affectedKeys\(\)\.hasOnly\(\[\s*'projectFolder',\s*'tags',\s*'reviewNote',\s*'isStarred',\s*'governanceDecision',\s*'decisionRationale',\s*'decisionBy',\s*'decisionUpdatedAtIso',\s*'updatedAt'\s*\]\)/
  );
});

test('v1.27.0 moleculeAnnotations and comments enforce Eight Pillars, parent existence, and bounded lengths', () => {
  assert.ok(blueprint.entities.MoleculeAnnotation);
  assert.ok(blueprint.entities.MoleculeComment);
  assert.ok(blueprint.firestore['/moleculeAnnotations/{annotationId}']);
  assert.ok(blueprint.firestore['/moleculeAnnotations/{annotationId}/comments/{commentId}']);
  assert.equal(blueprint.entities.MoleculeAnnotation.properties.note.maxLength, 600);
  assert.equal(blueprint.entities.MoleculeComment.properties.body.maxLength, 1000);
  assert.match(rules, /function isValidMoleculeAnnotation\(data\)/);
  assert.match(rules, /function isValidMoleculeComment\(data\)/);
  assert.match(rules, /function isParentAnnotationActiveOwner\(annotationId\)/);
  assert.match(rules, /match\s+\/moleculeAnnotations\/\{annotationId\}/);
  assert.match(rules, /match\s+\/comments\/\{commentId\}/);
  assert.match(rules, /data\.tag in \['LEAD', 'BACKUP', 'SYNTHESIZE', 'REVIEWING', 'REJECTED'\]/);
  assert.match(rules, /data\.dmtaStage in \['DESIGN', 'MAKE', 'TEST', 'ANALYZE'\]/);
  assert.match(rules, /data\.roleTag in \['MedChem', 'DMPK', 'Tox', 'Biology', 'Admin'\]/);
  assert.match(rules, /isValidString\(data\.note,\s*0,\s*600\)/);
  assert.match(rules, /isValidString\(data\.body,\s*1,\s*1000\)/);
  assert.match(rules, /incoming\(\)\.diff\(existing\(\)\)\.affectedKeys\(\)\.hasOnly\(\['tag', 'dmtaStage', 'note', 'updatedAt'\]\)/);
});



