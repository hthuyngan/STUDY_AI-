# G04 Responsive & Visual QA Report

Verified across all 4 roles at **Desktop (`1440x900`)**, **Tablet (`768x1024`)**, and **Mobile (`375x812`)** (`g04_routes_responsive.json`).

| Role | Viewports Tested | Horizontal Overflow | UTF-8 Vietnamese | KaTeX | Screenshots |
|---|---|---|---|---|---|
| **Admin** | `1440x900` (10 routes), `768x1024` (3), `375x812` (3) | `0px` across all 16 checks | `utf8Ok=true` | N/A | `g04_admin_desktop_1440.png`, `g04_admin_768x1024.png`, `g04_admin_375x812.png`, `g04_admin_finance_1440.png`, `g04_admin_ai_1440.png` |
| **Content Manager** | `1440x900` (7 routes), `768x1024` (3), `375x812` (3) | `0px` across all 13 checks | `utf8Ok=true` | Checked | `g04_content_desktop_1440.png`, `g04_content_768x1024.png`, `g04_content_375x812.png` |
| **Teacher** | `1440x900` (10 routes), `768x1024` (3), `375x812` (3) | `0px` across all 16 checks | `utf8Ok=true` | N/A | `g04_teacher_desktop_1440.png`, `g04_teacher_768x1024.png`, `g04_teacher_375x812.png` |
| **Student** | `1440x900` (11 routes), `768x1024` (3), `375x812` (3) | `0px` across all 17 checks | `utf8Ok=true` | `9` `.katex` elements | `g04_student_desktop_1440.png`, `g04_student_learn_katex_1440.png`, `g04_student_subscription_1440.png`, `g04_student_ai_tutor_1440.png`, `g04_student_768x1024.png`, `g04_student_375x812.png` |

**Total**: **62/62** viewport/overflow checks + KaTeX check **Visual QA PASS**.
