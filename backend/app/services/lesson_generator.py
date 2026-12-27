"""Generates structured bilingual Learn Mode and Exam Ready lesson payloads from PDF pages."""
from __future__ import annotations

import re
from typing import Any, Dict, List

from sqlalchemy.orm import Session

from app.ai.llm_provider import LLMProvider
from app.ai.translation_provider import TranslationProvider
from app.models.models import DocumentPage, GlossaryTerm, Lesson


def get_approved_glossary_map(db: Session, subject_id: int) -> Dict[str, str]:
    terms = (
        db.query(GlossaryTerm)
        .filter(GlossaryTerm.subject_id == subject_id, GlossaryTerm.status == "approved")
        .all()
    )
    return {t.term_en: t.explanation_te for t in terms}


def _extract_formulas(text: str) -> List[Dict[str, Any]]:
    patterns = [
        r"\b([A-Za-z']+\s*=\s*[^.,;\n]{2,36})",
    ]
    found: List[Dict[str, Any]] = []
    seen = set()
    for pat in patterns:
        for match in re.findall(pat, text):
            expr = match.strip()
            if len(expr) < 4 or expr.lower() in seen:
                continue
            # Filter out prose equality false positives
            if any(ch in expr for ch in ["+", "-", "*", "/", "λ", "π", "^"]):
                seen.add(expr.lower())
                found.append(
                    {
                        "expression": expr,
                        "name_en": "Formula from textbook page",
                        "name_te": "పాఠ్యపుస్తకంలోని ముఖ్య సూత్రం",
                        "variables": [],
                        "unit": "Verify SI unit in textbook",
                    }
                )
    return found[:5]


def generate_lesson_from_page(
    db: Session,
    chapter_id: int,
    subject_id: int,
    document_id: int,
    page: DocumentPage,
    topic_title: str | None = None,
) -> Lesson:
    """Create a structured bilingual lesson from an extracted PDF page."""
    llm = LLMProvider()
    translator = TranslationProvider()
    teacher_glossary = get_approved_glossary_map(db, subject_id)

    raw_text = (page.extracted_text or "").strip()
    first_line = raw_text.splitlines()[0].strip() if raw_text else f"Page {page.page_number}"
    title_en = (topic_title or first_line)[:180]
    title_te = f"{title_en} — తెలుగు వివరణ"

    difficult_terms = translator.extract_matching_terms(raw_text, teacher_glossary)
    formulas = _extract_formulas(raw_text)
    telugu_simple = translator.translate_en_to_te(raw_text, teacher_glossary)

    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", raw_text) if len(s.strip()) > 18]
    step_by_step = [
        {
            "step": idx,
            "en": sent,
            "te": (
                f"దశ {idx}: ఈ వాక్యంలోని ముఖ్య సాంకేతిక పదాలను గమనించండి."
                if not difficult_terms
                else f"దశ {idx}: ఈ అంశాన్ని క్రింది పదకోశ అర్థంతో పోల్చి చదవండి."
            ),
        }
        for idx, sent in enumerate(sentences[:4], start=1)
    ]

    key_takeaways = [
        {
            "en": s,
            "te": "పరీక్షల కోసం ఈ నిర్వచనం మరియు ఆంగ్ల సాంకేతిక పదాన్ని గుర్తుంచుకోండి.",
        }
        for s in sentences[:3]
    ]

    exam_notes = {
        "concise_english_notes": sentences[:4],
        "key_definitions": [
            {
                "term": t["term_en"],
                "definition_en": "Refer to source page excerpt above.",
                "explanation_te": t["meaning_te"],
                "exam_tip": "Write the exact English technical term followed by its SI unit.",
            }
            for t in difficult_terms[:5]
        ],
        "formulas": formulas,
        "units_and_symbols": [],
        "short_answer_questions": [
            {
                "q_en": f"Define the key concepts introduced on page {page.page_number} of this document.",
                "a_en": sentences[0] if sentences else "Refer to the uploaded textbook excerpt.",
                "a_te": telugu_simple,
            }
        ],
        "long_answer_questions": [
            {
                "q_en": f"Explain {title_en} in detail with suitable examples and formulas.",
                "points": sentences[:4],
            }
        ],
    }

    ai_mode = "DEMO" if llm.mode == "DEMO" and translator.mode == "DEMO" else (
        "LIVE AI" if llm.mode == "LIVE AI" or translator.mode == "LIVE AI" else "LOCAL"
    )

    lesson = Lesson(
        chapter_id=chapter_id,
        document_id=document_id,
        page_number=page.page_number,
        topic_order=page.page_number,
        title_en=title_en,
        title_te=title_te,
        original_english=raw_text or "No text available on this page.",
        telugu_simple=telugu_simple,
        telugu_detailed=(
            telugu_simple
            + "\n\nవివరమైన అధ్యయన సూచన: పరీక్షలో ఆంగ్ల సాంకేతిక పదాలను (English technical terms) "
            "సరిగ్గా రాస్తూ, సూత్రాలు మరియు SI యూనిట్లను స్పష్టంగా పేర్కొనండి."
        ),
        difficult_terms=difficult_terms,
        real_world_examples=[
            {
                "title_en": "Everyday Connection",
                "title_te": "రోజువారీ జీవిత ఉదాహరణ",
                "description_en": f"Connect the definitions on page {page.page_number} to practical lab equipment or daily observations discussed in class.",
                "description_te": "ఈ పేజీలో ఉన్న భావనను మీ ల్యాబ్ ప్రయోగం లేదా రోజువారీ జీవితంలో జరిగే సంఘటనతో పోల్చి అర్థం చేసుకోండి.",
            }
        ],
        step_by_step=step_by_step,
        worked_examples=[],
        formulas=formulas,
        key_takeaways=key_takeaways,
        check_questions=[
            {
                "question_en": f"What is the main technical concept explained on page {page.page_number}?",
                "question_te": f"పేజీ {page.page_number} లో వివరించిన ప్రధాన సాంకేతిక భావన ఏమిటి?",
                "answer_en": sentences[0] if sentences else title_en,
                "answer_te": telugu_simple[:220],
            }
        ],
        exam_notes=exam_notes,
        audio_script_te=f"{title_en}. {telugu_simple}",
        approval_status="draft",
        content_source=ai_mode,
        is_demo=False,
    )
    db.add(lesson)
    db.commit()
    db.refresh(lesson)
    return lesson
