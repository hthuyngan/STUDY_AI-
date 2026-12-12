# PERF01 — Performance baseline trước tối ưu

Ngày: 2026-12-11. Trạng thái: **BLOCKED — chưa có baseline đo thực tế**. Đây là audit source có giới hạn, không phải nghiệm thu hiệu năng toàn hệ thống.

## Môi trường

- Branch `feature/assessment-template-separation`, commit `8ab8c729072a05e20bbe3c647fc0d610c9db4cb5`. Workspace có thay đổi chưa commit tại `backend/src/StudyAI.Api/appsettings.Development.json`, `frontend/bun.lock` và các mục `frontend/Downloads*`; giữ nguyên.
- CPU: Intel64 Family 6 Model 186 Stepping 2; 16 logical processors theo biến môi trường; RAM và model chính xác **BLOCKED** do CIM từ chối truy cập. .NET SDK 10.0.403; EF Core SQL Server package 10.0.14.
- SQL Server instance, phiên bản, database runtime, dung lượng, số hàng và connection string runtime: **BLOCKED/UNKNOWN**. Có `sqlcmd`, nhưng không xác nhận được instance hay database cô lập đại diện; Service Control Manager từ chối truy cập. Không suy ra runtime từ file cấu hình có thể bị override.
- Không khởi động backend, không kết nối hoặc load test `StudyAIDb`: chưa xác nhận DB `StudyAIDb_Clean_{GUID}` có dữ liệu đại diện, tài khoản và cấu hình runtime an toàn. `Program.cs:571` có nhánh `MigrateAsync`; điều kiện và tác dụng startup phải được xác nhận trước khi chạy bản riêng.

## Kết quả đo

| Endpoint ưu tiên | Role | Status, rows, bytes, query count, SQL/HTTP time, CPU, reads, p50/p95/max |
|---|---|---|
| GET /api/v1/content/assessments | Content | BLOCKED — chưa đo |
| GET /api/v1/assignments | Teacher, Student, Admin | BLOCKED — chưa đo |
| GET /api/v1/teacher/workspace/exams | Teacher | BLOCKED — chưa đo |
| GET /api/v1/teacher/workspace/assessment-sources | Teacher | BLOCKED — chưa đo |
| GET /api/v1/content/questions và statistics | Content | BLOCKED — chưa đo |
| GET /api/v1/curriculum/question-bank và statistics | Student | BLOCKED — chưa đo |

Không có top 10 endpoint chậm, p50/p95, cold/warm, phân rã network/auth/middleware/pool/SQL/materialization/business/mapping/serialization/transfer/render hoặc kết luận đạt ngưỡng. Không suy luận production từ source. Các role Admin và các luồng khác ngoài danh sách trên chưa được audit đầy đủ.

## Quy trình thu baseline còn thiếu

1. Xác nhận độc lập tên DB `StudyAIDb_Clean_{GUID}`, instance, environment, credentials và DatabaseSafetyGuard; xác nhận startup không migrate/seed DB chính. Dùng dữ liệu đại diện được phép, không chứa dữ liệu học sinh/secret trong báo cáo. Ghi số hàng theo bảng và kích thước DB.
2. Khởi động instance riêng trên port riêng, ghi phần cứng, version SQL/EF, cấu hình pool/timeout đã che secret; tách cold start khỏi warm start. Xác minh role và quyền của tài khoản test.
3. Mỗi endpoint và bộ lọc điển hình: warm-up, ít nhất 30 mẫu tại 1/5/10/20 concurrency, ghi status, số bản ghi, bytes, p50/p95/max và lỗi. Chỉ chạy tải trên DB cô lập. Ghi phương pháp percentile và điều kiện cache.
4. Dùng tracing/telemetry ngoài source hoặc cấu hình an toàn: phân biệt connection-open/pool wait, command duration, request và serialization; SQL actual plan, `STATISTICS IO/TIME` trên DB cô lập; thu logical/physical reads, CPU, waits, spills, memory grant và số command. Không coi chênh HTTP trừ SQL là một thành phần đơn lẻ.
5. So sánh với mục tiêu đề bài: danh mục <150ms, list/detail <300ms, thống kê <500ms, trang sẵn sàng <1s; ghi ngoại lệ và p95 cụ thể trước/sau. Không gắn PASS khi thiếu phép đo. Đo navigation/render riêng và phân biệt StrictMode, retries và cache.
