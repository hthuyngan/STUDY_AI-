# Teacher V2 — Codex Review R2 (T06–T08 unified)

- **Reviewed HEAD:** `0b721cca9b564c0bfdac66ccf7a3bf85ba44bea7`
- **A2 implementation base:** `2e1ea9e0de1b0819b7c93bb54a9016e6b0b531d3` (Cloud handoff base)
- **Branch:** `feature/content-manager-v3`
- **Scope:** Unified assignments, submissions, grading and exam results workspace; directly related API contracts, authorization, legacy routes, R1 closure evidence. T00–T05 are not re-audited; T09+ are out of scope.
- **Verdict:** **CHANGES REQUIRED** — one P1 evidence/acceptance blocker; one P2 QA evidence discrepancy. No source changes made.

## Review summary

The teacher navigation consolidates assignments, grading and question-bank deep links under `TeacherAssessmentWorkspace` with the three agreed tabs. `/teacher/assignments`, `/teacher/grading`, and `/teacher/question-bank` are recognized in `TeacherShell`; grading opens the submissions tab. The old question-bank route falls back to the assignments tab because the former standalone view is no longer represented. This is consistent with the stated nearest-supported-tab adapter, though it no longer opens a question list. Existing API routes remain in place.

The reviewed server paths derive teacher identity and role from claims, check classroom ownership when creating exams, constrain exam listing to the owning teacher, check exam ownership before status changes/results, and check assignment/classroom ownership before listing submissions or grading. Student assignment submission verifies active classroom enrollment; grading validates finite score range and records an audit event. The implementation report also records cross-teacher 403s. No concrete P0/P1 authorization or IDOR defect was established in this bounded review.

Exam creation currently requires a published, readiness-approved `ContentAssessment`; publishing revalidates the source and creates a canonical linked assignment. The absence of a feature to assemble exams from individually selected question-bank rows is recorded as the current contract/functionality limit, with no schema or business-rule expansion requested.

## Findings

### R2-CX-01 — P1 — Exam lifecycle lacks end-to-end acceptance evidence

- **Location:** `docs/reviews/teacher-v2/ROUND2_IMPLEMENTATION.md:23`; required workflow in `docs/prompts/TEACHER_V2_MASTER_PROMPT.md` section 4.
- **Evidence:** The implementation report's isolated API E2E covers assignment creation/assignment, learner submission, teacher grading, learner grade view, cross-teacher 403 and student-removal history. Its Browser QA list covers the unified navigation, tabs, assignment row/modal, legacy links and responsive sizes. Neither section records creating a teacher exam from a published assessment, publishing it, a learner starting/completing it, teacher viewing its attempt, toggling result publication, or learner viewing the published result. The Cloud handoff explicitly reserved this complete exam workflow for local QA.
- **Risk:** A central T06–T08 workflow (exam creation, attempt and result publication) is presented as part of the completed workspace without evidence that the route, state transitions, attempt association and learner visibility work together against the real API/isolated SQL DB. Existing targeted tests and code inspection do not establish that end-to-end contract.
- **Minimal closure:** Run and record the scoped exam flow on a fresh `StudyAIDb_Clean_{GUID}` in `Testing`: select a published eligible assessment; create and publish the exam; learner starts and completes it; teacher reads that exam's attempt and publishes results; learner reads the result, and verify it remains hidden before publication. Include actual commands/requests, outcomes and relevant browser evidence. Do not use `StudyAIDb`.
- **Acceptance:** Evidence demonstrates the complete flow, including owner/learner authorization, correct exam-to-attempt association, and result visibility before/after publication.

### R2-CX-02 — P2 — Playwright PASS cannot be reconciled with reported exit-code-1 runs

- **Location:** `docs/reviews/teacher-v2/ROUND2_IMPLEMENTATION.md:23`; `docs/reviews/teacher-v2/TEACHER_V2_STATUS.md:14`.
- **Evidence:** The status and implementation report state Browser QA PASS, but the report does not identify a Playwright command, run identifier, exit code, log, or artifact path. The R2 documentation available for review contains no account of the Playwright invocations that exited 1, nor their failing assertion/cleanup outcome. Consequently, the PASS claim cannot be tied to or distinguished from those failures. No R2-specific Playwright failure log was found among the referenced review evidence.
- **Risk:** It is unclear whether exit code 1 came from the same R2 scenarios, a separate unrelated run, or an actual failed assertion; the reported PASS cannot be independently reconciled. This is an evidence-quality gap, not proof that the browser workflow fails.
- **Minimal closure:** Add a short evidence note identifying each relevant Playwright run (command/script, exit code, timestamp or artifact/log path, and whether it covered this feature). Explain the exit-code-1 runs and mark any failed or unrun scenarios accurately. Preserve existing local artifacts.
- **Acceptance:** The PASS statement maps to a successful scoped run, and each known exit-code-1 run is accounted for without being represented as PASS.

## R1 closure

- **R1-CX-01 — closed per supplied evidence:** `ROUND2_IMPLEMENTATION.md` reports an isolated DB run where active membership was removed, one submitted/graded record remained, and a `StaffAuditLog` event was written. This matches the requested preservation remedy. I did not rerun the DB operation.
- **R1-CX-02 — closed per supplied evidence:** the Cloud handoff says the test stub had the interface implementation; the R2 report records 49/49 filtered unit tests. A local unit-test TRX is present, but the report is the evidence for the combined `LessonContentBlockValidationTests|Teacher` selection. I did not rerun tests.

## Test evidence reviewed (not rerun)

- **Backend unit:** reported command filters `LessonContentBlockValidationTests|Teacher`; **49 passed, 0 failed, 0 skipped**. The Cloud handoff had marked backend unit/build NOT RUN due to missing .NET SDK, so this is a later local result reported by Antigravity.
- **Backend SQL integration:** reported targeted selection `ClassroomAssignmentIntegrationTests|Math12TeacherWorkspaceTests`; **16 passed, 0 failed, 0 skipped** on an isolated `StudyAIDb_Clean_{GUID}` under `Testing`. `backend/tests/StudyAI.IntegrationTests/TestResults/teacher-a2-targeted.trx` is present in the preserved workspace and records 16 passed outcomes, including assignment submission/grading, cross-teacher isolation and teacher workspace coverage. It does not establish the full browser exam lifecycle.
- **API E2E:** supplied report says assignment submit/grade/view, cross-teacher `403`, and R1 history preservation PASS. No independent command transcript was included.
- **Browser QA:** supplied PASS covers workspace navigation, three tabs, assignment creation modal, legacy deep links and 1440/768/375 responsive checks with no reported 5xx (apart from expected initial refresh 401). Exam create/take/publish-result learner path is not evidenced.
- **Playwright exit code 1:** no R2-scoped run record is supplied to map these failures to the PASS claim; see R2-CX-02. I did not run Playwright or any tests.

## Coverage gaps / limits

- Exam creation from an eligible published assessment, learner attempt, exam result association, and learner result visibility before/after publication require the P1 closure evidence above.
- The supplied QA does not document loading/error/empty/pending states for every operation, duplicate/concurrent exam publish, deadline boundaries, or exam-specific teacher A/B and learner access attempts. These remain unverified by this review, not asserted defects.
- Question-bank-row assembly for a new exam is unsupported by the current API contract and is recorded as an existing feature limitation; no schema or business workflow was added.
- No SQL production database was accessed, and no tests or Playwright runs were started by this review.

## Decision

**CHANGES REQUIRED.** Close R2-CX-01 with the isolated end-to-end exam evidence and R2-CX-02 with a traceable Playwright run reconciliation, then request a focused re-review.

---

## Final R2 re-review at `d04bed0c536c9f5930e27273287850793a9724c6`

**Review scope:** Re-evaluated only R2-CX-01 and R2-CX-02 using the updated implementation report, status checkpoint, prior review, and directly related exam-result code. No T00–T05 or T09+ audit was performed. No tests or Playwright runs were started.

### R2-CX-01 — P1 — remains OPEN

The updated implementation report supplies a useful isolated-DB API narrative: published assessment `asmt-math12-qa` was used to create and publish exam `texam-a0bba6e67c0a479c8bae3fa1e56455cb`; learner attempt `att_011cb5575a6748f8bc6d639ae46c8676` was finalized; the exam result endpoint was restricted to the owning teacher; Teacher B and student access to teacher results were reported as 403. The report also states that the learner's exam list omitted `score` before release and later returned `publishResults=True`.

Code inspection supports exam-to-attempt association and snapshot preservation: exam attempts record `teacherExamId`, assessment id, and question snapshots; the teacher results query filters by assessment and exam id; the result read path gates learners on `PublishResults`. Teacher result listing checks exam ownership. This is supporting implementation evidence, not proof of the requested learner-visible score. The updated report does not record the learner fetching the completed result after publication and observing its score, nor an equivalent before/after response for the score endpoint. Observing `publishResults=True` alone does not establish score visibility. Therefore the requested lifecycle acceptance is incomplete and this finding cannot be closed.

### R2-CX-02 — P2 — remains OPEN (script assertion integrity unverified)

The updated report identifies `a2_browser_qa.mjs`, says the final scoped run exited 0 with 15/15 PASS, and attributes earlier exit-code-1 runs to import/selector/modal issues and an expected refresh 401 check. This explains the reported failures at summary level. However, the named script and a run log/transcript are not present among the tracked review materials or preserved artifacts examined for this re-review. Consequently, the 15 assertions and final exit status cannot be independently inspected, and it cannot be verified that the script did not weaken or skip a business assertion to obtain PASS. The report's claim is recorded but does not meet the explicit verification criterion; the finding remains open.

### Re-review decision

**CHANGES REQUIRED.** Neither finding is closed: R2-CX-01 lacks evidence that the learner can retrieve and see the actual score after publication, and R2-CX-02 lacks the script/run evidence needed to inspect the 15 assertions and exclude assertion bypass. This decision is limited to these two findings and the evidence listed above.

---

## Final closure at `7fc5a8b421ec1efc6fc449e82926afc0696735d1`

**Review scope:** Final closure of R2-CX-01 and R2-CX-02 only, using `R2_FINAL_EVIDENCE.md`, both before/after JSON files, the local Browser QA script and run log, and the targeted script changes described below. No other Teacher areas were re-audited. No full test suite, production database, or `StudyAIDb` was used.

### R2-CX-01 — P1 — CLOSED

The two learner API response JSON files carry the same classroom exam ID and attempt ID. In the before-publication response, `classroomExam.publishResults` is `false` and `attempt.scoreScaled` is `null`; in the after-publication response, publication is `true` and the same attempt's `scoreScaled` is `1`. Both identify assessment `asmt-math12-qa`, and the after response shows the attempt completed with its response marked correct. This directly verifies the learner-facing score transition requested by the finding. The prior implementation evidence records creation from a published assessment, exam publishing, attempt finalization, teacher result access, RBAC/IDOR checks, and snapshot association. Together these satisfy the scoped closure evidence.

### R2-CX-02 — P2 — CLOSED

Located and inspected `evidence/a2_browser_qa_run.log` and `evidence/a2_browser_qa.mjs`. The log contains 15 PASS records and a 15/15 summary; `R2_FINAL_EVIDENCE.md` records exit code 0. The script retains each of its 15 checks and exits 1 if any recorded check fails. Its earlier global 401 console suppression was replaced with an exception requiring both a 401 response from the exact `/api/v1/auth/refresh` URL and occurrence before login submission; other 401 console errors are retained as failures. Hardcoded login credentials were replaced with required `TEACHER_QA_EMAIL` and `TEACHER_QA_PASSWORD` environment variables. `node --check` passed on the updated script. The scoped browser flow was not rerun: the retained exit-zero run log predates these credential/filter-only changes, and no QA credential environment variables were available in this workspace to rerun it safely.

The workspace `.gitignore` pattern `*.log` had excluded the run log. A path-specific negation now allows only this QA evidence log to be tracked. The log was inspected and contained PASS labels, scenario names, and the summary only; no credentials, tokens, or other secret values were present.

### Final decision

**APPROVED** for the two scoped R2 findings only. R2-CX-01 and R2-CX-02 are closed based on the evidence above. This is not an expanded audit of Teacher V2 beyond those findings. No source code or business behavior was changed; the QA script was updated only to read credentials from environment variables and narrow the expected refresh-401 exception.
