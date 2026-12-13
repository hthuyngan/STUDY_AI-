# Cloud implementation handoff — 2026-12-13

## Delivered in this Cloud continuation

- Fixed the transitive `Microsoft.Bcl.Cryptography` advisory by pinning the API dependency to `10.0.16`. The NuGet vulnerable-package scan reports no vulnerable packages in the API, unit-test, or integration-test projects.
- Hardened SePay readiness behavior: LIVE top-up and subscription orders now fail closed with HTTP 503 until SePay is enabled and the webhook API key exists. `/api/v1/payments/mode` now exposes `topUpsEnabled`, so callers can distinguish Demo top-up from configured LIVE top-up.
- Corrected the learner wallet UI to show top-up for configured Demo/LIVE modes and explain when LIVE payments are unavailable. Withdrawal controls are rendered only in the Demo mode that supports them; LIVE payout remains disabled.
- Generated [`LOCAL_MIGRATION_SCRIPT.sql`](LOCAL_MIGRATION_SCRIPT.sql) from the checked-in EF migration source. It is a review artifact only; Cloud did not apply it to any database.
- Continued previously committed P00–P11 source work on this branch (course aggregate/access, teacher materials and roster projections, schedules/dates, exams/results, and role-specific UI). The checked-out repository still has open requirements and Local-only acceptance; this handoff does not declare P00–P12 complete.

## Cloud verification

- `dotnet build backend/StudyAI.sln --no-restore -m:1`: PASS, 0 errors, 41 existing warnings.
- Targeted .NET unit tests (JWT, payment adapters/controller, financial service, course publication, exam workflow, and course attempt access): PASS, 38/38. Tests used in-memory unit-test contexts only; they are not SQL integration evidence.
- `dotnet list backend/StudyAI.sln package --vulnerable --include-transitive`: PASS, no vulnerable packages reported for all three projects.
- Frontend `npm run typecheck`: PASS.
- Targeted ESLint on `src/student/StudentWalletPage.tsx`: PASS.
- Frontend `npm run lint`: PASS with 5 pre-existing warnings in unrelated files.
- Frontend `npm run build`: PASS; Vite reports large bundle chunks (existing build warning).
- Frontend `npm run test -- --run`: PASS, 25/25 tests across 3 files.
- SQL Server integration was not run: Cloud cannot obtain the SQL Server image (MCR returned Forbidden). No image pull was retried, and no database was connected to, created, migrated, or modified. No InMemory result is represented as SQL integration.
- SePay has no Cloud credentials/account available. No live payment was sent; webhook sandbox/real-provider behavior remains unverified.

## Local acceptance runbook

All database actions below must target a newly created or explicitly provisioned isolated database named `StudyAIDb_Clean_{GUID}`. Never point test, migration, E2E, or browser automation to `StudyAIDb`, Demo, or an unknown database. Preserve any pre-existing Clean databases; use the repository fixture's current-run ownership manifest/token cleanup only.

1. **Preflight and migration review**
   - Review every SQL statement in `LOCAL_MIGRATION_SCRIPT.sql` and the migration IDs against the checked-in `backend/src/StudyAI.Api/Migrations/` files.
   - Create a fresh isolated SQL Server database with a unique GUID name, record its identity, and back up the empty target.
   - Apply the generated SQL explicitly to that isolated target using the Local SQL Server tooling. Then verify all migration IDs in `__EFMigrationsHistory`, schema constraints/indexes, and zero pending EF model changes. Do not apply the script to a production/development DB.
   - For upgrade validation, restore an approved synthetic legacy backup into a separately isolated Clean GUID database; capture before/after row counts, FK/orphan/dedupe reports, access entitlements, and financial ledger/order totals. Rehearse rollback through restore, not ad-hoc destructive deletes.
2. **SQL integration and migration tests**
   - Set `ConnectionStrings__DefaultConnection` to a verified isolated `StudyAIDb_Clean_{GUID}` test database and run focused integration groups: `FinancialLifecycleIntegrationTests`, `FinancialConcurrencyIntegrationTests`, course enrollment/date/ownership/material/assignment/exam authorization, `CleanDatabaseMigrationIntegrationTests`, and `DatabaseSafetyGuardTests`.
   - Run the complete integration suite only against an isolated, identified Clean GUID database. The fixture auto-provisions only when Local `.\SQLEXPRESS` is available and records ownership metadata; otherwise configure the unique Clean test DB. Capture the database identity and test results. Never alter the fixture guard to bypass safety.
3. **Browser QA, four roles**
   - Start API and frontend against a disposable/local configuration backed only by an isolated Clean GUID database and non-production provider credentials. Create separate learner, teacher, Content Manager, and admin test accounts.
   - In Chromium at desktop, tablet, and mobile widths, verify sign-in/RBAC; learner catalog, enrollment/access, lessons, assignments/exams/results, wallet states; teacher course create/edit/submit, materials, schedule, roster, assignments/exams/grading; Content Manager review/approve/reject; admin users/content/payments/reconciliation views. Confirm cross-course access is denied and no private learner identifiers appear in roster responses.
   - Capture screenshots and console/network errors without tokens, secrets, or student PII. Browser QA is not complete until all four roles use real API-backed sessions.
4. **E2E and SePay**
   - Run the repository's approved E2E/Playwright scenarios only with a newly owned `StudyAIDb_Clean_{GUID}` and an ownership manifest/token. Confirm setup logs the database name before any writes and cleanup can drop only the database created by that run.
   - Verify SePay using official sandbox/test credentials or a provider-approved non-money test path: valid/invalid API key, duplicate/reordered webhook events, amount/reference/account mismatch, expired/cancelled order, and concurrent delivery. Assert only a verified event atomically confirms an order and writes one ledger credit. Do not send a live payment as a test.
   - Confirm production payout remains disabled and Demo confirmation cannot be reached against LIVE or any non-Clean DB.

## Outstanding acceptance

- Complete phase-by-phase requirement review for P00–P12 against the execution order and resolve remaining source gaps; P13–P14 plus full regression/performance/security/final acceptance remain outside this Cloud verification batch.
- Run the Local SQL integration, fresh/legacy migration rehearsal, four-role browser QA, E2E, and SePay sandbox checks listed above. Record actual database identities, results, failures, and evidence in `PROGRESS.md` before acceptance.
- No phase or full-stack final acceptance is claimed by this handoff.
