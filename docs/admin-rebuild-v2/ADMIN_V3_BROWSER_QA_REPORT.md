# ADMIN V3 BROWSER QA REPORT

- **Branch:** `feature/admin-v2-frontend` (`3a6fa07a`)
- **Environment:** Backend `http://127.0.0.1:5055` (`Testing`, `StudyAIDb_Clean_3bdfbb53cc68435983d7e6adc2b85ed4`), Frontend `http://127.0.0.1:5173` (`AI_TUTOR_API_ORIGIN=http://127.0.0.1:5055`).
- **Console Errors:** 0
- **API 4xx/5xx Errors:** 0

## Kết quả theo Route (1440x900)
- **Login (`/login`) & Sidebar:** **PASS** — Đăng nhập `admin@studyai.internal` thành công; 10 menu Admin hiển thị, menu `Phân quyền` đã ẩn.
- **Dashboard (`/admin`):** **PASS** (cosmetic: Y-axis ticks `1, 1, 1, 0, 0` khi max = 0).
- **User Management (`/admin?view=users`):** **FAIL (P1)** — Tìm kiếm/lọc PASS, nhưng click chuột vào bất kỳ vị trí nào trong User Detail drawer đều đóng drawer ngay lập tức do backdrop button (`Đóng chi tiết`) chặn pointer events. Dùng bàn phím (`Tab`/`Enter`) vẫn mở được 4 tab (`Hồ sơ`, `Tài khoản`, `Ví tiền`, `Gói đăng ký`).
- **Subscriptions (`/admin?view=subscriptions`):** **PASS** (minor P3: `yêu cầu 1/NaN` khi total = 0).
- **Finance (`/admin?view=finance`):** **PASS** — 7 sub-tabs (`Tổng quan`, `Giao dịch`, `Nạp VietQR`, `Ví người dùng`, `Hoàn tiền`, `Cấu hình ngân hàng`, `Đối soát & nhật ký`) hoạt động; không có nút execute refund.
- **Teacher Courses (`/admin?view=courses`):** **PASS**.
- **API & Model AI (`/admin?view=ai`):** **PASS** (UI danh sách provider, masked key, model selector). Live AI **BLOCKED** (thiếu API Key thật).
- **Statistics (`/admin?view=statistics`):** **FAIL (P2)** — Khối thống kê hỗ trợ bị lặp 4 lần.
- **Support (`/admin?view=support`), Audit (`/admin?view=audit`), Settings (`/admin?view=settings`):** **PASS** (Settings: textarea `Mô tả hệ thống` hơi hẹp).

## Responsive QA (`1440x900`, `768x1024`, `375x812`)
- **PASS** trên Dashboard, User Management, Finance: không có horizontal overflow ngoài vùng bảng cuộn; mobile menu hoạt động tốt.

## Screenshots
Lưu tại `C:\Users\nguyen\.gemini\antigravity\brain\ff52014b-03f2-4ca7-aac7-2827e577c967\browser_sandbox\screenshots\` (`step_20_shot_1.png` .. `step_55_shot_7.png`).
