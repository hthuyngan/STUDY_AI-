# Frontend implementation plan

Preserve the ivory/sage design system, current page shells, cards and separated tabs. Change only screens on affected flows. Inspect actual navigation and callers before adding route/component.

| Role/screen | Existing component | Required behavior | States/responsive |
|---|---|---|---|
| Student wallet | frontend/src/student/StudentWorkspace.tsx, StudentWalletPage.tsx | Reuse wallet, transactions, payment mode/orders/VietQR/Demo/withdrawal APIs. Distinguish QR instruction, user report and confirmed credit. Label simulated activity. | Loading, empty, error, unknown outcome; stack at 375, compact 768. |
| VIP | frontend/src/student/StudentSubscriptionPage.tsx | Keep plan cards/tabs and wallet checkout; refresh balance/entitlement after purchase; explain insufficient funds. | No unavailable provider controls. |
| Student courses | frontend/src/student/StudentCoursesPage.tsx | Existing course list/enroll; show price/balance, handle 409 and success/access. Prevent duplicate clicks. | Preserve catalogue layout and selection after errors. |
| Teacher wallet | Locate current route with rg wallet in frontend/src/teacher | Reuse same user wallet. If absent, add minimal route/component in existing shell for balance, Demo withdrawal and history. | Same states as Student; no separate teacher wallet. |
| Teacher course finance | frontend/src/teacher/TeacherCoursesPage.tsx | Existing roster/complete/cancel controls; show held tuition and settlement state, refresh wallet after completion, confirm cancellation. | Disable duplicate requests and conflicting terminal actions. |
| Teacher exam/results | TeacherAssignmentsPage.tsx and route-discovered exam component | Create and open immediately; explicit auto-graded result publication choice; preserve manual grading. | Clearly display open/closed and result visibility. |
| Admin finance | frontend/src/PaymentsManagement.tsx, AdminWalletsPanel.tsx | Keep read-only; show new ledger types/withdrawals if query supports; remove stale manual review assumptions. | Pagination, empty/error/loading, no write controls. |
| Admin user detail | frontend/src/UserManagement.tsx | Preserve wallet balance and ledger detail; normalize new types and protect bank destination PII. | Responsive paged list. |

Browser QA: affected finance/exam/content flows at 1440/768/375; check overflow, keyboard focus, loading/error/empty states and role visibility. No unrelated redesign.
