# Admin Frontend Rebuild V2 — implementation status

Date: 2026-12-07  
Branch: `feature/admin-v2-frontend`  
Backend base: `b9e37c61fad1fae0bc3047fab4db0c58ce408533`  
Frontend implementation checkpoint: `d27bbf0fd9bfe9d9188a55d210d33b9c74d790df`

| Task | Status | Implementation |
|---|---|---|
| FE00 — foundation | Implemented | Permission navigation entry removed from desktop/mobile; legacy `?view=permissions` falls back to dashboard while API/RBAC is unchanged. Shared admin styles/components already in use remain the basis for headings, panels, tables, forms, modal and responsive navigation. |
| FE01 — users | Implemented with API gaps documented | User list retains API search/role/status/deleted filters and paging; detail drawer has Hồ sơ, Tài khoản, Ví tiền and Gói đăng ký tabs. Wallet and subscription requests are only made when their tabs open. Empty wallet is shown from `hasWallet=false`, without creating a wallet. |
| FE02 — subscriptions | Implemented with contract limits documented | Plan create/edit uses actual POST/PUT endpoints, validates VND integer price and quota, confirms status changes, and preserves supported grant/renew/cancel/review lifecycle actions. Shows actual overview, plan list, recent subscriptions (API limit 500), pending requests and history (API limit 50). |
| FE03 — finance | Implemented with API gaps documented | Tabs show real API-backed counts, orders and manual review with bank reference/received amount, expired/late transfer evidence and supported resolutions, bank configuration, reconciliation and audit. Refund and global wallet-list controls are omitted because the corresponding APIs do not exist. Pending orders are not called revenue. |
| FE04 — teacher course approval | Implemented | Admin paged list/detail/approve/reject; rejection requires a reason. Minimal Teacher create/edit/submit screen and learner approved-course metadata list connect the verified endpoints. No enrollment or purchase button is shown because no such API exists. |
| FE05 — AI | Implemented | Provider/model setup and AI usage are separate views. Key is password input only; existing-key updates omit a blank key. Provider activation requires the existing backend verified-generation flow. Unsupported base URL/timeout/routing fields are not fabricated. |
| FE06 — admin integration | Implemented | Dashboard, Statistics, Support, Audit Logs and System Settings remain available through navigation and existing API clients. Settings reload now confirms before discarding unsaved changes. Permission route is not in the navigation. Content Manager is not added to Admin. |
| FE07 — testing | Partially implemented | Added Vitest + React Testing Library, migrated the existing auth transport test to Vitest, and added admin workflow tests. Build/typecheck and test pass; lint has existing warnings. Browser responsive QA is blocked. |
| FE08 — handoff | Implemented | See `FRONTEND_HANDOFF.md`, `FRONTEND_TEST_REPORT.md` and `FRONTEND_API_MAPPING.md`. |

## Confirmed contract limitations

- User list DTO contains no subscription name/status; that information is only available in the per-user subscription detail endpoint.
- Account status endpoint accepts only `status`, not an administrative reason.
- Current subscription plan model has a monthly price and daily AI quota, no independent duration field. Subscription admin overview is capped at 500 subscription rows and 50 history rows; there is no subscriber paging API.
- Finance endpoints do not expose a global wallet listing or refund request list/review.
- AI provider configuration contract does not accept base URL, timeout or routing settings.
- Learner course endpoint returns approved course metadata, but no enrollment or purchase route exists.

No Backend source, migration or Backend test was modified on this branch.
