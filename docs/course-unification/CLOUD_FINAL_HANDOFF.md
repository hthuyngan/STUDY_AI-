# Cloud source handoff — 2026-12-13

## Source status

**P00–P06 and P12: SOURCE COMPLETE — LOCAL VERIFICATION PENDING.** Current source review found no missing application or migration-source requirement in these phases. This is a source-completion statement; it does not claim SQL Server integration, actual migration execution, full .NET regression, Chromium acceptance, or SePay Sandbox verification.

The reviewed source covers:

- P00–P01: course-domain, endpoint, authorization, migration, test and payment contracts are documented in the course-unification specification set. Course access derives from persisted Course ownership/enrollment; historical Classroom access remains constrained to compatibility paths.
- P02: the append-only `20261212173657_UnifyCourseAggregate` migration adds Course references and indexes, converts unlinked legacy Classrooms into draft Courses for review, maps legacy content only when exactly one Course is linked, and leaves ambiguous rows attached to their original Classroom. It does not fabricate financially meaningful `CourseEnrollment` rows from historical rosters.
- P03–P04: Course lifecycle and Content Manager approval are separate; teachers cannot self-publish, and Admin account management remains distinct from Content Manager moderation.
- P05: enrollment and wallet flows retain tuition snapshots, idempotency, lifecycle/date/capacity checks, refund/settlement rules, uniqueness and transaction handling in source.
- P06: Course-scoped schedules, notices, materials, assignments, submissions, exams, grading and results are implemented with persisted Course-owner/enrollment checks. Learner material delivery uses the scoped download flow.
- P12: SePay webhook authentication, expected destination-account validation, transfer-reference and amount validation, duplicate handling, late/mismatch reconciliation and transactional wallet/subscription settlement are present. LIVE payment readiness fails closed without enablement, API key and expected account; payout remains disabled.
- The API dependency pin for `Microsoft.Bcl.Cryptography` is `10.0.16`; the last recorded NuGet audit reported no vulnerable packages in API, UnitTests or IntegrationTests.

The migration SQL in [`LOCAL_MIGRATION_SCRIPT.sql`](LOCAL_MIGRATION_SCRIPT.sql) is a generated review artifact. It has not been applied to a database. No Cloud check in this handoff is represented as SQL Server evidence.

## Cloud evidence carried forward

These results are from the recorded implementation checkpoints and are not newly rerun in this handoff commit:

- Backend unit suite: PASS (503/503), using EF InMemory; this is not SQL integration evidence.
- SePay adapter/security targeted tests: PASS (3/3); these do not verify delivery by SePay Sandbox.
- Focused financial lifecycle/concurrency SQL integration: earlier PASS (6/6) against the documented isolated test setup. Local should rerun the current critical integration and migration acceptance against a newly identified Clean GUID database.
- Frontend typecheck, lint, build and Vitest results are recorded in `PROGRESS.md`; this handoff changes documentation only and does not claim new frontend verification.
- Cloud did not access or modify any database and did not initiate a real payment.
- `dotnet` is unavailable in the current Cloud shell. SQL Server migration/integration, Local .NET regression, authenticated Chromium QA and provider Sandbox are deferred to Local as authorized.

## Local verification checklist

Use only an isolated, newly identified `StudyAIDb_Clean_{GUID}` database for migration, integration, E2E and browser automation. Never point tests or migration at `StudyAIDb`, Demo, or an unknown database. Preserve existing Clean databases; cleanup may target only a database created by that run with a valid ownership manifest/token.

1. **Migration and schema**
   - Compare the generated `LOCAL_MIGRATION_SCRIPT.sql` with the checked-in EF migration chain and current model snapshot.
   - Apply it only to a fresh isolated Clean GUID database. Confirm migration history, schema/index/FK/check constraints, EF model parity, and before/after counts for Classrooms, rosters, Courses, enrollments, content and financial records.
   - Rehearse an approved legacy fixture separately. Confirm each legacy roster remains preserved and no enrollment/tuition entitlement is synthesized; verify ambiguous content references stay recoverable through their legacy Classroom IDs. Record database identity and evidence without student or financial PII.
2. **Backend regression and integration**
   - Run targeted .NET tests for Course lifecycle/authorization, enrollment capacity/date/idempotency/refund, materials/assignments/exams/results and the financial lifecycle/concurrency/schema cases.
   - Run migration and `DatabaseSafetyGuard` integration tests with the isolated target explicitly configured. Do not treat EF InMemory tests as SQL transaction, locking, migration or database-guard evidence.
3. **Chromium QA**
   - Verify API-backed learner, teacher, Content Manager and Admin sessions at desktop, tablet and mobile widths. Exercise Course access and owner boundaries, Content Manager moderation, Admin account/payment views, and ensure legacy Classroom write paths are retired while historical reads remain safe.
4. **SePay Sandbox**
   - With provider-approved Sandbox credentials, verify configured readiness and rejected missing/invalid credentials; valid and duplicate/reordered webhook events; wrong destination account, amount/reference mismatch, expired/cancelled order and concurrent delivery.
   - Confirm only a validated provider event settles once and writes one ledger credit/purchase. Do not send a live payment.

Record actual commands, database identity, results and any failures in `PROGRESS.md`. Do not mark a Local-only check PASS before it has run.
