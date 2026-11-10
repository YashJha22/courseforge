# CourseForge: UI Inventory & Component Catalog

## 1. Visual Hierarchy & Design System

- **Philosophy**: Clean, academic, distraction-free, high legibility.
- **Color Palette**:
  - Dark Theme: Deep slate background (`#0B0F17` / `#111827`), elevated panel card surface (`#1E293B`), emerald green accents (`#10B981`), amber warnings (`#F59E0B`), indigo brand highlights (`#6366F1`).
  - Light Theme: Clean warm white (`#F8FAFC` / `#FFFFFF`), slate borders (`#E2E8F0`), charcoal typography (`#0F172A`).
- **Typography**: Inter / system UI sans-serif for interface; JetBrains Mono / Fira Code for code blocks and timestamps.

---

## 2. Global Shell & Navigation

- **Sidebar (Collapsible)**:
  - Brand Logo & Version (`CourseForge · Local AI`).
  - Navigation Links:
    1. **Dashboard** (`/`)
    2. **My Courses** (`/courses`)
    3. **Create Course** (`/create`)
    4. **AI Tutor** (`/tutor`)
    5. **Revision** (`/revision`)
    6. **Settings** (`/settings`)
  - Active Streak counter pill (e.g. `🔥 4 Day Streak`).
  - Theme toggle (Sun/Moon).

---

## 3. Screen Inventory

### Screen 1: Dashboard (`/`)
- **Metric Highlights**:
  - Courses in Progress, Lessons Completed, Total Hours Learned, Today's Due Flashcards.
- **Continue Learning Banner**:
  - Card of the most recently studied course with progress bar, next lesson button, and estimated lesson time.
- **Today's Study Plan**:
  - List of lessons scheduled for today according to user's daily study quota.
- **Due Revision Queue**:
  - Preview of flashcards scheduled for review today.

---

### Screen 2: Course Creation (`/create`)
- **URL Input Section**:
  - Text input for YouTube video or playlist URL.
  - "Inspect Link" button to fetch metadata without triggering full generation.
- **Inspection Preview Card**:
  - Course/Playlist Title, Author/Channel, Total detected duration, Thumbnail.
  - Video Table/List: Checkbox to toggle inclusion, thumbnail, title, duration, caption status badge.
- **Generation Settings**:
  - Learner Level Radio/Buttons: *Beginner*, *Intermediate*, *Advanced*.
  - Daily Study Budget: *30 min*, *60 min*, *90 min*, *120 min*.
  - AI Model Selector: Dropdown showing detected local Ollama models (defaulting to `qwen2.5-coder:7b`) and OpenAI-compatible endpoints.
- **Generation Progress Modal / Stepper**:
  - Live progress bar with stage indicator, active step details, streaming logs, and cancel button.

---

### Screen 3: Course List (`/courses`)
- Grid / List view of all locally stored courses.
- Filter: All, Active, Completed.
- Card metrics:
  - Thumbnail, Title, Channel, Duration (hours & minutes), Total Lessons, Completion % progress bar, Last accessed date.
  - Quick action: "Open Course", "Delete", "Export".

---

### Screen 4: Course Workspace (`/courses/:id`)
- **Course Header**:
  - Title, Channel, Total Duration, Number of Modules, Number of Lessons.
  - Action buttons: "Continue Lesson", "Placement Test", "Course Settings".
- **Placement Test Banner**:
  - Highlighted card: "Already familiar with parts of this? Take the 2-minute placement test to tailor your plan."
- **Daily Roadmap Tabs ("The Plan")**:
  - Segmented day tabs (`Day 1 (Today)`, `Day 2`, `Day 3`, ...).
  - Summary per day: Total lessons, estimated minutes.
  - List of lessons scheduled for the selected day with status (Pending, Done, Skipped).
- **Curriculum Syllabus**:
  - Accordion list of Modules.
  - Each module lists lessons with order number, title, duration, video source, and completion check.

---

### Screen 5: Placement Test View (`/courses/:id/placement`)
- Diagnostic questionnaire:
  - 8–15 questions covering key concepts.
  - Radio options, submit answer button.
- Results Breakdown:
  - Topic-by-topic diagnostic radar / score list.
  - Recommended lessons to skip.
  - "Apply to Schedule" confirmation button.

---

### Screen 6: Lesson Workspace (`/courses/:id/lessons/:lessonId`)
- **Header Bar**:
  - Back to Course link.
  - Lesson title & order number.
  - Navigation controls: Previous Lesson, Next Lesson.
  - Bookmark toggle icon.
  - "Mark Complete" toggle button.
- **Dual Pane Layout**:
  - **Left / Media Pane**:
    - Embedded YouTube Video Player with start/end bounds for this lesson.
    - Video Controls bar: playback speed, quick seek to timestamps.
    - Collapsible Sub-tabs:
      - *Interactive Transcript*: Spoken transcript lines with clickable timestamp tags (e.g. `[02:14]`).
      - *Personal Notes*: Markdown editor saved to local SQLite for this lesson.
  - **Right / Teaching Content Pane**:
    - Tab 1: **Teaching Notes**:
      - Learning Objectives.
      - Prerequisite refresher.
      - Core Theory & Concepts.
      - Step-by-Step Code / Practical Examples with copy button.
      - Pitfalls & Gotchas.
      - Key Takeaways.
      - Practice Exercises.
    - Tab 2: **Lesson Quiz**:
      - Formative assessment questions.
      - Selected answer checking.
      - Error feedback card with **"Replay at [MM:SS]"** button that seeks the video player.
    - Tab 3: **Lesson Flashcards**:
      - Concepts from this lesson ready for revision.

---

### Screen 7: AI Tutor (`/tutor` or Modal Drawer)
- **Course/Lesson Selector**: Choose which course context to converse about.
- **Tutor Persona / Mode**:
  - General Tutor
  - Socratic Hint Mode
  - Beginner Friendly (ELI5)
  - Practice Problem Generator
- **Chat Feed**:
  - User messages.
  - Assistant responses formatted in Markdown with code blocks, math formulas, and clickable timestamp references.
- **Chat Input**:
  - Auto-expanding textarea, "Send" button, suggested quick prompts.

---

### Screen 8: Revision & Spaced Repetition (`/revision`)
- **Queue Overview**:
  - Total due cards today, new cards, mastered cards.
- **Interactive Flashcard Card**:
  - Flip animation between Front (Question / Concept) and Back (Answer / Explanation).
  - Rating Buttons:
    - `Again (< 1d)`
    - `Hard (1d)`
    - `Good (3d)`
    - `Easy (7d)`
- **Weak Topics Section**:
  - Highlights topics with high error rates in quizzes for focused review.

---

### Screen 9: Settings (`/settings`)
- **Ollama Configuration**:
  - Endpoint URL (`http://localhost:11434`).
  - Connection status check ("Test Connection").
  - Model selection dropdown (`qwen2.5-coder:7b`, etc.) with refresh button.
- **OpenAI-Compatible Configuration (Optional)**:
  - Base URL, API Key, Model Name.
- **Transcription Options**:
  - Captions first (Default: On).
  - Local Whisper fallback toggle & model size (`tiny`, `base`, `small`).
- **Database Backup & Restore**:
  - "Download Database Backup (.sqlite)" button.
  - "Restore from Backup" file upload.
