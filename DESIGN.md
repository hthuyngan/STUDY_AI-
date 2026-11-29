# AI Tutor Frontend

- Owner-approved visual baseline: the current Admin Dashboard is locked as the design standard for the entire new Frontend. Preserve its layout, colors, typography, sidebar, header, spacing and component language. Do not redesign it when adding features. Codex implements directly; no agent bridge.
- Approved layout A: 240px sidebar, topbar, page heading/range, four metrics in one divided surface, AI bar chart + attention panel, recent activity.
- Light flat design: ivory `#F4F5F0`, white surfaces, Sage Green `#52634B`, restrained borders, Be Vietnam Pro. Lucide React icons.
- Real API only. No demo data, fabricated health, growth, notifications, or revenue. Unsupported controls are omitted. Other modules are noninteractive navigation context; no other pages implemented.
- Metric labels match existing API: users, AI requests, completed lessons, open support tickets.
- Current scope: login, authentication/session integration, role guard and real Admin Dashboard data only. No management pages.
- Authentication: email/password login, in-memory Bearer access token, HttpOnly refresh cookie managed by the existing backend, single-flight refresh, session restore and logout. Only role `admin` with active/non-deleted account enters the Dashboard; all authorization remains enforced by backend policies.
- Login follows the same Sage/ivory/Be Vietnam Pro/Lucide baseline: one centered form, email/password, password visibility and a single primary action. No unsupported Google, password reset, registration or remember-me controls.
- Backend/API/database code and schema stay untouched. Only normal existing login/refresh/logout APIs and read-only data endpoints are used. No migration, seed, reset, test account or direct database operation.
- Source of brand tokens: `frontend/src/styles.css`. No dark mode.
