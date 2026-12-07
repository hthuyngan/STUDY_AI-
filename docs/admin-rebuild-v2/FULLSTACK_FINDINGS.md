# Independent Full Stack Findings

Review target: FE `2a00851301e0d62488de6a25fd69f6c56a5cea57`; BE `b9e37c61fad1fae0bc3047fab4db0c58ce408533`. Findings deduplicated by root cause. File/line references are from reviewed source.

## P1 — F01: Concurrent refund requests can exceed refundable amount

- **Evidence:** `backend/src/StudyAI.Api/Features/Payments/RefundFoundation.cs:94-114` sums existing non-rejected requests, compares the total, then inserts with `SaveChangesAsync`. The entity has a RowVersion (`:47-48`), but this path does not update a shared concurrency-controlled order or reserve amount. Concurrent distinct idempotency keys can both observe the same remaining balance and insert over the order amount.
- **Impact:** Aggregate approved/requested refund exposure may exceed confirmed payment amount; execute is currently safely gated, reducing immediate monetary impact.
- **Reproduction:** Against an isolated test DB, concurrently submit distinct valid refund requests whose combined amounts exceed one confirmed order while each individually fits; assert total active requested amount never exceeds order amount.
- **Fix/acceptance:** Add an atomic reservation/serialization strategy and DB invariant; concurrent test must prove one request conflicts or total is bounded. Preserve execute gate until policy and authorization are defined.
- **Owner/dependency:** Backend; isolated SQL Server test environment.

## P1 — F02: Required acceptance evidence is incomplete and reports conflict

- **Evidence:** `FINAL_QA_REPORT.md` records 403/404 unit tests and pending EF model changes; older `FINAL_BACKEND_ACCEPTANCE.md` says ready. `FRONTEND_HANDOFF.md` records browser/live acceptance BLOCKED. In this environment `dotnet --info` returns command not found. SQL verification is an older read-only report with no current independent query.
- **Impact:** Authorization, migrations, financial concurrency and real UI-to-API behavior are not established at the reviewed SHA/environment; the implementation cannot be approved as accepted.
- **Reproduction:** Run current backend build/unit/integration/EF checks against isolated `StudyAIDb_Clean_{GUID}`, then authenticated browser workflows at supported breakpoints. Do not use StudyAIDb.
- **Fix/acceptance:** Publish SHA-matched full-suite results with failures resolved, EF model check clean, and browser/API evidence; update stale readiness reports and review verdict.
- **Owner/dependency:** Backend and QA; .NET SDK, isolated SQL Server, authenticated test environment.

## P2 — F03: Refund UI cannot complete the refund workflow

- **Evidence:** `RefundFoundation.cs:130-134` always throws a policy-gate conflict for execute; `:184-210` exposes list/reject/execute, but no FE refund review view is implemented (`PaymentsManagement.tsx` maps real supported finance tabs per handoff).
- **Impact:** Admin cannot process or reject requests through the current UI; monetary refund is intentionally unavailable.
- **Reproduction:** Submit a learner request; inspect Admin finance UI; API execute returns conflict by design.
- **Fix/acceptance:** First obtain explicit refund policy/authorization rules; then implement audited, idempotent, bounded execution and UI. Until then label refund as unavailable and do not imply completion. No policy should be invented during implementation.
- **Owner/dependency:** Product/business policy, Backend, Frontend.

## P2 — F04: Refund request/rejection audit coverage is not shown

- **Evidence:** `RefundFoundation.cs:101-114` creates requests and `:141-152` changes status/reviewer/note, with no `IAuditWriter` call in these paths. Financial mutation audit exists elsewhere, but this workflow has no equivalent audit evidence in the inspected service.
- **Impact:** Sensitive administrative decisions lack the staff audit trail required by the implementation plan.
- **Reproduction:** Create/reject a request in isolated tests and inspect audit records; no refund action is written by these methods.
- **Fix/acceptance:** Add actor/action/entity/old-new state audit within the same transaction; verify request, rejection and eventual execution audit records.
- **Owner/dependency:** Backend.

## P2 — F05: Account status changes do not accept a reason

- **Evidence:** `AdminUsersController.cs:66-70` binds `UpdateStatusRequestDto`; current API contract and FE mapping confirm its payload contains status only. No reason is passed to this action.
- **Impact:** Admin status actions cannot capture the requested reason in UI/API audit context.
- **Reproduction:** Inspect the status PATCH DTO and FE request body; only status is accepted.
- **Fix/acceptance:** Extend a versioned/compatible request with reason, persist it in audit, and test required/optional policy plus authorization. Keep existing no-self-lock/final-admin guards.
- **Owner/dependency:** Backend and Frontend; confirm business rule for reason requirement.

## P2 — F06: No global wallet listing in Admin finance

- **Evidence:** User wallet endpoint is scoped to `users/{userId}/wallet`; finance contract exposes order/reconciliation/audit but no all-wallet listing. FE handoff notes the omission.
- **Impact:** Finance staff cannot review wallet balances/ledger across users from the finance area.
- **Reproduction:** Inspect registered Admin routes and PaymentsManagement API calls; none enumerate wallets globally.
- **Fix/acceptance:** Define least-privilege, paged/filterable read API with privacy controls and tests; render only API-backed data. Avoid direct balance edits.
- **Owner/dependency:** Backend and Frontend; finance access policy.

## P2 — F07: Subscription duration and complete subscriber pagination are absent

- **Evidence:** `SubscriptionsController.cs:78-81` PlanCreate/PlanUpdate have monthly price/quota/benefits/status and no term; `SubscriptionsService.cs:45,72,80` uses fixed `Take(50)`/`Take(500)` caps, with no pagination contract for subscribers.
- **Impact:** Admin cannot define independent plan duration or reliably inspect all subscribers/history at scale.
- **Reproduction:** Read DTOs and overview queries; no duration field or page arguments.
- **Fix/acceptance:** Define duration semantics and backward-compatible snapshot migration with product approval; expose paginated overview/history and FE paging. Test expiry and old purchase snapshots.
- **Owner/dependency:** Backend and Frontend; subscription policy.

## P2 — F08: Learner course metadata has no enrollment/purchase workflow

- **Evidence:** `TeacherCoursesService.cs:87-89` lists approved courses; route contract has only `GET /api/v1/student/courses`. Separate classroom enrollment (`TeacherStudentsService`) is not an enrollment/purchase for `TeacherCourse`.
- **Impact:** Learners can discover approved teacher courses but cannot enroll or purchase them through this workflow.
- **Reproduction:** Inspect StudentCoursesController routes and search service usage; no course enrollment action exists.
- **Fix/acceptance:** Define enrollment/payment policy, then add owner-safe/idempotent API and UI. Do not imply paid course access from metadata visibility.
- **Owner/dependency:** Product, Backend, Frontend.

## P3 — F09: Frontend lint count is inconsistent across handoff docs

- **Evidence:** `FRONTEND_HANDOFF.md` says 11 warnings, while `FRONTEND_TEST_REPORT.md` and `FRONTEND_IMPLEMENTATION_STATUS.md` say 10.
- **Impact:** Small auditability issue; warning ownership cannot be reconciled from docs alone.
- **Reproduction:** Compare the two SHA-matched reports; no fresh lint run possible as part of this review turn.
- **Fix/acceptance:** Use one current command output and record the same count/commit in all handoff docs.
- **Owner/dependency:** Frontend.
