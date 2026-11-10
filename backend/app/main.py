from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.app.config import settings
from backend.app.database import init_db
from backend.app.routers import (
    courses, lessons, quizzes, roadmap, flashcards, tutor, jobs, settings as settings_router, stats
)

app = FastAPI(
    title="CourseForge API",
    description="Local-first AI-powered YouTube-to-Course Learning Platform",
    version="1.0.0"
)

# Enable CORS strictly for local Vite frontend
ALLOWED_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "DELETE", "PUT", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)

# Mount API routers
app.include_router(courses.router)
app.include_router(lessons.router)
app.include_router(quizzes.router)
app.include_router(roadmap.router)
app.include_router(flashcards.router)
app.include_router(tutor.router)
app.include_router(jobs.router)
app.include_router(settings_router.router)
app.include_router(stats.router)

@app.on_event("startup")
def on_startup():
    init_db()

@app.get("/api/health")
def health_check():
    return {"status": "ok", "app": settings.APP_NAME, "version": "1.0.0"}
