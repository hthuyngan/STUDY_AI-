# Content Manager V3 Local Review Handoff

Target: `feature/content-manager-v3`; current base: `8f89b10dec50335bb20cab8e08cbfca49f4cad30`.

## Required Local actions

1. Confirm branch and clean worktree; do not merge `main` or reset/force push.
2. Provision a unique isolated `StudyAIDb_Clean_{GUID}` using repository `DatabaseSafetyGuard` instructions. Verify the effective connection database name before startup. Never use `StudyAIDb`.
3. Run targeted `ContentManagementIntegrationTests`, `QuestionBankIntegrationTests`, `LessonCompositionIntegrationTests`, and `CurriculumLifecycleIntegrationTests`. Capture every test name, serialized request, HTTP response body/status, and relevant fixture entities for the 13 previously failing cases.
4. Compare against `BUSINESS_RULES.md`, `API_CHANGES.md`, and `CONTENT_V3_ROOT_CAUSE_REPORT.md`. Fix only demonstrated test-data/seed/runtime causes. Retain negative out-of-scope and duplicate tests, backend authorization, and publication checks.
5. Run 23/23 targeted SQL tests, backend unit/build/EF model check, frontend lint/typecheck/build/tests, and authenticated browser/E2E checks. Record exact SHA and logs in reports.
6. Review migration SQL if any migration becomes necessary. Do not apply to production or use automatic migration on protected DB.
7. Perform independent review and update findings tracker and acceptance report. Do not mark final approval until blockers close.

## Browser checklist

Verify unified learning-materials navigation, authoring without grade/subject selection, canonical Math 12 chapter/topic/lesson creation, question create/edit/archive/restore, import preview/deduplication, review/publish authorization, learner published-only visibility, search/filter/pagination, loading/error/empty states, and responsive layouts. Preserve legacy routes and confirm no access bypass.
