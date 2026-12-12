# Target business rules

Source of truth: the two user attachments, whose available contents end abruptly. Anything absent from the attachments is an implementation decision to document, not a user-approved requirement.

## Course and instruction

- A single Course is the catalog, approval, purchase/enrollment, and learning-access unit. Retire the separate Classroom workflow only after preserving its useful teaching capabilities and migrating data safely.
- Teacher authors and manages course content within ownership boundaries. Content Manager owns subject expertise moderation and course publication approval. Admin manages platform/roles but must not retain the transferred content-review workflow.
- Draft, submission, review, approval/rejection, publication, archive/removal and access rules must be explicit, auditable, concurrency safe and enforced server-side. Define edit/resubmit behavior and existing active-enrollment behavior before implementation.
- Student sees approved/published courses, enrolls once per course, and gains access according to course price and settled payment state. Free-course enrollment must not accidentally create a payment obligation. Paid enrollment must be idempotent and tied to a durable entitlement.
- Preserve assignments, materials, announcements, submissions, grading and analytics by associating them with course membership/enrollment or another explicitly justified course-scoped entity.
- Prevent duplicate enrollment and cross-course/teacher/student access. Decide how former classroom rosters map when multiple courses share a class, with no silent loss of student work.

## Money and payment

- Wallet balance remains the ledgered source for wallet purchases; do not rebuild it. External payment confirmation must be provider-authenticated and validated for unique transaction, expected amount/currency/order/user/reference and terminal order state; processing is idempotent and transactionally consistent.
- Browser return/redirect, QR rendering, client polling and user-submitted evidence are not payment proof. Only verified provider event/API evidence can settle a live order.
- Keep demo behavior isolated and visibly labeled, then remove or gate it from production. Never represent simulated balance or payout as real.
- Course access and teacher settlement follow the existing approved finance/refund policy; never add automatic live teacher payout as part of incoming-payment integration. Resolve legal/compliance and production merchant readiness before production enablement.
