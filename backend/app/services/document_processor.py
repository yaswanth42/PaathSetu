"""PDF validation, PyMuPDF text extraction, optional Tesseract OCR fallback, and chunk indexing."""
from __future__ import annotations

import logging
import re
import shutil
from pathlib import Path
from typing import List, Tuple

import fitz  # PyMuPDF
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.models import ContentChunk, Document, DocumentPage
from app.rag.embeddings import EmbeddingProvider

logger = logging.getLogger(__name__)


def is_tesseract_available() -> bool:
    settings = get_settings()
    if settings.TESSERACT_CMD and Path(settings.TESSERACT_CMD).exists():
        return True
    return shutil.which("tesseract") is not None


def _try_ocr_page(page: fitz.Page) -> Tuple[str, str]:
    """Attempt OCR on a scanned PDF page using Tesseract if installed."""
    if not is_tesseract_available():
        return "", "Scanned page detected, but Tesseract OCR is not installed in this environment."
    try:
        import subprocess
        import tempfile

        settings = get_settings()
        tess_cmd = settings.TESSERACT_CMD or "tesseract"
        pix = page.get_pixmap(dpi=200)
        with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tmp:
            tmp_path = Path(tmp.name)
            pix.save(str(tmp_path))
        try:
            proc = subprocess.run(
                [tess_cmd, str(tmp_path), "stdout", "-l", settings.OCR_LANGUAGES],
                capture_output=True,
                text=True,
                timeout=30,
            )
            if proc.returncode == 0 and proc.stdout.strip():
                return proc.stdout.strip(), ""
            return "", f"OCR returned empty text or error: {proc.stderr.strip()[:160]}"
        finally:
            tmp_path.unlink(missing_ok=True)
    except Exception as exc:
        logger.warning("OCR failed: %s", exc)
        return "", f"OCR failed gracefully: {exc}"


def split_into_chunks(text: str, max_chars: int = 650) -> List[str]:
    """Split a page into clean paragraph-aligned retrieval chunks preserving formulas."""
    raw_paragraphs = [p.strip() for p in re.split(r"\n\s*\n", text) if p.strip()]
    chunks: List[str] = []
    for para in raw_paragraphs:
        normalized = re.sub(r"[ \t]+", " ", para).strip()
        if len(normalized) <= max_chars:
            if len(normalized) >= 15:
                chunks.append(normalized)
        else:
            sentences = re.split(r"(?<=[.!?])\s+", normalized)
            buf = ""
            for s in sentences:
                if len(buf) + len(s) + 1 <= max_chars:
                    buf = (buf + " " + s).strip()
                else:
                    if len(buf) >= 15:
                        chunks.append(buf)
                    buf = s
            if len(buf) >= 15:
                chunks.append(buf)
    return chunks


def process_pdf_document(db: Session, document: Document) -> Document:
    """Extract text page-by-page from PDF, fall back to OCR if needed, and build vector chunks."""
    embedder = EmbeddingProvider()
    file_path = Path(document.file_path)

    if not file_path.exists():
        document.processing_status = "failed"
        document.error_message = "Uploaded PDF file not found on disk."
        db.commit()
        return document

    document.processing_status = "processing"
    document.error_message = ""
    db.commit()

    try:
        pdf = fitz.open(str(file_path))
    except Exception as exc:
        document.processing_status = "failed"
        document.error_message = f"Invalid or corrupted PDF file: {exc}"
        db.commit()
        return document

    try:
        if pdf.page_count == 0:
            document.processing_status = "failed"
            document.error_message = "The uploaded PDF contains zero pages."
            db.commit()
            return document

        # Clear any previous extraction artifacts for idempotent reprocessing
        db.query(DocumentPage).filter(DocumentPage.document_id == document.id).delete()
        db.query(ContentChunk).filter(ContentChunk.document_id == document.id).delete()
        db.flush()

        document.page_count = pdf.page_count
        total_words = 0
        ocr_used = False
        warnings: List[str] = []

        for idx in range(pdf.page_count):
            page_num = idx + 1
            page = pdf[idx]
            text = (page.get_text("text") or "").strip()
            method = "pymupdf"
            warning = ""

            if len(text) < 25:
                ocr_text, ocr_warn = _try_ocr_page(page)
                if ocr_text:
                    text = ocr_text
                    method = "ocr"
                    ocr_used = True
                else:
                    method = "empty"
                    warning = ocr_warn or "No selectable text found on this page."
                    warnings.append(f"Page {page_num}: {warning}")

            words = len(text.split()) if text else 0
            total_words += words

            db.add(
                DocumentPage(
                    document_id=document.id,
                    page_number=page_num,
                    extracted_text=text,
                    extraction_method=method,
                    word_count=words,
                    warning=warning,
                )
            )

            if text:
                chunks = split_into_chunks(text)
                for p_idx, chunk_text in enumerate(chunks, start=1):
                    vec = embedder.embed_text(chunk_text)
                    db.add(
                        ContentChunk(
                            document_id=document.id,
                            chapter_id=document.chapter_id,
                            page_number=page_num,
                            paragraph_index=p_idx,
                            text=chunk_text,
                            embedding_json=vec,
                            embedding_provider=embedder.provider_name,
                        )
                    )

        document.ocr_used = ocr_used
        if total_words == 0:
            document.processing_status = "failed"
            document.error_message = (
                "No readable text could be extracted from this PDF. "
                "If it is a scanned document, install Tesseract OCR (eng+tel) and re-upload. "
                + (" | ".join(warnings[:3]))
            )
        elif warnings:
            document.processing_status = "partial"
            document.error_message = " | ".join(warnings[:3])
        else:
            document.processing_status = "ready"

        db.commit()
        db.refresh(document)
        return document
    except Exception as exc:
        logger.exception("Failed processing PDF document %s", document.id)
        document.processing_status = "failed"
        document.error_message = f"Extraction error: {exc}"
        db.commit()
        return document
    finally:
        pdf.close()
