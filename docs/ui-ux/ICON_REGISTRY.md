# ICON_REGISTRY.md — Lucide React Unified Icon Registry

Tài liệu chuẩn hóa toàn bộ Icon trong hệ thống **STUDY_AI**.

## 1. Nguyên tắc sử dụng Icon

- **Thư viện chính thức**: `lucide-react`. Import trực tiếp từ mã nguồn TypeScript.
- **Tuyệt đối cấm**:
  - Không dùng ảnh AI-generated hoặc emoji để làm icon chức năng.
  - Không dùng PNG / JPG / WebP làm icon giao diện.
  - Không tự vẽ icon bằng CSS tricks (border/clip-path).
- **Kích thước & Nét vẽ chuẩn**:
  - **Sidebar navigation**: `size={20}`, `strokeWidth={1.8}`.
  - **Button / Menu item**: `size={16}` – `18`, `strokeWidth={1.8}`.
  - **Header / Toolbar**: `size={18}` – `20`, `strokeWidth={1.8}`.
  - **Inline Badge / Tag**: `size={13}` – `14`, `strokeWidth={1.8}`.
  - **StatCard header**: `size={20}` – `22`, `strokeWidth={1.8}`.

---

## 2. Bảng phân bổ Icon theo phân hệ

### A. Navigation & Khung ứng dụng
| Chức năng | Component Icon | Tên Icon trong mã nguồn |
|---|---|---|
| Thương hiệu chính | Mũ tốt nghiệp | `GraduationCap` |
| Tổng quan / Dashboard | Grid ứng dụng | `LayoutDashboard` / `LayoutGrid` |
| Tìm kiếm | Kính lúp | `Search` |
| Đóng / Hủy | Dấu chéo | `X` |
| Thu gọn sidebar | Mũi tên trái/phải | `ChevronLeft` / `ChevronRight` |
| Thông báo | Chuông | `Bell` |
| Hồ sơ người dùng | Người dùng | `User` |
| Đăng xuất | Cửa thoát | `LogOut` |

### B. Học tập & Học sinh (Student)
| Chức năng | Component Icon | Tên Icon trong mã nguồn |
|---|---|---|
| Lộ trình học | Đường dẫn / Milestone | `Compass` / `Milestone` |
| Bài học Toán 12 | Sách mở | `BookOpen` |
| Luyện tập trắc nghiệm | Mục tiêu | `Target` |
| Đề thi thử & Kiểm tra | Danh sách kiểm tra | `ClipboardCheck` |
| AI Gia sư | Robot / Trợ lý | `Bot` |
| Sổ tay học tập | Cuốn sổ ghi chép | `BookMarked` / `FileText` |
| Công thức Toán | Hàm số / Biểu thức | `Binary` / `Sigma` / `Calculator` |
| Thành tích / Cúp | Cúp / Huy hiệu | `Award` / `Trophy` |

### C. Quản lý nội dung (Content Manager)
| Chức năng | Component Icon | Tên Icon trong mã nguồn |
|---|---|---|
| Cấu trúc chương / bài | Các tầng lớp | `Layers` |
| Ngân hàng câu hỏi | Dấu hỏi tròn | `HelpCircle` |
| Ngân hàng đề thi | File kiểm tra | `FileCheck` |
| Nhập dữ liệu (Import) | Tải lên | `Upload` |
| Xuất bản (Publish) | Chia sẻ / Gửi | `Send` / `CheckCircle2` |
| Tài liệu học liệu | File tài liệu | `FileText` |
| Kho tri thức RAG | Vi xử lý / Tri thức | `Cpu` |

### D. Giảng dạy (Teacher)
| Chức năng | Component Icon | Tên Icon trong mã nguồn |
|---|---|---|
| Quản lý lớp học | Nhóm học sinh | `GraduationCap` / `Users` |
| Giao bài tập | Bài viết giao việc | `FileText` |
| Chấm điểm / Sổ điểm | Bảng xếp hạng | `Award` |
| Phân tích học sinh | Biểu đồ cột | `BarChart3` |
| AI Trợ giảng | Chip thông minh | `Cpu` / `Sparkles` |

### E. Quản trị hệ thống (Admin)
| Chức năng | Component Icon | Tên Icon trong mã nguồn |
|---|---|---|
| Quản lý người dùng | Nhóm người | `Users` |
| Phân quyền & Vai trò | Khiên bảo vệ | `Shield` |
| Quản lý gói đăng ký | Thẻ tín dụng | `CreditCard` |
| API & Mô hình AI | Vi mạch | `Cpu` / `Server` |
| Nhật ký hệ thống | Đồng hồ lịch sử | `History` |
| Cài đặt | Bánh răng | `Settings` |
| Hỗ trợ & Ticket | Tin nhắn | `MessageSquare` |
