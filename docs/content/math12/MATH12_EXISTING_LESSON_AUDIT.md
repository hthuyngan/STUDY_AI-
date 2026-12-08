# Existing Math 12 Lesson Audit (MC03, initial content-level pass)

- Date: 2026-12-08 (Asia/Bangkok); read-only inspection of all 19 canonical lesson rows and their intro/definitions/formulas/examples/notes/summary fields.
- No content changed. This is an initial audit, not four-eyes approval; full content blocks and complete JSON formulas still require validation.
- Status meanings: `INCOMPLETE` = conditions/notation/examples need fuller review; `NEEDS_SOURCE_VERIFICATION` = scope not checked against primary text. No lesson earns PASS on this limited sample.

## Findings from sampled fields

| Lesson | Status | Finding and evidence | Recommended follow-up |
|---|---|---|---|
| `les_math12_c1_b2` Cực trị của hàm số | NEEDS_BLOCK_RECONCILIATION | Current inspected fields focus on local extrema. GTLN–GTNN appears in `les_math12_c1_b3`, so the inherited mismatch allegation is not confirmed by these fields. | Inspect all content blocks and revision/history records; close only when exact source of prior mismatch is understood. |
| `les_math12_c1_b4` Đường tiệm cận | INCOMPLETE | Note says a rational function of degree 2/1 “always” has one vertical and one oblique asymptote. The supplied example is degree 1/1 and has a vertical and horizontal asymptote, so it does not demonstrate the note. Cancellation/domain conditions are not addressed. | State degree and reduced-form conditions precisely; add separate examples for horizontal and oblique cases. |
| `les_math12_c3_b1` Khoảng biến thiên và khoảng tứ phân vị | INCOMPLETE | Grouped quartile formula uses `u_m`, `C`, `n_m` without defining them in the inspected payload. | Define lower class boundary, cumulative frequency before class and class frequency; verify the chosen interpolation convention and work a full table. |
| `les_math12_c5_b2` Phương trình đường thẳng | INCOMPLETE | Symmetric form is correctly restricted to nonzero direction components (`abc ≠ 0`); no sampled example covers a zero component. | Add a parametric example with one zero direction component to show why the parametric form is general. The condition itself is not an error. |
| `les_math12_c5_b3` Công thức tính góc | NEEDS_DEFINITION_REVIEW | Geometric angle range 0°–90° is conventional for the smaller angle; text should distinguish it from directed vector angle. | Make angle convention explicit and validate complete formula field. |

## Lessons reviewed by title and sampled structured fields

| Chapter | Lesson IDs | Initial status |
|---|---|---|
| C1 Applications of derivatives | `les_math12_c1_b1`–`b5` | Needs full block review; `b2` mismatch allegation unresolved. |
| C2 Vectors and coordinates | `les_math12_c2_b1`–`b3` | Needs review of definitions, coverage, and primary-source scope. |
| C3 Grouped-data statistics | `les_math12_c3_b1`–`b2` | Needs grouped-data notation and example checks. |
| C4 Antiderivatives and integrals | `les_math12_c4_b1`–`b3` | Verify method scope, hypotheses, area/volume setup and examples. |
| C5 Coordinate geometry in space | `les_math12_c5_b1`–`b4` | Check complete angle, distance, line and sphere conditions. |
| C6 Conditional probability | `les_math12_c6_b1`–`b2` | Validate event partition assumptions and examples. |

## Limits

- All 19 lessons have populated fields per MC00, but populated does not establish completeness or correctness.
- Question mapping, skill coverage, material links, full block-level KaTeX rendering and all examples were not verified here.
- No content was modified. Preserve IDs/history and use an existing revision mechanism only after it is established.
