# Admin remediation V3 handoff

## Scope and result

Implemented RM00–RM05 on `feature/admin-v2-backend`. Changes are limited to backend code, EF migration/model files, targeted tests, and API documentation. `StudyAIDb` was not modified.

- **RM00:** aligned EF refund mapping to `refund_requests`; added additive amount/status constraints and indexes.
- **RM01:** serialized refund request reservations through the payment-order anchor.
- **RM02:** recorded create/reject audit events transactionally; added targeted audit transition coverage.
- **RM03:** added account status change reasons and atomic status/session/audit persistence.
- **RM04:** added admin-wide wallet listing with search, account-status filtering, sorting, and paging.
- **RM05:** paged user purchase history, learner subscription request/history collections, and admin subscription/request/history collections.

## Contract note

`GET /api/v1/subscriptions/purchases` response changed from an array to `{ items, page, pageSize, total, totalPages }`. Admin and learner subscription history responses also carry paging metadata. See `docs/api-contracts/admin-remediation-v3.md`.

## Verification and boundaries

Backend API build succeeded previously with 0 errors and 26 existing warnings. Build again after final RM04/RM05 changes. No test suite requiring SQL Server was run; the primary database was not used. Refund execution remains gated pending an approved policy. Other findings outside RM00–RM05 remain outside this remediation.

## Commit record

The RM00–RM03 commits and RM02 targeted test commit precede this handoff. RM04, RM05, and this documentation are committed separately; see branch history for exact SHAs.
