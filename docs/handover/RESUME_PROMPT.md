Bạn là AI tiếp nhận bàn giao dự án **STUDY_AI** trên máy mới. Hãy thực hiện đúng quy trình sau:

1. **Đồng bộ Repository & Branch:**
   - Kiểm tra `git remote -v` trỏ tới `https://github.com/hthuyngan/STUDY_AI-.git`.
   - Chạy `git fetch --all --prune`.
   - Checkout nhánh bàn giao `codex/machine-transfer-20261217-wip` (và lưu ý trên remote cũng có `origin/codex/machine-transfer-20261217` tại `9ae8bc54` và `origin/codex/student-time-tracking` tại `b2283a79`).

2. **Đọc tài liệu bàn giao & khôi phục ngữ cảnh:**
   - Đọc `AGENTS.md`, `PROGRESS.md`, `docs/handover/HANDOVER.md`, `docs/handover/TASK_STATUS.md`, `docs/handover/TRANSFER_CHECKLIST.md`.
   - Không triển khai lại các tính năng đã hoàn thành (như `codex/student-time-tracking` hoặc việc đã retire luồng join bằng mã lớp).
   - Không ghi đè hoặc xóa các thay đổi đã được lưu.

3. **Kiểm tra môi trường & Dependencies:**
   - Xác nhận `.NET SDK 10.0.x`, `Node.js v24.x`, `npm 11.x`.
   - Cài đặt dependencies: `dotnet restore backend/StudyAI.sln` và `cd frontend && npm install`.

4. **Kết nối CSDL hiện có AN TOÀN (TUYỆT ĐỐI KHÔNG LÀM MẤT DỮ LIỆU):**
   - Máy mới đã có sẵn CSDL. **KHÔNG** reset, drop, truncate, ghi đè hoặc tự động chạy migration/seed lên `StudyAIDb`.
   - Kiểm tra `appsettings.Development.json` / User Secrets và đối chiếu bảng `__EFMigrationsHistory` trên CSDL máy mới với 41 migrations trong `backend/src/StudyAI.Infrastructure/Migrations` (mới nhất: `20261216000000_AddOnlineCourseUrl`).
   - Nếu chạy automated/integration tests, chỉ dùng DB cô lập `StudyAIDb_Clean_{GUID}` theo `AGENTS.md`.

5. **Build & Test xác minh:**
   - Chạy `dotnet build backend/StudyAI.sln`
   - Chạy `cd frontend && npm run build`
   - Chạy `dotnet test backend/tests/StudyAI.UnitTests/StudyAI.UnitTests.csproj`
   - Chạy `cd frontend && npm test -- --run`

6. **Báo cáo & Tiếp tục:**
   - Báo cáo trạng thái build/test/schema trên máy mới, sau đó tiếp tục các công việc đang mở theo thứ tự ưu tiên trong `docs/handover/HANDOVER.md`.
