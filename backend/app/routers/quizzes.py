from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Dict, Any

from backend.app.database import get_db
from backend.app.models.models import Quiz, Question, QuizAttempt, Course, Module, Lesson
from backend.app.schemas.schemas import (
    QuizResponse, QuestionResponse, QuizSubmitRequest,
    QuizResultResponse, QuestionEvaluation,
    PlacementSubmitRequest, PlacementResultResponse
)

router = APIRouter(prefix="/api/quizzes", tags=["Quizzes"])

@router.get("/{quiz_id}", response_model=QuizResponse)
def get_quiz(quiz_id: int, db: Session = Depends(get_db)):
    """Fetch quiz details and questions."""
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id).first()
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found")

    questions_resp = []
    for q in quiz.questions:
        questions_resp.append(QuestionResponse(
            id=q.id,
            quiz_id=q.quiz_id,
            question_text=q.question_text,
            question_type=q.question_type,
            options=q.options_json or [],
            timestamp_reference=q.timestamp_reference,
            video_id=q.video_id,
            difficulty=q.difficulty
        ))

    return QuizResponse(
        id=quiz.id,
        course_id=quiz.course_id,
        module_id=quiz.module_id,
        lesson_id=quiz.lesson_id,
        title=quiz.title,
        quiz_type=quiz.quiz_type,
        questions=questions_resp
    )

@router.get("/lesson/{lesson_id}", response_model=QuizResponse)
def get_lesson_quiz(lesson_id: int, db: Session = Depends(get_db)):
    """Get the knowledge-check quiz for a specific lesson."""
    quiz = db.query(Quiz).filter(Quiz.lesson_id == lesson_id, Quiz.quiz_type == "lesson").first()
    if not quiz:
        raise HTTPException(status_code=404, detail="No quiz available for this lesson")
    return get_quiz(quiz.id, db)

@router.get("/placement/{course_id}", response_model=QuizResponse)
def get_placement_quiz(course_id: int, db: Session = Depends(get_db)):
    """Get the diagnostic placement test for a course."""
    quiz = db.query(Quiz).filter(Quiz.course_id == course_id, Quiz.quiz_type == "placement").first()
    if not quiz:
        raise HTTPException(status_code=404, detail="No placement test found for this course")
    return get_quiz(quiz.id, db)

@router.post("/{quiz_id}/submit", response_model=QuizResultResponse)
def submit_quiz(quiz_id: int, req: QuizSubmitRequest, db: Session = Depends(get_db)):
    """
    Submits answers for a quiz.
    Checks answers, returns explanations, and provides exact video timestamp seek references on errors!
    """
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id).first()
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found")

    correct_count = 0
    total = len(quiz.questions)
    evaluations = []
    weak_topics = []

    for q in quiz.questions:
        user_ans = req.answers.get(q.id)
        # Check correctness
        is_corr = False
        if isinstance(q.correct_answer_json, int):
            is_corr = (user_ans == q.correct_answer_json)
        elif isinstance(q.correct_answer_json, list):
            is_corr = (set(user_ans or []) == set(q.correct_answer_json))
        else:
            is_corr = str(user_ans).strip().lower() == str(q.correct_answer_json).strip().lower()

        if is_corr:
            correct_count += 1
        else:
            if q.quiz.title:
                weak_topics.append(q.question_text[:60])

        evaluations.append(QuestionEvaluation(
            question_id=q.id,
            is_correct=is_corr,
            user_answer=user_ans,
            correct_answer=q.correct_answer_json,
            explanation=q.explanation,
            timestamp_reference=q.timestamp_reference,
            video_id=q.video_id
        ))

    score = float(correct_count)
    pct = round((correct_count / total * 100), 1) if total > 0 else 100.0
    passed = pct >= 70.0

    # Record attempt
    attempt = QuizAttempt(
        quiz_id=quiz.id,
        score=score,
        total_questions=total,
        answers_json=req.answers,
        passed=passed
    )
    db.add(attempt)
    db.commit()

    return QuizResultResponse(
        quiz_id=quiz.id,
        score=score,
        total_questions=total,
        percentage=pct,
        passed=passed,
        evaluations=evaluations,
        weak_topics=list(set(weak_topics))
    )

@router.post("/placement/{course_id}/submit", response_model=PlacementResultResponse)
def submit_placement_test(course_id: int, req: PlacementSubmitRequest, db: Session = Depends(get_db)):
    """
    Evaluates the 2-minute diagnostic placement test.
    Calculates module mastery scores and recommends which lessons can be skipped.
    """
    quiz = db.query(Quiz).filter(Quiz.course_id == course_id, Quiz.quiz_type == "placement").first()
    if not quiz:
        raise HTTPException(status_code=404, detail="Placement quiz not found")

    course = db.query(Course).filter(Course.id == course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")

    total_qs = len(quiz.questions)
    total_correct = 0
    module_correct_map = {}
    module_total_map = {}

    for q in quiz.questions:
        mod_id = q.quiz.module_id or (course.modules[0].id if course.modules else 1)
        module_total_map[mod_id] = module_total_map.get(mod_id, 0) + 1

        user_ans = req.answers.get(q.id)
        is_corr = False
        if isinstance(q.correct_answer_json, int):
            is_corr = (user_ans == q.correct_answer_json)
        elif isinstance(q.correct_answer_json, list):
            is_corr = (set(user_ans or []) == set(q.correct_answer_json))
        else:
            is_corr = str(user_ans).strip().lower() == str(q.correct_answer_json).strip().lower()

        if is_corr:
            total_correct += 1
            module_correct_map[mod_id] = module_correct_map.get(mod_id, 0) + 1

    overall_pct = round((total_correct / total_qs * 100), 1) if total_qs > 0 else 0.0

    module_scores = {}
    strong_modules = []
    weak_modules = []
    recommended_skips = []

    for mod in course.modules:
        m_tot = module_total_map.get(mod.id, 0)
        m_corr = module_correct_map.get(mod.id, 0)
        m_pct = round((m_corr / m_tot * 100), 1) if m_tot > 0 else 0.0
        module_scores[mod.id] = m_pct

        if m_pct >= 80.0 and m_tot > 0:
            strong_modules.append(mod.id)
            # Recommend skipping lessons in this mastered module
            for l in mod.lessons:
                recommended_skips.append(l.id)
        else:
            weak_modules.append(mod.id)

    # Record placement test attempt in database
    attempt = QuizAttempt(
        quiz_id=quiz.id,
        score=float(total_correct),
        total_questions=total_qs,
        answers_json=req.answers,
        passed=(overall_pct >= 70.0)
    )
    db.add(attempt)
    db.commit()

    return PlacementResultResponse(
        overall_score_percentage=overall_pct,
        module_scores=module_scores,
        strong_modules=strong_modules,
        weak_modules=weak_modules,
        recommended_skip_lesson_ids=recommended_skips
    )
