# API Contract — Admin Roles & Permissions (audited)

Nguồn: `backend/src/StudyAI.Api/Features/Admin/AdminUsersController.cs`, `AdminUsersService.cs`, `AdminDTOs.cs`, `Common/Authorization/Permissions.cs`, `RolePermissionMap.cs`.

## Read roles

`GET /api/v1/admin/roles` (Bearer, `AdminOnly`)

```json
{
  "roles": [{
    "role": "admin|teacher|content|support|learner",
    "name": "string",
    "policy": "string",
    "isCoreProtected": "boolean",
    "description": "string",
    "permissions": ["users.read", "..."]
  }],
  "isDynamicConfigEnabled": false,
  "message": "string"
}
```

Backend map là nguồn sự thật. Permission hiện có: `users.read`, `users.write`, `users.change_role`, `settings.manage`, `audit.read`, nhóm `content.*`, `classrooms.*`, `assignments.manage`, `submissions.grade`, `learning.read_own`, `learning.update_own`, `ai_tutor.use`.

## Assign role

`PATCH /api/v1/admin/users/{userId}/role` body `{ "role": "admin|teacher|content|support|learner" }`.

Backend tự validate role, chặn hạ admin hoạt động duy nhất/tự hạ quyền, thu hồi session khi role đổi và ghi audit. UI phải confirm thao tác quan trọng, hiển thị lỗi API thật.

## Related existing endpoints

- `GET /api/v1/admin/users` — list/search/filter/pagination.
- `GET /api/v1/admin/users/{userId}` — detail.
- `PATCH|PUT /api/v1/admin/users/{userId}` — profile + role/status (existing user-management flow).

Không có endpoint CRUD permission hoặc dynamic role configuration; không dựng editor checkbox có khả năng lưu quyền.

