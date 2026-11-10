# CourseForge: Technical Architecture

## 1. System Overview

CourseForge is designed as a modular, local-first web application running entirely on macOS. It does not require any paid APIs or cloud dependencies.

```
+-----------------------------------------------------------------------------------------+
|                                    React + Vite Frontend                                |
|  - Dashboard View   - Course Creator   - Course Workspace  - Lesson Workspace (Dual Pane)|
|  - AI Tutor Chat    - Placement Test   - SM-2 Flashcards   - Settings & Backup Engine   |
+-----------------------------------------------------------------------------------------+
                                           | HTTP / REST & SSE
+-----------------------------------------------------------------------------------------+
|                                  FastAPI Backend (Python)                               |
|  - API Routers: Courses, Lessons, Roadmap, Quizzes, Flashcards, Tutor, Settings, Jobs   |
|  - Background Task Worker: Ingestion, Chunking, Curriculum Synthesis, Note Generation  |
|  - RAG Engine: Transcript & Note Retrieval + Context Augmentation                      |
|  - SM-2 Engine: Spaced Repetition Scheduler                                            |
+-----------------------------------------------------------------------------------------+
         |                                  |                                  |
         v                                  v                                  v
+------------------+              +-------------------+              +--------------------+
|  Local SQLite DB |              |  yt-dlp Subtitle  |              |    Local Ollama    |
| (SQLAlchemy ORM) |              | & Transcript API  |              |  (qwen2.5-coder,   |
| 22 Data Models   |              | (Whisper Fallback)|              |  structured JSON)  |
+------------------+              +-------------------+              +--------------------+
```

---

## 2. Technology Choices & Justifications

| Component | Choice | Reason |
|---|---|---|
| **Frontend Framework** | React 18+ & Vite | Fast HMR, component-driven, large ecosystem for markdown/math and video controls. |
| **Styling** | Tailwind CSS & Lucide Icons | Compact, highly customizable, responsive dark/light theme support. |
| **Backend Framework** | FastAPI (Python 3.10+) | High performance, async I/O, native Pydantic validation, interactive OpenAPI docs. |
| **Database & ORM** | SQLite & SQLAlchemy 2.0 | Zero-configuration, local file storage (`courseforge.db`), effortless backups, robust relationships. |
| **Video & Subtitles** | `yt-dlp` & `youtube-transcript-api` | Standard tool for YouTube metadata and native subtitle track extraction. |
| **Transcription Fallback**| `faster-whisper` / `whisper` | Local CPU/Metal audio transcription when native captions do not exist. |
| **Local LLM Engine** | Ollama (`http://localhost:11434`) | Native Mac Metal acceleration, local privacy, fast structured JSON responses. |
| **Primary Model** | `qwen2.5-coder:7b` | Exceptional instruction following, code generation, and structured output adherence. |

---

## 3. Database Schema Specification (SQLAlchemy Models)

The data model encompasses all 22 required entities:

1. **`Course`**: `id`, `title`, `description`, `source_url`, `is_playlist`, `channel_name`, `thumbnail_url`, `total_duration_seconds`, `difficulty_level`, `created_at`, `updated_at`.
2. **`Module`**: `id`, `course_id`, `order_index`, `title`, `description`, `estimated_minutes`.
3. **`Lesson`**: `id`, `module_id`, `course_id`, `order_index`, `title`, `summary`, `estimated_minutes`, `is_completed`, `completed_at`, `is_skipped`.
4. **`Video`**: `id`, `course_id`, `youtube_video_id`, `title`, `duration_seconds`, `order_index`, `thumbnail_url`, `caption_language`.
5. **`Transcript`**: `id`, `video_id`, `language`, `is_whisper_generated`, `full_text`.
6. **`TranscriptChunk`**: `id`, `transcript_id`, `video_id`, `start_seconds`, `end_seconds`, `text`, `chunk_index`.
7. **`LearningObjective`**: `id`, `course_id`, `module_id`, `lesson_id`, `description`.
8. **`Prerequisite`**: `id`, `course_id`, `lesson_id`, `description`, `is_met`.
9. **`LessonNote`**: `id`, `lesson_id`, `content_markdown`, `core_concepts_json`, `definitions_json`, `examples_json`, `pitfalls_json`, `takeaways_json`, `timestamps_json`.
10. **`Quiz`**: `id`, `course_id`, `module_id`, `lesson_id`, `title`, `quiz_type` (`lesson`, `module`, `placement`, `final`).
11. **`Question`**: `id`, `quiz_id`, `question_text`, `question_type` (`mcq`, `multi_select`, `short_answer`), `options_json`, `correct_answer_json`, `explanation`, `timestamp_reference`, `difficulty`.
12. **`QuizAttempt`**: `id`, `quiz_id`, `score`, `total_questions`, `answers_json`, `passed`, `created_at`.
13. **`Assignment`**: `id`, `lesson_id`, `title`, `instructions_markdown`, `starter_code`, `solution_code`.
14. **`Flashcard`**: `id`, `course_id`, `lesson_id`, `front_prompt`, `back_response`, `card_type`, `topic`.
15. **`RevisionSchedule`**: `id`, `flashcard_id`, `repetition_number`, `interval_days`, `ease_factor`, `next_review_date`, `last_reviewed_at`.
16. **`UserProgress`**: `id`, `course_id`, `current_streak_days`, `last_study_date`, `total_study_minutes`, `completed_lessons_count`.
17. **`Bookmark`**: `id`, `course_id`, `lesson_id`, `timestamp_seconds`, `note`, `created_at`.
18. **`PersonalNote`**: `id`, `lesson_id`, `timestamp_seconds`, `note_markdown`, `created_at`, `updated_at`.
19. **`TutorConversation`**: `id`, `course_id`, `title`, `created_at`.
20. **`TutorMessage`**: `id`, `conversation_id`, `role` (`user`, `assistant`), `content`, `timestamp_citations_json`, `created_at`.
21. **`ProcessingJob`**: `id`, `course_id`, `status` (`pending`, `processing`, `completed`, `failed`), `current_step`, `progress_percent`, `logs_json`, `error_message`, `created_at`, `updated_at`.
22. **`LearningPlan`**: `id`, `course_id`, `knowledge_level`, `daily_minutes`, `target_days`, `total_days`, `created_at`.
    - **`LearningPlanDay`**: `id`, `plan_id`, `day_number`, `is_rest_day`, `lesson_ids_json`, `estimated_minutes`, `is_completed`.

---

## 4. Pipeline Execution Architecture

```
[Job Worker: Ingestion]
   ├── yt-dlp metadata fetch -> Populates Course & Videos
   ├── Subtitle extraction / Whisper fallback -> Populates Transcript & Chunks
   │
[Job Worker: Global Content Analysis]
   ├── Aggregates transcript outline & topics
   │
[Job Worker: Curriculum Synthesizer]
   ├── Generates Modules & Lessons with source timestamp bounds
   │
[Job Worker: Parallel Lesson Generator]
   ├── Generates Markdown notes, definitions, exercises, and key timestamps
   ├── Generates Lesson Knowledge-Check Quizzes
   ├── Generates Concept Flashcards (SM-2 initialized)
   │
[Job Worker: Roadmap & Placement Generator]
   ├── Generates Day-by-day plan tailored to user's daily minutes
   ├── Generates Diagnostic Placement Test
   └── Marks Job 'completed'
```

---

## 5. RAG Engine Architecture for AI Tutor

1. **Context Indexing**: All transcript chunks and lesson notes are indexed in SQLite with full-text search (FTS5) and token metadata.
2. **Retrieval**:
   - Query parser identifies target course and optional active lesson.
   - Dual retrieval: keyword match on transcripts + targeted lesson note retrieval.
3. **Prompt Augmentation**:
   - System prompt instructs strict adherence to the provided context.
   - Formats citations as `[timestamp: SS]` or `[Video: "...", MM:SS]`.
   - Adopts user-specified persona (*Standard*, *Beginner ELI5*, *Socratic Hint*, *Problem Generator*).

---

## 6. Spaced Repetition (SM-2) Implementation

The classic SuperMemo-2 algorithm is implemented cleanly:
- Given quality rating $q \in \{0, 1, 2, 3, 4, 5\}$:
  - If $q < 3$: Reset repetition count $n = 0$, interval $I = 1$.
  - If $q \ge 3$:
    - If $n = 0$: $I_1 = 1$ day.
    - If $n = 1$: $I_2 = 6$ days.
    - If $n > 1$: $I_n = I_{n-1} \times EF$.
  - Ease Factor update:
    $$EF' = EF + (0.1 - (5 - q) \times (0.08 + (5 - q) \times 0.02))$$
    with constraint $EF' \ge 1.3$.
  - Next review date: $\text{Current Date} + I_n$ days.
