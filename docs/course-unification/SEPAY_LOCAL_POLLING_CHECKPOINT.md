# SePay LIVE polling on Local

## Implementation state

The application has one SePay payment-confirmation path: the registered `SePayPollingWorker` calls the read-only SePay v2 Transactions API every 30 seconds. It reads only while pending, unexpired/eligible, or reconciliation-required orders exist, except for one initial connectivity check and recovery after an incomplete or failed sweep. A durable `SystemSettings` checkpoint stores the configured bank account, start time, transaction cursor, in-progress marker, last success, next permitted request time, and last basic error. No API token is persisted in SQL or emitted in logs.

Each transaction is checked against the selected SePay bank account, receiving account number, incoming direction, integer VND amount, ISO-8601 transaction time, payment reference, amount due, and order validity window before existing wallet/payment settlement runs. `FinancialService` transaction/idempotency logic protects Wallet and Ledger from duplicate credits. The cursor advances only after every page in a sweep completes. A persisted in-progress marker forces the same cursor to be replayed after process termination. HTTP 429 honors `Retry-After`; requests are spaced by at least one second. No daily-quota engine is used.

The public SePay webhook route and webhook-specific authentication/settlement code have been removed. No SePay CLI or forwarding proxy is part of the application. Admin sees polling enabled/connection readiness, masked receiving account, last successful sync, and a basic sync error; transaction history remains in the existing payment-order screens.

Targeted SQL acceptance: the owned, guarded `StudyAIDb_Clean_{GUID}` test checks a failed second page after the first page already credited a wallet, then restarts from page one and verifies one wallet ledger entry and confirmed order. No API call to SePay LIVE or real transfer was made. `StudyAIDb` was not used.

## Local LIVE setup

Create a LIVE API token in SePay under **Cấu hình Công ty → API Access → Thêm API**. Treat it as a full-access credential. Keep it out of source, appsettings, SQL, screenshots, and chat. In a PowerShell window, store it only for the current session using hidden input, then run the API from that same window:

```powershell
$secureToken = Read-Host 'SePay LIVE API Token' -AsSecureString
$tokenPtr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureToken)
try { $env:PaymentProviders__SePay__Polling__ApiToken = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($tokenPtr) }
finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($tokenPtr) }
$env:PaymentProviders__SePay__Polling__Enabled = 'true'
dotnet run --project D:\TN\backend\src\StudyAI.Api\StudyAI.Api.csproj
```

Set these non-secret settings in the local process environment or ignored local configuration: `PaymentProviders__SePay__ExpectedAccountNumber`, `PaymentProviders__SePay__Polling__BankAccountId` (SePay bank account UUID), and `PaymentProviders__SePay__Polling__StartFrom` (ISO-8601 offset timestamp before the earliest order to reconcile). Verify the Admin payment page reports a successful sync and the masked destination account matches the bank before accepting a real transfer. On first run, the API checks connectivity even if no orders are pending. Thereafter, failed sweeps keep retrying; normal idle polling stops until an eligible order appears.

## Limits

SePay's API token is account-wide privileged. A first successful connectivity poll proves token and selected account access at that moment, not continuous bank availability or plan-specific quota. The client observes the documented 3 requests/second cap and `Retry-After`; actual plan limits remain the account owner's responsibility. The app remains Local-only; the API must be running and connected to the Internet for automatic confirmation. Outstanding local orders are recovered after restart from the configured `StartFrom` and durable cursor.
