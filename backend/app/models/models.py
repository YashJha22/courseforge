from datetime import datetime
from sqlalchemy import (
    Column, Integer, String, Text, Float, Boolean, DateTime, ForeignKey, Enum, JSON
)
from sqlalchemy.orm import relationship
from backend.app.database import Base

class Course(Base):
    __tablename__ = "courses"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(500), nullable=False)
    description = Column(Text, nullable=True)
    source_url = Column(String(1000), nullable=False)
    is_playlist = Column(Boolean, default=False)
    channel_name = Column(String(255), nullable=True)
    thumbnail_url = Column(String(1000), nullable=True)
    total_duration_seconds = Column(Integer, default=0)
    difficulty_level = Column(String(50), default="All Levels")
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    modules = relationship("Module", back_populates="course", cascade="all, delete-orphan", order_by="Module.order_index")
    videos = relationship("Video", back_populates="course", cascade="all, delete-orphan", order_by="Video.order_index")
    learning_objectives = relationship("LearningObjective", back_populates="course", cascade="all, delete-orphan")
    prerequisites = relationship("Prerequisite", back_populates="course", cascade="all, delete-orphan")
    quizzes = relationship("Quiz", back_populates="course", cascade="all, delete-orphan")
    flashcards = relationship("Flashcard", back_populates="course", cascade="all, delete-orphan")
    learning_plan = relationship("LearningPlan", back_populates="course", uselist=False, cascade="all, delete-orphan")
    progress = relationship("UserProgress", back_populates="course", uselist=False, cascade="all, delete-orphan")
    bookmarks = relationship("Bookmark", back_populates="course", cascade="all, delete-orphan")
    tutor_conversations = relationship("TutorConversation", back_populates="course", cascade="all, delete-orphan")
    jobs = relationship("ProcessingJob", back_populates="course", cascade="all, delete-orphan")


class Video(Base):
    __tablename__ = "videos"

    id = Column(Integer, primary_key=True, index=True)
    course_id = Column(Integer, ForeignKey("courses.id"), nullable=False)
    youtube_video_id = Column(String(50), nullable=False, index=True)
    title = Column(String(500), nullable=False)
    duration_seconds = Column(Integer, default=0)
    order_index = Column(Integer, default=0)
    thumbnail_url = Column(String(1000), nullable=True)
    caption_language = Column(String(50), nullable=True)

    course = relationship("Course", back_populates="videos")
    transcript = relationship("Transcript", back_populates="video", uselist=False, cascade="all, delete-orphan")
    chunks = relationship("TranscriptChunk", back_populates="video", cascade="all, delete-orphan")


class Transcript(Base):
    __tablename__ = "transcripts"

    id = Column(Integer, primary_key=True, index=True)
    video_id = Column(Integer, ForeignKey("videos.id"), nullable=False, unique=True)
    language = Column(String(50), default="en")
    is_whisper_generated = Column(Boolean, default=False)
    full_text = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    video = relationship("Video", back_populates="transcript")
    chunks = relationship("TranscriptChunk", back_populates="transcript", cascade="all, delete-orphan")


class TranscriptChunk(Base):
    __tablename__ = "transcript_chunks"

    id = Column(Integer, primary_key=True, index=True)
    transcript_id = Column(Integer, ForeignKey("transcripts.id"), nullable=False)
    video_id = Column(Integer, ForeignKey("videos.id"), nullable=False)
    start_seconds = Column(Float, nullable=False)
    end_seconds = Column(Float, nullable=False)
    text = Column(Text, nullable=False)
    chunk_index = Column(Integer, default=0)

    transcript = relationship("Transcript", back_populates="chunks")
    video = relationship("Video", back_populates="chunks")


class Module(Base):
    __tablename__ = "modules"

    id = Column(Integer, primary_key=True, index=True)
    course_id = Column(Integer, ForeignKey("courses.id"), nullable=False)
    order_index = Column(Integer, default=0)
    title = Column(String(500), nullable=False)
    description = Column(Text, nullable=True)
    estimated_minutes = Column(Integer, default=0)

    course = relationship("Course", back_populates="modules")
    lessons = relationship("Lesson", back_populates="module", cascade="all, delete-orphan", order_by="Lesson.order_index")
    quizzes = relationship("Quiz", back_populates="module", cascade="all, delete-orphan")


class Lesson(Base):
    __tablename__ = "lessons"

    id = Column(Integer, primary_key=True, index=True)
    module_id = Column(Integer, ForeignKey("modules.id"), nullable=False)
    course_id = Column(Integer, ForeignKey("courses.id"), nullable=False)
    order_index = Column(Integer, default=0)
    title = Column(String(500), nullable=False)
    summary = Column(Text, nullable=True)
    estimated_minutes = Column(Integer, default=10)
    primary_video_id = Column(String(50), nullable=True)  # YouTube Video ID
    video_start_seconds = Column(Float, default=0.0)
    video_end_seconds = Column(Float, nullable=True)
    is_completed = Column(Boolean, default=False)
    completed_at = Column(DateTime, nullable=True)
    is_skipped = Column(Boolean, default=False)

    module = relationship("Module", back_populates="lessons")
    note = relationship("LessonNote", back_populates="lesson", uselist=False, cascade="all, delete-orphan")
    quizzes = relationship("Quiz", back_populates="lesson", cascade="all, delete-orphan")
    assignments = relationship("Assignment", back_populates="lesson", cascade="all, delete-orphan")
    personal_notes = relationship("PersonalNote", back_populates="lesson", cascade="all, delete-orphan")
    flashcards = relationship("Flashcard", back_populates="lesson", cascade="all, delete-orphan")
    bookmarks = relationship("Bookmark", back_populates="lesson", cascade="all, delete-orphan")


class LearningObjective(Base):
    __tablename__ = "learning_objectives"

    id = Column(Integer, primary_key=True, index=True)
    course_id = Column(Integer, ForeignKey("courses.id"), nullable=False)
    module_id = Column(Integer, ForeignKey("modules.id"), nullable=True)
    lesson_id = Column(Integer, ForeignKey("lessons.id"), nullable=True)
    description = Column(String(1000), nullable=False)

    course = relationship("Course", back_populates="learning_objectives")


class Prerequisite(Base):
    __tablename__ = "prerequisites"

    id = Column(Integer, primary_key=True, index=True)
    course_id = Column(Integer, ForeignKey("courses.id"), nullable=False)
    lesson_id = Column(Integer, ForeignKey("lessons.id"), nullable=True)
    description = Column(String(1000), nullable=False)
    is_met = Column(Boolean, default=False)

    course = relationship("Course", back_populates="prerequisites")


class LessonNote(Base):
    __tablename__ = "lesson_notes"

    id = Column(Integer, primary_key=True, index=True)
    lesson_id = Column(Integer, ForeignKey("lessons.id"), nullable=False, unique=True)
    content_markdown = Column(Text, nullable=False)
    core_concepts_json = Column(JSON, default=list)
    definitions_json = Column(JSON, default=list)
    examples_json = Column(JSON, default=list)
    pitfalls_json = Column(JSON, default=list)
    takeaways_json = Column(JSON, default=list)
    timestamps_json = Column(JSON, default=list)
    practice_exercises_json = Column(JSON, default=list)

    lesson = relationship("Lesson", back_populates="note")


class Quiz(Base):
    __tablename__ = "quizzes"

    id = Column(Integer, primary_key=True, index=True)
    course_id = Column(Integer, ForeignKey("courses.id"), nullable=False)
    module_id = Column(Integer, ForeignKey("modules.id"), nullable=True)
    lesson_id = Column(Integer, ForeignKey("lessons.id"), nullable=True)
    title = Column(String(500), nullable=False)
    quiz_type = Column(String(50), default="lesson")  # 'lesson', 'placement', 'module', 'final'

    course = relationship("Course", back_populates="quizzes")
    module = relationship("Module", back_populates="quizzes")
    lesson = relationship("Lesson", back_populates="quizzes")
    questions = relationship("Question", back_populates="quiz", cascade="all, delete-orphan")
    attempts = relationship("QuizAttempt", back_populates="quiz", cascade="all, delete-orphan")


class Question(Base):
    __tablename__ = "questions"

    id = Column(Integer, primary_key=True, index=True)
    quiz_id = Column(Integer, ForeignKey("quizzes.id"), nullable=False)
    question_text = Column(Text, nullable=False)
    question_type = Column(String(50), default="mcq")  # 'mcq', 'multi_select', 'short_answer'
    options_json = Column(JSON, default=list)  # list of strings
    correct_answer_json = Column(JSON, nullable=False)  # int index or list of indices or string
    explanation = Column(Text, nullable=False)
    timestamp_reference = Column(Float, nullable=True)  # seconds in video
    video_id = Column(String(50), nullable=True)
    difficulty = Column(String(50), default="intermediate")

    quiz = relationship("Quiz", back_populates="questions")


class QuizAttempt(Base):
    __tablename__ = "quiz_attempts"

    id = Column(Integer, primary_key=True, index=True)
    quiz_id = Column(Integer, ForeignKey("quizzes.id"), nullable=False)
    score = Column(Float, default=0.0)
    total_questions = Column(Integer, default=0)
    answers_json = Column(JSON, default=dict)
    passed = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    quiz = relationship("Quiz", back_populates="attempts")


class Assignment(Base):
    __tablename__ = "assignments"

    id = Column(Integer, primary_key=True, index=True)
    lesson_id = Column(Integer, ForeignKey("lessons.id"), nullable=False)
    title = Column(String(500), nullable=False)
    instructions_markdown = Column(Text, nullable=False)
    starter_code = Column(Text, nullable=True)
    solution_code = Column(Text, nullable=True)
    is_completed = Column(Boolean, default=False)

    lesson = relationship("Lesson", back_populates="assignments")


class Flashcard(Base):
    __tablename__ = "flashcards"

    id = Column(Integer, primary_key=True, index=True)
    course_id = Column(Integer, ForeignKey("courses.id"), nullable=False)
    lesson_id = Column(Integer, ForeignKey("lessons.id"), nullable=True)
    front_prompt = Column(Text, nullable=False)
    back_response = Column(Text, nullable=False)
    card_type = Column(String(50), default="concept")  # 'concept', 'definition', 'qa', 'cloze'
    topic = Column(String(255), nullable=True)

    course = relationship("Course", back_populates="flashcards")
    lesson = relationship("Lesson", back_populates="flashcards")
    schedule = relationship("RevisionSchedule", back_populates="flashcard", uselist=False, cascade="all, delete-orphan")


class RevisionSchedule(Base):
    __tablename__ = "revision_schedules"

    id = Column(Integer, primary_key=True, index=True)
    flashcard_id = Column(Integer, ForeignKey("flashcards.id"), nullable=False, unique=True)
    repetition_number = Column(Integer, default=0)
    interval_days = Column(Float, default=1.0)
    ease_factor = Column(Float, default=2.5)
    next_review_date = Column(DateTime, default=datetime.utcnow)
    last_reviewed_at = Column(DateTime, nullable=True)

    flashcard = relationship("Flashcard", back_populates="schedule")


class UserProgress(Base):
    __tablename__ = "user_progress"

    id = Column(Integer, primary_key=True, index=True)
    course_id = Column(Integer, ForeignKey("courses.id"), nullable=False, unique=True)
    current_streak_days = Column(Integer, default=0)
    last_study_date = Column(DateTime, nullable=True)
    total_study_minutes = Column(Integer, default=0)
    completed_lessons_count = Column(Integer, default=0)

    course = relationship("Course", back_populates="progress")


class Bookmark(Base):
    __tablename__ = "bookmarks"

    id = Column(Integer, primary_key=True, index=True)
    course_id = Column(Integer, ForeignKey("courses.id"), nullable=False)
    lesson_id = Column(Integer, ForeignKey("lessons.id"), nullable=False)
    timestamp_seconds = Column(Float, default=0.0)
    title = Column(String(500), nullable=True)
    note = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    course = relationship("Course", back_populates="bookmarks")
    lesson = relationship("Lesson", back_populates="bookmarks")


class PersonalNote(Base):
    __tablename__ = "personal_notes"

    id = Column(Integer, primary_key=True, index=True)
    lesson_id = Column(Integer, ForeignKey("lessons.id"), nullable=False)
    timestamp_seconds = Column(Float, nullable=True)
    note_markdown = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    lesson = relationship("Lesson", back_populates="personal_notes")


class TutorConversation(Base):
    __tablename__ = "tutor_conversations"

    id = Column(Integer, primary_key=True, index=True)
    course_id = Column(Integer, ForeignKey("courses.id"), nullable=False)
    lesson_id = Column(Integer, ForeignKey("lessons.id"), nullable=True)
    title = Column(String(500), default="New Conversation")
    created_at = Column(DateTime, default=datetime.utcnow)

    course = relationship("Course", back_populates="tutor_conversations")
    messages = relationship("TutorMessage", back_populates="conversation", cascade="all, delete-orphan", order_by="TutorMessage.created_at")


class TutorMessage(Base):
    __tablename__ = "tutor_messages"

    id = Column(Integer, primary_key=True, index=True)
    conversation_id = Column(Integer, ForeignKey("tutor_conversations.id"), nullable=False)
    role = Column(String(50), nullable=False)  # 'user', 'assistant'
    content = Column(Text, nullable=False)
    timestamp_citations_json = Column(JSON, default=list)
    created_at = Column(DateTime, default=datetime.utcnow)

    conversation = relationship("TutorConversation", back_populates="messages")


class ProcessingJob(Base):
    __tablename__ = "processing_jobs"

    id = Column(String(100), primary_key=True, index=True)  # uuid
    course_id = Column(Integer, ForeignKey("courses.id"), nullable=True)
    status = Column(String(50), default="pending")  # 'pending', 'processing', 'completed', 'failed'
    current_step = Column(String(255), default="Initializing")
    progress_percent = Column(Integer, default=0)
    logs_json = Column(JSON, default=list)
    error_message = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    course = relationship("Course", back_populates="jobs")


class LearningPlan(Base):
    __tablename__ = "learning_plans"

    id = Column(Integer, primary_key=True, index=True)
    course_id = Column(Integer, ForeignKey("courses.id"), nullable=False, unique=True)
    knowledge_level = Column(String(50), default="beginner")  # beginner, intermediate, advanced
    daily_minutes = Column(Integer, default=60)
    target_days = Column(Integer, default=7)
    total_days = Column(Integer, default=7)
    created_at = Column(DateTime, default=datetime.utcnow)

    course = relationship("Course", back_populates="learning_plan")
    days = relationship("LearningPlanDay", back_populates="plan", cascade="all, delete-orphan", order_by="LearningPlanDay.day_number")


class LearningPlanDay(Base):
    __tablename__ = "learning_plan_days"

    id = Column(Integer, primary_key=True, index=True)
    plan_id = Column(Integer, ForeignKey("learning_plans.id"), nullable=False)
    day_number = Column(Integer, nullable=False)
    is_rest_day = Column(Boolean, default=False)
    lesson_ids_json = Column(JSON, default=list)  # list of lesson IDs
    estimated_minutes = Column(Integer, default=0)
    is_completed = Column(Boolean, default=False)

    plan = relationship("LearningPlan", back_populates="days")
