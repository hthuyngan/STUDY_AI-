# Database Regression Report

Date: 2026-12-13 (Asia/Bangkok)

## Executed checks

| Check | Result | Evidence |
|---|---|---|
| SQL Server lifecycle integration tests | PASS, 5/5 | `dotnet test ... --filter FullyQualifiedName~DisposableDatabaseLifecycleIntegrationTests`; verified owned drop, token mismatch protection, active-session refusal, killed-process recovery, concurrent runners |
| Fixture-backed API smoke tests | PASS, 3/3 | `HealthEndpointTests`; internal fixture database provisioned and disposed |
| Full IntegrationTests run #1 | FAIL, 289/313 pass, 24 fail | `dotnet test StudyAI.IntegrationTests.csproj`; failures include RBAC expectations, legacy Classroom-by-code expectation, missing explicit connection configuration, test schema/seed/financial constraints |
| Full IntegrationTests run #2 | FAIL, 289/313 pass, 24 fail | Repeated suite; same total and recurring failure groups |
| Unit tests | PASS, 469/469 | `dotnet test StudyAI.UnitTests.csproj --no-restore` |
| PowerShell parse/readiness check | PASS | Changed launch scripts and agent entrypoints parse; readiness reports Codex owner and Antigravity excluded |
| QA non-existent database guard | PASS | `start_studyai.ps1 -Mode QA` rejected a nonexistent GUID via `DB_ID` before launching backend/frontend |
| Browser QA / cross-role E2E | NOT RUN | PRE00 halted course phase execution; no browser suite was run |

## Failure groups requiring remediation

- RBAC tests expect Forbidden/BadRequest but received OK/Forbidden in content moderation, curriculum lifecycle, questions, lesson resources and course approval.
- Legacy test expects joining Classroom by code; current endpoint returns 410 because that workflow has been retired.
- G03 payment tests saw NotFound/OK where tests expected OK or fail-closed behavior.
- Standalone wallet/financial tests correctly failed closed because no explicit `ConnectionStrings__DefaultConnection` was configured. No existing Clean database was borrowed to bypass this guard.
- Math12 restored-database test reported missing `AssessmentPurpose`, `ChapterId`, `TemplateScope`; dataset import hit an existing unique-key conflict. Wallet test hit `CK_wallet_transactions_Type_Allowed`.
- AI provider routing test expected a different provider but received `openai`.

These results are recorded, not suppressed. No unrelated feature fix was attempted in PRE00.

## SQL lifecycle/count evidence

- `StudyAIDb_Clean_*` count: 196 before targeted checks, after targeted checks, and after each full suite.
- Catalog: 204 databases, all ONLINE in the captured snapshot. `StudyAIDb` remained a metadata-only observation; no application test targeted it.
- Existing disposable manifests: 152 before/after. No global recovery or cleanup was invoked.
- Each suite ran serially under the assembly's `DisableTestParallelization` setting.
