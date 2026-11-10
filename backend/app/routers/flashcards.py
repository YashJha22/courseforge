from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional

from backend.app.database import get_db
from backend.app.models.models import Flashcard, RevisionSchedule, Course
from backend.app.schemas.schemas import FlashcardResponse, FlashcardReviewRequest, DueRevisionResponse
from backend.app.services.sm2 import SM2Service

router = APIRouter(prefix="/api/flashcards", tags=["Flashcards"])

@router.get("/due", response_model=DueRevisionResponse)
def get_due_flashcards(course_id: Optional[int] = None, db: Session = Depends(get_db)):
    """Fetch all flashcards due for revision today under the SM-2 algorithm."""
    now = datetime.utcnow()
    query = db.query(Flashcard, RevisionSchedule).join(RevisionSchedule, Flashcard.id == RevisionSchedule.flashcard_id)\
              .filter(RevisionSchedule.next_review_date <= now)

    if course_id:
        query = query.filter(Flashcard.course_id == course_id)

    items = query.all()
    due_cards = []
    topic_map = {}

    for fc, sched in items:
        due_cards.append(FlashcardResponse(
            id=fc.id,
            course_id=fc.course_id,
            lesson_id=fc.lesson_id,
            front_prompt=fc.front_prompt,
            back_response=fc.back_response,
            card_type=fc.card_type,
            topic=fc.topic,
            repetition_number=sched.repetition_number,
            interval_days=sched.interval_days,
            ease_factor=sched.ease_factor,
            next_review_date=sched.next_review_date,
            is_due=True
        ))
        if fc.topic:
            topic_map[fc.topic] = topic_map.get(fc.topic, 0) + 1

    weak_topics = [{"topic": t, "count": c} for t, c in sorted(topic_map.items(), key=lambda x: x[1], reverse=True)[:5]]

    return DueRevisionResponse(
        total_due=len(due_cards),
        due_cards=due_cards,
        weak_topics=weak_topics
    )

@router.get("/course/{course_id}", response_model=List[FlashcardResponse])
def get_course_flashcards(course_id: int, db: Session = Depends(get_db)):
    """Fetch all flashcards for a specific course."""
    flashcards = db.query(Flashcard).filter(Flashcard.course_id == course_id).all()
    results = []
    now = datetime.utcnow()
    for fc in flashcards:
        sched = fc.schedule
        results.append(FlashcardResponse(
            id=fc.id,
            course_id=fc.course_id,
            lesson_id=fc.lesson_id,
            front_prompt=fc.front_prompt,
            back_response=fc.back_response,
            card_type=fc.card_type,
            topic=fc.topic,
            repetition_number=sched.repetition_number if sched else 0,
            interval_days=sched.interval_days if sched else 1.0,
            ease_factor=sched.ease_factor if sched else 2.5,
            next_review_date=sched.next_review_date if sched else now,
            is_due=sched.next_review_date <= now if sched else True
        ))
    return results

@router.post("/{flashcard_id}/review", response_model=FlashcardResponse)
def review_flashcard(flashcard_id: int, req: FlashcardReviewRequest, db: Session = Depends(get_db)):
    """Submit a recall rating (0-5) for a flashcard and advance its SM-2 interval."""
    fc = db.query(Flashcard).filter(Flashcard.id == flashcard_id).first()
    if not fc:
        raise HTTPException(status_code=404, detail="Flashcard not found")

    sched = fc.schedule
    if not sched:
        sched = RevisionSchedule(flashcard_id=fc.id)
        db.add(sched)
        db.flush()

    new_reps, new_interval, new_ef, next_date = SM2Service.calculate_next_review(
        rating=req.rating,
        repetition_number=sched.repetition_number,
        previous_interval_days=sched.interval_days,
        previous_ease_factor=sched.ease_factor
    )

    sched.repetition_number = new_reps
    sched.interval_days = new_interval
    sched.ease_factor = new_ef
    sched.next_review_date = next_date
    sched.last_reviewed_at = datetime.utcnow()

    db.commit()

    return FlashcardResponse(
        id=fc.id,
        course_id=fc.course_id,
        lesson_id=fc.lesson_id,
        front_prompt=fc.front_prompt,
        back_response=fc.back_response,
        card_type=fc.card_type,
        topic=fc.topic,
        repetition_number=sched.repetition_number,
        interval_days=sched.interval_days,
        ease_factor=sched.ease_factor,
        next_review_date=sched.next_review_date,
        is_due=sched.next_review_date <= datetime.utcnow()
    )
