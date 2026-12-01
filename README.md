---
title: CourseForge
emoji: 🎓
colorFrom: red
colorTo: yellow
sdk: docker
app_port: 7860
pinned: false
---

# CourseForge 🛠️🎓
> A Personal, Local-First, AI-Powered YouTube-to-Course Learning Platform.

Inspired by CourseIt (courseit.xyz), built specifically for self-directed learners who want to turn unstructured YouTube videos and multi-hour bootcamps into rigorous, actionable, and completed courses.

---

## Highlights

- **100% Local & Private**: Runs entirely on your Mac. No user accounts, no subscriptions, no telemetry.
- **YouTube Video & Playlist Ingestion**: Fetches metadata, order, and full timestamped transcripts with native caption parsing and Whisper fallback.
- **Deep Curriculum Synthesis**: Automatically groups concepts into hierarchical modules and bite-sized lessons with explicit prerequisites.
- **Independent Lesson Teaching Material**: Markdown notes with code blocks, key definitions, practical exercises, and takeaways.
- **Paced Daily Learning Plan**: Splits courses into manageable daily quotas (30, 60, 90, 120 min/day).
- **Placement Pre-Test**: 2-minute diagnostic test that identifies prior knowledge and trims the course schedule.
- **Timestamped Quizzes**: Immediate video replay at the exact moment of explanation upon an incorrect answer.
- **Grounded AI Tutor (RAG)**: Chat with an AI mentor with direct timestamp citations and multiple explanation levels (Standard, Beginner ELI5, Socratic Hint, Practice Generator).
- **Spaced Repetition Flashcards (SM-2)**: Automated flashcard generation with spaced repetition intervals.

---

## Tech Stack

- **Backend & AI:** Python 3.11+, FastAPI, Pydantic v2, OpenAI SDK (Structured Outputs), Grounded RAG, SQLAlchemy 2.0, SQLite (PostgreSQL-ready)
- **Media & Transcription:** `yt-dlp`, `youtube-transcript-api`, OpenAI Whisper (automatic speech-to-text fallback)
- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons
- **DevOps & Testing:** Multi-stage Docker, Render Cloud (`render.yaml` IaC), Pytest (52 automated unit & integration tests)

**Live Demo:** [https://courseforge-66rl.onrender.com](https://courseforge-66rl.onrender.com)

---

## Documentation

- [Product Analysis](docs/product-analysis.md)
- [Feature Specification](docs/feature-specification.md)
- [User Flows](docs/user-flows.md)
- [UI Inventory](docs/ui-inventory.md)
- [Technical Architecture](docs/technical-architecture.md)

---

## Public Demo Mode & Sample Course Seeding 🚀

CourseForge supports a managed **Demo Mode** for public hosting (e.g. Hugging Face Spaces portfolio):

### 1. Generating Seed Courses
Because cloud containers have ephemeral filesystems, pre-seeded courses ensure strangers immediately see populated courses:
```bash
# Generate courses locally on your machine, then run:
python scripts/make_demo_db.py 1 2

# This creates a sanitized backend/seed/demo.db (excluding personal notes, bookmarks, quiz logs, and API keys).
# Commit backend/seed/demo.db to your repository.
```
On startup, if the database is missing or empty, CourseForge automatically copies `backend/seed/demo.db` to restore all sample courses.

### 2. Environment Variables for Deployment
- `DEMO_MODE=true`: Disables course creation, video ingestion, and deletions for public visitors.
- `ADMIN_TOKEN=your_secret_token`: Optional override token passed in the `X-Admin-Token` header to create courses even when `DEMO_MODE=true`.
- `ACTIVE_PROVIDER=openai`: Cloud LLM provider (`openai` or `ollama`).
- `OPENAI_API_KEY`: API key for OpenAI / OpenRouter / Groq.
- `OPENAI_MODEL=gpt-4o-mini`: Model name for AI Tutor.
