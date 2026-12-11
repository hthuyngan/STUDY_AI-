# PERF04 — BROWSER QA REPORT (4 ROLES)

- **Environment:** Vite (`http://127.0.0.1:4173/`, proxying `/api` same-origin) → Release `StudyAI.Api` (`http://127.0.0.1:5299`, `ASPNETCORE_ENVIRONMENT=Testing`, isolated `StudyAIDb_Clean_02268602d6d24d6b8b0047555de25390`).
- **Browser:** Headless Chromium (`chromium-1254`) via `playwright-core@1.66.0`.
- **Raw Evidence:** [browser_qa_results.json](file:///E:/AI_tutor/artifacts/performance/browser_qa_results.json) (sanitized, zero passwords/tokens).

## Results by Role

| Role | Dashboard Title | Flows Tested | Authenticated HTTP >=400 Errors | Uncaught Page Errors | Desktop 1440 / Tablet 768 / Mobile 390 Overflow | Status |
|---|---|---|---|---|---|---|
| **Admin** (`bench_admin@studyai.local`) | `Trung tâm quản trị` | Dashboard, Users, Teachers/Stats, Finance, Audit Logs | **0** (only pre-login `/api/v1/auth/refresh` 401) | **0** | `false / false / false` | **PASS** |
| **Content** (`bench_content@studyai.local`) | `Tổng quan nội dung` | Dashboard, Question Bank (`page=1&pageSize=20`), Assessments (`lesson_assessment` & `exam_template` tabs + page 2 click) | **0** (only pre-login `/api/v1/auth/refresh` 401) | **0** | `false / false / false` | **PASS** |
| **Teacher** (`bench_teacher@studyai.local`) | `Tổng quan giảng dạy` | Dashboard, Classrooms, Assignments & Exams (`/api/v1/assignments?page=1&pageSize=20&status=non-archived`, `/api/v1/teacher/workspace/exams?page=1&pageSize=20`), Exam tab | **0** (only pre-login `/api/v1/auth/refresh` 401) | **0** | `false / false / false` | **PASS** |
| **Student** (`bench_learner@studyai.local`) | `Chào Learner` | Dashboard, Curriculum (`subjects?grade=12`), Assignments (`assignments?page=1&pageSize=20`) | **0** (only pre-login `/api/v1/auth/refresh` 401) | **0** | `false / false / false` | **PASS** |

## Network Trace Highlights
- **Content Assessments:** `/api/v1/content/assessments?assessmentPurpose=lesson_assessment&page=1&pageSize=20` (`200`, `3,350 bytes`), `/api/v1/content/assessments?assessmentPurpose=exam_template&page=1&pageSize=20` (`200`, `12,922 bytes`), page 2 (`200`, `9,531 bytes`).
- **Teacher Assignments & Exams:** `/api/v1/assignments?page=1&pageSize=20&status=non-archived` (`200`), `/api/v1/teacher/workspace/exams?page=1&pageSize=20` (`200`), `/api/v1/teacher/workspace/assessment-sources` (`200`, called once).
- **Student Assignments:** `/api/v1/assignments?page=1&pageSize=20` (`200`).
