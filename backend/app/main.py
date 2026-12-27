"""PaathaSetu FastAPI application entrypoint."""
from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import auth, documents, exam, health, lessons, progress, subjects, teacher, tutor
from app.core.config import get_settings
from app.database.seed import seed_database
from app.database.session import Base, SessionLocal, engine

settings = get_settings()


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
