# P05B.1 — Exam publication and data integrity

## Root causes and source corrections

The assessment lifecycle had multiple independent paths to `published`: create and update accepted that status without validating questions, while the status endpoint validated only `assessment_questions` links and accepted question status `approved`. It skipped legacy `content_questions.AssessmentId` associations entirely. Student discovery filtered only the assessment, lesson, and chapter publication states, so it advertised assessments whose questions would fail at exam start. Teacher source discovery and copying used only legacy direct-question counts and could likewise disagree with the timed exam runtime. `Math12DatasetImportService` also created pinned links without `PinnedOptionsJson`; future import-created links now persist the options snapshot. Existing rows are not rewritten, and any such incomplete snapshot remains an explicit readiness blocker until Content staff reviews and recomposes it.

`AssessmentPublicationReadiness` is now the shared gate. It checks the active published lesson/chapter and curriculum state, the effective question association (pinned links take precedence; otherwise legacy direct references), question existence/deletion/publication status, supported grading type, correct-answer availability, lesson/subject scope, linked pin version/fingerprint/snapshot integrity, and positive question points. An assessment cannot be created directly as published or made published through either update endpoint unless it is ready. Assessment composition remains a draft workflow. Adding a legacy question to a published assessment is rejected. No question is published automatically and no existing pinned snapshot is silently rewritten. `Math12DatasetImportService` only promotes source rows in its explicitly isolated clean-database mode; it was not run as part of this work.

Content staff can call `GET /api/v1/content/assessments/{id}/readiness` and see question IDs, publication states, and actionable Vietnamese blockers without answer keys or prompt text. The Content assessment page presents these blockers and links to the authorized question bank workflow. Student discovery now marks published but invalid assessments unavailable with a generic safe explanation; start rechecks the same rule and returns a safe conflict. Teacher source listing/copy/publish now use the same readiness policy. Existing attempt records are not modified; new attempts are blocked if a source is no longer executable.

Blueprint classification had two source-level issues: difficulty aliases were matched case-sensitively and missing/unknown labels were silently treated as `thong_hieu`. Canonical known labels now accept the established English, underscore/hyphen, and Vietnamese forms. Unknown values remain `unclassified`, and availability reports the number of unclassified questions alongside shortages. Blueprint question counts, publication filters, curriculum scope, and target requirements were not relaxed. The checked-in `backend/data/math12/questions/math12_questions.json` has 1,200 published rows: 309 `easy`, 702 `medium`, and 189 `hard`; it has no `very-hard` labels or `cognitiveLevel` metadata. The data has only 2 hard multiple-choice rows and 43 hard short-answer rows. This supports a genuine high-difficulty shortage in the checked-in source, but does not establish Local SQL Server counts. No `van_dung_cao` label was fabricated.

## Publication rules and safe remediation

1. Keep an assessment in draft while composing it.
2. Publish each required question through the existing authorized question review/publication workflow. Four-eyes author restrictions still apply.
3. Return to assessment readiness. For missing or unavailable question references, resolve them through the question bank and assessment composition workflow. If a linked pin is stale, remove and re-add that question while the assessment is draft so the current published version is explicitly re-pinned.
4. Publish the assessment only when readiness reports no blockers. Do not bulk-publish drafts. Draft, in-review, rejected, deleted, wrong-scope, and ungraded questions remain unavailable until an authorized person addresses the underlying record.
5. Treat existing completed attempts as immutable history. This change does not rewrite attempts, grades, question rows, or pinned snapshots.

Teacher assessments use only ready published Content sources. An assessment published before this correction may remain published in storage but show unavailable until its source data is reviewed and corrected.

## Read-only Local SQL Server audit

The following queries use the EF Core table names from `StudyAIDbContext` (`content_assessments`, `assessment_questions`, `content_questions`, `content_lessons`, `content_chapters`, `curriculum_editions`, and `curricula`). Run manually against the intended Local database in Antigravity/SQL Server Management Studio. They contain only `SELECT` statements and do not execute changes. Confirm `DatabaseName` before reviewing results.

```sql
SELECT DB_NAME() AS DatabaseName;

-- 1. Published assessments and effective referenced question state.
-- assessment_questions is authoritative when present; otherwise legacy AssessmentId is used.
WITH published_assessments AS (
    SELECT a.Id, a.Title, a.Status, a.LessonId, l.Status AS LessonStatus,
           c.Id AS ChapterId, c.Status AS ChapterStatus, c.IsActive,
           ce.Status AS EditionStatus, cu.Status AS CurriculumStatus
    FROM content_assessments a
    LEFT JOIN content_lessons l ON l.Id = a.LessonId
    LEFT JOIN content_chapters c ON c.Id = l.ChapterId
    LEFT JOIN curriculum_editions ce ON ce.Id = c.CurriculumEditionId
    LEFT JOIN curricula cu ON cu.Id = ce.CurriculumId
    WHERE a.Status = N'published'
), effective_refs AS (
    SELECT aq.AssessmentId, aq.QuestionId, N'pinned' AS RefKind,
           aq.PinnedVersion, aq.PinnedFingerprint, aq.PinnedQuestionType,
           aq.PinnedOptionsJson, aq.PinnedCorrectAnswer, aq.Points
    FROM assessment_questions aq
    INNER JOIN published_assessments pa ON pa.Id = aq.AssessmentId
    UNION ALL
    SELECT q.AssessmentId, q.Id, N'legacy', NULL, NULL, NULL, NULL, NULL, NULL
    FROM content_questions q
    INNER JOIN published_assessments pa ON pa.Id = q.AssessmentId
    WHERE q.AssessmentId IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM assessment_questions aq WHERE aq.AssessmentId = q.AssessmentId)
)
SELECT pa.Id AS AssessmentId, pa.Title, pa.LessonStatus, pa.ChapterId, pa.ChapterStatus,
       pa.IsActive AS ChapterActive, pa.EditionStatus, pa.CurriculumStatus,
       er.RefKind, er.QuestionId, q.Status AS QuestionStatus, q.IsDeleted,
       q.Version AS CurrentVersion, er.PinnedVersion, q.ContentFingerprint AS CurrentFingerprint,
       er.PinnedFingerprint, q.Type AS CurrentType, er.PinnedQuestionType,
       er.Points,
       CASE
         WHEN er.QuestionId IS NULL THEN N'NO_QUESTIONS'
         WHEN q.Id IS NULL OR q.IsDeleted = 1 THEN N'QUESTION_MISSING_OR_DELETED'
         WHEN q.Status <> N'published' THEN N'QUESTION_NOT_PUBLISHED'
         WHEN NULLIF(LTRIM(RTRIM(q.CorrectAnswer)), N'') IS NULL THEN N'QUESTION_UNGRADED'
         WHEN er.RefKind = N'pinned' AND er.PinnedVersion <> q.Version THEN N'PINNED_VERSION_STALE'
         WHEN er.RefKind = N'pinned' AND (NULLIF(er.PinnedFingerprint, N'') IS NULL OR er.PinnedFingerprint <> q.ContentFingerprint) THEN N'PINNED_FINGERPRINT_STALE'
         WHEN er.RefKind = N'pinned' AND (NULLIF(er.PinnedQuestionType, N'') IS NULL OR NULLIF(er.PinnedOptionsJson, N'') IS NULL OR NULLIF(er.PinnedCorrectAnswer, N'') IS NULL) THEN N'PINNED_SNAPSHOT_INCOMPLETE'
         WHEN er.RefKind = N'pinned' AND (er.PinnedQuestionType <> q.Type OR er.PinnedOptionsJson <> q.OptionsJson OR er.PinnedCorrectAnswer <> q.CorrectAnswer) THEN N'PINNED_SNAPSHOT_STALE'
         WHEN er.RefKind = N'pinned' AND ISNULL(er.Points, 0) <= 0 THEN N'INVALID_POINTS'
         WHEN pa.LessonStatus <> N'published' THEN N'LESSON_NOT_PUBLISHED'
         WHEN pa.ChapterStatus <> N'published' OR pa.IsActive <> 1 THEN N'CHAPTER_NOT_PUBLISHED'
         WHEN pa.EditionStatus IS NOT NULL AND (pa.EditionStatus <> N'published' OR pa.CurriculumStatus <> N'published') THEN N'CURRICULUM_NOT_PUBLISHED'
         ELSE N'REVIEW_SCOPE_AND_TYPE'
       END AS AuditFlag
FROM published_assessments pa
LEFT JOIN effective_refs er ON er.AssessmentId = pa.Id
LEFT JOIN content_questions q ON q.Id = er.QuestionId
ORDER BY pa.Id, er.QuestionId;

-- 2. Question-bank population by source, difficulty, publication status, and supported question type.
SELECT ISNULL(SourceType, N'(null)') AS SourceType,
       ISNULL(Difficulty, N'(null)') AS Difficulty,
       ISNULL(Status, N'(null)') AS PublicationStatus,
       ISNULL(Type, N'(null)') AS QuestionType,
       COUNT_BIG(*) AS QuestionCount,
       SUM(CASE WHEN IsDeleted = 1 THEN 1 ELSE 0 END) AS DeletedCount,
       SUM(CASE WHEN NULLIF(LTRIM(RTRIM(CorrectAnswer)), N'') IS NULL THEN 1 ELSE 0 END) AS UngradedCount
FROM content_questions
GROUP BY SourceType, Difficulty, Status, Type
ORDER BY SourceType, Difficulty, Status, Type;

-- 3. Blueprint availability against the same Math 12 published-question filters.
-- CognitiveLevel metadata overrides Difficulty when supplied; unknown values stay unclassified.
WITH blueprint_targets AS (
    SELECT * FROM (VALUES
      (N'moet_thpt_2025_official', N'multiple-choice', N'nhan_biet', 8),
      (N'moet_thpt_2025_official', N'multiple-choice', N'thong_hieu', 4),
      (N'moet_thpt_2025_official', N'true-false-group', N'thong_hieu', 2),
      (N'moet_thpt_2025_official', N'true-false-group', N'van_dung', 2),
      (N'moet_thpt_2025_official', N'short-answer', N'van_dung', 4),
      (N'moet_thpt_2025_official', N'short-answer', N'van_dung_cao', 2),
      (N'moet_thpt_legacy_50q', N'multiple-choice', N'nhan_biet', 20),
      (N'moet_thpt_legacy_50q', N'multiple-choice', N'thong_hieu', 15),
      (N'moet_thpt_legacy_50q', N'multiple-choice', N'van_dung', 10),
      (N'moet_thpt_legacy_50q', N'multiple-choice', N'van_dung_cao', 5),
      (N'diagnostic_speed_test', N'multiple-choice', N'nhan_biet', 6),
      (N'diagnostic_speed_test', N'multiple-choice', N'thong_hieu', 6),
      (N'diagnostic_speed_test', N'multiple-choice', N'van_dung', 3)
    ) AS t(BlueprintId, QuestionType, CognitiveLevel, RequiredCount)
), question_candidates AS (
    SELECT q.Id, LOWER(REPLACE(q.Type, N'_', N'-')) AS QuestionType,
           CASE
             WHEN NULLIF(JSON_VALUE(q.MetadataJson, '$.cognitiveLevel'), N'') IS NOT NULL THEN
               CASE LOWER(REPLACE(REPLACE(JSON_VALUE(q.MetadataJson, '$.cognitiveLevel'), N'_', N'-'), N' ', N'-'))
                 WHEN N'easy' THEN N'nhan_biet' WHEN N'nhan-biet' THEN N'nhan_biet'
                 WHEN N'medium' THEN N'thong_hieu' WHEN N'thong-hieu' THEN N'thong_hieu'
                 WHEN N'hard' THEN N'van_dung' WHEN N'van-dung' THEN N'van_dung'
                 WHEN N'very-hard' THEN N'van_dung_cao' WHEN N'van-dung-cao' THEN N'van_dung_cao'
                 ELSE N'unclassified' END
             ELSE CASE LOWER(REPLACE(REPLACE(q.Difficulty, N'_', N'-'), N' ', N'-'))
                 WHEN N'easy' THEN N'nhan_biet' WHEN N'nhan-biet' THEN N'nhan_biet'
                 WHEN N'medium' THEN N'thong_hieu' WHEN N'thong-hieu' THEN N'thong_hieu'
                 WHEN N'hard' THEN N'van_dung' WHEN N'van-dung' THEN N'van_dung'
                 WHEN N'very-hard' THEN N'van_dung_cao' WHEN N'van-dung-cao' THEN N'van_dung_cao'
                 ELSE N'unclassified' END
           END AS CognitiveLevel
    FROM content_questions q
    LEFT JOIN content_lessons l ON l.Id = q.LessonId
    LEFT JOIN content_chapters c ON c.Id = COALESCE(q.ChapterId, l.ChapterId)
    LEFT JOIN curriculum_editions ce ON ce.Id = c.CurriculumEditionId
    LEFT JOIN curricula cu ON cu.Id = ce.CurriculumId
    WHERE q.IsDeleted = 0 AND q.Status = N'published' AND q.SubjectId = N'sub_math12'
      AND (q.Grade IS NULL OR q.Grade = N'12')
      AND NULLIF(LTRIM(RTRIM(q.CorrectAnswer)), N'') IS NOT NULL
      AND (q.LessonId IS NULL OR (l.Status = N'published' AND c.IsActive = 1 AND c.Status = N'published'
           AND (c.CurriculumEditionId IS NULL OR (ce.Status = N'published' AND cu.Status = N'published'
                AND NOT EXISTS (SELECT 1 FROM grade_levels g WHERE g.Id = cu.GradeLevelId AND g.Status = N'archived')
                AND NOT EXISTS (SELECT 1 FROM catalog_subjects s WHERE s.Id = cu.SubjectId AND s.Status = N'archived'))))
      AND (q.ChapterId IS NULL OR (c.IsActive = 1 AND c.Status = N'published'
           AND (c.SubjectId = N'sub_math12' OR cu.SubjectId = N'sub_math12')
           AND (c.CurriculumEditionId IS NULL OR (ce.Status = N'published' AND cu.Status = N'published'))))
), availability AS (
    SELECT t.BlueprintId, t.QuestionType, t.CognitiveLevel, t.RequiredCount,
           COUNT(q.Id) AS AvailableCount
    FROM blueprint_targets t
    LEFT JOIN question_candidates q ON q.QuestionType = t.QuestionType AND q.CognitiveLevel = t.CognitiveLevel
    GROUP BY t.BlueprintId, t.QuestionType, t.CognitiveLevel, t.RequiredCount
)
SELECT a.BlueprintId, a.QuestionType, a.CognitiveLevel, a.RequiredCount, a.AvailableCount,
       CASE WHEN a.AvailableCount >= a.RequiredCount THEN 0 ELSE a.RequiredCount - a.AvailableCount END AS Shortage,
       (SELECT COUNT(*) FROM question_candidates q WHERE q.QuestionType = a.QuestionType AND q.CognitiveLevel = N'unclassified') AS UnclassifiedSameTypeCount
FROM availability a
ORDER BY a.BlueprintId, a.QuestionType, a.CognitiveLevel;

-- Chapter practice uses a 25-question multiple-choice minimum per selected chapter; inspect each chapter.
SELECT c.Id AS ChapterId, c.Title, COUNT(q.Id) AS PublishedGrade12Math12MultipleChoiceCount
FROM content_chapters c
LEFT JOIN content_questions q ON q.ChapterId = c.Id AND q.IsDeleted = 0 AND q.Status = N'published'
  AND q.SubjectId = N'sub_math12' AND (q.Grade IS NULL OR q.Grade = N'12')
  AND LOWER(REPLACE(q.Type, N'_', N'-')) = N'multiple-choice'
  AND NULLIF(LTRIM(RTRIM(q.CorrectAnswer)), N'') IS NOT NULL
WHERE c.IsActive = 1 AND c.Status = N'published' AND c.SubjectId = N'sub_math12'
GROUP BY c.Id, c.Title
ORDER BY c.Id;
```

The SQL audit is diagnostic and intentionally read-only. Review each blocker against author/reviewer history and curriculum ownership. Confirmed draft references should remain drafts until authorized publication; stale pinned versions should be re-composed only after content review; missing/corrupt snapshots require investigation before edits. Do not run mass status updates or infer high-difficulty labels from the current score or source name.

## Validation and remaining Local checks

- Focused source review confirmed the status bypasses and the inconsistent Student/Teacher discovery paths described above.
- Focused classification check of `backend/data/math12/questions/math12_questions.json`: 1,200 published source rows; 309 easy, 702 medium, 189 hard; 2 hard multiple-choice, 43 hard short-answer; no `very-hard` or cognitive-level metadata. Database counts must be confirmed by the read-only Local audit.
- `git diff --check`: PASS.
- Frontend production build: PASS (`npm run build`, TypeScript check plus Vite production bundle). Vite emitted its existing large-chunk advisory; build completed successfully.
- Backend build: unavailable in this Cloud workspace; `dotnet` is not installed (`dotnet: command not found`).
- No database was accessed or changed. No test suite, migration, seed, or bulk publication was run.
