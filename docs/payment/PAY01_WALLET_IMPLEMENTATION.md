# PAY01 Wallet core

Wallet persistence uses integer-valued VND in SQL Server `decimal(19,0)`. A unique wallet belongs to one learner. A wallet ledger is append-only by application convention, uses a unique reference for idempotency, stores the post-operation balance, and disallows nonpositive transaction amounts. Wallet rows have SQL Server rowversion concurrency tokens.

Implemented learner routes:

- `GET /api/v1/wallet` initializes and returns the signed-in learner's wallet and ledger-derived totals.
- `GET /api/v1/wallet/transactions?page=1&pageSize=20` returns that learner's paged immutable ledger entries.

Credits are only created by a verified payment order. Debits are exposed through the financial service for transactional checkout. Direct balance mutation is not available through the learner API. SQL transaction and concurrency behavior requires SQL Server integration verification.
