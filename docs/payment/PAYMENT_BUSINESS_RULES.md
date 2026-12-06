# Payment business rules

- All money values are whole VND. Top-ups are limited to 1 through 100,000,000 VND.
- Payment prices come from active backend subscription plan records. Request bodies cannot override price, benefits, duration, or quota.
- Subscription purchases snapshot the current plan price, 30-day duration, AI daily limit, and benefits JSON. Existing plan price and quota are not changed.
- A learner with a currently active subscription cannot buy or switch plans. Checkout returns a conflict until a renewal/upgrade policy is approved. Expired subscriptions remain in history and do not block purchase.
- Wallet checkout debits exactly the configured price and activates entitlement, purchase, subscription history, and audit records in the same transaction. Idempotency-key retries return the existing purchase.
- Direct VietQR subscription checkout does not debit or credit the wallet. Admin confirmation activates the snapshotted entitlement once.
- Orders expire 30 minutes after creation in UTC. A read of learner/admin order lists or an explicit expiration service call transitions overdue unpaid orders to expired. There is no periodic scheduler configured yet.
- A transfer report never credits funds. Admin verification requires a unique normalized bank transaction reference.
- Late transfer evidence is recorded against an expired/cancelled order. Funds stay unresolved until an admin decision. Wallet credit is supported for top-up orders only. Late subscription orders require explicit subscription-specific manual handling. No external bank refund is claimed complete.

- A hosted background worker expires unpaid orders in UTC batches of at most 100 every 30 seconds. Each batch conditionally updates only rows still pending and expired, so multiple instances can safely compete without duplicate transitions.
- Admin confirmation requires the actual received amount and an exact match with the order. Mismatched payments must enter late-transfer reconciliation. Bank references are normalized and unique across normal confirmation and late-transfer evidence.
- Late subscription activation requires exact received amount, no active entitlement and an available snapshotted plan. It records purchase/history/audit atomically and never moves money through the wallet.
