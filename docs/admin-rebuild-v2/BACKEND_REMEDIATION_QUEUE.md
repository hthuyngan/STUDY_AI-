# Backend Remediation Queue — Independent Review

Backend code was not changed as part of this review.

| Priority | Finding | Work | Acceptance |
|---|---|---|---|
| P1 | F01 | Make refund reservation atomic under concurrent distinct requests | Isolated SQL concurrency test proves sum of non-rejected requests never exceeds confirmed order value |
| P1 | F02 | Re-run backend build, unit/integration suite, EF model consistency, migration SQL review and isolated DB checks at current SHA | No unexplained failures; SHA-matched report; never use StudyAIDb |
| P2 | F04 | Add transactional audit coverage for refund create/reject/execute | Audit records actor, target, action and transition; tests verify records |
| P2 | F05 | Add status reason contract and audit persistence if policy requires | Controller/service/UI contract and tests aligned; preserve lock guards |
| P2 | F06 | Define and implement least-privilege paged wallet/ledger listing | RBAC, privacy, filters/paging and read-only behavior covered |
| P2 | F07 | Agree plan duration semantics and subscriber pagination | Snapshot/backward compatibility, expiry, paging and FE contract tested |
| P2 | F08 | Define course enrollment/payment semantics and API | Owner-safe/idempotent enrollment and access tests; no false purchase confirmation |

F03 depends on approved business refund policy and is tracked with the frontend queue. No policy assumptions should be coded. F02 requires .NET and isolated SQL Server unavailable in the review environment.
