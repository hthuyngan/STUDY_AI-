# Student V2 — SV01 Architecture & Implementation Plan

- **Repository / integration branch:** `hthuyngan/STUDY_AI-` / `feature/content-manager-v3`
- **Baseline:** `19a9eebfa82fab785ef387ee8e78fb399c86b33f` (Master Prompt)
- **Scope:** Student role only, Toán 12 GDPT 2018 (`sub_math12`). Teacher V2 is approved; SV00 findings are carried forward without re-auditing Teacher, Admin, or Content Manager.
- **Mode:** Read-only source and contract analysis; no source implementation or tests in SV01. No production database was accessed.

## 1. Architecture decision: 11 student functions

| Group | Student V2 function | Canonical view / destination | Existing views represented |
|---|---|---|---|
| HỌC TẬP | Tổng quan | `overview` → `/student/overview` | overview |
| | Học Toán 12 | `learn` → `/student/learn` | learn |
| | Luyện tập | `practice` → `/student/practice` | practice + review (mistake-review tab) |
| | Bài tập và kiểm tra | `assignments` → `/student/assignments` | assignments + assessments (teacher work and self-practice remain distinct tabs/contexts) |
| | Lộ trình và kết quả | `path` → `/student/path` | path + progress (tab/deep-link state) |
| | Gia sư AI | `ai-tutor` → `/student/ai-tutor` | ai-tutor |
| KHÔNG GIAN CỦA TÔI | Khóa học | `courses` → `/student/courses` | courses |
| | Lớp học | `classrooms` → `/student/classrooms` | classrooms |
| TÀI KHOẢN | Gói học tập và ví | `subscription` → `/student/subscription` | subscription + wallet (wallet tab) |
| | Tài khoản | `profile` → `/student/profile` | profile + settings (settings tab) |
| | Hỗ trợ | `support` → `/student/support` | support |

The sidebar presents exactly these 11 functions. Merged functions use tabs or contextual subviews and retain direct links into the matching tab. They must not merge their distinct business data or permissions. Teacher-assigned work/exams remain separate from self-practice; assignment score/feedback and exam results follow the existing submission, grading, and result-publication rules. Subscription and wallet remain views over existing financial operations with no change to pricing, ledger, VietQR, idempotency, refund, or entitlement rules. Account settings remain available under Tài khoản.

The learner experience is Math 12 only. Keep necessary `/subjects/*` deep-link compatibility by resolving to Math 12 learning content; do not expose subject selection or multi-subject UI. Do not infer unrelated subjects from generic curriculum endpoints.

## 2. Route compatibility map

| Existing route/view | Student V2 destination | Compatibility behavior |
|---|---|---|
| `/student/overview` | Tổng quan | Canonical, preserve query where meaningful. |
| `/student/learn`, `/learn`, `/subjects/*` | Học Toán 12 | Keep lesson IDs/deep links; `/subjects/*` resolves to Math 12, without multi-subject UI. |
| `/student/practice`, `/quiz/*` (non-result) | Luyện tập | Preserve active practice session, mode, target and query/session IDs. |
| `/student/review` | Luyện tập → Ôn lỗi sai tab | Legacy route selects mistake-review tab. |
| `/student/assignments` | Bài tập và kiểm tra → Bài tập được giao tab | Keep assignment ID and submission state. |
| `/student/assessments`, `/quiz/*/result` | Bài tập và kiểm tra → Đề kiểm tra / kết quả tab | Preserve assessment/attempt IDs. Distinguish classroom exams, published self-practice and teacher assignments. |
| `/student/path`, `/learning-path` | Lộ trình và kết quả → Lộ trình tab | Preserve step/lesson target. |
| `/student/progress` | Lộ trình và kết quả → Kết quả tab | Preserve relevant filters and history context. |
| `/student/ai-tutor/:conversationId`, `/ai-tutor/*` | Gia sư AI | Keep conversation ID and topic/lesson context. |
| `/student/courses`, `/courses/*` | Khóa học | Keep course ID if detail route is supported; current student API has list only. |
| `/student/classrooms` | Lớp học | Preserve classroom selection where available. |
| `/student/notes`, any notes alias | Học Toán 12 (`/student/learn`) | Redirect; do not render notes UI or silently repurpose note data. |
| `/student/subscription` | Gói học tập và ví → Gói tab | Keep existing purchase/plan deep links if present. |
| `/student/wallet` | Gói học tập và ví → Ví tab | Preserve wallet/transaction context. |
| `/student/profile`, `/profile` | Tài khoản → Hồ sơ tab | Preserve supported profile context. |
| `/student/settings`, `/settings` | Tài khoản → Cài đặt tab | Preserve settings context. |
| `/student/support` | Hỗ trợ | Canonical. |

Implement route aliases centrally in `StudentShell`; parse full path before selecting merged tab. Unknown student paths resolve to overview as current behavior. Browser back/forward must restore canonical view and tab. Keep access checks and existing query IDs intact.

## 3. Component and file disposition

| Current component / source | Plan |
|---|---|
| `StudentShell.tsx`, `StudentWorkspace.tsx` | Keep and update nav to 11 functions; centralize legacy route → canonical function + tab resolution. Keep shell’s Student design tokens and responsive behavior. |
| `StudentOverviewPage.tsx`, `StudentLearnPage.tsx`, `StudentPracticePage.tsx`, `StudentExamWorkspace.tsx`, `StudentLearningProgressPage.tsx`, `StudentAiTutorPage.tsx` | Keep; compose merged workspaces around these pages, preserving current API behavior and session/history state. |
| `StudentSelfServicePages.tsx` | Retain scoped pieces (`Assignments`, `Classrooms`, `Mistakes`, `Support`); remove `Notes`. Avoid a broad file refactor. |
| `StudentCoursesPage.tsx` | Keep and align with Student design system. Current supported scope is published-course list only until a real detail/enrollment contract exists. |
| `StudentWalletPage.tsx`, `StudentSubscriptionPage.tsx` | Keep as tabs in combined function; no financial business-rule changes. |
| `StudentAccountPages.tsx`, `StudentAccountForms.tsx` | Keep profile/settings as tabs; preserve existing account and auth APIs. |
| `StudentLearnPage.tsx` | Remove note button, editor/panel, note state/handler/imports. Preserve lesson content, quick quiz, progress, and tutor entry point. |
| `StudentSelfServicePages.tsx` Notes view, `studentApi.ts` note API/type | Remove Student note UI, imports, calls, DTO type and `getNotes`/`saveNote` wrappers. Search Student imports for no remaining notes API reference. |
| `student.css` | Remove note-only styles after confirming no other consumer. Preserve bookmark, reader, lesson and practice styles. |
| Backend notes controller/service/DI | SV03 assesses and removes notes-only API/service only after section-bookmark behavior is separated and verified. No note CRUD call from Student FE after SV02. See §4. |
| SQL model/migration/data | Keep `user_study_notes` table, entity mapping, migration history and stored records. Never drop/truncate or delete historical notes as part of SV01–SV04. |

## 4. Complete notes-removal plan and dependency boundary

### Student FE

Remove all notes entry points: sidebar item and view type/label, notes listing screen, lesson header button, lesson note editor/panel, create/save state and handlers, `getNotes`/`saveNote` calls, note DTO/type imports, and note-only CSS after consumer search. `StudentShell` redirects `/student/notes` (and any discovered alias) to `/student/learn`. Preserve lesson progress, answer checks, practice, review mistakes, bookmarks, and learning history. Do not place notes inside another function.

### Backend and SQL

Current dedicated API: authenticated `GET/POST /api/v1/me/notes`, `GET/PUT/DELETE /api/v1/me/notes/{id}` in `StudentNotesController`. The shared `StudentNotesService` also implements `UserSectionBookmarks` operations. `StudentProfileController` injects it for section bookmark GET/toggle/remove, in addition to legacy lesson bookmarks provided by `StudentProfileService`. Therefore do **not** delete the service or DI registration as-is. SV03 should extract bookmark operations behind a dedicated bookmark service/interface, keep `/api/v1/me/bookmarks` contract and behavior, then remove notes-only controller/service methods and DI references if the complete repository reference search confirms no other role/module consumers. Preserve bookmark IDs, owner scoping, and old/new bookmark compatibility.

`UserStudyNote`, `DbSet<UserStudyNotes>`, `user_study_notes` mapping, migration history and stored data stay intact. No DROP, truncation, bulk delete, destructive migration, or note-data rewrite. Content deletion guard currently checks both `UserSectionBookmarks` and `UserStudyNotes`; preserve the historical-note reference guard unless an explicitly approved later retention policy changes it. Removing the endpoint may affect external clients beyond Student FE: document the endpoint retirement/deprecation and compatibility window as a backend release decision; SV01 does not claim external consumers are absent.

## 5. Current API contract evidence and explicit gaps

No dedicated Student API contract files were found under `docs/api-contracts/`. The table below records contracts evidenced by controller routes and current FE wrappers; implementation work must verify response DTOs and policy before changing them. This is not a proposal to invent routes.

| Function / flow | Current source contract evidence | Status / gap for SV02–SV04 |
|---|---|---|
| Math 12 content | `GET /api/v1/curriculum/subjects`, subjects/chapters/editions/topics/lessons/videos/questions/materials; published content via `StudentCurriculumController`. | Current FE selects from returned subjects. SV02 must scope display to Math 12 (`sub_math12`) and avoid a multi-subject selector. SV03 confirm server-side published/grade/subject filtering and ID ownership on lesson reads. |
| Lesson progress/history | `GET /api/v1/me/lesson-progress`, item route, `PUT /api/v1/me/lesson-progress/{lessonId}` (also compatibility `/users/{userId}` routes); overview/progress analytics. | Preserve user scoping and read/write authorization; no notes cleanup may affect progress/history. Verify response privacy and cross-user IDOR. |
| Practice / mistake review | `/api/v1/practice/*` sessions, blueprints, published assessments, answer/check/submit/results, mistakes/review; `/api/v1/learner/workspace/mistakes` and resolve; `/api/v1/ai` mastery/path/recommendations. | Existing APIs support self-practice and mistake review. Keep separate from teacher-assigned submissions and retain session/result/history IDs. Verify correct answer visibility and owner scoping. |
| Assignments / classroom exams | `GET /api/v1/assignments`, classroom assignment routes; `/api/v1/assignments/{id}/my-submission`, `POST .../submissions`; `/api/v1/learner/classroom-exams`; `/api/v1/practice/sessions/classrooms/{examId}`; `/api/v1/me/assessment-attempts*` and finalize. Teacher-side grade/publish routes are not re-audited here. | UI can combine navigation while retaining distinct assignment, classroom exam and self-practice contexts. Verify only enrolled classroom assignments are listed, ownership/deadline/submission validation, attempt immutability/snapshot, result hidden until allowed/published, and no answer leakage. Any missing student list/detail/result gate contract is SV03 gap; do not infer it from UI. |
| Path / results | `/api/v1/ai/learning-path`, mastery, analytics overview/report, assessment attempts and practice results. | Preserve progress and historical results. Confirm which analytics fields are authoritative and result visibility policy; avoid presenting generated recommendation as completed work. |
| Courses | `GET /api/v1/student/courses` (learner role) returns published list from `ITeacherCoursesService.ListPublishedAsync`; current FE is read-only list. | **Gap:** no student course detail, actual enrollment/registration state, learner course access, or enrollment action contract evidenced. Keep published list only; SV03 must supply a contract and authorization model before detail/status/enroll UI is built. No invented enrollment/payment behavior. |
| Classrooms | `/api/v1/learner/workspace/classrooms`, `/classrooms/join`; `GET /api/v1/classrooms/{id}` exists under teacher controller. | Learner list/join are evidenced; teacher route is not proof of learner detail authorization. **Gap:** confirm learner classroom detail/activity/material contract and enrolled-member access; otherwise limit UI to existing learner workspace data. |
| AI tutor | `/api/v1/ai/status`, conversations CRUD, messages/chat, lesson context; AI hints/analysis. | FE checks readiness/provider and disables composer for fake/unconfigured state. Keep actual provider and entitlement/quota guards; no mock fallback. Verify conversation ownership, role and entitlement. |
| Wallet / plans | `/api/v1/wallet`, `/wallet/transactions`; `/api/v1/subscriptions/plans`, plan detail, purchases, entitlement, me, wallet purchase (`Idempotency-Key`), plan request. | Existing financial function; presentation may combine only. Preserve ledger, idempotency, VietQR, refund, purchase and entitlement behavior. Never generate synthetic balance/status. |
| Account / support | `/api/v1/me` bootstrap and bookmarks; existing auth/profile FE wrappers; `/api/v1/support/tickets` list/detail/create/reply. | Preserve authenticated ownership, validation, privacy and current auth contract. Settings APIs must be confirmed from existing AuthController; do not design new profile fields without contract. |
| Notes | `/api/v1/me/notes` CRUD and `StudentNotesService`; section and legacy bookmarks share service boundary. | Retire notes UI/API use. Bookmark service must be separated/preserved. Historical note table/data retained; endpoint removal needs external-consumer/deprecation review. |

### Contract gap register (backend-owned)

1. Student course detail, enrollment/registration state and learner access contract: not present in evidence. Backend must specify data shape, authorization, status lifecycle, and whether an enrollment action exists before FE adds it.
2. Learner classroom detail and member-only access: confirm contract and IDOR guarantees; do not treat teacher classroom routes as learner access.
3. Unified student assignment/exam listing and published-result status: current APIs are split. Decide whether FE aggregation of existing APIs suffices; add a backend contract only if it cannot reliably represent visibility/deadlines/status without duplicating business rules.
4. Math 12 scope: confirm server-side curriculum subject/grade filter or document FE selection constraint; published-only filtering must remain server-enforced.
5. Note endpoint retirement and bookmark-service extraction: external client inventory/deprecation decision needed before disabling API. Preserve historical table and content-deletion guard.
6. Student route/API security: verify every ID-based read/write for learner ownership, classroom membership, role, validation and result-publication policy; fix only bounded Student V2 findings. Do not widen Teacher V2 audit.

## 6. Findings register (SV00 carried; SV01 additions)

| ID | Priority | Finding / disposition | Owner / closure evidence |
|---|---|---|---|
| SV-01 | P1 | 17 fragmented sidebar views; merge navigation into the 11 functions above and retain aliases/deep links. | SV02: route table, 11 visible functions, responsive browser evidence. |
| SV-02 | P1 | Teacher assignments, classroom exams and self-practice are split in UI; unify workspace while retaining separate data/permissions and result publication behavior. | SV02 + SV03: submission/attempt/result contract evidence and learner-visible published state. Teacher V2 remains approved and is not re-audited. |
| SV-03 | P1 | Courses page is minimal/read-only; only published-list API exists. | SV02 style/list polish; SV03 contract gap decision. No enrollment/detail behavior before API contract. |
| SV-04 | P2 | Large `StudentSelfServicePages.tsx`, `StudentPracticeService.cs`, `StudentCurriculumService.cs`. | SV02 scoped components only; avoid broad extraction. |
| SV-05 | P2 | Legacy `/subjects/*` adapter could expose old multi-subject affordances. | SV02 keeps aliases to Math 12; browser confirms no multi-subject UI. |
| SV-06 | P3 | Existing scoped ESLint warnings: `StudentLearnPage.tsx`, `StudentPracticePage.tsx`, `StudentWalletPage.tsx`, `studentShared.tsx`. | SV02 fix only if safe and in touched scope; preserve logic/rules. |
| SV-07 | P1 | Notes removal shares backend service with section bookmarks and content deletion guard references historical notes. | SV02 removes FE entry points; SV03 separates/preserves bookmarks and retires notes API safely; keep DB records and guard. |
| SV-08 | P1 | No Student API contract documents found; course enrollment/detail, learner classroom detail, and result publication aggregation need explicit decisions. | SV03 provides bounded contracts or records as unsupported; FE must not invent behavior. |
| — | P0 | No P0 finding evidenced by SV00 or this bounded SV01 review. Security/privacy/IDOR checks remain acceptance gates; absence of a found issue is not a completed security certification. | SV03 test evidence and SV05 bounded review. |

## 7. FE / BE / SQL scope

### SV02 — Codex Cloud, FE only, two batches

Use Student UI/UX skill in **DỰNG LUÔN — JUST BUILD IT — SKIP THE WIREFRAME** mode. Keep current Student design system. Required audit is part of implementation; do not wait for brief/wireframe approval.

- **Batch A:** shell/sidebar/routing and RBAC visibility; overview; Math 12 learning; remove all Student notes UI/API calls and redirect legacy notes route; practice + mistake review tabs; assignments + exams workspace; path + results workspace. Preserve learner workflow boundaries and IDs.
- **Batch B:** courses, classrooms, AI tutor, combined plans/wallet, account profile/settings, support. Consume only evidenced APIs. Courses remain published list until SV03 contract. No backend or SQL edits unless the SV01 prompt explicitly permits a minimal required change; otherwise record the gap for Antigravity.
- Produce Cloud handoff with base/head, changed file and route/API mapping, checks actually run, gaps and QA instructions. Never report PASS without evidence.

### SV03–SV04 — Antigravity, backend/API/SQL and verification

- API security/validation and contract gaps above; only minimal Student V2 backend work.
- Extract section bookmark behavior away from note CRUD before notes service retirement. Keep `/api/v1/me/bookmarks` compatible; preserve owner checks and data behavior.
- If notes-only routes are disabled, document old route response/deprecation behavior and external-client impact. Keep `user_study_notes` schema, entity, migration history and rows; no destructive migration.
- Do not change active financial behavior. Any SQL tests use only `StudyAIDb_Clean_{GUID}` and DatabaseSafetyGuard; never connect test/write workflows to `StudyAIDb`.
- Evidence bundle: executable scripts/commands, commit, timestamp, exit codes, stdout/stderr, TRX summary, sanitized JSON and browser screenshots. Credentials via environment, never hardcoded/logged. Browser QA at 375/768/1440. Tests are outside SV01 and are not run here.

### SV05 — Codex Local, final review

Independent review of SV03–SV04 bounded diff and evidence; verify findings closure without repeating Admin/Content Manager/Teacher audits or rerunning valid PASS checks. Only review unresolved findings; record result in review/acceptance artifacts.

## 8. Test matrix and acceptance gates (SV03–SV05)

| Area | Required verification | Acceptance condition |
|---|---|---|
| Sidebar / routes | 375/768/1440, exactly 11 functions, each legacy alias, deep links, query IDs, back/forward and keyboard navigation. | Correct canonical function/tab; no broken legacy route or multi-subject UI. |
| Notes removal | Student navigation, lesson reader, component/API reference scan, network requests, `/student/notes` redirect, stored history on isolated test DB. | No notes UI, note FE call or notes API request; notes URL redirects to learning; no data deletion; bookmark behavior remains. |
| Curriculum / progress | Published Math 12 content, lesson detail, mark/read/update progress, reload and cross-user access attempts. | Only authorized published Math 12 content; progress/history persists; no IDOR. |
| Practice / review | Create/resume/submit self-practice; result and mistakes/review, empty/error states. | Session/result/mistake ownership correct, answer exposure follows contract, history remains. |
| Assignments / exams | Teacher-issued assignment list/detail/draft/submit; classroom exam start/finalize; teacher grade/result publication workflow; learner view before/after publication. | Correct enrollment/deadline/validation; no cross-user data; unpublished scores/answers hidden; actual score shown after release. Do not re-audit Teacher features. |
| Path / results | Path steps, mastery/history/result details, deep links to learn/practice. | Data from real APIs, completion state honest and persisted. |
| Courses / classrooms | Published course list; detail/enrollment only if contract is added; learner classroom list/join/detail authorized. | No fabricated registration; only real state; member-only access. |
| AI tutor | readiness/provider state, entitlement/quota, conversation ownership, configured/unconfigured/fake mode. | No simulated success; no secret or student PII in logs/artifacts. |
| Wallet / subscription | Isolated DB flow checks for wallet summary/ledger, plan/entitlement, idempotent purchase/request and VietQR/refund only as contract supports. No real transfer/bank call. | Existing balances and financial rules unchanged; no fake balance/entitlement. |
| Account / support | Profile/settings load/save, ticket list/detail/create/reply, cross-user access. | Validation and privacy enforced; no unintended personal data exposure. |
| Security / data | Learner A/B IDOR, role restrictions, published content, input validation, SQL guard, isolated DB, no production credentials. | `StudyAIDb_Clean_{GUID}` only for test writes; fail closed; evidence sanitized. |
| Build / QA | FE typecheck/lint/build for FE changes, backend build/unit/integration/E2E as applicable, browser console/network at 375/768/1440. | Record each exit code and artifacts; distinguish PASS/FAIL/NOT RUN. |

## 9. Sequencing and handoff

1. **SV01 complete:** architecture/contracts/findings/test plan in this file and `STUDENT_V2_STATUS.md`; commit and push docs to `feature/content-manager-v3` for Cloud handoff.
2. **SV02 Batch A:** route foundation and core learning/assessment flows, notes removal in FE, checkpoint/handoff.
3. **SV02 Batch B:** remaining six workspace functions; record unsupported backend contract gaps; checkpoint/handoff.
4. **SV03–SV04:** Antigravity handles only listed backend/API/SQL gaps, bookmark extraction/notes API disposition, isolated tests and browser QA with required evidence.
5. **SV05:** Codex Local final bounded review; close only remaining findings and produce acceptance artifacts.

SV01 does not authorize a new branch/worktree, source edits, tests, production migration, financial-rule change, broader role audit, or feature expansion. No mock fallback. No main merge.
