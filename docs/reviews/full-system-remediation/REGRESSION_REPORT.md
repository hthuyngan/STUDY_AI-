# Regression Report

- Backend unit suite: **448 passed, 0 failed, 0 skipped**. TRX: `evidence/unit-final-r3/full-remediation-unit-final-r3.trx`.
- Targeted scoring/data-consistency unit tests: **3 passed**. TRX: `evidence/unit-r02/full-remediation-r02-retry.trx`.
- Integration suite with no explicit environment connection: **305 passed, 7 failed closed** because the standalone financial tests require an explicit test DB connection. No production connection was used. TRX: `evidence/integration-final/full-remediation-integration-final.trx`.
- Re-run of those 7 financial tests with explicit Clean GUID clone: **7 passed, 0 failed**. TRX: `evidence/integration-financial-isolated/financial-isolated.trx`.
- Frontend: typecheck pass; lint exit 0 with 6 existing hook dependency warnings; build pass with Vite large-chunk warning; Vitest 19/19 pass.

Across disjoint integration scopes, all 312 tests passed, though the first full invocation correctly failed closed for 7 missing-connection checks; see both TRX files. Browser role/responsive checks were not run.
