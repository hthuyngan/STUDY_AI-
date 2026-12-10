# Demo and Live payment plan

## Separate concerns

VietQR creates a transfer instruction. It does not verify that funds arrived. User report-transfer records intent only. Top-up confirmation requires an authenticated provider event or trusted bank-feed reconciliation. Payout is a separate capability and cannot be provided by a QR image adapter.

## Demo

- Label every simulated order, ledger entry, audit and UI state.
- Require Demo host environment and an isolated StudyAIDb_Clean_{GUID} identity guarded by DatabaseSafetyGuard. Current code checks DatabaseSafetyGuard.DemoDatabaseName; reconcile this with the Clean-GUID test rule before enabling simulated automated financial tests. Fail closed.
- Demo adapter must not call a real bank/payment API. Only test callback resolves top-up/payout. Demo payout outcome endpoint must not exist in LIVE behavior.
- Demo confirmation is idempotent and cannot be triggered by client transfer report.

## Live readiness

VietQrPaymentProviderAdapter currently generates an img.vietqr.io QR instruction. PaymentsController mode reports no LIVE top-up confirmation and no LIVE payout. Do not label this automatic confirmation.

Keep LIVE disabled until owner selects provider and provides server-side credentials, signature/authentication scheme, event DTO, duplicate/reversal behavior, reconciliation source, sandbox, rate limits and operational owner. Do not register a service or perform real transfers. A future callback validates signature, order/reference, exact amount/currency and terminal status, then credits atomically once. Unknown payout outcomes keep funds held pending authoritative resolution.
