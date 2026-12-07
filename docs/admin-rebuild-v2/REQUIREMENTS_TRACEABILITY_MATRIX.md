# Admin Frontend V3 Requirements Traceability

Frontend implementation branch: `feature/admin-v2-frontend`; integrated backend SHA: `39249b69246ad6d14836600cc215fa3b04cbcf4b`. Frontend implementation commit is recorded in `FRONTEND_V3_HANDOFF.md`.

| Work item | Evidence | Verification | Status |
|---|---|---|---|
| FV3-00 Backend integration | Git merge of backend V3; merge-base ancestry check | `git merge-base --is-ancestor 39249b69 HEAD` PASS | PASS |
| FV3-01 Account status reason | `UserManagement.tsx`, `api.ts`; optional `{status, reason?}`, confirmation, validation, loading/error/success states | Component tests with reason and blank optional reason; frontend test suite | PASS |
| FV3-02 Global wallets | `AdminWalletsPanel.tsx`; API client maps search/status/sort/page and read-only per-user detail | Component test covers filter, page navigation, detail; no balance-write API in UI | PASS |
| FV3-03 Refund management | `RefundRequestsPanel.tsx`; list/detail/reject; exact `pending_policy_gate` state; no execute API call | Component test covers status, detail, reject confirmation and rejection request | PASS with policy gate retained |
| FV3-04–05 Subscription contract | Admin, user detail and learner clients consume V3 page metadata/envelopes | Admin collection paging and learner purchase envelope component tests | PASS |
| FV3-06 UI refinement | Existing ivory/sage tokens, tables, modal, drawer and paging primitives reused; finance panels and responsive detail styling added | Build/typecheck pass; responsive browser run blocked without authenticated backend/browser | PARTIAL |
| FV3-07 Frontend verification | `FRONTEND_V3_TEST_REPORT.md` | Lint 0 errors / 10 warnings; typecheck pass; build pass; 16 tests pass; diff check pass | PASS |
| FV3-07 Backend / browser regression | Upstream `ADMIN_V3_QA_REPORT.md`; this workspace has no .NET/SQL or authenticated browser environment | Upstream report says 407/407 unit pass; 89/89 targeted Admin/financial SQL tests pass plus one Content Manager failure in broader run. Not rerun in this FE task. Browser acceptance unavailable. | BLOCKED for independent rerun |
| FV3-08 Handoff | `FRONTEND_V3_HANDOFF.md`, `FRONTEND_V3_TEST_REPORT.md`, this matrix and API mapping | Docs updated to integrated contract and current frontend behavior | PASS |

## Remaining work

- Browser checks at 375/768/1440 px and authenticated UI-to-API acceptance remain BLOCKED.
- Refund execution remains disabled until policy and authorization rules are approved; no UI execution control exists.
- Admin refund response contains only IDs, not expanded user/payment data; full identity/transaction enrichment requires a backend contract change.
- Subscription plan term is still not represented by the backend plan model; this UI does not invent it.
- Learner course enrollment/purchase remains outside the available API and policy.
- Backend SQL acceptance relies on the committed Backend QA report and was not rerun from this frontend environment.
