# Payment test report

- Backend build: passed, 0 errors, 25 pre-existing compiler warnings.
- Targeted payment unit tests: passed, 8 passed, 0 failed.
- Full backend unit suite: rerun pending in this execution.
- EF migration script: generated for 20261204110000_AddSubscriptionCheckoutAndReconciliation.
- SQL Server integration, transaction rollback, rowversion, uniqueness/concurrency, and migration application: PENDING LOCAL VERIFICATION. Cloud proxy blocks SQL Server image layer host.
- Existing six test failures: documented in BASELINE_FAILURES.md.
- EF InMemory unit results do not prove SQL Server locking behavior.
