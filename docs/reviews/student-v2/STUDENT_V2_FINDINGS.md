# Student V2 — Findings (SV00–SV04)

- **SV-01 (P1 — Điều hướng quá tải & trùng lặp)**: **CLOSED** — Sidebar rút gọn còn đúng 11 mục; gộp 5 cặp workspace/tab (`Luyện tập + Ôn lỗi sai`, `Bài tập + Đề kiểm tra`, `Lộ trình + Kết quả`, `Gói học tập + Ví`, `Hồ sơ + Bảo mật`).
- **SV-02 (P1 — Bài tập & Đề kiểm tra Teacher bị tách rời)**: **CLOSED** — Hợp nhất vào `Bài tập và kiểm tra` với 2 tab; giữ nguyên `publishResults` gating.
- **SV-03 (P1 — `StudentCoursesPage.tsx` sai design baseline & thiếu luồng)**: **CLOSED** — Chuẩn hóa sang `student-surface`/`PageHeader`/`EmptyState`/`ErrorState` và bổ sung `GET /api/v1/student/courses/{id}` + modal chi tiết.
- **SV-04 (P2 — File monolithic)**: **CLOSED (Scoped)** — Tách `IStudentSectionBookmarksService` khỏi `IStudentNotesService`; giữ ổn định các service còn lại không mở rộng phạm vi.
- **SV-05 (P2 — Dual route / legacy path)**: **CLOSED** — `/subjects/*`, `/notes`, `/learning-path`, `/quiz/*` redirect/map an toàn về phạm vi Toán 12.
- **SV-06 (P3 — Cảnh báo ESLint sẵn có)**: **DEFERRED (Non-blocking)** — 0 lỗi ESLint; còn 6 warning sẵn có ngoài phạm vi sửa đổi.
- **SV-07 (P1 — Notes cleanup shares bookmark dependency)**: **CLOSED** — Đã tách `IStudentSectionBookmarksService` và xác nhận `Bookmarks` + `LearnerNotesAndBookmarksIntegrationTests` PASS.
- **SV-08 (P1 — API contract gaps)**: **CLOSED** — Đã ghi nhận đầy đủ tại `STUDENT_V2_API_CONTRACTS.md` và xác minh qua E2E + Browser QA.
