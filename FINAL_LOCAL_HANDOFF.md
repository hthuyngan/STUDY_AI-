# Bàn giao nghiệm thu STUDY_AI

- Nhánh `feature/student-role-vibe-redesign`
- Checkpoint đầu vào `2a9c403f1870c4d95a35c9e08194890f7c0bc503`
- Commit triển khai cuối đã chạy kiểm tra `95290cf76c14ef92f2b0e4846551f8f0137dfc82`. Commit chứa tài liệu này là HEAD bàn giao.
- Trạng thái **cần nghiệm thu trên SQL Server cô lập và trình duyệt**.

## Ma trận bốn vai trò

| Vai trò | Chức năng kết nối với mã nguồn hiện tại | Thay đổi và phạm vi đã kiểm tra |
| --- | --- | --- |
| Student | Dashboard, AI Tutor, luyện tập, thi thử, lộ trình, điểm yếu, lịch sử, lớp học, bài tập, hồ sơ và hỗ trợ | Trang gói đọc entitlement, hạn mức, yêu cầu và lịch sử từ API. Chat, gợi ý và phân tích lỗi dùng chung quota. Phần tường thuật LLM của báo cáo cũng đặt chỗ trong quota. API bài tập lưu bản nháp, nộp và cập nhật bài trước khi giáo viên chấm. Unit test đã kiểm tra bản nháp riêng tư và hạn mức dùng chung. |
| Teacher | Dashboard, lớp, thành viên, bài tập, đề kiểm tra theo đề mẫu, chấm điểm, kết quả, thống kê, thông báo và hỗ trợ | Thêm ngân hàng Toán 12 chỉ đọc, có tìm kiếm và phân trang, cùng hồ sơ dùng API tài khoản. Giáo viên xem/chấm bài đã nộp và được báo xung đột nếu bài vừa thay đổi. Chưa nghiệm thu trình duyệt, luồng thi của lớp và kết quả giáo viên–học sinh trên SQL Server. |
| Content | Dashboard, chương trình Toán 12, chủ đề, bài học, ngân hàng, soạn thảo, kiểm duyệt, xuất bản, lưu trữ, assessment và import | Build biên dịch module Content. Quyền truy cập, vòng đời Content và các luồng import/export hiện có vẫn cần nghiệm thu chức năng. |
| Admin | Dashboard có biểu đồ cột lấy từ API analytics, người dùng, phân quyền, cấu hình provider/model, AI usage, hỗ trợ và audit | Trang gói dùng API quản trị để sửa gói, cấp/chuyển, gia hạn, hủy, duyệt yêu cầu và xem số học sinh đang dùng gói cùng lịch sử thay đổi. Cần kiểm tra dữ liệu thật và quyền Admin qua đăng nhập. |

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
| Build solution .NET | Pass, 25 cảnh báo compiler. |
| Typecheck và build frontend | Pass, Vite cảnh báo bundle lớn. Nhánh hiện hành chỉ có script dev/typecheck/build. |
| Unit tests chọn lọc | 32 qua, 0 lỗi, 0 bỏ qua. Gồm bài test quota chung và bản nháp xuyên suốt từ quyền truy cập tới khi nộp. |
| Smoke HTTP và OpenAPI | 200 cho Vite, module entry và API health qua proxy. Ba route được bảo vệ trả 401 với yêu cầu chưa đăng nhập. OpenAPI có route cấp gói, nộp bài và ngân hàng giáo viên. |
| Migration Subscription | EF sinh được SQL forward idempotent để rà soát. Chưa áp dụng trên SQL Server. |
| SQL Server, integration tests, vi kiểm giao dịch đồng thời, UI đủ bốn vai trò | Chưa chạy. Docker tải manifest được nhưng yêu cầu lớp image tới `centralus.data.mcr.microsoft.com` bị từ chối. Bản nháp Cloud đã lưu miền cần thêm. |

## Nghiệm thu và đóng gói Anti Local

1. Dùng commit HEAD bàn giao của nhánh trên. Kiểm tra tên và máy chủ DB trước khi khởi động. Khi nghiệm thu migration, đối chiếu dữ liệu sẵn có trên bản sao cô lập.
2. Tạo tài khoản Student, Teacher, Content và Admin trên DB kiểm thử. Xác minh người dùng chỉ thấy dữ liệu đúng role và owner. Kiểm tra học sinh ngoài lớp, bài tập nháp của giáo viên và bản nháp riêng của học sinh.
3. Duyệt cấp/chuyển/gia hạn/hủy gói, hết hạn về Free, hai phiên Admin thao tác đồng thời, quota đồng thời qua nhiều tiến trình, và hoàn lượt khi provider lỗi. Kiểm tra giá và trạng thái màn hình từ API.
4. Qua UI, tạo lớp, tham gia bằng mã, giao bài và đặt hạn, lưu/mở lại bản nháp, nộp, chấm, trả nhận xét và kiểm tra thống kê/thông báo. Nghiệm thu riêng đề kiểm tra theo lớp, thời hạn và quyền công bố kết quả. Đi tiếp các luồng Content và Admin trong ma trận.
5. Khi kiểm tra đạt, tạo bản đóng gói từ output backend publish và frontend build. Giữ secret và DB ngoài gói, ghi kèm SHA phát hành, phiên bản migration và kết quả nghiệm thu.
