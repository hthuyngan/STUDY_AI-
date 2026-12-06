# MACHINE_MIGRATION_GUIDE.md — Hướng dẫn chuyển dự án AITutor (STUDY_AI) sang máy mới

Tài liệu này hướng dẫn cài đặt môi trường, clone repository, khôi phục database `StudyAIDb`, cấu hình biến môi trường/secrets và khởi chạy Frontend + Backend trên máy tính mới.

> **Lưu ý bảo mật:** Không lưu giá trị secrets thật (API Key, mật khẩu SQL, JWT Secret, thông tin ngân hàng/VietQR) vào Git hoặc tài liệu này. Các file chứa secrets phải được sao chép riêng qua kênh an toàn (USB, ổ cứng ngoài, hoặc password manager).

---

## 1. Yêu cầu phần mềm trên máy mới

- **Git** (2.40+)
- **.NET SDK 10.0** (`net10.0`)
- **Node.js 20+ LTS** & **npm**
- **SQL Server** (Express hoặc Developer Edition, ví dụ `.\SQLEXPRESS`) + **SQL Server Management Studio (SSMS)** hoặc `sqlcmd`

---

## 2. Clone Repository

```bash
git clone -b feature/aitutor-payment-wallet-vietqr https://github.com/hthuyngan/STUDY_AI-.git
cd STUDY_AI-
```

---

## 3. Dữ liệu & cấu hình cần chuyển riêng từ máy cũ

Sao chép các thành phần sau từ máy cũ sang đúng vị trí tương ứng trên máy mới (không nằm trên Git):

1. **Database Backup:**
   - `backups/StudyAIDb_migration_20261206.bak` (~109.87 MB)
2. **File biến môi trường Backend (chứa secrets):**
   - `backend/.env` (tham khảo cấu trúc từ `backend/.env.example`)
   - Các secret cần điền/kiểm tra: `ConnectionStrings__DefaultConnection`, `Jwt__Key` / `JWT_SECRET`, `Gemini__ApiKey` / AI Provider keys, cấu hình VietQR / Payment / SMTP (nếu có).
3. **Dữ liệu Upload & Media tĩnh:**
   - `backend/src/StudyAI.Api/wwwroot/` (1,371 files: ảnh, tài liệu, media upload của người dùng/nội dung).
4. **Gói release / output cá nhân (tùy chọn):**
   - `release/STUDY_AI-v1.0.0-graduation.zip` (nếu cần lưu trữ bản đóng gói).

---

## 4. Khôi phục Database `StudyAIDb` trên SQL Server

### Cách 1: Dùng `sqlcmd` (PowerShell)

Kiểm tra tên logical file trong bản backup (nếu đường dẫn ổ đĩa trên máy mới khác máy cũ):

```powershell
sqlcmd -S ".\SQLEXPRESS" -E -C -Q "RESTORE FILELISTONLY FROM DISK = N'D:\TN\backups\StudyAIDb_migration_20261206.bak';"
```

Khôi phục database (điều chỉnh đường dẫn `MOVE` nếu thư mục `DATA` của SQL Server trên máy mới khác):

```powershell
sqlcmd -S ".\SQLEXPRESS" -E -C -Q "RESTORE DATABASE [StudyAIDb] FROM DISK = N'D:\TN\backups\StudyAIDb_migration_20261206.bak' WITH REPLACE, RECOVERY;"
```

### Cách 2: Dùng SSMS (SQL Server Management Studio)
1. Mở SSMS, kết nối vào `.\SQLEXPRESS`.
2. Chuột phải **Databases** -> **Restore Database...**.
3. Chọn **Device** -> trỏ tới `StudyAIDb_migration_20261206.bak`.
4. Kiểm tra tab **Files** (đảm bảo đường dẫn `.mdf` và `.ldf` hợp lệ trên máy mới) -> nhấn **OK**.

---

## 5. Cấu hình môi trường & Secrets

1. Đặt file `backend/.env` đã chuyển từ máy cũ vào thư mục `backend/`.
2. Nếu tạo mới từ mẫu:
   ```powershell
   Copy-Item backend\.env.example backend\.env
   ```
   Sau đó điền đầy đủ `ConnectionStrings__DefaultConnection` (trỏ tới `.\SQLEXPRESS`, `Database=StudyAIDb`) và các API key/secrets cần thiết.
3. Đảm bảo thư mục `backend/src/StudyAI.Api/wwwroot/` đã được copy đầy đủ.

---

## 6. Cài đặt dependencies & Khởi chạy

### Backend (.NET 10)

```powershell
cd backend
dotnet restore
dotnet build
dotnet run --project src/StudyAI.Api/StudyAI.Api.csproj
```

Kiểm tra unit tests:
```powershell
dotnet test tests/StudyAI.UnitTests/StudyAI.UnitTests.csproj --no-restore
```

### Frontend (React + Vite + TypeScript)

```powershell
cd frontend
npm install
npm run dev
```

Kiểm tra lint & production build:
```powershell
npm run lint
npm run build
```
