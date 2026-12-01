# CourseForge 🎓
> A Local-First, AI-Powered YouTube-to-Course Learning Platform with Grounded RAG & Spaced Repetition.

**Live Demo (Read-Only Portfolio):** [https://courseforge-66rl.onrender.com](https://courseforge-66rl.onrender.com)

CourseForge turns unstructured YouTube videos and multi-hour bootcamps into structured, interactive courses — complete with hierarchical modules, markdown lesson notes, timestamped quizzes, SM-2 flashcards, and a grounded RAG AI tutor with clickable `[MM:SS]` citations.

---

## Highlights

- **100% Local & Private Mode**: Runs on your machine with local **Ollama** (`qwen2.5-coder:7b`) and SQLite — zero subscriptions, zero API fees, zero telemetry.
- **YouTube Video & Playlist Ingestion**: Fetches metadata, playlist order, and full timestamped transcripts with native caption parsing and automatic **OpenAI Whisper** fallback.
- **Structured Curriculum Synthesis**: Automatically segments content into hierarchical modules and bite-sized lessons with explicit prerequisites using schema-validated LLM outputs.
- **Independent Lesson Workspace**: Synchronized YouTube player + markdown study notes, code blocks, key definitions, exercises, and takeaways.
- **Paced Daily Learning Plan & Placement Pre-Test**: Splits courses into daily study quotas (30–120 min/day) and trims known topics via a diagnostic pre-test.
- **Timestamped Quizzes**: Replays the exact moment of explanation in the video when you miss a question.
- **Grounded AI Tutor (RAG)**: Chat with an AI mentor grounded in transcript chunks with verifiable `[MM:SS]` citations and adaptive modes (Standard, Beginner ELI5, Socratic Hint, Practice Generator).
- **Spaced Repetition Flashcards (SM-2)**: Automated flashcard generation scheduled with SuperMemo-2 intervals.

---

## Tech Stack

- **Backend & AI:** Python 3.11+, FastAPI, Pydantic v2, OpenAI SDK (Structured Outputs), Grounded RAG, SQLAlchemy 2.0, SQLite (PostgreSQL-ready)
- **Media & Transcription:** `yt-dlp`, `youtube-transcript-api`, OpenAI Whisper (speech-to-text fallback)
- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons
- **DevOps & Testing:** Multi-stage Docker, Render Cloud (`render.yaml` IaC), Pytest (52 automated unit & integration tests)

---

## Quick Start (Run Locally with Free Ollama)

### Prerequisites
- Python 3.10+
- Node.js 18+
- [Ollama](https://ollama.com) installed and running

### 1. Clone & Install Backend
```bash
git clone https://github.com/YashJha22/courseforge.git
cd courseforge

python3 -m venv backend/venv
source backend/venv/bin/activate
pip install -r backend/requirements.txt
```

### 2. Build Frontend
```bash
cd frontend
npm install --legacy-peer-deps
npm run build
cd ..
```

### 3. Pull Local Model & Start CourseForge
```bash
ollama pull qwen2.5-coder:7b
uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
```
Open **[http://127.0.0.1:8000](http://127.0.0.1:8000)** and click **New course** to turn any YouTube video or playlist into a structured course.

*(Optional: copy `.env.example` to `.env` to configure OpenAI/Groq or custom settings.)*

### Run with Docker
```bash
docker build -t courseforge .
docker run -p 7860:7860 -e DEMO_MODE=false courseforge
```

---

## Public Demo Mode & Sample Course Seeding

CourseForge supports a managed **Demo Mode** (`DEMO_MODE=true`) for public portfolio hosting:
```bash
# Sanitize selected local courses into backend/seed/demo.db (excludes personal notes, bookmarks, and keys)
python scripts/make_demo_db.py 1 2
```
On container startup, if the database is missing or empty, CourseForge automatically seeds from `backend/seed/demo.db`.

---

## Documentation

- [Product Analysis](docs/product-analysis.md)
- [Feature Specification](docs/feature-specification.md)
- [User Flows](docs/user-flows.md)
- [UI Inventory](docs/ui-inventory.md)
- [Technical Architecture](docs/technical-architecture.md)

---

## License

MIT License — see [LICENSE](LICENSE) for details.  
Created by **Yash Jha** ([GitHub](https://github.com/YashJha22)).
