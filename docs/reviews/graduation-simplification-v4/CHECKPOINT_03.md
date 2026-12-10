# AITutor V4 — Checkpoint 03

Date: 2026-12-10 (Asia/Bangkok)

## Completed in this checkpoint

- Teacher exam creation now requests immediate publication after creation using the existing create and status endpoints. The creation UI no longer schedules a future opening time, so the immediate-open flow cannot be silently delayed by an `openAt` value.
- Added an opt-in setting to publish results as students finish. The default keeps results private.
- If publication fails after creation, the UI states that the exam remains a draft, refreshes the list and closes the create form to prevent accidental duplicate creation on retry.
- Content Manager review found a backend blocker: lesson publication still requires `in-review -> approved -> published`, and approval explicitly rejects an author approving their own lesson. Questions, videos and resources also retain reviewer-gated flows. Frontend-only changes cannot safely remove these rules.

## Verification

- `npm test -- --run`: PASS, 19/19 tests.
- `npm run build`: PASS (`tsc --noEmit` and Vite build); Vite reports existing large-chunk advisory.
- `npm run lint`: PASS with six existing warnings; no lint errors.
- `git diff --check`: PASS; Git emitted line-ending conversion warnings only.
- No browser, backend, database, migration or financial integration checks were run in this checkpoint.
- `StudyAIDb` was not accessed.

## Remaining work / blockers

- Content Manager self-publication and removal of four-eyes require backend service/controller changes and matching tests. Workspace role instructions reserve backend/API work for Antigravity; the available Antigravity workflow requires Gemini 3.8 Flash (Medium), which conflicts with the task's mandatory GPT-6 Luna Low restriction. No Antigravity work was sent and no backend authorization was changed.
- Shared Teacher wallet, payment confirmation, paid enrollment escrow, settlement/refund, withdrawal, isolated migration rehearsal, provider modes, broader role simplification, AI V3 acceptance, performance and full UAT remain incomplete.
- Exam opening was integrated from frontend against the existing API contract, but no browser/API/database workflow UAT has verified runtime behavior.

## Git and safety

- No commit or push was made; full phase acceptance is not met.
- Existing user changes and artifacts remain untouched and unstaged.
- No real-money operation or database operation was performed.

## Next

- Continue independent frontend work and document backend/API tasks that require the designated owner and compatible model.
- Complete GUID-isolated database/provider setup and cross-role UAT only after confirming the exact target is not `StudyAIDb`.

