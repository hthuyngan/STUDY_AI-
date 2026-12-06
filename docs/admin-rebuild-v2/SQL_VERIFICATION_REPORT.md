# SQL VERIFICATION REPORT — ADMIN V2

- **Instance & Database:** `.\SQLEXPRESS` / `StudyAIDb` (chỉ truy vấn đọc).
- **Tổng số bảng:** 71.
- **Migration mới nhất:** `20261205100000_AddRefundRequestsFoundation` (EF Core `10.0.14`).
- **Dữ liệu tài chính (read-only):**
  - `wallets`: 0 dòng (có `BalanceVnd` và `RowVersion timestamp`).
  - `wallet_transactions`: 0 dòng.
  - `payment_orders`: 0 dòng.
  - `refund_requests`: 0 dòng.
  - `user_subscriptions`: 0 dòng.
  - `subscription_plans`: 3 dòng.
  - `subscription_purchases`: 0 dòng.
  - `subscription_requests`: 0 dòng.
- **Blocker môi trường:** `dotnet-ef` global tool yêu cầu `Microsoft.NETCore.App 10.0.0` chưa cài trên máy (hiện có `8.0.33`).
