# SePay LIVE polling on Local

## Implementation state

The application has one SePay payment-confirmation path: the registered `SePayPollingWorker` calls the read-only SePay v2 Transactions API every 30 seconds. It reads only while pending, unexpired/eligible, or reconciliation-required orders exist, except for one initial connectivity check and recovery after an incomplete or failed sweep. A durable `SystemSettings` checkpoint stores the configured bank account, start time, transaction cursor, in-progress marker, last success, next permitted request time, and last basic error. No API token is persisted in SQL or emitted in logs.

Each transaction is checked against the selected SePay bank account, receiving account number, incoming direction, integer VND amount, ISO-8601 transaction time, payment reference, amount due, and order validity window before existing wallet/payment settlement runs. `FinancialService` transaction/idempotency logic protects Wallet and Ledger from duplicate credits. The cursor advances only after every page in a sweep completes. A persisted in-progress marker forces the same cursor to be replayed after process termination. HTTP 429 honors `Retry-After`; requests are spaced by at least one second. No daily-quota engine is used.

The public SePay webhook route and webhook-specific authentication/settlement code have been removed. No SePay CLI or forwarding proxy is part of the application. Admin sees polling enabled/connection readiness, masked receiving account, last successful sync, and a basic sync error; transaction history remains in the existing payment-order screens.

Targeted SQL acceptance: the owned, guarded `StudyAIDb_Clean_{GUID}` test checks a failed second page after the first page already credited a wallet, then restarts from page one and verifies one wallet ledger entry and confirmed order. No API call to SePay LIVE or real transfer was made. `StudyAIDb` was not used.

## Local LIVE setup (Admin UI + Windows DPAPI)

1. Log in to SePay → **Cấu hình Công ty → API Access → Thêm API** and create a LIVE API token. Never paste or commit this token into chat, source, `appsettings*.json`, or SQL.
2. Log in to AITutor as **Admin** (`http://localhost:5173`) → **Tài chính → Tổng quan → Kết nối SePay**.
3. Paste the **API Token LIVE**, click **Kiểm tra kết nối**, select the linked **VietinBank** account (verify/complete account holder, account number, and bank BIN if needed), and click **Lưu và kích hoạt thanh toán**.
4. The backend validates the token against SePay `GET /v2/bank-accounts`, encrypts the token with **Windows DPAPI (`DataProtectionScope.CurrentUser`)** into `%LocalAppData%\StudyAI\sepay-live-config.json` (with current-user file ACLs), updates `bank_account_configs`, and wakes `SePayPollingWorker` immediately. Subsequent restarts automatically load and decrypt the saved config without PowerShell environment variables.
5. Verify **Trạng thái kết nối & Đồng bộ** shows **Thanh toán đang hoạt động** and a recent **Lần đồng bộ thành công** before accepting a real VietQR transfer. Demo payment mode is disabled in Student UI (`Dịch vụ nạp tiền chưa được kích hoạt. Vui lòng liên hệ quản trị viên.` when SePay is not ready).

## Limits

SePay's API token is account-wide privileged. A first successful connectivity poll proves token and selected account access at that moment, not continuous bank availability or plan-specific quota. The client observes the documented 3 requests/second cap and `Retry-After`; actual plan limits remain the account owner's responsibility. The app remains Local-only; the API must be running and connected to the Internet for automatic confirmation. Outstanding local orders are recovered after restart from the configured `StartFrom` and durable cursor.
