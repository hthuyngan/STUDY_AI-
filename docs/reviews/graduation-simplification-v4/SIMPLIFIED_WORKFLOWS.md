# Simplified Workflows — Target

## Content Manager

Create/edit → Save draft **or** Publish. The server validates required fields, answer/question structure, Math 12 scope, chapter/topic/lesson relations, authorization, snapshot and version. Existing draft, review, approval and publication lifecycle data remains readable. No reviewer identity is fabricated and readiness checks are never bypassed.

## Teacher course and assessment

Create course → set optional price and linked classroom → preview → publish when server validation passes. Student enrollment has one canonical paid/free target. Exams use only eligible published assessment sources, default to opening now with a reasonable duration, and can save/publish in one action when valid. Automatic result publication is per exam; manual grading remains teacher-published.

## Student and Teacher wallet

Wallet overview → top up → transfer to the displayed account/reference → wait for verified provider confirmation → refreshed balance and ledger. Creating/showing a QR, or clicking “I transferred”, never adds funds. New VIP purchases debit wallet funds. Free enrollment requires no money; paid enrollment snapshots price and reserves funds transactionally.

## Course completion and teacher payout

Teacher completes an owned, eligible course → unsettled paid tuition moves from held funds into teacher available balance exactly once. Cancellation before settlement credits the student wallet through a compensating ledger entry. A withdrawal request reserves available funds. A real payout is exposed only when a configured provider can execute and query it; unknown timeout outcomes stay held until verified.

## Provider modes

DEMO uses an isolated `StudyAIDb_Clean_{GUID}` database, synthetic provider credentials, explicit simulated-transaction labeling and deterministic callback/payout simulation. LIVE requires a configured supported provider, verified webhook signature/reference/amount/recipient and real payout/status APIs. No demo ledger is visible to or shared with LIVE.
