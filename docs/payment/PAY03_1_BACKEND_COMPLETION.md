# PAY03.1 backend completion

Implemented subscription checkout, payment expiration evaluation, and late-transfer reconciliation on the checkpoint wallet/payment schema.

- Wallet checkout uses active backend plan price and snapshots duration, benefit JSON, and current quota limit in subscription purchase history and entitlement.
- Direct VietQR subscription orders snapshot plan identity, plan price, duration, benefits, and quota. Admin confirmation activates entitlements in the same serializable transaction as the payment status/audit update. It does not touch the wallet.
- Active subscriptions block new checkout because upgrade/renewal policy is not specified. Expired entitlements do not block purchase.
- Unpaid orders transition to expired based on UTC expiry when the explicit expiration operation or order list is called. No recurring scheduler exists.
- Late transfer evidence is unique by normalized bank reference, amount checked against order, audit tracked, and left reconciliation_required until admin resolves it. Wallet credit resolution is supported for top-ups. Subscription late-transfer resolution remains manual and does not incorrectly credit wallet.
- Build succeeded. Targeted FinancialServiceTests passed 8/8. Full unit suite retains six existing failures recorded in BASELINE_FAILURES.md.
- Migration script generated successfully. Applying it and SQL concurrency tests remain PENDING LOCAL VERIFICATION due to Cloud SQL Server image access restrictions.
