# Student V2 — Status

## Current stage

**SV02 — Student frontend implementation: COMPLETE (Batch A and Batch B).**

- Integration branch: `feature/content-manager-v3`
- Implementation baseline: `6fee4709ed64974924aab2018a78472f4db86709`
- Scope: Student V2 for Toán 12 GDPT 2018. No Admin, Content Manager, or Teacher re-audit; no Backend/SQL changes.
- Batch A complete: 11-item shell, route aliases and merged workspaces, real API-backed overview and learning, `sub_math12` curriculum scope, notes UI/API removal and legacy redirect, practice/review, assignments/exams, path/results.
- Batch B complete: published-course list styled to Student system, learner classrooms, AI readiness/real provider guard, subscription/wallet tabs, profile/settings tabs, and support.
- UI/UX skill audit performed using repository skill. Existing Student sage/ivory styling, tokens, `cm-*` controls, Be Vietnam Pro and Lucide icons were retained; no wireframe approval step.
- Checkpoint source + handoff: [STUDENT_V2_CLOUD_HANDOFF.md](STUDENT_V2_CLOUD_HANDOFF.md).
- Tests: typecheck PASS; lint PASS with warnings (0 errors); frontend tests PASS 19/19; build PASS (large chunk size warning); `git diff --check` PASS. Latest final verification run outcomes are recorded in the handoff.
- Browser QA at 375/768/1440, backend build/tests, SQL integration and real API workflow QA: NOT RUN in this Cloud frontend task; Antigravity SV03–SV04 owns them.
- Production `StudyAIDb`: not accessed.
- Implementation commit: `625fa9e`. Push status: PASS; `origin/feature/content-manager-v3` advanced to `3761ee4c197ad2984dbd47a4388060ff9eaf3404`.

## Decisions

1. Student navigation becomes 11 functions across HỌC TẬP, KHÔNG GIAN CỦA TÔI, and TÀI KHOẢN; detailed route aliases and merged-view boundaries are in the implementation plan.
2. Practice + mistake review, assignments + exams, path + results, plans + wallet, and profile + settings share workspaces/tabs while keeping distinct data, history, permissions, and financial rules.
3. Notes are removed from Student UI and FE API use; legacy notes URL redirects to Math 12 learning. Preserve `user_study_notes` records/table and migration history. Separate section bookmark service first because `StudentProfileController` depends on the current notes service for bookmark operations. Keep bookmark contracts and content-history guard.
4. Student courses currently have only a learner-authenticated published-list endpoint. No detail/enrollment/status contract was evidenced; do not fabricate it. Backend must define the contract before FE adds those behaviors.
5. No dedicated Student API contract documents were found in `docs/api-contracts/`; controller routes and FE wrappers are recorded as current evidence with gaps called out explicitly.

## Findings summary

- **P0:** None evidenced in bounded SV01 review; security/IDOR remains a test and review gate, not a certified absence.
- **P1:** SV-01 navigation overload; SV-02 split assignments/exams; SV-03 thin course list/absent detail-state contract; SV-07 notes cleanup shares bookmark dependency; SV-08 API contract gaps.
- **P2:** SV-04 oversized components/services (scope only when necessary); SV-05 legacy multi-subject route adapter must remain Math 12 only.
- **P3:** SV-06 scoped existing lint warnings; fix only safely within touched scope.

## Handoff sequence

- **SV02 implementation has completed both batches.** Batch A: foundation/sidebar/routing, overview, Math 12, remove notes, practice/review, assignments/exams, path/results. Batch B: courses, classrooms, AI tutor, plans/wallet, account, support. Use Student UI/UX skill in “DỰNG LUÔN — JUST BUILD IT — SKIP THE WIREFRAME”; keep Student design system and perform required audit without waiting for brief/wireframe approval.
- **SV03–SV04 Antigravity:** minimal backend/API/SQL gaps, notes API decision and bookmark extraction, isolated Unit/Integration/E2E, 375/768/1440 browser QA and sanitized evidence. Never use `StudyAIDb`; test writes only to `StudyAIDb_Clean_{GUID}` with DatabaseSafetyGuard.
- **SV05 Codex Local:** independent bounded final review, verify unresolved finding evidence, accept only when criteria are met.

## Constraints / outstanding contract decisions

- Backend to define course detail/enrollment/status only if product confirms this behavior; clarify student classroom detail/member access; confirm whether existing split assignment/exam APIs support a unified student view and result-publication state.
- Inventory external consumers and define deprecation/retirement behavior before disabling notes routes. Keep note rows and schema regardless.
- No mock fallback, no multi-subject UI, no financial rule changes, no production migration, no main merge, no repeated role audit.

## SV01 completion record

SV01 documented architecture and contract scope; SV02 completion and verification are recorded above and in the Cloud handoff.
