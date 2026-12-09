# G02 Workflow Matrix

| Workflow | Description | Status | Evidence |
| --- | --- | --- | --- |
| G02.00 | QA Environment, Change Password & Auth Closure (`AuthIntegrationTests` 16/16) | PASS | [g02_cross_role_e2e.log](file:///d:/TN/docs/reviews/global-integration/evidence/g02/g02_cross_role_e2e.log), [g02_auth_closure.trx](file:///d:/TN/docs/reviews/global-integration/evidence/g02/g02_auth_closure.trx) |
| G02.01 | Content Manager -> Student (Draft hidden, Published readable, Progress persisted) | PASS | [g02_cross_role_e2e.log](file:///d:/TN/docs/reviews/global-integration/evidence/g02/g02_cross_role_e2e.log) |
| G02.02 | Content Manager -> Teacher (Published Math 12 assessment sources) | PASS | [g02_cross_role_e2e.log](file:///d:/TN/docs/reviews/global-integration/evidence/g02/g02_cross_role_e2e.log), [g02_remediation_e2e.log](file:///d:/TN/docs/reviews/global-integration/evidence/g02/g02_remediation_e2e.log) |
| G02.03 | Teacher -> Admin -> Student Course Lifecycle & IDOR | PASS | [g02_course_lifecycle.json](file:///d:/TN/docs/reviews/global-integration/evidence/g02/g02_course_lifecycle.json) |
| G02.04 | Teacher -> Student Classroom & Ownership | PASS | [g02_cross_role_e2e.log](file:///d:/TN/docs/reviews/global-integration/evidence/g02/g02_cross_role_e2e.log) |
| G02.05 | Assignment Lifecycle (Create, Submit, Grade 9.5, Read Score) | PASS | [g02_assignment_lifecycle.json](file:///d:/TN/docs/reviews/global-integration/evidence/g02/g02_assignment_lifecycle.json) |
| G02.06 | Examination Lifecycle (Content API fixture, Before/After `publishResults`, Score `1/1`, IDOR) | PASS | [g02_exam_before_publish.json](file:///d:/TN/docs/reviews/global-integration/evidence/g02/g02_exam_before_publish.json), [g02_exam_after_publish.json](file:///d:/TN/docs/reviews/global-integration/evidence/g02/g02_exam_after_publish.json) |
| G02.07 | Learning Analytics (Student, Teacher `averageMasteryPercent: 97.5`, Admin real data) | PASS | [g02_analytics_summary.json](file:///d:/TN/docs/reviews/global-integration/evidence/g02/g02_analytics_summary.json) |
| G02.08 | Cross-role Support (Ticket create, Admin status update, SMTP fail-closed `503`, Learner follow-up, IDOR `403`) | PASS (SMTP reply -> G03) | [g02_support_lifecycle.json](file:///d:/TN/docs/reviews/global-integration/evidence/g02/g02_support_lifecycle.json) |
| G02.09 | Database Integrity on Isolated DB | PASS | [g02_db_integrity.log](file:///d:/TN/docs/reviews/global-integration/evidence/g02/g02_db_integrity.log) |
