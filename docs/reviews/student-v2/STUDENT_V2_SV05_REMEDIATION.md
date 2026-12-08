# Student V2 — SV05 Remediation Report

- **Branch**: `feature/content-manager-v3`
- **Review Commit**: `a50693296323bd40c13607ad3c3e9c9e97b769b2`
- **Isolated Database**: `StudyAIDb_Clean_12e4efa3fc4c4835bd23cb8a44409e2e` (`Testing` environment; `StudyAIDb` untouched)

## Findings Traceability (SV05-01 to SV05-07)

| Finding | Severity | Status | Remediation & Evidence |
|---|---|---|---|
| `SV05-01` | P1 | **CLOSED** | Replaced `try/catch` in `sv04_api_e2e.ps1` with explicit `Invoke-Api` + `Assert-Status` / `Assert-True` that fail closed with non-zero exit code. Verified negative control (`GET /api/v1/curriculum/subjects?grade=12` -> `200`), Learner->Teacher (`403`), Learner->Admin (`403`), and Learner B non-member assignment IDOR (`404`). |
| `SV05-02` | P1 | **CLOSED** | Seeded full Math 12 fixture (`sub_math12`, lesson, published assessment, question, teacher, learner2) on `StudyAIDb_Clean_12e4efa3fc4c4835bd23cb8a44409e2e` and executed `sv04_api_e2e.ps1` (exit code `0`): Bookmark toggle/list (`200`), Assignment assign->submit->grade(`9`)->view (`200`), Exam create/publish (`200`), Wallet/Subscription (`200`), Profile/Support (`200`), AI readiness (`ready=False`). Real external LLM chat: **NOT RUN** (no live API key in `Testing`). |
| `SV05-03` | P1 | **CLOSED** | Updated `sv04_browser_qa.mjs` to separate smoke/navigation checks from Business E2E checks: approved course detail modal (`Khoa hoc Toan 12 Approved`), graded assignment (`Bai tap SV05`), published exam (`De kiem tra SV05`), support page, and responsive `1440x900`/`768x1024`/`375x812` -> **14/14 PASS** (exit code `0`). |
| `SV05-04` | P1 | **CLOSED** | Removed all hardcoded credential fallbacks from `sv04_api_e2e.ps1` and `sv04_browser_qa.mjs` (both fail closed if env vars are missing). Narrowed `401` console filter in `sv04_browser_qa.mjs` to ignore only the single initial unauthenticated `/api/v1/auth/refresh` before login (`initialRefresh401Seen`). |
| `SV05-05` | P2 | **CLOSED** | Product compatibility decision documented: `/api/v1/me/notes*` and `user_study_notes` + content deletion guards are retained for backward compatibility (`LearnerNotesAndBookmarksIntegrationTests` & `ControllerRouteDiscoveryTests`), while `IStudentSectionBookmarksService` is decoupled and Student FE makes `0` calls to `/api/v1/me/notes`. |
| `SV05-06` | P2 | **CLOSED** | Added isolated API cases in `sv04_api_e2e.ps1` (`course_detail_auth.json`): Approved (`200`), Draft (`404`), Nonexistent (`404`), Unauthenticated (`401`), Teacher role (`403`). |
| `SV05-07` | P3 | **DEFERRED** | 6 pre-existing ESLint warnings in `AiManagement.tsx`, `MathEditor.tsx`, `StudentPracticePage.tsx`, `StudentWalletPage.tsx`, `studentShared.tsx` remain non-blocking (`0` errors). |
