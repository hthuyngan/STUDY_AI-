# Content Manager V3 — Antigravity Remediation Report

- **Branch:** `feature/content-manager-v3`
- **Previous HEAD:** `a5537ca57c3f9db2aedbdbcf7c5d89b183287383`
- **Verdict:** **CHANGES REQUIRED** *(AR01 & AR02 đã **CLOSED**; AR03 Student projection `GET /api/v1/curriculum/subjects?grade=12` trả `[]` trên DB cô lập do thiếu canonical `sub_math12` seed)*

## Kết quả AR01–AR06
- **AR01 (Lesson RowVersion — CLOSED):** `handleLessonLifecycle` trong [ContentLessonsPage.tsx](file:///d:/TN/frontend/src/content/ContentLessonsPage.tsx#L294) đã truyền `{ rowVersion }` trong body. Retest trình duyệt: Author `submit-review` (`200 OK`), Reviewer `approve` (`200 OK`) & `publish` (`200 OK`).
- **AR02 (Teacher Provisioning — CLOSED):** Đã tạo `teacher.ar02@studyai.internal` qua `POST /api/v1/admin/users` (role `teacher`). Retest trình duyệt: `/teacher/overview` tải `200 OK`.
- **AR03 (Learner Projection):** `GET /api/v1/curriculum/subjects?grade=12` trả `[]` trên `StudyAIDb_Clean_5b5d7fda2caf4a88a2edc8f36ac42f11` do DB cô lập dùng `subj_34777a8a2f1943a` thay vì canonical `sub_math12` (`subjectName: ""`).
- **AR05 (Regression):** Frontend `typecheck` PASS, `vite build` PASS (23.19s), `vitest` 19/19 PASS.
- **AR06 (FA08):** Đã hoàn tất read-only audit trên `StudyAIDb` (`sub_math12` 1 row, `curriculum_editions` 1 row, `__EFMigrationsHistory` 30 rows).
