# BACKEND TEST REPORT — ADMIN V2

- **Build (`StudyAI.Api`):** Pass (`net10.0`, 0 errors).
- **Unit Tests (`StudyAI.UnitTests`):** Pass 404/404 (0 failed, 0 skipped).
- **Integration Tests (`StudyAI.IntegrationTests`):**
  - 283/289 Passed.
  - 6/289 Failed (`FinancialConcurrencyIntegrationTests` x5, `FinancialSchemaIntegrationTests` x1) do `DatabaseSafetyGuard.EnsureSafeTestDatabase` yêu cầu connection string cho DB kiểm thử cô lập `StudyAIDb_E2E` (chưa cấu hình trong môi trường chạy lệnh).
