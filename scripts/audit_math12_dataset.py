#!/usr/bin/env python3
"""Audit Math12 dataset references/counts; optionally sync manifest counts.

This is a local source-data utility. It does not access or modify any database.
"""
import argparse
import collections
import json
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1] / "backend/data/math12"


def read(relative: str):
    return json.loads((ROOT / relative).read_text(encoding="utf-8"))


def duplicates(rows):
    counts = collections.Counter(row.get("id") for row in rows)
    return sorted(key for key, count in counts.items() if count > 1)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write-manifest", action="store_true", help="update generated manifest counts only")
    args = parser.parse_args()

    curriculum = read("curriculum.json")
    blocks = read("lessons/math12_lesson_blocks.json")
    questions = read("questions/math12_questions.json")
    assessments = read("assessments/math12_assessments.json")
    materials = read("materials/math12_materials.json")
    knowledge = read("knowledge/math12_knowledge_base.json")
    validation = read("validation_manifest.json")
    manifest = read("manifest.json")
    sources = read("sources.json")
    chapters = {x["id"] for x in curriculum["chapters"]}
    lessons = {x["id"] for x in curriculum["lessons"]}
    assessment_ids = {x["id"] for x in assessments}
    source_ids = {x["id"] for x in sources}
    knowledge_source_ids = {x["id"] for x in knowledge["sources"]}
    errors = []
    warnings = []

    for label, rows in (("chapter", curriculum["chapters"]), ("lesson", curriculum["lessons"]),
                        ("lesson block", blocks), ("question", questions), ("assessment", assessments),
                        ("material", materials), ("knowledge source", knowledge["sources"]),
                        ("knowledge chunk", knowledge["chunks"])):
        repeated = duplicates(rows)
        if repeated:
            errors.append(f"duplicate {label} IDs: {len(repeated)}")
    for lesson in curriculum["lessons"]:
        if lesson.get("chapterId") not in chapters:
            errors.append(f"lesson {lesson.get('id')} references unknown chapter")
    for question in questions:
        if question.get("lessonId") not in lessons:
            errors.append(f"question {question.get('id')} references unknown lesson")
        if question.get("chapterId") not in chapters:
            errors.append(f"question {question.get('id')} references unknown chapter")
        if question.get("assessmentId") and question["assessmentId"] not in assessment_ids:
            errors.append(f"question {question.get('id')} references unknown assessment")
        if question.get("sourceId") not in source_ids:
            errors.append(f"question {question.get('id')} references unknown source")
        if question.get("type") == "multiple-choice" and question.get("correctAnswer") not in (question.get("options") or []):
            errors.append(f"multiple-choice answer missing from options: {question.get('id')}")
    for assessment in assessments:
        if assessment.get("lessonId") not in lessons:
            errors.append(f"assessment {assessment.get('id')} references unknown lesson")
    for chunk in knowledge["chunks"]:
        if chunk.get("sourceId") not in knowledge_source_ids:
            errors.append(f"knowledge chunk {chunk.get('id')} references unknown source")

    validation_records = {item.get("recordId"): item for item in validation.get("records", [])}
    question_ids = {item["id"] for item in questions}
    if question_ids != set(validation_records):
        errors.append("validation manifest question IDs do not match question dataset")
    human_review_published = sum(
        question.get("status") == "published"
        and validation_records.get(question["id"], {}).get("reviewStatus") == "HUMAN_REVIEW_REQUIRED"
        for question in questions
    )
    if human_review_published:
        warnings.append(f"{human_review_published} source questions are marked published but require human review in validation manifest")
    duplicate_prompts = collections.Counter((x.get("type"), x.get("prompt")) for x in questions)
    repeated_prompt_groups = sum(count > 1 for count in duplicate_prompts.values())
    if repeated_prompt_groups:
        warnings.append(f"{repeated_prompt_groups} repeated prompt groups exist; cross-assessment reuse needs content-owner classification")

    types = collections.Counter(x["type"] for x in questions)
    counts = {
        "chapters": len(curriculum["chapters"]),
        "lessons": len(curriculum["lessons"]),
        "lessonBlocks": len(blocks),
        "questions": len(questions),
        "questionTypes": {name: types.get(name, 0) for name in ("multiple-choice", "true-false-group", "short-answer")},
        "assessments": len(assessments),
        "materials": len(materials),
        "knowledgeSources": len(knowledge["sources"]),
        "knowledgeChunks": len(knowledge["chunks"]),
        "sympyChecksPassed": manifest["counts"].get("sympyChecksPassed", 0),
    }
    stale = {key: (manifest.get("counts", {}).get(key), value) for key, value in counts.items()
             if manifest.get("counts", {}).get(key) != value}
    result = {"counts": counts, "validation": validation.get("summary", {}), "staleManifestFields": stale,
              "warnings": warnings, "errors": errors, "databaseTouched": False}
    if args.write_manifest and not errors:
        manifest["counts"] = counts
        (ROOT / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        result["manifestUpdated"] = True
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 1 if errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
