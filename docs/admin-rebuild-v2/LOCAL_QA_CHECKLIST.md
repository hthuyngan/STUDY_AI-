# Local QA Checklist — Admin V2 Review

Run only in an isolated environment. Root `AGENTS.md` prohibits automated test/migration/seed/reset activity against `StudyAIDb`.

## Backend (BLOCKED in this review environment)

- [ ] Install/use supported .NET SDK; record `dotnet --info` and target SHA.
- [ ] Configure explicit isolated `StudyAIDb_Clean_{GUID}` connection; verify guard rejects missing/production-like connection.
- [ ] `dotnet build backend/StudyAI.sln --no-restore`.
- [ ] Run all unit tests; investigate previously reported architecture failure.
- [ ] Run full integration suite, including financial schema/concurrency, on isolated SQL Server only.
- [ ] Run EF pending-model-changes check and inspect migration SQL/snapshot/designer consistency.
- [ ] Add/run refund race test (F01) and audit assertions (F04).
- [ ] Run non-admin 401/403 and IDOR/ownership checks for user, finance, subscription, AI and course endpoints.
- [ ] Never connect this checklist to production `StudyAIDb`; do not use real payment rails or AI secrets.

## Frontend

- [x] Historical current-checkpoint `npm run build`: PASS.
- [x] Historical current-checkpoint `npm run typecheck`: PASS.
- [x] Historical current-checkpoint `npm run test`: PASS, 10/10.
- [ ] Reconcile lint warning count in handoff; report records 10 while handoff records 11.
- [ ] Run browser acceptance at 375, 768 and 1440 px with authenticated test accounts and API; retain redacted screenshots.
- [ ] Verify Student/Teacher/Admin role routing and 401/403 UI behavior in browser.
- [ ] Verify loading, empty, error, confirmation, retry and duplicate-submit behavior against test backend.

## Release evidence

- [ ] Update all reports with exact commit SHA, command, environment and result.
- [ ] Keep live AI blocked unless an approved secret-backed environment is provided; never commit/log key material.
- [ ] Keep payment/refund tests synthetic and isolated; no real financial transaction.
- [ ] Re-review open findings and update `FINAL_FULLSTACK_REVIEW.md` verdict before any merge decision.
