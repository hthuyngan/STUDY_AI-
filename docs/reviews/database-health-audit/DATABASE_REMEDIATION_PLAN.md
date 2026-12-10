# Remediation plan (đề xuất, chưa thực hiện)

1. **DB03 (P1):** content owner rà soát 233 mapping trong 34 assessments; phân loại câu hợp lệ để publish hoặc thay mapping bằng câu đã duyệt. Chạy readiness preview trước khi publish. Không bulk publish mù.
2. **DB05 (P2):** xác nhận score scale/bonus với nghiệp vụ, phân tích tổng hợp cohort và source scoring; chuẩn bị correction audit trail chỉ khi được phê duyệt.
3. **DB09 (P3):** xác minh Student API filtering cho content subject E2E và truy nguồn 5 backup tables; kiểm tra dependencies/retention, giữ nguyên cho đến khi có hướng xử lý được duyệt.
4. **Integrity:** thực hiện `DBCC CHECKDB` trong cửa sổ bảo trì hoặc trên bản restore cô lập, sau khi đánh giá dung lượng và tải.

Không bước nào đã được thực hiện trong audit này. Không chạy test/migration/seed trên `StudyAIDb`.

