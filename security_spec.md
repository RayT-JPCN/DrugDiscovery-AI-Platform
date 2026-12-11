# Security Specification & Payload-First Security TDD

## 1. Data Invariants
1. **Strict Ownership**: Every `researchRuns/{runId}` document MUST belong to the authenticated, email-verified user (`ownerId == request.auth.uid`). No cross-user read, list, update, or delete is permitted.
2. **Parent-Child Relational Integrity (Master Gate)**: Every `researchRuns/{runId}/chatMessages/{messageId}` document MUST belong to an existing parent `researchRuns/{runId}` whose `ownerId == request.auth.uid`. Deleting or transferring the parent immediately revokes subcollection access.
3. **Strict Schema & No Shadow Fields**: Document creation enforces `keys().hasAll(...)` and `keys().hasOnly(...)`. Document updates enforce `isValidResearchRun(incoming())` plus action-based `affectedKeys().hasOnly(...)`.
4. **Immutability & Temporal Integrity**: `ownerId`, `researchId`, and `createdAt` are immutable after creation; `createdAt` and `updatedAt` MUST equal `request.time`.
5. **Terminal State Lock**: Once `status` becomes `'archived'`, no further mutations are allowed on that research run.
6. **Zero PII in Firestore**: Email addresses, phone numbers, and personal profiles are never stored in Firestore collections.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Read/Write**: `request.auth == null` reading `/researchRuns/RUN-001`.
2. **Unverified Email Write**: `request.auth.token.email_verified == false` creating a `researchRuns` document.
3. **Identity Spoofing on Create**: Setting `ownerId: "victim-uid"` when `request.auth.uid == "attacker-uid"`.
4. **Cross-User List Scraping**: Querying `/researchRuns` without `where("ownerId", "==", request.auth.uid)`.
5. **Shadow Ghost Field Injection**: Creating a `researchRuns` document with an extra key `isAdmin: true`.
6. **ID Poisoning**: Creating `/researchRuns/../../bad$id` or a 200-char document ID failing `isValidId()`.
7. **Timestamp Forgery**: Providing a backdated client timestamp instead of `serverTimestamp()` (`request.time`).
8. **Immutable Owner Tampering**: Updating `ownerId` or `createdAt` on an existing `researchRuns` document.
9. **Terminal State Violation**: Updating `researchGoal` or `aiReport` after `status == 'archived'`.
10. **Array Overflow (Denial of Wallet)**: Writing `candidates` with 25 items (`> 20`) or `retrievedDocIds` with 20 items (`> 12`).
11. **Value Poisoning on Allowed Update Key**: Updating `aiReport` with an oversized `executiveSummary` (`> 4000` chars) or wrong type.
12. **Orphaned / Cross-Tenant Chat Message**: Creating `/researchRuns/OTHER_RUN/chatMessages/MSG-1` where parent run does not exist or belongs to another user.
