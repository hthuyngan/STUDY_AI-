# DESIGN_SYSTEM.md — STUDY_AI Sage Green Design System

## 1. Triết lý thiết kế (Evondev UI/UX Principles)

Hệ thống giao diện **STUDY_AI** được xây dựng theo phong cách hiện đại, tối giản, chuyên nghiệp và thân thiện với học sinh, giáo viên, biên tập viên và quản trị viên Việt Nam:
- **Light Mode mặc định**: Màu sắc sáng dịu mắt, ấm áp, tránh độ chói gắt của nền trắng tinh toàn màn hình.
- **Màu sắc chủ đạo**: **Sage Green (Xanh rêu trầm)** kết hợp **trắng ngà và xám ấm**, mang lại cảm giác tập trung học tập, không mỏi mắt.
- **Ràng buộc thẩm mỹ**: Tuyệt đối không lạm dụng gradient nhiều màu, không dùng glassmorphism bóng bẩy, không dùng shadow nặng nề, không animation thừa thãi.
- **Typography chuẩn tiếng Việt**: **Be Vietnam Pro** làm font sans chính thức, hiển thị dấu thanh và dấu tiếng Việt hoàn hảo, không bị lệch baseline hay đè chữ.

---

## 2. Bảng màu chính thức (Sage Green Palette)

| Mã Token | Hex Code | Tên màu | Vai trò & Ứng dụng |
|---|---|---|---|
| `--sage-primary` | `#52634B` | Sage Primary | Màu thương hiệu chủ đạo, nút chính, active item, điểm nhấn chính |
| `--sage-primary-hover` | `#3F5038` | Sage Dark | Trạng thái hover/active của nút chính, border nhấn, tiêu đề thương hiệu |
| `--sage-secondary` | `#829478` | Sage Secondary | Màu phụ, thẻ tag thứ cấp, biểu đồ, icon phụ |
| `--sage-soft` | `#DCE5D6` | Soft Green | Nền active sidebar, highlight nhẹ, badge thành công nhẹ |
| `--sage-light` | `#EEF2EA` | Light Green | Nền phụ, thẻ phân loại, hover hàng bảng, pill container |
| `--sage-canvas` | `#F4F5F0` | Warm Ivory Background | Nền toàn trang web (không gây lóa mắt) |
| `--sage-surface` | `#FFFFFF` | Surface White | Nền card, nền bảng dữ liệu, nền modal, dropdown |
| `--sage-text` | `#252D25` | Deep Forest Text | Chữ chính (tiêu đề, nội dung bảng, nhãn trường nhập) |
| `--sage-text-muted` | `#697166` | Muted Olive Text | Chữ phụ, mô tả, chú thích, placeholder, breadcrumb |
| `--sage-border` | `#DDE1D8` | Sage Border | Đường viền card, bảng, input, divider (mềm mại, không sắc) |
| `--sage-success` | `#397554` | Forest Success | Trạng thái hoàn thành, đạt chuẩn, điểm cao, đã duyệt |
| `--sage-warning` | `#B58A40` | Warm Ochre Warning | Cần ôn tập, sắp hết hạn, chờ duyệt, cảnh báo |
| `--sage-danger` | `#B44949` | Brick Danger | Điểm yếu, câu trả lời sai, xóa, lỗi hệ thống |

---

## 3. Typography (Be Vietnam Pro)

| Cấp bậc | Font Size | Line Height | Weight | Token áp dụng |
|---|---|---|---|---|
| Page Title (H1) | 26px (1.625rem) | 1.3 | 700 (Bold) | `--text-page-title` |
| Section Title (H2) | 19px (1.1875rem) | 1.35 | 700 (Bold) | `--text-section-title` |
| Card Title (H3) | 17px (1.0625rem) | 1.4 | 600 (Semibold) | `--text-card-title` |
| Body Normal | 15px (0.9375rem) | 1.6 | 400 (Regular) | `--text-body` |
| Secondary / Form | 14px (0.875rem) | 1.5 | 400 / 500 | `--text-secondary` |
| Caption / Badge | 12px (0.75rem) | 1.45 | 500 / 600 | `--text-caption` |
| Code / LaTeX / Formula | 14px (0.875rem) | 1.5 | 400 / 500 | `--font-mono` (JetBrains Mono) |

---

## 4. Spacing & Radius Rules

- **Bo góc (Border Radius)**:
  - Button, Input, Select, Badge: `6px` – `8px` (`--radius-sm`, `--radius-md`).
  - Card, Container, Dialog, Panel: `10px` – `12px` (`--radius-lg`).
  - Modal lớn, Banner: `14px` – `16px` (`--radius-xl`).
  - Pill, Avatar: `9999px` (`--radius-full`).
- **Khoảng cách (Spacing Grid)**:
  - Đơn vị cơ sở: `4px` / `8px` (`--space-1`: 4px, `--space-2`: 8px, `--space-3`: 12px, `--space-4`: 16px, `--space-5`: 20px, `--space-6`: 24px, `--space-8`: 32px).
- **Độ nổi & Viền (Border > Shadow)**:
  - Ưu tiên đường viền `1px solid var(--sage-border)` thay vì đổ bóng đậm.
  - Shadow chỉ dùng mức `--ui-shadow-xs` hoặc `--ui-shadow-sm` cho Card và Dropdown.
