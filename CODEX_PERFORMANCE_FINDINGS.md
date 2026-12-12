# PERF03 — Findings độc lập

Ngày 2026-12-11; baseline `8ab8c729072a05e20bbe3c647fc0d610c9db4cb5`, implementation `7af438807566dc02ea0814bf92e1c4c258c92764`. Chỉ đánh giá source và bằng chứng được nêu; không giả định đã kiểm chứng bằng SQL/browser.

## R03-01 — P1: Teacher không sử dụng phân trang

- **CONFIRMED** `frontend/src/teacher/TeacherAssignmentsPage.tsx:65-69` gọi `/api/v1/assignments` và `/api/v1/teacher/workspace/exams` không có page/pageSize; controller tương ứng chọn đường array không phân trang. `TeacherExamResultsPage.tsx:36` cũng tải toàn bộ exams; `student/studentApi.ts:67` tải toàn bộ assignments. Tác động: danh sách vẫn tăng theo toàn bộ dữ liệu, lọc trang Teacher ở client; API paging mới chưa xử lý luồng thực tế.
- Sửa: chuyển các consumer danh sách cần phân trang sang contract paged, đưa search/filter/sort xuống server, quản lý total/chuyển trang; giữ tương thích những consumer có nhu cầu đặc biệt. Test >1 trang, role, search, filter, tạo/sửa/xóa và không thiếu bản ghi. Student/teacher/admin phải được kiểm tra riêng.

## R03-02 — P1: Có thể bị kẹt ở trang rỗng sau xóa

- **CONFIRMED theo luồng mã** `frontend/src/content/ContentAssessmentsPage.tsx:330-335,851-869`: sau xóa gọi load tại trang hiện tại; controls chỉ hiển thị khi total > 20. Với 21 mục đang ở trang 2, xóa mục duy nhất khiến total 20, trang 2 rỗng và controls biến mất. Cùng loại rủi ro sau thay đổi số bản ghi hoặc bộ lọc do mutation.
- Sửa: khi total thay đổi, đưa page về trang cuối hợp lệ và tải lại; kiểm tra race/abort. Test đúng kịch bản 21→20, 41→40, mục bị xóa đồng thời và tổng 0; người dùng vẫn truy cập đầy đủ kết quả.

## R03-03 — P1: Thứ tự phân trang không xác định khi timestamp trùng

- **CONFIRMED** `ContentAssessmentsService.cs:250-252` chỉ `OrderByDescending(UpdatedAt)`; `TeacherAssignmentsService.cs:152-155` chỉ `OrderByDescending(CreatedAt)`. Cùng timestamp khiến SQL có thể trả thứ tự khác giữa các request, lặp/bỏ sót ở ranh giới trang ngay cả khi dữ liệu không đổi.
- Sửa: thêm `ThenBy(Id)` hoặc khóa unique ổn định cho cả hai truy vấn. Test nhiều bản ghi cùng timestamp, lặp fetch mọi trang và so tập IDs/total; nêu rõ hành vi dữ liệu thay đổi giữa các trang.

## R03-04 — P2: Bằng chứng benchmark chưa đủ để kết luận cải thiện hoặc đạt mục tiêu

- **CONFIRMED** `PERFORMANCE_BENCHMARK_REPORT.md`: assessments trả 25.480→12.922 bytes do contract mặc định phân trang; assessment-sources 2→2 bytes, không chứng minh workload có đề đủ điều kiện. Report tự ghi P95 sau: assessments 1.270,08ms, Student stats 2.135,91ms, Content questions 1.219,59ms, assignments 1.404,52ms; vượt mục tiêu tương ứng. Raw JSON và script không tìm thấy trong workspace qua tìm kiếm tên benchmark, nên không xác nhận status, nội dung, điều kiện CPU before hoặc percentile. Việc gán spike cho scheduling là giả thuyết chưa chứng minh.
- Sửa: lưu raw mẫu/script/metadata đã che secret; chạy đối chứng cùng data, role, filter, số item và điều kiện CPU; benchmark cả hai chế độ unpaged/paged khi hợp lý; xác nhận response/role và thu p50/p95/max, bytes, SQL count/reads. Nghiệm thu theo mục tiêu P95, không dùng P50 thay thế.

## R03-05 — P2: Contract assessments thay đổi mặc định

- **CONFIRMED** `ContentAssessmentsController.cs:25-39`, `ContentAssessmentsService.cs:193-203`: trước trả array toàn bộ, nay mặc định PagedResult 20 items. Consumer được tìm thấy trong `frontend/src` là `ContentAssessmentsPage.tsx:177-180` đã đổi; các client ngoài repo, scripts và consumer chưa được chứng minh tương thích có nguy cơ hỏng hoặc chỉ xử lý trang đầu.
- Sửa: xác định mọi consumer theo contract, cung cấp migration/version hoặc tương thích rõ ràng. Test consumer cũ, >20 rows, total và detail; không tự động bỏ pagination để che lỗi.

## R03-06 — P2: Tính tương đương thống kê chưa được chứng minh

- **SUSPECTED** `ContentQuestionsService.cs:264-320`, `StudentCurriculumService.cs:974-995` chuyển GroupBy từ .NET sang SQL; collation SQL có thể gộp giá trị khác hoa/thường hoặc khoảng trắng mà .NET trước đây phân biệt, sau đó key đại diện được xử lý bằng so sánh .NET. Không khẳng định xảy ra với dữ liệu/schema thực tế. Không có SQL translation/parity test độc lập.
- Sửa: kiểm chứng collation và đảm bảo phân nhóm giữ semantics mong muốn; kiểm thử SQL Server với values khác case, dấu, whitespace, null, status, type, subject fallback, deleted và filters; so từng field với baseline trên cùng snapshot, kiểm tra quyền.

## R03-07 — P2: Danh sách Student curriculum vẫn tải graph lớn

- **CONFIRMED source** `StudentCurriculumService.cs:101-108` include Chapters.Topics, Chapters.Lessons và Lessons.Videos trong truy vấn lấy subject; rủi ro materialization và nhân dòng khi nhiều collection, nhưng chưa có actual plan hoặc đo nên chưa kết luận chậm. PERF02-E toàn hệ thống chưa được chứng minh hoàn tất.
- Sửa: đo SQL command/rows/bytes, so nhu cầu consumer trước khi thay projection hoặc split. Test hierarchy, published filter, empty chapter và dữ liệu lớn, parity từng role.

P0: không tìm thấy trong phạm vi review; P1: 3; P2: 4; P3: 0. Đây không phải chứng nhận không có lỗi khác. AsSplitQuery giảm khả năng nhân dòng nhưng tăng round-trip và có thể đọc dữ liệu ở các thời điểm khác nhau; chưa đo reads/query count hay xác định consistency requirement của readiness. Không dùng NOLOCK.
