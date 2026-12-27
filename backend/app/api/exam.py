"""Exam Ready Mode endpoints: bilingual revision notes, exam questions, quizzes, misconception feedback."""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_optional_user
from app.database.session import get_db
from app.models.models import (
    Chapter,
    GlossaryTerm,
    Lesson,
    Question,
    Quiz,
    QuizAttempt,
    User,
)
from app.schemas.schemas import (
    ExamNotesRequest,
    ExamQuestionsRequest,
    ExamQuizRequest,
    QuestionOut,
    QuizFeedbackItem,
    QuizOut,
    QuizSubmitRequest,
    QuizSubmitResponse,
)

router = APIRouter(prefix="/api/exam", tags=["exam"])


def _get_chapter_lessons(db: Session, chapter_id: int, lesson_id: int | None = None) -> List[Lesson]:
    q = db.query(Lesson).filter(Lesson.chapter_id == chapter_id)
    if lesson_id is not None:
        q = q.filter(Lesson.id == lesson_id)
    return q.order_by(Lesson.topic_order, Lesson.id).all()


@router.post("/notes")
def get_exam_notes(
    payload: ExamNotesRequest,
    db: Session = Depends(get_db),
    _user: User | None = Depends(get_optional_user),
):
    chapter = db.query(Chapter).filter(Chapter.id == payload.chapter_id).first()
    if not chapter:
        raise HTTPException(status_code=404, detail="Chapter not found.")
    lessons = _get_chapter_lessons(db, payload.chapter_id, payload.lesson_id)
    approved_terms = (
        db.query(GlossaryTerm)
        .filter(GlossaryTerm.subject_id == chapter.subject_id, GlossaryTerm.status == "approved")
        .all()
    )

    definitions: List[Dict[str, Any]] = []
    formulas: List[Dict[str, Any]] = []
    units: List[Dict[str, Any]] = []
    summaries: List[str] = []
    seen_defs = set()
    seen_formulas = set()
    seen_symbols = set()

    for lesson in lessons:
        en = lesson.exam_notes or {}
        if en.get("one_page_summary"):
            summaries.append(f"{lesson.title_en}: {en['one_page_summary']}")
        for d in en.get("key_definitions", []):
            key = d.get("term", "").lower()
            if key and key not in seen_defs:
                seen_defs.add(key)
                definitions.append(d)
        for f in en.get("formulas", []):
            key = f.get("expression", "").lower()
            if key and key not in seen_formulas:
                seen_formulas.add(key)
                formulas.append(f)
        for u in en.get("units_and_symbols", []):
            key = u.get("symbol", "").lower()
            if key and key not in seen_symbols:
                seen_symbols.add(key)
                units.append(u)

    # Glossary terms enhance definitions without teacher-review badges
    glossary_map = {t.term_en.lower(): t for t in approved_terms}
    for d in definitions:
        match = glossary_map.get(d.get("term", "").lower().split("(")[0].strip())
        if match:
            d["explanation_te"] = match.explanation_te

    return {
        "chapter_id": chapter.id,
        "chapter_title": chapter.title_en,
        "chapter_title_te": chapter.title_te,
        "is_demo": chapter.is_demo,
        "one_page_summary": summaries,
        "key_definitions": definitions,
        "formulas": formulas,
        "units_and_symbols": units,
        "approved_glossary_count": len(approved_terms),
    }


@router.post("/questions")
def get_exam_questions(
    payload: ExamQuestionsRequest,
    db: Session = Depends(get_db),
    _user: User | None = Depends(get_optional_user),
):
    lessons = _get_chapter_lessons(db, payload.chapter_id, payload.lesson_id)
    short_qs: List[Dict[str, Any]] = []
    long_qs: List[Dict[str, Any]] = []
    for lesson in lessons:
        en = lesson.exam_notes or {}
        for q in en.get("short_answer_questions", []):
            short_qs.append({**q, "topic": lesson.title_en})
        for q in en.get("long_answer_questions", []):
            long_qs.append({**q, "topic": lesson.title_en})
    return {
        "chapter_id": payload.chapter_id,
        "short_answer_questions": short_qs,
        "long_answer_questions": long_qs,
    }


@router.post("/quiz", response_model=QuizOut)
def get_or_create_quiz(
    payload: ExamQuizRequest,
    db: Session = Depends(get_db),
    _user: User | None = Depends(get_optional_user),
):
    quiz = (
        db.query(Quiz)
        .filter(Quiz.chapter_id == payload.chapter_id)
        .order_by(Quiz.id)
        .first()
    )
    if not quiz:
        # Generate a lightweight chapter quiz from lessons if chapter has no pre-seeded quiz
        lessons = _get_chapter_lessons(db, payload.chapter_id, payload.lesson_id)
        if not lessons:
            raise HTTPException(status_code=404, detail="No lessons available to build a quiz for this chapter.")
        quiz = Quiz(
            chapter_id=payload.chapter_id,
            lesson_id=payload.lesson_id,
            title="Generated Practice Quiz",
            mode=payload.mode,
            is_demo=False,
        )
        db.add(quiz)
        db.commit()
        db.refresh(quiz)
        for lesson in lessons[:3]:
            for cq in (lesson.check_questions or [])[:2]:
                db.add(
                    Question(
                        quiz_id=quiz.id,
                        question_type="short_answer",
                        prompt_en=cq.get("question_en", ""),
                        prompt_te=cq.get("question_te", ""),
                        options=[],
                        correct_answer=cq.get("answer_en", ""),
                        explanation_en=cq.get("answer_en", ""),
                        explanation_te=cq.get("answer_te", ""),
                        concept_tag=lesson.title_en[:80],
                        difficulty="medium",
                    )
                )
        db.commit()

    questions = db.query(Question).filter(Question.quiz_id == quiz.id).order_by(Question.id).all()
    return QuizOut(
        id=quiz.id,
        chapter_id=quiz.chapter_id,
        lesson_id=quiz.lesson_id,
        title=quiz.title,
        mode=quiz.mode,
        is_demo=quiz.is_demo,
        questions=[QuestionOut.model_validate(q) for q in questions],
    )


@router.post("/quiz/{quiz_id}/submit", response_model=QuizSubmitResponse)
def submit_quiz(
    quiz_id: int,
    payload: QuizSubmitRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id).first()
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found.")

    # Idempotency guard for offline-to-online queued submissions (namespaced per user for zero cross-user leakage or DB collisions)
    scoped_submission_id = (
        f"u{current_user.id}:{payload.client_submission_id.strip()}"
        if payload.client_submission_id and payload.client_submission_id.strip()
        else None
    )
    if scoped_submission_id:
        existing = (
            db.query(QuizAttempt)
            .filter(
                QuizAttempt.user_id == current_user.id,
                QuizAttempt.client_submission_id == scoped_submission_id,
            )
            .first()
        )
        if existing:
            return QuizSubmitResponse(
                attempt_id=existing.id,
                quiz_id=existing.quiz_id,
                score=existing.score,
                correct_count=existing.correct_count,
                total_questions=existing.total_questions,
                time_spent_seconds=existing.time_spent_seconds,
                weak_concepts=existing.weak_concepts or [],
                feedback=[],
                duplicate_skipped=True,
                recommended_action_en="This offline quiz attempt was already synchronized.",
                recommended_action_te="ఈ ఆఫ్‌లైన్ క్విజ్ ప్రయత్నం ఇప్పటికే సింక్ చేయబడింది.",
            )

    questions = db.query(Question).filter(Question.quiz_id == quiz.id).order_by(Question.id).all()
    answer_map = {a.question_id: a.selected_answer.strip() for a in payload.answers}

    correct_count = 0
    weak_concepts: List[str] = []
    feedback: List[QuizFeedbackItem] = []

    for q in questions:
        selected = answer_map.get(q.id, "")
        is_correct = selected.strip().lower() == q.correct_answer.strip().lower()
        if q.question_type == "short_answer" and not is_correct:
            # Lenient keyword check for short-answer questions
            target_words = {w for w in q.correct_answer.lower().split() if len(w) > 3}
            sel_words = {w for w in selected.lower().split() if len(w) > 3}
            if target_words and len(target_words.intersection(sel_words)) / len(target_words) >= 0.45:
                is_correct = True

        if is_correct:
            correct_count += 1
        elif q.concept_tag and q.concept_tag not in weak_concepts:
            weak_concepts.append(q.concept_tag)

        feedback.append(
            QuizFeedbackItem(
                question_id=q.id,
                prompt_en=q.prompt_en,
                prompt_te=q.prompt_te,
                selected_answer=selected,
                correct_answer=q.correct_answer,
                is_correct=is_correct,
                explanation_en=q.explanation_en,
                explanation_te=q.explanation_te,
                concept_tag=q.concept_tag,
                misconception_note_te=q.misconception_note_te if not is_correct else "",
                misconception_example=q.misconception_example if not is_correct else "",
                follow_up_question=q.follow_up_question if not is_correct else {},
            )
        )

    total = max(1, len(questions))
    score = round((correct_count / total) * 100.0, 1)

    attempt = QuizAttempt(
        user_id=current_user.id,
        quiz_id=quiz.id,
        client_submission_id=scoped_submission_id,
        score=score,
        total_questions=len(questions),
        correct_count=correct_count,
        time_spent_seconds=payload.time_spent_seconds,
        answers_json=[a.model_dump() for a in payload.answers],
        weak_concepts=weak_concepts,
        created_at=datetime.now(timezone.utc),
    )
    db.add(attempt)
    db.commit()
    db.refresh(attempt)

    if weak_concepts:
        rec_en = f"Revise: {', '.join(c.replace('_', ' ').title() for c in weak_concepts)} in Learn Mode and retry the follow-up questions."
        rec_te = "తప్పు అయిన భావనలను Learn Mode లో మళ్ళీ ఒకసారి చదివి, క్రింది అనుబంధ ప్రశ్నలను ప్రయత్నించండి."
    else:
        rec_en = "Excellent mastery! Review Exam Ready notes or move to the next chapter."
        rec_te = "అద్భుతంగా చేసారు! Exam Ready నోట్స్ ఒకసారి చూసి తదుపరి అధ్యాయానికి వెళ్ళండి."

    return QuizSubmitResponse(
        attempt_id=attempt.id,
        quiz_id=quiz.id,
        score=score,
        correct_count=correct_count,
        total_questions=len(questions),
        time_spent_seconds=payload.time_spent_seconds,
        weak_concepts=weak_concepts,
        feedback=feedback,
        recommended_action_en=rec_en,
        recommended_action_te=rec_te,
    )
