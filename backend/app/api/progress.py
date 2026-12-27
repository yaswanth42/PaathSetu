"""Student progress, dashboard analytics, downloads metadata, and offline sync routes."""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Dict, List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.models import (
    Bookmark,
    Chapter,
    DownloadedLessonMetadata,
    Lesson,
    QuizAttempt,
    StudentProgress,
    Subject,
    User,
)
from app.schemas.schemas import DownloadRecordRequest, ProgressUpdateRequest

router = APIRouter(prefix="/api/progress", tags=["progress"])


@router.get("")
def get_progress_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    total_lessons = db.query(Lesson).count()
    progress_rows = (
        db.query(StudentProgress)
        .filter(StudentProgress.user_id == current_user.id)
        .order_by(StudentProgress.last_opened_at.desc())
        .all()
    )
    attempts = (
        db.query(QuizAttempt)
        .filter(QuizAttempt.user_id == current_user.id)
        .order_by(QuizAttempt.created_at.desc())
        .all()
    )
    downloads = (
        db.query(DownloadedLessonMetadata)
        .filter(DownloadedLessonMetadata.user_id == current_user.id)
        .all()
    )
    bookmark_count = db.query(Bookmark).filter(Bookmark.user_id == current_user.id).count()

    completed_lessons = sum(1 for p in progress_rows if p.status == "completed")
    avg_completion = (
        round(sum(p.completion_percent for p in progress_rows) / max(1, total_lessons), 1)
        if progress_rows
        else 0.0
    )
    total_time_seconds = sum(p.time_spent_seconds for p in progress_rows) + sum(
        a.time_spent_seconds for a in attempts
    )
    avg_quiz_score = (
        round(sum(a.score for a in attempts) / len(attempts), 1) if attempts else None
    )

    # Identify topics needing revision from actual quiz performance
    concept_counts: Dict[str, int] = {}
    for a in attempts[:10]:
        for c in (a.weak_concepts or []):
            concept_counts[c] = concept_counts.get(c, 0) + 1
    topics_to_revise = [
        {"concept": k, "label": k.replace("_", " ").title(), "missed_count": v}
        for k, v in sorted(concept_counts.items(), key=lambda x: x[1], reverse=True)
    ]

    # Recently opened lessons
    recent = []
    for p in progress_rows[:5]:
        lesson = db.query(Lesson).filter(Lesson.id == p.lesson_id).first()
        chapter = db.query(Chapter).filter(Chapter.id == p.chapter_id).first()
        if lesson and chapter:
            recent.append(
                {
                    "lesson_id": lesson.id,
                    "chapter_id": chapter.id,
                    "title_en": lesson.title_en,
                    "title_te": lesson.title_te,
                    "chapter_title": chapter.title_en,
                    "completion_percent": p.completion_percent,
                    "status": p.status,
                    "last_mode": p.last_mode,
                    "last_opened_at": p.last_opened_at.isoformat() if p.last_opened_at else None,
                }
            )

    # Learning streak (count distinct active UTC days)
    active_days = set()
    for p in progress_rows:
        if p.last_opened_at:
            active_days.add(p.last_opened_at.date())
    for a in attempts:
        if a.created_at:
            active_days.add(a.created_at.date())

    # Personalized next recommended activity based on real progress & quiz results
    if topics_to_revise:
        top_weak = topics_to_revise[0]["label"]
        next_activity = {
            "title": f"Revise '{top_weak}' in Learn Mode",
            "reason": f"Missed {topics_to_revise[0]['missed_count']} time(s) in recent quizzes.",
            "route": "/learn",
        }
    elif completed_lessons < total_lessons:
        unfinished = (
            db.query(Lesson)
            .filter(~Lesson.id.in_([p.lesson_id for p in progress_rows if p.status == "completed"]))
            .order_by(Lesson.chapter_id, Lesson.topic_order)
            .first()
        )
        next_activity = {
            "title": f"Continue: {unfinished.title_en}" if unfinished else "Open Learn Mode",
            "reason": "Next unfinished topic in your syllabus.",
            "route": f"/learn?lessonId={unfinished.id}" if unfinished else "/learn",
        }
    else:
        next_activity = {
            "title": "Take Exam Ready Practice Test",
            "reason": "All lessons completed — test your recall under exam wording.",
            "route": "/exam",
        }

    return {
        "total_lessons": total_lessons,
        "completed_lessons": completed_lessons,
        "in_progress_lessons": sum(1 for p in progress_rows if p.status == "in_progress"),
        "overall_completion_percent": avg_completion,
        "total_time_minutes": round(total_time_seconds / 60.0, 1),
        "quiz_attempts_count": len(attempts),
        "average_quiz_score": avg_quiz_score,
        "saved_offline_count": len(downloads),
        "bookmark_count": bookmark_count,
        "learning_streak_days": len(active_days),
        "topics_to_revise": topics_to_revise,
        "recent_lessons": recent,
        "recent_attempts": [
            {
                "id": a.id,
                "quiz_id": a.quiz_id,
                "score": a.score,
                "correct_count": a.correct_count,
                "total_questions": a.total_questions,
                "weak_concepts": a.weak_concepts or [],
                "created_at": a.created_at.isoformat() if a.created_at else None,
            }
            for a in attempts[:10]
        ],
        "recommended_next": next_activity,
        "subjects_count": db.query(Subject).count(),
    }


@router.post("/update")
def update_progress(
    payload: ProgressUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    lesson = db.query(Lesson).filter(Lesson.id == payload.lesson_id).first()
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found.")

    rec = (
        db.query(StudentProgress)
        .filter(StudentProgress.user_id == current_user.id, StudentProgress.lesson_id == payload.lesson_id)
        .first()
    )
    now = datetime.now(timezone.utc)
    if not rec:
        rec = StudentProgress(
            user_id=current_user.id,
            chapter_id=lesson.chapter_id,
            lesson_id=lesson.id,
            status=payload.status,
            completion_percent=payload.completion_percent,
            time_spent_seconds=payload.time_spent_seconds,
            last_mode=payload.last_mode,
            last_opened_at=now,
            completed_at=now if payload.status == "completed" else None,
        )
        db.add(rec)
    else:
        rec.completion_percent = max(rec.completion_percent, payload.completion_percent)
        if payload.status == "completed":
            rec.status = "completed"
            rec.completion_percent = 100.0
            rec.completed_at = rec.completed_at or now
        elif rec.status != "completed":
            rec.status = payload.status
        rec.time_spent_seconds += payload.time_spent_seconds
        rec.last_mode = payload.last_mode
        rec.last_opened_at = now
    db.commit()
    return {
        "lesson_id": rec.lesson_id,
        "status": rec.status,
        "completion_percent": rec.completion_percent,
        "time_spent_seconds": rec.time_spent_seconds,
    }


@router.post("/downloads")
def record_download(
    payload: DownloadRecordRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    lesson = db.query(Lesson).filter(Lesson.id == payload.lesson_id).first()
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found.")
    existing = (
        db.query(DownloadedLessonMetadata)
        .filter(
            DownloadedLessonMetadata.user_id == current_user.id,
            DownloadedLessonMetadata.lesson_id == lesson.id,
        )
        .first()
    )
    if existing:
        existing.pack_size_kb = payload.pack_size_kb
        existing.chapter_id = lesson.chapter_id
        existing.downloaded_at = datetime.now(timezone.utc)
    else:
        db.add(
            DownloadedLessonMetadata(
                user_id=current_user.id,
                lesson_id=lesson.id,
                chapter_id=lesson.chapter_id,
                pack_size_kb=payload.pack_size_kb,
            )
        )
    db.commit()
    return {"lesson_id": lesson.id, "saved": True}
