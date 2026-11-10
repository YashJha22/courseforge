# CourseForge: Product Analysis & CourseIt Reverse Engineering

## 1. Executive Summary

This document analyses the design, user experience, feature architecture, and underlying mechanisms of **Courseit** (inspected at `https://www.courseit.xyz/`), and derives the specifications for **CourseForge**—our local-first, privacy-respecting, single-user desktop learning application running locally on macOS.

Courseit positions itself as: *"Turn any YouTube video into a course you actually finish. Paste a link. Get lessons, quizzes and a plan that fits your day."*

---

## 2. Courseit Product Breakdown & Inspection Results

### 2.1 Verified Features (Directly Observed & Documented)

1. **YouTube URL Ingestion**:
   - Accepts individual YouTube video URLs or entire playlist URLs (advertised up to 20 hours).
   - Video order and playlist metadata are preserved.
   - Live metric counters track hours processed and courses built.
2. **Modular Curriculum & Lesson Segmentation**:
   - Courses are split into numbered sequential lessons with specific estimated durations (e.g., 6m, 12m, 15m).
   - Lessons do not follow a naive 1:1 mapping with videos; long videos are segmented into logical bite-sized lessons with titles and summaries.
3. **Paced Daily Learning Plan ("The Plan")**:
   - Courses display a multi-day plan (e.g. "3 days at 90 min a day").
   - Users can select their daily commitment (30m, 60m, 90m, 120m).
   - Day tabs (`Day 1 (today)`, `Day 2`, `Day 3`) group lessons into achievable daily milestones with total day duration and lesson count.
4. **Adaptive Placement Test**:
   - Prominently featured on the course overview: *"Already know some of this? A 2-minute test skips the lessons you know."*
   - Pre-tests evaluate prerequisite and topic knowledge. Lessons already known are marked as "Known" and pruned from the schedule, reducing e.g. a 6h 02m course to 2h 40m.
5. **Video & Lesson Notes Synergy ("Watch it, then read it")**:
   - Two core modalities: distraction-free embedded video and comprehensive written study notes generated directly from the spoken transcript.
6. **Timestamp-Linked Quizzes & Replay on Error ("Miss one, replay the moment")**:
   - Every lesson concludes with knowledge-check quizzes.
   - Crucial UX innovation: when an incorrect answer is selected, an action button appears (e.g. *"Replay 3:12 that explains it"*), jumping the video player directly to the exact timestamp where the concept was taught.
7. **Time-Stamped Personal Notes ("Notes pinned to the moment")**:
   - Learners can jot personal notes while watching; notes automatically capture the active video timestamp. Clicking any note seeks the player back to that exact instant.
8. **Roadmaps**:
   - Multi-course curriculum chaining (e.g. Stage 1: Python → Stage 2: Math for ML → Stage 3: ML → Stage 4: GenAI).

### 2.2 Features That Could Not Be Directly Inspected (Authenticated/Paywalled)

The following areas require OAuth / paid build credit on Courseit:
- Live generation streaming logs inside the course builder.
- Interactive placement test evaluation engine in real-time.
- Interactive multi-stage roadmap editor.
- In-progress user streak and spaced-repetition algorithm behind the login wall.

### 2.3 Proposed Improvements for CourseForge (Local-First Architecture)

| Dimension | Courseit (SaaS) | CourseForge (Our Architecture) |
|---|---|---|
| **Privacy & Auth** | Requires Google/GitHub/X OAuth; cloud-hosted database. | **100% Local-First**. Zero sign-ups, no tracking, SQLite stored in user directory. |
| **AI Cost & Dependency** | Cloud API (NVIDIA Nemotron / proprietary backend) with ₹199-₹999/mo subscription limits. | **Zero API cost**. Local **Ollama** (`qwen2.5-coder:7b`, etc.) + optional OpenAI-compatible provider. |
| **Duration Limits** | Hard caps: 5h (Basic), 10h (Pro), 20h (Max). | **No artificial limits**. Processes playlists of any size with local chunking. |
| **Transcription Fallback** | Captions only; fails or skips if no caption track exists. | **Dual Engine**: Captions first via `yt-dlp` / `youtube-transcript-api`; optional local **Whisper** fallback. |
| **AI Tutor** | Basic lesson QA. | **RAG-powered interactive tutor**: Course-level & lesson-level context, timestamp citations, hint mode, multiple explanation levels. |
| **Flashcards & Revision** | Static study notes. | **Built-in Spaced Repetition (SM-2)**: Auto-generated flashcards from lesson core concepts, daily due queue, and weak-topic tracking. |
| **Data Ownership** | Vendor lock-in, subject to cloud availability. | Complete data ownership: one-click database backup and restore, Markdown export. |

---

## 3. Product Vision for CourseForge

CourseForge transforms passive video watching into active, retention-driven mastery:
1. **Intelligent Ingestion**: Parse video playlists, extracting genuine transcripts with millisecond timestamps.
2. **Deep Content Synthesis**: Synthesize transcripts into organized modules, prerequisites, real-world examples, and pitfalls.
3. **Personalized Roadmapping**: Tailor pacing according to daily bandwidth (30–120 min) and learner background.
4. **Active Learning Feedback Loops**: Interactive quizzes linked to exact video moments and automated spaced-repetition flashcards.
5. **Contextual AI Mentorship**: A local RAG tutor answering questions strictly based on the imported course material.
