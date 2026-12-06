# Implementation Plan

1. Establish a reproducible source-only baseline and document live-data limitations.
2. Consolidate navigation and authoring entry points around Learning Materials while preserving deep links and used workflows.
3. Enforce product scope in chapter/lesson/question/import authoring using stable catalog values and fail-closed validation.
4. Correct dashboard statistics to aggregate actual Math 12 chapter relations.
5. Review role guards, learner publication behavior, import scope, data integrity and responsive UI.
6. Run only targeted verification that cannot touch `StudyAIDb`; report all checks accurately. If safe isolated DB configuration is unavailable, do not run database-backed tests.
7. Complete reports, inspect diff, commit meaningful groups and push only after verification.
