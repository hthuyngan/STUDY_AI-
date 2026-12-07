# AITutor Admin Frontend V2 handoff

- **Branch:** `feature/admin-v2-frontend`
- **Backend base:** `b9e37c61fad1fae0bc3047fab4db0c58ce408533`
- **Latest source commit validated:** `d27bbf0fd9bfe9d9188a55d210d33b9c74d790df`.
- **Scope:** frontend and frontend tests/docs only; no Backend source, migration or Backend test changed.
- **Verdict:** implementation checkpoint ready for an independent fullstack review; browser/live integration acceptance remains blocked and must not be called PASS.

## Changed modules

- FE00: Admin navigation preserves existing Admin pages, hides the permissions item, redirects the legacy permission view to dashboard, and adds course review navigation.
- FE01: user list and detail tabs show profile/account/wallet/subscription data. Wallet and purchase history are loaded on demand. The status-reason and list-plan fields are not supported by current Backend DTOs.
- FE02: plan creation/edit, display, requests, lifecycle rows, supported grant/renew/cancel paths and history. Values come from API, not hardcoded pricing.
- FE03: API-backed financial operation tabs and counts; pending orders are not represented as revenue. No global wallet listing or refund endpoint is available.
- FE04: Admin course moderation plus minimal Teacher submission and Learner approved-course listing.
- FE05: separated Provider configuration from usage telemetry; secret remains write-only and empty key is omitted.
- FE06: dashboard, statistics, support, audit and settings remain wired to existing screens and APIs.
- FE07: added Vitest/Testing Library and workflow tests. See `FRONTEND_TEST_REPORT.md`.
- FE08: API map, implementation status and test report added.

## Validation

- `npm run build`: PASS (`tsc --noEmit` and Vite production build); bundle-size warning remains.
- `npm run test`: PASS, 2 files / 10 tests.
- `npm run lint`: PASS, 0 errors / 11 warnings in existing non-rebuilt modules.
- Browser E2E, live Backend session and responsive screenshot captures at 375/768/1440: BLOCKED, not performed.
- Live AI provider: not tested with real credentials. No key was requested or used.

## Handoff findings and next step

See `FRONTEND_API_MAPPING.md` for verified routes and limits. Account-status reason, global wallet listing, refund review, independent plan duration, subscription-wide pagination, AI advanced routing fields and learner course enrollment are absent from the current API. These require Backend contract work; this frontend does not emulate them.

Next: create a separate independent fullstack review task against this branch and the verified Backend base. Complete browser/API acceptance in an authenticated test environment; do not merge `main`.

## V3 paging compatibility

Frontend subscription consumers now pass page parameters and read the V3 response envelopes for learner purchase history and request/history collections. Admin subscription, request, and history lists use the backend's shared page window and separate totals. See `FRONTEND_API_MAPPING.md`. This client update does not change backend behavior or resolve blocked live browser/API acceptance.
