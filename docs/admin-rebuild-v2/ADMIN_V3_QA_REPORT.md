# ADMIN V3 TARGETED QA REPORT

- **Tested Commit SHA:** `d21f6e3dbf253105391d2fe4024b5aab848151ee`
- **Branch:** `feature/admin-v2-backend`
- **Verdict:** **PASS — V3-F01 CLOSED**

## Working Tree State
Working tree có 5 file Content Manager integration tests đang sửa dở (ngoài phạm vi Admin V3, đã giữ nguyên): `ContentManagementIntegrationTests.cs`, `CurriculumLifecycleIntegrationTests.cs`, `LessonCompositionIntegrationTests.cs`, `QuestionBankIntegrationTests.cs`, `StudyAIApiFixture.cs`.

## Kết quả kiểm thử
- **Backend Build (`StudyAI.sln`):** **PASS** (0 errors, 26 warnings).
- **EF Core Pending Model Changes (`DOTNET_ROOT="C:\Program Files\dotnet"`):** **PASS** (`No changes have been made to the model since the last migration.`).
- **Full Unit Tests (`StudyAI.UnitTests`):** **PASS** after V3-F01 fix; see closing result below.
- **Route discovery test:** **PASS** after registering `GET api/v1/admin/wallets` as an approved extension. The controller is protected by `[Authorize(Policy = "AdminOnly")]`.
- **Financial, Refund & Admin SQL Integration Tests (`StudyAIDb_Clean_{GUID}`):** **89/90 PASS, 1 FAIL, 0 SKIPPED**.
  - Toàn bộ Financial, Refund, Wallet, Subscription, Course, User, AI Provider tests: **89/89 PASS**.
  - 1 Fail thuộc Content Manager (`QuestionBankIntegrationTests.RBAC_Content_Primacy_Admin_And_Learner_Cannot_Approve_Or_Publish_Questions`).

## Trạng thái RM00–RM05
- **RM00 (Refund mapping & migration):** PASS.
- **RM01 (Refund concurrency):** PASS (SQL Server `StudyAIDb_Clean_{GUID}`).
- **RM02 (Refund audit):** PASS.
- **RM03 (Account status reason):** PASS.
- **RM04 (Global wallet API):** PASS (API + SQL), including approved route registration and admin authorization.
- **RM05 (Subscription pagination):** PASS. Lưu ý Codex Cloud: `GET /api/v1/subscriptions/purchases` đổi từ array sang `{ items, page, pageSize, total, totalPages }`.

## V3-F01 Closure

- Added `GET api/v1/admin/wallets` to `approvedExtensions`; expected action descriptor count now derives as 236 baseline + approved extensions.
- Route discovery test: PASS. Full unit suite: **407/407 PASS, 0 FAIL, 0 SKIPPED**.
- SQL integration tests were not rerun for this route-contract-only change.
