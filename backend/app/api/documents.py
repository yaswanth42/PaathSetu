"""PDF upload, validation, page extraction, and document browsing routes."""
from __future__ import annotations

import re
import uuid
from pathlib import Path
from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.ai.llm_provider import LLMProvider
from app.api.deps import get_optional_user
from app.core.config import get_settings
from app.database.session import get_db
from app.models.models import Chapter, Document, DocumentPage, User
from app.schemas.schemas import DocumentDetailOut, DocumentOut, DocumentPageOut
from app.services.document_processor import process_pdf_document

router = APIRouter(prefix="/api/documents", tags=["documents"])


def _safe_filename(raw: str) -> str:
    base = Path(raw).name
    return re.sub(r"[^a-zA-Z0-9._-]+", "_", base)[:120] or "document.pdf"


@router.post("/upload", response_model=DocumentDetailOut, status_code=status.HTTP_201_CREATED)
async def upload_document(
    file: UploadFile = File(...),
    title: str = Form(default=""),
    chapter_id: Optional[int] = Form(default=None),
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_optional_user),
):
    settings = get_settings()
    filename = _safe_filename(file.filename or "upload.pdf")
    if not filename.lower().endswith(".pdf"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only PDF files (.pdf) are supported.",
        )

    content = await file.read()
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    if len(content) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The uploaded PDF file is empty (0 bytes).",
        )
    if len(content) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum allowed size of {settings.MAX_UPLOAD_SIZE_MB} MB.",
        )
    if not content.startswith(b"%PDF"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File header is invalid. Please upload a genuine PDF document.",
        )

    if chapter_id is not None:
        chapter = db.query(Chapter).filter(Chapter.id == chapter_id).first()
        if not chapter:
            raise HTTPException(status_code=404, detail="Target chapter not found.")
    else:
        chapter = db.query(Chapter).order_by(Chapter.id).first()
        chapter_id = chapter.id if chapter else None

    unique_name = f"{uuid.uuid4().hex[:12]}_{filename}"
    saved_path = Path(settings.UPLOAD_DIR) / unique_name
    saved_path.write_bytes(content)

    llm = LLMProvider()
    doc = Document(
        chapter_id=chapter_id,
        uploaded_by=current_user.id if current_user is not None else None,
        title=(title.strip() or Path(filename).stem.replace("_", " ").title())[:200],
        filename=filename,
        file_path=str(saved_path),
        file_size_bytes=len(content),
        processing_status="pending",
        is_demo=False,
        approval_status="approved",
        ai_mode=llm.mode,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    process_pdf_document(db, doc)
    pages = (
        db.query(DocumentPage)
        .filter(DocumentPage.document_id == doc.id)
        .order_by(DocumentPage.page_number)
        .all()
    )
    return DocumentDetailOut(
        **DocumentOut.model_validate(doc).model_dump(),
        pages=[DocumentPageOut.model_validate(p) for p in pages],
    )


@router.get("", response_model=List[DocumentOut])
def list_documents(
    chapter_id: Optional[int] = None,
    db: Session = Depends(get_db),
    _user: User | None = Depends(get_optional_user),
):
    q = db.query(Document)
    if chapter_id is not None:
        q = q.filter(Document.chapter_id == chapter_id)
    docs = q.order_by(Document.created_at.desc()).all()
    return [DocumentOut.model_validate(d) for d in docs]


@router.get("/{document_id}", response_model=DocumentDetailOut)
def get_document(
    document_id: int,
    db: Session = Depends(get_db),
    _user: User | None = Depends(get_optional_user),
):
    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")
    pages = (
        db.query(DocumentPage)
        .filter(DocumentPage.document_id == doc.id)
        .order_by(DocumentPage.page_number)
        .all()
    )
    return DocumentDetailOut(
        **DocumentOut.model_validate(doc).model_dump(),
        pages=[DocumentPageOut.model_validate(p) for p in pages],
    )


@router.get("/{document_id}/pages/{page_number}", response_model=DocumentPageOut)
def get_document_page(
    document_id: int,
    page_number: int,
    db: Session = Depends(get_db),
    _user: User | None = Depends(get_optional_user),
):
    page = (
        db.query(DocumentPage)
        .filter(DocumentPage.document_id == document_id, DocumentPage.page_number == page_number)
        .first()
    )
    if not page:
        raise HTTPException(status_code=404, detail="Document page not found.")
    return DocumentPageOut.model_validate(page)
