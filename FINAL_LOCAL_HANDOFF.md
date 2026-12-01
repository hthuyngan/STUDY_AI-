# Bàn giao nghiệm thu STUDY_AI

- Nhánh `feature/student-role-vibe-redesign`
- Checkpoint đầu vào `2a9c403f1870c4d95a35c9e08194890f7c0bc503`
- Checkpoint đầu vào cho đợt đóng Cloud `ebbfe1aae4c8802e6c14f4d2f0387f13eb88a554`. Commit cuối là HEAD bàn giao trên nhánh.
- Trạng thái **cần nghiệm thu trên SQL Server cô lập và trình duyệt**.

## Ma trận chức năng bốn vai trò

`IMPLEMENTED` xác nhận có đường UI → API → Service → Database → Authorization qua rà soát mã. `VERIFIED` xác nhận kiểm tra đã thực thi. `NOT VERIFIED` chỉ rõ phần cần Anti Local xác nhận. `INCOMPLETE` dùng cho mã nguồn còn thiếu. `DEFERRED` dành cho kiểm tra được giao sang Anti Local.

| Vai trò | Chức năng | Trạng thái | Căn cứ và phần cần kiểm tra |
| --- | --- | --- | --- |
| Student | Dashboard, luyện tập, lộ trình, phân tích điểm yếu, lịch sử, hồ sơ, hỗ trợ | IMPLEMENTED, NOT VERIFIED | Route và API có trong mã, cần kiểm tra trình duyệt với dữ liệu SQL. |
| Student | AI Tutor, gợi ý, phân tích lỗi, subscription | IMPLEMENTED, NOT VERIFIED | Quota dùng chung có unit test. Provider thực và lifecycle gói chờ SQL và cấu hình local. |
| Student | Lớp học, bài tập, lưu nháp, nộp bài | IMPLEMENTED, NOT VERIFIED | Test bản nháp riêng tư qua InMemory. Cần kiểm tra lớp, hạn nộp và chấm trên SQL. |
| Student | Đề kiểm tra lớp, lưu tiến độ, nộp và xem kết quả sau công bố | IMPLEMENTED, NOT VERIFIED | Phiên thi dùng Assessment Engine, có API đề lớp, điều kiện mở/hạn và chặn kết quả trước công bố. Lịch sử ẩn kết quả cho assessment có đề lớp chưa công bố, kể cả khi học sinh đã rời lớp. Cần kiểm tra end-to-end. |
| Teacher | Dashboard, lớp, học sinh, học liệu, giao bài, thống kê, nhận xét, hồ sơ, hỗ trợ | IMPLEMENTED, NOT VERIFIED | Đường UI/API hiện có, hồ sơ dùng auth API. Cần kiểm tra browser cùng SQL. |
| Teacher | Ngân hàng câu hỏi Toán 12 | IMPLEMENTED, NOT VERIFIED | API chỉ đọc lọc câu published, UI tìm kiếm và phân trang. |
| Teacher | Tạo đề từ assessment published, giao lớp, thời hạn, kết quả và công bố điểm | IMPLEMENTED, NOT VERIFIED | Đã nối API kết quả và nút công bố. Cần kiểm tra quyền và chạy đề trên SQL. |
| Content | Dashboard, chương trình Toán 12, chủ đề, ngân hàng câu hỏi, soạn thảo | IMPLEMENTED, NOT VERIFIED | Route và API hiện có, cần kiểm tra dữ liệu và quyền qua bốn tài khoản. |
| Content | Kiểm duyệt, publish, archive, assessment, import/export hiện có | IMPLEMENTED, NOT VERIFIED | Mã và route hiện có, cần nghiệm thu với dữ liệu cô lập. |
| Admin | Dashboard, thống kê và biểu đồ cột, người dùng, phân quyền | IMPLEMENTED, NOT VERIFIED | Biểu đồ đọc analytics API, cần kiểm tra số liệu thật và role. |
| Admin | API AI, provider, model, usage, subscription, hỗ trợ, audit | IMPLEMENTED, NOT VERIFIED | Đường quản trị hiện có. AI provider và subscription lifecycle chờ nghiệm thu runtime. |
| Tất cả | SQL Server migration, concurrency, browser acceptance và đóng gói Demo | DEFERRED | Anti Local đã nhận bàn giao. |

Trạng thái đợt Cloud: **SOURCE IMPLEMENTATION CHECKPOINT — LOCAL ACCEPTANCE PENDING**. Ma trận có các mục chưa kiểm chứng trên SQL và trình duyệt. Các đường mã được bổ sung vẫn cần kết quả nghiệm thu trước khi xác nhận hoàn tất sản phẩm.

Gói được cấp và duyệt nội bộ. Phạm vi dữ liệu là Toán 12. Không có tích hợp thanh toán, dữ liệu đề thi mới hoặc thao tác trên DB người dùng trong đợt Cloud này.

## Môi trường, build và migration

Cloud dùng .NET SDK 10.0.404, EF Core CLI 10.0.14, Bun 1.4.2 và Node 24. Từ gốc checkout, chạy các lệnh đã kiểm tra sau.

```bash
bash scripts/codex-cloud/setup.sh

export DOTNET_ROOT=/workspace/.codex-toolcache/dotnet
export DOTNET_CLI_HOME=/workspace/.codex-toolcache/dotnet-cli
export XDG_DATA_HOME="$DOTNET_CLI_HOME"
export NUGET_PACKAGES=/workspace/.codex-toolcache/nuget
source /workspace/.codex-toolcache/path.sh
export PATH="$DOTNET_CLI_HOME/.dotnet/tools:$PATH"

dotnet build backend/StudyAI.sln --no-restore -m:1 -p:UseSharedCompilation=false
(cd frontend && bun run typecheck && bun run build)
```

Migration forward `20261130100000_AddSubscriptions` tạo bốn bảng subscription và thêm gói mặc định theo điều kiện tồn tại. Snapshot EF đã được đồng bộ với cấu trúc này. Bản nháp bài tập dùng cột trạng thái hiện có, với mã `draft`. Dựng SQL forward để kiểm tra trước khi áp dụng.

```bash
dotnet ef migrations script 20261128012615_AddRound06IntegrityAndStorage \
  20261130100000_AddSubscriptions --idempotent --no-build \
  --project backend/src/StudyAI.Api --output /tmp/studyai-subscriptions.sql
```

Trong Anti Local, dùng SQL Server 2022 cục bộ, tạo DB mới tên `StudyAIDb_Clean_{GUID}`, chọn môi trường `Testing` và cấp `ConnectionStrings__DefaultConnection` trỏ về DB cô lập. Tạo `Jwt__SecretKey` ngẫu nhiên trong shell. Cho phép áp dụng migration và bootstrap tài khoản kiểm thử trên DB cô lập theo `DatabaseSafetyGuard`. Giữ cấu hình và dữ liệu đăng nhập trong môi trường kiểm thử. Chạy API và Vite ở hai terminal.

```bash
dotnet run --project backend/src/StudyAI.Api --no-launch-profile --urls http://127.0.0.1:8000
(cd frontend && bun run dev --strictPort)
```

Vite chuyển tiếp `/api` tới API. Xác minh `/api/v1/health` trả thành công và `/api/v1/health/db` báo `connected` trước khi nghiệm thu dữ liệu.

## Kết quả chạy thực tế

| Kiểm tra | Kết quả |
| --- | --- |
| Cài và restore lại từ setup script, EF CLI | Pass. Lần khởi tạo cache .NET đầu tiên cần quyền chạy được duyệt vì user profile chỉ đọc trong sandbox. |
| Build solution .NET | Pass, có cảnh báo compiler. |
| Typecheck và build frontend | Pass, Vite cảnh báo bundle lớn. Nhánh hiện hành chỉ có script dev/typecheck/build. |
| Unit tests chọn lọc baseline | 32 qua, 0 lỗi, 0 bỏ qua. Gồm quota chung và bản nháp. |
| Unit tests liên quan Teacher/Exam trong đợt đóng | 36 qua, 0 lỗi, 0 bỏ qua. |
| Smoke HTTP và OpenAPI | 200 cho Vite, module entry và API health qua proxy. Ba route được bảo vệ trả 401 với yêu cầu chưa đăng nhập. OpenAPI có route cấp gói, nộp bài và ngân hàng giáo viên. |
| Migration Subscription | EF sinh được SQL forward idempotent để rà soát. Chưa áp dụng trên SQL Server. |
| SQL Server, integration tests, kiểm tra giao dịch đồng thời, UI đủ bốn vai trò | Chưa chạy. Được bàn giao cho Anti Local theo yêu cầu. Không chạy Docker/SQL Server trên Cloud trong đợt đóng này. |

## Nghiệm thu và đóng gói Anti Local

1. Dùng commit HEAD bàn giao của nhánh trên. Kiểm tra tên và máy chủ DB trước khi khởi động. Khi nghiệm thu migration, đối chiếu dữ liệu sẵn có trên bản sao cô lập.
2. Tạo tài khoản Student, Teacher, Content và Admin trên DB kiểm thử. Xác minh người dùng chỉ thấy dữ liệu đúng role và owner. Kiểm tra học sinh ngoài lớp, bài tập nháp của giáo viên và bản nháp riêng của học sinh.
3. Duyệt cấp/chuyển/gia hạn/hủy gói, hết hạn về Free, hai phiên Admin thao tác đồng thời, quota đồng thời qua nhiều tiến trình, và hoàn lượt khi provider lỗi. Kiểm tra giá và trạng thái màn hình từ API.
4. Qua UI, tạo lớp, tham gia bằng mã, giao bài và đặt hạn, lưu/mở lại bản nháp, nộp, chấm, trả nhận xét và kiểm tra thống kê/thông báo. Nghiệm thu đề lớp qua tạo và phát hành, học sinh bắt đầu, lưu đáp án, nộp một lần, giáo viên xem điểm, học sinh bị chặn xem trước khi công bố và được xem sau khi công bố. Đi tiếp các luồng Content và Admin trong ma trận.
5. Khi kiểm tra đạt, tạo bản đóng gói từ output backend publish và frontend build. Giữ secret và DB ngoài gói, ghi kèm SHA phát hành, phiên bản migration và kết quả nghiệm thu.
