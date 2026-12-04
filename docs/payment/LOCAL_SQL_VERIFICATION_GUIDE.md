# Local SQL Server verification

Use a local SQL Server 2022 instance. Never point automated tests at `StudyAIDb`. Generate a unique database named `StudyAIDb_Clean_<32 hex characters>` for every test run. Use a disposable SQL login and keep its password in a local environment variable, not a command argument or committed file.

1. Start SQL Server 2022 and create a fresh `StudyAIDb_Clean_<GUID>` database.
2. Set `ConnectionStrings__DefaultConnection` to that database and set `Jwt__SecretKey` to a fresh test-only key.
3. From `backend`, run `dotnet ef database update --project src/StudyAI.Api --startup-project src/StudyAI.Api`.
4. Run `dotnet test tests/StudyAI.UnitTests/StudyAI.UnitTests.csproj`.
5. Run `dotnet test tests/StudyAI.IntegrationTests/StudyAI.IntegrationTests.csproj` with the disposable test connection only.
6. Verify `IX_payment_orders_UserId_IdempotencyKey`, unique transfer and bank reference indexes, check constraints, wallet rowversion, snapshot columns, and reconciliation output.
7. Run two concurrent confirmations for one reported order and two concurrent debits against one wallet. Assert one credit/debit commits, ledger totals equal wallet balance, and retrying the same bank reference conflicts.
8. Verify a failed transaction leaves the wallet, order, ledger, and audit unchanged.
9. Drop only the specifically generated disposable test database after verifying its exact name and that it starts with `StudyAIDb_Clean_`.

Migration script for inspection can be generated with:

```sh
dotnet ef migrations script 20261130100000_AddSubscriptions 20261204100000_AddWalletAndPaymentOrders --project src/StudyAI.Api --startup-project src/StudyAI.Api --output payment-migration.sql
```

Cloud validation is pending because its proxy denied the SQL Server image layer host. Do not report SQL Server verification as passed until these steps run successfully.

PowerShell runner from repository root. It uses a fresh, random disposable database and SQL credentials supplied through the process environment. Review the selected database name before running.

```powershell
$ErrorActionPreference = 'Stop'
$database = 'StudyAIDb_Clean_' + [guid]::NewGuid().ToString('N')
$env:ConnectionStrings__DefaultConnection = "Server=localhost,1433;Database=$database;User Id=$env:SQL_TEST_USER;Password=$env:SQL_TEST_PASSWORD;TrustServerCertificate=True;"
$env:Jwt__SecretKey = [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(48))
Push-Location backend
try {
  dotnet ef database update --project src/StudyAI.Api --startup-project src/StudyAI.Api
  dotnet test tests/StudyAI.IntegrationTests/StudyAI.IntegrationTests.csproj
} finally {
  Pop-Location
}
```

Create and remove the disposable database through an explicitly reviewed local SQL administration session after confirming its exact generated name. This script intentionally does not issue DROP DATABASE.

The integration test `FinancialConcurrencyIntegrationTests.ConcurrentWalletDebitsCannotSpendTheSameBalanceTwice` requires a real SQL Server disposable database. Run it with:

```powershell
dotnet test tests/StudyAI.IntegrationTests/StudyAI.IntegrationTests.csproj --filter FullyQualifiedName~FinancialConcurrencyIntegrationTests
```

It seeds one learner with 100 VND, races two independent 80 VND debits, and requires one successful debit, one insufficient-balance result, and an 20 VND reconciled balance. Do not treat InMemory test results as SQL concurrency evidence.
