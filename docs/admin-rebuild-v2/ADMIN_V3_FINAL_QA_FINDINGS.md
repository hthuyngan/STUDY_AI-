# ADMIN V3 FINAL QA FINDINGS & CLOSURE

- **F01 (Refund concurrency):** **CLOSED** — `FinancialConcurrencyIntegrationTests` & `Refund` tests PASS trên `StudyAIDb_Clean_{GUID}`.
- **F02 (Acceptance evidence):** **CLOSED** — 407/407 UnitTests, 16/16 Frontend Vitest, 89/89 Admin/Financial SQL tests PASS.
- **F03 (Refund workflow policy gate):** **DEFERRED — BUSINESS POLICY** — `pending_policy_gate` được giữ nguyên, không có execute endpoint/UI.
- **F04 (Refund audit):** **CLOSED** — Create/reject refund ghi audit log nhất quán trong transaction.
- **F05 (Account status reason):** **CLOSED** — Hỗ trợ reason, session revocation, audit log, bảo vệ Admin cuối & tự khóa.
- **F06 (Global wallet listing):** **CLOSED** — `GET /api/v1/admin/wallets` PASS và đã đăng ký trong `ControllerRouteDiscoveryTests`.
- **F07 (Subscription pagination):** **CLOSED** (chính sách theo tháng giữ nguyên; custom duration **DEFERRED — BUSINESS POLICY**).
- **F08 (Course enrollment):** **DEFERRED — BUSINESS POLICY** (chưa triển khai nghiệp vụ mua/enrollment khóa học).
- **F09 (Lint reporting):** **CLOSED** — `npm run lint` đạt 0 errors, 10 warnings.
- **Live AI Smoke Test:** **BLOCKED** — Thiếu API Key thật trên máy local.
