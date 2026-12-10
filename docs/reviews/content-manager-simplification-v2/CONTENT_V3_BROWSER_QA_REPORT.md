# Content Manager V3 Browser QA

# Content Manager V3 Browser QA

- Baseline implementation SHA: `13f95d0d1c23082db3b2b4fc4f2d50dfe260fb99`
- Environment: authenticated content-author session; isolated `StudyAIDb_Clean_{GUID}` only
- Viewports captured: 1440, 768 and 375 CSS pixels

## Evidence completed

- Unified `Quản lý học liệu` navigation shows the two intended areas: lessons/materials and curriculum structure. No independent grade or subject module is exposed.
- Created a chapter, topic and lesson in the isolated database.
- Composition GET, text save, formula save and example save all returned 200 after the client payload fix. The saved success state is visible in the editor.
- Videos, resources and revisions endpoints loaded successfully (empty-state counts were shown).
- Responsive screenshots: `output/playwright/content-v3-1440-composition.png`, `content-v3-768-composition.png`, `content-v3-375-composition.png`.

## Findings and limits

- The first pre-fix save returned 400 because the editor sent unsupported `title` on a `text` payload. The fix removes that metadata from text serialization, resets payloads when changing type, and removes the unsupported `note` option.
- A later refresh/retry returned 401 then 200; this is the normal expired-session refresh path, not a data failure. Historical aborted navigation requests and the pre-fix 400 remain in the request log.
- Full approval/publication, import, question-bank, legacy-route and learner cross-role flows remain pending in this session. Browser acceptance therefore remains conditional.

## 2026-12-07 recovery status

- Browser QA tested SHA remains the historical composition baseline recorded above; no new browser test ran at repository HEAD `291c89cffea2eebd11530990b58a8f25a96abd26`.
- The prior Computer Use attempt was blocked by inability to confidently identify the active Edge URL. This recovery avoided that window.
- Local Playwright was not run: the configured Testing API at `localhost:8000` and Vite at `127.0.0.1:5173` had no listening process, and `appsettings.Testing.json` has no connection string. Startup remains fail-closed.
- Cross-role Browser QA remains **BLOCKED / NOT RUN**. See [environment recovery](LOCAL_ENVIRONMENT_RECOVERY_REPORT.md).

## 2026-12-07 fresh Testing recovery

- A fresh Testing API ran on `127.0.0.1:8001`; `/health` confirmed `Testing` and `StudyAIDb_Clean_5b5d7fda2caf4a88a2edc8f36ac42f11`. Fresh Vite ran at `127.0.0.1:5174` and proxied API health successfully. Process-scoped settings disabled startup migrations and test-account bootstrap.
- Real authentication succeeded for the existing author, reviewer and learner accounts. Teacher fixture exists but its password could not be verified; no credential was changed.
- HTTP role checks: unauthenticated Content Manager endpoints returned 401; authenticated learner Content Manager reads returned 403; authenticated author catalog, chapter, lesson, question, approval, workspace and assessment reads returned 200.
- No Playwright/browser actions or lifecycle writes were run. Full FA07 workflow remains **PARTIAL / BLOCKED**, not browser PASS. See [cross-role report](CONTENT_V3_CROSS_ROLE_REPORT.md) and [environment recovery](LOCAL_ENVIRONMENT_RECOVERY_REPORT.md).
