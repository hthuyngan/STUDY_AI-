# AITutor V4 — Checkpoint 01

Date: 2026-12-10 (Asia/Bangkok)

## Completed in this checkpoint

- Removed direct VietQR subscription checkout from the Student purchase UI. New plan purchases use the existing wallet-only endpoint and an idempotency key. Existing purchase/request history remains visible.
- Added a direct link from an insufficient wallet balance to the wallet tab.
- Updated Student AI status copy so “configured” does not claim “active”. Configured real providers can be tried; Fake remains blocked and labeled as simulated. A successful generation is still the only event that marks runtime generation as verified.
- Updated the AI account summary to use the API status label without asserting that an unverified provider is active.
- Added an owner-only Teacher course self-publish endpoint for valid drafts/rejected courses; retained the legacy submit endpoint for compatibility. The UI now labels approved courses as published. Added unit coverage for owner success/audit, non-owner denial, and validation failure.
- Updated the implementation matrix and baseline inventory.

## Build checks

- `dotnet build backend/src/StudyAI.Api/StudyAI.Api.csproj --no-restore`: PASS, 0 errors, 27 existing nullable/obsolete warnings. This is a compile-only build and does not connect to a database.
- `npm run build`: PASS after updating the existing Student page render fixture with a no-op navigation callback; Vite reported the existing large-chunk advisory.
- `npm test -- --reporter=dot`: PASS, 19/19 tests.
- `dotnet test backend/tests/StudyAI.UnitTests/StudyAI.UnitTests.csproj --no-restore`: PASS, 450/450 tests, including Teacher self-publish coverage. These unit tests were run without an integration database connection.
- No integration suite, browser, migration, or database operation has run in this checkpoint.

## Verified payment boundary

Source review found no payment-provider webhook or automatic transaction verification integration. The current wallet top-up generates VietQR instructions and only credits the wallet in the Admin-confirmation path. The Student UI clearly states that funds remain pending Admin reconciliation. Accordingly, LIVE automatic confirmation and real-money payout are not available and must not be presented as enabled. No credentials or provider account were configured as part of this work.

## Remaining critical scope

- Teacher wallet ownership, paid enrollment, held funds, settlement/refund, withdrawal and payout provider.
- Provider-backed top-up confirmation, explicit DEMO/LIVE mode separation and isolated demo database/startup guidance.
- Content Manager self-publish and exam readiness/defaults/results, Admin simplification and all-role workflow review. Teacher course self-publish is implemented and unit-covered; paid enrollment and the rest of the Teacher workflow remain open.
- DB schema/migrations and guarded isolated GUID-clone rehearsal; full finance and role regression; responsive UI review.
- Reports, final review, scoped commit and requested branch push.

## Safety

No operation in this checkpoint connected to or modified `StudyAIDb`. Existing workspace/user artifacts remain untouched.
