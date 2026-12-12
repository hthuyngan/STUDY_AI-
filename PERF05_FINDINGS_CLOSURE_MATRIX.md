# PERF05 — Findings closure

| ID | Severity | Trạng thái và bằng chứng |
|---|---|---|
| R03-01 | P1 | PARTIAL: Teacher assignments/exams và Student assignments dùng page; TeacherExamResultsPage từng chỉ lấy 100 bản ghi; đã bổ sung điều hướng có total và test trang 6/101. Cần browser và dữ liệu thật cô lập. |
| R03-02 | P1 | PARTIAL: clamp ở các trang; test Content 21→20 chạy qua Vitest. Cần browser và các luồng khác. |
| R03-03 | P1 | Source xác nhận ThenBy ID ở assessments/assignments; cần kiểm chứng SQL và concurrency dataset không đổi. |
| R03-04 | P2 | OPEN: benchmark metadata ghi commit `7af4388`, script chỉ lưu tổng hợp không lưu mẫu; sources trả 0; benchmark độc lập chưa chạy. |
| R03-05 | P2 | OPEN: controller mặc định paged, consumer trong repo được cập nhật nhưng client ngoài repo chưa được chứng minh tương thích. |
| R03-06 | P2 | PARTIAL: artifact parity chỉ đối chiếu một số tổng/status với dataset 0 deleted, không chứng minh group/different collation hay quyền; chưa đo độc lập. |
| R03-07 | P2 | PARTIAL: Student subject detail đã projection, chưa chứng minh đầy đủ parity và actual performance. |
| PERF05-01 | P1 | TeacherExamResultsPage giới hạn trang đầu 100. Đã thêm pagination; test `Teacher exam results can reach exams beyond the first 100` PASS Vitest. |
| PERF05-02 | P1 | Timer debounce mount tự set page 1, có thể đảo trang người dùng. Đã reset page trong sự kiện thay đổi search, không reset trong timer; test Content chờ qua debounce PASS. |
| PERF05-03 | P1 | TeacherWorkspaceService tự tái hiện readiness và bỏ kiểm tra type/grade/subject/scope/answer. Đã dùng lại `AssessmentPublicationReadiness.Evaluate` với full graph split query; bổ sung case grade đổi. Chưa đo lại P95. |
| PERF05-04 | P2 | Test xóa lớp cũ khẳng định 400/soft archive; commit `d3a9d24` và service/controller hiện hành chặn 409 khi có học sinh, xóa khi không có học sinh/bài nộp. Đã đổi test đồng thời kiểm tra lý do, lớp còn tồn tại và bài tập bị xóa; test riêng SQL Server PASS. Không thay nghiệp vụ backend. |

Các sửa đổi chưa có commit khi viết báo cáo. Không gọi FIXED toàn diện khi browser, SQL parity hoặc benchmark chưa xác minh.
