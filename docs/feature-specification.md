# CourseForge: Feature Specification

## 1. Scope & Core Objectives

CourseForge is a desktop-grade, single-user, local-first web application designed to run entirely on macOS. It converts single YouTube videos or multi-video playlists into rigorous, structured, and interactive courses with notes, quizzes, roadmaps, flashcards, and an AI tutor.

---

## 2. Detailed Functional Specifications

### F1: YouTube Ingestion & Metadata Extraction
- **Input**: YouTube individual watch URL (`https://www.youtube.com/watch?v=...`) or playlist URL (`https://www.youtube.com/playlist?list=...`).
- **Engine**: `yt-dlp` python interface.
- **Data Extracted**:
  - Playlist Title & Description (if playlist).
  - Video Titles, IDs, URLs, Durations (in seconds), Upload Dates, Thumbnails, Channel Names.
  - Video ordering in playlist.
  - Caption language availability track listing.
- **Handling**:
  - Detect invalid/unreachable URLs with explicit error responses.
  - Detect private/deleted videos with skip annotations and warnings.
  - Video preview list displayed before generation, allowing the user to uncheck/remove unwanted videos.

### F2: Transcript Extraction & Chunking Engine
- **Priority 1 (Captions/Subtitles)**: Extract official or auto-generated English (and original language) subtitles with timestamps using `yt-dlp` / `youtube-transcript-api`.
- **Priority 2 (Whisper Fallback)**: If no captions exist and Whisper fallback is enabled in settings, run local audio transcription.
- **Data Schema**:
  - `start_seconds` (float), `duration` (float), `text` (clean string).
- **Chunking**: Group continuous lines into ~5-minute or ~800-word contextual transcript chunks with start/end timestamps and clean text for LLM ingestion and vector indexing.
- **Integrity Guarantee**: Never fabricate or hallucinate transcripts if extraction fails; fail explicitly and notify user.

### F3: Global Content Analysis & Curriculum Synthesis
- **Input**: Aggregated transcripts and video durations across the entire course.
- **Extraction via LLM**:
  - Course Summary & Subject Identification.
  - Target Prerequisites and Required Background.
  - High-level Course Learning Objectives.
  - Logical Modules (Hierarchical grouping of topics).
  - Lessons per Module: Each lesson specifies title, summary, estimated study duration, and mapped source video(s) with start/end timestamp ranges.
- **Rules**:
  - Preserve source video references.
  - A long video can be partitioned into multiple lessons (e.g. 1-hour video into 4 topical lessons).
  - Multiple short videos can be grouped into one lesson if they address the same subtopic.

### F4: Deep Lesson Notes Generation
Every lesson generation pass produces comprehensive, self-contained educational material:
1. **Lesson Title & High-Level Summary**.
2. **Learning Objectives** (observable outcomes).
3. **Prerequisites & Core Terminology** (precise definitions).
4. **Detailed Explanations & Theory** (markdown format with LaTeX math where applicable).
5. **Concrete Step-by-Step Code / Practical Examples**.
6. **Common Pitfalls & Misconceptions**.
7. **Key Takeaways Checklist**.
8. **Video Timestamps Table** (linking specific concepts to video elapsed seconds).
9. **Interactive Practice Exercises** (hands-on challenges).
10. **Knowledge Check Questions** (formative mini-quiz).

### F5: Personalized Learning Roadmap Engine
- **Inputs**:
  - Current Knowledge Level: `Beginner`, `Intermediate`, `Advanced`.
  - Available Daily Study Time: `30 min`, `60 min`, `90 min`, `120 min`.
  - Target Completion Pace or Target Days.
- **Engine Output**:
  - Day-by-day plan (`Day 1`, `Day 2`, ..., `Day N`).
  - Daily assigned lessons, video watching time, study time, and review tasks.
  - Integrated revision days and milestone assessment checkpoints.
  - Dynamic rescheduling: If a user finishes early or misses a day, the remaining roadmap recalculates without losing completion records.

### F6: Diagnostic Placement Test
- Generates 8–15 diagnostic questions covering all course modules.
- Evaluates learner responses to determine prior mastery.
- Output:
  - Strong Topics vs. Weak Topics.
  - Recommended module/lesson skips (e.g. "You passed Module 1: Basics with 100%").
  - Learner override control: learner can choose to keep or skip any recommended lessons.

### F7: Assessment & Quiz Engine
- **Question Types**: Single-select Multiple Choice (MCQ), Multiple-select MCQ, Short Answer, Coding/Logic Challenge.
- **Properties**: Question text, options list, correct answer index/keys, detailed explanation, related module ID, related lesson ID, source timestamp.
- **Interactive Feedback**:
  - Instant scoring with percentage and pass/fail metric.
  - Comprehensive explanation of correct and incorrect options.
  - **Replay at Timestamp CTA**: Automatically seeks the embedded YouTube player to the video timestamp where the tested concept was taught.

### F8: Course-Aware AI Tutor (RAG)
- **Knowledge Base**: Lessons, notes, transcripts with timestamps, objectives.
- **Context Retrieval**: BM25 / Semantic chunk matching over lesson notes and transcripts.
- **Capabilities**:
  - Answer course-specific queries with timestamp citations.
  - Pedagogical modes: *Standard*, *Explain Like I'm a Beginner*, *Give Me a Hint*, *Test My Knowledge*.
  - Honesty constraint: State clearly if a question falls outside the ingested course materials.

### F9: Flashcards & Spaced Repetition (SM-2)
- Auto-extracts flashcard pairs (Concept/Definition, Question/Answer, Cloze deletion) from lesson notes.
- SM-2 Spaced Repetition Algorithm:
  - Intervals calculated based on recall rating (0 = Blackout, 1 = Incorrect, 2 = Hard, 3 = Good, 4 = Easy, 5 = Perfect).
  - Next review date, repetition count, and ease factor calculated dynamically.
- Daily due revision queue displayed on dashboard and revision screen.

### F10: Progress Tracking & Local Persistence
- Tracks lesson completion status, reading duration, quiz scores, flashcards reviewed, streak count, and last active timestamp.
- Persisted to local SQLite database.
- 100% local, exportable to JSON/SQLite backup file.
