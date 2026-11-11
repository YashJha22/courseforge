from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List

from backend.app.database import get_db
from backend.app.models.models import Course, TutorConversation, TutorMessage
from backend.app.schemas.schemas import TutorChatRequest, TutorChatResponse, Citation
from backend.app.services.rag import RAGService

router = APIRouter(prefix="/api/tutor", tags=["AI Tutor"])

@router.post("/chat", response_model=TutorChatResponse)
async def chat_with_tutor(req: TutorChatRequest, db: Session = Depends(get_db)):
    """
    RAG-grounded conversation with AI Tutor:
    Retrieves course context and video timestamps to answer student questions.
    """
    course = db.query(Course).filter(Course.id == req.course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")

    # Conversation tracking & initial message recording
    try:
        conv_id = req.conversation_id
        if not conv_id:
            conv = TutorConversation(
                course_id=course.id,
                lesson_id=req.lesson_id,
                title=req.message[:50]
            )
            db.add(conv)
            db.flush()
            conv_id = conv.id

        # Record user message
        user_msg = TutorMessage(
            conversation_id=conv_id,
            role="user",
            content=req.message
        )
        db.add(user_msg)
        # CRITICAL (SEC-CF-014): Commit and close the write transaction BEFORE awaiting async LLM call
        db.commit()
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to record student message: {str(e)}")

    # Perform RAG retrieval and generate answer without holding an open database write transaction
    tutor_result = await RAGService.answer_tutor_query(
        db=db,
        course=course,
        query=req.message,
        lesson_id=req.lesson_id,
        mode=req.mode
    )

    reply_text = tutor_result.get("reply", "I was unable to formulate a response.")
    citations = tutor_result.get("citations", [])

    # Record assistant message in a clean transaction
    try:
        asst_msg = TutorMessage(
            conversation_id=conv_id,
            role="assistant",
            content=reply_text,
            timestamp_citations_json=citations
        )
        db.add(asst_msg)
        db.commit()
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to record tutor response: {str(e)}")

    citations_resp = [
        Citation(
            video_id=c.get("video_id"),
            video_title=c.get("video_title"),
            timestamp_seconds=c.get("timestamp_seconds"),
            timestamp_formatted=c.get("timestamp_formatted"),
            snippet=c.get("snippet")
        )
        for c in citations
    ]

    return TutorChatResponse(
        conversation_id=conv_id,
        reply=reply_text,
        citations=citations_resp
    )

@router.get("/conversations/{course_id}")
def get_conversations(course_id: int, db: Session = Depends(get_db)):
    """Fetch previous tutor conversations for this course."""
    convs = db.query(TutorConversation).filter(TutorConversation.course_id == course_id)\
              .order_by(TutorConversation.created_at.desc()).all()
    results = []
    for c in convs:
        msgs = [
            {
                "id": m.id,
                "role": m.role,
                "content": m.content,
                "citations": m.timestamp_citations_json or [],
                "created_at": m.created_at
            }
            for m in c.messages
        ]
        results.append({
            "id": c.id,
            "title": c.title,
            "lesson_id": c.lesson_id,
            "created_at": c.created_at,
            "messages": msgs
        })
    return results
