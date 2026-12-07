# CONTENT V3 — FINDINGS FINAL CLOSURE

- **IR01 (P1 — Canonical `CurriculumEditionId` Backfill):** **CLOSED** trên `StudyAIDb` (`6` chapters updated, `0` unlinked).
- **IR02 (P2 — Historical Learning References):** **PRESERVED — HISTORICAL ORIGIN UNVERIFIED** (4 `learning_events`, 10 `lesson_progress`).
- **IR03 (P2 — Exact-SHA Regression):** **CLOSED** (`StudyAI.UnitTests` 407/407 PASS, Frontend 19/19 PASS, `lint` 0 errors, `typecheck`/`build` PASS, EF pending model changes NONE).
- **FG01-L01 (P1 — Lesson Detail 404 on `/student/learn`):** **OPEN** — `GET /api/v1/curriculum/lessons/{id}` trả `404 Not Found` dù `content_lessons.Status = 'published'` và 6 chương hiển thị bình thường.
