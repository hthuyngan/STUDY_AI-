# STUDENT LESSON VISIBILITY ROOT CAUSE (`FG01-L01`)

- **Symptom:** `GET /api/v1/curriculum/lessons/{lessonId}` trả về `404 Not Found` (`"Bài học không tồn tại hoặc chưa được xuất bản."`) cho toàn bộ 19 bài học dù `content_lessons.Status = 'published'`.
- **Root Cause:** Edition `ced_5ca599bdf62544ad` thuộc `cur_74093b6aaec14d06`, có `GradeLevel` (`grd_a04d096ae235479f`) và `CatalogSubject` (`subj_a14560a4a42a47d`) đều mang `Status = 'archived'`. Hàm `StudentCurriculumService.IsChapterVisibleToLearner` (dòng 274–275) kiểm tra `GradeLevel?.Status != "archived"` và `Subject?.Status != "archived"`, khiến `IsLessonVisibleToLearner` trả `false`.
- **Proposed Production SQL (Chờ phê duyệt cho `StudyAIDb`):**
```sql
SET QUOTED_IDENTIFIER ON;
BEGIN TRAN;
UPDATE grade_levels SET Status = 'active' WHERE Id = 'grd_a04d096ae235479f' AND Status = 'archived';
UPDATE catalog_subjects SET Status = 'active' WHERE Id = 'subj_a14560a4a42a47d' AND Status = 'archived';
COMMIT TRAN;
```
