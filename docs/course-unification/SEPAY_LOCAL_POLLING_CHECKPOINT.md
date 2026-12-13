# SePay LIVE local polling — investigation checkpoint

## Latest implementation update

The requested architecture is now LIVE API polling only. Webhook and CLI removal is pending until the replacement has been implemented and verified. A dormant API v2 transport and strict page parser have been added; no background worker calls them yet. The transport sends the token in the Bearer header, validates pagination and exposes HTTP 429 retry delay. Four targeted `SePayV2TransactionTests` passed, including the new transport and page tests. These tests do not call SePay or a database.

**LIVE remains not ready.** The durable cursor, retry budget, catch-up, worker registration, Admin status, webhook removal and isolated SQL financial tests are still outstanding. Do not enter a LIVE token or enable payment processing yet. Existing local artifacts and the main database were not modified.

Status: **PARTIALLY IMPLEMENTED; LIVE NOT READY**. A v2 transaction validator and a settlement entry point are present but no poller invokes them. The intended transport is SePay API v2 polling from the local backend. The previous public-hosting, Cloudflare Tunnel and CLI plan is superseded. The existing webhook remains in source.

## Verified facts

- SePay documents `GET https://userapi.sepay.vn/v2/transactions` with Bearer authentication. Transactions have UUIDs; `since_id` must be used with ascending transaction-date sorting and all pages must be read before advancing the cursor. `timestamp_format=iso8601` provides Asia/Ho_Chi_Minh offsets. [Transaction API](https://developer.sepay.vn/vi/sepay-api/v2/giao-dich/danh-sach)
- SePay documents a maximum of three requests per second per IP and HTTP 429 with `Retry-After`. The account's plan-specific allowance and fees remain unknown; this limit alone does not establish the permitted polling frequency. [Authentication and rate limits](https://developer.sepay.vn/vi/sepay-api/v2/xac-thuc)
- The Sandbox API uses a separate token and endpoint. The API token creation guide currently says API tokens have full permissions; treat the LIVE token as highly privileged. [Create API token](https://developer.sepay.vn/vi/sepay-api/v2/tao-api-token)
- Commit `544febb6` previously implemented SEVQR references and receiving-account checks, with isolated SQL lifecycle and targeted unit tests recorded in `PROGRESS.md`. That does not implement polling or verify LIVE.

## Financial gaps to resolve before enabling LIVE

1. The webhook currently identifies transactions by numeric webhook ID, while v2 transaction IDs are UUIDs. Cross-channel duplicate handling needs a verified shared identity or a conservative reconciliation design; do not hash or cast UUIDs into webhook IDs.
2. `FinancialService.EvaluateExpiry` evaluates the current processing time. After downtime, an otherwise valid transfer made before expiry can be classified as late; the verified bank transaction timestamp, cancellation state and order creation/expiry boundaries need explicit handling and tests.
3. A durable cursor must survive restart, advance only after every page and settlement is safely handled, and recover from pagination failures and 429s without losing or double-crediting transactions. Confirm how SePay's ordering and late-arriving bank events interact before relying on a cursor alone.
4. Enforce a configured rate and plan budget, with no LIVE API calls until the account's limits are verified. Restrict automatic processing to the configured account and validate provider fields, amount, transfer reference and environment. Record exceptions for admin reconciliation.
5. Test duplicate delivery, overlapping webhook/polling, concurrency, failures, restart/catch-up, late and early transfers, wrong account/reference/amount, and wallet/ledger consistency against an owned `StudyAIDb_Clean_{GUID}` SQL database. Keep the production database untouched.

## Token setup

When implementation is ready, create a separate LIVE token on SePay under **Cấu hình Công ty → API Access → + Thêm API**, using the official guide above. Do not paste the token into chat or commit it. Secure local entry and storage have not yet been implemented; do not configure or activate it for AITutor yet. Revoke any key previously disclosed in chat.
