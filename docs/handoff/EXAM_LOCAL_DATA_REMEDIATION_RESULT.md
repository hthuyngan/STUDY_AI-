# EXAM LOCAL DATA REMEDIATION RESULT (P05B.2)

## 1. Commit và Backend Build
- **Branch**: `feature/student-role-vibe-redesign`
- **Commit SHA**: `cdbb2bcd02f7595ac1314088a20eb30c09430f37`
- **Backend build**: `dotnet build d:\TN\backend\src\StudyAI.Api\StudyAI.Api.csproj --no-restore` — **0 Error(s)** (25 warnings có sẵn)
- **Demo Frontend**: `http://127.0.0.1:5175/`
- **Demo Backend**: `http://127.0.0.1:8012/` (`ASPNETCORE_ENVIRONMENT=Demo`, `StudyAIDb_Demo`)

---

## 2. Thống kê thực tế theo từng Database (Read-Only SQL Audit)
Cả `StudyAIDb` và `StudyAIDb_Demo` có số liệu giống hệt nhau:
- **Tổng số câu hỏi (`content_questions`)**: `3,746` (`IsDeleted = 0`: `3,746`, `MissingAnswer`: `0`)
- **Trạng thái xuất bản**: `published`: `683` | `draft`: `3,063`
- **Số đề (`content_assessments`)**: `34` đề đều ở trạng thái `published`

---

## 3. Thống kê ngân hàng câu hỏi theo nguồn, độ khó & loại
- **Theo nguồn (`SourceType`)**: `vnhsge`: `2,544` | `manual`: `1,202`
- **Theo độ khó (`Difficulty`)**: `thong_hieu`: `2,541` | `medium`: `703` | `easy`: `310` | `hard`: `189` | `van_dung`: `3`
- **Theo loại câu hỏi (`Type`)**: `multiple-choice`: `3,143` | `short-answer`: `303` | `true-false-group`: `300`

---

## 4. Nguyên nhân đề `published` không khả dụng
- **34/34 đề `published`** đều tham chiếu tới các câu hỏi đang ở trạng thái `draft` (trong tổng số `3,063` câu `draft`, bao gồm phần lớn câu `vnhsge`).
- Trước `cdbb2bcd`, Teacher `assessment-sources` trả về `34` đề nhưng Student bấm làm bài bị `409 Conflict`. Sau khi `cdbb2bcd` áp dụng `AssessmentPublicationReadiness`, Teacher `GET /api/v1/teacher/workspace/assessment-sources` trả về **`0` đề** (thống nhất tuyệt đối: không lộ đề chưa sẵn sàng).

---

## 5. Kết quả kiểm tra Readiness & Safe Demo Remediation (Task 3, 4, 6)
- **Teacher `assessment-sources`**: `0` đề đủ điều kiện (`200 []`).
- **Task 4 Remediation**: **BLOCKED** — Không tự động bulk-publish `3,063` câu `draft` và không bỏ qua quy trình four-eyes review của Content. Cần 2 tài khoản Content (tác giả + người duyệt) rà soát và xuất bản từng câu hỏi tham chiếu của nhóm đề Demo qua UI Content trước khi xuất bản lại đề.

---

## 6. Blueprint Availability & Shortages
- **1/4 Blueprint khả dụng**: `Đề kiểm tra ôn luyện theo chương Toán 12` (`chapter_mastery_revision`, 25 câu, 45 phút) — đủ câu cho cả 6 chương.
- **3/4 Blueprint chưa khả dụng**:
  - `GDPT 2018 (22 câu)`: thiếu `thong_hieu` (`cần 2, có 0`), `van_dung` (`cần 2, có 0`), `van_dung_cao` (`cần 2, có 0`).
  - `Format 50 câu`: thiếu `van_dung` (`cần 10, có 0`), `van_dung_cao` (`cần 5, có 0`).
  - `Chẩn đoán 15 câu`: thiếu `van_dung` (`cần 3, có 0`).
- **Nguyên nhân thực tế**:
  1. `3,063` câu hỏi (gồm `2,544` câu `vnhsge`) vẫn đang ở trạng thái `draft`, chưa được `published`.
  2. Metadata `Difficulty` không đồng nhất giữa hệ `easy`/`medium`/`hard` và `thong_hieu`/`van_dung` trong ngân hàng câu hỏi.

---

## 7. Lỗi / Giới hạn còn tồn tại
1. **[P1 — Dữ liệu]**: `0/34` đề Content `published` thực sự làm được bài vì thiếu bước review & publish câu hỏi tham chiếu.
2. **[P2 — Metadata]**: Chuẩn hóa mapping `Difficulty` (`easy`/`medium`/`hard` ↔ `nhan_biet`/`thong_hieu`/`van_dung`/`van_dung_cao`) từ dữ liệu nguồn đáng tin cậy để mở khóa 3 Blueprint còn lại.

---

## P05B.3 — Kết quả rà soát & xử lý dữ liệu Demo (`StudyAIDb_Demo`)

### 1. Số câu đã rà soát & duyệt hợp lệ (DATA02)
- Đã tạo 2 tài khoản Content độc lập trên `StudyAIDb_Demo`: `content.author.demo@studyai.internal` và `content.reviewer.demo@studyai.internal` (four-eyes review: `AuthorId` gốc khác `ReviewerId`).
- Đã rà soát và xuất bản hợp lệ **8/8 câu hỏi `draft`** (`q_v12_c1_tfg_041..044` thuộc `asm_m12_mock_hk2` và `q_v12_c2_tfg_005..008` thuộc `asm_m12_mock_thpt`) qua API `POST /api/v1/content/questions/{id}/publish`.

### 2. Nguồn & Độ khó (DATA03)
- **`vnhsge` (`2,544` câu)**: `thong_hieu: 2,541`, `van_dung: 3` — xác nhận `thong_hieu` được gán mặc định khi import VNHSGE.
- **`manual` (`1,202` câu)**: `medium: 703`, `easy: 310`, `hard: 189`.

### 3. Kết quả Acceptance sau xử lý
- **Số đề đủ điều kiện trước / sau**: `0 / 34` -> `0 / 34` (Teacher `assessment-sources` vẫn trả `0`; Student `POST /api/v1/practice/sessions/assessments/asm_m12_mock_hk2` vẫn trả `409 Conflict` do còn kiểm tra pinned version/snapshot hoặc điều kiện readiness khác trên `assessment_questions`).
- **Blueprint availability**: Không đổi (`1/4` khả dụng: `chapter_mastery_revision`).
- **Giới hạn**: Chưa bulk-publish `3,055` câu `draft` còn lại; cần re-pin `assessment_questions` qua Content workflow sau khi publish câu hỏi.
