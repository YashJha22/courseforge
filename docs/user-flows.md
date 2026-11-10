# CourseForge: User Flows

## 1. Flow Overview

CourseForge models the complete cognitive lifecycle of a self-directed learner: from importing raw video material to paced learning, active testing, and long-term spaced retention.

```mermaid
flowchart TD
    A([YouTube Video or Playlist URL]) --> B[Inspect & Filter Videos]
    B --> C[Configure Learner Level & Daily Time]
    C --> D[Background Pipeline: Ingestion & Generation]
    D --> E[Course Overview & Workspace]
    E --> F{Optional: Placement Test?}
    F -- Yes --> G[Take Placement Test]
    G --> H[Adjust Plan: Skip Known Lessons]
    F -- No --> I[Start Lesson 1]
    H --> I
    I --> J[Watch Video with Clickable Timestamps]
    J --> K[Study Detailed Teaching Notes]
    K --> L[Take In-Lesson Quiz]
    L -- Wrong Answer --> M[Click 'Replay Moment' Seek Video]
    M --> L
    L -- Passed --> N[Mark Lesson Complete]
    N --> O[Review Daily Flashcards]
    O --> P[Chat with AI Tutor for Unclear Points]
    P --> Q[Next Lesson in Daily Plan]
```

---

## 2. Key User Journeys

### Journey 1: Course Creation & Customization
1. **Navigate to "Create Course"**: User pastes a YouTube URL (video or playlist).
2. **Instant Pre-flight Analysis**:
   - Backend queries `yt-dlp` to fetch metadata (title, author, video list, total duration, thumbnail, available subtitle languages).
   - UI displays list of detected videos with checkboxes, titles, and durations.
3. **Configure Learning Parameters**:
   - Knowledge Level: *Beginner* / *Intermediate* / *Advanced*.
   - Daily Study Commitment: *30 min* / *60 min* / *90 min* / *120 min*.
4. **Initiate Generation**:
   - User clicks **"Generate Course"**.
   - Background job starts with persistent job ID.
   - Live status stepper displays:
     1. `Extracting Transcripts`
     2. `Analyzing Global Topics`
     3. `Synthesizing Curriculum & Modules`
     4. `Generating Lesson Notes & Exercises`
     5. `Formulating Placement Test & Quizzes`
     6. `Building Daily Learning Plan`
     7. `Generating Spaced Flashcards`
   - User can monitor progress or navigate away; job state is persisted in SQLite.

---

### Journey 2: Diagnostic Placement Test
1. Learner opens new course workspace.
2. Clicks banner: **"Take the Placement Test (2 min)"**.
3. Diagnostic test presents 8–12 questions spanning beginner to advanced course modules.
4. On completion:
   - Results break down score by module (e.g. *Module 1: 100%*, *Module 2: 75%*, *Module 3: 20%*).
   - System flags lessons from Module 1 as recommended to skip.
   - Learner toggles desired skips and clicks **"Apply to Learning Plan"**.
   - Daily roadmap recalculates remaining total hours and days.

---

### Journey 3: Lesson Learning & Interactive Quiz
1. Learner opens active lesson from today's plan.
2. Layout features:
   - Top / Left: Embedded YouTube player synced to lesson video segment.
   - Interactive transcript tab: Click any line to seek video.
   - Comprehensive Lesson Notes: Deep explanations, definitions, code blocks with syntax highlighting, common gotchas, and exercises.
   - Personal Notes: Quick markdown scratchpad saved locally per lesson with timestamp tagging.
3. **End of Lesson Quiz**:
   - Learner selects answers for knowledge-check questions.
   - Correct answer: Green confirmation with detailed concept explanation.
   - Incorrect answer: Red alert + **"Replay at [MM:SS] that explains this"** button. Clicking seeks video directly to the explanation timestamp.
4. Click **"Mark Lesson Complete"**. System logs study duration, updates streak, and marks progress.

---

### Journey 4: AI Tutor Consultation
1. Learner encounters difficult code snippet or concept.
2. Opens **AI Tutor** drawer or dedicated view.
3. Selects tutor mode:
   - *Standard Assistant*
   - *Explain with Metaphors (Beginner)*
   - *Socratic Hints (Don't give away the answer)*
   - *Generate Practice Problems*
4. AI Tutor generates grounded response using RAG over the video transcripts, lesson notes, and course modules.
5. AI cites timestamps (e.g., `[Video 2 @ 04:35]`) which can be clicked to seek video.

---

### Journey 5: Spaced Repetition Revision
1. Learner opens **Revision** tab from sidebar.
2. Dashboard indicates `X cards due today`.
3. Flashcard interface presents Question / Front card.
4. Learner reveals Back card.
5. Learner rates recall difficulty (Again / Hard / Good / Easy).
6. SM-2 engine calculates new interval ($I$) and next review timestamp, updating SQLite record.
