# UAT Content Manager Report

- **Accounts**: `content@studyai.internal` (Author), `content2_uat@studyai.internal` (Four-eyes reviewer)
- **Scope**: Toán 12 GDPT 2018 (`sub_math12`)
- **Result**: **7/7 PASS**, `ConsoleErrors=0`, `PageErrors=0`, `Http5xx=0`

| Function | Actual Action | Expected | Actual Result | Status | Screenshot |
|---|---|---|---|---|---|
| Overview | Logged in & viewed `/content/overview` | Curriculum & question KPIs shown | Displayed overview metrics | PASS | [uat_content_overview.png](evidence/screenshots/uat_content_overview.png) |
| Learning Materials (5 Chapters, 5 Topics, 5 Lessons) | Created, approved, published 5 Toán 12 chapters/lessons with KaTeX; inspected `Bài học & Học liệu` & `Cấu trúc học liệu` tabs | 5 published lessons & 5 chapters visible | All 5 lessons & 5 chapters visible with KaTeX | PASS | [uat_content_materials.png](evidence/screenshots/uat_content_materials.png) |
| Question Bank (MC + T/F) | Created 10 Toán 12 questions (multiple-choice & true-false) with explanations; four-eyes approved & published | 10 published questions in bank | Listed & searchable in `/content/questions` | PASS | [uat_content_questions.png](evidence/screenshots/uat_content_questions.png) |
| Assessments (Attach, Readiness, Publish) | Attached 2 matching questions per assessment, clicked `Kiểm tra điều kiện` & `Xuất bản` in UI, reloaded | `pubCount >= 5` after reload | `pubCount=5` (`Đã xuất bản`) | PASS | [uat_content_assessments.png](evidence/screenshots/uat_content_assessments.png) |
| Import Review | Opened `/content/import-review` | Import review queue rendered | Queue UI rendered cleanly | PASS | [uat_content_import.png](evidence/screenshots/uat_content_import.png) |
| Knowledge Sources | Opened `/content/knowledge-sources` | Math 12 knowledge sources listed | Knowledge sources rendered | PASS | [uat_content_knowledge.png](evidence/screenshots/uat_content_knowledge.png) |
| Support | Opened `/content/support` | Support page rendered | Support page rendered | PASS | — |
