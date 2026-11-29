# AI Tutor Frontend

- Owner-approved visual baseline: the current Admin Dashboard is locked as the design standard for the entire new Frontend. Preserve its layout, colors, typography, sidebar, header, spacing and component language. Do not redesign it when adding features. Codex implements directly; no agent bridge.
- Approved layout A: 240px sidebar, topbar, page heading/range, four metrics in one divided surface, AI bar chart + attention panel, recent activity.
- Light flat design: ivory `#F4F5F0`, white surfaces, Sage Green `#52634B`, restrained borders, Be Vietnam Pro. Lucide React icons.
- Real API only. No demo data, fabricated health, growth, notifications, revenue, subscriptions, or transactions. Unsupported controls are presented only as explicitly labelled proposal/ unavailable states.
- Metric labels match existing API: users, AI requests, completed lessons, open support tickets.
- Current scope: login, authentication/session integration, role guard, existing Dashboard/Users/Permissions, plus the six approved Admin pages: Statistics, Subscriptions, API & AI Model, Support, Audit Log, and Settings.
- Official Admin sitemap is fixed to nine items: Overview/Dashboard, Statistics; Users, Permissions, Subscriptions; API & AI Model, Support; Audit Log, Settings. Do not add announcements, teachers, billing, or other menu items.
- Statistics uses `/admin/analytics` and `/admin/reports` only; charts and metrics must reflect returned analytics/report data and show loading, empty, error, and success states.
- Subscriptions has three tabs (Plans, Subscriptions, Transactions). Backend support is absent: show Free/Plus/Premium as a proposal pending approval, with no prices, fake enrollments, fake transactions, or write controls.
- API & AI Model is operational/read-only for provider/model configuration, usage, cost, requests, feature toggles, and AI logs. Feature toggles use the approved endpoint; do not add API-key CRUD or runtime provider/model switching. In-memory toggles must be labelled with their reset-on-restart behavior when relevant.
- Support, Audit Log, and Settings use their approved admin APIs. Settings updates carry the returned `version`; stale writes must render a 409 Conflict state with reload/reconcile actions, never silently overwrite.
- Reuse the existing shell, table, drawer, modal, form, and design-token language. New pages call only their active-page APIs and preserve authentication, authorization, and the four existing pages unchanged.
- Authentication: email/password login, in-memory Bearer access token, HttpOnly refresh cookie managed by the existing backend, single-flight refresh, session restore and logout. Only role `admin` with active/non-deleted account enters the Dashboard; all authorization remains enforced by backend policies.
- Login follows the same Sage/ivory/Be Vietnam Pro/Lucide baseline: one centered form, email/password, password visibility and a single primary action. No unsupported Google, password reset, registration or remember-me controls.
- Backend/API/database code and schema stay untouched. Only normal existing login/refresh/logout APIs and read-only data endpoints are used. No migration, seed, reset, test account or direct database operation.
- Source of brand tokens: `frontend/src/styles.css`. No dark mode.
