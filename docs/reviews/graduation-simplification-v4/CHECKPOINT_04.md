# AITutor V4 — Checkpoint 04

Date: 2026-12-10 (Asia/Bangkok)

## Completed in this checkpoint

- Replaced the old Codex/Antigravity backend assignment in `AGENTS.md` with the project owner's authorization: Codex Local may implement the full stack and SQL under GPT-6 Luna Low; existing database safety and Git preservation rules remain.
- Removed self-approval restrictions from the legacy governance service and enabled direct publish states; added `content_admin` to its role gate. The primary lesson/question publication services retain validation, revision snapshots, and audit. Legacy route behavior still needs parity review for copyright validation and revision history.
- Removed mandatory review actions from the Content Manager publishing UI and enabled direct publish for chapters, lessons, questions, videos, resources, and imported content. Resource publishing now requires the controller's manager authorization at the service boundary.
- Enabled Teacher access to wallet summary, ledger, payment orders/top-ups, and wallet subscription purchase. Wallet ownership remains keyed to each authenticated user.
- Commits pushed to `feature/content-manager-v3`: `c26c6339` (content publishing) and `fe2076be` (shared Teacher wallet access).

## Verification

- Backend build: PASS, 0 errors, 27 existing warnings.
- Content authorization/ownership unit tests: PASS, 13/13.
- Controller route discovery unit tests: PASS, 4/4.
- Frontend build: PASS (`tsc` + Vite); frontend suite PASS, 19/19 (from checkpoint 03; no browser run).
- No database or integration tests were run. `StudyAIDb` was not accessed. No migration was applied and no money transaction was performed.

## Remaining acceptance scope

- Content legacy governance validation/snapshot parity and broader role/API scan.
- Teacher paid course enrollment, held funds, completion settlement, cancellation refund, and withdrawal implementation.
- VietQR automatic confirmation, explicit database-isolated Demo Mode, provider readiness, immutable ledger review, Admin server-side finance write-policy review.
- Admin/Teacher/Student/global simplification, AI runtime, performance, migrations and isolated rehearsal, backend integration tests, finance regression, browser QA at 1440/768/375, cross-role UAT, and final acceptance report.
- No final acceptance is claimed. Do not run database-backed tests until a GUID-named isolated database is positively identified.
