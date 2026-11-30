# CODEX CLOUD HANDOFF — CONTENT ROLE REDESIGN

## 1. Repository & Baseline
- **Repository**: `https://github.com/hthuyngan/STUDY_AI-.git`
- **Base branch**: `baseline/content-redesign`
- **Baseline commit SHA (pre-handoff)**: `5644f8e6971dcb84513c2b7f1db255d39116e1ef` (from `feature/aitutor-fe-rebuild-v2`)

## 2. Tech Stack & Versions
- **Frontend**: React + TypeScript + Vite (`frontend/`)
- **Backend**: ASP.NET Core (.NET 10) (`backend/StudyAI.sln`, `backend/src/StudyAI.Api/`)
- **Bun**: `1.4.3`
- **.NET SDK**: `10.0.404`

## 3. Key Code Locations
- **Admin Layout & Pages**:
  - Layout/Shell & Router: `frontend/src/App.tsx`
  - Admin Pages: `frontend/src/UserManagement.tsx`, `AiManagement.tsx`, `StatisticsManagement.tsx`, `AuditLogsManagement.tsx`, `PermissionsManagement.tsx`, `SubscriptionsManagement.tsx`, `SupportManagement.tsx`, `SystemSettingsManagement.tsx`
- **Content Layout & Pages**:
  - Layout/Shell: `frontend/src/content/ContentShell.tsx`
  - Content Pages: `frontend/src/content/ContentOverviewPage.tsx`, `ContentCurriculumPage.tsx`, `ContentKnowledgePage.tsx`, `ContentLessonsPage.tsx`, `ContentQuestionsPage.tsx`, `ContentAssessmentsPage.tsx`, `ContentImportReviewPage.tsx`, `ContentSupportPage.tsx`
  - Content API & Helpers: `frontend/src/content/contentApi.ts`, `MathEditor.tsx`, `MathRenderer.tsx`
- **Router & Design System**:
  - Router: `frontend/src/App.tsx` (entry: `frontend/src/main.tsx`)
  - Design System / CSS: `frontend/src/styles.css` (Admin/shared), `frontend/src/content/content.css` (Content), `frontend/src/auth.css`, `DESIGN.md`, `COMPONENTS.md`

## 4. Commands
- **Install dependencies**:
  - Frontend: `cd frontend && bun install --frozen-lockfile` (or `bun install`)
  - Backend: `cd backend && dotnet restore StudyAI.sln`
- **Build Frontend**: `cd frontend && bun run build`
- **Build Backend**: `cd backend && dotnet build StudyAI.sln --no-restore`

## 5. Business & UI Rules
- Redesign toàn bộ role **Content** theo giao diện **Admin** hiện tại (`styles.css` / `App.tsx` patterns).
- Giữ nguyên contract API (`frontend/src/content/contentApi.ts` và backend endpoints), không tự ý refactor nghiệp vụ hoặc sửa giao diện Admin.
- Không dùng dữ liệu giả/mock fallback trình bày như dữ liệu thật.

## 6. Linux Cloud Limitations
- **Không có SQL Server LocalDB / `StudyAIDb`**: Môi trường Linux Cloud không chạy được SQL Server Windows LocalDB; backend API cần `ConnectionStrings:DefaultConnection` (fail-closed nếu thiếu).
- **Không chạy E2E / Playwright / DB migration** trên Cloud nếu không có DB cô lập; chỉ tập trung build/typecheck frontend (`bun run build`, `tsc --noEmit`).
- **Case-sensitive filesystem**: Linux phân biệt hoa/thường trong đường dẫn import (cần kiểm tra chính xác tên file khi import).

## 7. AGENTS.md Conflicts on Cloud
- `AGENTS.md` quy định **Database Guard** (`StudyAIDb` là DB duy nhất, cấm auto-migration/seed/test trên `StudyAIDb`) và **Single-Writer** (chỉ 1 Agent sửa code tại một thời điểm).
- Trên Codex Cloud, không có `StudyAIDb` nên không chạy backend integration tests; chỉ thực hiện FE redesign trên branch `baseline/content-redesign` và không sửa `AGENTS.md`.
