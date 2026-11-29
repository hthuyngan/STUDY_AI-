# Frontend Components Index

Các component hiện tại chủ yếu là local component trong `App.tsx` và `UserManagement.tsx`; chưa có UI framework/component package riêng.

| Nhóm | Vị trí | Tái sử dụng cho phân quyền |
|---|---|---|
| Shell | `frontend/src/App.tsx` | Sidebar, topbar, breadcrumb, account menu |
| Dashboard primitives | `frontend/src/App.tsx` | `Panel`, `Empty`, range picker, loading/error states |
| User management | `frontend/src/UserManagement.tsx` | Data table, search/filter, pagination, drawer, modal, action confirm |
| API/auth | `frontend/src/api.ts`, `auth.ts` | authenticated fetch, `ApiError`, session guard |
| Tokens/styles | `frontend/src/styles.css` | Sage Green, ivory, borders, responsive breakpoints |

Không trích xuất component chung trước khi có lặp lại thực tế. Phân quyền nên ráp các primitive trên, giữ class/token hiện tại.

