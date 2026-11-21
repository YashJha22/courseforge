from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.middleware.trustedhost import TrustedHostMiddleware
from sqlalchemy.orm import Session

from backend.app.config import settings
from backend.app.database import init_db, SessionLocal
from backend.app.models.models import ProcessingJob
from backend.app.routers import (
    courses, lessons, quizzes, roadmap, flashcards, tutor, jobs, settings as settings_router, stats, seo
)

app = FastAPI(
    title="CourseForge API",
    description="Local-first AI-powered YouTube-to-Course Learning Platform",
    version="1.0.0"
)

# Host allowlist for DNS rebinding protection (SEC-CF-012)
BASE_ALLOWED_HOSTS = [
    "localhost",
    "127.0.0.1",
    "localhost:8000",
    "127.0.0.1:8000",
    "localhost:5173",
    "127.0.0.1:5173",
    "localhost:4173",
    "127.0.0.1:4173",
    "testserver",
]

extra_hosts = [h.strip() for h in settings.ALLOWED_HOSTS.split(",") if h.strip()]
if "*" in extra_hosts:
    ALLOWED_HOSTS = ["*"]
else:
    ALLOWED_HOSTS = list(set(BASE_ALLOWED_HOSTS + extra_hosts))

app.add_middleware(
    TrustedHostMiddleware,
    allowed_hosts=ALLOWED_HOSTS
)

# Enable CORS (SEC-CF-001)
BASE_ALLOWED_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
]

extra_origins = [o.strip() for o in settings.ALLOWED_ORIGINS.split(",") if o.strip()]
ALLOWED_ORIGINS = list(set(BASE_ALLOWED_ORIGINS + extra_origins))

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "DELETE", "PUT", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)

@app.middleware("http")
async def security_and_csrf_middleware(request: Request, call_next):
    """
    Validates origin on state-changing requests (SEC-CF-013)
    and enforces HTTP security headers (SEC-CF-010).
    """
    # 1. State-changing requests origin / CSRF verification (POST, PUT, PATCH, DELETE)
    if request.method in ("POST", "PUT", "PATCH", "DELETE"):
        origin = request.headers.get("origin")
        if origin:
            is_same_origin = origin.rstrip("/") == str(request.base_url).rstrip("/")
            if origin not in ALLOWED_ORIGINS and not is_same_origin and "*" not in ALLOWED_ORIGINS:
                return JSONResponse(
                    status_code=403,
                    content={"detail": f"Cross-origin request from origin '{origin}' is forbidden."}
                )
        else:
            # If Origin is absent, check for cross-site browser indicators
            sec_fetch_site = request.headers.get("sec-fetch-site")
            sec_fetch_mode = request.headers.get("sec-fetch-mode")
            if sec_fetch_site == "cross-site":
                return JSONResponse(
                    status_code=403,
                    content={"detail": "Cross-site request is forbidden."}
                )
            if sec_fetch_mode == "navigate":
                return JSONResponse(
                    status_code=403,
                    content={"detail": "Cross-site navigation is forbidden."}
                )

    # Process request
    response = await call_next(request)

    # 2. Add Content Security Policy and security headers (SEC-CF-010)
    response.headers["Content-Security-Policy"] = (
        "default-src 'self'; "
        "script-src 'self' 'unsafe-inline' https://www.youtube.com https://s.ytimg.com; "
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
        "font-src 'self' https://fonts.gstatic.com data:; "
        "frame-src https://www.youtube.com https://www.youtube-nocookie.com; "
        "img-src 'self' data: https://img.youtube.com https://i.ytimg.com; "
        "connect-src 'self' http://localhost:8000 http://127.0.0.1:8000 http://localhost:5173 http://127.0.0.1:5173 https:;"
    )
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "SAMEORIGIN"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"

    return response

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
app.include_router(seo.router)

@app.on_event("startup")
def on_startup():
    init_db()
    # Recover stale / interrupted jobs on restart
    db = SessionLocal()
    try:
        stale_jobs = db.query(ProcessingJob).filter(ProcessingJob.status.in_(["processing", "pending"])).all()
        for j in stale_jobs:
            j.status = "failed"
            j.error_message = "Job was interrupted by application restart. Please re-generate."
        if stale_jobs:
            db.commit()
    except Exception:
        db.rollback()
    finally:
        db.close()

@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    import logging
    logging.exception(f"Unhandled exception on {request.url.path}: {exc}")
    return JSONResponse(
        status_code=500,
        content={"detail": "An internal server error occurred. Please try again later."}
    )

@app.get("/health")
@app.get("/api/health")
def health_check():
    return {"status": "ok", "app": settings.APP_NAME, "version": "1.0.0"}

@app.get("/api/config")
def get_app_config():
    return {
        "demo_mode": settings.DEMO_MODE,
        "app_name": settings.APP_NAME,
        "version": "1.0.0"
    }

# Mount static frontend production build if available
from pathlib import Path
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

frontend_dist = Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"
if frontend_dist.exists() and (frontend_dist / "index.html").exists():
    assets_dir = frontend_dist / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str):
        if full_path.startswith("api/") or full_path in ("docs", "redoc", "openapi.json", "health"):
            return JSONResponse(status_code=404, content={"detail": "Not found"})
        target_file = frontend_dist / full_path
        if target_file.exists() and target_file.is_file():
            return FileResponse(target_file)
        return FileResponse(frontend_dist / "index.html")
