# Current state

## Repository snapshot

- Workspace: `D:\TN`; repository `hthuyngan/STUDY_AI-`.
- Branch: `feature/content-manager-v3`.
- Local HEAD and last fetched origin branch HEAD: `a7c048472810de18c9de32d447a99b8c63c82b0a` (equal when inspected).
- Latest checkpoint documents: `CHECKPOINT_05.md`; `EXECUTION_STATUS.md` is stale and describes checkpoint 04 and no Antigravity work. Reconcile docs against source before treating any status claim as current.
- Git worktree: many tracked modifications and untracked files, including financial code/migrations/tests, content review docs, test results, `.playwright-cli/`, `output/`, release artifacts and other evidence. Nothing was staged by this planning pass. Inspect fresh status before any write or commit.
- Previous documentation records demo migration rehearsal on `StudyAIDb_Demo` and isolated test DB name `StudyAIDb_Clean_394d153843894bf6a59d8b302375d277`. These are historical notes; independently verify environment/database identity before any future DB operation.

## Classification

| Area | Classification | Evidence/current limit |
|---|---|---|
| Auth, RBAC, account/admin/teacher management, curriculum/content/question bank/classrooms/student learning/AI/support/ivory-sage UI | Preserve / presumed delivered | Explicit preserve inventory in owner instruction; do not re-audit absent defect or dependency. |
| Content Manager direct publish and legacy four-eyes removal | Implemented; parity not accepted | Prior checkpoints claim direct publishing in primary routes; legacy governance validation/copyright/snapshot parity remains open. |
| Teacher course self-publish, classroom/exam/assignment foundations, wallet access, VIP wallet purchase | Existing functionality; preserve | Source includes these paths; only verify direct dependency/regression at final acceptance. |
| Shared Wallet/WalletTransaction, PaymentOrder, BankAccountConfig, FinancialAuditLog | Existing foundation | Defined in `FinancialEntities.cs` and configured by `StudyAIDbContext`; inspect indexes/constraints before amendments. |
| Demo top-up and demo withdrawals | Implemented in dirty source; not accepted | `FinancialService.cs`, `PaymentsController.cs`, `StudentWalletPage.tsx`; ensure safety guards and tests. |
| VietQR instructions and automatic confirmation | Partial | Provider adapter creates QR instructions; QR does not confirm settlement. Current controller exposes transfer report, not a verified webhook contract. Do not call this auto-confirmation. |
| Course enrollment, held tuition, settlement, cancellation refunds | Implemented in dirty source; not accepted | `CourseFinanceService.cs`, `CourseEnrollment`, migration `20261210040523_AddCourseEnrollmentHeldTuition`; analyze data modeling and races/idempotency. |
| Withdrawal persistence/UI | Implemented in dirty source; Demo only | `WalletWithdrawal`, migration `20261210041251_AddWalletWithdrawals`; LIVE payout disabled. |
| Admin financial view | Read-only foundation | `AdminWalletsPanel.tsx`, payments admin routes; prove transaction filters/new transaction visibility and no write routes. |
| Teacher immediate exam publish and result publication choice | Partially present | Create sets `draft` and `PublishResults=false`; status endpoint accepts publish/results flag. User wants create/open immediately and auto-score publication selection; check lifecycle/result visibility and FE. |
| AI runtime acceptance, full UAT, browser responsive QA, migration rehearsal for current dirty schema | Pending | Do not infer acceptance from old build/test results. |

Previous checkpoint-reported tests are historical evidence only: targeted tests/builds reportedly passed; an old integration expectation for the removed admin bank-account PUT route failed. Re-run relevant validation after implementation on an isolated Clean DB.
