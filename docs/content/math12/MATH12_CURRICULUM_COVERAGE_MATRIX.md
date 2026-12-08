# Math 12 Curriculum Coverage Matrix (MC02 working crosswalk)

- Date: 2026-12-08 (Asia/Bangkok)
- Canonical DB edition: `ced_5ca599bdf62544ad`; subject `sub_math12`.
- Coverage caution: the six domain labels below are aligned to the requested curriculum groups and current DB taxonomy. Primary Ministry curriculum text was not accessible during MC01 (see `MATH12_RESEARCH_SOURCES.md`); the detailed mapping is provisional pending line-level outcome citations.
- Current DB hierarchy was read-only queried from `content_chapters`, `content_topics`, `content_lessons`. It contains 6 chapters, 13 topics, 19 lessons. Preserve all canonical IDs.

## Outcome-domain crosswalk

| Domain / required knowledge area | Existing DB chapter / topics / lessons | Objective, prerequisites and skills to map | Current evidence / gap | Status |
|---|---|---|---|---|
| Applications of derivatives: monotonicity and extrema | C1; T1; L1–L2 | Use derivative sign to establish monotonicity; distinguish stationary points from extrema; identify extrema using sign change / applicable derivative tests. Prerequisites: functions, limits and derivatives. | Structure aligns at a high level. L2 has a known semantic mismatch: lesson title is extrema, reported content includes max/min on a domain. Must audit exact blocks. | Partial; lesson audit required |
| Applications of derivatives: global max/min | C1; T2; L3 | Determine absolute extrema on specified domains, including closed intervals and applied optimization; check domain and endpoints. | Explicit topic and lesson exist. Need inspect content and questions; no mapped grade-12 questions. | Partial; coverage unmeasured |
| Applications of derivatives: asymptotes and graph study | C1; T3–T4; L4–L5 | Find vertical/horizontal/oblique asymptotes where applicable; assemble domain, limits, derivative, extrema and graph. | Explicit structure exists. Need verify correct conditions and breadth against official outcomes. | Partial; coverage unmeasured |
| Vectors and coordinates in space | C2; T1–T2; L6–L8 | Represent vectors; perform operations and scalar products; use Oxyz coordinates for points/vectors and geometric quantities. Prerequisites: plane vectors and 3D geometry. | Two DB topics separate vector operations and Oxyz. Check that lesson coverage matches topic labels; official scope pending. | Partial; coverage unmeasured |
| Grouped-data dispersion measures | C3; T1–T2; L9–L10 | Interpret grouped samples; calculate range, quartiles/interquartile range, variance and standard deviation with class marks and frequency weights; interpret units/context. | Two topics/lessons explicitly cover requested area. Need formula conditions, interpolation convention and worked data checks. | Partial; coverage unmeasured |
| Antiderivatives and integrals | C4; T1; L11–L12 | Find antiderivatives; use definite-integral properties and fundamental theorem; apply substitution / integration by parts only to the extent required by verified outcomes. | One topic combines methods and has two lessons. Check that each formula’s hypotheses and the actual official scope match. | Partial; coverage unmeasured |
| Geometric applications of integrals | C4; T2; L13 | Compute planar area and solids of revolution where in scope; set bounds, account for intersections and units. | Topic and lesson exist. Content-level review required; official scope pending. | Partial; coverage unmeasured |
| Coordinate method in space: planes and lines | C5; T1; L14–L15 | Write plane/line equations, use normal/direction vectors, determine intersections and distances/angles required by scope. | Existing T1 includes planes and lines; lesson split matches. Validate conditions and avoid overlap with vector-coordinate unit. | Partial; coverage unmeasured |
| Coordinate method in space: sphere and angles | C5; T2; L16–L17 | Use sphere equation and center/radius; compute angle between supported objects using dot products and valid nonzero vectors. | Existing T2 combines sphere and angle formulas; lesson split is explicit. Ensure each mapping is justified at topic level; official scope pending. | Partial; coverage unmeasured |
| Conditional probability and Bayes | C6; T1; L18–L19 | Use conditional probability, multiplication rule, total probability and Bayes with a partition; distinguish independence from conditional probability. Prerequisites: events and probability. | Topic explicitly covers all; lesson split separates conditional probability and total probability/Bayes. Verify definitions and examples. | Partial; coverage unmeasured |

## Inventory reconciliation against the requested six domains

| Requested domain | DB structure present? | Question coverage | Findings |
|---|---|---|---|
| Derivative applications | Yes (C1, 4 topics, 5 lessons) | Not measurable: all 2,544 grade-12 questions have null ChapterId/LessonId per MC00; topic links and skill coverage need separate verification. | L2 known mismatch flagged; exact erroneous blocks unresolved. |
| Vectors / spatial coordinates | Yes (C2, 2 topics, 3 lessons) | Not measurable. | Check vector basics and coordinate representation against actual lesson blocks. |
| Grouped-data dispersion | Yes (C3, 2 topics, 2 lessons) | Not measurable. | Check grouped-data calculations and interpretation. |
| Antiderivatives / integrals | Yes (C4, 2 topics, 3 lessons) | Not measurable. | Validate the claimed scope of integration techniques. |
| Coordinate geometry in space | Yes (C5, 2 topics, 4 lessons) | Not measurable. | Review overlap/placement of angles and sphere. |
| Conditional probability | Yes (C6, 1 topic, 2 lessons) | Not measurable. | Verify partition assumptions and Bayes examples. |

## Taxonomy and coverage decisions

- The database hierarchy is the comparison source for current canonical content. The repository catalogue is stale/partial for Math 12 and must not be used to replace DB IDs or infer missing DB content.
- A chapter/topic/lesson existing only proves structural presence, not quality, completeness, or question coverage. Each row remains `Partial` until lesson audit, question mapping and independent review are completed.
- Question records can map to multiple knowledge units if supported by the application model. Keep chapter/topic mappings and lesson links only where evidence supports them; composite questions stay in review if a single-lesson mapping would be misleading.
- Do not mark any curriculum outcome “verified covered” until the official outcome text and source citation are attached at the outcome level.

## Missing / incorrect / duplicate knowledge

- Confirmed issue carried forward: C1 L2 is flagged for GTLN–GTNN content under a “Cực trị” title. MC03 must inspect actual block content to localize the error before proposing a revision.
- Potential taxonomy ambiguity: C5 T2 combines “mặt cầu” and “công thức tính góc”; the two have separate lessons. This is not yet proven to be incorrect or duplicative.
- No other missing/incorrect/duplicate curricular units can responsibly be declared from titles alone. Knowledge-level audit remains open.
