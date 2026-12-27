"""Health and active AI/OCR provider diagnostics endpoint."""
from __future__ import annotations

from fastapi import APIRouter

from app.ai.llm_provider import LLMProvider
from app.ai.translation_provider import TranslationProvider
from app.core.config import get_settings
from app.rag.embeddings import EmbeddingProvider
from app.services.document_processor import is_tesseract_available

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health")
def health_check():
    settings = get_settings()
    llm = LLMProvider()
    translator = TranslationProvider()
    embedder = EmbeddingProvider()
    ocr_ready = is_tesseract_available()

    overall_mode = "DEMO"
    if llm.mode == "LIVE AI" or translator.mode == "LIVE AI":
        overall_mode = "LIVE AI"
    elif llm.mode == "LOCAL" or translator.mode == "LOCAL":
        overall_mode = "LOCAL"

    return {
        "status": "ok",
        "app": settings.APP_NAME,
        "environment": settings.ENVIRONMENT,
        "ai_overall_mode": overall_mode,
        "providers": {
            "llm": {"mode": llm.mode, "provider": llm.provider_name},
            "translation": {"mode": translator.mode, "provider": settings.TRANSLATION_PROVIDER},
            "embeddings": {"mode": embedder.mode, "provider": embedder.provider_name},
            "vector_store": settings.VECTOR_STORE_PROVIDER,
            "ocr_tesseract_available": ocr_ready,
            "pdf_extractor": "pymupdf",
        },
        "note": (
            "Running in DEMO mode with deterministic, source-grounded Engineering Physics data. "
            "Configure LLM_PROVIDER/LLM_BASE_URL/LLM_API_KEY in .env for LIVE AI or LOCAL Ollama."
            if overall_mode == "DEMO"
            else f"Active AI mode: {overall_mode}"
        ),
    }
