# Content UI/UX Redesign Plan

**Workspace:** `D:\TN`  
**Branch:** `feature/aitutor-fe-rebuild-v2`  
**Content checkpoint:** `844865a3`  
**Status:** Design review and implementation handoff draft; awaiting user approval.  
**Owner:** Codex (Technical Lead / UI-UX / Code Review)  
**Implementer after approval:** Antigravity only

> This document is the single source of truth for the Content UI redesign. It deliberately does not change source code, CSS, APIs, authentication, data, backend, or database.

## 0. Scope and review method

Review is limited to the eight Content pages, their shared Admin shell/components/styles, and Teacher changes that can leak through shared UI. The approved Admin visual language is the baseline: Sage Green, ivory, Be Vietnam Pro, Lucide React, and plain CSS. The design should feel like a focused education operations console, not an AI product showcase.

Each page section will be completed from concrete file evidence and will specify the current symptom, exact files, replacement wireframe, and implementation instructions.

## 1. Shared baseline (to be completed from scoped files)

### 1.1 Approved visual contract

- Color, type, icon, border, elevation, focus, and interaction tokens must come from `DESIGN.md` and existing approved Admin shell files.
- Do not introduce gradients, glassmorphism, animated AI motifs, decorative metric cards, or a second visual language.
- Preserve Be Vietnam Pro and Lucide React; use plain CSS with role-scoped selectors.

### 1.2 Shell and responsive contract

- One Admin sidebar and one topbar source of truth; Content pages must not redefine shell geometry.
- Desktop: persistent navigation with a stable content column. Tablet/mobile: sidebar collapses to the existing approved pattern; tables become horizontally scrollable or purpose-built stacked rows, never clipped.
- Every page must define loading, empty, error, and permission-locked states using the existing product patterns.

### 1.3 Component/CSS rules

- Prefer existing primitives for page header, tabs, filters, table, modal, form field, badge, pagination, toast, and confirmation dialog.
- New Content-only rules must be namespaced under a Content role/page root (for example `.content-page`, `.content-question-bank`) and must not target generic tags or shared Admin class names.
- Keep density deliberate: 8px base spacing rhythm; compact controls in toolbars; 16–24px section gaps; no nested card stacks when a bordered region or table grouping is sufficient.

## 2. Page reviews

The following sections are filled incrementally during the scoped review.

## 2.1 Tổng quan

**Current findings:** Pending file inspection.

**Replacement wireframe:**

```text
[Page title + period/context]                         [Primary action]
[2–4 compact KPIs]  [attention list / recent activity]
[content health trend] [quick links to actionable queues]
```

**Implementation notes:** Keep metrics compact and actionable; avoid a dashboard made entirely of cards. Use one chart region only where it supports a decision, and expose empty/loading/error states inline.

## 2.2 Chương trình học

**Current findings:** Pending file inspection.

**Replacement wireframe:**

```text
[Page title] [Create program]
[Search] [grade/subject/status filters] [bulk actions]
[Program table: name | grade | subjects | status | updated | actions]
[Pagination]
```

**Implementation notes:** Make row-level actions explicit, keep filters in one toolbar, and use a confirmation modal only for destructive/status-changing operations.

## 2.3 Bài học & Học liệu

**Current findings:** Pending file inspection.

**Replacement wireframe:**

```text
[Breadcrumb/context + lesson title] [Save draft] [Publish]
[Lesson outline rail] | [authoring canvas: title, objectives, blocks]
                    | [resource/context rail]
[sticky validation/status footer]
```

**Implementation notes:** This is the highest-priority authoring flow. Preserve MathLive input and KaTeX rendering; use block-level validation, autosave status, keyboard-friendly controls, and a clear draft/published state. Avoid hiding essential actions in icon-only controls.

## 2.4 Ngân hàng câu hỏi

**Current findings:** Pending file inspection.

**Replacement wireframe:**

```text
[Page title] [Create question] [Import]
[Search] [subject/topic/type/difficulty/status filters] [saved view]
[Question table/list with preview, type, tags, status, updated, actions]
[Preview/edit drawer or focused route]
```

**Implementation notes:** Prioritize scanability and fast filtering. Render math consistently with KaTeX; keep answer/options and explanation visible in the editor; use bulk selection only when the API already supports it.

## 2.5 Đề kiểm tra

**Current findings:** Pending file inspection.

**Replacement wireframe:**

```text
[Page title] [Create test]
[Search] [program/grade/status/date filters]
[Test table: title | scope | questions | duration | status | updated | actions]
[Create/edit stepper: metadata -> blueprint -> questions -> review]
```

**Implementation notes:** Keep creation as a short, visible sequence; show validation before publish; distinguish draft, scheduled, published, and archived states.

## 2.6 Import & Kiểm duyệt

**Current findings:** Pending file inspection.

**Replacement wireframe:**

```text
[Import file] [download template]
[Queue tabs: awaiting review | approved | rejected]
[Queue table with source, owner, received, issue count, status, actions]
[Review panel: source preview | validation issues | approve/reject + reason]
```

**Implementation notes:** Make validation issues actionable and local to the affected row/field. Never imply an import succeeded before the existing API confirms it.

## 2.7 Nguồn tri thức AI

**Current findings:** Pending file inspection.

**Replacement wireframe:**

```text
[Page title] [Add source]
[Search] [type/status/owner filters]
[Source table: name | type | scope | sync status | last synced | actions]
[Source detail: metadata, documents, sync history, access scope]
```

**Implementation notes:** Present this as governed content infrastructure, not a chat surface. Make source scope, sync state, provenance, and permission boundaries visible.

## 2.8 Hỗ trợ

**Current findings:** Pending file inspection.

**Replacement wireframe:**

```text
[Help title] [Contact/support action]
[Search help] [category filters]
[FAQ/article list] | [contextual tips / escalation panel]
```

**Implementation notes:** Keep support content calm and searchable; avoid promotional AI language. Preserve existing contact/escalation behavior.

## 3. Teacher-to-Content/Admin impact review

Pending scoped diff inspection. Record only shared shell, tokens, components, or route/layout changes that can alter Content/Admin rendering. Teacher-only page behavior is out of scope.

## 4. File-by-file implementation handoff

To be completed with exact paths after inspection. Each entry will identify selector/component ownership, intended change, API/data invariants, and responsive behavior.

## 5. Implementation order

1. Shared shell/token/CSS isolation fixes.
2. Lesson authoring and question bank (highest operational value).
3. Programs and tests.
4. Import/review and knowledge sources.
5. Overview and support polish.
6. Cross-page responsive and state review.

## 6. Acceptance criteria

- All eight routes use the approved Admin shell and visual tokens.
- No generic CSS selector leakage between Teacher, Content, and Admin.
- Primary workflows are usable at desktop and narrow viewport widths without clipped controls.
- Tables, filters, forms, modals, charts, empty/loading/error/locked states are explicit and consistent.
- Lesson authoring preserves MathLive + KaTeX behavior and draft/publish semantics.
- Question bank supports fast scanning, filtering, preview/edit, and consistent math rendering.
- Existing APIs, authentication, permissions, routes, and data contracts are unchanged.
- No source changes are made until the user approves this plan; Antigravity is the sole implementation agent afterward.

## 7. Immutable areas

- Backend services, database schema/data, migrations, seed/fixtures, and API contracts.
- Authentication, authorization, route identity, existing data semantics, and destructive-operation safeguards.
- Existing user-facing functionality unless explicitly called out as a presentation-only change.
- MathLive/KaTeX integration contracts.

