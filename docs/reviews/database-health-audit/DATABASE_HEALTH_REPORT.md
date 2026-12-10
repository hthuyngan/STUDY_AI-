# StudyAIDb — tổng quan sức khỏe

Ngày kiểm tra: 2026-12-09 (Asia/Bangkok). Phạm vi: truy vấn chỉ đọc trên `StudyAIDb` tại SQL Server local. Không chạy migration, seed, test, cập nhật dữ liệu hoặc gọi AI provider.

## Kết quả

- Database `ONLINE`, `SIMPLE`, compatibility 160, `PAGE_VERIFY=CHECKSUM`, writable; dung lượng cấp phát khoảng 400 MB.
- Source có 33 EF migrations; `__EFMigrationsHistory` có 33 dòng và migration cuối trùng source (`20261208162226_RemoveStudentNotes`). Đây là đối chiếu danh sách, không chứng minh mọi migration/schema tương thích.
- Catalog có curriculum Toán 12 `MATH12_GDPT2018`, framework GDPT 2018, published; 6 chương, 13 chủ đề, 19 bài học. Có thêm catalog legacy E2E riêng; chưa xác minh có được phục vụ learner hay không.
- Có 34 assessments published; 233 liên kết trong các assessment này trỏ tới câu hỏi draft. Rule khởi tạo bài thi từ chối câu hỏi chưa published/approved, nên cả 34 assessment bị ảnh hưởng (DB03, P1).
- 21 attempt đã finalized có `ScoreRaw > ScoreMax` (DB05, P2). Không tự hiệu chỉnh điểm lịch sử.
- FK/check constraints quan sát được đều enabled/trusted; `DBCC CHECKCONSTRAINTS` không trả vi phạm. `CHECKDB` không chạy.

## Verdict

**AUDIT INCOMPLETE — có phát hiện P1/P2.** Kiểm tra integrity toàn file bằng `DBCC CHECKDB` chưa thực hiện để tránh tải nặng trên instance có thể đang phục vụ ứng dụng. Không được hiểu kết quả constraint check là thay thế cho CHECKDB. Evidence và truy vấn nằm cùng thư mục.

## Hạn chế

Row counts từ `sys.partitions` là ước lượng metadata. Không lấy dữ liệu định danh hoặc payload nội dung. Không chạy benchmark, index usage DMVs, backup/restore hoặc kiểm tra trực tiếp provider AI. Dirty working tree hiện hữu được giữ nguyên.
