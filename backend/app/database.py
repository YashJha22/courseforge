import os
import shutil
import sqlite3
from pathlib import Path
from sqlalchemy import create_engine, event
from sqlalchemy.orm import declarative_base, sessionmaker
from backend.app.config import settings, DATA_DIR, BASE_DIR

# SQLite requires check_same_thread=False for FastAPI concurrency
engine = create_engine(
    settings.DATABASE_URL,
    connect_args={"check_same_thread": False}
)

@event.listens_for(engine, "connect")
def set_sqlite_pragma(dbapi_connection, connection_record):
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA journal_mode=WAL;")
    cursor.execute("PRAGMA busy_timeout=10000;")
    cursor.execute("PRAGMA foreign_keys=ON;")
    cursor.close()

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def seed_demo_db_if_empty():
    """
    If the SQLite database is missing or empty on startup (e.g. in an ephemeral container),
    automatically seed it from backend/seed/demo.db so sample courses always exist.
    """
    db_file = DATA_DIR / "courseforge.db"
    demo_seed = BASE_DIR / "seed" / "demo.db"

    if not demo_seed.exists():
        return

    should_seed = False
    if not db_file.exists() or db_file.stat().st_size == 0:
        should_seed = True
    else:
        try:
            conn = sqlite3.connect(db_file)
            cur = conn.cursor()
            cur.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='courses';")
            if cur.fetchone():
                cur.execute("SELECT COUNT(*) FROM courses;")
                count = cur.fetchone()[0]
                if count == 0:
                    should_seed = True
            else:
                should_seed = True
            conn.close()
        except Exception:
            should_seed = True

    if should_seed:
        try:
            DATA_DIR.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(demo_seed, db_file)
            try:
                os.chmod(db_file, 0o600)
            except OSError:
                pass
        except Exception as e:
            print(f"[CourseForge] Warning: Failed to seed demo database: {e}")

def init_db():
    # Seed demo courses if database is empty
    seed_demo_db_if_empty()
    # Import all models before create_all
    import backend.app.models.models
    Base.metadata.create_all(bind=engine)
