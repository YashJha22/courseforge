from datetime import datetime
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import List

from backend.app.database import get_db
from backend.app.models.models import Course, Lesson, Flashcard, RevisionSchedule, UserProgress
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

    # Total study minutes
    progress_records = db.query(UserProgress).all()
    total_minutes = sum(p.total_study_minutes for p in progress_records)
    current_streak = max([p.current_streak_days for p in progress_records], default=1) if progress_records else 1

    # Flashcard stats
    now = datetime.utcnow()
    due_cards_count = db.query(RevisionSchedule).filter(RevisionSchedule.next_review_date <= now).count()
    reviewed_cards_count = db.query(RevisionSchedule).filter(RevisionSchedule.repetition_number > 0).count()

    # Recent activity
    recent_activity = []
    for c in sorted(all_courses, key=lambda x: x.updated_at, reverse=True)[:4]:
        recent_activity.append({
            "course_id": c.id,
            "title": c.title,
            "channel_name": c.channel_name,
            "timestamp": c.updated_at
        })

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
