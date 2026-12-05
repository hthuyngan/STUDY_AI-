# AITutor full system audit — execution snapshot

Date: 2026-12-04 UTC  
Branch: `feature/aitutor-payment-wallet-vietqr`  
Status: PARTIAL — source inventory and previously recorded failures reviewed; fresh full test execution unavailable because `dotnet` is not installed in this Cloud environment.

## Inventory reviewed

- Frontend: 67 files under `frontend/src`, React/Vite app; learner, teacher, content, and admin surfaces are present. Learner package/wallet and admin finance pages are now integrated in this branch.
- Backend: 226 files under `backend/src/StudyAI.Api/Features`; ASP.NET controllers and service layers for Admin, AI, Auth, Content, Student, Teacher, and Payments.
- Database: 56 EF Core migration source files; SQL Server is the production provider. New payment migrations and SQL scripts are not production-applied in this work.
- Existing endpoint inventory (`docs/audit/endpoint_inventory.md`) describes 236 action descriptors. Recorded route test observed 379 and expected 353. This inventory is stale and the current count could not be regenerated here.
- Existing role task sheets and API integration matrix describe substantial implemented surfaces, but contain stale TODOs and do not prove each listed flow. Treat runtime completion as unverified until tests and browser acceptance run.

## Feature surface and status

| Area | Current evidence | Finding |
|---|---|---|
| Learner learning and practice | `frontend/src/student/*`, `Features/Student/*`, existing integration suites | Broad implementation present; full ownership, workflow, and responsive E2E review remains open. |
| AI Tutor | `frontend/src/student/StudentAiTutorPage.tsx`, `Features/AI/*`, AI provider operations docs | Provider, chat, quota and learning analytics code exist. Real provider credentials, RAG grounding/quality, multimodal input, and end-to-end evaluation remain independently unverified. |
| Teacher workspace | `frontend/src/teacher/*`, `Features/Teacher/*`, classroom/assignment models | Classes, assignments, submissions, grading and analytics exist. No paid teacher enrollment, earnings, or withdrawal model was found (PAY06 N/A). |
| Content operations | `frontend/src/content/*`, `Features/Content/*`, curriculum and review migrations | Authoring, import, governance, assessment and resources exist. Source integrity, full grade-12 coverage and upload threat review remain open. |
| Admin operations | `frontend/src/App.tsx`, `Features/Admin/*`, admin management components | User, role, settings, AI, support, subscription and audit surfaces exist; new finance page calls admin-only payment endpoints. |
| Payment and wallet | `Features/Payments/*`, `Features/Student/WalletController.cs`, migrations, docs/payment | Backend flow and learner/admin UI implemented through PAY07. SQL Server and browser/API verification remain pending. Refunds/withdrawals gated due missing policy/model. |

## Previously recorded baseline failures

The six failures from `docs/payment/BASELINE_FAILURES.md` were reviewed. They were not reproduced in this environment because `dotnet` is unavailable, and were not freshly compared against a pristine base checkout. Attribution remains provisional:

1. `ControllerRouteDiscoveryTests.BaselineRouteContract_All236EndpointsMustBePresentAndMatchExactly` — stale expected/observed inventory counts.
2. `ArchitectureTests.FeatureControllers_MustNotInjectAnyDbContextDirectly` — existing teacher controllers violate the architecture expectation.
3. `PhaseAi06LearningOperationsUnitTests.Ops_01_SystemHealth_ReportsDatabaseAndComponentsCorrectly` — expected healthy, got degraded.
4. `AiTutorUnitTests.AiTutorService_GetProviderStatus_ReturnsCorrectStatusForEachProvider` — provider status label contract mismatch.
5. `CurriculumAndVideoVerificationTests.VideoVerification_VerifiesKhanAcademyUrl` — external DNS dependency.
6. `CurriculumAndVideoVerificationTests.VideoVerification_VerifiesYouTubeUrl_WithValidOEmbedResponse` — external DNS resolution fails before mocked HTTP response.

Do not skip or weaken these assertions. Next action is to rerun on .NET 10, compare against the recorded baseline SHA, fix stale assertions only when the intended contract is confirmed, decouple external DNS from URL validation tests, and retain genuine health/provider behavior checks.

## Open audit actions

- Reconcile generated endpoint inventory with API routes and role metadata in .NET 10.
- Run all four roles through API ownership/RBAC integration tests and the browser at 375, 768 and 1440 px.
- Verify AI provider secret redaction, rate limit, fallback honesty, RAG citations and injection isolation with authorized test configuration.
- Verify curriculum source/answer correctness and content resource upload constraints.
- Run SQL migrations, payment concurrency and preservation checks on disposable SQL Server TEST databases only.
- Complete whole-system XSS/injection/secrets/upload/rate-limit review and record remediations.

## Environment blockers

- `.NET SDK/runtime`: `dotnet` command is absent; C# tests and endpoint inventory generator cannot run.
- SQL Server: Cloud proxy blocks required SQL Server image downloads; do not retry or use production `StudyAIDb`.
- GitHub: `GH_TOKEN` currently fails with HTTP 401; commits after `a208f81` remain local until credentials are restored.
