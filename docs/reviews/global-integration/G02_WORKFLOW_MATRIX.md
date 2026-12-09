# G02 Workflow Matrix

| Workflow | Description | Status | Evidence |
| --- | --- | --- | --- |
| G02.00 | QA Environment & Change Password | PASS | [g02_cross_role_e2e.log](file:///d:/TN/docs/reviews/global-integration/evidence/g02/g02_cross_role_e2e.log) |
| G02.01 | Content Manager -> Student (Draft hidden, Published readable, Progress persisted) | PASS | [g02_cross_role_e2e.log](file:///d:/TN/docs/reviews/global-integration/evidence/g02/g02_cross_role_e2e.log) |
| G02.02 | Content Manager -> Teacher (Published Math 12 assessment sources) | PASS | [g02_cross_role_e2e.log](file:///d:/TN/docs/reviews/global-integration/evidence/g02/g02_cross_role_e2e.log) |
| G02.03 | Teacher -> Admin -> Student Course Lifecycle & IDOR | PASS | [g02_course_lifecycle.json](file:///d:/TN/docs/reviews/global-integration/evidence/g02/g02_course_lifecycle.json) |
| G02.04 | Teacher -> Student Classroom & Ownership | PASS | [g02_cross_role_e2e.log](file:///d:/TN/docs/reviews/global-integration/evidence/g02/g02_cross_role_e2e.log) |
| G02.05 | Assignment Lifecycle (Create, Submit, Grade, Read Score) | PASS | [g02_assignment_lifecycle.json](file:///d:/TN/docs/reviews/global-integration/evidence/g02/g02_assignment_lifecycle.json) |
| G02.06 | Examination Lifecycle (Create, Publish, Attempt, Finalize, Publish Results) | FAIL (after-publish `scoreScaled` null) | [g02_exam_before_publish.json](file:///d:/TN/docs/reviews/global-integration/evidence/g02/g02_exam_before_publish.json) |
| G02.07 | Learning Analytics | NOT RUN | — |
| G02.08 | Cross-role Support | NOT RUN | — |
| G02.09 | Database Integrity on Isolated DB | PASS | [g02_db_integrity.log](file:///d:/TN/docs/reviews/global-integration/evidence/g02/g02_db_integrity.log) |
