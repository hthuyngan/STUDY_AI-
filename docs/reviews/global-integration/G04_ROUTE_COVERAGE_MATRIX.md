# G04 Route Coverage Matrix

All routes verified in headless Chromium at `1440x900` against `StudyAIDb_Clean_65b0aa3a62b54df7bf221ce28a16f54a` (`g04_routes_responsive.json`).

## Shared Auth & Navigation (G04.01)
| Check | Status | Notes |
|---|---|---|
| Invalid login error state | **Browser Smoke PASS** | Displays `Email hoặc mật khẩu chưa đúng.` |
| Forgot password handling | **Browser Smoke PASS** | No fake self-service reset token form |
| Student registration & redirect | **Browser Smoke PASS** | `/register` creates learner and redirects to `/student/overview` |
| Protected route `/admin` as Learner | **Browser Smoke PASS** | Redirects to `/student/overview` |
| Browser Back / Forward | **Browser Smoke PASS** | `/student/learn` <-> `/student/practice` |
| Account menu & Logout | **Browser Smoke PASS** | Returns to login screen |

## Admin Routes (G04.02 — 10/10 PASS)
`/admin`, `/admin?view=statistics`, `/admin?view=users`, `/admin?view=subscriptions`, `/admin?view=finance`, `/admin?view=courses`, `/admin?view=ai`, `/admin?view=support`, `/admin?view=audit`, `/admin?view=settings` — all **Browser Smoke PASS**.

## Content Manager Routes (G04.03 — 7/7 PASS)
`/content/overview`, `/content/learning-materials`, `/content/questions`, `/content/assessments`, `/content/import-review`, `/content/knowledge-sources`, `/content/support` — all **Browser Smoke PASS**.

## Teacher Routes (G04.04 — 10/10 PASS)
`/teacher/overview`, `/teacher/schedule`, `/teacher/classrooms`, `/teacher/courses`, `/teacher/materials`, `/teacher/assessment`, `/teacher/analytics`, `/teacher/ai-assistant`, `/teacher/support`, `/teacher/profile` — all **Browser Smoke PASS**.

## Student Routes (G04.05 — 11/11 Sidebar + Notes Removal PASS)
1. `/student/overview` (Tổng quan) — **PASS**
2. `/student/learn?lessonId=...` (Học Toán 12 + KaTeX) — **PASS**
3. `/student/practice` (Luyện tập) — **PASS**
4. `/student/assignments` (Bài tập và kiểm tra) — **PASS**
5. `/student/progress` (Lộ trình và kết quả) — **PASS**
6. `/student/ai-tutor` (Gia sư AI) — **PASS**
7. `/student/courses` (Khóa học) — **PASS**
8. `/student/classrooms` (Lớp học) — **PASS**
9. `/student/subscription` (Gói học tập và ví) — **PASS**
10. `/student/profile` (Tài khoản) — **PASS**
11. `/student/support` (Hỗ trợ) — **PASS**
- `/student/notes` redirect & Notes removal check — **PASS** (redirects to `/student/learn`, `0` `/api/.../notes` requests).
