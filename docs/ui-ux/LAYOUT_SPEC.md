# LAYOUT_SPEC.md — Layout & Responsive Specification

Tài liệu quy định kích thước, khung bố cục và hành vi Responsive trên các thiết bị của **STUDY_AI**.

## 1. Kích thước chuẩn (Core Dimensions)

- **Sidebar chính**:
  - Mở rộng (Default): `240px`.
  - Thu gọn (Collapsed): `68px` (chỉ hiển thị icon và tooltip).
  - Mobile (Off-canvas): `260px` kèm lớp phủ mờ `#00000040`.
- **Header (Topbar)**:
  - Chiều cao cố định: `64px`.
  - Border dưới: `1px solid var(--sage-border)`.
  - Nền: `#FFFFFF`.
- **Vùng nội dung chính (`app-content-container`)**:
  - Nền: `var(--sage-canvas)` (`#F4F5F0`).
  - Chiều rộng tối đa chuẩn: `1340px` (Container căn giữa).
  - Riêng màn học bài (`LessonView`) và AI Tutor: Mở rộng `100%` với chiều cao tràn màn hình trừ đi header (`calc(100dvh - 64px)`).
  - Padding chuẩn: `24px 28px` trên Laptop, `28px 32px` trên Desktop lớn.

---

## 2. Bố cục Responsive theo Breakpoint

| Thiết bị | Breakpoint | Hành vi Sidebar | Hành vi Topbar | Bố cục Nội dung |
|---|---|---|---|---|
| **Mobile** | `< 768px` (390px - 767px) | Ẩn hoàn toàn, mở qua nút Hamburger, hỗ trợ `MobileBottomNav` 5 nút chính | Header `56px`, gom menu vào dropdown gọn gàng | 1 cột (Full width), card padding `16px`, bảng cuộn ngang |
| **Tablet** | `768px - 1023px` | Thu gọn mặc định (`68px`), mở rộng khi rê chuột hoặc click toggle | Header `64px`, hiển thị tên workspace | Grid 2 cột cho các thẻ thống kê |
| **Laptop** | `1024px - 1399px` | Mở rộng chuẩn `240px` | Header `64px`, đầy đủ thanh tìm kiếm và avatar | Grid 3-4 cột cho thẻ thống kê, bảng dữ liệu full view |
| **Desktop** | `>= 1400px` | Mở rộng chuẩn `240px` | Header `64px`, thanh thông tin hoàn chỉnh | Container căn giữa `1340px` hoặc `1600px` với bài học |

---

## 3. Cấu trúc lồng ghép (Layout Hierarchy)

```
[ AppShell ]
├── [ Sidebar (240px) ]
│   ├── [ Brand Seal: AI TUTOR - TOÁN 12 ]
│   ├── [ Quick Search / Filter ]
│   └── [ Navigation Groups & Items ]
└── [ AppMain (Flex: 1) ]
    ├── [ Topbar (64px) ]
    │   ├── [ Mobile Toggle / Breadcrumb ]
    │   ├── [ Search / Subject Scope ]
    │   └── [ Notification + User Menu ]
    └── [ AppContent (Nền #F4F5F0) ]
        └── [ Page Container (Max-width 1340px) ]
            ├── [ PageHeader (Tiêu đề + Thao tác chính) ]
            └── [ Content Body (Card, DataTable, Grid) ]
```
