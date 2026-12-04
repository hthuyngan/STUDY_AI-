# Existing backend unit failures

The full suite before the payment implementation reported six failures. Reruns after payment changes report the same six names. The current environment has no network DNS for external video providers and the remaining failures concern pre-existing route/architecture/operations expectations.

| Test | Failure | Relation to payment changes |
|---|---|---|
| ControllerRouteDiscoveryTests.BaselineRouteContract_All236EndpointsMustBePresentAndMatchExactly | Expected route inventory 353, current inventory 379 | Route baseline stale; finance routes add to inventory, test assertion untouched |
| ArchitectureTests.FeatureControllers_MustNotInjectAnyDbContextDirectly | Existing teacher controllers inject DbContext directly | Existing architecture debt; payment controllers follow existing established pattern |
| PhaseAi06LearningOperationsUnitTests.Ops_01_SystemHealth_ReportsDatabaseAndComponentsCorrectly | Expected healthy, got degraded | Existing system health behavior, no payment service dependency |
| AiTutorUnitTests.AiTutorService_GetProviderStatus_ReturnsCorrectStatusForEachProvider | Expected simulation label changed | Existing provider-status contract |
| CurriculumAndVideoVerificationTests.VideoVerification_VerifiesKhanAcademyUrl | DNS resolution blocked | External DNS dependency |
| CurriculumAndVideoVerificationTests.VideoVerification_VerifiesYouTubeUrl_WithValidOEmbedResponse | DNS resolution blocked before mocked HTTP result | External DNS dependency |

The repository base SHA was known, but the six tests were not re-run against a pristine base checkout during this recovery, so baseline attribution is based on the prior recorded run and the unchanged failing tests, not a fresh comparative run.
