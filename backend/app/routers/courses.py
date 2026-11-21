import uuid
import asyncio
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks, Request
from sqlalchemy.orm import Session
from typing import List

from backend.app.config import settings
from backend.app.database import get_db
from backend.app.models.models import Course, ProcessingJob, Module, Lesson, LearningObjective, Prerequisite
from backend.app.schemas.schemas import (
    InspectURLRequest, InspectURLResponse,
    CourseCreateRequest, CourseResponse, CourseDetailResponse,
    ProcessingJobResponse
)
from backend.app.services.youtube import YouTubeService, clean_course_description, validate_and_normalize_youtube_url
from backend.app.services.pipeline import CoursePipelineWorker

router = APIRouter(prefix="/api/courses", tags=["Courses"])

def check_demo_mode_creation(request: Request):
    """
    Enforces DEMO_MODE:
    Rejects course creation/ingestion endpoints with HTTP 403 unless
    ADMIN_TOKEN matches X-Admin-Token request header.
    """
    if settings.DEMO_MODE:
        admin_header = request.headers.get("X-Admin-Token") or request.headers.get("x-admin-token")
        if settings.ADMIN_TOKEN and admin_header and admin_header.strip() == settings.ADMIN_TOKEN.strip():
            return
        raise HTTPException(
            status_code=403,
            detail="Course creation is disabled in the public demo."
        )

def check_demo_mode_deletion(request: Request):
    """Enforces DEMO_MODE on course deletion."""
    if settings.DEMO_MODE:
        admin_header = request.headers.get("X-Admin-Token") or request.headers.get("x-admin-token")
        if settings.ADMIN_TOKEN and admin_header and admin_header.strip() == settings.ADMIN_TOKEN.strip():
            return
        raise HTTPException(
            status_code=403,
            detail="Course deletion is disabled in the public demo."
        )

@router.post("/inspect", response_model=InspectURLResponse)
def inspect_url(req: InspectURLRequest, request: Request):
    """Inspect YouTube video or playlist URL and extract video list and durations."""
    check_demo_mode_creation(request)
    try:
        clean_url = validate_and_normalize_youtube_url(req.url)
        data = YouTubeService.inspect_url(clean_url)
        return data
    except HTTPException:
        raise
    except Exception as e:
        err_str = str(e)
        if any(term in err_str.lower() for term in ["bot", "429", "too many requests", "subtitles", "captions", "rate limit", "sign in"]):
            raise HTTPException(
                status_code=400,
                detail="Couldn't fetch captions for this video. Try another, or retry later."
            )
        raise HTTPException(status_code=400, detail=clean_course_description(err_str) or err_str)

@router.post("/generate", response_model=ProcessingJobResponse)
def generate_course(req: CourseCreateRequest, background_tasks: BackgroundTasks, request: Request, db: Session = Depends(get_db)):
    """Initiates the background course generation pipeline."""
    check_demo_mode_creation(request)
    try:
        clean_url = validate_and_normalize_youtube_url(req.url)
        req.url = clean_url
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

    job_id = str(uuid.uuid4())
    job = ProcessingJob(
        id=job_id,
        status="pending",
        current_step="Queued for processing",
        progress_percent=0,
        logs_json=[f"Course generation queued for {req.url}"]
    )
    db.add(job)
    db.commit()

    # Dispatch to background task
    background_tasks.add_task(
        CoursePipelineWorker.run_pipeline,
        job_id=job_id,
        url=req.url,
        selected_video_ids=req.selected_video_ids,
        knowledge_level=req.knowledge_level,
        daily_minutes=req.daily_minutes,
        target_days=req.target_days,
        model_override=req.model_override
    )

    return ProcessingJobResponse(
        id=job.id,
        status=job.status,
        current_step=job.current_step,
        progress_percent=job.progress_percent,
        logs=job.logs_json
    )

@router.get("", response_model=List[CourseResponse])
def list_courses(db: Session = Depends(get_db)):
    """List all locally saved courses with completion progress."""
    courses = db.query(Course).order_by(Course.created_at.desc()).all()
    results = []
    for c in courses:
        all_lessons = db.query(Lesson).filter(Lesson.course_id == c.id).all()
        total_lessons = len(all_lessons)
        completed_lessons = sum(1 for l in all_lessons if l.is_completed)
        pct = round((completed_lessons / total_lessons * 100), 1) if total_lessons > 0 else 0.0

        clean_desc = clean_course_description(c.description, c.title)

        results.append(CourseResponse(
            id=c.id,
            title=c.title,
            description=clean_desc,
            source_url=c.source_url,
            is_playlist=c.is_playlist,
            channel_name=c.channel_name,
            thumbnail_url=c.thumbnail_url,
            total_duration_seconds=c.total_duration_seconds,
            difficulty_level=c.difficulty_level,
            total_modules=len(c.modules),
            total_lessons=total_lessons,
            completed_lessons=completed_lessons,
            completion_percentage=pct,
            created_at=c.created_at
        ))
    return results

@router.get("/{course_id}", response_model=CourseDetailResponse)
def get_course_detail(course_id: int, db: Session = Depends(get_db)):
    """Get full course structure with modules, lessons, and learning objectives."""
    course = db.query(Course).filter(Course.id == course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")

    all_lessons = db.query(Lesson).filter(Lesson.course_id == course.id).all()
    total_lessons = len(all_lessons)
    completed_lessons = sum(1 for l in all_lessons if l.is_completed)
    pct = round((completed_lessons / total_lessons * 100), 1) if total_lessons > 0 else 0.0

    modules_data = []
    for m in course.modules:
        lessons_data = [
            {
                "id": l.id,
                "module_id": l.module_id,
                "order_index": l.order_index,
                "title": l.title,
                "summary": l.summary,
                "estimated_minutes": l.estimated_minutes,
                "primary_video_id": l.primary_video_id,
                "video_start_seconds": l.video_start_seconds,
                "video_end_seconds": l.video_end_seconds,
                "is_completed": l.is_completed,
                "is_skipped": l.is_skipped
            }
            for l in m.lessons
        ]
        modules_data.append({
            "id": m.id,
            "course_id": m.course_id,
            "order_index": m.order_index,
            "title": m.title,
            "description": m.description,
            "estimated_minutes": m.estimated_minutes,
            "lessons": lessons_data
        })

    objectives = [o.description for o in course.learning_objectives]
    prereqs = [p.description for p in course.prerequisites]

    clean_desc = clean_course_description(course.description, course.title)

    return CourseDetailResponse(
        id=course.id,
        title=course.title,
        description=clean_desc,
        source_url=course.source_url,
        is_playlist=course.is_playlist,
        channel_name=course.channel_name,
        thumbnail_url=course.thumbnail_url,
        total_duration_seconds=course.total_duration_seconds,
        difficulty_level=course.difficulty_level,
        total_modules=len(course.modules),
        total_lessons=total_lessons,
        completed_lessons=completed_lessons,
        completion_percentage=pct,
        created_at=course.created_at,
        modules=modules_data,
        learning_objectives=objectives,
        prerequisites=prereqs
    )

@router.delete("/{course_id}")
def delete_course(course_id: int, request: Request, db: Session = Depends(get_db)):
    """Delete a course and all associated lessons, notes, and quizzes."""
    check_demo_mode_deletion(request)
    course = db.query(Course).filter(Course.id == course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")
    db.delete(course)
    db.commit()
    return {"message": f"Course {course_id} deleted successfully"}
