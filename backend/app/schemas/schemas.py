"""Pydantic request and response schemas."""
from __future__ import annotations

import re
from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field, field_validator


# ---------- Auth ----------
class LoginRequest(BaseModel):
    email: str = Field(..., min_length=3)
    password: str = Field(..., min_length=1)


class RegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., min_length=4, max_length=180)
    password: str = Field(..., min_length=6, max_length=128)
    role: str = Field(default="student", pattern="^(student|teacher)$")
    preferred_language: str = Field(default="te", pattern="^(te|en)$")
    education_level: str = Field(default="First-Year B.Tech / Polytechnic")
    preferred_subject: str = Field(default="Engineering Physics")
    learning_preference: str = Field(default="both", pattern="^(text|audio|both)$")

    @field_validator("email")
    @classmethod
    def validate_email_format(cls, v: str) -> str:
        cleaned = v.strip().lower()
        if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", cleaned):
            raise ValueError("Please provide a valid email address.")
        return cleaned


class PreferencesUpdateRequest(BaseModel):
    preferred_language: Optional[str] = Field(default=None, pattern="^(te|en)$")
    education_level: Optional[str] = None
    preferred_subject: Optional[str] = None
    learning_preference: Optional[str] = Field(default=None, pattern="^(text|audio|both)$")
    onboarded: Optional[bool] = None


class UserOut(BaseModel):
    id: int
    name: str
    email: str
    role: str
    preferred_language: str
    education_level: str
    preferred_subject: str
    learning_preference: str
    onboarded: bool
    created_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ---------- Subjects & Chapters ----------
class SubjectOut(BaseModel):
    id: int
    code: str
    name_en: str
    name_te: str
    description: str
    level: str
    is_demo: bool
    chapter_count: int = 0

    model_config = {"from_attributes": True}


class ChapterOut(BaseModel):
    id: int
    subject_id: int
    chapter_number: int
    title_en: str
    title_te: str
    description: str
    is_demo: bool
    approval_status: str
    estimated_minutes: int
    lesson_count: int = 0
    document_count: int = 0
    quiz_count: int = 0

    model_config = {"from_attributes": True}


# ---------- Documents ----------
class DocumentPageOut(BaseModel):
    page_number: int
    extracted_text: str
    extraction_method: str
    word_count: int
    warning: str = ""

    model_config = {"from_attributes": True}


class DocumentOut(BaseModel):
    id: int
    chapter_id: Optional[int]
    title: str
    filename: str
    file_size_bytes: int
    page_count: int
    processing_status: str
    ocr_used: bool
    error_message: str
    is_demo: bool
    approval_status: str
    ai_mode: str
    created_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class DocumentDetailOut(DocumentOut):
    pages: List[DocumentPageOut] = []


# ---------- Lessons ----------
class LessonGenerateRequest(BaseModel):
    chapter_id: int
    document_id: Optional[int] = None
    page_number: int = Field(default=1, ge=1)
    topic_title: Optional[str] = None
    explanation_level: str = Field(default="simple", pattern="^(simple|detailed)$")


class LessonOut(BaseModel):
    id: int
    chapter_id: int
    document_id: Optional[int]
    page_number: int
    topic_order: int
    title_en: str
    title_te: str
    original_english: str
    telugu_simple: str
    telugu_detailed: str
    difficult_terms: List[Dict[str, Any]] = []
    real_world_examples: List[Dict[str, Any]] = []
    step_by_step: List[Dict[str, Any]] = []
    worked_examples: List[Dict[str, Any]] = []
    formulas: List[Dict[str, Any]] = []
    key_takeaways: List[Dict[str, Any]] = []
    check_questions: List[Dict[str, Any]] = []
    exam_notes: Dict[str, Any] = {}
    audio_script_te: str = ""
    approval_status: str
    content_source: str
    is_demo: bool
    is_bookmarked: bool = False
    completion_percent: float = 0.0
    progress_status: str = "not_started"
    updated_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


# ---------- AI Tutor ----------
class TutorAskRequest(BaseModel):
    question: str = Field(..., min_length=2, max_length=1500)
    chapter_id: Optional[int] = None
    document_id: Optional[int] = None
    preferred_language: str = Field(default="te", pattern="^(te|en)$")


class TutorCitation(BaseModel):
    document_id: int
    document_title: str
    page_number: int
    paragraph_index: int
    heading: str = ""
    snippet: str
    score: float
    verified: bool = True


class TutorResponseOut(BaseModel):
    id: int
    question: str
    answer_en: str
    answer_te: str
    technical_terms: List[Dict[str, Any]] = []
    citations: List[TutorCitation] = []
    evidence_status: str  # supported | partial | not_found
    confidence_score: float
    flagged_for_teacher: bool
    needs_teacher_review: bool = False
    teacher_resolution: str = ""
    resolved_by_teacher: bool = False
    ai_mode: str
    chapter_id: Optional[int] = None
    document_id: Optional[int] = None
    created_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class ExplainSimpleRequest(BaseModel):
    concept_title: str = Field(..., min_length=2, max_length=200)
    original_english: str = Field(..., min_length=5, max_length=4000)
    chapter_id: Optional[int] = None
    lesson_id: Optional[int] = None


class ExplainSimpleResponse(BaseModel):
    concept_title: str
    simpler_telugu: str
    preserved_terms: List[Dict[str, Any]] = []
    real_world_example_en: str
    real_world_example_te: str
    step_by_step: List[Dict[str, Any]] = []
    follow_up_question_en: str
    follow_up_question_te: str
    ai_mode: str
    needs_teacher_review: bool = False


# ---------- Exam Ready & Quizzes ----------
class ExamNotesRequest(BaseModel):
    chapter_id: int
    lesson_id: Optional[int] = None


class ExamQuestionsRequest(BaseModel):
    chapter_id: int
    lesson_id: Optional[int] = None


class ExamQuizRequest(BaseModel):
    chapter_id: int
    lesson_id: Optional[int] = None
    mode: str = Field(default="exam", pattern="^(check|exam)$")


class QuestionOut(BaseModel):
    id: int
    question_type: str
    prompt_en: str
    prompt_te: str
    options: List[str] = []
    concept_tag: str
    difficulty: str

    model_config = {"from_attributes": True}


class QuizOut(BaseModel):
    id: int
    chapter_id: int
    lesson_id: Optional[int]
    title: str
    mode: str
    is_demo: bool
    questions: List[QuestionOut] = []

    model_config = {"from_attributes": True}


class QuizAnswerItem(BaseModel):
    question_id: int
    selected_answer: str


class QuizSubmitRequest(BaseModel):
    answers: List[QuizAnswerItem]
    time_spent_seconds: int = Field(default=60, ge=0)
    client_submission_id: Optional[str] = None


class QuizFeedbackItem(BaseModel):
    question_id: int
    prompt_en: str
    prompt_te: str
    selected_answer: str
    correct_answer: str
    is_correct: bool
    explanation_en: str
    explanation_te: str
    concept_tag: str
    misconception_note_te: str = ""
    misconception_example: str = ""
    follow_up_question: Dict[str, Any] = {}


class QuizSubmitResponse(BaseModel):
    attempt_id: int
    quiz_id: int
    score: float
    correct_count: int
    total_questions: int
    time_spent_seconds: int
    weak_concepts: List[str] = []
    feedback: List[QuizFeedbackItem] = []
    recommended_action_en: str = ""
    recommended_action_te: str = ""
    duplicate_skipped: bool = False


# ---------- Progress ----------
class ProgressUpdateRequest(BaseModel):
    chapter_id: int
    lesson_id: int
    status: str = Field(default="in_progress", pattern="^(not_started|in_progress|completed)$")
    completion_percent: float = Field(default=50.0, ge=0.0, le=100.0)
    time_spent_seconds: int = Field(default=0, ge=0)
    last_mode: str = Field(default="learn", pattern="^(learn|exam)$")


class DownloadRecordRequest(BaseModel):
    lesson_id: int
    chapter_id: int
    pack_size_kb: int = Field(default=12, ge=0)


# ---------- Teacher Workspace ----------
class TeacherReviewCreate(BaseModel):
    target_type: str = Field(..., pattern="^(lesson|document|glossary|tutor_question)$")
    target_id: int
    status: str = Field(..., pattern="^(draft|pending_review|approved|rejected)$")
    notes: str = ""


class GlossaryCreateRequest(BaseModel):
    id: Optional[int] = None
    subject_id: int
    term_en: str = Field(..., min_length=1, max_length=160)
    explanation_te: str = Field(..., min_length=1)
    definition_en: str = ""
    formula: str = ""
    unit: str = ""
    status: str = Field(default="approved", pattern="^(draft|pending_review|approved|rejected)$")


class GlossaryOut(BaseModel):
    id: int
    subject_id: int
    term_en: str
    explanation_te: str
    definition_en: str
    formula: str
    unit: str
    status: str
    is_demo: bool
    updated_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class FlaggedQuestionResolveRequest(BaseModel):
    resolution_text: str = Field(..., min_length=3)
