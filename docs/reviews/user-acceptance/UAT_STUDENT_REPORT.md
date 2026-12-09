# UAT Student Report (HS01–HS05)

- **Accounts Tested**: All 5 Students (`nguyenvanminh.hs01`, `tranthilinh.hs02`, `lehoangnam.hs03`, `phamthaochi.hs04`, `vuducanh.hs05`)
- **Result**: **44/44 PASS**, `ConsoleErrors=0`, `PageErrors=0`, `Http5xx=0` (after `StudentSectionBookmarksService.cs` fix)

## Per-Student Activity Summary

| Student | Profile | Lessons Completed | Bookmarks | Practice | Submissions (Graded) | Exam Attempts | Wallet / Plan |
|---|---|---:|---:|---:|---:|---:|---|
| **HS01** Nguyễn Văn Minh | Mới bắt đầu | 0 | 1 | 1 | 3 (3) | 2 | 0đ / Free |
| **HS02** Trần Thị Linh | Trung bình | 2 | 2 | 1 | 6 (6) | 4 | 101.000đ / `Gói Pro Toán 12` |
| **HS03** Lê Hoàng Nam | Khá | 3 | 2 | 2 | 6 (6) | 5 | 51.000đ / `Gói Luyện Thi THPT` |
| **HS04** Phạm Thảo Chi | Giỏi | 5 | 3 | 3 | 9 (9) | 5 | 151.000đ / `Gói Luyện Thi THPT` |
| **HS05** Vũ Đức Anh | Cần hỗ trợ | 1 | 1 | 1 | 6 (6) | 4 | 0đ / Free |

## Key Functional & UX Verifications
- **Learn Toán 12**: KaTeX rendered (`5–17` nodes per lesson), `Lưu bài` & `Hoàn thành bài` persisted across `page.reload()` ([uat_student_learn.png](evidence/screenshots/uat_student_learn.png)).
- **Practice & Progress**: Completed differentiated practice sessions; progress & mastery updated ([uat_student_practice.png](evidence/screenshots/uat_student_practice.png), [uat_student_progress.png](evidence/screenshots/uat_student_progress.png)).
- **Assignments & Exams**: 30/30 submissions graded; 20/20 classroom exam attempts completed; verified `Kết quả chưa công bố` hidden before teacher publication and `Điểm` shown after publication ([uat_student_exams.png](evidence/screenshots/uat_student_exams.png)).
- **AI Tutor**: Multi-turn contextual Q&A with LaTeX responses via safe loopback mock ([uat_student_ai_tutor.png](evidence/screenshots/uat_student_ai_tutor.png)).
- **Wallet & Subscriptions**: Verified insufficient balance block (`HTTP 409` on HS03), idempotency double-charge protection on HS04 (`151,000đ`), and VietQR top-up + plan activation ([uat_student_subscription.png](evidence/screenshots/uat_student_subscription.png)).
- **Support & Account**: All 5 students submitted tickets and read Admin replies ([uat_student_support.png](evidence/screenshots/uat_student_support.png)); HS04 tested password change & re-login; `/student/notes` redirected away; `/admin` blocked; `768x1024` & `375x812` had `overflow=0px` ([uat_student_mobile_375.png](evidence/screenshots/uat_student_mobile_375.png)).
