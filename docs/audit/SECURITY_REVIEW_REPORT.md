# Security review report — source snapshot

Date: 2026-12-04 UTC  
Status: PARTIAL SOURCE REVIEW — not a penetration test; .NET, SQL Server and browser execution are unavailable.

## Findings and remediations

| Area | Evidence reviewed | Result |
|---|---|---|
| Authentication and secret handling | `Program.cs`, `AuthController.cs`, `AuthService.cs`, `auth.ts`, AI provider management docs | JWT production startup rejects missing/short/known placeholder secrets. Access tokens are memory-only in the frontend; refresh cookie is HttpOnly and Secure on HTTPS. AI keys use encrypted write-only provider config. Development/testing fixture secrets are non-production values. |
| RBAC and IDOR | payment, learner, teacher, content and admin controllers/services; existing integration tests | Core role attributes/policies and ownership service checks are present. Added tests for payment order ownership/admin role metadata. Closed direct content question publication bypass by requiring `approved` state; tests added but not run. |
| SQL injection | `rg` scan for `FromSqlRaw`, `ExecuteSqlRaw`, `SqlQueryRaw` under API source | No matches in current API source. EF Core parameterized queries are the established path. |
| XSS / math rendering | `frontend/src/content/MathRenderer.tsx` | Only `dangerouslySetInnerHTML` uses are KaTeX `renderToString` output with default trust disabled; text segments render through React escaping. Browser payload testing remains pending. |
| Upload safeguards | content and teacher `UploadMaterialAsync` paths | 15 MB server-side cap, MIME allowlist, signature/magic-byte check, generated storage ID/name, and teacher classroom ownership check. Content imports and extraction have bounded parsing paths; runtime adversarial file testing is pending. |
| Financial integrity | `FinancialService`, payment UI/API, database constraints | Server-owned prices, idempotency, ledger movements, row-version/concurrency handling, unique bank refs, actual amount verification, and admin-only routes are present. SQL Server concurrency tests remain unexecuted. |
| Data publication | question service and Math12 dataset audit | Direct publish now requires independent `approved` status. Dataset audit identifies 519 questions still marked published in JSON although the validation manifest requires human review; importer writes remain draft unless explicit isolated test publication is enabled. Do not publish those records without review. |

## Residual risks / pending

- No global ASP.NET request rate limiter was found. Login has an in-process account lockout after five failures; AI has quota/provider throttling, but generic API endpoints and multi-instance login-attempt coordination need a deliberate deployment policy and verification.
- Source search, compile and existing tests do not establish immunity to XSS, injection, CSRF, authorization bypass or file parser exploits. Run security integration and browser tests on an isolated environment.
- SQL Server FK/check/index/rowversion and financial concurrency must be tested on disposable TEST DB only. Never run against production `StudyAIDb`.
- Recheck provider keys, logs, audit payloads and usage telemetry with approved test credentials; no live secrets or providers were used here.
- Existing teacher controllers that inject `DbContext` remain architecture debt noted in the baseline failure report.

## Reproducible source checks

- `rg -n 'dangerouslySetInnerHTML|Html.Raw|MarkupString|SetInnerHTML' frontend/src backend/src/StudyAI.Api`
- `rg -n 'IFormFile|Request.Form|ContentLength|MaxRequestBodySize|FileSignature|Upload' backend/src/StudyAI.Api/Features`
- `rg -n 'FromSqlRaw|ExecuteSqlRaw|SqlQueryRaw|\.FromSql\(' backend/src/StudyAI.Api`
- `rg -n 'UseRateLimiter|AddRateLimiter|RequireRateLimiting' backend/src/StudyAI.Api`

Do not claim complete SEC01 acceptance until tests run and residual rate limiting/deployment controls are reviewed.
