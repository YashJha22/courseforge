import os
import uuid
import sqlite3
import shutil
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Request
from fastapi.responses import FileResponse
from sqlalchemy import text
from sqlalchemy.orm import Session

from backend.app.config import settings, DATA_DIR, BACKUPS_DIR
from backend.app.database import get_db, engine
from backend.app.schemas.schemas import SettingsResponse, SettingsUpdateRequest
from backend.app.services.llm import LLMService, validate_llm_base_url

router = APIRouter(prefix="/api/settings", tags=["Settings"])

MAX_RESTORE_SIZE = 50 * 1024 * 1024  # 50 MB limit
MAX_BACKUP_RETENTION = 5  # Retain at most 5 backup snapshots

def prune_old_backups(directory: os.PathLike, pattern: str, max_keep: int = MAX_BACKUP_RETENTION):
    """Enforce backup retention by purging oldest snapshots beyond max_keep."""
    try:
        from pathlib import Path
        dir_path = Path(directory)
        archives = sorted(dir_path.glob(pattern), key=lambda p: p.stat().st_mtime)
        if len(archives) > max_keep:
            for old_archive in archives[:-max_keep]:
                try:
                    old_archive.unlink()
                except OSError:
                    pass
    except Exception:
        pass

@router.get("", response_model=SettingsResponse)
async def get_settings():
    """Retrieve current application configuration and discover installed Ollama models."""
    available_models = await LLMService.get_available_models()
    has_key = bool(settings.OPENAI_API_KEY and len(settings.OPENAI_API_KEY.strip()) > 0)
    return SettingsResponse(
        ollama_base_url=settings.OLLAMA_BASE_URL,
        default_llm_model=settings.DEFAULT_LLM_MODEL,
        available_ollama_models=available_models,
        openai_api_base=settings.OPENAI_API_BASE,
        openai_model=settings.OPENAI_MODEL,
        active_provider=settings.ACTIVE_PROVIDER,
        whisper_fallback_enabled=settings.WHISPER_FALLBACK_ENABLED,
        whisper_model_size=settings.WHISPER_MODEL_SIZE,
        has_openai_key=has_key
    )

@router.post("", response_model=SettingsResponse)
async def update_settings(req: SettingsUpdateRequest, request: Request):
    """Update runtime settings with strict URL validation to prevent credential redirection."""
    if settings.DEMO_MODE:
        admin_header = request.headers.get("X-Admin-Token") or request.headers.get("x-admin-token")
        if not (settings.ADMIN_TOKEN and admin_header and admin_header.strip() == settings.ADMIN_TOKEN.strip()):
            raise HTTPException(
                status_code=403,
                detail="Settings modification is disabled in the public demo."
            )
    if req.ollama_base_url is not None:
        try:
            settings.OLLAMA_BASE_URL = validate_llm_base_url(req.ollama_base_url)
        except ValueError as e:
            raise HTTPException(status_code=400, detail=f"Invalid Ollama base URL: {str(e)}")

    if req.default_llm_model is not None:
        settings.DEFAULT_LLM_MODEL = req.default_llm_model.strip()

    if req.openai_api_base is not None:
        if req.openai_api_base.strip():
            try:
                settings.OPENAI_API_BASE = validate_llm_base_url(req.openai_api_base)
            except ValueError as e:
                raise HTTPException(status_code=400, detail=f"Invalid OpenAI base URL: {str(e)}")
        else:
            settings.OPENAI_API_BASE = ""

    if req.openai_api_key is not None:
        settings.OPENAI_API_KEY = req.openai_api_key.strip()

    if req.openai_model is not None:
        settings.OPENAI_MODEL = req.openai_model.strip()

    if req.active_provider is not None:
        if req.active_provider not in ("ollama", "openai"):
            raise HTTPException(status_code=400, detail="Invalid provider. Must be 'ollama' or 'openai'.")
        settings.ACTIVE_PROVIDER = req.active_provider

    if req.whisper_fallback_enabled is not None:
        settings.WHISPER_FALLBACK_ENABLED = req.whisper_fallback_enabled

    if req.whisper_model_size is not None:
        settings.WHISPER_MODEL_SIZE = req.whisper_model_size.strip()

    return await get_settings()

@router.get("/backup")
def export_database_backup():
    """Download a local copy of the SQLite database using safe online backup."""
    db_file = DATA_DIR / "courseforge.db"
    if not db_file.exists():
        raise HTTPException(status_code=404, detail="Database file not found")

    timestamp = datetime.utcnow().strftime("%Y%m%d_%H%M%S")
    backup_filename = f"courseforge_backup_{timestamp}.sqlite"
    backup_path = BACKUPS_DIR / backup_filename

    try:
        # Use SQLite online backup API for safe, consistent export even in WAL mode
        src_conn = sqlite3.connect(f"file:{db_file}?mode=ro", uri=True)
        dst_conn = sqlite3.connect(str(backup_path))
        with dst_conn:
            src_conn.backup(dst_conn)
        dst_conn.close()
        src_conn.close()

        # Enforce strict 0600 file permissions
        os.chmod(backup_path, 0o600)

        # Enforce retention policy (keep latest 5)
        prune_old_backups(BACKUPS_DIR, "courseforge_backup_*.sqlite", MAX_BACKUP_RETENTION)
    except Exception as e:
        if backup_path.exists():
            try:
                backup_path.unlink()
            except OSError:
                pass
        raise HTTPException(status_code=500, detail=f"Backup export failed: {str(e)}")

    return FileResponse(
        path=backup_path,
        filename=backup_filename,
        media_type="application/octet-stream"
    )

@router.post("/restore")
async def restore_database_backup(request: Request, file: UploadFile = File(...)):
    """
    Restore database from an uploaded .sqlite backup file with hardened validation:
    - 50 MB upload size cap via chunked streaming.
    - SQLite3 format 3 magic header validation.
    - PRAGMA integrity_check validation.
    - Schema validation on temporary database.
    - Connection pool disposal, WAL journal cleanup, and atomic replacement.
    - Automatic rollback to pre-restore snapshot if validation or connection fails.
    """
    if settings.DEMO_MODE:
        admin_header = request.headers.get("X-Admin-Token") or request.headers.get("x-admin-token")
        if not (settings.ADMIN_TOKEN and admin_header and admin_header.strip() == settings.ADMIN_TOKEN.strip()):
            raise HTTPException(
                status_code=403,
                detail="Database restore is disabled in the public demo."
            )
    if not file.filename.endswith(('.db', '.sqlite', '.sqlite3')):
        raise HTTPException(status_code=400, detail="Invalid file format. Upload a .sqlite or .db file.")

    temp_path = DATA_DIR / f"temp_restore_{uuid.uuid4().hex}.sqlite"
    db_file = DATA_DIR / "courseforge.db"
    pre_backup = None

    try:
        # 1. Stream file in 64 KB chunks enforcing 50 MB limit
        total_bytes = 0
        with open(temp_path, "wb") as buffer:
            while chunk := await file.read(65536):
                total_bytes += len(chunk)
                if total_bytes > MAX_RESTORE_SIZE:
                    raise HTTPException(
                        status_code=413,
                        detail=f"Uploaded file exceeds maximum allowed limit of {MAX_RESTORE_SIZE // (1024 * 1024)} MB."
                    )
                buffer.write(chunk)

        if total_bytes < 100:
            raise HTTPException(status_code=400, detail="Uploaded file is too small to be a valid SQLite database.")

        # 2. Validate SQLite3 magic header (first 16 bytes)
        with open(temp_path, "rb") as f:
            magic_bytes = f.read(16)
        if magic_bytes != b"SQLite format 3\x00":
            raise HTTPException(status_code=400, detail="Invalid file: Missing SQLite format 3 magic header.")

        # 3. Validate database integrity using PRAGMA integrity_check
        try:
            conn = sqlite3.connect(f"file:{temp_path}?mode=ro", uri=True)
            cursor = conn.cursor()
            cursor.execute("PRAGMA integrity_check;")
            integrity_result = cursor.fetchall()

            # 4. Validate schema structure (check required CourseForge tables)
            cursor.execute("SELECT name FROM sqlite_master WHERE type='table';")
            tables = {row[0] for row in cursor.fetchall()}
            conn.close()

            if integrity_result != [('ok',)]:
                raise HTTPException(
                    status_code=400,
                    detail=f"Database integrity verification failed: {integrity_result}"
                )

            required_tables = {"courses", "lessons", "modules"}
            if not required_tables.issubset(tables):
                missing = required_tables - tables
                raise HTTPException(
                    status_code=400,
                    detail=f"Invalid CourseForge backup: Missing required tables ({', '.join(missing)})."
                )
        except sqlite3.Error as e:
            raise HTTPException(status_code=400, detail=f"SQLite validation error: {str(e)}")

        # 5. Backup current live database before replacement
        if db_file.exists():
            timestamp = datetime.utcnow().strftime("%Y%m%d_%H%M%S")
            pre_backup = BACKUPS_DIR / f"courseforge_pre_restore_{timestamp}.sqlite"
            try:
                src_conn = sqlite3.connect(f"file:{db_file}?mode=ro", uri=True)
                dst_conn = sqlite3.connect(str(pre_backup))
                with dst_conn:
                    src_conn.backup(dst_conn)
                dst_conn.close()
                src_conn.close()
                os.chmod(pre_backup, 0o600)
                prune_old_backups(BACKUPS_DIR, "courseforge_pre_restore_*.sqlite", MAX_BACKUP_RETENTION)
            except Exception:
                shutil.copy2(db_file, pre_backup)
                os.chmod(pre_backup, 0o600)

        # 6. Safely dispose SQLAlchemy connection pool
        engine.dispose()

        # 7. Atomically replace database file and clean up existing WAL/SHM journals
        os.replace(temp_path, db_file)
        os.chmod(db_file, 0o600)

        for ext in ("-wal", "-shm"):
            wal_p = DATA_DIR / f"courseforge.db{ext}"
            if wal_p.exists():
                try:
                    wal_p.unlink()
                except OSError:
                    pass

        # 8. Verify active database connectivity
        try:
            with engine.connect() as verify_conn:
                verify_conn.execute(text("SELECT 1"))
        except Exception as conn_err:
            # Rollback to pre-restore backup if replacement verification fails
            if pre_backup and pre_backup.exists():
                engine.dispose()
                for ext in ("-wal", "-shm"):
                    wal_p = DATA_DIR / f"courseforge.db{ext}"
                    if wal_p.exists():
                        try:
                            wal_p.unlink()
                        except OSError:
                            pass
                shutil.copy2(pre_backup, db_file)
                os.chmod(db_file, 0o600)
            raise HTTPException(status_code=500, detail=f"Database activation failed: {str(conn_err)}")

        return {"message": "Database restored and verified successfully"}

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Database restoration error: {str(e)}")
    finally:
        # Cleanup temporary upload file if it still exists
        if temp_path.exists():
            try:
                os.remove(temp_path)
            except OSError:
                pass
            try:
                os.remove(temp_path)
            except OSError:
                pass

