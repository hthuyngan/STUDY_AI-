# Test plan

No tests were run in planning. Database-backed automation must positively identify StudyAIDb_Clean_{GUID} and keep DatabaseSafetyGuard. Never use StudyAIDb.

| ID | Case | Expected assertion | Priority |
|---|---|---|---|
| FIN-01 | Shared Student/Teacher identity | One wallet and balance; unique user constraint | P0 |
| FIN-02 | Valid top-up provider event | Confirm order and credit once atomically | P0 |
| FIN-03 | Duplicate callback/provider ref | No second credit | P0 |
| FIN-04 | Invalid signature/unknown ref | 401/404/409, no mutation | P0 |
| FIN-05 | Amount/currency mismatch/expired order | No credit | P0 |
| FIN-06 | User report-transfer | Informational only, no credit | P0 |
| FIN-07 | Demo confirmation outside Demo or wrong DB | Fail closed, zero writes | P0 |
| FIN-08 | Repeated Demo confirmation | One simulated credit, labeled | P0 |
| FIN-09 | VIP sufficient/insufficient | Atomic entitlement or no writes | P0 |
| FIN-10 | Concurrent same VIP key | One purchase/debit | P0 |
| FIN-11 | Concurrent distinct VIP purchases | Balance never negative | P0 |
| FIN-12 | Paid/free/self/unpublished enrollment | Correct access; no invalid writes | P0 |
| FIN-13 | Duplicate/refunded enrollment | No duplicate charge/membership | P0 |
| FIN-14 | Held tuition | Student debit; active liability; no teacher credit | P0 |
| FIN-15 | Repeated/concurrent completion | Teacher credited once per enrollment | P0 |
| FIN-16 | Non-owner roster/complete | Forbidden/not found, no leak/change | P0 |
| FIN-17 | Cancel before settlement | Student compensating credit once; history retained | P0 |
| FIN-18 | Cancel after settlement | Conflict and no refund | P0 |
| FIN-19 | Invalid/insufficient withdrawal | 400/409 and no hold | P0 |
| FIN-20 | Demo payout success/failure/unknown | Hold once, failed refund once, unknown held, terminal immutable | P0 |
| FIN-21 | Cross-user withdrawal | No PII/mutation | P0 |
| FIN-22 | Admin write attempt | 404/405/403; reads work | P0 |
| FIN-23 | Ledger reconciliation | Unique refs; cached balance equals entries/opening balance | P0 |
| FIN-24 | Demo/Live adapter isolation | Demo never LIVE; LIVE confirmation/payout off | P0 |
| CNT-01 | Each legacy publish entrypoint | Validation/copyright/snapshot/RBAC/history; no fake reviewer | P1 |
| TCH-01 | Teacher creates and opens exam | Source-ready, linked assignment, ownership | P1 |
| TCH-02 | Result release choice | Auto scores visible only when selected; manual grading preserved | P1 |
| AI-01 | Runtime success/timeout/failure | Safe useful result/failure; no secret leakage | P1 |
| UI-01 | Affected flows at 1440/768/375 | No overflow; correct role and state UI | P1 |

Use existing backend solution and projects under backend/tests/StudyAI.UnitTests and StudyAI.IntegrationTests; confirm exact sln/scripts. Unit tests must be database-free. Integration host must log resolved database name without credentials and hard fail unless exact Clean GUID. Frontend commands to confirm in package.json: npm run typecheck, npm test -- --run, npm run lint, npm run build.
