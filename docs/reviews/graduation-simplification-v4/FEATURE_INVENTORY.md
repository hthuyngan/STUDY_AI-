# Feature Inventory — Initial Baseline

This inventory is a source-backed starting point. It records observed implementation surfaces and acceptance evidence; it is not a claim of end-to-end acceptance.

| Area / role | Existing implementation | V4 disposition | Open work |
|---|---|---|---|
| Authentication / all roles | Existing role guards and backend authorization; four role shells are present. | KEEP | Audit dead controls and actual workflow/API mapping without weakening backend policies. |
| Admin / payments | `AdminWalletsPanel.tsx`, `PaymentsManagement.tsx`, `RefundRequestsPanel.tsx`, payment controllers/query service. | SIMPLIFY (UI partial) | Admin finance screens now expose only read queries for balances/ledger, payment/late-transfer history, refunds, reconciliation and audit; all confirmation, rejection, bank-account editing and late-transfer resolution controls were removed. Server endpoints remain for compatibility and still need a backend permission-policy review. |
| Student / wallet | `StudentWalletPage.tsx`; Wallet + WalletTransaction; VietQR order and transfer-report/cancel/status APIs. | SIMPLIFY | QR/order creation is distinct from actual receipt; replace user-facing manual confirmation expectation with provider confirmation; refresh wallet after confirmed event. |
| Student / subscriptions | `StudentSubscriptionPage.tsx`, `SubscriptionsService`, `BuyWithWalletAsync` and legacy payment-order checkout. | MERGE | Make wallet the only new VIP purchase path; preserve old order/purchase history and define expiry/renewal behavior. |
| Teacher / courses and classes | `TeacherCoursesPage.tsx`, `TeacherCoursesService`, `TeacherClassroomsPage.tsx`, existing ownership and approval model. Owner-only self-publish now validates course fields and records audit; legacy submit route remains. | FIX (partial) | Connect a single canonical paid enrollment object to a classroom; retain legacy course/class reads and verify the full workflow. |
| Teacher / wallet, settlement, withdrawal | No complete Teacher wallet lifecycle found in the initial inventory. | ADD | Wallet balance/holds, paid enrollment ledger references, owner-only settlement, withdrawal state machine and payout readiness. |
| Content Manager | V3 content pages and lifecycle; R02 report has 233 historic draft questions, 34 old assessments, and snapshots/attempts preserved; 6 question + 5 assessment drafts imported pending human review. | SIMPLIFY | New owner-approved single-author publish workflow, backend validation, assessment readiness without bypass; preserve old lifecycle read compatibility. |
| AI / Admin and learners | AI Provider V3 management and runtime readiness indicators; front end has `isReady`/`isConfigured` checks. | FIX | Ensure `GenerationVerified` is not a Student generation gate; verify persisted config/restart and Teacher/Content runtime; activity status only from successful real requests. |
| Learning / Student | Lessons, practice, assessments, AI, progress and support are present. | KEEP / SIMPLIFY | Hide unusable assessments; provide concise empty/unavailable states; preserve quota on failures and avoid abnormal history blocking new learning. |
| Payment infrastructure | Existing `PaymentOrder` has 30-minute expiry, idempotency, bank snapshots and manual Admin verification; no payout integration identified. | SIMPLIFY / ADD | Separate QR, confirmation webhook and payout capabilities; DEMO isolation and explicit LIVE unavailability until real provider configured. |

## Evidence consulted

- `docs/reviews/full-system-remediation/FINAL_ACCEPTANCE_REPORT.md`
- `docs/reviews/full-system-remediation/FINANCIAL_INTEGRITY_REPORT.md`
- `docs/verification/FINANCIAL_CONCURRENCY_REPORT.md`
- `backend/src/StudyAI.Api/Models/FinancialEntities.cs`
- `backend/src/StudyAI.Api/Features/Payments/FinancialService.cs`
- `frontend/src/student/StudentWalletPage.tsx`
- `frontend/src/student/StudentSubscriptionPage.tsx`
- `frontend/src/AdminWalletsPanel.tsx`
- `frontend/src/teacher/TeacherCoursesPage.tsx`

## Inventory limitations

Full menu/button/API census and visual checks for all roles have not yet been performed. Existing acceptance reports are historical evidence at their recorded SHAs; they do not verify the current dirty worktree or establish provider LIVE support.
