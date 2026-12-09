# Financial Integrity Report

**Status: AUTOMATED CHECKS PASS; operational reconciliation unverified.** Seven isolated SQL integration checks passed: schema constraints, concurrent debit, idempotent top-up, subscription activation, reused bank reference, rollback, and wallet purchase entitlement. Tests used a Clean GUID clone and generated unique test rows. No production payment, wallet, or subscription row was modified; no live gateway/provider was called. Evidence: `evidence/integration-financial-isolated/financial-isolated.trx`.
