# Demo Data Dependency Mapping Report

## 1. Curriculum ID Mapping (Source -> `StudyAIDb`)
All demo lesson and assessment references were mapped to equivalent published Toán 12 GDPT 2018 records in `StudyAIDb` without modifying or overwriting `StudyAIDb`'s existing curriculum (`6` chapters, `19` lessons, `3,746` questions, `34` assessments):

| Source Demo Lesson / Assessment | Topic | Target `StudyAIDb` ID |
|---|---|---|
| `les_fa0f406c7c8e4629b930fdb583558f38` (Bài 1: Tính đơn điệu và cực trị) | Ứng dụng đạo hàm | `les_math12_c1_b1` |
| `les_eedc47f9fe334a58a9ac8cd8e1596e99` (Bài 2: Nguyên hàm và tích phân) | Nguyên hàm & tích phân | `les_math12_c4_b1` |
| `les_46fbe66536c64329842f979495592e0a` (Bài 3: Mặt phẳng Oxyz) | Hình học không gian Oxyz | `les_math12_c5_b1` |
| `les_6a45f5cde17f4b5a94d1c199105c32e5` (Bài 4: Xác suất có điều kiện) | Xác suất có điều kiện | `les_math12_c6_b1` |
| `les_3a172664d1a34496881385c611a0502d` (Bài 5: Ôn tập tổng hợp THPT) | Ôn tập Toán 12 | `les_math12_c1_b2` |
| `asm_d1fde03c943f4ae9aeb4a54192b22186` (Đề CH1_DAOHAM) | Đề Chương 1 | `asm_m12_c1` |
| `asm_a04dc29d772e4ef4aeaecd98738ce250` (Đề CH2_TICHPHAN) | Đề Chương 4 (Nguyên hàm) | `asm_m12_c4` |
| `asm_93beb2bf55114d908264472ef6fef3b2` (Đề CH3_OXYZ) | Đề Chương 5 (Oxyz) | `asm_m12_c5` |
| `asm_bca605aa9e584dd0bcf481df83bb129e` (Đề CH4_XACSUAT) | Đề Chương 6 (Xác suất) | `asm_m12_c6` |
| `asm_35c09df1d6f54bf48b8e27b5c83de743` (Đề CH5_ONTAP_THPT) | Đề Chương 2 | `asm_m12_c2` |

## 2. Unmapped / Excluded Dependencies
- **`assessment_responses` (88 rows)**: Excluded because they reference UAT-generated question IDs (`qst_*`) that do not exist in `StudyAIDb`. Per data integrity rules, attempt responses were NOT attached to different questions.
- **`TeacherProfiles`**: `0` rows existed in Source; teachers hold active `teacher` role in `users`.
- **Financial & Config Entities**: `wallets` created at `0 VND`; `wallet_transactions`, `payment_orders`, `user_subscriptions`, `bank_account_configs`, and `system_settings` excluded.
