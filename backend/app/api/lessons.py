"""Lessons, Learn Mode generation, and bookmarking routes."""
from __future__ import annotations

from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_optional_user
from app.database.session import get_db
from app.models.models import (
    Bookmark,
    Chapter,
    Document,
    DocumentPage,
    Lesson,
    StudentProgress,
    User,
)
from app.schemas.schemas import LessonGenerateRequest, LessonOut
from app.services.lesson_generator import generate_lesson_from_page

router = APIRouter(prefix="/api/lessons", tags=["lessons"])


def _serialize_lesson(db: Session, lesson: Lesson, user_id: Optional[int]) -> LessonOut:
    bookmarked = (
        db.query(Bookmark)
        .filter(Bookmark.user_id == user_id, Bookmark.lesson_id == lesson.id)
        .first()
        is not None
        if user_id is not None
        else False
    )
    prog = (
        db.query(StudentProgress)
        .filter(StudentProgress.user_id == user_id, StudentProgress.lesson_id == lesson.id)
        .first()
        if user_id is not None
        else None
    )
    return LessonOut(
        id=lesson.id,
        chapter_id=lesson.chapter_id,
        document_id=lesson.document_id,
        page_number=lesson.page_number,
        topic_order=lesson.topic_order,
        title_en=lesson.title_en,
        title_te=lesson.title_te,
        original_english=lesson.original_english,
        telugu_simple=lesson.telugu_simple,
        telugu_detailed=lesson.telugu_detailed,
        difficult_terms=lesson.difficult_terms or [],
        real_world_examples=lesson.real_world_examples or [],
        step_by_step=lesson.step_by_step or [],
        worked_examples=lesson.worked_examples or [],
        formulas=lesson.formulas or [],
        key_takeaways=lesson.key_takeaways or [],
        check_questions=lesson.check_questions or [],
        exam_notes=lesson.exam_notes or {},
        audio_script_te=lesson.audio_script_te or "",
        approval_status=lesson.approval_status,
        content_source=lesson.content_source,
        is_demo=lesson.is_demo,
        is_bookmarked=bookmarked,
        completion_percent=prog.completion_percent if prog else 0.0,
        progress_status=prog.status if prog else "not_started",
        updated_at=lesson.updated_at,
    )


@router.get("", response_model=List[LessonOut])
def list_lessons(
    chapter_id: Optional[int] = None,
    bookmarked_only: bool = False,
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_optional_user),
):
    q = db.query(Lesson)
    if chapter_id is not None:
        q = q.filter(Lesson.chapter_id == chapter_id)
    lessons = q.order_by(Lesson.chapter_id, Lesson.topic_order, Lesson.id).all()
    uid = current_user.id if current_user is not None else None
    items = [_serialize_lesson(db, l, uid) for l in lessons]
    if bookmarked_only:
        items = [i for i in items if i.is_bookmarked]
    return items


@router.get("/{lesson_id}", response_model=LessonOut)
def get_lesson(
    lesson_id: int,
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_optional_user),
):
    lesson = db.query(Lesson).filter(Lesson.id == lesson_id).first()
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found.")
    return _serialize_lesson(db, lesson, current_user.id if current_user is not None else None)


@router.post("/generate", response_model=LessonOut, status_code=status.HTTP_201_CREATED)
def generate_lesson(
    payload: LessonGenerateRequest,
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_optional_user),
):
    chapter = db.query(Chapter).filter(Chapter.id == payload.chapter_id).first()
    if not chapter:
        raise HTTPException(status_code=404, detail="Chapter not found.")

    doc = None
    if payload.document_id:
        doc = db.query(Document).filter(Document.id == payload.document_id).first()
    else:
        doc = (
            db.query(Document)
            .filter(Document.chapter_id == chapter.id, Document.processing_status.in_(["ready", "partial"]))
            .order_by(Document.id.desc())
            .first()
        )
    if not doc:
        raise HTTPException(
            status_code=400,
            detail="No processed PDF document found for this chapter. Upload a readable PDF first.",
        )

    page = (
        db.query(DocumentPage)
        .filter(DocumentPage.document_id == doc.id, DocumentPage.page_number == payload.page_number)
        .first()
    )
    if not page or not (page.extracted_text or "").strip():
        raise HTTPException(
            status_code=400,
            detail=f"Page {payload.page_number} has no extracted text to generate a lesson from.",
        )

    lesson = generate_lesson_from_page(
        db=db,
        chapter_id=chapter.id,
        subject_id=chapter.subject_id,
        document_id=doc.id,
        page=page,
        topic_title=payload.topic_title,
    )
    return _serialize_lesson(db, lesson, current_user.id if current_user is not None else None)


@router.post("/{lesson_id}/bookmark")
def toggle_bookmark(
    lesson_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    lesson = db.query(Lesson).filter(Lesson.id == lesson_id).first()
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found.")
    existing = (
        db.query(Bookmark)
        .filter(Bookmark.user_id == current_user.id, Bookmark.lesson_id == lesson_id)
        .first()
    )
    if existing:
        db.delete(existing)
        db.commit()
        return {"lesson_id": lesson_id, "bookmarked": False}
    db.add(Bookmark(user_id=current_user.id, lesson_id=lesson_id))
    db.commit()
    return {"lesson_id": lesson_id, "bookmarked": True}
