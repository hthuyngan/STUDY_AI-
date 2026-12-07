# Admin V2 Requirements Traceability

Review target FE `2a00851301e0d62488de6a25fd69f6c56a5cea57`; BE `b9e37c61fad1fae0bc3047fab4db0c58ce408533`.

| Area | Source/contract evidence | Tests/evidence | Result |
|---|---|---|---|
| User management | AdminUsersController and AdminUsersService; per-user wallet and subscription endpoints | FE component tests; backend reports claim targeted tests, not rerun here | Partial: status reason absent (F05); no global wallet UI (F06) |
| RBAC/navigation | AdminOnly/role attributes; FE route hides Permissions entry | Static inspection; no authenticated browser test | Partial: runtime role regression not independently accepted |
| Subscription packages | SubscriptionsController / SubscriptionsService; plan DTO lacks term; overview capped | FE form test; backend reports historical targeted integration | Partial: duration and paged subscriber history absent (F07) |
| Finance/refunds | Payments routes; RefundFoundation provides request/list/reject, gated execute | Historical backend reports; no current isolated SQL verification | Changes required: refund concurrency (F01), global wallet listing (F06); execution deliberately gated |
| Teacher course workflow | TeacherCoursesService and AdminCoursesController; owner checks, pending transitions, audit, concurrency token | Historical course integration test report; no current run | Partial: no student enrollment/purchase route (F08); browser E2E blocked |
| AI provider | AdminAiProvidersController and provider management service; key write-only behavior mapped in FE | Historical routing integration report; FE blank-key test | Partial: no independent live provider test; advanced fields unsupported |
| Build/typecheck | `frontend/package.json` scripts | Recorded PASS at d27bbf0 | PASS, bundle size warning |
| Frontend tests | `frontend/src/admin-rebuild-v2.test.tsx`, auth tests | Recorded 2 files / 10 tests | PASS for component/client behavior only |
| Backend full suite / SQL | Historical docs conflict; latest QA has architecture and pending-model failures | Not runnable: `dotnet` absent; no SQL Server connection | BLOCKED |
| Browser/API acceptance | No browser session or authenticated backend configured | No screenshots or live requests | BLOCKED |
| Content Manager merge | Merge `4f28d28`; content service/page changes included in reviewed diff | Historical build and diff-check only | Static review; regression acceptance BLOCKED |

No test result in this matrix implies production data was queried or mutated.
