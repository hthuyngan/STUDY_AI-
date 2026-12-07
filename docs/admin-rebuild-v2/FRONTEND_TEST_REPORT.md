# Admin Frontend Rebuild V2 — test report

Date: 2026-12-07  
Commit tested: `d27bbf0fd9bfe9d9188a55d210d33b9c74d790df`.

## Commands

| Command (working directory `frontend/`) | Result |
|---|---|
| `npm run build` | PASS — runs `tsc --noEmit && vite build`; production bundle built. Existing bundle-size warning remains (>500 kB chunks, including Mathlive). |
| `npm run typecheck` | PASS — `tsc --noEmit`. |
| `npm run test` | PASS — 2 files, 10 tests, 0 failed. Includes existing auth transport tests and six admin workflow tests. |
| `npm run lint` | PASS — 0 errors, 10 warnings. Warnings are in existing AI effect, Content, Math Editor, Student and Teacher files; none are in the rebuilt Admin components. |
| Browser E2E / responsive screenshots at 375, 768 and 1440 px | BLOCKED — no live Admin backend/session/browser test environment was configured for this task. No screenshot evidence or live API acceptance is claimed. |

## Test coverage added

- User detail: wallet API is not called until the wallet tab is selected; API `hasWallet=false` renders the no-wallet state.
- Subscription form: create-plan payload follows the actual endpoint DTO; submit remains disabled while the request is pending.
- Finance review: missing bank reference prevents POST; valid confirmation sends actual received amount and reference after a confirmation prompt.
- Teacher course moderation: approve and reject routes are exercised; rejection requires a reason.
- Admin course error: 403 is rendered as an alert state.
- AI provider client: blank API key is omitted from the update body, preserving the backend's stored key.
- Existing auth transport suite: four tests pass under Vitest.

The component tests use controlled API responses only inside test code. No runtime mock data was added. These tests do not prove SQL, live-provider, authorization policy or browser integration behavior.
