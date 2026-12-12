# PERF03 — Kiểm tra benchmark

**Kết luận: CHƯA XÁC MINH ĐƯỢC** raw data và tính so sánh; số dưới đây là Anti báo cáo, không phải phép đo độc lập. Tìm file theo tên benchmark trong workspace, kể cả file ẩn thông thường, không thấy raw JSON/script; không chứng minh được không tồn tại ở nơi khác. Không khẳng định HTTP 2xx, payload parity, role/filter, CPU BEFORE, warm-up hay cách tính percentile khi không có mẫu/script.

| Endpoint | Before P50 ms | After P50 ms | After P95 ms | Nhận xét |
|---|---:|---:|---:|---|
| Content assessments | 1994,76 | 203,09 | 1270,08 | 25.480→12.922 bytes; sau mặc định tối đa 20 mục, không so cùng khối lượng; vượt P95 list 300 |
| Teacher assessment-sources | 1503,61 | 184,48 | 284,04 | 2 bytes cả hai phía; chưa chứng minh có nguồn đề hợp lệ; P95 chỉ là số tự báo cáo |
| Content statistics | 403,34 | 67,80 | 105,93 | Cần parity từng trường và status thực tế |
| Student statistics | 285,40 | 148,92 | 2135,91 | Vượt P95 statistics 500; run khác được báo cáo nhưng raw thiếu |
| Content questions | 351,93 | 461,92 | 1219,59 | Vượt P95 list 300 |
| Student question bank | 73,77 | 154,05 | 637,10 | Vượt P95 list 300 |
| Assignments admin | 73,80 | 208,85 | 1404,52 | Unpaged, vượt 300 |
| Teacher exams admin | 24,42 | 66,74 | 98,67 | Unpaged; chưa xác thực mẫu |

Anti mô tả Debug, 1 warmup + 30 lần tuần tự, Testing và DB sạch đã xóa. BEFORE quiet CPU chưa chứng minh, số lượng nội dung và điều kiện khớp chưa chứng minh, không có 5/10/20 concurrent; các tỷ lệ P50 không đủ để kết luận. P95 spike do scheduling chỉ là giả thuyết. Không có SQL execution plan, command count, logical reads, component breakdown hoặc startup timing.

SQL `.\SQLEXPRESS01` trả version `17.0.1000.7` qua sqlcmd chỉ đọc; không thấy DB `StudyAIDb_Clean_*` tại thời điểm kiểm tra. Backup tồn tại nhưng chưa dựng/kiểm tra restore cô lập, chưa benchmark bổ sung. Không kết nối/load StudyAIDb. Cần restore bản sao được phép vào `StudyAIDb_Clean_{GUID}`, xác minh guard/role/port trước startup, sau đó thu benchmark các endpoint thiếu, warm-up, 30+ mẫu mỗi mức tải, P50/P95/max, bytes, query count, SQL IO/plan và payload parity theo `PERFORMANCE_BASELINE.md`. Không tạo worktree, không dừng backend hiện hành.
