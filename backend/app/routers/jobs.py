from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from backend.app.database import get_db
from backend.app.models.models import ProcessingJob
from backend.app.schemas.schemas import ProcessingJobResponse

router = APIRouter(prefix="/api/jobs", tags=["Jobs"])

@router.get("/{job_id}", response_model=ProcessingJobResponse)
def get_job_status(job_id: str, db: Session = Depends(get_db)):
    """Poll the status and logs of a background processing job."""
    job = db.query(ProcessingJob).filter(ProcessingJob.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")

    return ProcessingJobResponse(
        id=job.id,
        course_id=job.course_id,
        status=job.status,
        current_step=job.current_step,
        progress_percent=job.progress_percent,
        logs=job.logs_json or [],
        error_message=job.error_message
    )
