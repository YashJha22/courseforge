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

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons
- **Backend**: Python 3.10+, FastAPI, SQLAlchemy 2.0, SQLite
- **AI & LLM**: Ollama (`qwen2.5-coder:7b`) / OpenAI-compatible endpoint
- **Video & Transcripts**: `yt-dlp`, `youtube-transcript-api`, `whisper`

---

## Documentation

- [Product Analysis](docs/product-analysis.md)
- [Feature Specification](docs/feature-specification.md)
- [User Flows](docs/user-flows.md)
- [UI Inventory](docs/ui-inventory.md)
- [Technical Architecture](docs/technical-architecture.md)
