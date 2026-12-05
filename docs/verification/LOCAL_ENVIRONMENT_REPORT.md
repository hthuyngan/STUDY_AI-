# Local Environment Verification Report (LOCAL01)

Date: 2026-12-05 (UTC+7)
Branch: `feature/aitutor-payment-wallet-vietqr`
Commit: `ab0a82a6`

## 1. Environment Summary

| Component | Detected Version / Status | Notes |
|---|---|---|
| Operating System | Microsoft Windows NT 10.0.26300.0 (x64) | Windows 10/11 Pro for Workstations |
| Git | `2.55.0.windows.5` | Clean working tree (untracked `.playwright-cli/`, `output/`, `release/`) |
| .NET SDK | `10.0.404` (`10.0.403` also installed) | Target framework in `StudyAI.Api.csproj` is `net10.0` |
| EF Core CLI | `11.0.0` | Requires `$env:DOTNET_ROOT = "C:\Program Files\dotnet"` in this shell |
| Node.js / npm | Node `v24.20.0`, npm `11.19.0` | Ready for frontend build/lint/test |
| SQL Server | `localhost\SQLEXPRESS` (`MSSQL$SQLEXPRESS` Running) | Microsoft SQL Server 2025 (RTM-GDR) 17.0.1155.3 Express Edition |
| Production DB | `StudyAIDb` (ONLINE) | Non-destructive read-only check passed (`__EFMigrationsHistory` accessible) |
| Test DB Strategy | Isolated `StudyAIDb_Clean_<GUID>` | Never run automated tests against `StudyAIDb` |

## 2. Safety & Isolation Controls

- `StudyAIDb` is untouched and will not be modified by automated tests, migrations, or seeding.
- All migration, integration, and concurrency tests will use freshly generated `StudyAIDb_Clean_<GUID>` databases on `localhost\SQLEXPRESS`.
- Connection strings, passwords, and AI API keys are kept out of committed files and reports.
