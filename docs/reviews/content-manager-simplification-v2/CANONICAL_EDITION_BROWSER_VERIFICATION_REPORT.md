# CANONICAL EDITION BROWSER VERIFICATION REPORT

- **Isolated Backfilled DB:** `StudyAIDb_Clean_b3be5f8ef4a949cf9c951d93c3dd6800` (`http://127.0.0.1:8003` / `http://127.0.0.1:5175`)
- **Student Login & `/student/learn` (`Toán 12`, `sub_math12`):** **PASS** — Hiển thị đủ **6 chương** (`chp_math12_c1`..`chp_math12_c6`, `step_8_shot_1.png`).
- **Open Lesson (`GET /api/v1/curriculum/lessons/{id}`):** **FAIL** — Trả về `404 Not Found` (`"Bài học không tồn tại hoặc chưa được xuất bản."`) cho `les_math12_c1_b1`, `les_math12_c1_b2`, `les_math12_c2_b1`, `les_math12_c6_b1` (`step_18_shot_1.png`), mặc dù `Status = 'published'` trong DB.
