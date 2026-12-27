"""Teacher workspace endpoints: approvals, glossary management, flagged questions, analytics."""
from __future__ import annotations

from datetime import datetime, timezone
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import require_teacher
from app.database.session import get_db
from app.models.models import (
    Document,
    GlossaryTerm,
    Lesson,
    QuizAttempt,
    StudentProgress,
    Subject,
    TeacherReview,
    TutorConversation,
    User,
)
from app.schemas.schemas import (
    FlaggedQuestionResolveRequest,
    GlossaryCreateRequest,
    GlossaryOut,
    TeacherReviewCreate,
)

router = APIRouter(prefix="/api/teacher", tags=["teacher"])


@router.get("/documents")
def get_teacher_materials(
    db: Session = Depends(get_db),
    _teacher: User = Depends(require_teacher),
):
    docs = db.query(Document).order_by(Document.created_at.desc()).all()
    lessons = db.query(Lesson).order_by(Lesson.chapter_id, Lesson.topic_order).all()
    return {
        "documents": [
            {
                "id": d.id,
                "title": d.title,
                "filename": d.filename,
                "page_count": d.page_count,
                "processing_status": d.processing_status,
                "approval_status": d.approval_status,
                "is_demo": d.is_demo,
                "ocr_used": d.ocr_used,
                "created_at": d.created_at.isoformat() if d.created_at else None,
            }
            for d in docs
        ],
        "lessons": [
            {
                "id": l.id,
                "chapter_id": l.chapter_id,
                "page_number": l.page_number,
                "title_en": l.title_en,
                "title_te": l.title_te,
                "telugu_simple": l.telugu_simple,
                "approval_status": l.approval_status,
                "content_source": l.content_source,
                "is_demo": l.is_demo,
            }
            for l in lessons
        ],
    }


@router.post("/reviews")
def submit_review(
    payload: TeacherReviewCreate,
    db: Session = Depends(get_db),
    teacher: User = Depends(require_teacher),
):
    if payload.target_type == "lesson":
        target = db.query(Lesson).filter(Lesson.id == payload.target_id).first()
        if not target:
            raise HTTPException(status_code=404, detail="Lesson not found.")
        target.approval_status = payload.status
    elif payload.target_type == "document":
        target = db.query(Document).filter(Document.id == payload.target_id).first()
        if not target:
            raise HTTPException(status_code=404, detail="Document not found.")
        target.approval_status = payload.status
    elif payload.target_type == "glossary":
        target = db.query(GlossaryTerm).filter(GlossaryTerm.id == payload.target_id).first()
        if not target:
            raise HTTPException(status_code=404, detail="Glossary term not found.")
        target.status = payload.status
        target.approved_by = teacher.id if payload.status == "approved" else None
    elif payload.target_type == "tutor_question":
        target = db.query(TutorConversation).filter(TutorConversation.id == payload.target_id).first()
        if not target:
            raise HTTPException(status_code=404, detail="Tutor question not found.")
        target.resolved_by_teacher = payload.status == "approved"
        target.flagged_for_teacher = payload.status != "approved"
        if payload.notes:
            target.teacher_resolution = payload.notes

    review = TeacherReview(
        reviewer_id=teacher.id,
        target_type=payload.target_type,
        target_id=payload.target_id,
        status=payload.status,
        notes=payload.notes,
        created_at=datetime.now(timezone.utc),
    )
    db.add(review)
    db.commit()
    return {
        "review_id": review.id,
        "target_type": payload.target_type,
        "target_id": payload.target_id,
        "status": payload.status,
    }


@router.get("/glossary", response_model=List[GlossaryOut])
def list_glossary_terms(
    subject_id: int | None = None,
    db: Session = Depends(get_db),
    _teacher: User = Depends(require_teacher),
):
    q = db.query(GlossaryTerm)
    if subject_id:
        q = q.filter(GlossaryTerm.subject_id == subject_id)
    return [GlossaryOut.model_validate(t) for t in q.order_by(GlossaryTerm.status, GlossaryTerm.term_en).all()]


@router.post("/glossary", response_model=GlossaryOut)
def upsert_glossary_term(
    payload: GlossaryCreateRequest,
    db: Session = Depends(get_db),
    teacher: User = Depends(require_teacher),
):
    subject = db.query(Subject).filter(Subject.id == payload.subject_id).first()
    if not subject:
        raise HTTPException(status_code=404, detail="Subject not found.")

    if payload.id:
        term = db.query(GlossaryTerm).filter(GlossaryTerm.id == payload.id).first()
        if not term:
            raise HTTPException(status_code=404, detail="Glossary term not found.")
    else:
        term = (
            db.query(GlossaryTerm)
            .filter(
                GlossaryTerm.subject_id == payload.subject_id,
                GlossaryTerm.term_en.ilike(payload.term_en.strip()),
            )
            .first()
        )

    if term:
        term.term_en = payload.term_en.strip()
        term.explanation_te = payload.explanation_te.strip()
        term.definition_en = payload.definition_en.strip()
        term.formula = payload.formula.strip()
        term.unit = payload.unit.strip()
        term.status = payload.status
        term.approved_by = teacher.id if payload.status == "approved" else None
    else:
        term = GlossaryTerm(
            subject_id=payload.subject_id,
            term_en=payload.term_en.strip(),
            explanation_te=payload.explanation_te.strip(),
            definition_en=payload.definition_en.strip(),
            formula=payload.formula.strip(),
            unit=payload.unit.strip(),
            status=payload.status,
            is_demo=False,
            approved_by=teacher.id if payload.status == "approved" else None,
        )
        db.add(term)

    db.commit()
    db.refresh(term)
    return GlossaryOut.model_validate(term)


@router.get("/flagged-questions")
def get_flagged_questions(
    db: Session = Depends(get_db),
    _teacher: User = Depends(require_teacher),
):
    rows = (
        db.query(TutorConversation)
        .filter(
            (TutorConversation.flagged_for_teacher == True)  # noqa: E712
            | (TutorConversation.evidence_status.in_(["not_found", "partial"]))
        )
        .order_by(TutorConversation.resolved_by_teacher.asc(), TutorConversation.created_at.desc())
        .all()
    )
    return [
        {
            "id": r.id,
            "question": r.question,
            "evidence_status": r.evidence_status,
            "confidence_score": r.confidence_score,
            "flagged_for_teacher": r.flagged_for_teacher,
            "resolved_by_teacher": bool(r.resolved_by_teacher),
            "teacher_resolution": r.teacher_resolution or "",
            "created_at": r.created_at.isoformat() if r.created_at else None,
        }
        for r in rows
    ]


@router.post("/flagged-questions/{question_id}/resolve")
def resolve_flagged_question(
    question_id: int,
    payload: FlaggedQuestionResolveRequest,
    db: Session = Depends(get_db),
    teacher: User = Depends(require_teacher),
):
    row = db.query(TutorConversation).filter(TutorConversation.id == question_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Flagged question not found.")
    row.teacher_resolution = payload.resolution_text.strip()
    row.resolved_by_teacher = True
    row.flagged_for_teacher = False
    db.add(
        TeacherReview(
            reviewer_id=teacher.id,
            target_type="tutor_question",
            target_id=row.id,
            status="approved",
            notes=row.teacher_resolution,
            created_at=datetime.now(timezone.utc),
        )
    )
    db.commit()
    return {"id": row.id, "resolved": True, "teacher_resolution": row.teacher_resolution}


@router.get("/analytics")
def get_teacher_analytics(
    db: Session = Depends(get_db),
    _teacher: User = Depends(require_teacher),
):
    students_count = db.query(User).filter(User.role == "student").count()
    lessons_count = db.query(Lesson).count()
    approved_lessons = db.query(Lesson).filter(Lesson.approval_status == "approved").count()
    approved_glossary = db.query(GlossaryTerm).filter(GlossaryTerm.status == "approved").count()
    attempts = db.query(QuizAttempt).all()
    avg_score = round(sum(a.score for a in attempts) / len(attempts), 1) if attempts else None
    completed_progress = db.query(StudentProgress).filter(StudentProgress.status == "completed").count()
    unresolved_flags = (
        db.query(TutorConversation)
        .filter(TutorConversation.flagged_for_teacher == True, TutorConversation.resolved_by_teacher == False)  # noqa: E712
        .count()
    )
    return {
        "students_count": students_count,
        "lessons_count": lessons_count,
        "approved_lessons": approved_lessons,
        "approved_glossary_terms": approved_glossary,
        "quiz_attempts_total": len(attempts),
        "average_student_quiz_score": avg_score,
        "lesson_completions_total": completed_progress,
        "unresolved_flagged_questions": unresolved_flags,
    }
