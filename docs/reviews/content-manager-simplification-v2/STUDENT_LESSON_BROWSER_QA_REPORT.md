# STUDENT LESSON BROWSER QA REPORT (`SL05`)

- **Environment:** `http://127.0.0.1:5175` -> `http://127.0.0.1:8003` (`StudyAIDb_Clean_b3be5f8ef4a949cf9c951d93c3dd6800`)
- **Student Login & `/student/learn` (`sub_math12`, 6 chapters):** **PASS** (`step_12_shot_1.png`).
- **4 Target Lessons:**
  - `les_math12_c1_b1` (`Bài 1: Tính đơn điệu của hàm số`): **PASS** (200 OK, 54 KaTeX formulas, `step_14.png`).
  - `les_math12_c1_b2` (`Bài 2: Cực trị của hàm số`): 200 OK, 43 KaTeX formulas, nhưng ghi nhận nội dung bài học (sections 1–8) bị lệch sang GTLN–GTNN và 1 công thức dài bị tràn ngang (`step_18_shot_1.png`).
  - `les_math12_c2_b1` (`Bài 6: Vectơ trong không gian`): **PASS** (200 OK, 29 KaTeX formulas, `step_20_shot_1.png`).
  - `les_math12_c6_b1` (`Bài 18: Xác suất có điều kiện`): **PASS** (200 OK, 33 KaTeX formulas, `step_22_shot_1.png`).
- **Errors:** **0** API 4xx/5xx errors; **0** first-party console errors.
