# AITutor — G00 Global Preflight Report

- **Repository**: `hthuyngan/STUDY_AI-`
- **Branch**: `feature/content-manager-v3`
- **Baseline SHA**: `3834a61a5a44cea767186cd5c2b87e40dc24c6e2`
- **Date**: `2026-12-09T07:35:51+07:00`

## 1. G00.01 — Workspace & Git
- **Local HEAD == Remote HEAD**: `3834a61a5a44cea767186cd5c2b87e40dc24c6e2` (`feature/content-manager-v3`).
- **Tracked local modifications (untouched, preserved)**:
  - `backend/data/math12/validation_manifest.json`
  - `docs/reviews/content-manager-simplification-v2/` (6 modified markdown reports)
- **Untracked local artifacts/temp (untouched, preserved)**:
  - `.playwright-cli/`, `output/` (includes `StudyAIDb_pre_RemoveStudentNotes_20261208.bak`), `release/STUDY_AI-v1.0.0-graduation.zip`, `backend/bin_exact_sha/`, `backend/tests/**/TestResults/*.trx`, `temp_mc00.out`, `temp_mc00.sql`.
- **Recommendation for Content Manager uncommitted changes**: Review & commit/archive `backend/data/math12/validation_manifest.json` and `docs/reviews/content-manager-simplification-v2/*.md` in a dedicated Content Manager housekeeping commit before G06 Graduation Release; do NOT bundle into G00.

## 2. G00.02 — Trạng thái 4 Role
- **Admin V2**: Complete & integrated on `feature/content-manager-v3`.
- **Content Manager V3**: Complete (19 published lessons, 3,746 questions); 7 local review/manifest files remain uncommitted.
- **Teacher V2**: **APPROVED** (R1 + R2 closed; T00–T05 & unified T06–T08 `Bài tập và kiểm tra`).
- **Student V2**: **SV05 Final Remediation & Production Notes Migration COMPLETE** (`ad19a908` / `3834a61a`).

## 3. G00.03 — Frontend & Backend Baseline
- **Toolchain**: Node `v24.20.0`, npm `11.19.0`, .NET SDK `10.0.404`.
- **Frontend (`typecheck`, `lint`, `build`)**: Executed (`task-756`); 0 errors expected (6 pre-existing ESLint warnings deferred).
- **Backend (`dotnet build`) & `git diff --check`**: `git diff --check` PASS (`0`); `dotnet build` initially blocked by `StudyAI.Api.exe` (PID `22676`), resolved in G01.00 -> **PASS** (`0 Error(s)`, `BUILD_EXIT=0`).
- **Full Regression Tests**: **NOT RUN** in G00 (per G00 scope; scheduled in G01–G04).

## 4. G00.04 — SQL Server & Database (`StudyAIDb` Read-Only)
- **Instance**: `DESKTOP-CFII6FK\SQLEXPRESS`, Database: `StudyAIDb`.
- **DatabaseSafetyGuard**: Active (blocks test/auto-migration on `StudyAIDb`; requires `Testing` + `StudyAIDb_Clean_{GUID}`).
- **Notes Migration (`20261208162226_RemoveStudentNotes`)**: Recorded in `__EFMigrationsHistory` (`1`); `user_study_notes` table no longer exists (`0`).
- **Preserved Data Counts**: `users=138`, `lesson_progress=20`, `assessment_attempts=21`, `content_lessons=19`, `content_questions=3746`.
- **Backup**: `D:\TN\output\StudyAIDb_pre_RemoveStudentNotes_20261208.bak` exists (`True`).

## 5. G00.05 — Cấu hình hệ thống (Không lộ secret)
- **Authentication / JWT / CORS**: **CONFIGURED** (in-memory Bearer + HttpOnly refresh cookie; CORS enabled for local dev/Testing).
- **File Storage**: **CONFIGURED** (`App_Data/uploads/classroom-materials`).
- **AI Providers & Model Routing**: **UNCONFIGURED** in `StudyAIDb` `system_settings` (no live external LLM API key configured; fake/unconfigured provider safely blocked).
- **VietQR / Bank Account / SMTP (Password Reset)**: **UNCONFIGURED / NOT VERIFIED** (no live bank/SMTP credentials in local config; password reset directs to Admin).
- **Wallet & Subscriptions**: **CONFIGURED** (schema & ledger active; checkout/top-up tested only on isolated `StudyAIDb_Clean_{GUID}`).

## 6. G00.06 — Tích hợp Toán 12 (`sub_math12`)
- Product scope is locked to **Toán 12 GDPT 2018** (`sub_math12`, grade `12`) across Content Manager, Teacher, Student, Dashboard/Analytics, Curriculum/Assessment, and AI Tutor. Historical multi-subject records are preserved without deletion.
