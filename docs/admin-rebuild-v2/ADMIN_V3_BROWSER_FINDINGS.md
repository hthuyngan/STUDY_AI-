# ADMIN V3 BROWSER FINDINGS

## BQA-F01 (P1) — User Detail Drawer đóng ngay khi click chuột bên trong
- **Module:** User Management (`/admin?view=users`)
- **Triệu chứng:** Click chuột vào các tab (`Tài khoản`, `Ví tiền`, `Gói đăng ký`) hoặc nội dung bên trong User Detail drawer làm drawer đóng ngay lập tức.
- **Nguyên nhân:** Full-screen backdrop button (`Đóng chi tiết`) nằm đè hoặc nhận pointer click từ bên trong drawer.
- **Đề xuất sửa (Codex Cloud):** Đặt drawer tách khỏi backdrop button (sibling thay vì child, hoặc `z-index` cao hơn + `stopPropagation`).

## BQA-F02 (P2) — Khối thống kê hỗ trợ bị lặp 4 lần ở trang Thống kê
- **Module:** Statistics (`/admin?view=statistics`)
- **Triệu chứng:** Block `Tổng yêu cầu hỗ trợ / Chưa phản hồi / Đã phản hồi` hiển thị 4 lần.

## BQA-F03 (P3) — Pagination hiển thị `1/NaN` khi danh sách rỗng
- **Module:** Subscriptions (`/admin?view=subscriptions`)
- **Triệu chứng:** Footer hiển thị `yêu cầu 1/NaN` khi `total = 0`.
