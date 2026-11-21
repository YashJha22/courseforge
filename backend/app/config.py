import os
from pathlib import Path
from pydantic_settings import BaseSettings

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)
try:
    os.chmod(DATA_DIR, 0o700)
except OSError:
    pass

BACKUPS_DIR = DATA_DIR / "backups"
BACKUPS_DIR.mkdir(parents=True, exist_ok=True)
try:
    os.chmod(BACKUPS_DIR, 0o700)
except OSError:
    pass

class Settings(BaseSettings):
    APP_NAME: str = "CourseForge"
    DATABASE_URL: str = f"sqlite:///{DATA_DIR / 'courseforge.db'}"
    OLLAMA_BASE_URL: str = "http://localhost:11434"
    DEFAULT_LLM_MODEL: str = "qwen2.5-coder:7b"
    OPENAI_API_BASE: str = ""
    OPENAI_API_KEY: str = ""
    OPENAI_MODEL: str = ""
    ACTIVE_PROVIDER: str = "ollama"  # 'ollama' or 'openai'
    WHISPER_FALLBACK_ENABLED: bool = False
    WHISPER_MODEL_SIZE: str = "base"
    ALLOWED_HOSTS: str = ""  # Comma-separated extra allowed hosts (e.g. *.onrender.com)
    ALLOWED_ORIGINS: str = ""  # Comma-separated extra allowed CORS origins
    CANONICAL_DOMAIN: str = ""  # Canonical URL for SEO / Sitemap (e.g. https://courseforge.onrender.com)
    GOOGLE_SITE_VERIFICATION: str = ""  # Google Search Console site verification code
    YOUTUBE_COOKIES_FILE: str = ""  # Path to cookies.txt file for yt-dlp
    YOUTUBE_COOKIES: str = ""  # Raw cookies.txt string content from environment variable
    YOUTUBE_PROXY: str = ""  # Optional proxy URL (http://... or socks5://...) for YouTube queries
    DEMO_MODE: bool = False  # When True, disables course creation and ingestion for public demo
    ADMIN_TOKEN: str = ""  # Secret token passed via X-Admin-Token to override demo restrictions

    class Config:
        env_file = ".env"
        extra = "ignore"

settings = Settings()
