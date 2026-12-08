# Student V2 — SV02 Cloud Handoff

## Scope and result

- Repository: `hthuyngan/STUDY_AI-`
- Integration branch: `feature/content-manager-v3`
- Implementation base: `6fee4709ed64974924aab2018a78472f4db86709`
- Stage: SV02 frontend implementation, Batch A and Batch B complete.
- Frontend only. No backend, SQL, migration, database, or production data changes.
- The Student UI/UX repository skill audit was completed in Just Build It mode. Existing Student sage/ivory design, tokens, `cm-*` controls, Be Vietnam Pro font, and Lucide icons were kept. No wireframe or design approval was requested.

## Implementation summary

- Student sidebar now has exactly 11 entries across HỌC TẬP, KHÔNG GIAN CỦA TÔI, and TÀI KHOẢN.
- Merged workspaces preserve the old views as aliases and select tabs through URL query state: practice/review; assignments/assessments; path/results; subscription/wallet; profile/settings.
- Lesson and practice session IDs are carried in the URL; supported route aliases restore the canonical workspace/tab. Back/forward listens to `popstate`. `/student/notes` and `/notes` replace the current history entry with `/student/learn`.
- Curriculum subject loading is constrained to `sub_math12` (`id` or `code`). The learning interface no longer offers multi-subject selection and keeps chapters, lessons, content blocks, KaTeX, videos, resources, quiz checks, and tutor entry.
- Dashboard metrics now read the server’s Math 12 `subjectProgress` item; recent activity reads the Math 12 knowledge profile. The dashboard-wide aggregate is not presented as Math 12 progress because its backend aggregation spans subjects and attempts.
- Student notes list/editor/button, notes view, note DTO, and FE notes API wrappers are removed. Section/bookmark behavior, lesson content “Lưu ý”, note history data, database schema, and migrations were left untouched. A source scan found no remaining Student FE call to `/me/notes`.
- Practice and mistake review, teacher assignments and exams/self-practice, and path/results keep their distinct existing APIs and data. Classroom exam history hides score and result navigation until the learner exam API reports `publishResults`.
- Courses use the learner published-course list API in the Student visual system. No enrollment, payment, or unavailable detail state was invented.
- AI conversation history/context and the existing provider readiness/fake-provider guard remain in place. Classroom join/list, subscription/wallet, account/settings, and support continue using existing learner APIs and business behavior.
- Responsive CSS uses the existing Student breakpoints; tab rows scroll horizontally on narrow screens and course cards collapse to available width. Browser visual verification remains pending.

## Routes and merged tabs

| Legacy/canonical route | Destination |
|---|---|
| `/student/overview` | Tổng quan |
| `/student/learn`, `/learn`, `/subjects/*` | Học Toán 12; `lessonId` query retained |
| `/student/practice`, `/quiz/*` | Luyện tập; session ID retained |
| `/student/review` | Luyện tập → Ôn lỗi sai |
| `/student/assignments`, `/student/assignments/:id` | Bài tập và kiểm tra → Bài tập được giao; selected assignment ID retained |
| `/student/assessments`, `/student/assessments/:id`, `/quiz/:id/result` | Bài tập và kiểm tra → Đề kiểm tra và tự luyện; route ID retained in query |
| `/student/path`, `/learning-path` | Lộ trình và kết quả → Lộ trình |
| `/student/progress` | Lộ trình và kết quả → Kết quả |
| `/student/ai-tutor/:conversationId`, `/ai-tutor/*` | Gia sư AI; conversation ID and context query retained |
| `/student/courses`, `/courses/*` | Khóa học; list-only until detail contract exists |
| `/student/classrooms` | Lớp học |
| `/student/subscription` | Gói học tập và ví → Gói học tập |
| `/student/wallet` | Gói học tập và ví → Ví |
| `/student/profile`, `/profile` | Tài khoản → Hồ sơ |
| `/student/settings`, `/settings` | Tài khoản → Bảo mật và cài đặt |
| `/student/notes*`, `/notes` | Redirect via `replaceState` to `/student/learn` |

## API contracts used

- Curriculum and lesson: `GET /api/v1/curriculum/subjects?grade=12`, subject/lesson detail, lesson questions, answer check. Client restricts to `sub_math12`; server-side published content and ownership remain SV03 verification points.
- Dashboard/path/progress: `GET /api/v1/practice/dashboard-stats` (subject progress element only), `GET /api/v1/ai/knowledge-profile?subjectId=sub_math12`, and `GET /api/v1/ai/learning-path?subjectId=sub_math12`.
- Practice and exams: existing `/api/v1/practice/*`, `/api/v1/me/assessment-attempts*`, `/api/v1/learner/classroom-exams`; teacher assignments use `/api/v1/assignments*`. The learner UI keeps assignments, classroom exams, published self-practice, and blueprint-generated practice in distinct contexts.
- Classes/support: learner `/api/v1/learner/workspace/classrooms*`, `/api/v1/support/tickets*`.
- Courses: `GET /api/v1/student/courses`, published list only.
- AI: `/api/v1/ai/status`, conversations and messages; composer remains disabled when provider is unready or fake.
- Plans/wallet: existing `/api/v1/subscriptions/*`, `/api/v1/wallet*`, payment order/VietQR operations and idempotency behavior.
- Account: existing authenticated profile/settings/auth APIs.

## Contract gaps and Antigravity SV03–SV04 tasks

1. **Course contract:** define learner course detail/access, enrollment/registration state, and any enrollment action before adding course detail or CTA. Current FE intentionally displays only the actual published list.
2. **Classroom access:** verify learner detail/material authorization, membership checks, and IDOR behavior. Student FE currently uses learner list/join API only.
3. **Dashboard/history:** backend `dashboard-stats` top-level totals aggregate across subjects and attempts; its `subjectProgress` is per subject. FE now uses only `sub_math12` metrics. Verify endpoint behavior; consider a subject-filtered analytics/history contract if Math 12 mastery history is insufficient.
4. **Assignments/exams:** validate learner-scoped list/detail, submission deadlines, attempt ownership, and unpublished grade/answer gating. `publishResults` is available on the classroom exam list; verify it is authoritative for all result/detail APIs and that every student client receives no hidden answer/score payload before release.
5. **Notes retirement:** inventory external clients and decide API deprecation/retirement. Notes FE calls are removed, but the notes controller/service are intentionally not changed because section bookmarks share that service. If retiring notes APIs, first extract bookmark behavior and preserve bookmark routes/IDs/ownership. Keep `user_study_notes`, migration history, stored records, and content-deletion guards.
6. **Curriculum:** verify server-side grade/subject and published-only filtering; FE enforces the `sub_math12` display scope but does not replace backend authorization.

## Changed source files

- `frontend/src/student/StudentShell.tsx` — 11-item nav, legacy aliases, query/tab routing and notes redirect.
- `frontend/src/student/StudentWorkspace.tsx` — merged workspaces and tabs; session/lesson URL state.
- `frontend/src/student/StudentOverviewPage.tsx` — Math 12 API-backed overview metrics/history.
- `frontend/src/student/StudentLearnPage.tsx` — Math 12-only curriculum selection and notes UI removal.
- `frontend/src/student/StudentExamWorkspace.tsx` — session IDs and published classroom exam score gating.
- `frontend/src/student/StudentSelfServicePages.tsx` — removed notes page; retained assignment/classroom/review/support APIs.
- `frontend/src/student/StudentCoursesPage.tsx` — published list using Student components/states.
- `frontend/src/student/studentApi.ts` — Math 12 subject scope, stats subject contracts, notes type/wrappers removed.
- `frontend/src/student/student.css` — notes-only styles removed; merged tabs/course cards responsive styling.

## Checks and evidence

Final commands were run under `frontend/`, except `git diff --check` at repository root:

| Command | Outcome | Exit |
|---|---|---:|
| `npm run typecheck` | PASS | 0 |
| `npm run lint` | PASS, 0 errors and 6 warnings (existing warnings in AI management, MathEditor, StudentPracticePage, StudentWalletPage and studentShared) | 0 |
| `npm run test` | PASS, 2 files / 19 tests | 0 |
| `npm run build` | PASS; Vite reports large chunk size advisory (>500 kB) | 0 |
| `git diff --check` | PASS | 0 |
| Student notes reference scan (`rg` over `frontend/src/student`) | No notes API/editor/list references; legacy redirect and curricular `importantNotes` remain | 0 matches for removed API/UI symbols |

Backend build/unit tests, SQL/integration verification, authenticated API workflow QA, and browser QA at 375/768/1440 were **NOT RUN** in this frontend Cloud pass. No claim of backend, SQL, or browser PASS is made. Browser QA instructions: sign in as a learner; inspect the 11 sidebar entries and merged tabs at widths 375, 768, and 1440; open old aliases and query/session deep links then exercise Back/Forward; verify notes URLs redirect and no `/api/v1/me/notes` request occurs; verify lesson bookmark behavior; create/resume/submit practice, assignment, and classroom exam where permitted; confirm hidden score/answer before publication and actual result after publication; check AI fake/unready blocking; inspect course list only; verify classroom, subscription/wallet, profile/settings, and support; capture console/network/page errors and sanitized screenshots. Use isolated `StudyAIDb_Clean_{GUID}` only if DB-backed checks are needed; never use `StudyAIDb`.

## Checkpoint publication

Implementation source commit: pending. Push target is `origin/feature/content-manager-v3`; no merge to `main` is authorized. Final source commit SHA and push outcome will be recorded in this handoff and `STUDENT_V2_STATUS.md` after publication.
