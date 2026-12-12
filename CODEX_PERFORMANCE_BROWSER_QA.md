# PERF03 — Browser QA

**NOT RUN / BLOCKED.** Không thực hiện browser QA sau PERF02; không có kết quả network, console, thời gian render, request trùng hay workflow bốn role. Không đánh dấu PASS. Chưa có backend riêng chạy với `StudyAIDb_Clean_{GUID}` được xác minh; không dùng backend Development đang phục vụ dữ liệu để thao tác tạo/sửa/xuất bản/nộp/chấm hoặc test tự động.

Khi có môi trường cô lập: dùng tài khoản bốn role, dữ liệu >20 rows và nguồn đề hợp lệ; kiểm tra Content tìm kiếm/filter/trang/detail/create/edit/publish và xóa mục cuối trang 2; Teacher assignment/exam/published source/class/submission/grading; Student question bank/assignment/exam/submit/results; Admin dashboard/users/teachers/wallet/system. Ghi request URL/status/số lần/bytes/thời gian, console, page-ready, điều kiện StrictMode/cache/retry, ảnh hoặc trace đã loại dữ liệu nhạy cảm. Xác nhận không gửi nhầm dữ liệu học sinh, và kiểm tra các quyền chéo.
