# Teacher V2 — Codex Review R1 (T00–T05)

- **Reviewed commit (HEAD):** `baeb84651df03fc823061f4356035c62f3ec8ed4`
- **Origin branch:** `origin/feature/content-manager-v3` (same SHA at review time)
- **Base:** `16fd65357044fea9e4d0119bf645d013b44d5cb5` (`git merge-base` confirmed)
- **Scope:** T00 Foundation, T01 Dashboard, T02 Classrooms, T03 Courses, T04 Students-in-class, T05 Materials. T06–T08 and T09+ were not reviewed.
- **Verdict:** **APPROVED** — no P0/P1 findings. Two P2 follow-ups are recorded below; they do not block R1 under the master prompt.

## Review summary

Reviewed the A1 diff and directly related controller/service/UI/test symbols. Teacher classroom, student, material and course paths retain server-side role/ownership checks; the added UI does not act as the security boundary. Course writes remain constrained to the teacher’s own draft/rejected courses, submission transitions to `pending`, and approval/rejection is an admin workflow. Assessment sources are filtered to `published`; the teacher material library remains separate from those system sources. Dashboard partial-request failures are surfaced in an alert and retry action rather than silently presented as complete data. The implementation report supplies isolated-DB API/browser evidence for cross-role denials and responsive behavior.

No P0/P1 issue was found in the reviewed delta. Archive/restore updates class status without deleting the class; transfer requires access to both source and destination and creates an audit log. Removing a student permanently removes the enrollment row, which is tracked as P2 because the page currently overstates the preservation guarantee.

## Findings

### R1-CX-01 — P2 — Removal permanently deletes enrollment provenance

- **Location:** `backend/src/StudyAI.Api/Features/Teacher/TeacherStudentsService.cs:149` (row deletion at line 173); UI statement at `frontend/src/teacher/TeacherClassroomsPage.tsx:231`.
- **Reproducer:** As the owning teacher, remove an enrolled learner, then inspect class membership history. `RemoveStudentAsync` calls `_db.ClassroomStudents.Remove(enrollment)` and saves; unlike transfer, it writes no audit event or retained enrollment-history record. The UI reports that learning history remains intact.
- **Risk:** Assignment/assessment records may remain, but enrollment provenance and the original timestamp are irrecoverable from the membership row. This is an audit/history gap, not evidence that grades or submissions are deleted.
- **Minimal fix:** Preserve membership history on removal (inactive state/timestamp/actor, or an audit event) and exclude inactive memberships from active-list queries. Avoid deleting learning records.
- **Acceptance check:** In an isolated DB, remove a learner and verify the learner is no longer active while original enrollment/removal actor/time and prior learning records remain auditable; re-enrollment must not overwrite history.

### R1-CX-02 — P2 — Unit-test project fails compilation on missing interface member

- **Location:** `backend/tests/StudyAI.UnitTests/LessonContentBlockValidationTests.cs:96`; required member at `backend/src/StudyAI.Api/Features/Content/ILessonCompositionService.cs:7`.
- **Reproducer / actual:** Ran `dotnet test backend/tests/StudyAI.UnitTests/StudyAI.UnitTests.csproj --no-restore --filter FullyQualifiedName~LessonContentBlockValidationTests`. Compilation fails with CS0535 because the stub lacks `CreateDraftRevisionFromPublishedAsync(string, IReadOnlyList<LessonContentBlockInputDto>, string, string, CancellationToken)`. No tests execute.
- **Risk:** The unit-test project is not buildable, so its regression evidence is unavailable. This is a test-suite compile defect in the Content interface stub, not a confirmed Teacher runtime defect.
- **Minimal fix:** Add the missing interface member to the stub with a throw consistent with other unused members, or a minimal return if exercised. No production Content Manager change is needed.
- **Acceptance check:** The filtered command compiles and executes; then run relevant Teacher unit tests if available.

## Test and evidence record

- **Directly run by Codex:** the filtered unit-test command above — **FAILED at compilation** with CS0535 at line 96; no DB connection used.
- **Provided by Antigravity:** FE typecheck, lint (0 errors, 7 out-of-scope warnings), build and Vitest (19/19); targeted integration selection reported 17/17 passing on `StudyAIDb_Clean_{GUID}` under Testing; API RBAC examples returned 403 for cross-owner/learner requests; browser checks at 1440/768/375 reported pass with no horizontal overflow, console errors or HTTP 5xx. These were not rerun by Codex.
- The 17-test selection provides useful workflow coverage, but the unit-test compilation failure leaves the unit layer unverified. No SQL or browser tests were run by Codex.

## Decision

**APPROVED** for R1 T00–T05 with the two P2 follow-ups documented. No source changes were made. This approval does not cover T06–T08, later modules, or full Teacher V2 acceptance.
