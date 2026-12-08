# Student V2 — API Contracts Summary

| Domain | Endpoint(s) | Auth / Role | Notes |
|---|---|---|---|
| Math 12 Curriculum | `GET /api/v1/curriculum/subjects?grade=12`, lesson/block/question endpoints | `learner` | Scoped to `sub_math12` and `published` content |
| Section Bookmarks | `GET/POST /api/v1/me/bookmarks`, `DELETE /api/v1/me/bookmarks/{itemId}` | Authenticated | Backed by `IStudentSectionBookmarksService` (decoupled from `IStudentNotesService`) |
| Legacy Notes (Compat) | `GET/POST/PUT/DELETE /api/v1/me/notes*` | Authenticated | Retained for compatibility & `user_study_notes` history; 0 calls from Student FE |
| Courses | `GET /api/v1/student/courses`, `GET /api/v1/student/courses/{id}` | `learner` | Returns `approved` teacher courses only (`404` if not approved) |
| Classrooms | `GET/POST /api/v1/learner/workspace/classrooms*` | `learner` | Learner-scoped list/join; no Teacher API usage |
| Assignments & Exams | `GET/POST /api/v1/assignments*`, `GET /api/v1/learner/classroom-exams`, `POST /api/v1/me/assessment-attempts*` | `learner` | `publishResults` gates exam score/result visibility |
| Practice & Path | `/api/v1/practice/*`, `/api/v1/ai/knowledge-profile`, `/api/v1/ai/learning-path` | `learner` | Subject-scoped to `sub_math12` |
| AI Tutor | `GET /api/v1/ai/status`, `/api/v1/ai/conversations*` | `learner` | Blocks chat when provider is `fake` or `unconfigured` |
| Wallet & Subscriptions | `/api/v1/wallet*`, `/api/v1/subscriptions/*` | `learner` | Preserves existing financial/ledger/idempotency rules |
| Account & Support | `/api/v1/me/*`, `/api/v1/support/tickets*` | Authenticated | Owner-scoped profile, settings, and tickets |
