# PRODUCTION MIGRATION AUDIT — StudyAIDb

- **Branch:** `feature/content-manager-v3` (`6ab03fc6`)
- **StudyAIDb Current Migrations:** 30 rows (latest: `20261205100000_AddRefundRequestsFoundation`).
- **Pending Migrations (2):**
  1. `20261206155921_AddTeacherCoursesApproval`: Tạo bảng `teacher_courses` + 2 indexes (`IX_teacher_courses_Status`, `IX_teacher_courses_TeacherId`). Additive, không đụng dữ liệu cũ. Rollback: `DROP TABLE [teacher_courses]`.
  2. `20261207023012_RM00_RefundTableConstraints`: Tạo index `IX_refund_requests_PaymentOrderId_Status` và 2 check constraints (`CK_refund_requests_AmountVnd_Positive`, `CK_refund_requests_Status_Allowed`) trên `refund_requests`. Additive. Rollback: drop index & constraints.
- **EF Pending Model Changes:** `No changes have been made to the model since the last migration.`
