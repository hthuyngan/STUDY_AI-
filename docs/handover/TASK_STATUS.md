# TASK_STATUS — Trạng thái chi tiết các công việc

| Công việc | Trạng thái | Bằng chứng / Commit / File liên quan | Bước tiếp theo trên máy mới |
|---|---|---|---|
| **Student Time Tracking** | **PENDING ACCEPTANCE** (Code & Test PASS) | Commit `b2283a79` trên `codex/student-time-tracking`. Files: `PracticeTimerView.tsx`, `StudentPracticePage.tsx`, `StudentPracticeService.cs`, `PracticeDTOs.cs`. Đã pass 8/8 frontend, 6/6 backend unit, 1/1 SQL integration. | Chạy Browser E2E thực tế nếu cần, sau đó merge vào nhánh tích hợp/main khi được duyệt. |
| **WIP local chưa commit (7 files)** | **DONE (Preserved)** | Commit `c67757ae` trên `codex/machine-transfer-20261217-wip`. Files: `AGENTS.md`, `AiProviderRuntimeAdapterTests.cs`, `ControllerRouteDiscoveryTests.cs`, `StudentSubscriptionPage.tsx`, `studentShared.tsx`, `TeacherAssignmentsPage.tsx`, `pagination.test.tsx`. | Rà soát diff `c67757ae` và tích hợp vào nhánh phù hợp. |
| **Gộp luồng khóa học vào lớp học & Course Enrollment** | **IN PROGRESS / PENDING ACCEPTANCE** | Nhánh `feature/unified-course-content-management` (`33c3650f` trên remote). Nhiều vertical slice đã xong nhưng M01–M04 & 4-role Browser QA còn mở (`PROGRESS.md`). | Chạy regression M01–M04 và Browser QA 4 role. |
| **Luồng đăng ký bằng mã lớp (Legacy Join)** | **DONE (Retired)** | Theo `PROGRESS.md`: endpoint POST trả `410 Gone`, đã gỡ UI/API tham gia bằng mã lớp ở phía học sinh. | Không triển khai lại; chỉ giữ tương thích đọc dữ liệu cũ. |
| **PERF05 & Pagination** | **IN PROGRESS** | `frontend/tests/pagination.test.tsx` (34/34 PASS). Đo kiểm PERF01–PERF05 end-to-end trên môi trường thật vẫn mở. | Chạy đo kiểm hiệu năng thực tế khi có môi trường staging/local ổn định. |
| **SePay LIVE & Local Polling** | **BLOCKED / NOT READY** | `PROGRESS.md`: chưa có public HTTPS host, chưa nối `BackgroundService` cho polling v2, chưa có LIVE key. | Hoàn thiện poller + test sandbox trước khi nghĩ tới LIVE. |
