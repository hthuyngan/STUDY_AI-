# Context-Aware AI Popup — Real Browser & Backend Acceptance Report

- **Branch**: `feature/content-manager-v3`
- **Date**: 2026-12-09
- **Status**: **ACCEPTED**

## 1. Environment & Isolation (TASK 01)
- **API**: Built to isolated temp output (`%TEMP%\study-ai-qa-build`, `-p:UseAppHost=false`) and started on `http://127.0.0.1:5299` with `ASPNETCORE_ENVIRONMENT=Testing`.
- **Database**: Disposable Clean GUID database `StudyAIDb_Clean_45854708ed284e898bc1071ac6292e19` (never touched `StudyAIDb` or existing Student/Teacher data).
- **AI Mock**: Local loopback OpenAI-compatible mock server on `http://127.0.0.1:5298` (`AiProviders:MockBaseUrl`, `qa-mock-studyai-token`), raw request logs saved in `mock-ai-requests.log`.
- **Frontend**: Isolated Vite dev server on `http://localhost:5199` with `AI_TUTOR_API_ORIGIN=http://127.0.0.1:5299`. Main dev servers (`5173`/`8000`) remained untouched.

## 2. Real Browser Student Acceptance & UI Evaluation (TASK 02 & TASK 03)
Executed via headless Chromium (`browser-acceptance.json`, **26/26 checks PASS**, 0 page errors):
- Logged in as Student (`learner@studyai.internal`) and opened **Học Toán 12** → **Bài 1: Tích phân, Đạo hàm và Căn thức**.
- Opened popup **Hỏi AI** (`button.context-ai-launch`), verified fixed bottom-right position, zero SVG icons in launch/header, focus moves to `<textarea>` on open and returns to launch button on `Escape`.
- Selected **Lý thuyết 1** + 3 formulas (**Tích phân**, **Đạo hàm**, **Căn thức**) simultaneously; verified KaTeX preview rendered inside popup (`7` `.katex` elements).
- Sent suggestion button (`Giải thích dễ hiểu`) and follow-up custom question in the same conversation; verified AI mock returned context-aware LaTeX formulas (`5` `.katex` elements in reply) without asking student to re-enter formulas.
- Verified minimize (`Thu nhỏ`) and reopen preserves full conversation history.
- Switched to **Bài 2: Tọa độ trong không gian Oxyz** (`Bài tiếp`) *while* AI was responding (`Đang xử lý…`); verified old messages retained `Bài học: Bài 1: Tích phân, Đạo hàm và Căn thức` snapshot while new messages in Bài 2 recorded `Bài học: Bài 2: Tọa độ trong không gian Oxyz`.
- Verified **Gia sư AI** full-screen (`/student/ai-tutor`) displays the conversation history and hides the floating popup.
- Verified allowed routes (`Tổng quan`, `Học Toán 12`, `Luyện tập`, `Lộ trình và kết quả`) show popup, while disallowed routes (`Bài tập và kiểm tra`, `Khóa học`, `Lớp học`, `Gói học tập và ví`, `Tài khoản`, `Hỗ trợ`, and active `/student/practice?sessionId=...`) hide popup.
- Verified responsive layout at **1440px**, **768px**, and **375px**: zero horizontal overflow (`scrollWidth === innerWidth`) and popup fits cleanly inside viewport.

### Visual Screenshots
- `screenshots/01-lesson1-closed-1440.png`
- `screenshots/02-popup-selected-1440.png`
- `screenshots/03-popup-conversation-1440.png`
- `screenshots/04-responsive-375.png`
- `screenshots/04-responsive-768.png`
- `screenshots/04-responsive-1440.png`
- `screenshots/05-fullscreen-ai-tutor-1440.png`

## 3. Business Logic, Security & Regression (TASK 04)
- **Backend Integration Tests** (`ContextAiIntegrationTests` + `AiChatIntegrationTests`, TRX: `context-ai-acceptance.trx`): **18/18 PASSED** (0 failed, 0 skipped, Clean GUID DB):
  - `PublishedFormula_IsResolvedOnServer_AndInvalidSelectionsFailClosed`
  - `OtherStudent_CannotReadSendOrDelete_Conversation` (ownership isolation between two students)
  - `SwitchingLessonInSameConversation_PreservesPriorSnapshot_AndPageContextDoesNotInheritLesson`
  - `SelfPracticeAllowed_WhileRestrictedExamBlocked_AndQuestionSnapshotOmitsAnswer` (self-practice allowed; teacher exam/restricted assessment blocked; `CorrectAnswer` and `Explanation` omitted from prompt)
  - `QuotaOnlyCountsSuccessfulAiRequests_NotLessonLoadTimeoutOrDenied_AndLegacyTutorWorks` (popup open/selection, denied requests, and `TimeoutException` do not charge `AiUsageLogs`; legacy `lessonId` tutor still injects lesson context)
  - All 13 `AiChatIntegrationTests` regression cases passed.
- **Frontend Regression**: `npm run typecheck`, `npm run build`, and `npm test -- --run` executed after all edits.

## 4. Evidence Artifacts
- `docs/reviews/context-aware-ai/ACCEPTANCE_REPORT.md`
- `docs/reviews/context-aware-ai/browser-acceptance.json`
- `docs/reviews/context-aware-ai/context-ai-acceptance.trx`
- `docs/reviews/context-aware-ai/context-ai-targeted.trx`
- `docs/reviews/context-aware-ai/mock-ai-requests.log`
- `docs/reviews/context-aware-ai/screenshots/*.png`
