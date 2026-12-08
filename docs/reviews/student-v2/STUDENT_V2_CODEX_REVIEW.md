# Student V2 — SV05 Codex Final Review

- **Target commit:** `5cbaa98835c439a105c5e3615846286944d8c6df`
- **Scope:** bounded Student V2 diff only; no Admin, Content Manager, or Teacher re-audit.
- **Review result:** **CHANGES REQUIRED**

## Executive result

The implementation contains the planned 11-item Student navigation, merged workspaces, Math 12 guards, notes UI removal, independent bookmark injection, and approved-course detail filtering. The submitted evidence is insufficient for final acceptance, and the API E2E RBAC assertions are unsound: each `try` block throws `Expected 403` after a successful request, then catches that own assertion exception and still prints PASS. The browser script also uses hardcoded credential fallbacks and suppresses every console message containing `401 (Unauthorized)`. These are P1 evidence-integrity findings.

No P0 data-loss or critical security issue was proven in this bounded review. This is not a security certification.

## Evidence reviewed

- Implementation report, API contracts, findings, status, cloud handoff, implementation plan.
- Bounded diff from the SV01 baseline to target commit.
- `docs/reviews/student-v2/evidence/sv04_api_e2e.ps1` and log.
- `sv04_browser_qa.mjs` and log.
- JSON artifacts, screenshots, and `student-sv04-targeted.trx`.

The TRX contains four passing targeted integration tests: bookmark isolation, legacy note CRUD isolation/validation, and teacher course approval workflow. It does not evidence the required learner assignment/exam/practice/classroom/finance/profile/support workflows.

## Findings

### SV05-01 — P1 — RBAC assertion can report PASS on a non-403 response

`sv04_api_e2e.ps1` uses:

```powershell
try { Invoke-RestMethod ...; throw 'Expected 403' } catch { Write-Output '[PASS] ...' }
```

A successful 200 response triggers `throw 'Expected 403'`, which is immediately caught and reported as PASS. The log therefore cannot establish HTTP 403. Replace with an explicit status capture (`Invoke-WebRequest` or a catch that checks `Response.StatusCode`) and fail unless status equals exactly 403 for both endpoints. Add a negative control proving a permitted endpoint is not treated as 403.

### SV05-02 — P1 — Required business workflows lack executable evidence

No accepted evidence demonstrates, with real isolated data: learner assignment load → submit → graded score; classroom exam start/finalize and score hidden before/present after publication; practice create/resume/submit; classroom join and member-only access; course detail approved/404 and learner authorization; profile/settings/support; wallet top-up/purchase/idempotency/entitlement. Existing JSON is mostly empty-state or status data (`subjects=0`, courses empty, wallet 0, no subscription, AI unconfigured). Teacher approval coverage cannot substitute for learner course-detail authorization or learner workflows.

Minimum closure: targeted isolated tests/scripts with sanitized request/response JSON and exit codes for each flow, or a documented source-level contract proving an existing test covers it. Use only `StudyAIDb_Clean_{GUID}`.

### SV05-03 — P1 — Browser evidence is smoke/navigation coverage, not business E2E

The browser script verifies labels, tab visibility, redirects, overflow, console/5xx counts, and page headings. It does not submit assignments, exams, practice sessions, join/access a classroom, verify publication gating, bookmark toggle persistence, course detail approved/404, wallet/subscription mutation, or profile/support persistence. The 17/17 label is not evidence for those workflows. Add focused browser/API checks or mark each missing workflow NOT RUN.

### SV05-04 — P1 — Browser QA masks credential/configuration and auth failures

`sv04_browser_qa.mjs` falls back to `learner@studyai.internal` / `Learner@123456` when environment variables are absent. It also ignores every console error containing `401 (Unauthorized)`, contrary to the requirement to ignore only known initial refresh requests. Remove hardcoded credentials; fail closed when credentials are absent; narrowly classify one documented refresh request if needed and record it.

### SV05-05 — P2 — Notes API remains enabled without retirement decision

The Student FE makes zero notes calls and legacy notes route redirects, while the notes controller/table/data remain. This preserves compatibility, but the required endpoint retirement/deprecation and external-consumer decision is not evidenced. Document the compatibility/deprecation window and owner, or explicitly accept continued legacy API support as the final product decision. Keep schema and rows unchanged.

### SV05-06 — P2 — Course detail authorization evidence is incomplete

The source filters `Status == "approved"` and has learner authorization, but no evidence requests an approved detail, a non-approved/nonexistent ID returning 404, and cross-role/access behavior. Add isolated API cases and sanitized responses.

### SV05-07 — P3 — Existing lint warnings remain

The report records six pre-existing warnings. They are non-blocking if unchanged and outside the Student V2 touched logic; retain as deferred with ownership.

## Findings SV-01–SV-08

- SV-01 navigation: implementation appears closed; browser count is direct evidence.
- SV-02 merged assignment/exam workspace: navigation exists, but learner submission/result publication evidence remains open under SV05-02/03.
- SV-03 courses: approved-only source filter exists; detail evidence remains open under SV05-06.
- SV-04 scoped service separation: source diff and bookmark integration test support closure.
- SV-05 legacy routes/Math 12: route and source guards are present; content data was empty in the API artifact, so published-content behavior is not fully evidenced.
- SV-06 lint warnings: deferred P3.
- SV-07 notes/bookmarks boundary: injection separation and bookmark test support closure; endpoint retirement decision remains SV05-05.
- SV-08 contracts: documented, but several required workflows remain unverified.

## Acceptance decision

**CHANGES REQUIRED.** Do not create final acceptance while P1 findings SV05-01 through SV05-04 remain open. After targeted remediation and evidence refresh, perform a delta review of these findings only. No source application changes are requested in this review document; remediation is owned by SV03–SV04.
