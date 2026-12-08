# Student V2 — Status

## Current stage

**SV01 — Architecture and implementation plan: COMPLETE (documentation only).**

- Integration branch: `feature/content-manager-v3`
- Baseline reviewed: `19a9eebfa82fab785ef387ee8e78fb399c86b33f`
- Scope: Student V2 for Toán 12 GDPT 2018. Teacher V2 remains approved; no Admin, Content Manager, or Teacher re-audit.
- Artifacts: [STUDENT_V2_IMPLEMENTATION_PLAN.md](STUDENT_V2_IMPLEMENTATION_PLAN.md), [STUDENT_V2_STATUS.md](STUDENT_V2_STATUS.md).
- Source implementation: not started in SV01.
- Tests and browser QA: NOT RUN (SV01 is analysis and planning only).
- Production `StudyAIDb`: not accessed.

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

- **Next: SV02 Codex Cloud.** Batch A: foundation/sidebar/routing, overview, Math 12, remove notes, practice/review, assignments/exams, path/results. Batch B: courses, classrooms, AI tutor, plans/wallet, account, support. Use Student UI/UX skill in “DỰNG LUÔN — JUST BUILD IT — SKIP THE WIREFRAME”; keep Student design system and perform required audit without waiting for brief/wireframe approval.
- **SV03–SV04 Antigravity:** minimal backend/API/SQL gaps, notes API decision and bookmark extraction, isolated Unit/Integration/E2E, 375/768/1440 browser QA and sanitized evidence. Never use `StudyAIDb`; test writes only to `StudyAIDb_Clean_{GUID}` with DatabaseSafetyGuard.
- **SV05 Codex Local:** independent bounded final review, verify unresolved finding evidence, accept only when criteria are met.

## Constraints / outstanding contract decisions

- Backend to define course detail/enrollment/status only if product confirms this behavior; clarify student classroom detail/member access; confirm whether existing split assignment/exam APIs support a unified student view and result-publication state.
- Inventory external consumers and define deprecation/retirement behavior before disabling notes routes. Keep note rows and schema regardless.
- No mock fallback, no multi-subject UI, no financial rule changes, no production migration, no main merge, no repeated role audit.

## SV01 completion record

Documentation and handoff commit/push are the only SV01 deliverables. Final commit SHA and push outcome are recorded here after publication.
