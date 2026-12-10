# Local Environment Recovery Report — FA07–FA10

Date: 2026-12-07 (Asia/Bangkok)  
Branch: `feature/content-manager-v3`  
Implementation HEAD inspected: `291c89cffea2eebd11530990b58a8f25a96abd26`

## FC01 — Preservation and starting state

- Preserved all pre-existing modified reports and untracked `.playwright-cli/`, `backend/tests/StudyAI.IntegrationTests/TestResults/`, `output/`, and `release/STUDY_AI-v1.0.0-graduation.zip`. No reset, checkout, cleanup, or worktree operation was performed.
- Existing report edits were retained and updated in place.
- `StudyAIDb` was not queried or modified in this pass.

## FC02 — Testing connection and database guard

- Backend key: `ConnectionStrings:DefaultConnection`, overridden process-locally as `ConnectionStrings__DefaultConnection`. No tracked appsettings or development configuration was changed and no credentials were written to reports.
- Instance was independently verified via SQL Server Shared Memory (`sqlcmd -S .\SQLEXPRESS -E -C`): `DESKTOP-CFII6FK\SQLEXPRESS`. Named-pipe/TCP discovery through `localhost\SQLEXPRESS` failed; no TCP listener was established.
- Before API startup, read-only catalog verification against `master` confirmed `StudyAIDb_Clean_5b5d7fda2caf4a88a2edc8f36ac42f11` exists and is online. Read-only inspection of that isolated database confirmed schema and existing rows. It contains 33 migrations through `20261207023012_RM00_RefundTableConstraints` and active users for content author, reviewer, learner and a teacher fixture.
- The Testing connection targeted only the verified `StudyAIDb_Clean_{GUID}` database. The effective database was independently confirmed by the health endpoint. `DatabaseSafetyGuard` in `Program.cs` enforces the strict Testing whitelist before database use.
- The database already has a later migration than earlier checkpoint evidence, so this pass explicitly set process-scoped `Database__ApplyMigrationsOnStartup=false` and `Database__BootstrapTestAccounts=false`. No migration, seed, reset, or bootstrap write was run.

## FC03 — Fresh reproducible local Testing services

- A fresh backend process was started on `http://127.0.0.1:8001`; port 8000 was already occupied. The occupying process could not be safely identified, so it was left running and unused.
- `/health` returned HTTP 200 and reported `environment=Testing`, the isolated database name above, and `dataSource=localhost\SQLEXPRESS`.
- A fresh Vite process was started at `http://127.0.0.1:5174` with `AI_TUTOR_API_ORIGIN=http://127.0.0.1:8001`. Frontend root returned HTTP 200 and proxied `/api/v1/health` returned HTTP 200. No browser automation was run.
- Reproducible PowerShell startup (run in separate terminals from `D:\TN` and `D:\TN\frontend`):

```powershell
# Backend — process scoped; values are not persisted
$env:ASPNETCORE_ENVIRONMENT = 'Testing'
$env:ASPNETCORE_URLS = 'http://127.0.0.1:8001'
$env:ConnectionStrings__DefaultConnection = 'Server=localhost\SQLEXPRESS;Database=StudyAIDb_Clean_5b5d7fda2caf4a88a2edc8f36ac42f11;Trusted_Connection=True;TrustServerCertificate=True;'
$env:Database__ApplyMigrationsOnStartup = 'false'
$env:Database__BootstrapTestAccounts = 'false'
dotnet run --no-launch-profile --project D:\TN\backend\src\StudyAI.Api\StudyAI.Api.csproj

# Frontend
$env:AI_TUTOR_API_ORIGIN = 'http://127.0.0.1:8001'
npm run dev -- --port 5174
```

The host name resolves through SQL Server Shared Memory on this machine; a TCP connection has not been verified. This profile deliberately disables automatic schema/account mutations for this already initialized test database.

## FC04 — Authentication and account provisioning

- Authenticated API login returned HTTP 200 with the expected role for the existing content author (`content@studyai.internal`), independent reviewer (`content2@studyai.internal`), and learner (`learner@studyai.internal`). No passwords or tokens are recorded here.
- The teacher fixture `teacher.fa07@studyai.internal` exists and is active, but its credential is unknown; a login attempt with a non-credential placeholder was rejected with HTTP 401. It was not retried with guessed passwords.
- No account was created, reset, or rehashed. Existing deterministic bootstrap credentials documented in source are not used to overwrite accounts, and bootstrap is disabled for this existing database.
- All verified roles were obtained through the real authentication endpoint; no JWT claim was fabricated.

## FC05 — FA07 cross-role QA

- Public frontend, API health and frontend-to-backend proxy: PASS (HTTP 200).
- Unauthenticated Content Manager API requests: PASS for access denial (HTTP 401). Authenticated learner calls to catalog, chapter, lesson and question endpoints returned HTTP 403, consistent with role denial.
- Authenticated author calls to catalog grades, subjects, curricula, editions; chapters; lessons; questions; approvals; workspace dashboard/materials; subjects/topics; and assessments returned HTTP 200. Teacher question-bank access with the content author token returned HTTP 403.
- Previously recorded isolated browser composition/responsive evidence remains historical evidence for SHA `13f95d0d1c23082db3b2b4fc4f2d50dfe260fb99`; no new browser checks were run at current HEAD.
- Not completed: create-and-submit lifecycle, direct reviewer four-eyes approval/publish, teacher permitted content access with teacher identity, student published/draft visibility, archive/history behavior, authenticated student API denial in browser, import confirmation, pagination/selectors, approval queue actions, and legacy navigation. Those require lifecycle browser work and a known teacher credential. No source defect was identified in the checks actually run.
- **FA07: PARTIAL / BLOCKED.** HTTP-level role checks do not substitute for the required browser and publication lifecycle acceptance.

## FC06 — FA08 findings assessment

The handoff supplied previous read-only `StudyAIDb` findings, and the user authorized that limited verification. This recovery pass did not connect to `StudyAIDb`; it preserves those prior findings without inferring counts unavailable in the recorded evidence:

| Finding | Affected entity | Count | Business impact / visibility | Severity | Recommended disposition |
|---|---|---:|---|---|---|
| FA08-01 | Canonical Math 12 GDPT 2018 curriculum/edition catalog | Not recorded | Content Manager canonical selection and potentially learner curriculum discovery may be incomplete; exact learner visibility effect needs scoped read-only query. | P1, provisional | Verify row identity/cardinality on an isolated clone; prepare an additive catalog repair only if confirmed. |
| FA08-02 | Synthetic E2E History curriculum row in primary catalog | One unexpected row reported; exact key not retained | Potential cross-scope catalog pollution; whether it is visible to learners or affects Content Manager depends on status/relationships and remains unverified. | P2, provisional | Trace references/status on isolated clone; if active and unintended, design a reversible data cleanup after review. |
| FA08-03 | `__EFMigrationsHistory` in primary database | 30 rows reported at the time of prior inspection, latest `20261205100000_AddRefundRequestsFoundation` | Migration history alone is not a data defect; it may indicate schema drift only relative to the application revision deployed at that time. | Informational pending comparison | Compare with intended release migration set before any schema change. |

No active corruption or affected-record counts were established. FA08 cannot be marked PASS from the earlier SELECT completion; no migration or cleanup is authorized or proposed for direct application to `StudyAIDb`. A separate isolated-clone remediation plan is required if the findings are reconfirmed.

## FC07 — Regression evidence

- Retained existing evidence only: backend unit 407/407 PASS; targeted SQL integration 23/23 PASS at its recorded historical SHA; frontend 19/19 PASS; backend build, frontend lint/typecheck/build PASS; EF pending model changes NONE in its recorded run.
- No suite was rerun because there were no source changes. The new isolated database migration inventory differs from the earlier primary-database inventory and is recorded as environment evidence, not a regression result.
- Full integration suite and DNS-dependent YouTube/Khan Academy checks remain unestablished. Exact current HEAD has not been covered by the retained historical test results.

## FC08 — Acceptance and Git disposition

- Reports/checkpoint were updated with current environment evidence and truthful gate status. No application source files or database data were changed.
- Current implementation HEAD remains `291c89cffea2eebd11530990b58a8f25a96abd26`; historical verified SHA remains separately identified above.
- PASS in this recovery: SQL isolated target verification; API health and correct DB identity; frontend and proxy health; author/reviewer/student authentication; role access-denial HTTP checks; public content API reads.
- PARTIAL/BLOCKED: end-to-end cross-role lifecycle and FA08 primary-data impact analysis. FAIL: none newly confirmed.
- Verdict: **ACCEPTANCE BLOCKED / NOT APPROVED** while mandatory FA07 browser lifecycle gates and FA08 anomaly impact assessment remain incomplete.
- Reports remain uncommitted. Do not commit/push until the intended report set and final acceptance contents have been reviewed; no confirmed source fix was made.
