# Preserve inventory

These modules are protected from broad refactor/redesign. Make only verified defect fixes or changes directly required by financial/teacher-exam/content-parity dependencies.

| Module | Preserve boundary | Allowed touch when directly needed |
|---|---|---|
| Authentication, RBAC, account and teacher management | Routes, role model, permissions, account lifecycle | Add only scoped wallet/exam permissions; preserve ownership checks. |
| VIP plan administration and AI Provider V3 | Existing plan/provider configuration | Wallet entitlement integration only; no provider redesign. |
| Curriculum Toán 12 GDPT 2018, chapters, topics, lessons, videos | Content hierarchy and existing records | Legacy publish validation/copyright/snapshot parity only. |
| Content Manager self-publish and four-eyes removal | Self-service workflow | Check legacy service/endpoint parity; retain validation, RBAC, snapshot, copyright and audit/history. |
| Question bank and Excel import | Existing question workflows/data | Reuse content validation where publishing depends on it. |
| Teacher course self-publish, classroom/student management, timetable, materials, assignments/grading | Current teacher workflows | Add course finance lifecycle and exam immediate-open/result-choice dependencies only. |
| Teacher wallet access | Same user wallet as student | Extend transaction visibility and withdrawal screen; never create role-specific wallet. |
| Student learning, Quick Quiz, popup V2, AI tutor, learning path, progress, competency, bookmarks, chat history | Existing routes/data/UI | Runtime acceptance and financial entry points only. |
| Learning plan cards, separated tabs, VIP wallet checkout | Current card/tab layout and checkout | Wire wallet state/entitlement and transaction feedback; preserve layout. |
| Internal support and profiles | Existing role flows | No scope unless direct security issue found. |
| Ivory/sage design system | Tokens, components, responsive language | Reuse current components; add compact states matching existing patterns. |

At implementation start, Antigravity records a fresh `git status --short`, maps the worktree against this inventory, and does not clean or stage unrelated paths.
