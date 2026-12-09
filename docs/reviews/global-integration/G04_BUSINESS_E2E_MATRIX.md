# G04 Cross-Role Business E2E Matrix (Workflows A–G)

Executed via Playwright (`g04_business_e2e.mjs`) against `StudyAIDb_Clean_65b0aa3a62b54df7bf221ce28a16f54a`.

| Workflow | Flow & Cross-Role Verification | Linked IDs & State | Status |
|---|---|---|---|
| **A** | Content Manager publishes Toán 12 lesson -> Student opens lesson, KaTeX renders (`9` nodes), progress/bookmark persists after reload | `les_0ab3f4796e9147dc950b57d63009b7bf` | **Business E2E PASS** |
| **B** | Teacher creates course & submits -> Admin approves in `/admin?view=courses` -> Student sees approved course in `/student/courses` | `crs_8c4a7434ecc74e11be62b3468842eb27` | **Business E2E PASS** |
| **C** | Teacher creates classroom & assigns homework -> Student submits -> Teacher grades `9.5` -> Student sees `9,5` after reload | `asg-2a93ff60` (`subStatus=201`, `gradeOk=true`) | **Business E2E PASS** |
| **D** | Teacher creates exam from published assessment -> Student finalizes attempt (`pending_release`) -> Teacher publishes -> Student sees `scoreRaw=1` | `texam-84032781aeb94ea1816a7736bde8c4c4` | **Business E2E PASS** |
| **E** | Student creates VietQR top-up (`120.000đ`) -> Admin confirms -> Student buys `g04_pro_452862` (`99.000đ`) -> Active subscription & balance `21.000đ` on `/student/subscription` | `pay_b15a0d77722f4adba3e4daecd911a8b2` | **Business E2E PASS** |
| **F** | Student creates support ticket -> Admin replies via SMTP local sink (`127.0.0.1:2525`) -> Student reads reply & SMTP sink captured message | `tkt_c14599e7b4514e5db69822f57e4259b3` | **Business E2E PASS** |
| **G** | Admin saves/tests/activates AI mock provider (`127.0.0.1:8011`) -> Student chats in `/student/ai-tutor` -> AI reply rendered & quota incremented (`usedBefore=2`, `usedAfter=3`) | `mock-math12-tutor` | **Business E2E PASS** |
