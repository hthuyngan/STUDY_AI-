# G01 — Shared Authentication & RBAC Report

- **Branch**: `feature/content-manager-v3`
- **Baseline**: `223ce046d268196a7b8379db82570d407c8dc390`
- **Isolated Database**: `StudyAIDb_Clean_fcd46e665d594557878057c013769738` (`Testing`, `DatabaseSafetyGuard` active)

## 1. G01.00 — Backend Build Blocker Resolution
- Identified locking process `StudyAI.Api.exe` (PID `22676`, `D:\TN\backend\src\StudyAI.Api\bin\Debug\net10.0\StudyAI.Api.exe`), stopped it cleanly, and ran `dotnet build backend/src/StudyAI.Api/StudyAI.Api.csproj --no-restore` -> **PASS** (`0 Error(s)`, `27 Warning(s)`, `BUILD_EXIT=0`).
- `dotnet-ef` CLI check: `NOT RUN` due to local `dotnet-ef.exe` requiring .NET 10.0.0 shared runtime in `AppData\Local\dotnet` (already verified `No pending model changes` in SV05 Codex closure).

## 2. G01.02–G01.06 — Authentication, RBAC, IDOR & Shared FE Auth
- **API E2E (`g01_auth_rbac_e2e.ps1`, exit code `0`)**:
  - Wrong password -> `401`; duplicate register -> `409`; public register with `role=admin` -> `201` with role forced to `learner`; `/api/v1/auth/me` -> `200` (no `passwordHash` leaked).
  - Unauthenticated & invalid JWT -> `401`.
  - Positive & negative controls for all 4 roles (`admin`, `content`, `teacher`, `learner`) -> exact `200` / `403`.
  - Learner B IDOR on Learner A AI conversation -> `404`.
  - SMTP / Forgot Password: **NOT VERIFIED** (no live SMTP configured; deferred to G03).
- **Shared FE Auth (`g01_fe_auth_qa.mjs`, exit code `0`, `13/13 PASS`)**:
  - Verified Login, Role-based redirect, Session restore on reload, and Logout for all 4 roles (`admin`, `content`, `teacher`, `learner`), with `0` HTTP 5xx.
- **Evidence**: [g01_auth_rbac_e2e.log](file:///d:/TN/docs/reviews/global-integration/evidence/g01/g01_auth_rbac_e2e.log), [g01_fe_auth_qa.log](file:///d:/TN/docs/reviews/global-integration/evidence/g01/g01_fe_auth_qa.log), [g01_auth_rbac_summary.json](file:///d:/TN/docs/reviews/global-integration/evidence/g01/g01_auth_rbac_summary.json).
