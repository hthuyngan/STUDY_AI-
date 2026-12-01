#!/usr/bin/env python3
"""
Controlled, idempotent, transactional data consolidation into StudyAIDb_Demo.
Sources (READ-ONLY):
  - StudyAIDb (catalog, grade_levels, curricula, editions, Math 12 chapters/lessons/videos)
  - StudyAIDb_Clean_1266bf634ede41c8b1d82b5ad401611b (4-role bootstrapped users)
  - backend/data/math12/ + validation_manifest.json (190 blocks, 1200 questions, 34 assessments, 30 materials, 30 KB sources, 210 chunks)
Target (ONLY):
  - StudyAIDb_Demo (asserts DB_NAME() == 'StudyAIDb_Demo' before any write)
"""
import argparse
import hashlib
import json
import os
from datetime import datetime, timezone
from pathlib import Path
import pyodbc

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "backend" / "data" / "math12"
UPLOAD_ROOT = ROOT / "backend" / "src" / "StudyAI.Api" / "bin" / "Debug" / "net10.0" / "App_Data" / "uploads" / "content-materials"


def connect(server: str, db: str, readonly: bool = False):
    conn_str = (
        f"DRIVER={{ODBC Driver 18 for SQL Server}};"
        f"SERVER={server};DATABASE={db};Trusted_Connection=yes;TrustServerCertificate=yes;"
    )
    if readonly:
        conn_str += "ApplicationIntent=ReadOnly;"
    return pyodbc.connect(conn_str, autocommit=False)


def copy_table_rows(src_cur, dst_cur, table: str, where_sql: str = "", remap: dict | None = None):
    # Discover non-timestamp columns common to src and dst
    dst_cur.execute(
        "SELECT COLUMN_NAME, DATA_TYPE FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = ? AND DATA_TYPE <> 'timestamp' ORDER BY ORDINAL_POSITION",
        table,
    )
    dst_cols = [(r[0], r[1]) for r in dst_cur.fetchall()]
    src_cur.execute(
        "SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = ? AND DATA_TYPE <> 'timestamp' ORDER BY ORDINAL_POSITION",
        table,
    )
    src_cols = set(r[0] for r in src_cur.fetchall())
    cols_meta = [(c, dt) for c, dt in dst_cols if c in src_cols]
    cols = [c for c, _ in cols_meta]
    select_exprs = [
        f"CONVERT(nvarchar(40), [{c}], 127)" if dt == "datetimeoffset" else f"[{c}]"
        for c, dt in cols_meta
    ]
    col_list = ", ".join(f"[{c}]" for c in cols)
    select_list = ", ".join(select_exprs)
    placeholders = ", ".join("?" for _ in cols)

    dst_cur.execute(f"SELECT [Id] FROM dbo.[{table}]")
    existing_ids = {r[0] for r in dst_cur.fetchall()}

    src_cur.execute(f"SELECT {select_list} FROM dbo.[{table}] {where_sql}")
    inserted = 0
    for row in src_cur.fetchall():
        vals = list(row)
        if remap:
            for k, v in remap.items():
                if k in cols:
                    vals[cols.index(k)] = v
        rid = vals[cols.index("Id")]
        if rid in existing_ids:
            continue
        dst_cur.execute(f"INSERT INTO dbo.[{table}] ({col_list}) VALUES ({placeholders})", tuple(vals))
        existing_ids.add(rid)
        inserted += 1
    return inserted


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--server", default=r".\SQLEXPRESS")
    parser.add_argument("--clean-db", default="StudyAIDb_Clean_1266bf634ede41c8b1d82b5ad401611b")
    args = parser.parse_args()

    src_prod = connect(args.server, "StudyAIDb", readonly=True)
    src_clean = connect(args.server, args.clean_db, readonly=True)
    dst = connect(args.server, "StudyAIDb_Demo", readonly=False)

    try:
        dcur = dst.cursor()
        dcur.execute("SELECT DB_NAME()")
        db_name = dcur.fetchone()[0]
        if db_name != "StudyAIDb_Demo":
            raise RuntimeError(f"SAFETY ABORT: Target database is '{db_name}', expected 'StudyAIDb_Demo'.")

        scur_prod = src_prod.cursor()
        scur_clean = src_clean.cursor()

        # 1. Copy 4 bootstrapped users from Clean DB (no real student PII or external secrets)
        users_ins = copy_table_rows(scur_clean, dcur, "users")

        # Resolve content author ID
        dcur.execute("SELECT TOP 1 [Id] FROM dbo.[users] WHERE [Role] IN ('content', 'admin') ORDER BY [Email]")
        row = dcur.fetchone()
        if not row:
            raise RuntimeError("No content/admin user found in StudyAIDb_Demo.")
        author_id = row[0]

        # 2. Copy curriculum catalog & Math 12 chapters/lessons/videos from StudyAIDb (read-only)
        cat_ins = copy_table_rows(scur_prod, dcur, "catalog_subjects")
        grd_ins = copy_table_rows(scur_prod, dcur, "grade_levels")
        cur_ins = copy_table_rows(scur_prod, dcur, "curricula")
        ed_ins = copy_table_rows(scur_prod, dcur, "curriculum_editions")
        subj_ins = copy_table_rows(scur_prod, dcur, "content_subjects", "WHERE [Id] = 'sub_math12'")
        chap_ins = copy_table_rows(scur_prod, dcur, "content_chapters", "WHERE [SubjectId] = 'sub_math12'")
        topic_ins = copy_table_rows(scur_prod, dcur, "content_topics")
        les_ins = copy_table_rows(
            scur_prod,
            dcur,
            "content_lessons",
            "WHERE [ChapterId] IN (SELECT [Id] FROM dbo.[content_chapters] WHERE [SubjectId] = 'sub_math12')",
            remap={"AuthorId": author_id, "ReviewedBy": None},
        )
        vid_ins = copy_table_rows(scur_prod, dcur, "content_lesson_videos", "WHERE [LessonId] IN (SELECT l.[Id] FROM dbo.[content_lessons] l JOIN dbo.[content_chapters] c ON l.[ChapterId]=c.[Id] WHERE c.[SubjectId]='sub_math12')")

        # 3. Import Math 12 Dataset (backend/data/math12/)
        now = datetime.now(timezone.utc)
        blocks = json.loads((DATA_DIR / "lessons" / "math12_lesson_blocks.json").read_text(encoding="utf-8"))
        assessments = json.loads((DATA_DIR / "assessments" / "math12_assessments.json").read_text(encoding="utf-8"))
        questions = json.loads((DATA_DIR / "questions" / "math12_questions.json").read_text(encoding="utf-8"))
        materials = json.loads((DATA_DIR / "materials" / "math12_materials.json").read_text(encoding="utf-8"))
        kb = json.loads((DATA_DIR / "knowledge" / "math12_knowledge_base.json").read_text(encoding="utf-8"))
        manifest = json.loads((DATA_DIR / "validation_manifest.json").read_text(encoding="utf-8"))
        val_map = {r["recordId"]: r["reviewStatus"] for r in manifest["records"]}

        # Lesson content blocks
        dcur.execute("SELECT [Id] FROM dbo.[lesson_content_blocks]")
        ex_blk = {r[0] for r in dcur.fetchall()}
        blk_ins = 0
        for b in blocks:
            if b["id"] in ex_blk:
                continue
            dcur.execute(
                "INSERT INTO dbo.[lesson_content_blocks] ([Id],[LessonId],[BlockType],[SchemaVersion],[PayloadJson],[OrderIndex],[Status],[CreatedAt],[UpdatedAt]) VALUES (?,?,?,?,?,?,?,?,?)",
                (b["id"], b["lessonId"], b["blockType"], b.get("schemaVersion", 1), json.dumps(b["payload"], ensure_ascii=False), b["orderIndex"], "published", now, now),
            )
            blk_ins += 1

        # Assessments
        dcur.execute("SELECT [Id] FROM dbo.[content_assessments]")
        ex_asm = {r[0] for r in dcur.fetchall()}
        asm_ins = 0
        for a in assessments:
            if a["id"] in ex_asm:
                continue
            dcur.execute(
                "INSERT INTO dbo.[content_assessments] ([Id],[LessonId],[Title],[PassScore],[DurationMinutes],[Status],[CreatedAt],[UpdatedAt]) VALUES (?,?,?,?,?,?,?,?)",
                (a["id"], a["lessonId"], a["title"], a.get("passScore", 70), a.get("durationMinutes", 25), "published", now, now),
            )
            asm_ins += 1

        # Questions (publish ONLY MATH_AUTO_VERIFIED; keep HUMAN_REVIEW_REQUIRED as draft!)
        dcur.execute("SELECT [Id] FROM dbo.[content_questions]")
        ex_q = {r[0] for r in dcur.fetchall()}
        q_ins = 0
        q_pub = 0
        q_draft = 0
        for idx, q in enumerate(questions, start=1):
            if q["id"] in ex_q:
                continue
            vstatus = val_map.get(q["id"], "HUMAN_REVIEW_REQUIRED")
            status = "published" if vstatus == "MATH_AUTO_VERIFIED" else "draft"
            if status == "published":
                q_pub += 1
            else:
                q_draft += 1
            dcur.execute(
                """INSERT INTO dbo.[content_questions]
                   ([Id],[AssessmentId],[Prompt],[OptionsJson],[CorrectAnswer],[Explanation],[OrderIndex],[LessonId],[SubjectId],[ChapterId],[Topic],[Difficulty],[Type],[Status],[CreatedAt],[UpdatedAt],[AuthorId],[CopyrightStatus],[IsDeleted],[SourceType],[Version])
                   VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                (
                    q["id"], q.get("assessmentId"), q["prompt"], json.dumps(q.get("options") or [], ensure_ascii=False),
                    q["correctAnswer"], q.get("explanation"), idx, q.get("lessonId"), q.get("subjectId", "sub_math12"),
                    q.get("chapterId"), None, q.get("difficulty", "medium"), q["type"], status, now, now,
                    author_id, "proprietary", 0, "manual", 1,
                ),
            )
            q_ins += 1

        # Materials + physical .md files
        UPLOAD_ROOT.mkdir(parents=True, exist_ok=True)
        dcur.execute("SELECT [Id] FROM dbo.[content_materials]")
        ex_mat = {r[0] for r in dcur.fetchall()}
        mat_ins = 0
        for m in materials:
            text = m.get("extractedText") or f"# {m['title']}\n"
            raw_bytes = text.encode("utf-8")
            sha = hashlib.sha256(raw_bytes).hexdigest()
            phys = UPLOAD_ROOT / f"{m['id']}.md"
            phys.write_bytes(raw_bytes)
            if m["id"] in ex_mat:
                continue
            dcur.execute(
                """INSERT INTO dbo.[content_materials]
                   ([Id],[Title],[Category],[ChapterCode],[ChapterTitle],[FileName],[MimeType],[FileSizeBytes],[FileHashSha256],[StoragePathOrUrl],[ExtractedText],[Status],[CreatedByUserId],[CreatedAt],[UpdatedAt])
                   VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                (
                    m["id"], m["title"], m.get("category", "chapter_doc"), m.get("chapterCode"), m.get("chapterTitle"),
                    m["fileName"], m.get("mimeType", "text/markdown"), len(raw_bytes), sha,
                    f"/api/v1/content/workspace/materials/{m['id']}/download", text, "published", author_id, now, now,
                ),
            )
            mat_ins += 1

        # Knowledge sources & chunks
        dcur.execute("SELECT [Id] FROM dbo.[ai_knowledge_sources]")
        ex_ks = {r[0] for r in dcur.fetchall()}
        ks_ins = 0
        for s in kb["sources"]:
            if s["id"] in ex_ks:
                continue
            dcur.execute(
                """INSERT INTO dbo.[ai_knowledge_sources]
                   ([Id],[Title],[SourceType],[SourceRefId],[Status],[ChunkCount],[LastIndexedAt],[CreatedByUserId],[CreatedAt],[UpdatedAt])
                   VALUES (?,?,?,?,?,?,?,?,?,?)""",
                (s["id"], s["title"], s.get("sourceType", "material"), s["sourceRefId"], "indexed", s["chunkCount"], now, author_id, now, now),
            )
            ks_ins += 1

        dcur.execute("SELECT [Id] FROM dbo.[ai_knowledge_chunks]")
        ex_kc = {r[0] for r in dcur.fetchall()}
        kc_ins = 0
        for c in kb["chunks"]:
            if c["id"] in ex_kc:
                continue
            tok = max(1, len(c["contentText"]) // 4)
            dcur.execute(
                """INSERT INTO dbo.[ai_knowledge_chunks]
                   ([Id],[SourceId],[ChunkIndex],[Title],[ContentText],[TokenEstimate],[CreatedAt])
                   VALUES (?,?,?,?,?,?,?)""",
                (c["id"], c["sourceId"], c["chunkIndex"], c["title"], c["contentText"], tok, now),
            )
            kc_ins += 1

        dst.commit()
        print(json.dumps({
            "database": db_name,
            "users_inserted": users_ins,
            "catalog_subjects": cat_ins, "grade_levels": grd_ins, "curricula": cur_ins, "editions": ed_ins,
            "subjects": subj_ins, "chapters": chap_ins, "lessons": les_ins, "videos": vid_ins,
            "lesson_blocks": blk_ins, "assessments": asm_ins,
            "questions_inserted": q_ins, "questions_published": q_pub, "questions_draft_review": q_draft,
            "materials": mat_ins, "knowledge_sources": ks_ins, "knowledge_chunks": kc_ins,
        }, ensure_ascii=False, indent=2))
    except Exception:
        dst.rollback()
        raise
    finally:
        src_prod.close()
        src_clean.close()
        dst.close()


if __name__ == "__main__":
    main()
