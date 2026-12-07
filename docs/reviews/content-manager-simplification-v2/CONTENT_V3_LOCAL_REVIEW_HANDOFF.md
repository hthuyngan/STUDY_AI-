# Content Manager V3 Local review handoff

Use `feature/content-manager-v3`, with implementation SHA `16181e8529c0c4e0e854ffbf291d2429278ab973`. Review [the Cloud source changes and evidence](CONTENT_V3_SOURCE_REMEDIATION_REPORT.md).

1. Provision a unique isolated `StudyAIDb_Clean_{GUID}` under the repository's DatabaseSafetyGuard procedure. Verify the effective connection database name before startup. Keep `StudyAIDb` protected.
2. Run the targeted integration suite and preserve the TRX. Record the exact commit and results.

   ```sh
   dotnet test backend/tests/StudyAI.IntegrationTests/StudyAI.IntegrationTests.csproj --filter 'FullyQualifiedName~ContentManagementIntegrationTests|FullyQualifiedName~QuestionBankIntegrationTests|FullyQualifiedName~LessonCompositionIntegrationTests|FullyQualifiedName~CurriculumLifecycleIntegrationTests' --logger 'trx;LogFileName=content-v3.trx'
   ```

3. Capture any remaining failures using the request, response, and fixture evidence listed in the source report. Confirm duplicate chapter and lesson attempts return 409, an invalid curriculum or mismatched topic returns 400, and duplicate imports report the expected counters.
4. Run EF pending-model checks, the broader backend regressions and authenticated browser QA against the isolated database. In the browser, exercise unified learning materials and legacy navigation, chapter lifecycle with distinct author and reviewer, chapter/topic selection, question editing, import preview/confirmation, approval and publication, responsive layouts and learner published-only visibility.
5. Rerun the two video verification unit tests with DNS available. Cloud recorded failures for Khan Academy and YouTube even though their HTTP responses are mocked.
6. Record the acceptance verdict and update the findings tracker with independently verified evidence.
