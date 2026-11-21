#!/usr/bin/env python3
"""
CourseForge — Demo Database Generator
Creates a clean, sanitized seed database (`backend/seed/demo.db`) for public demo deployments.
Excludes personal notes, bookmarks, quiz attempts, tutor chat logs, job queues, and credentials.
"""

import sys
import os
import argparse
import sqlite3
import shutil
from pathlib import Path
from datetime import datetime, timezone

# Add project root to Python path
PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from backend.app.database import Base
import backend.app.models.models  # Ensure all model tables are registered in Base.metadata
from sqlalchemy import create_engine


def copy_table_rows(src_conn: sqlite3.Connection, dst_conn: sqlite3.Connection, table_name: str, query: str, params: tuple = ()):
    """Copies rows matching query from src_conn to dst_conn."""
    cursor_src = src_conn.cursor()
    cursor_dst = dst_conn.cursor()

    cursor_src.execute(query, params)
    rows = cursor_src.fetchall()
    if not rows:
        return 0

    col_names = [description[0] for description in cursor_src.description]
    placeholders = ", ".join(["?"] * len(col_names))
    insert_sql = f"INSERT INTO {table_name} ({', '.join(col_names)}) VALUES ({placeholders})"

    cursor_dst.executemany(insert_sql, rows)
    dst_conn.commit()
    return len(rows)


def make_demo_db(source_db: str, target_db: str, course_ids: list):
    src_path = Path(source_db)
    dst_path = Path(target_db)

    if not src_path.exists():
        print(f"Error: Source database does not exist at {src_path}")
        sys.exit(1)

    # 1. Create target directory and initialize schema
    dst_path.parent.mkdir(parents=True, exist_ok=True)
    if dst_path.exists():
        os.remove(dst_path)

    print(f"Creating empty schema at {dst_path}...")
    target_engine = create_engine(f"sqlite:///{dst_path}")
    Base.metadata.create_all(bind=target_engine)
    target_engine.dispose()

    # 2. Connect via SQLite
    src_conn = sqlite3.connect(src_path)
    dst_conn = sqlite3.connect(dst_path)

    # If course_ids not specified, pick all existing courses
    cursor = src_conn.cursor()
    if not course_ids:
        cursor.execute("SELECT id FROM courses ORDER BY id ASC")
        course_ids = [r[0] for r in cursor.fetchall()]
        if not course_ids:
            print("Error: No courses found in source database.")
            sys.exit(1)

    print(f"Exporting course ID(s): {course_ids}")
    id_placeholders = ", ".join(["?"] * len(course_ids))

    # A. Courses
    count_courses = copy_table_rows(
        src_conn, dst_conn, "courses",
        f"SELECT * FROM courses WHERE id IN ({id_placeholders})", tuple(course_ids)
    )

    # B. Videos
    count_videos = copy_table_rows(
        src_conn, dst_conn, "videos",
        f"SELECT * FROM videos WHERE course_id IN ({id_placeholders})", tuple(course_ids)
    )

    # Get video IDs
    dst_cursor = dst_conn.cursor()
    dst_cursor.execute("SELECT id FROM videos")
    video_ids = [r[0] for r in dst_cursor.fetchall()]
    v_placeholders = ", ".join(["?"] * len(video_ids)) if video_ids else "NULL"

    # C. Modules
    count_modules = copy_table_rows(
        src_conn, dst_conn, "modules",
        f"SELECT * FROM modules WHERE course_id IN ({id_placeholders})", tuple(course_ids)
    )

    # D. Lessons
    count_lessons = copy_table_rows(
        src_conn, dst_conn, "lessons",
        f"SELECT * FROM lessons WHERE course_id IN ({id_placeholders})", tuple(course_ids)
    )

    # Reset lessons is_completed to 0 for a fresh learner experience
    dst_conn.execute("UPDATE lessons SET is_completed = 0")
    dst_conn.commit()

    # Get lesson IDs
    dst_cursor.execute("SELECT id FROM lessons")
    lesson_ids = [r[0] for r in dst_cursor.fetchall()]
    l_placeholders = ", ".join(["?"] * len(lesson_ids)) if lesson_ids else "NULL"

    # E. Learning Objectives & Prerequisites
    count_objs = copy_table_rows(
        src_conn, dst_conn, "learning_objectives",
        f"SELECT * FROM learning_objectives WHERE course_id IN ({id_placeholders})", tuple(course_ids)
    )
    count_prereqs = copy_table_rows(
        src_conn, dst_conn, "prerequisites",
        f"SELECT * FROM prerequisites WHERE course_id IN ({id_placeholders})", tuple(course_ids)
    )

    # F. Lesson Notes
    count_notes = 0
    if lesson_ids:
        count_notes = copy_table_rows(
            src_conn, dst_conn, "lesson_notes",
            f"SELECT * FROM lesson_notes WHERE lesson_id IN ({l_placeholders})", tuple(lesson_ids)
        )

    # G. Quizzes & Questions
    count_quizzes = copy_table_rows(
        src_conn, dst_conn, "quizzes",
        f"SELECT * FROM quizzes WHERE course_id IN ({id_placeholders})", tuple(course_ids)
    )
    dst_cursor.execute("SELECT id FROM quizzes")
    quiz_ids = [r[0] for r in dst_cursor.fetchall()]
    q_placeholders = ", ".join(["?"] * len(quiz_ids)) if quiz_ids else "NULL"

    count_questions = 0
    if quiz_ids:
        count_questions = copy_table_rows(
            src_conn, dst_conn, "questions",
            f"SELECT * FROM questions WHERE quiz_id IN ({q_placeholders})", tuple(quiz_ids)
        )

    # H. Assignments
    count_assign = 0
    if lesson_ids:
        count_assign = copy_table_rows(
            src_conn, dst_conn, "assignments",
            f"SELECT * FROM assignments WHERE lesson_id IN ({l_placeholders})", tuple(lesson_ids)
        )

    # I. Flashcards
    count_cards = copy_table_rows(
        src_conn, dst_conn, "flashcards",
        f"SELECT * FROM flashcards WHERE course_id IN ({id_placeholders})", tuple(course_ids)
    )

    # Fresh Revision Schedules for flashcards (due today, repetition_number=0)
    dst_cursor.execute("SELECT id FROM flashcards")
    card_ids = [r[0] for r in dst_cursor.fetchall()]
    today_str = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")
    for cid in card_ids:
        dst_conn.execute(
            "INSERT INTO revision_schedules (flashcard_id, repetition_number, interval_days, ease_factor, next_review_date) "
            "VALUES (?, 0, 1.0, 2.5, ?)",
            (cid, today_str)
        )
    dst_conn.commit()

    # J. Learning Plans & Days
    count_plans = copy_table_rows(
        src_conn, dst_conn, "learning_plans",
        f"SELECT * FROM learning_plans WHERE course_id IN ({id_placeholders})", tuple(course_ids)
    )
    dst_cursor.execute("SELECT id FROM learning_plans")
    plan_ids = [r[0] for r in dst_cursor.fetchall()]
    p_placeholders = ", ".join(["?"] * len(plan_ids)) if plan_ids else "NULL"
    count_plan_days = 0
    if plan_ids:
        count_plan_days = copy_table_rows(
            src_conn, dst_conn, "learning_plan_days",
            f"SELECT * FROM learning_plan_days WHERE plan_id IN ({p_placeholders})", tuple(plan_ids)
        )

    # K. Transcripts & Transcript Chunks
    count_transcripts = 0
    count_chunks = 0
    if video_ids:
        count_transcripts = copy_table_rows(
            src_conn, dst_conn, "transcripts",
            f"SELECT * FROM transcripts WHERE video_id IN ({v_placeholders})", tuple(video_ids)
        )
        count_chunks = copy_table_rows(
            src_conn, dst_conn, "transcript_chunks",
            f"SELECT * FROM transcript_chunks WHERE video_id IN ({v_placeholders})", tuple(video_ids)
        )

    # L. Fresh User Progress
    for cid in course_ids:
        dst_conn.execute(
            "INSERT INTO user_progress (course_id, current_streak_days, last_study_date, total_study_minutes, completed_lessons_count) "
            "VALUES (?, 0, ?, 0, 0)",
            (cid, today_str)
        )
    dst_conn.commit()

    # Vacuum and optimize target database
    dst_conn.execute("VACUUM")
    dst_conn.commit()

    src_conn.close()
    dst_conn.close()

    print("\n--- Seed Generation Complete ---")
    print(f"Output File: {dst_path} ({dst_path.stat().st_size / (1024*1024):.2f} MB)")
    print(f"Courses: {count_courses}")
    print(f"Videos: {count_videos}")
    print(f"Modules: {count_modules}")
    print(f"Lessons: {count_lessons}")
    print(f"Lesson Notes: {count_notes}")
    print(f"Quizzes: {count_quizzes} (Questions: {count_questions})")
    print(f"Flashcards: {count_cards}")
    print(f"Transcripts: {count_transcripts} (Chunks: {count_chunks})")
    print("Excluded: personal notes, bookmarks, quiz attempts, tutor logs, and API keys.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Create a sanitized demo database for CourseForge.")
    parser.add_argument("course_ids", nargs="*", type=int, help="Course IDs to include (e.g. 1 2). Default: all courses.")
    parser.add_argument("--source", default="backend/data/courseforge.db", help="Source SQLite DB path")
    parser.add_argument("--output", default="backend/seed/demo.db", help="Target seed DB path")

    args = parser.parse_args()
    make_demo_db(args.source, args.output, args.course_ids)
