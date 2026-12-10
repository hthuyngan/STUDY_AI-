# Ordered implementation backlog

Use one writer. Independent analysis can be parallel; no concurrent edits to migrations, context, snapshot or controllers.

| ID | Goal and files | Tests/acceptance | Dependency/commit gate |
|---|---|---|---|
| V4-F01 | Harden FinancialService.cs, CourseFinanceService.cs, FinancialEntities.cs, StudyAIDbContext.cs, IApplicationDbContext.cs. Verify unique wallet/user and ledger refs, atomicity, concurrency; avoid new tables absent proof. | Unit + SQL Clean DB concurrency; balance=ledger, no negative/duplicate posting. | First; commit exact foundation paths. |
| V4-F02 | PaymentsController.cs, PaymentProviderAdapters.cs, FinancialService.cs. Strict Demo DB guard, simulated confirmation once, separate QR from receipt. | Valid/invalid/duplicate/mismatch event; Demo isolation. Keep LIVE off. | F01; commit provider boundary. |
| V4-F03 | Existing VIP wallet service/route and StudentSubscriptionPage.tsx. Atomic debit + purchase + subscription + idempotency. | Sufficient/insufficient/retry/concurrent purchase + entitlement. | F01; no checkout redesign. |
| V4-F04 | CourseFinanceService.cs and teacher/student course endpoints. Link existing course access, snapshot price/owner, free/paid. | Duplicate, self, unpublished, insufficient and owner checks. | F01, published course. |
| V4-F05 | CourseFinanceService.cs. Owner-only completion/cancel and one-time settlement/refund, reconciliation. | Concurrent repeat, after-settlement cancel, student/teacher ledger. | F04. |
| V4-F06 | FinancialService.cs, PaymentsController.cs, models/migration only if needed, Student/Teacher wallet UI. Demo hold/succeeded/failed/unknown; LIVE disabled. | Insufficient, retry, ownership, failure refund once, timeout hold. | F01/F02; migration rehearsal. |
| V4-F07 | StudentWalletPage, StudentCoursesPage, StudentSubscriptionPage, TeacherCoursesPage, teacher wallet route if needed, PaymentsManagement, AdminWalletsPanel. | FE tests/typecheck/build; admin no mutation controls. | F02-F06; commit role slices. |
| V4-C01 | Actual legacy governance endpoints/services found by route search; preserve validation, copyright, snapshots, RBAC/history; remove only mandatory reviewer. | Parity test per publish family, no fabricated reviewer. | Independent; preserve completed routes. |
| V4-T01 | TeacherWorkspaceService/Controller/DTO, TeacherExamResultsService and teacher UI. Immediate open and auto-result choice; manual grading stays. | Ownership, source readiness, release true/false, manual score visibility. | Independent. |
| V4-A01 | Existing AI runtime/provider configuration and tutor UI. Runtime smoke/error/privacy only. | Safe configured-provider smoke, no secrets. | Independent. |
| V4-Q01 | EF migrations/snapshot. Fresh+upgrade Clean DB rehearsal. | No pending model changes, DBCC and financial invariants. | After schema. |
| V4-Q02 | Create backend/tests/StudyAI.IntegrationTests/FinancialLifecycleIntegrationTests.cs if absent; repair stale AdminPaymentsIntegrationTests. | Full financial cases in 11, Clean GUID only. | F01-F06, Q01. |
| V4-Q03 | Browser finance, exam, content-parity and cross-role Demo UAT. | 1440/768/375, no real-money. | F07, C01/T01, Q02. |
| V4-D01 | FINAL_ACCEPTANCE_REPORT.md and exact-path commit/push. | Complete checklist evidence. | All gates. |

Critical path F01→F02/F03→F04→F05→F06→Q01→Q02→F07/Q03→D01. No source-edit parallelism is advised in this dirty shared worktree.
