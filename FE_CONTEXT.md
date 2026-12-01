# Frontend Context — AI Tutor Admin

## Phạm vi hiện tại

- React 19 + TypeScript + Vite; CSS thuần; Lucide React; Be Vietnam Pro.
- Baseline giao diện: Admin Dashboard Sage Green/ivory, flat, không dark mode.
- Runtime chỉ dùng API thật; không mock/fallback dữ liệu.
- `StudyAIDb`, Backend, API contract và schema không sửa trong task FE.

## Cấu trúc tối thiểu cần đọc

- `frontend/src/App.tsx`: shell, sidebar/topbar, dashboard route state.
- `frontend/src/UserManagement.tsx`: bảng, search/filter/pagination, drawer, modal, confirm flow.
- `frontend/src/api.ts`: authenticated fetch và admin API mapping.
- `frontend/src/auth.ts`, `frontend/src/AuthGate.tsx`: session/role guard.
- `frontend/src/styles.css`, `frontend/src/auth.css`: tokens và responsive CSS.

## Authentication & authorization

- Access token Bearer ở memory; refresh token HttpOnly cookie; API client tự refresh một lần khi cần.
- `AuthGate` chỉ cho `user.role === "admin"` vào admin workspace; backend vẫn là nguồn quyết định quyền.
- Không tự suy luận quyền từ UI, không đổi role thật để test.

## Routing

- Hiện là state route trong `App.tsx` (`Tổng quan` / `Người dùng`), không có router package.
- Route mới phải giữ shell và không thay đổi màn đã duyệt.

## Lazy-context rule

Mỗi phiên chỉ đọc file/symbol trực tiếp liên quan chức năng. Không nạp `node_modules`, `dist`, backup, log, audit/test không liên quan. Giới hạn output terminal và API response; cập nhật checkpoint khi đổi chức năng.

