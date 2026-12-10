# Integrity report

Đã rà metadata FK/check và chạy `DBCC CHECKCONSTRAINTS WITH NO_INFOMSGS`; không có violation được trả về. Các FK/check quan sát đều bật và trusted. Truy vấn tổng hợp ghi nhận JSON hợp lệ ở các cột đã kiểm tra, không có progress ngoài miền và không có orphan AI conversation ownership.

Có 21 attempt đã finalized với raw score lớn hơn max score. 9 attempt completed khác thiếu `CompletedAt`; cần đối chiếu contract/legacy semantics trước khi xử lý. `DBCC CHECKDB` không chạy; vì vậy trạng thái integrity vật lý chưa được xác nhận. Chi tiết giới hạn ở `DATABASE_HEALTH_REPORT.md`.
