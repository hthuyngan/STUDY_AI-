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
