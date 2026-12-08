# Teacher V2 — Round 2 Implementation & Verification Report (A2: T06–T08 Unified)

- **Branch**: `feature/content-manager-v3`
- **Cloud Handoff Base**: `2e1ea9e0de1b0819b7c93bb54a9016e6b0b531d3`
- **Master Prompt**: `docs/prompts/TEACHER_V2_MASTER_PROMPT.md`
- **Scope**: A2.3 Integration, R1 backlog verification, isolated SQL/API E2E, RBAC/IDOR, and Browser QA for unified T06–T08 (`Bài tập và kiểm tra`).

## 1. R1 Backlog Verification
- **R1-CX-02 (`LessonContentBlockValidationTests.cs` stub)**: `CreateDraftRevisionFromPublishedAsync` was already present on `StubLessonCompositionService` at `2e1ea9e0`. Verified compilation and execution: `dotnet test backend/tests/StudyAI.UnitTests --filter "FullyQualifiedName~LessonContentBlockValidationTests|FullyQualifiedName~Teacher"` -> **49/49 PASS**.
- **R1-CX-01 (Student removal & history preservation)**: Verified on isolated `StudyAIDb_Clean_{GUID}` that removing an enrolled student (`DELETE /api/v1/classrooms/{id}/students/{studentId}`) removes active membership (`activeStudents=0`) while preserving submitted/graded assignment history (`preservedSubmissions=1`) and recording an audit event in `StaffAuditLog`.

## 2. A2.3 Backend & Business Logic Audit
- **Unified Workspace (`Bài tập và kiểm tra`)**: `TeacherAssessmentWorkspace.tsx` renders 3 tabs (`Bài đã giao`, `Bài nộp`, `Kết quả`) backed by `TeacherAssignmentsPage`, `TeacherGradingPage`, and `TeacherExamResultsPage`. Legacy routes (`/teacher/assignments`, `/teacher/grading`, `/teacher/question-bank`) resolve cleanly to the unified workspace.
- **Exam Creation & Snapshot**: `TeacherWorkspaceService.CreateExamAsync` requires `SourceAssessmentId` pointing to a published, eligible `ContentAssessment` from Content Manager. The current schema (`TeacherExam`) does not have a join table/contract for assembling a new exam from individual Question Bank rows; per Master Prompt constraints (no unapproved schema migration / no fabricated contract), exam creation remains bound to published `ContentAssessment` sources, preserving published system content and attempt snapshots.

## 3. Verification Evidence (Isolated `StudyAIDb_Clean_{GUID}`)
- **Backend Unit Tests**: `dotnet test backend/tests/StudyAI.UnitTests --filter "FullyQualifiedName~LessonContentBlockValidationTests|FullyQualifiedName~Teacher" --no-restore` -> **49/49 PASS** (`Failed: 0, Skipped: 0`).
- **Backend SQL Integration Tests**: `dotnet test backend/tests/StudyAI.IntegrationTests --filter "FullyQualifiedName~ClassroomAssignmentIntegrationTests|FullyQualifiedName~Math12TeacherWorkspaceTests" --no-restore --logger "trx;LogFileName=teacher-a2-targeted.trx"` -> **16/16 PASS** (`Failed: 0, Skipped: 0`).
- **E2E API + RBAC/IDOR (`http://127.0.0.1:8000`, `Testing` on `StudyAIDb_Clean_8f41014e3d46421faf4219ad9ed3afcc`)**:
  - Teacher A creates classroom + enrolls learner -> creates assignment -> learner submits -> Teacher A grades (`8.5`, `graded`) -> learner views own grade (`8.5`, `Lam tot`).
  - Teacher B IDOR (`GET submissions`, `POST grade`) -> `403 Forbidden`.
  - Student removal preserves submission/grade history (`activeStudents=0, preservedSubmissions=1`).
- **Playwright Browser QA (`http://127.0.0.1:5173`, `Testing` DB)**:
  - **Final Scoped Run (`a2_browser_qa.mjs`)**: `node ".../scratch/a2_browser_qa.mjs"` -> **Command exited with code 0**, **15/15 PASS** (unified sidebar `Bài tập và kiểm tra`, 3 tabs `Bài đã giao`/`Bài nộp`/`Kết quả`, exam row `Kiem tra 15p Ham so`, `Kiểm tra mới` modal, legacy routes `/teacher/assignments`, `/teacher/grading`, `/teacher/question-bank`, responsive `1440x900`/`768x1024`/`375x812` with 0 horizontal overflow, 0 unexpected console errors, 0 HTTP 5xx).
  - **Reconciliation of earlier exit-code-1 runs (R2-CX-02)**: Earlier exploratory runs exited 1 due to script selector/assertion issues only, not app defects: (1) ESM `playwright` import path, (2) `.cm-modal input[type="text"]` selector mismatch, (3) modal button text mismatch, (4) `Escape` key not closing `TeacherAssignmentsPage` modal before clicking tab, and (5) `14/15` run failing solely because the script's `consoleErrors` check flagged the browser's expected initial unauthenticated `401` on `/api/v1/auth/refresh`.

## 4. R2-CX-01 Closure — Exam Lifecycle E2E (`StudyAIDb_Clean_f528a927668d48f199ce39ec493c5b0d`, `Testing`)
- Seeded published eligible Math12 assessment `asmt-math12-qa` + question `q-math12-qa-1` (`sub_math12`, grade `12`) in isolated `StudyAIDb_Clean_f528a927668d48f199ce39ec493c5b0d`.
- `GET /api/v1/teacher/workspace/assessment-sources` -> `1` eligible source (`asmt-math12-qa`).
- Teacher A created classroom + enrolled `learner@studyai.internal`, created exam `texam-a0bba6e67c0a479c8bae3fa1e56455cb` (`Kiem tra 15p Ham so`, `15` min), and published it (`PATCH /api/v1/teacher/workspace/exams/{id}/status` -> `status=published`, `linkedAssignmentId=assign-texam-a0bba6e67c0a479c8bae3fa1e56455cb`, `publishResults=False`).
- Student listed `GET /api/v1/learner/classroom-exams` -> saw `Kiem tra 15p Ham so` (`publishResults=False`), started attempt `POST /api/v1/me/assessment-attempts` (`att_011cb5575a6748f8bc6d639ae46c8676`), and finalized `POST /api/v1/me/assessment-attempts/{id}/finalize` with `{"answers":{"q-math12-qa-1":["B"]}}`.
- Before publication: `GET /api/v1/learner/classroom-exams` showed `publishResults=False` and `score` hidden.
- Teacher A published results (`PATCH /api/v1/teacher/workspace/exams/{id}/status` with `{"status":"published","publishResults":true}`) -> `publishResults=True`.
- After publication: `GET /api/v1/learner/classroom-exams` showed `publishResults=True`.
- Cross-role IDOR/RBAC: Teacher B `GET .../results` -> `403`, Teacher B `PATCH .../status` -> `403`, Student `GET .../results` -> `403`.
