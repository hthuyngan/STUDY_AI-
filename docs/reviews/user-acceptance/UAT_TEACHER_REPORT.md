# UAT Teacher Report (GV01–GV05)

- **Accounts Tested**: All 5 Teachers (`gv01.daoham`, `gv02.tichphan`, `gv03.oxyz`, `gv04.xacsuat`, `gv05.thpt`)
- **Result**: **22/22 PASS**, `ConsoleErrors=0`, `PageErrors=0`, `Http5xx=0`

## Per-Teacher Activity Summary

| Teacher | Specialty | Classrooms | Courses | Assignments | Exams |
|---|---|---|---|---|---|
| **GV01** (`gv01.daoham@studyai.internal`) | Ứng dụng đạo hàm | `12A1 - GV01`, `12A2 - GV01` | 1 Approved, 1 Pending | 4 | 2 (published) |
| **GV02** (`gv02.tichphan@studyai.internal`) | Nguyên hàm & tích phân | `12A3 - GV02`, `12A4 - GV02` | 1 Approved, 1 Pending | 4 | 2 (published) |
| **GV03** (`gv03.oxyz@studyai.internal`) | Hình học không gian Oxyz | `12A5 - GV03`, `12A6 - GV03` | 1 Approved, 1 Draft | 4 | 2 (published) |
| **GV04** (`gv04.xacsuat@studyai.internal`) | Xác suất & thống kê | `12A7 - GV04`, `12A8 - GV04` | 1 Approved, 1 Draft | 4 | 2 (published) |
| **GV05** (`gv05.thpt@studyai.internal`) | Luyện thi THPT môn Toán | `12A9 - GV05`, `12A10 - GV05` | 1 Approved, 1 Rejected | 4 | 2 (published) |

## Functional Checks
- **Dashboard & Profile**: All 5 teachers logged in via `/login`, viewed `/teacher/overview`, and updated specialty bio on `/teacher/profile` ([uat_teacher_overview.png](evidence/screenshots/uat_teacher_overview.png), [uat_teacher_profile.png](evidence/screenshots/uat_teacher_profile.png)).
- **Classrooms & Students**: 10 classrooms created (2/teacher) with HS01–HS05 enrolled ([uat_teacher_classrooms.png](evidence/screenshots/uat_teacher_classrooms.png)).
- **Materials Upload**: Uploaded `tai_lieu_toan_12_mau.md` via `/teacher/materials` (`uploaded=true`, [uat_teacher_materials.png](evidence/screenshots/uat_teacher_materials.png)).
- **Courses & Lifecycle**: 10 courses created; 5 approved by Admin, 2 pending, 2 draft, 1 rejected with reason ([uat_teacher_courses.png](evidence/screenshots/uat_teacher_courses.png)).
- **Assignments & Grading**: 20 teacher assignments created; 30 student submissions graded with scores & feedback.
- **Exams & Result Publishing**: 10 classroom exams published; 20 student attempts completed; unpublished scores hidden until `publishResults: true`.
- **Schedule, Analytics, AI Assistant, Support**: All views verified ([uat_teacher_schedule.png](evidence/screenshots/uat_teacher_schedule.png), [uat_teacher_assessment.png](evidence/screenshots/uat_teacher_assessment.png), [uat_teacher_analytics.png](evidence/screenshots/uat_teacher_analytics.png), [uat_teacher_ai.png](evidence/screenshots/uat_teacher_ai.png)).
- **Cross-Teacher IDOR**: GV02 attempting `GET /api/v1/classrooms/{gv01_cls_id}` blocked with `HTTP 403`.
