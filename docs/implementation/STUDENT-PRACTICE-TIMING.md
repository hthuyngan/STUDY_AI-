# Student Practice Timing and Session Recovery

## Assignment

Implement this feature end to end on branch `codex/student-time-tracking`. Treat this document as the execution brief, not as a substitute for completing the work. Continue through implementation, targeted tests, fixes, verification, and a concise handoff. Do not stop after analysis or a partial backend/frontend change.

## Product goal

Give learners a clear timer and preserve reliable timing evidence for each question so later personalization can distinguish stable mastery from uncertain results. Timing is evidence, not proof of guessing, cheating, health, or intent. Never label a learner based only on speed or one score.

## Required learner experience

1. Timed exam sessions show a countdown based on the server-provided `ExpiresAt`; the server remains authoritative for expiry and submission.
2. Untimed practice sessions show elapsed active time. Keep the timer visible and accessible, and avoid announcing every second to screen readers.
3. Show that answers and progress are saved. Learners can navigate between questions, mark questions for review, reload, close/reopen the browser, and resume the same in-progress session without duplicate attempts or duplicated elapsed time.
4. Count question time only while the practice page is visible and active. Do not count hidden-tab/background time or time after the session ends. Handle visibility changes, unload/reload, intermittent network, and duplicate submissions safely.
5. On results, show each question's recorded active time where useful, alongside correctness. Explain neutrally that time is one signal and does not determine mastery by itself.
6. Preserve the existing exam deadline behavior, scoring, answer saving, navigation, accessibility, and all other learner flows.

## Data and API requirements

- Review existing `AssessmentAttempt`, `AssessmentResponse`, `SuspendDataJson`, and `SaveAnswerRequest.TimeSpentMs` contracts before changing schema. Reuse existing fields where safe; add a migration only if necessary.
- Persist cumulative active milliseconds per question in a durable existing record or session state and expose it through the result DTO. A refresh must not reset previously persisted durations.
- Time updates must be additive/idempotent by design: retries must not double-count the same interval. Prefer a monotonic client interval identifier/sequence or a server-safe delta protocol. Bound each accepted interval and reject invalid question IDs, negative values, completed sessions, expired sessions, and cross-user writes.
- Keep aggregate session time consistent with per-question time; avoid counting the same interval in both the client-supplied final total and incremental answer saves.
- Avoid excessive network requests. Batch small intervals or flush on question change, periodic checkpoint, visibility loss, before unload where reliable, and submit. Do not rely on `beforeunload` as the only persistence path.
- Preserve legacy sessions/results where per-question time is absent; represent missing timing as unavailable/zero without breaking old records.
- Do not expose behavior timings or inferred personal weaknesses to teachers in this feature. The learner sees their own detailed timing. Existing course enrollment/RBAC behavior must remain unchanged.

## Implementation scope

- Frontend: `StudentPracticePage` session timer, visible-time accumulator, per-question accumulator, navigation/submit/visibility flush, retry handling, restored state, and learner-facing result display.
- Backend: save-time endpoint/service, result DTOs, validation, cumulative persistence, response records, and any necessary unit tests.
- Contracts: frontend API types and serialization must match backend DTOs exactly.
- Tests: timer display/countdown and elapsed timer; active-tab accounting; switching questions; repeated edits; network retry; refresh/resume; expiry; submit once; time returned in results; old session compatibility; per-user ownership and bounds.
- Review product wording and accessibility. Avoid claims that timing identifies guessing or cheating.

## Required workflow

1. Inspect the current implementation and existing uncommitted work. Preserve all user changes. Keep this feature isolated to the current branch.
2. Implement complete frontend/backend behavior and targeted tests. If SQL testing is required, use only a uniquely named `StudyAIDb_Clean_{32-hex-GUID}` database and follow `docs/environment-audit/DATABASE_LIFECYCLE_RULES.md`.
3. Never run tests, fixtures, migrations, seed, or writes against `StudyAIDb` or any non-Clean database. Do not disable `DatabaseSafetyGuard`.
4. Run targeted tests first, fix failures, then run the appropriate milestone regression: frontend test/build/lint and backend unit tests. Run integration tests only after verifying their DB isolation target.
5. Review the final diff for unrelated changes, secrets, regressions, and generated artifacts. Do not discard or rewrite unrelated existing local edits.
6. Commit only if permitted by the active instructions and only feature-scoped changes. Do not push, merge, or touch `main` without explicit authorization.

## Acceptance criteria

- A learner can see an accurate countdown for timed exams and active elapsed timer for untimed practice.
- Per-question active duration survives refresh/resume and is available in the result data.
- Hidden/background time is not counted; server deadline remains authoritative.
- Duplicate requests/retries do not inflate duration; submission remains idempotent.
- Timing is not shown to teachers and is not treated as a standalone mastery or misconduct verdict.
- Existing scoring, answer persistence, resume, course scope, RBAC, and unrelated flows pass relevant regression checks.
- Build and targeted tests pass, or any blocked verification is clearly reported with evidence. No test against protected `StudyAIDb`.

## Verification status — 2026-12-17

- Implemented the learner timer, per-question active-time checkpoints, resume state, neutral result display, and backend persistence/validation.
- SQL Server integration verified two concurrent cumulative time updates and two concurrent submissions against the fixture's ownership-tracked `StudyAIDb_Clean_{GUID}` database. The result retained 10 seconds for the question/session and one response row; the fixture cleaned up its own database. No protected or caller-owned database was used.
- Latest regression: frontend 70/70 tests; backend unit tests 525/525; practice SQL integration class 14/14. Frontend build, typecheck, and lint pass. Build still reports the existing MathLive chunk-size warning; backend emits existing nullable/obsolete warnings.
- Concurrency is serialized per attempt through a transaction-owned SQL application lock, with the configured EF execution strategy. The frontend waits for in-flight checkpoints before submitting and pauses active-time capture during submission.
- At submission, the backend derives aggregate session time from persisted per-question totals when available; the request's aggregate is used only for legacy sessions without per-question timing.
- Teacher-authorized session/result views omit detailed and aggregate timing; an authorization unit test verifies the learner retains their own timing.
- No browser-driven E2E run has been performed. The in-browser component behavior is covered by frontend tests; live SQL API persistence and concurrency are covered by the isolated integration fixture.
- No commit or push has been made. Existing unrelated working-tree edits were preserved.
