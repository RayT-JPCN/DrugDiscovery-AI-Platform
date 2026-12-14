# Security Specification & Payload-First Security TDD

## 1. Data Invariants
1. **Strict Verified Ownership (Reads & Writes)**: Every `researchRuns/{runId}` document and subcollection document (`chatMessages`, `assayFeedback`) MUST belong to an authenticated, email-verified user (`request.auth.token.email_verified == true && ownerId == request.auth.uid`). No cross-user read, list, update, or delete is permitted.
2. **Parent-Child Relational Integrity & Archived Audit-Trail Lock (Master Gate)**: Every `chatMessages/{messageId}` and `assayFeedback/{entryId}` document MUST belong to an existing parent `researchRuns/{runId}` owned by `request.auth.uid`. Reads remain available for historical auditing, while subcollection writes (`create`, `delete`) require the parent run to be in `status == 'active'`. Archiving or deleting the parent immediately locks subcollection mutations.
3. **Strict Schema, Nested Element Guards & Cross-Field Consistency**: Document creation enforces `keys().hasAll(...)` and `keys().hasOnly(...)`, validates nested shapes (`isValidCandidateItem`, `isValidEvaluationSummary`, `isValidCandidateRationale`, `isValidReasoningStep`, `isValidRedTeamCritique`), bounds every string check with `.size()`, enforces `candidateCount == candidates.size() == evaluationSummaries.size()`, and enforces `hasAiReport == ('aiReport' in data)`.
4. **Non-Empty Assay Telemetry**: Every `assayFeedback/{entryId}` write MUST include at least one valid numeric measurement (`measuredKiNm`, `measuredLogS`, or `measuredToxPct`) within physiological/experimental bounds.
5. **Immutability & Temporal Integrity**: `ownerId`, `researchId`, and `createdAt` are immutable after creation; `createdAt` and `updatedAt` MUST equal `request.time`; `chatMessages` and `assayFeedback` are strictly append-only (`allow update: if false`).
6. **Bounded List Queries (Quota / Scraping Protection)**: All `allow list` rules mandate explicit query limits (`request.query.limit != null && request.query.limit <= 30` for `researchRuns` / `assayFeedback`; `<= 40` for `chatMessages`; `<= 50` for admin-only `users`; `<= 100` for `accessLogs`) in addition to rule-enforced ownership/admin checks.
7. **Strict PII Isolation & Verified Admin RBAC (`/users`, `/accessLogs`, `/admins`)**:
   - `/users/{userId}` stores verified researcher profiles (`email`, `displayName`, `lastLoginIp`, `loginCount`). Only the owner (`userId == request.auth.uid`) or a verified admin (`isAdmin()`) may `get`; only `isAdmin()` may `list` (limit `<= 50`).
   - Users MUST create their profile with `role == 'researcher'`, `email == request.auth.token.email`, `loginCount == 1`, and cannot alter `role`, `uid`, or `createdAt` on update (`loginCount` must increment by `+1`).
   - `/accessLogs/{logId}` is strictly append-only (`allow update: if false`), requires `uid == request.auth.uid`, `userEmail == request.auth.token.email`, `createdAt == request.time`, and allows `get`/`list` only for the log owner or verified `isAdmin()`.
   - `/admins/{adminUid}` denies all client `list` and `write` operations; `isAdmin()` strictly requires `request.auth.token.email_verified == true`.

## 2. Adversarial Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Read/Write**: `request.auth == null` reading `/researchRuns/RUN-001`, `/users/UID-1`, or `/accessLogs/LOG-1`.
2. **Unverified Email Read/Write (Email Spoofing)**: `request.auth.token.email_verified == false` attempting to claim admin email or access any collection.
3. **Identity Spoofing on Create**: Setting `ownerId: "victim-uid"` or `uid: "victim-uid"` / `userEmail: "victim@example.com"` when signed in as `"attacker-uid"`.
4. **Cross-User or Unbounded List Scraping**: Querying `/researchRuns`, `/users`, or `/accessLogs` without owner/admin scope or omitting bounded `limit`.
5. **Shadow Ghost Field Injection**: Creating any document or nested array entry with an undeclared extra key such as `isAdmin: true`.
6. **Privilege Self-Escalation**: Creating `/users/{uid}` with `role: 'admin'`, updating `role` from `'researcher'` to `'admin'`, or writing to `/admins/{uid}`.
7. **ID Poisoning**: Creating `/researchRuns/../../bad$id` or `/accessLogs/../../bad$id` failing `isValidId()`.
8. **Timestamp Forgery**: Providing a backdated client timestamp instead of `serverTimestamp()` (`request.time`).
9. **Immutable Field & Append-Only Tampering**: Updating `ownerId`/`createdAt` on `researchRuns`, modifying `role`/`uid`/`createdAt` on `users`, or updating any `accessLogs`, `chatMessages`, or `assayFeedback` document.
10. **Terminal State Violation (Parent & Subcollections)**: Updating `researchGoal`/`aiReport`, OR creating/deleting `chatMessages`/`assayFeedback` under a parent run where `status == 'archived'`.
11. **Array Overflow & Count Desync (Denial of Wallet)**: Writing `candidates` with 25 items (`> 20`), mismatching `candidateCount != candidates.size()`, or setting `hasAiReport: true` without `aiReport`.
12. **Nested Value Poisoning & Malformed IP/Email**: Stuffing a 100KB string into nested fields or writing malformed IP/email strings into `/users` or `/accessLogs`.
13. **Orphaned / Cross-Tenant / Empty Subcollection Write**: Creating `/researchRuns/OTHER_RUN/assayFeedback/ENTRY-1` where parent run does not exist, belongs to another user, or omits all three numeric measurement fields.
