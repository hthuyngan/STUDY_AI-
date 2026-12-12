# Bàn giao chuyển máy — WIP, chưa nghiệm thu

- Repository: https://github.com/hthuyngan/STUDY_AI-
- Nhánh tiếp tục: `fix/course-approval-student-enrollment`.
- Checkpoint source: `5c1b3234300d97218f88487400fc776687aa0643`. Commit chứa tài liệu này nằm sau checkpoint; dùng `git log -1` để lấy HEAD mới nhất.
- Workspace cũ: `E:\AI_tutor`. Không merge vào main.

## Tiến độ

PERF05 có các thay đổi source, test và báo cáo trong checkpoint. `PERF05_FINAL_ACCEPTANCE_REPORT.md` ghi CHANGES REQUIRED: full integration, benchmark độc lập và browser QA đủ vai trò chưa hoàn tất.

Course approval/enrollment đang dở: đã chặn tự publish bỏ qua kiểm duyệt, nối giao diện gửi duyệt, thêm xác nhận hoàn thành/hủy, kiểm tra lớp liên kết hoạt động trước khi thu tiền và chỉnh giao diện Admin. Student enrollment, browser QA, kiểm thử tài chính đồng thời, bài tập, đề kiểm tra và nghiệm thu liên vai trò chưa hoàn thành. Xem sáu báo cáo `COURSE_*.md`. Full unit test 468/468 và integration test duyệt mục tiêu đã qua trong phiên trước; không coi đó là nghiệm thu toàn bộ. Không thay đổi hàng loạt dữ liệu completed.

## Dữ liệu và cấu hình cần chuyển riêng

- SQL Server hiện tại `.\SQLEXPRESS01`, database ứng dụng `StudyAIDb`; migration mới nhất được ghi nhận `20261211022212_SeparateLessonAssessmentsAndExamTemplates`. Database Clean là database kiểm thử, kiểm tra nhu cầu trước khi chuyển.
- Backup gần nhất trong lịch sử SQL Server: `E:\AI_tutor\database_backups\StudyAIDb_PreAssessmentSep_20261211.bak`, hoàn thành 2026-12-11 09:36:36 theo đồng hồ SQL Server. Nó có thể cũ hơn dữ liệu hiện tại; chưa xác minh restore và chưa tạo backup mới. Chuyển backup qua kênh an toàn; xác định và tạo bản backup cập nhật riêng trước khi rời máy nếu cần.
- `backend/src/StudyAI.Api/appsettings.Development.json` có thay đổi local chỉ đổi instance SQL; không commit thay đổi này. Thiết lập connection string trên máy mới qua môi trường hoặc secret manager. Cấu hình JWT, khóa dịch vụ AI/thanh toán và các thông tin xác thực theo môi trường an toàn; không đưa giá trị vào Git. Kiểm tra `backend/.env.example` để biết tên biến.
- Tài nguyên upload có thể nằm trong `backend/src/StudyAI.Api/wwwroot/uploads` và `App_Data/uploads` dưới thư mục chạy ứng dụng (bao gồm output build); kiểm tra và chuyển qua kênh an toàn, giữ cấu trúc đường dẫn. Nội dung database và upload có thể chứa dữ liệu cá nhân.
- `frontend/Downloads.rar` và `frontend/Downloads/` chưa được đưa lên GitHub; giữ nguyên và chuyển riêng nếu cần. Các file log/build/cache, node_modules, bin/obj và database backup không được commit.
- Ba stash local chưa được đồng bộ: `stash@{0}` và `stash@{1}` chứa thay đổi cấu hình development; `stash@{2}` chứa thay đổi báo cáo setup cũ. Nếu cần giữ chúng, sao chép bảo mật toàn bộ thư mục `.git` hoặc xuất từng stash qua kênh an toàn sau khi rà soát bí mật. Không apply mù lên source mới. Các script bị ignore ở `scripts/sql/` và `scripts/verify_sql_logins.ts` cũng cần xem xét chuyển riêng nếu cần.

## Tiếp tục trên máy mới

Trong repository có sẵn, kiểm tra và bảo toàn thay đổi local trước khi chuyển nhánh:

```powershell
git status --short --branch
git fetch origin
git switch --track origin/fix/course-approval-student-enrollment
git log -1 --oneline
```

Nếu nhánh local đã tồn tại, dùng `git switch fix/course-approval-student-enrollment` và kiểm tra upstream trước khi đồng bộ. Không reset source local.

Cài .NET SDK phù hợp `net10.0`, SQL Server và Bun; từ `backend` chạy `dotnet restore StudyAI.sln`, từ `frontend` chạy `bun install --frozen-lockfile`. Cấu hình connection string và JWT qua môi trường an toàn; API yêu cầu connection string và fail closed nếu thiếu. Khôi phục database và uploads bằng quy trình an toàn riêng, xác nhận database đích trước mọi thao tác. Không tự động migration/seed trên StudyAIDb; test tự động chỉ dùng `StudyAIDb_Clean_{GUID}`. Frontend dev proxy dùng `AI_TUTOR_API_ORIGIN` nếu backend không ở địa chỉ mặc định; xem `frontend/README.md`.

Tiếp tục bằng cách đọc các báo cáo WIP, xác minh trạng thái Git và dữ liệu, rồi hoàn thành các kiểm thử và yêu cầu còn thiếu. Không xem checkpoint này là bản release.
