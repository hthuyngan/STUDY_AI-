# Payment test report

- Backend build: passed, 0 errors, 25 pre-existing compiler warnings.
- Targeted payment unit tests: passed, 8 passed, 0 failed.
- Full backend unit suite: rerun pending in this execution.
- EF migration script: generated for 20261204110000_AddSubscriptionCheckoutAndReconciliation.
- SQL Server integration, transaction rollback, rowversion, uniqueness/concurrency, and migration application: PENDING LOCAL VERIFICATION. Cloud proxy blocks SQL Server image layer host.
- Existing six test failures: documented in BASELINE_FAILURES.md.
- EF InMemory unit results do not prove SQL Server locking behavior.

PAY03.2 targeted finance suite: 10 passed, 0 failed after adding expiry and late-transfer tests. SQL Server concurrency test was prepared but not executable in Cloud.

PAY03.2 additions:
- Build after expiry worker, verified received amount and late subscription activation: passed, 0 errors.
- Targeted FinancialServiceTests: 10 passed, 0 failed.
- SQL Server concurrent debit test prepared; execution pending local SQL Server.
