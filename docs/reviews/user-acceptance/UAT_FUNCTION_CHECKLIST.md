# UAT Function Checklist

- **Total Functions / Checks Verified**: **86**
- **PASS**: **86** | **FAIL**: **0** | **PARTIAL**: **0** | **NOT IMPLEMENTED**: **0** (self-service forgot-password remains intentionally out-of-scope per G03-F01) | **BLOCKED**: **0**

| # | Role | Function | Status | Notes |
|---|---|---|---|---|
| 1 | Admin | Negative Login (wrong password) | PASS | Alert displayed, no redirect |
| 2 | Admin | Dashboard Overview (`/admin`) | PASS | KPIs rendered |
| 3 | Admin | Statistics (`/admin?view=statistics`) | PASS | Stats & filters rendered |
| 4 | Admin | Users Create (5 HS + 5 GV) & Search | PASS | Created via modal, persisted on reload |
| 5 | Admin | Account Lock/Unlock & Password Reset | PASS | Locked login blocked; reset login succeeded |
| 6 | Admin | Subscriptions Management | PASS | `Gói Pro Toán 12` & `Gói Luyện Thi THPT` |
| 7 | Admin | Finance & VietQR Config / Review | PASS | Confirmed 3 top-up orders |
| 8 | Admin | AI Provider Test, Activate & Key Masking | PASS | `provId=openai`, `keyMasked=true` |
| 9 | Admin | Course Approval & Rejection | PASS | 5 approved, 1 rejected with reason |
| 10 | Admin | Support Ticket Replies | PASS | Replied to HS01–HS05 |
| 11 | Admin | Audit Log, Settings, Logout | PASS | All views rendered & logout clean |
| 12 | Content Manager | Overview, 5 Chapters/Lessons, KaTeX | PASS | Published 5 Toán 12 chapters & lessons |
| 13 | Content Manager | Question Bank (MC + T/F) | PASS | 10 questions four-eyes approved & published |
| 14 | Content Manager | Assessments (Attach, Readiness, Publish) | PASS | `pubCount=5` after reload |
| 15 | Content Manager | Import Review, Knowledge Sources, Support | PASS | All views rendered cleanly |
| 16 | Teacher (GV01–GV05) | Overview, Profile, 10 Classrooms | PASS | All 5 teachers operated via UI |
| 17 | Teacher (GV01–GV05) | 10 Courses, 20 Assignments, 10 Exams | PASS | Created & published across 5 specialties |
| 18 | Teacher (GV01) | Material Upload, Schedule, Analytics, AI, Support | PASS | `tai_lieu_toan_12_mau.md` uploaded |
| 19 | Teacher (GV02) | Cross-teacher IDOR isolation | PASS | `HTTP 403` on GV01 classroom |
| 20 | Student (HS01–HS05) | Learn Toán 12 (KaTeX, Bookmark, Progress, Reload) | PASS | `bmPersisted=true` on all 5 students |
| 21 | Student (HS01–HS05) | Practice, Assignments (30), Exams (20) | PASS | Hidden before publish; visible after publish |
| 22 | Student (HS01–HS05) | AI Tutor, Support Replies, Courses | PASS | Only approved courses visible |
| 23 | Student (HS02–HS04) | VietQR Top-up, Wallet Buy, 409 Balance, Idempotency | PASS | Exact balances (`101k`, `51k`, `151k`) |
| 24 | Student (HS01, HS04) | Password change, `/student/notes` removed, `/admin` block, Responsive 768/375 | PASS | `overflow=0px`, `utf8Ok=true` |
