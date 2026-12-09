# G01 — Shared Authentication & RBAC Matrix

| Role | Positive Control | Expected / Actual | Negative Control | Expected / Actual |
|---|---|---|---|---|
| **Unauthenticated** | — | — | `GET /api/v1/auth/me` | `401` / `401` |
| **Invalid JWT** | — | — | `GET /api/v1/auth/me` | `401` / `401` |
| **`admin`** | `GET /api/v1/admin/users` | `200` / `200` | `GET /api/v1/teacher/courses` | `403` / `403` |
| **`content`** | `GET /api/v1/content/chapters` | `200` / `200` | `GET /api/v1/admin/users` | `403` / `403` |
| **`teacher`** | `GET /api/v1/teacher/courses` | `200` / `200` | `GET /api/v1/admin/users` | `403` / `403` |
| **`learner`** | `GET /api/v1/curriculum/subjects?grade=12` | `200` / `200` | `GET /api/v1/teacher/courses`, `GET /api/v1/admin/users` | `403` / `403` |
