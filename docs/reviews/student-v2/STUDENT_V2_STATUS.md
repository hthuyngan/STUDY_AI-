# Student V2 — Status

- **Current Stage**: **SV05 Final Review — CHANGES REQUIRED**
- **Target commit reviewed**: `5cbaa98835c439a105c5e3615846286944d8c6df`
- **Review artifact**: `STUDENT_V2_CODEX_REVIEW.md`
- **Final acceptance**: Not created. P1 evidence-integrity and workflow-coverage findings remain open.

## Closed or substantially evidenced

- 11-item sidebar and merged workspace navigation.
- Math 12 source guards and legacy notes redirect.
- Student notes UI/API call removal.
- Bookmark service injection boundary and targeted bookmark isolation test.
- Historical notes table/data preservation in the bounded diff.
- Approved-only course list/detail source filter.
- Frontend typecheck/lint/build/test claims as reported by SV04; six lint warnings remain deferred.

## Open SV05 findings

- **SV05-01 P1:** API RBAC script catches its own `Expected 403` assertion and can report PASS for any response.
- **SV05-02 P1:** Required learner assignment/exam/practice/classroom/course-detail/finance/account/support workflows lack real isolated evidence.
- **SV05-03 P1:** Browser QA is navigation/smoke coverage, not business E2E for the required workflows.
- **SV05-04 P1:** Browser script has hardcoded credential fallbacks and ignores all console 401s.
- **SV05-05 P2:** Notes API compatibility/deprecation decision is undocumented.
- **SV05-06 P2:** Course detail approved/404/access cases are not evidenced.
- **SV05-07 P3:** Six existing lint warnings remain deferred.

## Required next action

SV03–SV04 should refresh only the evidence for SV05-01 through SV05-06 using `StudyAIDb_Clean_{GUID}` and sanitized artifacts. Then Codex Local performs a delta review. Do not run against or write to `StudyAIDb`; do not create a branch/worktree; do not change application source in this review.
