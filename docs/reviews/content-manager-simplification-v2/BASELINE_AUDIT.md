# CS00 Baseline Audit

Date: 2026-12-06  
Branch: `feature/content-manager-simplification-v2`  
Baseline: `2cf2492e560d5e131ee2f1d61fcba51379d38633` (based on `origin/main`)

## Scope reviewed

- Content Manager UI shell, curriculum/catalog, lessons, questions, import/review, overview.
- Content API controllers and services for catalog, chapters, lessons, questions, workspace and import.
- Curriculum entities, product scope helper, student curriculum service, migration definitions and project API contracts.
- Git state and repository instructions.

## Findings

- The sidebar exposes separate “Chương trình học” and “Bài học & Học liệu” pages. The catalog page includes curricula, subjects, chapters, topics, grades and editions; chapter/lesson authoring already has dedicated lifecycle endpoints.
- Authoring requests generally require `CurriculumEditionId` for chapters and `ChapterId` for lessons, but no default edition resolver is present in `ContentChaptersService`.
- `ProductScope` defines the stable product scope as grade `12`, subject code `MATH12`, ID `sub_math12`, framework `GDPT 2018`. This is an application contract, not proof that the corresponding live DB rows exist.
- The dashboard filters legacy `ContentSubject` rows by grade/name and then matches chapters by `OrderIndex` to a hardcoded six-chapter list. It aggregates lessons/questions/materials across broader sets, so totals and per-chapter stats can diverge.
- Legacy and canonical catalog models coexist. Student curriculum reads and learning history rely on catalog/lesson IDs; no schema/table deletion is justified.
- Learner publication checks exist in the lesson lifecycle and student APIs; preserve them.
- Existing content import supports legacy subject/grade declarations and has explicit scope validation in parts of the import flow.

## Data/database facts and limits

- No database connection was opened and no data rows were queried. `AGENTS.md` prohibits automated tests, fixtures, Playwright, migrations, or seed/reset operations against `StudyAIDb`.
- Actual configured backend database, live Math 12 catalog rows, duplicate/orphan counts, and current database integrity are **unverified**. Source configuration is not evidence of live DB contents.
- No migration or SQL data change is proposed in the initial implementation; preserve all catalog tables and identifiers.

## Git safety

- Work is on a new branch from fetched `origin/main`; the pre-existing Admin branch was left intact.
- Preserved untracked `.playwright-cli/`, `output/`, and `release/STUDY_AI-v1.0.0-graduation.zip` are not part of this task.

## Cross-role risks

- Students, AI retrieval, assessment mapping and history continue to consume chapter, lesson and subject identifiers. Keep existing read routes and foreign keys.
- Content management should narrow authoring choices and validate scope server-side without deleting out-of-scope data.
- Workflow states and four-eyes approval must remain authoritative.
