# AITutor Course Frontend Design Standard

## Visual language

- Preserve the approved Sage Green and ivory visual language in `DESIGN.md`: ivory page background (`#F4F5F0`), white flat surfaces, Sage Green (`#52634B`), restrained borders, Be Vietnam Pro, and Lucide React icons.
- Keep the existing role shell, typography, tokens, spacing, table, drawer, modal, and form patterns. No dark theme is defined. Do not redesign the approved Admin shell while adding Course features.
- Role pages may use distinct information hierarchy for their work: Admin gets an operational console, Content Manager gets a review workflow, Teacher gets a course workbench, and Student gets a learning path with clear next actions. Shared controls retain consistent visual behavior.

## Product and content rules

- Use Vietnamese labels that explain the action and state. Display server-returned data only; distinguish empty, unknown, loading, and error states. Never fabricate metrics, statuses, schedules, grades, payments, or notifications.
- Course is the active teaching scope. New UI flows must not require a Classroom, class code, or hidden Course/Classroom association. Show Course title and ownership context where users act on Course content.
- Surface tuition in VND, capacity, enrollment status, teaching dates, schedule when defined, approval/rejection reason, and result-publication state where relevant. Do not invent admission dates or schedule structure that the API does not define.
- Preserve business rules in the API. Disabled controls explain why; backend rejection reasons remain visible. Confirmation for destructive or financial actions states the consequence and amount.

## Interaction and responsive behavior

- Every action has a clear label, visible hover/focus/disabled/loading state, and duplicate-submit protection. Important actions must not be icon-only.
- Forms group related inputs, use visible labels and units, validate near the field, retain recoverable drafts, and provide an accessible summary for submission errors.
- Dialogs and drawers have a meaningful title, readable grouped content, keyboard focus behavior, Escape/close behavior, and a mobile-safe scrollable body. Complex review belongs on a detail page rather than a cramped modal.
- Lists have stable ordering, honest totals, usable search/filter/pagination when appropriate, scoped mobile layouts, and clear empty/error/retry states. Avoid hiding required details in clipped columns.
- Check desktop (1440px), tablet (768px), and mobile (390px) widths. Keep controls keyboard accessible, use semantic headings/tables/dialogs, provide visible focus, and never communicate state by color alone.

## Verification before accepting a UI phase

- Run targeted typecheck, lint, and component tests for changed pages and dependent flows. At milestones, run the approved full frontend regression.
- Use Chromium to inspect rendered pages at the target widths and exercise real API-backed interactions, empty/error/loading states, dialogs, and role boundaries. Capture redacted evidence under `output/playwright/` when a safe authenticated environment is available.
- A build, typecheck, or DOM snapshot alone does not establish visual UX acceptance. Record unavailable browser prerequisites and keep the phase open until actual browser QA is completed.
