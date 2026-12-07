# Admin Frontend Rebuild V2 — API mapping

Initially verified against backend base `b9e37c61fad1fae0bc3047fab4db0c58ce408533`; V3 subscription paging compatibility updated for backend commit `2147c88295656a0dbdb65bd69794441b0305ad80`. All requests use the existing authenticated fetch and Admin/Teacher/Learner portals preserve their existing role routing.

| UI | Backend endpoint(s) | Notes / limits |
|---|---|---|
| Admin user list | `GET /api/v1/admin/users?role=&status=&search=&page=&pageSize=&includeDeleted=&sortBy=&sortOrder=` | DTO has no plan column; no fake value shown. |
| User profile/status | `GET /api/v1/admin/users/{id}`; `PATCH /api/v1/admin/users/{id}`; `PATCH /api/v1/admin/users/{id}/status`; `DELETE /api/v1/admin/users/{id}`; `POST /api/v1/admin/users/{id}/revoke-sessions` | Status body supports `{ status }` only; no reason field. |
| User wallet | `GET /api/v1/admin/users/{id}/wallet?page=&pageSize=` | Read-only; no wallet is created by viewing. |
| User subscriptions | `GET /api/v1/admin/users/{id}/subscriptions?page=&pageSize=` | Active snapshot and paged purchase history (`items`, `totalCount`, `page`, `pageSize`, `totalPages`). |
| Plan management | `GET /api/v1/subscriptions/admin?page=&pageSize=`; `POST /api/v1/subscriptions/admin/plans`; `PUT /api/v1/subscriptions/admin/plans/{id}` | Plans remain unpaged. Subscription, pending request and history arrays are paged together and include separate page/total metadata. Plan has monthly price, daily quota, benefits and active status; no term field. |
| Admin subscription lifecycle | `POST /api/v1/subscriptions/admin/users/{userId}/subscription`; `POST /api/v1/subscriptions/admin/requests/{id}/review` | UI uses only supported grant/renew/cancel and review payloads. |
| Finance orders/review | `GET /api/v1/payments/admin/orders`; `POST /api/v1/payments/admin/orders/{id}/review` | Confirmation requires bank transaction reference and received amount. No client-only confirmation is treated as paid. |
| Late transfers | `GET /api/v1/payments/admin/late-transfers`; `POST /api/v1/payments/admin/orders/{id}/late-transfer`; `POST /api/v1/payments/admin/orders/{id}/late-transfer/resolve` | Evidence and supported resolution actions are passed to the backend. Manual refund required is not shown as completed. |
| Bank configuration / reconciliation / audit | `GET|PUT /api/v1/payments/admin/bank-account`; `GET /api/v1/payments/admin/reconciliation`; `GET /api/v1/payments/admin/audit` | Real response only. No direct wallet balance editing. |
| Teacher course moderation | `GET /api/v1/admin/courses`; `GET /api/v1/admin/courses/{id}`; `POST /api/v1/admin/courses/{id}/approve`; `POST /api/v1/admin/courses/{id}/reject` | AdminOnly. Rejection reason required by controller. |
| Teacher course submission | `GET|POST /api/v1/teacher/courses`; `PUT /api/v1/teacher/courses/{id}`; `POST /api/v1/teacher/courses/{id}/submit` | Teacher role; owner-bound API. |
| Learner approved courses | `GET /api/v1/student/courses` | Metadata only; no enrollment or purchase API found. |
| AI provider config | `GET /api/v1/admin/ai/providers`; `PUT /api/v1/admin/ai/providers/{id}`; `POST /api/v1/admin/ai/providers/{id}/models`; `POST /api/v1/admin/ai/providers/{id}/test`; `POST /api/v1/admin/ai/providers/{id}/activate`; `PATCH /api/v1/admin/ai/providers/{id}/enabled` | Save supports name/provider/model/apiKey/enabled/version. Blank key is omitted. |
| Learner subscription history | `GET /api/v1/subscriptions/me?page=&pageSize=`; `GET /api/v1/subscriptions/purchases?page=&pageSize=` | Requests and change history each return paged `{ items, page, pageSize, total, totalPages }`; purchase history returns the same envelope instead of a bare array. |

## Contract corrections

`API_CONTRACT.md` previously omitted teacher-course routes even though those controllers are present in the verified Backend commit. The routes and role restrictions above were verified from `AdminCoursesController`, `TeacherCoursesController`, `StudentCoursesController`, `TeacherCoursesService` and `TeacherCourse`. The existing handoff's statement that there was no separate course model was stale at this Backend SHA.
