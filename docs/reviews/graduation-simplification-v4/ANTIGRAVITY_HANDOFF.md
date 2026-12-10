# AITutor V4 — Antigravity Handoff

Updated: 2026-12-10 (Asia/Bangkok)

## Workspace

- Repository: `D:\TN` (`hthuyngan/STUDY_AI-`)
- Branch: `feature/content-manager-v3`
- Local HEAD and fetched `origin/feature/content-manager-v3`: `a7c048472810de18c9de32d447a99b8c63c82b0a` (equal)
- Checkpoint reference: 05. Do not reset or checkout the reference SHA; continue from current source and dirty worktree.
- AGENTS.md now assigns AITutor V4 implementation to Antigravity. Database safety, Git discipline, and single-writer rules remain in force.

## Worktree handoff

- The worktree is heavily modified and contains both incomplete V4 changes and pre-existing user/evidence artifacts. Nothing was staged, reset, stashed, or discarded. Review `git status --short` before editing and preserve unrelated paths.
- Current finance implementation edits include the existing wallet/payment services and models, Demo withdrawal APIs/UI, paid course enrollment/held tuition/settlement/refund service and migrations, provider adapters, teacher/student finance UI, and associated tests. Treat these as in-progress, not accepted.
- `backend/src/StudyAI.Api/Migrations/20261208162226_RemoveStudentNotes.cs` was changed to archive the legacy table as `user_study_notes_archive` and fail closed if the archive already exists. Existing history was preserved.

## Database and verification evidence

- `StudyAIDb` was not used for tests or financial changes. Do not run any tests, migration, seed, or startup auto-migration against it.
- Demo migration rehearsal was applied to `StudyAIDb_Demo`, whose migration history now ends at `20261210041251_AddWalletWithdrawals`. `user_study_notes_archive` retained its one existing row; CHECKDB and CHECKCONSTRAINTS passed. This is a Demo DB only, not the primary database.
- Isolated test DB recorded at `docs/reviews/graduation-simplification-v4/financial-test-database.txt`: `StudyAIDb_Clean_394d153843894bf6a59d8b302375d277`. Re-verify connection safety before each DB-backed operation. Integration fixtures may create an additional GUID Clean database.
- Targeted finance/provider/teacher unit tests passed 18/18. Frontend typecheck, test (19/19), and build passed earlier; rerun on final source. Backend build passed earlier.
- Latest attempted `AdminPaymentsIntegrationTests` failed because the legacy test expects removed Admin bank-account write API (`PUT`, actual 405). Its manual Admin payment-review expectations also conflict with the approved read-only Admin and automatic-confirmation direction. Update tests to current behavior and test financial effects on an isolated Clean DB.
- Generated `demo-upgrade.sql` contains additive/archive operations, but direct `sqlcmd` execution failed due SQL Server batch/compile behavior. EF migration application succeeded. Do not report the raw script execution as passed; repair or document the script and rehearse the supported path.
- LIVE VietQR confirmation and payout are unavailable; do not claim LIVE readiness or perform real-money transactions. Complete Demo Mode first. QR image alone and user “transfer reported” are not proof of receipt.

## Continue from here

1. Inspect latest checkpoint/status plus actual source and git history; do not repeat completed features or overwrite dirty work.
2. Finish finance end-to-end: safe confirmation boundary, unified wallet/ledger, VIP wallet entitlement, paid enrollment/held tuition, owner-only settlement/refund, Demo withdrawal and read-only Admin visibility.
3. Fix the stale integration test and add/complete isolated integration coverage for balances, idempotency, ownership, concurrency, ledger, Demo/Live isolation, and migrations.
4. Finish outstanding legacy content governance parity, teacher exam/result behavior, and AI runtime acceptance only where still missing; preserve completed modules.
5. Run final full regression, browser QA at 1440/768/375, and cross-role Demo UAT. Produce truthful migration, financial, Demo, provider setup, walkthrough, and final acceptance reports. Commit/push only reviewed V4-owned paths; never sweep unrelated artifacts into commits.

No final acceptance is claimed at handoff.
