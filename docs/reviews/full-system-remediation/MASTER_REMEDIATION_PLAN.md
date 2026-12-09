# Kế hoạch remediation toàn hệ thống

## Trạng thái

AUDIT INCOMPLETE — regression and clone integrity checks complete; browser role workflows and historical data review remain open. Baseline Git xác nhận ở `5be6909b848d7d9aa0bba7837b1bca8f5933910e`, nhánh `feature/content-manager-v3`. Working tree có sẵn nhiều thay đổi người dùng; tuyệt đối giữ nguyên và chỉ chỉnh đúng file cần thiết.

## Thứ tự theo phụ thuộc và rủi ro

1. **P0/P1 bảo vệ dữ liệu và quyền truy cập:** sửa đường tự động làm sai điểm; rà soát ownership, authorization, assessment access, financial side effects.
2. **P1 nghiệp vụ assessment:** xác minh published assessment, eligibility hiện hành và snapshots; không publish/xóa hàng loạt.
3. **P1/P2 tính điểm và tiến độ:** xác định đơn vị điểm và nguồn dữ liệu gốc; chỉ tái tính nếu khôi phục chính xác được, nếu không gắn manual review.
4. **Integrity DB:** COPY_ONLY backup, VERIFYONLY, restore `StudyAIDb_Clean_{GUID}`, DBCC CHECKDB/CHECKCONSTRAINTS và audit quan hệ/schema trên bản cô lập.
5. **Role workflows:** Admin, Content Manager, Teacher, Student; xác minh các luồng liên vai trò từ dữ liệu trước/sau.
6. **Financial và AI:** read-only reconciliation, authorization/context/quota; không ghi giao dịch bù hoặc đổi provider/key.
7. **Regression/browser:** chỉ dùng DB cô lập, chạy checks có liên quan; Chromium 1440/768/375 và bốn role nếu môi trường/session cho phép.
8. **Final audit, commit/push/deploy:** chỉ sau khi các gate an toàn đạt; không force push, không đổi nhánh, không tiếp tục G06 packaging.

## Findings đã xác minh

- **R01 P1 — Admin consistency repair clamp/inference:** `LearningDataConsistencyService` từng clamp `ScoreRaw`/`MasteryScore`, suy diễn số lần thử và thời điểm hoàn thành. Đã sửa source để không tự sửa dữ liệu mơ hồ; dry-run trả `MANUAL_REVIEW`, thao tác ghi trả `MANUAL_REVIEW_REQUIRED` và không lưu thay đổi. Test unit hồi quy đã cập nhật; đã PASS trong targeted unit regression.
- **R02 P1 — Published assessment tham chiếu câu hỏi chưa eligible:** báo cáo read-only ghi nhận 34 assessment và 233 liên kết draft; source luồng bắt đầu assessment xác thực status hiện hành. Cần xác minh snapshot completeness, đúng ID/tình trạng hiện tại và tác động runtime trước khi quyết định sửa.
- **R03 P2 — 21 attempt có `ScoreRaw > ScoreMax`:** aggregate read-only trước đó ghi nhận; nguyên nhân/đơn vị điểm và khả năng tái tính chưa được chứng minh. Không clamp; giữ manual review đến khi đối chiếu response và rubric.
- **R04 P2 — attempt completed thiếu `CompletedAt`:** 9 hàng trong audit trước; semantics chưa xác minh.
- **R05 P3 — catalog legacy/E2E/backup:** giữ nguyên đến khi truy dependency và phạm vi hiển thị.
- **R06 P2 — refresh session expired chưa revoked:** 193 hàng theo audit trước; cần phân biệt expiry enforcement với retention cleanup.
- **R07 P1/P2 — DB physical integrity:** DBCC CHECKDB and CHECKCONSTRAINTS PASS trên restore cô lập (evidence lưu trong evidence/).

## Gate bắt buộc

Không chạy automated tests, fixtures, Playwright, migrations, seed hoặc destructive commands trên `StudyAIDb`. Trước production data change phải có bản backup COPY_ONLY đã VERIFYONLY, restore Clean GUID, dry-run/rehearsal/idempotency/rollback và baseline khớp. Không dùng `REPAIR_ALLOW_DATA_LOSS`. Không commit dữ liệu nhạy cảm hoặc artifact backup.
