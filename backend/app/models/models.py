"""SQLAlchemy ORM models for PaathaSetu."""
from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from app.database.session import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    email = Column(String(180), unique=True, index=True, nullable=False)
    password_hash = Column(String(256), nullable=False)
    role = Column(String(20), nullable=False, default="student")  # student | teacher
    preferred_language = Column(String(20), nullable=False, default="te")  # te | en
    education_level = Column(String(80), nullable=False, default="First-Year B.Tech / Polytechnic")
    preferred_subject = Column(String(120), nullable=False, default="Engineering Physics")
    learning_preference = Column(String(20), nullable=False, default="both")  # text | audio | both
    onboarded = Column(Boolean, default=False)
    created_at = Column(DateTime, default=utcnow)

    progress_records = relationship("StudentProgress", back_populates="user", cascade="all, delete-orphan")
    bookmarks = relationship("Bookmark", back_populates="user", cascade="all, delete-orphan")
    quiz_attempts = relationship("QuizAttempt", back_populates="user", cascade="all, delete-orphan")


class Subject(Base):
    __tablename__ = "subjects"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(30), unique=True, nullable=False)
    name_en = Column(String(160), nullable=False)
    name_te = Column(String(160), nullable=False)
    description = Column(Text, default="")
    level = Column(String(80), default="First-Year Engineering / Polytechnic")
    is_demo = Column(Boolean, default=False)
    created_at = Column(DateTime, default=utcnow)

    chapters = relationship("Chapter", back_populates="subject", cascade="all, delete-orphan")
    glossary_terms = relationship("GlossaryTerm", back_populates="subject", cascade="all, delete-orphan")


class Chapter(Base):
    __tablename__ = "chapters"

    id = Column(Integer, primary_key=True, index=True)
    subject_id = Column(Integer, ForeignKey("subjects.id", ondelete="CASCADE"), nullable=False)
    chapter_number = Column(Integer, nullable=False, default=1)
    title_en = Column(String(200), nullable=False)
    title_te = Column(String(200), nullable=False)
    description = Column(Text, default="")
    is_demo = Column(Boolean, default=False)
    approval_status = Column(String(30), default="approved")  # draft | pending_review | approved | rejected
    estimated_minutes = Column(Integer, default=35)
    created_at = Column(DateTime, default=utcnow)

    subject = relationship("Subject", back_populates="chapters")
    documents = relationship("Document", back_populates="chapter", cascade="all, delete-orphan")
    lessons = relationship("Lesson", back_populates="chapter", cascade="all, delete-orphan")
    quizzes = relationship("Quiz", back_populates="chapter", cascade="all, delete-orphan")


class Document(Base):
    __tablename__ = "documents"

    id = Column(Integer, primary_key=True, index=True)
    chapter_id = Column(Integer, ForeignKey("chapters.id", ondelete="CASCADE"), nullable=True)
    uploaded_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    title = Column(String(220), nullable=False)
    filename = Column(String(260), nullable=False)
    file_path = Column(String(400), nullable=False)
    file_size_bytes = Column(Integer, default=0)
    page_count = Column(Integer, default=0)
    processing_status = Column(String(40), default="pending")  # pending | processing | ready | partial | failed
    ocr_used = Column(Boolean, default=False)
    error_message = Column(Text, default="")
    is_demo = Column(Boolean, default=False)
    approval_status = Column(String(30), default="pending_review")  # draft | pending_review | approved | rejected
    ai_mode = Column(String(20), default="DEMO")
    created_at = Column(DateTime, default=utcnow)

    chapter = relationship("Chapter", back_populates="documents")
    pages = relationship("DocumentPage", back_populates="document", cascade="all, delete-orphan", order_by="DocumentPage.page_number")
    chunks = relationship("ContentChunk", back_populates="document", cascade="all, delete-orphan")


class DocumentPage(Base):
    __tablename__ = "document_pages"
    __table_args__ = (UniqueConstraint("document_id", "page_number", name="uq_doc_page"),)

    id = Column(Integer, primary_key=True, index=True)
    document_id = Column(Integer, ForeignKey("documents.id", ondelete="CASCADE"), nullable=False)
    page_number = Column(Integer, nullable=False)
    extracted_text = Column(Text, default="")
    extraction_method = Column(String(30), default="pymupdf")  # pymupdf | ocr | empty | failed
    word_count = Column(Integer, default=0)
    warning = Column(Text, default="")

    document = relationship("Document", back_populates="pages")


class ContentChunk(Base):
    __tablename__ = "content_chunks"

    id = Column(Integer, primary_key=True, index=True)
    document_id = Column(Integer, ForeignKey("documents.id", ondelete="CASCADE"), nullable=False)
    chapter_id = Column(Integer, ForeignKey("chapters.id", ondelete="CASCADE"), nullable=True)
    page_number = Column(Integer, nullable=False)
    paragraph_index = Column(Integer, nullable=False, default=1)
    text = Column(Text, nullable=False)
    embedding_json = Column(JSON, nullable=True)
    embedding_provider = Column(String(40), default="tfidf")

    document = relationship("Document", back_populates="chunks")


class Lesson(Base):
    __tablename__ = "lessons"

    id = Column(Integer, primary_key=True, index=True)
    chapter_id = Column(Integer, ForeignKey("chapters.id", ondelete="CASCADE"), nullable=False)
    document_id = Column(Integer, ForeignKey("documents.id", ondelete="SET NULL"), nullable=True)
    page_number = Column(Integer, default=1)
    topic_order = Column(Integer, default=1)
    title_en = Column(String(220), nullable=False)
    title_te = Column(String(220), nullable=False)
    original_english = Column(Text, nullable=False)
    telugu_simple = Column(Text, nullable=False)
    telugu_detailed = Column(Text, nullable=False)
    difficult_terms = Column(JSON, default=list)  # [{term_en, meaning_te, note_en, teacher_approved}]
    real_world_examples = Column(JSON, default=list)  # [{title_en, title_te, description_en, description_te}]
    step_by_step = Column(JSON, default=list)  # [{step, en, te}]
    worked_examples = Column(JSON, default=list)  # [{problem_en, problem_te, steps, answer}]
    formulas = Column(JSON, default=list)  # [{expression, name_en, name_te, variables, unit}]
    key_takeaways = Column(JSON, default=list)  # [{en, te}]
    check_questions = Column(JSON, default=list)  # [{question_en, question_te, answer_en, answer_te}]
    exam_notes = Column(JSON, default=dict)  # structured Exam Ready data
    audio_script_te = Column(Text, default="")
    approval_status = Column(String(30), default="draft")  # draft | pending_review | approved | rejected
    content_source = Column(String(30), default="DEMO")  # DEMO | LOCAL | LIVE AI
    is_demo = Column(Boolean, default=False)
    created_at = Column(DateTime, default=utcnow)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)

    chapter = relationship("Chapter", back_populates="lessons")
    bookmarks = relationship("Bookmark", back_populates="lesson", cascade="all, delete-orphan")


class GlossaryTerm(Base):
    __tablename__ = "glossary_terms"

    id = Column(Integer, primary_key=True, index=True)
    subject_id = Column(Integer, ForeignKey("subjects.id", ondelete="CASCADE"), nullable=False)
    term_en = Column(String(160), nullable=False, index=True)
    explanation_te = Column(Text, nullable=False)
    definition_en = Column(Text, default="")
    formula = Column(String(120), default="")
    unit = Column(String(60), default="")
    status = Column(String(30), default="pending_review")  # draft | pending_review | approved | rejected
    is_demo = Column(Boolean, default=False)
    approved_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)

    subject = relationship("Subject", back_populates="glossary_terms")


class Quiz(Base):
    __tablename__ = "quizzes"

    id = Column(Integer, primary_key=True, index=True)
    chapter_id = Column(Integer, ForeignKey("chapters.id", ondelete="CASCADE"), nullable=False)
    lesson_id = Column(Integer, ForeignKey("lessons.id", ondelete="SET NULL"), nullable=True)
    title = Column(String(200), nullable=False)
    mode = Column(String(30), default="exam")  # check | exam
    is_demo = Column(Boolean, default=False)
    created_at = Column(DateTime, default=utcnow)

    chapter = relationship("Chapter", back_populates="quizzes")
    questions = relationship("Question", back_populates="quiz", cascade="all, delete-orphan")


class Question(Base):
    __tablename__ = "questions"

    id = Column(Integer, primary_key=True, index=True)
    quiz_id = Column(Integer, ForeignKey("quizzes.id", ondelete="CASCADE"), nullable=False)
    question_type = Column(String(20), nullable=False, default="mcq")  # mcq | true_false | short_answer
    prompt_en = Column(Text, nullable=False)
    prompt_te = Column(Text, default="")
    options = Column(JSON, default=list)  # list of strings for mcq / true_false
    correct_answer = Column(Text, nullable=False)
    explanation_en = Column(Text, default="")
    explanation_te = Column(Text, default="")
    concept_tag = Column(String(120), default="general")
    misconception_note_te = Column(Text, default="")
    misconception_example = Column(Text, default="")
    follow_up_question = Column(JSON, default=dict)  # {prompt_en, prompt_te, options, correct_answer, explanation_te}
    difficulty = Column(String(20), default="medium")

    quiz = relationship("Quiz", back_populates="questions")


class QuizAttempt(Base):
    __tablename__ = "quiz_attempts"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    quiz_id = Column(Integer, ForeignKey("quizzes.id", ondelete="CASCADE"), nullable=False)
    client_submission_id = Column(String(100), unique=True, nullable=True)  # prevents duplicate offline sync
    score = Column(Float, nullable=False)
    total_questions = Column(Integer, nullable=False)
    correct_count = Column(Integer, nullable=False)
    time_spent_seconds = Column(Integer, default=0)
    answers_json = Column(JSON, default=list)
    weak_concepts = Column(JSON, default=list)
    created_at = Column(DateTime, default=utcnow)

    user = relationship("User", back_populates="quiz_attempts")


class StudentProgress(Base):
    __tablename__ = "student_progress"
    __table_args__ = (UniqueConstraint("user_id", "lesson_id", name="uq_user_lesson_progress"),)

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    chapter_id = Column(Integer, ForeignKey("chapters.id", ondelete="CASCADE"), nullable=False)
    lesson_id = Column(Integer, ForeignKey("lessons.id", ondelete="CASCADE"), nullable=False)
    status = Column(String(30), default="in_progress")  # not_started | in_progress | completed
    completion_percent = Column(Float, default=0.0)
    time_spent_seconds = Column(Integer, default=0)
    last_mode = Column(String(20), default="learn")  # learn | exam
    last_opened_at = Column(DateTime, default=utcnow)
    completed_at = Column(DateTime, nullable=True)

    user = relationship("User", back_populates="progress_records")


class Bookmark(Base):
    __tablename__ = "bookmarks"
    __table_args__ = (UniqueConstraint("user_id", "lesson_id", name="uq_user_lesson_bookmark"),)

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    lesson_id = Column(Integer, ForeignKey("lessons.id", ondelete="CASCADE"), nullable=False)
    created_at = Column(DateTime, default=utcnow)

    user = relationship("User", back_populates="bookmarks")
    lesson = relationship("Lesson", back_populates="bookmarks")


class TeacherReview(Base):
    __tablename__ = "teacher_reviews"

    id = Column(Integer, primary_key=True, index=True)
    reviewer_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    target_type = Column(String(30), nullable=False)  # lesson | document | glossary | tutor_question
    target_id = Column(Integer, nullable=False)
    status = Column(String(30), nullable=False)  # draft | pending_review | approved | rejected
    notes = Column(Text, default="")
    created_at = Column(DateTime, default=utcnow)


class TutorConversation(Base):
    __tablename__ = "tutor_conversations"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    chapter_id = Column(Integer, ForeignKey("chapters.id", ondelete="SET NULL"), nullable=True)
    document_id = Column(Integer, ForeignKey("documents.id", ondelete="SET NULL"), nullable=True)
    question = Column(Text, nullable=False)
    answer_en = Column(Text, nullable=False)
    answer_te = Column(Text, nullable=False)
    technical_terms = Column(JSON, default=list)
    citations = Column(JSON, default=list)  # [{document_id, document_title, page_number, paragraph_index, snippet, score}]
    evidence_status = Column(String(30), default="supported")  # supported | partial | not_found
    confidence_score = Column(Float, default=0.0)
    flagged_for_teacher = Column(Boolean, default=False)
    teacher_resolution = Column(Text, default="")
    resolved_by_teacher = Column(Boolean, default=False)
    ai_mode = Column(String(20), default="DEMO")
    created_at = Column(DateTime, default=utcnow)


class DownloadedLessonMetadata(Base):
    __tablename__ = "downloaded_lesson_metadata"
    __table_args__ = (UniqueConstraint("user_id", "lesson_id", name="uq_user_download_lesson"),)

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    lesson_id = Column(Integer, ForeignKey("lessons.id", ondelete="CASCADE"), nullable=False)
    chapter_id = Column(Integer, ForeignKey("chapters.id", ondelete="CASCADE"), nullable=False)
    pack_size_kb = Column(Integer, default=0)
    downloaded_at = Column(DateTime, default=utcnow)
