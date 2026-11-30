# Student Role Redesign Result

## Source and delivery

- Base: `feature/teacher-role-vibe-redesign` at `f09be46476d54af38e5c9e736e6d999c809d3551`
- Implementation branch: `feature/student-role-vibe-redesign`
- Consolidated PR target: `feature/teacher-role-vibe-redesign` (not merged)
- Product scope: authenticated learner role; published Math 12 curriculum only.
- UI reference: accepted Admin, Content, and Teacher shells, tokens, and shared controls.

## Route inventory and changes

- `/student/overview`: actual dashboard statistics, recent attempts, curriculum entry, and next learning-path lesson.
- `/student/learn`: published subject/chapter/lesson browser and lesson reader with safe Markdown/math rendering, server-checked lesson questions, resources, and student-authored notes.
- `/student/practice`: practice, adaptive, and timed sessions; server-owned session persistence, timing, scoring, and result review.
- `/student/assessments`: owned attempt history, resumable practice sessions, and published exam blueprint information.
- `/student/assignments`: active assignments for enrolled classes, deadline/state, Math content, existing submissions, teacher feedback, and submit/update flow through Teacher assignment APIs.
- `/student/path`, `/student/progress`: actual learning-path steps, mastery, accuracy, topic progress, and meaningful no-history states.
- `/student/ai-tutor`: real conversation/history APIs; simulated or unavailable providers are identified and sending is disabled.
- `/student/classrooms`: joined classrooms, teacher, announcements, materials, and join-by-code.
- `/student/review`: owned incorrect attempts and review/resolve actions, respecting withheld answer keys.
- `/student/notes`: saved learner notes.
- `/student/support`: self-service support request creation, ticket details, replies, pagination, and closed-ticket handling.

The responsive shell routes only authenticated `learner` users to Student UI. Admin, Content, and Teacher route handling was preserved.

## Contract and workflow notes

- Practice attempts use the existing `/api/v1/practice` lifecycle; answers are recoverable by session ID and the server response remains authoritative for results.
- Teacher assignment APIs filter by classroom enrollment, expose the learner's own submission, and enforce due dates/submission rules. The Student UI lists only active published assignments.
- Support uses authenticated self-service endpoints, not Admin support routes.
- AI responses are not fabricated by the UI. Provider readiness is read from `/api/v1/ai/status`.
- No backend source, schema, migration, or database content was changed. ProductScope, authorization, assessment integrity, and ownership checks remain server controlled.

## Validation

- `git diff --check`: passed.
- Frontend production build (`npm run build`, including `tsc --noEmit`): passed.
- Vite reports the existing large JavaScript chunk advisory.
- Full frontend/backend/database suites were not rerun per request. No SQL Server or external AI runtime validation was performed; those checks remain for Local Windows.

## Local verification checklist

1. Sign in as a learner and visit each listed `/student/*` route at desktop and narrow mobile widths.
2. Confirm published curriculum/lesson access, check a lesson question, save a note, and verify it appears in Notes.
3. Start and refresh an active practice session, then submit and review the server result.
4. Confirm enrolled-class active assignments only; submit a response and verify Teacher feedback appears after grading.
5. Verify AI status with the configured provider; when unavailable or simulated, confirm the composer remains disabled with its actual status explained.
6. Join a classroom only with its supplied code and confirm private ticket replies/closed-ticket restrictions.

## Pull request handoff

- Implementation commit: `e58c8bd` (`feat(student): add classroom assignment workflow`), following `fdf7604` (`feat(student): build Math 12 learning workspace`).
- GitHub rejected `gh pr create` with `Forbidden`. No PR was created and no retry was made.
- Manual compare/create link: https://github.com/hthuyngan/STUDY_AI-/compare/feature/teacher-role-vibe-redesign...feature/student-role-vibe-redesign?expand=1

## S19–S21 remediation (2026-11-30)

- **S19 root cause:** learner rendering flattened structured `contentBlocks` into `key: value` strings, and lesson object sections serialized values without interpreting their DTO shape. Corrected this by switching on the backend validator's actual published block types (`text`, `markdown`, `formula`, `example`, `exercise`, `image`, `video`, `summary`, `reference`, and `table`), using the existing safe Markdown and KaTeX renderers. Formula `displayMode` is honored; exercise answer keys are never rendered. Existing separately authorized YouTube embeds and resource links remain intact.
- **S20 root cause:** the quick check mapped every lesson question into the DOM, and the lesson reader did not receive curriculum order. Replaced the list with a one-question workspace retaining answer/result state by question ID, mathematical option rendering, position, and previous/next controls. Added lesson navigation derived from the currently published course response, without fixed IDs.
- **S21 root cause:** Student assessment history interpreted normalized `ScoreScaled` (0–1, from assessment finalization) as a value already on a 0–10 scale. Added `scoreOutOfTen` and normalize fraction-valued attempt rows while preserving existing 0–10 values, custom maxima, zero, and missing scores. Dashboard recent rows derive the 0–10 display from authoritative correct/total counts. Practice-result `ScoreScaled` is already 0–10 per `PracticeDTOs` and remains unchanged.
- **Validation:** final `git diff --check` and frontend production build passed. Focused runtime verification against published lesson payloads and Local attempt records remains pending on Local Windows; no database content was changed and no backend scoring calculation was modified.

## S22–S23 remediation (2026-11-30)

- **S22 root cause:** practice creation already accepted chapter, lesson, difficulty, question type, and skill filters, and `question-count` exposed the same filter contract, but the Student configuration omitted them. Added dependent selectors backed by the published Math 12 course response; topic selection maps to the service's existing `skillId` substring filter. Difficulty and type values match current backend filters/import enums. The availability count guards empty combinations. No backend extension was needed.
- **Session recovery:** the self-owned `/api/v1/me/assessment-attempts` list is reused to show unfinished `sess_` practice sessions, answer count, last activity, and expiry when present in suspend data. Resume keeps the original session ID and existing server-saved answers. This preserves the prior local-storage recovery path.
- **S23 root cause:** assessment history only displayed a transformed technical ID and had no details action. Attempt rows now show human-readable fallback labels/statuses, dates and score formatting, load a detail view through the ownership-protected single-attempt endpoint, and route completed practice-session reviews through the existing result API. Verification labels are localized.
- **Blueprint capability:** the available exam-prep controller exposes blueprint list and detail only. No supported endpoint creates/starts an assessment from a blueprint, and the existing practice service does not apply blueprint section composition. Blueprints are explicitly labeled as informational; no false start action was added. Timed exam practice remains available through the existing practice-session flow.
- **Limitations/Local checks:** completed non-session assessment attempts can show permitted attempt metadata, but detailed question review depends on answer release in the existing API. Verify chapter/topic filter combinations, unfinished-session resume/timer behavior, owned attempt detail, and Local data at 1366×768 and 970×698. No backend code, schema, migrations, or database records were changed.
