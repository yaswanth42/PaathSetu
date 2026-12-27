"""Application configuration loaded from environment variables."""
from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_ROOT = Path(__file__).resolve().parents[2]
WORKSPACE_ROOT = BACKEND_ROOT.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(WORKSPACE_ROOT / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "PaathaSetu"
    ENVIRONMENT: str = "development"
    SECRET_KEY: str = "paathasetu-dev-secret-change-in-production"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours for demo pilot convenience
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173"

    # Paths relative to backend/ directory
    DATABASE_URL: str = f"sqlite:///{(BACKEND_ROOT / 'data' / 'paathasetu.db').as_posix()}"
    UPLOAD_DIR: str = str(BACKEND_ROOT / "data" / "uploads")
    VECTOR_INDEX_DIR: str = str(BACKEND_ROOT / "data" / "vector_index")
    MAX_UPLOAD_SIZE_MB: int = 20

    # AI Mode: auto | demo | local | live
    AI_MODE: str = "auto"

    # External / local OpenAI-compatible LLM
    LLM_PROVIDER: str = "none"  # none | openai_compatible | ollama
    LLM_BASE_URL: str = ""
    LLM_API_KEY: str = ""
    LLM_MODEL: str = ""

    # Translation Provider
    TRANSLATION_PROVIDER: str = "demo"  # demo | indictrans2 | http
    TRANSLATION_API_URL: str = ""
    TRANSLATION_API_KEY: str = ""

    # Embeddings & Vector Store
    EMBEDDING_PROVIDER: str = "tfidf"  # tfidf | sentence_transformers
    EMBEDDING_MODEL: str = "all-MiniLM-L6-v2"
    VECTOR_STORE_PROVIDER: str = "json_cosine"  # json_cosine | faiss

    # OCR
    TESSERACT_CMD: str = ""
    OCR_LANGUAGES: str = "eng+tel"

    # RAG Grounding thresholds
    RAG_TOP_K: int = 4
    RAG_MIN_SCORE: float = 0.14
    RAG_PARTIAL_SCORE: float = 0.28

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    def ensure_dirs(self) -> None:
        Path(self.UPLOAD_DIR).mkdir(parents=True, exist_ok=True)
        Path(self.VECTOR_INDEX_DIR).mkdir(parents=True, exist_ok=True)
        (BACKEND_ROOT / "data").mkdir(parents=True, exist_ok=True)


@lru_cache
def get_settings() -> Settings:
    settings = Settings()
    settings.ensure_dirs()
    return settings
