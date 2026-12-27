"""PaathaSetu FastAPI application entrypoint."""
from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
import logging

from app.api import auth, documents, exam, health, lessons, progress, subjects, teacher, tutor
from app.core.config import get_settings
from app.database.seed import seed_database
from app.database.session import Base, SessionLocal, engine

logger = logging.getLogger(__name__)
settings = get_settings()

def validate_runtime_security(cfg) -> None:
    """Fail fast in production if insecure default SECRET_KEY or wildcard CORS is configured."""
    if cfg.ENVIRONMENT.lower() == "production":
        if "change-in-production" in cfg.SECRET_KEY or len(cfg.SECRET_KEY) < 24:
            raise RuntimeError(
                "SECURITY ERROR: Production requires a strong SECRET_KEY (>= 24 chars) set in .env."
            )
        if "*" in cfg.cors_origin_list:
            raise RuntimeError(
                "SECURITY ERROR: Wildcard CORS_ORIGINS='*' cannot be used with credentials in production."
            )


validate_runtime_security(settings)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings.ensure_dirs()
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="PaathaSetu API",
    description=(
        "Offline-friendly, Telugu-first AI learning companion API. "
        "Provides Learn Mode, Exam Ready Mode, source-grounded RAG AI Tutor, PDF processing, "
        "quiz/misconception tracking, and Teacher Workspace."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    return response

app.include_router(health.router)
app.include_router(auth.router)
app.include_router(subjects.router)
app.include_router(documents.router)
app.include_router(lessons.router)
app.include_router(tutor.router)
app.include_router(exam.router)
app.include_router(progress.router)
app.include_router(teacher.router)


@app.get("/")
def root():
    return {
        "name": "PaathaSetu API",
        "message": "Telugu-first AI learning companion backend is running.",
        "docs": "/docs",
        "health": "/api/health",
    }
