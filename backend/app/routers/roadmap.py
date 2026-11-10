from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List

from backend.app.database import get_db
from backend.app.models.models import Course, LearningPlan, LearningPlanDay, Lesson
from backend.app.schemas.schemas import LearningPlanResponse, LearningPlanDayResponse, LearningPlanAdjustRequest, LessonSummary

router = APIRouter(prefix="/api/courses", tags=["Roadmap"])

@router.get("/{course_id}/roadmap", response_model=LearningPlanResponse)
def get_course_roadmap(course_id: int, db: Session = Depends(get_db)):
    """Fetch the day-by-day study roadmap for a course."""
    plan = db.query(LearningPlan).filter(LearningPlan.course_id == course_id).first()
    if not plan:
        raise HTTPException(status_code=404, detail="Learning plan not found")

    days_resp = []
    for day in plan.days:
        lesson_ids = day.lesson_ids_json or []
        lessons = db.query(Lesson).filter(Lesson.id.in_(lesson_ids)).order_by(Lesson.order_index).all()
        lessons_data = [
            LessonSummary(
                id=l.id,
                module_id=l.module_id,
                order_index=l.order_index,
                title=l.title,
                summary=l.summary,
                estimated_minutes=l.estimated_minutes,
                primary_video_id=l.primary_video_id,
                video_start_seconds=l.video_start_seconds,
                video_end_seconds=l.video_end_seconds,
                is_completed=l.is_completed,
                is_skipped=l.is_skipped
            )
            for l in lessons
        ]
        days_resp.append(LearningPlanDayResponse(
            id=day.id,
            day_number=day.day_number,
            is_rest_day=day.is_rest_day,
            estimated_minutes=day.estimated_minutes,
            is_completed=all(l.is_completed for l in lessons) if lessons else False,
            lessons=lessons_data
        ))

    return LearningPlanResponse(
        id=plan.id,
        course_id=plan.course_id,
        knowledge_level=plan.knowledge_level,
        daily_minutes=plan.daily_minutes,
        total_days=len(days_resp),
        days=days_resp
    )

@router.post("/{course_id}/roadmap/adjust", response_model=LearningPlanResponse)
def adjust_course_roadmap(course_id: int, req: LearningPlanAdjustRequest, db: Session = Depends(get_db)):
    """
    Dynamically recalculates the daily roadmap:
    - Modifies daily minute budget (30m, 60m, 90m, 120m)
    - Skips specified lessons (e.g. from placement test or manual choice)
    """
    plan = db.query(LearningPlan).filter(LearningPlan.course_id == course_id).first()
    if not plan:
        raise HTTPException(status_code=404, detail="Learning plan not found")

    course = db.query(Course).filter(Course.id == course_id).first()

    # Update skip status on lessons
    if req.skipped_lesson_ids is not None:
        all_course_lessons = db.query(Lesson).filter(Lesson.course_id == course_id).all()
        for l in all_course_lessons:
            l.is_skipped = l.id in req.skipped_lesson_ids
        db.flush()

    if req.daily_minutes:
        plan.daily_minutes = req.daily_minutes

    # Re-calculate days
    # Clear existing plan days
    for d in plan.days:
        db.delete(d)
    db.flush()

    active_lessons = db.query(Lesson).filter(Lesson.course_id == course_id, Lesson.is_skipped == False).order_by(Lesson.order_index).all()

    current_day = 1
    current_day_minutes = 0
    day_lesson_ids = []

    for les in active_lessons:
        if current_day_minutes + les.estimated_minutes > plan.daily_minutes and day_lesson_ids:
            db.add(LearningPlanDay(
                plan_id=plan.id,
                day_number=current_day,
                is_rest_day=False,
                lesson_ids_json=day_lesson_ids,
                estimated_minutes=current_day_minutes
            ))
            current_day += 1
            current_day_minutes = 0
            day_lesson_ids = []

        day_lesson_ids.append(les.id)
        current_day_minutes += les.estimated_minutes

    if day_lesson_ids:
        db.add(LearningPlanDay(
            plan_id=plan.id,
            day_number=current_day,
            is_rest_day=False,
            lesson_ids_json=day_lesson_ids,
            estimated_minutes=current_day_minutes
        ))

    plan.total_days = current_day
    db.commit()

    return get_course_roadmap(course_id, db)
