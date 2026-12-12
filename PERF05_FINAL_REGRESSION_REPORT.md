# PERF05 — Regression

- Node 24 chạy toàn bộ Vitest: 23/23 PASS, gồm test pagination và trang kết quả >100; ban đầu test Content fail do debounce reset, đã sửa và chạy lại PASS.
- Frontend lint PASS 0 errors/5 warnings; build/typecheck PASS. Những kiểm tra này chạy trước thay đổi test cuối, không có thay đổi product frontend sau đó.
- Backend Release build sau sửa readiness PASS (`UseAppHost=false`), unit sau sửa 467/467 PASS; EF `has-pending-model-changes` báo không có thay đổi (không đổi model).
- Targeted test xóa lớp sửa theo hợp đồng hiện hành PASS 1/1 trên SQL DB cô lập do fixture tạo. Nhóm integration 18/18 PASS trước sửa readiness; `Math12TeacherWorkspaceTests` sau sửa readiness PASS 1/1. Full suite bị dừng sau khi ghi ba FAIL: production import, moderation và curriculum lifecycle; một test import dùng tên database Clean cố định thay vì DB do lượt này tạo, tên đó không có trong danh sách trước khi chạy. Chưa có stack trace hoặc đủ căn cứ quy nguyên nhân, cần cô lập lại test và chạy lại; không đánh dấu suite PASS.
- Logs/chi tiết khác tại `artifacts/performance/perf05/` nếu có; không chứa secret hoặc dữ liệu thật có chủ ý.
