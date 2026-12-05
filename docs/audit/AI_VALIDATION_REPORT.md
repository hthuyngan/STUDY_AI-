# AI Tutor validation and capability audit

Date: 2026-12-04 UTC  
Status: SOURCE REVIEW ONLY — live provider/model outputs were not generated in this environment. No AI response is fabricated as test evidence.

| Task | Source evidence | Finding | Verification still needed |
|---|---|---|---|
| AI01 Provider configuration | `Features/AI/AiProviderManagement.cs`, `AiProviderManagement` UI, `docs/operations/AI_PROVIDER_MANAGEMENT.md` | Provider configs use encrypted keys, write-only key controls, model discovery, bounded provider checks, generation verification and runtime routing. Legacy static OpenAI status now reports unverified/not ready. | .NET tests and authorized live provider check after .NET/GitHub credentials and test credentials are available. No real key was used. |
| AI02 Tutor pedagogy | `AiTutorService.cs` prompt builder; `AiHintService.cs`; `StudentAiTutorPage.tsx`; `MathRenderer.tsx` | Source includes Socratic hint and step-by-step modes, answer-leak prevention, and KaTeX/LaTeX rendering paths. This does not establish mathematical correctness of generated answers. | Run existing AI/math unit suite and evaluate representative grade-12 prompts against an authorized live provider; retain prompt/output evidence with privacy controls. |
| AI03 Conversations | `AiChatController.cs`, `AiTutorService.cs`, conversation entities | Conversation CRUD, message history and user-scoped API paths are present. | Verify ownership, retention/reset semantics, token limits, cancellation and multi-turn context under integration tests. |
| AI04 Retrieval and grounding | `AiTutorService.cs` knowledge context lookup, AI knowledge source/chunk entities | Retrieval code exists and source labels are assembled; inspected search is lexical token matching, not evidence of semantic retrieval or proven grounding. | Evaluate recall/precision/citations, tenant isolation and prompt-injection resistance. Do not claim RAG quality without measurements. |
| AI05 Mastery and recommendations | Student adaptive learning/analytics APIs and existing learning analytics services | Uses persisted practice/assessment evidence in existing learning workflows. | Verify learner ownership and recommendation accuracy with test datasets; no synthetic user metrics. |
| AI06 Content generation | Teacher AI assistant and `AiLessonAuthoringService.cs`, content workflow/review APIs | Generation support and human review workflow exist in source. | Validate generated answers and ensure generated content remains draft until approved; execute tests when .NET is available. |
| AI07 Image/OCR | Search for OCR, image-input, multimodal or vision implementation in `Features/AI` and learner tutor UI found none. | NOT IMPLEMENTED in reviewed AI feature surface. Do not present image/OCR support. | Requires an explicitly supported provider path, upload safety/privacy design, bounded cost policy and authorized tests before claiming capability. |
| AI08 Operations and telemetry | `AiUsageService.cs`, AI admin UI, provider-management endpoints | Usage logging, quota, provider administration and logs exist in source. | Verify token/cost fields, redaction, access controls, failure counters and quality metrics against runtime data. |

## Environment limitations

- `dotnet` is unavailable, so source-level assertions and existing tests could not run.
- No operator-supplied model key was available or used; generation correctness, provider connectivity and billing/quota remain unverified.
- The report records inspected implementation paths, not acceptance of the unverified runtime behavior.
