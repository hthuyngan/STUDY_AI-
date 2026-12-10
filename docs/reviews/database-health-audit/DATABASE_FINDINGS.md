# Findings

## DB09 — Legacy E2E catalog và backup tables cần phân loại (P3, informational)

- **Module/tables:** legacy catalog; `content_subjects`, `content_chapters`, `content_topics`, `content_lessons`; 5 `backup_content_*_mojibake` tables.
- **Bằng chứng:** curriculum Toán 12 GDPT 2018 tồn tại (6 chapters/13 topics/19 lessons). Catalog evidence riêng ghi nhận subject legacy E2E active với 6/13/19 records; 5 backup tables có 36 rows.
- **Nguyên nhân:** legacy/test origin gợi ý từ tên và framework; nguồn tạo chưa xác minh.
- **Ảnh hưởng:** chưa xác minh Student API exposure; không khẳng định rằng nội dung E2E đang hiển thị cho học sinh.
- **Truy vấn an toàn:** aggregate catalog/row counts trong `sql_data_evidence.txt` và `sql_readonly_evidence.txt`; chỉ đọc.
- **Khắc phục đề xuất:** truy nguồn, kiểm tra product-scope filtering và dependencies; giữ dữ liệu đến khi retention được quyết định.
- **Rủi ro/rollback:** xóa có thể ảnh hưởng references/khả năng phục hồi; cần snapshot và mapping dependency.
- **Validation:** Toán 12 đã xác nhận; mức exposure và nguồn backup chưa xác minh.

## DB03 — Assessment publish có câu draft (P1)

- **Module/tables:** assessment; ContentAssessments, AssessmentQuestions, ContentQuestions.
- **Bằng chứng:** 34 assessments published có tổng 233 liên kết tới question draft. Source `StudentAssessmentService` gọi eligibility validation; validator chỉ nhận published/approved.
- **Nguyên nhân:** status câu hỏi không thỏa eligibility của luồng bắt đầu assessment (đã xác nhận).
- **Ảnh hưởng:** khởi chạy assessment bị từ chối cho toàn bộ 34 assessment.
- **Khắc phục đề xuất:** chủ nội dung quyết định publish câu hợp lệ hay gỡ/đổi mapping; preview toàn bộ assessment trước publish.
- **Rủi ro/rollback:** publish nội dung sai ảnh hưởng học sinh; mapping đổi có thể phá cấu trúc bài. Lưu snapshot và rollback mapping/status.
- **Validation:** query và code path đã đối chiếu; chưa chạy runtime/test.

## DB05 — Điểm finalized vượt max (P2)

- **Module/tables:** assessment attempts.
- **Bằng chứng:** 21 rows completed/finalized có `ScoreRaw > ScoreMax`; không xuất identity.
- **Nguyên nhân:** chưa xác định. Backend scoring ghi điểm và tổng điểm từ câu đúng/points; cần rà soát schema legacy, bonus và scale trước khi khẳng định.
- **Ảnh hưởng:** báo cáo điểm/analytics có thể diễn giải sai.
- **Khắc phục đề xuất:** phân tích từng cohort bằng tổng hợp, xác nhận semantics với nghiệp vụ, sau đó lập correction có audit log và backup.
- **Rủi ro/rollback:** sửa điểm lịch sử có thể ảnh hưởng kết quả học tập; cần lưu giá trị trước/sau và phê duyệt nghiệp vụ.
- **Validation:** count read-only; chưa sửa và chưa xác định nguồn gốc.

## DB09 — Bảng backup/legacy chưa phân loại (P3, informational)

- **Module/tables:** 5 bảng `backup_content_*_mojibake`.
- **Bằng chứng:** 36 rows tổng hợp theo catalog; chưa đọc payload/đánh giá FK consumers.
- **Nguyên nhân/ảnh hưởng:** chưa xác minh; tên bảng gợi ý backup nhưng không đủ kết luận.
- **Khắc phục đề xuất:** xác định nguồn tạo, consumer và retention; không xóa trước khi mapping dependency.
- **Rủi ro/rollback:** xóa có thể mất khả năng phục hồi hoặc dữ liệu tham chiếu.
- **Validation:** chỉ đếm metadata; chưa phân loại sâu.

## Ghi chú chưa xếp finding

193 expired sessions chưa revoked: chính sách expiry/revocation và cleanup chưa xác minh. 9 completed attempts thiếu CompletedAt cần đối chiếu semantics. DBCC CHECKDB chưa chạy.
