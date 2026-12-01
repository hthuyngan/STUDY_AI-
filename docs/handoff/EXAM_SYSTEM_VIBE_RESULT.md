# P05B — Student examination workflow

Branch: `feature/student-role-vibe-redesign`  
Base checkpoint: `93e0e0e56ff5a01e7614974ceee11dbe44580095`

## Architecture and routes

The new exam flow extends the existing `StudentPracticeService` session lifecycle. It reuses `sess_` attempt ownership, server timestamps, saved answers, resume, submission, result review, mastery updates, and revision planning. The separate matrix-generation endpoint now delegates blueprint starts into that lifecycle as well.

- `GET /api/v1/practice/blueprints?subjectId=sub_math12` returns the existing blueprint definitions plus availability calculated from currently published Math 12 questions.
- `GET /api/v1/practice/published-assessments?subjectId=sub_math12` returns safe summaries of assessments whose assessment, lesson, chapter, and curriculum are published and in scope. It does not include answer keys.
- `POST /api/v1/practice/sessions/blueprints/{blueprintId}?chapterId=...` creates or resumes an exam strictly from its blueprint.
- `POST /api/v1/practice/sessions/assessments/{assessmentId}` starts or resumes a published Content assessment.
- Existing `GET/POST /api/v1/practice/sessions/{sessionId}`, answer, submit, and result routes continue to serve the exam session.

The Student **Bài đánh giá và thi thử** workspace now offers published assessments, blueprint availability and structure, active exam resume, and recent results. Both start actions navigate to the existing timed question workspace. All exam questions use the existing MathRenderer pipeline.

## Blueprint selection and score rules

The generator enforces each section’s question type, count, and configured cognitive-level distribution using published Math 12 questions. Chapter practice additionally filters by the selected chapter. It returns a conflict with the shortage when the required bank is incomplete; it never fills gaps with a different question type or generated content. Unknown blueprint IDs are rejected.

Blueprint papers are explicitly labeled as generated from a blueprint and not as official exam papers. The official blueprint describes an official format; the generated paper itself is not represented as an official source.

Scoring is calculated by the server from a private per-attempt snapshot:

- 2025 structure: multiple choice `0.25` each; true/false groups use the configured partial-credit scale (`0.1`, `0.25`, `0.5`, `1.0` for one through four matching statements); short answers use `0.5` each.
- Legacy 50-question structure: `0.2` each.
- Chapter practice: section maximum divided by its question count (`0.4` each for the current blueprint).
- Diagnostic: section maximum divided by its question count (`10/15` each), avoiding rounded weights that could exceed the ten-point maximum.
- Published assessments use their pinned answer, type, options, and points where available. Their configured passing percentage determines the pass status.

Scores are stored as earned raw points and a normalized ten-point score. Submitted session time and score values are not trusted. The server sets start and expiry times, rejects answer saves after expiry, uses saved server answers after the deadline, and returns an existing result for repeated submissions. A question can only be answered or marked for review if it belongs to the session.

Answer snapshots are removed from assessment-attempt list/detail responses while in progress; the practice session response contains question text and options only. Results expose answers and explanations only after completion. Attempts are owner-checked, and `sess_` attempts cannot be updated or finalized through the generic assessment-attempt API.

## Published assessments and personalization

The published-assessment list uses `ContentAssessment` with its linked published lesson/chapter and pinned `AssessmentQuestion` records. Content management endpoints remain Content-authorized and are not used as student read endpoints. If the published assessment has unsupported question types, invalid points, stale pinned questions, or unpublished curriculum parents, start is rejected with an explanation.

After saving the completed attempt and responses, the existing mastery service processes the attempt idempotently. Timed exam sessions also call the existing revision planner. No new analytics or recommendation algorithm was added; dashboard, knowledge profile, topic mastery, and learning-path services continue to use their existing persisted attempt/response data.

## Data and security changes

- No migration or schema change.
- No seed, reset, SQL troubleshooting, or database record changes were run during implementation.
- No production mock content was added.
- Published assessments without source provenance are labeled only as published assessments. They are not called official, reference, or practice papers without source data to justify that classification.
- All roles outside Student retain their existing screens and routes.

## Validation

- `npm run build` in `frontend/`: passed (TypeScript and Vite production build). Vite emitted a large-chunk advisory; build completed successfully.
- `bun run build` could not start because this shell has no `bun` executable. The same package build script passed with the available Node/npm runtime.
- `dotnet` is not installed in this Cloud shell (`/bin/bash: dotnet: command not found`), so backend build validation remains for Local.
- No full test suite, database integration, or end-to-end test was run.
- `git diff --check`: passed after the final documentation edit.

## Local acceptance checklist

1. Build the backend on Local with the configured .NET SDK; inspect warnings and errors.
2. Sign in as a Student and load the blueprint list. Verify availability counts and shortage reasons against the Local question bank.
3. Start one eligible blueprint; confirm section counts/types/difficulty targets, question rendering, answer saves, review flags, refresh/resume, deadline behavior, and result scoring. For the 2025 structure, verify all four true/false partial-credit cases.
4. Attempt a blueprint with an insufficient pool; confirm the API refuses to create a partial or substituted paper.
5. Start a published assessment; confirm its published status/scope, pinned version, duration, score weights, and passing threshold are used.
6. Inspect in-progress attempt/list payloads for answer-key absence. Confirm completed review shows keys/solutions and repeated submit returns the same result.
7. Confirm completed results appear once in history and update the existing knowledge profile/mastery and revision plan.

## Remaining limitations

Cloud had no .NET SDK or Local SQL Server access, so backend compilation and live-data acceptance remain unverified here. Blueprint availability is calculated against the current global Math 12 question pool; chapter-specific selection is revalidated at start and may still report a shortage for a particular chapter. Content assessments do not currently carry an authoritative source classification, so the UI only calls them published assessments.
