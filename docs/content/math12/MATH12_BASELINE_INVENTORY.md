# Math 12 Baseline Inventory (MC00)

- **Inventory date:** 2026-12-08 (Asia/Bangkok)
- **Branch:** `feature/content-manager-v3`
- **Database:** `StudyAIDb` on ``.\SQLEXPRESS``
- **Mode:** read-only queries only; no inserts, updates, deletes, migrations, seeds, resets, truncates, drops, or tests were run.

## Scope and observed facts

### Curriculum hierarchy

- 1 active content subject: `sub_math12` (`MATH12`).
- 1 curriculum edition: `ced_5ca599bdf62544ad`.
- 6 published, active chapters; 13 published topics; 19 published lessons.
- All 19 lessons have a chapter and topic mapping. All lesson JSON content fields checked (`DefinitionsJson`, `FormulasJson`, `ExamplesJson`, `SummaryPointsJson`) are populated.
- 190 lesson content blocks exist across all 19 lessons (10 blocks per lesson on average); all have non-empty `PayloadJson`.
- Known semantic review flag retained from prior inspection: `les_math12_c1_b2` is titled “Cực trị của hàm số”, while its existing content reportedly includes GTLN–GTNN material. This requires editorial review; no content was changed.

### Questions

- 2,544 grade-12 questions are present; 2,541 `multiple-choice`, 3 `short-answer`.
- Difficulty: 2,541 `thong_hieu`, 3 `van_dung`.
- Status: 2,544 `draft`.
- Source type: 2,544 `vnhsge`.
- Copyright status: 2,544 `pending_verification`.
- Deleted flag: 2,544 with `IsDeleted = 0`.
- Mapping checks: 2,544 have `LessonId = NULL` and `ChapterId = NULL`; all 2,544 have a non-null `SubjectId` and the subject foreign keys resolve. There were no invalid non-null lesson, chapter, or subject foreign keys.
- Explanation check: 2 questions have a missing/blank `Explanation`.
- Options check: 0 questions have empty `OptionsJson`.
- Duplicate checks returned no duplicate non-empty `ContentFingerprint` or `QuestionKey` groups.
- `MetadataJson` samples contain source provenance (`split`, `subject`, `file`, `rawId`). A case-insensitive text scan found no `cognitive` or `skill` keys in any grade-12 metadata. This is a schema/data limitation for MC00 classification, not proof that no skills exist elsewhere.

### Videos, assessments, materials, revisions

- 27 lesson videos; all are `published`, all have a verification status, and all belong to Math 12 lessons.
- 34 published assessments linked to Math 12 lessons.
- 577 assessment-question links.
- 30 content materials exist globally; this inventory did not infer that every material belongs to Math 12 because material ownership is represented through denormalized fields and requires content-level matching.
- 0 content revisions were found for the queried `ContentType` values (`Lesson`, `Question`, `Chapter`, `Topic`). Revision coverage should be treated as unverified until the application’s exact content-type vocabulary and retention policy are confirmed.

## Data-quality findings and unresolved checks

1. **Question taxonomy gap:** all grade-12 questions are unmapped to lesson and chapter (`LessonId`/`ChapterId` null), preventing lesson-level coverage and objective analysis.
2. **Review/publication gate:** all questions remain `draft` and `pending_verification`; they are not eligible for publication without the later review and copyright gates.
3. **Difficulty/cognitive coverage:** the current `Difficulty` distribution is almost entirely `thong_hieu`; no cognitive/skill metadata was found in `MetadataJson`. The database schema has no direct `CognitiveLevel` column, so MC00 cannot establish a complete cognitive taxonomy.
4. **Explanation gap:** 2 questions need explanation remediation before quality approval.
5. **Curriculum semantic check:** the C1 lesson-title/content mismatch described above needs human editorial verification.
6. **Materials and revisions:** material-to-lesson linkage and revision history coverage remain unresolved from this read-only baseline because the schema does not provide a single normalized ownership query for the entire inventory and revision type vocabulary is not established.

## Schema limitations recorded for later phases

- Questions use `Type`, `SourceType`, and `Difficulty`; there are no direct `QuestionType`, `Source`, or `CognitiveLevel` columns.
- Lesson rows do not expose an `IsActive` column; `Status` and parent chapter activity were used.
- Lesson content blocks are stored in `lesson_content_blocks` with `PayloadJson` (not a `Content` column).
- `CorrectAnswer` is non-nullable, while lesson/chapter/subject question mappings are nullable.

## MC00 exit status

Baseline inventory complete for the observed hierarchy, question distributions, mappings, lesson blocks, videos, assessments, materials, and revision query. No production data was modified. MC01+ enrichment, import, migration, or publication work must wait for isolated-database rehearsal, backup/rollback planning, provenance verification, and explicit quality gates.
