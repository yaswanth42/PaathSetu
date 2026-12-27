"""Subjects, chapters, and public approved glossary routes."""
from __future__ import annotations

from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.models import Chapter, Document, GlossaryTerm, Lesson, Quiz, Subject, User
from app.schemas.schemas import ChapterOut, GlossaryOut, SubjectOut

router = APIRouter(prefix="/api/subjects", tags=["subjects"])


@router.get("", response_model=List[SubjectOut])
def list_subjects(db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    subjects = db.query(Subject).order_by(Subject.id).all()
    results: List[SubjectOut] = []
    for subj in subjects:
        ch_count = db.query(Chapter).filter(Chapter.subject_id == subj.id).count()
        results.append(
            SubjectOut(
                id=subj.id,
                code=subj.code,
                name_en=subj.name_en,
                name_te=subj.name_te,
                description=subj.description,
                level=subj.level,
                is_demo=subj.is_demo,
                chapter_count=ch_count,
            )
        )
    return results


@router.get("/{subject_id}/chapters", response_model=List[ChapterOut])
def list_chapters(
    subject_id: int,
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    subj = db.query(Subject).filter(Subject.id == subject_id).first()
    if not subj:
        raise HTTPException(status_code=404, detail="Subject not found.")
    chapters = (
        db.query(Chapter)
        .filter(Chapter.subject_id == subject_id)
        .order_by(Chapter.chapter_number)
        .all()
    )
    return [
        ChapterOut(
            id=c.id,
            subject_id=c.subject_id,
            chapter_number=c.chapter_number,
            title_en=c.title_en,
            title_te=c.title_te,
            description=c.description,
            is_demo=c.is_demo,
            approval_status=c.approval_status,
            estimated_minutes=c.estimated_minutes,
            lesson_count=db.query(Lesson).filter(Lesson.chapter_id == c.id).count(),
            document_count=db.query(Document).filter(Document.chapter_id == c.id).count(),
            quiz_count=db.query(Quiz).filter(Quiz.chapter_id == c.id).count(),
        )
        for c in chapters
    ]


@router.get("/{subject_id}/glossary", response_model=List[GlossaryOut])
def list_subject_glossary(
    subject_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = db.query(GlossaryTerm).filter(GlossaryTerm.subject_id == subject_id)
    if current_user.role != "teacher":
        q = q.filter(GlossaryTerm.status == "approved")
    terms = q.order_by(GlossaryTerm.status, GlossaryTerm.term_en).all()
    return [GlossaryOut.model_validate(t) for t in terms]
