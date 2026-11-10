import os
import shutil
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from backend.app.config import settings, DATA_DIR, BACKUPS_DIR
from backend.app.database import get_db, engine
from backend.app.schemas.schemas import SettingsResponse, SettingsUpdateRequest
from backend.app.services.llm import LLMService

router = APIRouter(prefix="/api/settings", tags=["Settings"])

@router.get("", response_model=SettingsResponse)
async def get_settings():
    """Retrieve current application configuration and discover installed Ollama models."""
    available_models = await LLMService.get_available_models()
    return SettingsResponse(
        ollama_base_url=settings.OLLAMA_BASE_URL,
        default_llm_model=settings.DEFAULT_LLM_MODEL,
        available_ollama_models=available_models,
        openai_api_base=settings.OPENAI_API_BASE,
        openai_model=settings.OPENAI_MODEL,
        active_provider=settings.ACTIVE_PROVIDER,
        whisper_fallback_enabled=settings.WHISPER_FALLBACK_ENABLED,
        whisper_model_size=settings.WHISPER_MODEL_SIZE
    )

@router.post("", response_model=SettingsResponse)
async def update_settings(req: SettingsUpdateRequest):
    """Update runtime settings."""
    if req.ollama_base_url is not None:
        settings.OLLAMA_BASE_URL = req.ollama_base_url
    if req.default_llm_model is not None:
        settings.DEFAULT_LLM_MODEL = req.default_llm_model
    if req.openai_api_base is not None:
        settings.OPENAI_API_BASE = req.openai_api_base
    if req.openai_api_key is not None:
        settings.OPENAI_API_KEY = req.openai_api_key
    if req.openai_model is not None:
        settings.OPENAI_MODEL = req.openai_model
    if req.active_provider is not None:
        settings.ACTIVE_PROVIDER = req.active_provider
    if req.whisper_fallback_enabled is not None:
        settings.WHISPER_FALLBACK_ENABLED = req.whisper_fallback_enabled
    if req.whisper_model_size is not None:
        settings.WHISPER_MODEL_SIZE = req.whisper_model_size

    return await get_settings()

@router.get("/backup")
def export_database_backup():
    """Download a local copy of the SQLite database."""
    db_file = DATA_DIR / "courseforge.db"
    if not db_file.exists():
        raise HTTPException(status_code=404, detail="Database file not found")

    timestamp = datetime.utcnow().strftime("%Y%m%d_%H%M%S")
    backup_filename = f"courseforge_backup_{timestamp}.sqlite"
    backup_path = BACKUPS_DIR / backup_filename
    shutil.copy2(db_file, backup_path)

    return FileResponse(
        path=backup_path,
        filename=backup_filename,
        media_type="application/octet-stream"
    )

@router.post("/restore")
async def restore_database_backup(file: UploadFile = File(...)):
    """Restore database from an uploaded .sqlite backup file."""
    if not file.filename.endswith(('.db', '.sqlite', '.sqlite3')):
        raise HTTPException(status_code=400, detail="Invalid file format. Upload a .sqlite or .db file.")

    db_file = DATA_DIR / "courseforge.db"
    # Backup existing db first
    if db_file.exists():
        timestamp = datetime.utcnow().strftime("%Y%m%d_%H%M%S")
        pre_backup = BACKUPS_DIR / f"courseforge_pre_restore_{timestamp}.sqlite"
        shutil.copy2(db_file, pre_backup)

    with open(db_file, "wb") as buffer:
        content = await file.read()
        buffer.write(content)

    return {"message": "Database restored successfully"}
