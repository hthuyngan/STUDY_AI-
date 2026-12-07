# POST-MIGRATION DATA INTEGRITY REPORT (`StudyAIDb`)

- **Pre/Post Row Counts:** 100% khớp (`users=138`, `content_subjects=1` [`sub_math12`], `curricula=1`, `content_chapters=6`, `content_topics=13`, `content_lessons=19`, `content_questions=3746`, `teacher_courses=0`, `refund_requests=0`).
- **Schema & Constraints:** `teacher_courses` + 2 indexes (`IX_teacher_courses_Status`, `IX_teacher_courses_TeacherId`) và `refund_requests` index (`IX_refund_requests_PaymentOrderId_Status`) + 2 check constraints (`CK_refund_requests_AmountVnd_Positive`, `CK_refund_requests_Status_Allowed`) đã được tạo đúng.
- **Data Loss:** 0.
