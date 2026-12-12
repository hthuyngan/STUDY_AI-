# API impact matrix (to validate in full audit)

| Area | Current evidence | Target change / verification |
|---|---|---|
| Teacher course authoring | `TeacherCourse` has status/reviewer and optional `ClassroomId` | Define course-scoped content APIs and ownership; remove class prerequisite; validate lifecycle and row-version conflicts |
| Admin course review | Existing admin course controllers are referenced by current project docs; exact routes/permissions require source inventory | Transfer review actions to Content Manager; remove admin review authority server-side; retain platform administration only |
| Learner catalog/enrollment | `CourseEnrollment` exists; finance service also uses `ClassroomStudents` | Unified free/paid enrollment, duplicate protection, entitlement check, course-scoped learning routes |
| Teaching workspace | ClassroomId appears across teaching entities and services | Migrate all materials, assignments, announcements, submissions, grading and analytics routes/contracts to course membership semantics |
| Payment orders | `POST /api/v1/payments/orders`, order list/detail, VietQR instructions | Add provider-backed order and authenticated webhook/status reconciliation; never trust browser return or QR display |
| Demo confirmation | `POST /api/v1/payments/orders/{id}/demo-confirm`, Demo/Testing guarded | Ensure unavailable in production and visibly labeled in Demo; remove when approved operationally |
| Wallet purchase | `POST /api/v1/payments/subscriptions/wallet` | Preserve wallet ledger and idempotency; verify new payment credits once before wallet purchase |
| Payout/withdrawal | Current controller reports live payout unavailable | Keep unavailable absent separately approved payout provider, legal review and explicit authorization |

Antigravity must enumerate exact current routes, request/response shapes, clients, OpenAPI contracts and authorization policy before changes. Update versioning/compatibility notes and contract tests accordingly.
