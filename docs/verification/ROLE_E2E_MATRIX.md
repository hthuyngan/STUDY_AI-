# Role E2E Matrix (LOCAL08)

Date: 2026-12-05 (UTC+7)
Branch: `feature/aitutor-payment-wallet-vietqr`

| Role | Implemented Shell & Routes | API RBAC / Ownership Coverage | Browser Interactive E2E |
|---|---|---|---|
| **Learner** | Dashboard, Curriculum, Lesson, Exercises, Exams, AI Tutor, Wallet, VietQR Top-Up, Subscriptions, Account | Verified in `PaymentsControllerTests` & `StudyAI.IntegrationTests` | Pending full interactive script |
| **Teacher** | Dashboard, Classrooms, Students, Assignments, Grading, Teacher Workspace (Finance N/A) | Verified in `StudyAI.IntegrationTests` (2 non-SQL failures open) | Pending full interactive script |
| **Content Manager** | Dashboard, Curriculum, Lessons, Question Bank, Exams, Review/Publish | Direct publish bypass fixed (`ROLE01`); `ContentQuestionReviewTests` PASS | Pending full interactive script |
| **Admin** | Dashboard, Users, RBAC, Subscriptions, AI Providers, Financial Ops, Audit, System Health | `[Authorize(Roles = "admin")]` verified in `PaymentsControllerTests` | Pending full interactive script |
