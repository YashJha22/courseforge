from datetime import datetime
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import List

from backend.app.database import get_db
from backend.app.models.models import Course, Lesson, Flashcard, RevisionSchedule, UserProgress, QuizAttempt
from backend.app.schemas.schemas import UserStatsResponse

router = APIRouter(prefix="/api/stats", tags=["Stats"])

@router.get("/dashboard", response_model=UserStatsResponse)
def get_dashboard_stats(db: Session = Depends(get_db)):
    """Fetch aggregate learner statistics for the dashboard."""
    all_courses = db.query(Course).all()
    total_courses = len(all_courses)

    all_lessons = db.query(Lesson).all()
    completed_lessons = sum(1 for l in all_lessons if l.is_completed)

    # Completed courses
    completed_courses = 0
    for c in all_courses:
        c_lessons = [l for l in all_lessons if l.course_id == c.id]
        if c_lessons and all(l.is_completed for l in c_lessons):
            completed_courses += 1

    # Total study minutes & streak
    progress_records = db.query(UserProgress).all()
    total_minutes = sum(p.total_study_minutes for p in progress_records)
    if progress_records and (completed_lessons > 0 or total_minutes > 0):
        current_streak = max([p.current_streak_days for p in progress_records], default=0)
    else:
        current_streak = 0

    # Flashcard stats
    now = datetime.utcnow()
    due_cards_count = db.query(RevisionSchedule).filter(RevisionSchedule.next_review_date <= now).count()
    reviewed_cards_count = db.query(RevisionSchedule).filter(RevisionSchedule.repetition_number > 0).count()

    # Actual recent activity from database
    recent_activity = []

    # 1. Recently completed lessons
    completed_lessons_query = (
        db.query(Lesson)
        .filter(Lesson.is_completed == True, Lesson.completed_at != None)
        .order_by(Lesson.completed_at.desc())
        .limit(6)
        .all()
    )
    for l in completed_lessons_query:
        recent_activity.append({
            "type": "lesson_completed",
            "course_id": l.course_id,
            "title": f"Finished {l.order_index} {l.title}",
            "timestamp": l.completed_at
        })

    # 2. Real quiz and placement test attempts
    quiz_attempts_query = (
        db.query(QuizAttempt)
        .order_by(QuizAttempt.created_at.desc())
        .limit(6)
        .all()
    )
    for qa in quiz_attempts_query:
        q = qa.quiz
        if q:
            pct = round((qa.score / qa.total_questions * 100)) if qa.total_questions else round(qa.score)
            if q.quiz_type == "placement":
                act_title = f"Placement test, {pct}%"
            else:
                act_title = f"Quiz: {q.title}, {pct}%"
            recent_activity.append({
                "type": "quiz_attempt",
                "course_id": q.course_id,
                "title": act_title,
                "timestamp": qa.created_at
            })

    recent_activity.sort(key=lambda x: x.get("timestamp") or datetime.min, reverse=True)
    recent_activity = recent_activity[:6]

    return UserStatsResponse(
        total_courses=total_courses,
        completed_courses=completed_courses,
        total_lessons_completed=completed_lessons,
        total_study_minutes=total_minutes,
        current_streak_days=current_streak,
        total_flashcards_reviewed=reviewed_cards_count,
        due_flashcards_count=due_cards_count,
        recent_activity=recent_activity
    )
