# UI and accessibility review — source snapshot

Date: 2026-12-04 UTC  
Status: STATIC REVIEW PARTIAL — frontend production build passes; no browser/runtime was available for visual or interaction verification.

## Payment/admin surfaces reviewed

- Learner wallet includes loading/error/empty states, labeled top-up input, status announcements, server-reported ledger, reference copy/report/cancel, and accessible QR alternative text.
- Learner package view uses server plan prices and benefits, shows entitlement/quota/expiry/history, and separates wallet and direct VietQR actions. Existing pending VietQR orders are recovered and polled; duplicate pending checkout buttons are blocked. Transfer remains unconfirmed until server status says `confirmed`.
- Admin finance view uses explicit labels for reference and actual received amount, paged/filterable orders, evidence capture and resolution notes. Destructive/review decisions use confirmation prompts. Wide evidence tables use the existing horizontal table wrapper on small screens.
- Inline review sections are represented as ordinary labeled page sections rather than claiming modal semantics without focus management.
- Existing role shells keep admin finance navigation in the admin app and learner finance navigation in the learner shell; backend role checks remain the security boundary.

## Verification

- `npm run build` passed (TypeScript and Vite). Vite emitted the existing >500 kB bundle warning.
- No responsive screenshots, keyboard-only walkthrough, screen-reader test, contrast audit, or browser E2E was captured in this environment. These remain open in UI01/QA02.
- Check 375, 768 and 1440 px; verify sidebar/navigation, table horizontal scroll, focus restoration after inline forms, QR image scaling, clipboard denial, and payment status polling in a browser connected to an isolated backend.
