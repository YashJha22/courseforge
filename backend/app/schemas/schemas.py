from typing import List, Optional, Any, Dict
from datetime import datetime
from pydantic import BaseModel, Field

# --- Ingestion & Inspection Schemas ---

class VideoPreviewItem(BaseModel):
    video_id: str
    title: str
    duration_seconds: int
    duration_formatted: str
    order_index: int
    thumbnail_url: Optional[str] = None
    has_captions: bool = True
    caption_languages: List[str] = []
    chapters: List[Dict[str, Any]] = []

class InspectURLRequest(BaseModel):
    url: str

class InspectURLResponse(BaseModel):
    url: str
    title: str
    description: Optional[str] = None
    is_playlist: bool
    channel_name: Optional[str] = None
    thumbnail_url: Optional[str] = None
    total_videos: int
    total_duration_seconds: int
    total_duration_formatted: str
    videos: List[VideoPreviewItem]

class CourseCreateRequest(BaseModel):
    url: str
    selected_video_ids: Optional[List[str]] = None
    knowledge_level: str = Field(default="beginner", description="beginner, intermediate, advanced")
    daily_minutes: int = Field(default=60, description="Available study minutes per day")
    target_days: Optional[int] = None
    model_override: Optional[str] = None

# --- Course & Module & Lesson Schemas ---

class LessonNoteResponse(BaseModel):
    content_markdown: str
    core_concepts: List[str] = []
    definitions: List[Dict[str, str]] = []
    examples: List[Dict[str, Any]] = []
    pitfalls: List[str] = []
    takeaways: List[str] = []
    timestamps: List[Dict[str, Any]] = []
    practice_exercises: List[Dict[str, Any]] = []

class LessonSummary(BaseModel):
    id: int
    module_id: int
    order_index: int
    title: str
    summary: Optional[str] = None
    estimated_minutes: int
    primary_video_id: Optional[str] = None
    video_start_seconds: float = 0.0
    video_end_seconds: Optional[float] = None
    is_completed: bool
    is_skipped: bool

class ModuleResponse(BaseModel):
    id: int
    course_id: int
    order_index: int
    title: str
    description: Optional[str] = None
    estimated_minutes: int
    lessons: List[LessonSummary] = []

class CourseResponse(BaseModel):
    id: int
    title: str
    description: Optional[str] = None
    source_url: str
    is_playlist: bool
    channel_name: Optional[str] = None
    thumbnail_url: Optional[str] = None
    total_duration_seconds: int
    difficulty_level: str
    total_modules: int = 0
    total_lessons: int = 0
    completed_lessons: int = 0
    completion_percentage: float = 0.0
    created_at: datetime

class CourseDetailResponse(CourseResponse):
    modules: List[ModuleResponse] = []
    learning_objectives: List[str] = []
    prerequisites: List[str] = []

class LessonDetailResponse(LessonSummary):
    course_id: int
    course_title: str
    module_title: str
    video_title: Optional[str] = None
    transcript_text: Optional[str] = None
    transcript_chunks: List[Dict[str, Any]] = []
    note: Optional[LessonNoteResponse] = None
    is_bookmarked: bool = False
    personal_notes: List[Dict[str, Any]] = []

# --- Personal Notes & Bookmarks ---

class PersonalNoteCreate(BaseModel):
    timestamp_seconds: Optional[float] = None
    note_markdown: str

class BookmarkCreate(BaseModel):
    timestamp_seconds: float
    title: Optional[str] = None
    note: Optional[str] = None

# --- Quizzes & Placement Test Schemas ---

class QuestionOption(BaseModel):
    id: int
    text: str

class QuestionResponse(BaseModel):
    id: int
    quiz_id: int
    question_text: str
    question_type: str
    options: List[str]
    timestamp_reference: Optional[float] = None
    video_id: Optional[str] = None
    difficulty: str

class QuestionEvaluation(BaseModel):
    question_id: int
    is_correct: bool
    user_answer: Any
    correct_answer: Any
    explanation: str
    timestamp_reference: Optional[float] = None
    video_id: Optional[str] = None

class QuizResponse(BaseModel):
    id: int
    course_id: int
    module_id: Optional[int] = None
    lesson_id: Optional[int] = None
    title: str
    quiz_type: str
    questions: List[QuestionResponse] = []

class QuizSubmitRequest(BaseModel):
    answers: Dict[int, Any]  # question_id -> answer (int or list or string)

class QuizResultResponse(BaseModel):
    quiz_id: int
    score: float
    total_questions: int
    percentage: float
    passed: bool
    evaluations: List[QuestionEvaluation] = []
    weak_topics: List[str] = []
    recommended_lessons: List[int] = []

class PlacementSubmitRequest(BaseModel):
    answers: Dict[int, Any]

class PlacementResultResponse(BaseModel):
    overall_score_percentage: float
    module_scores: Dict[int, float]  # module_id -> score percent
    strong_modules: List[int] = []
    weak_modules: List[int] = []
    recommended_skip_lesson_ids: List[int] = []

# --- Learning Roadmap Plan Schemas ---

class LearningPlanDayResponse(BaseModel):
    id: int
    day_number: int
    is_rest_day: bool
    estimated_minutes: int
    is_completed: bool
    lessons: List[LessonSummary] = []

class LearningPlanResponse(BaseModel):
    id: int
    course_id: int
    knowledge_level: str
    daily_minutes: int
    total_days: int
    days: List[LearningPlanDayResponse] = []

class LearningPlanAdjustRequest(BaseModel):
    daily_minutes: Optional[int] = None
    skipped_lesson_ids: Optional[List[int]] = None

# --- Flashcards & Spaced Repetition Schemas ---

class FlashcardResponse(BaseModel):
    id: int
    course_id: int
    lesson_id: Optional[int] = None
    front_prompt: str
    back_response: str
    card_type: str
    topic: Optional[str] = None
    repetition_number: int = 0
    interval_days: float = 1.0
    ease_factor: float = 2.5
    next_review_date: datetime
    is_due: bool = False

class FlashcardReviewRequest(BaseModel):
    rating: int = Field(ge=0, le=5, description="0=Blackout, 1=Incorrect, 2=Hard, 3=Good, 4=Easy, 5=Perfect")

class DueRevisionResponse(BaseModel):
    total_due: int
    due_cards: List[FlashcardResponse] = []
    weak_topics: List[Dict[str, Any]] = []

# --- AI Tutor Schemas ---

class TutorChatRequest(BaseModel):
    message: str
    course_id: int
    lesson_id: Optional[int] = None
    conversation_id: Optional[int] = None
    mode: str = Field(default="standard", description="standard, beginner, hint, practice")

class Citation(BaseModel):
    video_id: Optional[str] = None
    video_title: Optional[str] = None
    lesson_id: Optional[int] = None
    timestamp_seconds: Optional[float] = None
    timestamp_formatted: Optional[str] = None
    snippet: Optional[str] = None

class TutorChatResponse(BaseModel):
    conversation_id: int
    reply: str
    citations: List[Citation] = []

# --- Processing Jobs & Stats ---

class ProcessingJobResponse(BaseModel):
    id: str
    course_id: Optional[int] = None
    status: str
    current_step: str
    progress_percent: int
    logs: List[str] = []
    error_message: Optional[str] = None

class UserStatsResponse(BaseModel):
    total_courses: int
    completed_courses: int
    total_lessons_completed: int
    total_study_minutes: int
    current_streak_days: int
    total_flashcards_reviewed: int
    due_flashcards_count: int
    recent_activity: List[Dict[str, Any]] = []

# --- Settings ---

class SettingsResponse(BaseModel):
    ollama_base_url: str
    default_llm_model: str
    available_ollama_models: List[str] = []
    openai_api_base: str
    openai_model: str
    active_provider: str
    whisper_fallback_enabled: bool
    whisper_model_size: str
    has_openai_key: bool = False

class SettingsUpdateRequest(BaseModel):
    ollama_base_url: Optional[str] = None
    default_llm_model: Optional[str] = None
    openai_api_base: Optional[str] = None
    openai_api_key: Optional[str] = None
    openai_model: Optional[str] = None
    active_provider: Optional[str] = None
    whisper_fallback_enabled: Optional[bool] = None
    whisper_model_size: Optional[str] = None
