"""Source-grounded RAG AI Tutor & contextual 'Explain More Simply' endpoints."""
from __future__ import annotations

import re
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.ai.llm_provider import LLMProvider
from app.ai.translation_provider import TranslationProvider
from app.api.deps import get_current_user, get_optional_user
from app.database.session import get_db
from app.models.models import Chapter, GlossaryTerm, Lesson, TutorConversation, User
from app.rag.vector_store import RagRetriever
from app.schemas.schemas import (
    ExplainSimpleRequest,
    ExplainSimpleResponse,
    TutorAskRequest,
    TutorCitation,
    TutorResponseOut,
)

router = APIRouter(prefix="/api/tutor", tags=["tutor"])

NOT_FOUND_TE = (
    "ఈ ప్రశ్నకు సంబంధించిన సమాచారం ప్రస్తుతం మీరు ఎంచుకున్న పాఠ్యాంశంలో అందుబాటులో లేదు. "
    "దయచేసి సంబంధిత PDF లేదా నోట్స్ ఫైల్‌ను అప్‌లోడ్ చేయండి లేదా మీ ప్రశ్నను మరో విధంగా అడగండి."
)
NOT_FOUND_EN = (
    "Information related to this question is not currently available in the selected chapter. "
    "Please upload a relevant PDF or notes file, or try rephrasing your question."
)

SIMPLE_ANALOGIES = {
    "wave motion": (
        "Imagine dropping a pebble into calm water: the circular ripple reaches the bank while a floating leaf stays in place.",
        "నిశ్శబ్దమైన నీటిలో చిన్న రాయి వేస్తే అల ఒడ్డుకు వెళ్తుంది కానీ ఆకు అక్కడే పైకీ కిందకీ ఊగుతుంది — అలాగే తరంగం శక్తిని మాత్రమే ముందుకు తీసుకెళ్తుంది.",
        "Does the water itself travel all the way across the pond?",
        "నీటి కణాలు నిజంగా చెరువు అవతలి ఒడ్డుకు ప్రయాణిస్తాయా?",
    ),
    "frequency": (
        "Count how many buses pass your bus stop in one minute — oscillations per second is Frequency (Hz).",
        "మీ ముందు ఒక సెకనులో ఎన్ని అలలు (లేదా బస్సులు) వెళుతున్నాయో చెప్పే సంఖ్యే Frequency (Hz).",
        "If 10 waves pass a point in 2 seconds, what is the frequency in Hz?",
        "2 సెకన్లలో 10 అలలు వెళితే పౌనఃపున్యం (Frequency) ఎన్ని Hz అవుతుంది?",
    ),
    "wavelength": (
        "Think of the gap between two consecutive speed breakers on a road — that crest-to-crest distance is Wavelength (λ).",
        "రోడ్డుపై వరుసగా ఉన్న రెండు స్పీడ్ బ్రేకర్ల మధ్య దూరం లాగా, రెండు వరుస శృంగాల మధ్య దూరాన్ని Wavelength (λ) అంటారు.",
        "What SI unit do we use to measure Wavelength?",
        "Wavelength (λ) ను ఏ SI యూనిట్‌లో కొలుస్తారు?",
    ),
    "superposition": (
        "When two ripples meet at the center of a bucket, they momentarily combine into one taller ripple (crest + crest).",
        "ఒక బకెట్ నీటిలో రెండు వైపుల నుండి వచ్చిన అలలు మధ్యలో కలిసినప్పుడు ఒక్క క్షణం పెద్ద అలగా మారుతాయి — ఇదే Superposition.",
        "What happens when a crest meets an equal-sized trough?",
        "ఒక శిఖరం (crest) మరియు సమానమైన లోయ (trough) కలిస్తే ఏమవుతుంది?",
    ),
    "doppler": (
        "Notice how a passing train horn sounds sharp as it approaches and deeper right after it crosses you.",
        "ట్రైన్ లేదా అంబులెన్స్ దగ్గరకు వస్తున్నప్పుడు శబ్దం సన్నగా, దాటి వెళ్ళాక బొంగురుగా వినిపించడమే Doppler Effect.",
        "Does the actual horn frequency of the ambulance change?",
        "అంబులెన్స్ హారన్ యొక్క అసలు పౌనఃపున్యం నిజంగా మారుతుందా?",
    ),
}


def _load_approved_glossary(db: Session, chapter_id: Optional[int]) -> tuple[dict[str, str], list[dict[str, str]]]:
    if not chapter_id:
        return {}, []
    chapter = db.query(Chapter).filter(Chapter.id == chapter_id).first()
    if not chapter:
        return {}, []
    approved_terms = (
        db.query(GlossaryTerm)
        .filter(GlossaryTerm.subject_id == chapter.subject_id, GlossaryTerm.status == "approved")
        .all()
    )
    return (
        {t.term_en: t.explanation_te for t in approved_terms},
        [{"term_en": t.term_en, "explanation_te": t.explanation_te} for t in approved_terms],
    )


@router.post("/ask", response_model=TutorResponseOut)
def ask_tutor(
    payload: TutorAskRequest,
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_optional_user),
):
    retriever = RagRetriever()
    llm = LLMProvider()
    translator = TranslationProvider()

    chapter_id = payload.chapter_id
    if chapter_id is None and payload.document_id is None:
        first_ch = db.query(Chapter).order_by(Chapter.id).first()
        chapter_id = first_ch.id if first_ch else None

    teacher_glossary_dict, glossary_for_prompt = _load_approved_glossary(db, chapter_id)

    passages = retriever.retrieve(
        db=db,
        question=payload.question,
        chapter_id=chapter_id,
        document_id=payload.document_id,
    )
    evidence_status, best_score = retriever.classify_evidence(passages)

    if evidence_status == "not_found":
        record_id = 0
        created_at = None
        if current_user is not None:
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
                flagged_for_teacher=False,
                ai_mode=llm.mode,
            )
            db.add(record)
            db.commit()
            db.refresh(record)
            record_id = record.id
            created_at = record.created_at
        return TutorResponseOut(
            id=record_id,
            question=payload.question.strip(),
            answer_en=NOT_FOUND_EN,
            answer_te=NOT_FOUND_TE,
            technical_terms=[],
            citations=[],
            evidence_status="not_found",
            confidence_score=round(best_score, 3),
            flagged_for_teacher=False,
            needs_teacher_review=False,
            ai_mode=llm.mode,
            chapter_id=chapter_id,
            document_id=payload.document_id,
            created_at=created_at,
        )

    combined_source = "\n".join(p["text"] for p in passages[:2])
    terms = translator.extract_matching_terms(payload.question + " " + combined_source, teacher_glossary_dict)[:6]

    citations = [
        TutorCitation(
            document_id=p["document_id"],
            document_title=p["document_title"],
            page_number=p["page_number"],
            paragraph_index=p["paragraph_index"],
            heading=p.get("heading", ""),
            snippet=p["snippet"],
            score=p["score"],
            verified=bool(p.get("verified", True)),
        )
        for p in passages[:3]
        if p.get("verified", True)
    ]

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
        heading_note = f" — {top['heading']}" if top.get("heading") else ""
        answer_en = (
            f"Based on {top['document_title']} (Page {top['page_number']}, Paragraph {top['paragraph_index']}{heading_note}):\n\n"
            f"{top['snippet']}"
        )
        if terms:
            glossary_bullets = "\n".join(
                f"• {t['term_en']}: {t['meaning_te']}"
                for t in terms
            )
            answer_te = (
                f"మీరు అడిగిన ప్రశ్నకు ఎంచుకున్న పాఠ్యపుస్తకంలోని పేజీ {top['page_number']} ఆధారంగా సమాధానం:\n\n"
                f"{glossary_bullets}\n\n"
                "పరీక్షా సూచన: పై ఆంగ్ల సాంకేతిక పదాలను (English terms), సూత్రాలను మరియు SI యూనిట్లను మార్చకుండా గుర్తుంచుకోండి."
            )
        else:
            answer_te = (
                f"పేజీ {top['page_number']} (పేరా {top['paragraph_index']}) ఆధారంగా ఈ అంశం పాఠ్యంలో లభించింది. "
                "కింది ఆంగ్ల మూల భాగాన్ని పరిశీలించండి."
            )
        active_mode = "DEMO"

    resolved_doc_id = citations[0].document_id if citations else payload.document_id
    record_id = 0
    created_at = None
    if current_user is not None:
        record = TutorConversation(
            user_id=current_user.id,
            chapter_id=chapter_id,
            document_id=resolved_doc_id,
            question=payload.question.strip(),
            answer_en=answer_en,
            answer_te=answer_te,
            technical_terms=terms,
            citations=[c.model_dump() for c in citations],
            evidence_status=evidence_status,
            confidence_score=round(best_score, 3),
            flagged_for_teacher=False,
            ai_mode=active_mode,
        )
        db.add(record)
        db.commit()
        db.refresh(record)
        record_id = record.id
        created_at = record.created_at

    return TutorResponseOut(
        id=record_id,
        question=payload.question.strip(),
        answer_en=answer_en,
        answer_te=answer_te,
        technical_terms=terms,
        citations=citations,
        evidence_status=evidence_status,
        confidence_score=round(best_score, 3),
        flagged_for_teacher=False,
        needs_teacher_review=False,
        ai_mode=active_mode,
        chapter_id=chapter_id,
        document_id=resolved_doc_id,
        created_at=created_at,
    )


@router.post("/explain-simply", response_model=ExplainSimpleResponse)
def explain_more_simply(
    payload: ExplainSimpleRequest,
    db: Session = Depends(get_db),
    _user: User | None = Depends(get_optional_user),
):
    """Return a simplified Telugu explanation, everyday analogy, 3 steps, and one follow-up question."""
    llm = LLMProvider()
    translator = TranslationProvider()
    teacher_glossary_dict, _ = _load_approved_glossary(db, payload.chapter_id)

    lesson = db.query(Lesson).filter(Lesson.id == payload.lesson_id).first() if payload.lesson_id else None
    source_text = payload.original_english.strip()
    terms = translator.extract_matching_terms(payload.concept_title + " " + source_text, teacher_glossary_dict)[:4]

    lower = (payload.concept_title + " " + source_text).lower()
    analogy_en = "Connect this rule to a simple experiment from your physics lab or an everyday object moving nearby."
    analogy_te = "ఈ భావనను మీ ఫిజిక్స్ ల్యాబ్‌లో లేదా రోజువారీ జీవితంలో జరిగే చిన్న ఉదాహరణతో పోల్చి గుర్తుంచుకోండి."
    fu_en = f"In one sentence, what is the key difference or rule behind {payload.concept_title}?"
    fu_te = f"{payload.concept_title} వెనుక ఉన్న ప్రధాన నియమాన్ని ఒక చిన్న వాక్యంలో చెప్పండి."

    for key, (a_en, a_te, q_en, q_te) in SIMPLE_ANALOGIES.items():
        if key in lower:
            analogy_en, analogy_te, fu_en, fu_te = a_en, a_te, q_en, q_te
            break

    if lesson and lesson.real_world_examples:
        first_ex = lesson.real_world_examples[0]
        analogy_en = first_ex.get("description_en", analogy_en)
        analogy_te = first_ex.get("description_te", analogy_te)

    if terms:
        term_lines = " ".join(f"{t['term_en']} అంటే {t['meaning_te']}." for t in terms[:2])
        simpler_te = (
            f"సరళంగా చెప్పాలంటే ({payload.concept_title}): {term_lines} "
            "పరీక్షలో మాత్రం ఆంగ్ల సాంకేతిక పదాన్ని మరియు SI యూనిట్‌ను సరిగ్గా రాయండి."
        )
    else:
        simpler_te = (
            f"సరళంగా చెప్పాలంటే ({payload.concept_title}): ఈ ఆంగ్ల భావనను ఒక్కొక్క చిన్న దశగా విభజించి చదవండి."
        )

    raw_sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", source_text) if len(s.strip()) > 12]
    steps = [
        {
            "step": i + 1,
            "en": sent,
            "te": (
                f"దశ {i + 1}: ఈ వాక్యంలోని ముఖ్య ఆంగ్ల పదాన్ని గమనించండి."
                if not terms
                else f"దశ {i + 1}: పైన ఇచ్చిన '{terms[min(i, len(terms) - 1)]['term_en']}' అర్థంతో దీనిని పోల్చండి."
            ),
        }
        for i, sent in enumerate(raw_sentences[:3])
    ]
    if not steps:
        steps = [{"step": 1, "en": source_text[:180], "te": analogy_te}]

    return ExplainSimpleResponse(
        concept_title=payload.concept_title,
        simpler_telugu=simpler_te,
        preserved_terms=terms,
        real_world_example_en=analogy_en,
        real_world_example_te=analogy_te,
        step_by_step=steps,
        follow_up_question_en=fu_en,
        follow_up_question_te=fu_te,
        ai_mode=llm.mode,
        needs_teacher_review=False,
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
    records = q.order_by(TutorConversation.created_at.desc()).limit(100).all()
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
            flagged_for_teacher=False,
            needs_teacher_review=False,
            teacher_resolution="",
            resolved_by_teacher=False,
            ai_mode=r.ai_mode,
            chapter_id=r.chapter_id,
            document_id=r.document_id,
            created_at=r.created_at,
        )
        for r in records
    ]


@router.delete("/history/{record_id}")
def delete_tutor_history_item(
    record_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    record = (
        db.query(TutorConversation)
        .filter(TutorConversation.id == record_id, TutorConversation.user_id == current_user.id)
        .first()
    )
    if not record:
        raise HTTPException(status_code=404, detail="Chat entry not found.")
    db.delete(record)
    db.commit()
    return {"deleted": True, "id": record_id}


@router.delete("/history")
def clear_tutor_history(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    db.query(TutorConversation).filter(TutorConversation.user_id == current_user.id).delete()
    db.commit()
    return {"cleared": True}
