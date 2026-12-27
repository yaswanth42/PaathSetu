"""Source-grounded RAG AI Tutor endpoints."""
from __future__ import annotations

from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.ai.llm_provider import LLMProvider
from app.ai.translation_provider import TranslationProvider
from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.models import Chapter, GlossaryTerm, TutorConversation, User
from app.rag.vector_store import RagRetriever
from app.schemas.schemas import TutorAskRequest, TutorCitation, TutorResponseOut

router = APIRouter(prefix="/api/tutor", tags=["tutor"])

NOT_FOUND_TE = (
    "ఈ ప్రశ్నకు సంబంధించిన సమాచారం ప్రస్తుతం మీరు ఎంచుకున్న పాఠ్యాంశంలో అందుబాటులో లేదు. "
    "దయచేసి మీ ఉపాధ్యాయుడిని సంప్రదించండి."
)
NOT_FOUND_EN = (
    "Information related to this question is not currently available in your selected chapter. "
    "Please consult your teacher."
)


@router.post("/ask", response_model=TutorResponseOut)
def ask_tutor(
    payload: TutorAskRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    retriever = RagRetriever()
    llm = LLMProvider()
    translator = TranslationProvider()

    chapter_id = payload.chapter_id
    if chapter_id is None and payload.document_id is None:
        first_ch = db.query(Chapter).order_by(Chapter.id).first()
        chapter_id = first_ch.id if first_ch else None

    # Fetch teacher-approved glossary for subject priority
    teacher_glossary_dict: dict[str, str] = {}
    glossary_for_prompt: list[dict[str, str]] = []
    if chapter_id:
        chapter = db.query(Chapter).filter(Chapter.id == chapter_id).first()
        if chapter:
            approved_terms = (
                db.query(GlossaryTerm)
                .filter(GlossaryTerm.subject_id == chapter.subject_id, GlossaryTerm.status == "approved")
                .all()
            )
            teacher_glossary_dict = {t.term_en: t.explanation_te for t in approved_terms}
            glossary_for_prompt = [
                {"term_en": t.term_en, "explanation_te": t.explanation_te} for t in approved_terms
            ]

    passages = retriever.retrieve(
        db=db,
        question=payload.question,
        chapter_id=chapter_id,
        document_id=payload.document_id,
    )
    evidence_status, best_score = retriever.classify_evidence(passages)

    if evidence_status == "not_found":
        record = TutorConversation(
            user_id=current_user.id,
            chapter_id=chapter_id,
            document_id=payload.document_id,
            question=payload.question.strip(),
            answer_en=NOT_FOUND_EN,
            answer_te=NOT_FOUND_TE,
            technical_terms=[],
            citations=[],
            evidence_status="not_found",
            confidence_score=round(best_score, 3),
            flagged_for_teacher=True,
            ai_mode=llm.mode,
        )
        db.add(record)
        db.commit()
        db.refresh(record)
        return TutorResponseOut(
            id=record.id,
            question=record.question,
            answer_en=record.answer_en,
            answer_te=record.answer_te,
            technical_terms=[],
            citations=[],
            evidence_status="not_found",
            confidence_score=record.confidence_score,
            flagged_for_teacher=True,
            ai_mode=record.ai_mode,
            chapter_id=record.chapter_id,
            document_id=record.document_id,
            created_at=record.created_at,
        )

    # Extract matching technical terms (prioritizing teacher-approved glossary)
    combined_source = "\n".join(p["text"] for p in passages[:2])
    terms = translator.extract_matching_terms(payload.question + " " + combined_source, teacher_glossary_dict)[:5]

    citations = [
        TutorCitation(
            document_id=p["document_id"],
            document_title=p["document_title"],
            page_number=p["page_number"],
            paragraph_index=p["paragraph_index"],
            snippet=p["snippet"],
            score=p["score"],
        )
        for p in passages[:3]
    ]

    # Try live/local LLM if configured, otherwise deterministic source-grounded response
    llm_result = llm.generate_tutor_answer(
        question=payload.question,
        passages=passages[:3],
        glossary_terms=glossary_for_prompt,
        evidence_status=evidence_status,
    )

    if llm_result:
        answer_en = llm_result["answer_en"]
        answer_te = llm_result["answer_te"]
        evidence_status = llm_result.get("evidence_status", evidence_status)
        active_mode = llm_result.get("ai_mode", llm.mode)
    else:
        top = passages[0]
        answer_en = (
            f"Based on {top['document_title']} (Page {top['page_number']}, Paragraph {top['paragraph_index']}):\n\n"
            f"{top['snippet']}"
        )
        if terms:
            glossary_bullets = "\n".join(
                f"• {t['term_en']}{' [Teacher Approved]' if t.get('teacher_approved') else ''}: {t['meaning_te']}"
                for t in terms
            )
            answer_te = (
                f"మీరు అడిగిన ప్రశ్నకు ఎంచుకున్న పాఠ్యపుస్తకంలోని పేజీ {top['page_number']} ఆధారంగా సమాధానం:\n\n"
                f"{glossary_bullets}\n\n"
                "పరీక్షా సూచన: పై ఆంగ్ల సాంకేతిక పదాలను (English terms) మరియు సూత్రాలను సరిగ్గా గుర్తుంచుకోండి."
            )
        else:
            answer_te = (
                f"పేజీ {top['page_number']} (పేరా {top['paragraph_index']}) ఆధారంగా ఈ అంశం పాఠ్యంలో లభించింది. "
                "కింది ఆంగ్ల మూల భాగాన్ని పరిశీలించండి. (పూర్తి స్వయంచాలక తెలుగు వివరణ కోసం LLM లేదా IndicTrans2 ప్రొవైడర్‌ను కనెక్ట్ చేయండి.)"
            )
        active_mode = "DEMO"

    flagged = evidence_status == "partial"
    record = TutorConversation(
        user_id=current_user.id,
        chapter_id=chapter_id,
        document_id=citations[0].document_id if citations else payload.document_id,
        question=payload.question.strip(),
        answer_en=answer_en,
        answer_te=answer_te,
        technical_terms=terms,
        citations=[c.model_dump() for c in citations],
        evidence_status=evidence_status,
        confidence_score=round(best_score, 3),
        flagged_for_teacher=flagged,
        ai_mode=active_mode,
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    return TutorResponseOut(
        id=record.id,
        question=record.question,
        answer_en=record.answer_en,
        answer_te=record.answer_te,
        technical_terms=terms,
        citations=citations,
        evidence_status=record.evidence_status,
        confidence_score=record.confidence_score,
        flagged_for_teacher=record.flagged_for_teacher,
        ai_mode=record.ai_mode,
        chapter_id=record.chapter_id,
        document_id=record.document_id,
        created_at=record.created_at,
    )


@router.get("/history", response_model=List[TutorResponseOut])
def get_tutor_history(
    chapter_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = db.query(TutorConversation).filter(TutorConversation.user_id == current_user.id)
    if chapter_id is not None:
        q = q.filter(TutorConversation.chapter_id == chapter_id)
    records = q.order_by(TutorConversation.created_at.desc()).limit(30).all()
    return [
        TutorResponseOut(
            id=r.id,
            question=r.question,
            answer_en=r.answer_en,
            answer_te=r.answer_te,
            technical_terms=r.technical_terms or [],
            citations=[TutorCitation(**c) for c in (r.citations or [])],
            evidence_status=r.evidence_status,
            confidence_score=r.confidence_score,
            flagged_for_teacher=r.flagged_for_teacher,
            teacher_resolution=r.teacher_resolution or "",
            resolved_by_teacher=bool(r.resolved_by_teacher),
            ai_mode=r.ai_mode,
            chapter_id=r.chapter_id,
            document_id=r.document_id,
            created_at=r.created_at,
        )
        for r in records
    ]
