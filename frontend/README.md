# AI Tutor · Admin Dashboard

React 19 + TypeScript + Vite + Bun. Scope: `/admin` dashboard only.

```powershell
cd D:\TN\frontend
bun install --frozen-lockfile
bun run dev
```

Dev preview: http://127.0.0.1:5173/admin

The Vite development proxy forwards `/api` to `http://127.0.0.1:8000`. Set `AI_TUTOR_API_ORIGIN` before starting Vite if the existing API uses another origin. No backend process is started by this project. Production hosting must route `/api` to the existing backend.

Login: `/login`. Admin Dashboard: `/admin`. The frontend calls the existing `/api/v1/auth/login`, `/refresh`, `/logout` endpoints and GET `/api/v1/admin/dashboard?range=7d|30d|90d`, `/api/v1/admin/analytics?range=...`. Access token is held only in memory and attached as a Bearer header; refresh uses the backend HttpOnly cookie. Startup refresh is deduplicated, and concurrent 401s share a single refresh attempt. Active, non-deleted role `admin` is required; other roles see an access-denied message, without requests to Admin APIs. Backend policies remain the security boundary.

No fake data or successful fallback. Unavailable API, invalid response, unauthenticated and forbidden states are explicit. No account creation, bootstrap, password changes or database operations are performed by development checks. Login/refresh/logout run only the backend's normal session behavior when the user signs in.

Run `bun run build` for the frontend typecheck and production build. Brand tokens and font are in `src/styles.css`.
