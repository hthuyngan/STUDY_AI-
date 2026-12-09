# UAT Admin Report

- **Account**: `admin@studyai.internal`
- **Browser**: Chromium (Playwright `1440x900`)
- **Result**: **13/13 PASS**, `ConsoleErrors=0`, `PageErrors=0`, `Http5xx=0`

| Function | Actual Action | Expected | Actual Result | Status | Screenshot |
|---|---|---|---|---|---|
| Negative Login | Entered wrong password on `/login` | Error alert shown, no redirect | `Email hoặc mật khẩu chưa đúng.` | PASS | — |
| Dashboard | Opened `/admin` after login | System KPIs displayed | Displayed users, courses, finance KPIs | PASS | [uat_admin_dashboard.png](evidence/screenshots/uat_admin_dashboard.png) |
| Statistics | Opened `/admin?view=statistics` | Charts & filters displayed | Displayed statistics view | PASS | [uat_admin_statistics.png](evidence/screenshots/uat_admin_statistics.png) |
| Users (Create 5 HS + 5 GV + Search) | Created 10 demo accounts via `Thêm người dùng` modal, reloaded, searched | Persisted in DB & searchable | All 10 accounts created & found after reload | PASS | [uat_admin_users.png](evidence/screenshots/uat_admin_users.png) |
| Account Lock/Unlock & Password Reset | Suspended `qa_lock_test`, verified login blocked, reactivated, reset password & logged in | Suspended blocked; reset password works | `lockBlocked=true, resetLoginOk=true` | PASS | — |
| Subscriptions | Opened `/admin?view=subscriptions` | Demo plans listed | `Gói Pro Toán 12` & `Gói Luyện Thi THPT` visible | PASS | [uat_admin_subscriptions.png](evidence/screenshots/uat_admin_subscriptions.png) |
| Finance & VietQR | Configured VietQR bank (`970436`), confirmed 3 top-up orders (`200k`, `200k`, `300k`) | Top-ups confirmed, balances credited | Confirmed 3/3 orders (`confirmed`) | PASS | [uat_admin_finance.png](evidence/screenshots/uat_admin_finance.png) |
| AI Management & Key Masking | Saved `UAT Mock OpenAI`, clicked `Kiểm tra & sinh thử` and `Kích hoạt` | Provider active, raw key masked | `provId=openai`, `keyMasked=true` | PASS | [uat_admin_ai.png](evidence/screenshots/uat_admin_ai.png) |
| Course Review (Approve & Reject) | Approved 5 courses (1 per GV) and rejected 1 test course with reason via modal + confirm dialog | 5 approved, 1 rejected with reason | 5 visible to Students, 1 rejected with reason | PASS | [uat_admin_courses_reviewed.png](evidence/screenshots/uat_admin_courses_reviewed.png) |
| Support | Opened `/admin?view=support` & replied to student tickets | Ticket list & replies functional | Replied to HS01–HS05 tickets | PASS | [uat_admin_support.png](evidence/screenshots/uat_admin_support.png) |
| Audit Log | Opened `/admin?view=audit` | Audit trail displayed | Displayed audit log entries | PASS | [uat_admin_audit.png](evidence/screenshots/uat_admin_audit.png) |
| Settings | Opened `/admin?view=settings` | Settings displayed | Displayed settings view | PASS | [uat_admin_settings.png](evidence/screenshots/uat_admin_settings.png) |
| Logout | Clicked account menu -> `Đăng xuất` | Returned to `/login` | Returned to `/login` | PASS | — |
