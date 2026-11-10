from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List

from backend.app.database import get_db
from backend.app.models.models import Lesson, Course, Module, LessonNote, PersonalNote, Bookmark, Transcript, Video
from backend.app.schemas.schemas import LessonDetailResponse, PersonalNoteCreate, BookmarkCreate

router = APIRouter(prefix="/api/lessons", tags=["Lessons"])

@router.get("/{lesson_id}", response_model=LessonDetailResponse)
def get_lesson_detail(lesson_id: int, db: Session = Depends(get_db)):
    """Fetch lesson workspace details including teaching notes, transcript, and personal notes."""
    lesson = db.query(Lesson).filter(Lesson.id == lesson_id).first()
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")

    course = lesson.module.course
    module = lesson.module

    # Video & Transcript info
    video_title = None
    transcript_text = None
    transcript_chunks = []

    if lesson.primary_video_id:
        video = db.query(Video).filter(Video.course_id == course.id, Video.youtube_video_id == lesson.primary_video_id).first()
        if video:
            video_title = video.title
            if video.transcript:
                transcript_text = video.transcript.full_text
                transcript_chunks = [
                    {
                        "start_seconds": c.start_seconds,
                        "end_seconds": c.end_seconds,
                        "text": c.text
                    }
                    for c in video.chunks
                ]

    # Note data
    note_resp = None
    if lesson.note:
        note_resp = {
            "content_markdown": lesson.note.content_markdown,
            "core_concepts": lesson.note.core_concepts_json or [],
            "definitions": lesson.note.definitions_json or [],
            "examples": lesson.note.examples_json or [],
            "pitfalls": lesson.note.pitfalls_json or [],
            "takeaways": lesson.note.takeaways_json or [],
            "timestamps": lesson.note.timestamps_json or [],
            "practice_exercises": lesson.note.practice_exercises_json or []
        }

    # Bookmark check
    bookmark = db.query(Bookmark).filter(Bookmark.lesson_id == lesson.id).first()
    is_bookmarked = bookmark is not None

    # Personal notes
    personal_notes = [
        {
            "id": pn.id,
            "timestamp_seconds": pn.timestamp_seconds,
            "note_markdown": pn.note_markdown,
            "created_at": pn.created_at
        }
        for pn in lesson.personal_notes
    ]

    return LessonDetailResponse(
        id=lesson.id,
        module_id=lesson.module_id,
        order_index=lesson.order_index,
        title=lesson.title,
        summary=lesson.summary,
        estimated_minutes=lesson.estimated_minutes,
        primary_video_id=lesson.primary_video_id,
        video_start_seconds=lesson.video_start_seconds,
        video_end_seconds=lesson.video_end_seconds,
        is_completed=lesson.is_completed,
        is_skipped=lesson.is_skipped,
        course_id=course.id,
        course_title=course.title,
        module_title=module.title,
        video_title=video_title,
        transcript_text=transcript_text,
        transcript_chunks=transcript_chunks,
        note=note_resp,
        is_bookmarked=is_bookmarked,
        personal_notes=personal_notes
    )

@router.post("/{lesson_id}/complete")
def toggle_lesson_complete(lesson_id: int, db: Session = Depends(get_db)):
    """Toggle completed status of a lesson."""
    lesson = db.query(Lesson).filter(Lesson.id == lesson_id).first()
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")

    lesson.is_completed = not lesson.is_completed
    lesson.completed_at = datetime.utcnow() if lesson.is_completed else None

    # Update UserProgress
    progress = lesson.module.course.progress
    if progress:
        progress.last_study_date = datetime.utcnow()
        if lesson.is_completed:
            progress.completed_lessons_count += 1
            progress.total_study_minutes += lesson.estimated_minutes
            if progress.current_streak_days == 0:
                progress.current_streak_days = 1
        else:
            progress.completed_lessons_count = max(0, progress.completed_lessons_count - 1)
            progress.total_study_minutes = max(0, progress.total_study_minutes - lesson.estimated_minutes)
            if progress.completed_lessons_count == 0:
                progress.current_streak_days = 0

    db.commit()
    return {"id": lesson.id, "is_completed": lesson.is_completed}

@router.post("/{lesson_id}/personal-notes")
def add_personal_note(lesson_id: int, note_data: PersonalNoteCreate, db: Session = Depends(get_db)):
    """Add a timestamp-pinned personal note to a lesson."""
    lesson = db.query(Lesson).filter(Lesson.id == lesson_id).first()
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")

    note = PersonalNote(
        lesson_id=lesson.id,
        timestamp_seconds=note_data.timestamp_seconds,
        note_markdown=note_data.note_markdown
    )
    db.add(note)
    db.commit()
    db.refresh(note)

    return {
        "id": note.id,
        "timestamp_seconds": note.timestamp_seconds,
        "note_markdown": note.note_markdown,
        "created_at": note.created_at
    }

@router.delete("/personal-notes/{note_id}")
def delete_personal_note(note_id: int, db: Session = Depends(get_db)):
    """Delete a personal note."""
    note = db.query(PersonalNote).filter(PersonalNote.id == note_id).first()
    if not note:
        raise HTTPException(status_code=404, detail="Note not found")
    db.delete(note)
    db.commit()
    return {"message": "Note deleted"}

@router.post("/{lesson_id}/bookmarks")
def toggle_bookmark(lesson_id: int, b_data: BookmarkCreate, db: Session = Depends(get_db)):
    """Toggle bookmark on a lesson."""
    lesson = db.query(Lesson).filter(Lesson.id == lesson_id).first()
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")

    existing = db.query(Bookmark).filter(Bookmark.lesson_id == lesson.id).first()
    if existing:
        db.delete(existing)
        db.commit()
        return {"is_bookmarked": False}
    else:
        new_bm = Bookmark(
            course_id=lesson.course_id,
            lesson_id=lesson.id,
            timestamp_seconds=b_data.timestamp_seconds,
            title=b_data.title or lesson.title,
            note=b_data.note
        )
        db.add(new_bm)
        db.commit()
        return {"is_bookmarked": True}
