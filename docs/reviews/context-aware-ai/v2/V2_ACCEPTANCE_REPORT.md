# Popup V2 & Math 12 Metadata Normalization — Final Acceptance Report

- **Branch**: `feature/content-manager-v3`
- **Date**: 2026-12-09
- **Status**: **ACCEPTED & APPLIED**

## 1. TASK 01 — Browser QA (Rehearsal DB `StudyAIDb_Clean_b54069a240924583a6ba6301fcc3257f`)
Executed against isolated API (`127.0.0.1:5299`, `ASPNETCORE_ENVIRONMENT=Testing`), Vite (`localhost:5199`), and local AI mock (`127.0.0.1:5298`, raw log: `mock-ai-requests.log`), **17/17 checks PASS** (`v2-browser-qa.json`, 0 page errors):
- **Student**:
  - Opened `Bài 1: Tính đơn điệu của hàm số` (`les_math12_c1_b1`), verified 7 section-level `Giải thích` buttons (`.student-explain-button`).
  - Single-item section (`Giới thiệu`) auto-referenced without a checkbox list.
  - Multi-item section (`Công thức`) displayed only its 3 sub-items (did NOT list all 77 questions).
  - Sent suggestion query; AI mock received original lesson context & LaTeX and replied without `"Không có quyền truy cập bài học"` errors.
  - Quick Quiz `Giải thích` button referenced only the current question (0 checkboxes).
  - Responsive checks at `1440px`, `768px`, and `375px`: zero horizontal overflow and popup fits viewport. Fixed `.context-ai-choice` horizontal overflow for wide KaTeX formulas in `frontend/src/student/context-ai.css`.
  - Full-screen `Gia sư AI` displayed conversation history and hid popup; `/student/practice?sessionId=...` hid popup.
- **Content Manager**:
  - Logged in (`content@studyai.internal`) and verified 6 chapters, 19 lessons, 3,746 questions (683 published, 3,063 draft; 2,544 vnhsge, 1,202 manual), and 34 assessments preserved.
- **Teacher**:
  - Logged in (`gv01.daoham@studyai.internal` on rehearsal DB) and verified workspace, 2 courses, 2 classrooms, 3 materials, and assessment sources endpoint (`200 OK`).

## 2. TASK 02 — Metadata Apply (`StudyAIDb`)
- **Pre-Apply Backup**:
  - `C:\Program Files\Microsoft SQL Server\MSSQL17.SQLEXPRESS\MSSQL\Backup\StudyAIDb_v2_pre_apply_20261209_2055.bak`
  - `BACKUP DATABASE ... WITH COPY_ONLY, CHECKSUM` (13,825 pages) & `RESTORE VERIFYONLY ... WITH CHECKSUM`: **VALID**.
- **Rehearsal on Fresh Copy** (`StudyAIDb_Clean_e718fa14b8fb4e0d84d93c076519adc2`, `rehearsal-apply-log.txt`):
  - Executed `math12_metadata_apply.sql` -> committed; re-ran -> `Already normalized; no changes.` (idempotent); executed `math12_metadata_rollback.sql` -> committed; `DBCC CHECKCONSTRAINTS WITH ALL_CONSTRAINTS` -> 0 violations; dropped temporary copy.
- **Production/Dev Apply on `StudyAIDb`** (`studyaidb-apply-log.txt`):
  - Verified baseline (6 chapters linked to `ced_5ca599bdf62544ad`, 2,544 unassigned draft questions).
  - Executed `math12_metadata_apply.sql` inside `SERIALIZABLE` transaction with `UPDLOCK, HOLDLOCK` and `staff_audit_logs` publication audit (`4` rows):
    - Created & published `cur_math12_gdpt2018` (`MATH12_GDPT2018`, `grd_12`, `sub_math12`).
    - Created & published `ced_math12_gdpt2018` (`MATH12_GDPT2018`).
    - Updated `chp_math12_c1`..`chp_math12_c6` to `ced_math12_gdpt2018` (`@@ROWCOUNT = 6`).
  - Preserved History edition `ced_5ca599bdf62544ad`, all 17 protected tables (row counts & checksums identical), 2,544 draft questions, Student/Teacher/financial data.
  - `DBCC CHECKCONSTRAINTS WITH ALL_CONSTRAINTS` -> 0 violations.

## 3. TASK 03 — Regression & Evidence
- **Backend Integration Regression**: `ContextAiIntegrationTests` + `AiChatIntegrationTests` (`popup-v2-final-regression.trx`).
- **Frontend Regression**: `npm run typecheck`, `npm run lint` (0 errors, 6 pre-existing warnings), `npm run build`, `npm test -- --run` (19 passed).
- **Screenshots**: `docs/reviews/context-aware-ai/v2/screenshots/*.png`.
