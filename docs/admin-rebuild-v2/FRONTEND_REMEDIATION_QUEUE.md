# Frontend Remediation Queue — Independent Review

Frontend source was not changed as part of this review.

| Priority | Finding | Work | Acceptance |
|---|---|---|---|
| P1 | F02 | Run authenticated browser workflows at 375/768/1440 against a test backend; retain redacted evidence | UI-to-API-to-persistence-to-UI workflows pass, with no production data or claims from mocks |
| P2 | F03 | Add a refund view only after business policy and executable backend contract are approved | Request list/review states match API; no fake completed refund or implied execution while gated |
| P2 | F05 | Integrate status-reason field after backend contract lands | Reason validation, confirmation, feedback and audit semantics covered by component/E2E tests |
| P2 | F06 | Add global wallet/ledger finance view after paged API and access policy land | API-backed loading/empty/error/paging states; read-only balances |
| P2 | F07 | Add duration and subscriber/history paging after backend contract is stable | Form validation and paging preserve API snapshot/expiry semantics |
| P2 | F08 | Add learner enrollment/purchase UI after policy and API are available | No enrollment or entitlement claim before confirmed backend result |
| P3 | F09 | Reconcile lint warning count and rerun lint | One SHA-matched count in handoff and test report |

Current frontend component tests cover selected request shapes and UI states, not live backend or browser integration. Keep that distinction in release notes.
