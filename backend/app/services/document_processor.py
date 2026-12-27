"""PDF validation, PyMuPDF text extraction, optional Tesseract OCR fallback, and document-aware chunking."""
from __future__ import annotations

import logging
import re
import shutil
from pathlib import Path
from typing import List, Tuple

import pymupdf
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.models import ContentChunk, Document, DocumentPage
from app.rag.embeddings import EmbeddingProvider

logger = logging.getLogger(__name__)

MAX_PDF_PAGES = 120
HEADING_PATTERN = re.compile(
    r"^(?:(?:unit|chapter|section)\s+\d+|\d+\.\d+(?:\.\d+)?\s+[A-Z]|#{1,4}\s+.+|[A-Z][A-Za-z0-9 &,\-/:()]{3,68}:?$)"
)


def is_tesseract_available() -> bool:
    settings = get_settings()
    if settings.TESSERACT_CMD and Path(settings.TESSERACT_CMD).exists():
        return True
    return shutil.which("tesseract") is not None


def _try_ocr_page(page: pymupdf.Page) -> Tuple[str, str]:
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


def _looks_like_heading(line: str) -> bool:
    stripped = line.strip()
    if not stripped or len(stripped) > 95 or stripped.endswith("."):
        return False
    if re.match(r"^\d+\.\d+(?:\.\d+)?\s+", stripped):
        return True
    if re.match(r"^(?:unit|chapter|section)\s+\d+", stripped, re.IGNORECASE):
        return True
    if stripped.endswith(":") and len(stripped.split()) <= 8:
        return True
    return bool(HEADING_PATTERN.match(stripped) and len(stripped.split()) <= 10 and "=" not in stripped)


def _flush_sentence_group(sentences: List[str], heading: str, max_chars: int, out: List[str]) -> None:
    buf = ""
    prefix = f"{heading}\n" if heading else ""
    for s in sentences:
        candidate = (buf + " " + s).strip() if buf else s
        if len(prefix) + len(candidate) <= max_chars:
            buf = candidate
        else:
            if len(buf) >= 15:
                out.append(f"{prefix}{buf}".strip())
            buf = s
    if len(buf) >= 15:
        out.append(f"{prefix}{buf}".strip())


def split_into_chunks(text: str, max_chars: int = 680) -> List[str]:
    """Document-aware chunking preserving section headings, formulas, and paragraph boundaries."""
    raw_lines = [ln.rstrip() for ln in text.splitlines()]
    blocks: List[List[str]] = []
    cur_block: List[str] = []
    for ln in raw_lines:
        s = ln.strip()
        if not s:
            if cur_block:
                blocks.append(cur_block)
                cur_block = []
            continue
        if re.match(r"^page\s+\d+\s*$", s, re.IGNORECASE):
            continue
        if "PaathaSetu DEMO CONTENT |" in s:
            continue
        # Start a fresh block whenever a numbered textbook heading appears mid-page
        if re.match(r"^\d+\.\d+(?:\.\d+)?\s+[A-Z]", s) and cur_block:
            blocks.append(cur_block)
            cur_block = [s]
        else:
            cur_block.append(s)
    if cur_block:
        blocks.append(cur_block)

    chunks: List[str] = []
    active_heading = ""

    for block in blocks:
        if len(block) >= 2 and _looks_like_heading(block[0]):
            active_heading = block[0].rstrip(":")
            body_text = " ".join(block[1:])
            para_heading = active_heading
        elif len(block) == 1 and _looks_like_heading(block[0]):
            active_heading = block[0].rstrip(":")
            continue
        else:
            body_text = " ".join(block)
            para_heading = active_heading

        if para_heading and body_text.lower().startswith(para_heading.lower()):
            para_heading = ""

        normalized = re.sub(r"[ \t]+", " ", body_text).strip()
        if len(normalized) < 15:
            continue

        full_candidate = f"{para_heading}\n{normalized}".strip() if para_heading else normalized
        if len(full_candidate) <= max_chars:
            chunks.append(full_candidate)
        else:
            sentences = re.split(r"(?<=[.!?])\s+(?=[A-Z0-9\(])", normalized)
            _flush_sentence_group(sentences, para_heading, max_chars, chunks)

    return [c for c in chunks if len(c.strip()) >= 18]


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
        pdf = pymupdf.open(str(file_path))
    except Exception as exc:
        document.processing_status = "failed"
        document.error_message = f"Invalid or corrupted PDF file: {str(exc)[:220]}"
        db.commit()
        return document

    try:
        if pdf.page_count == 0:
            document.processing_status = "failed"
            document.error_message = "The uploaded PDF contains zero pages."
            db.commit()
            return document

        if pdf.page_count > MAX_PDF_PAGES:
            document.processing_status = "failed"
            document.error_message = (
                f"PDF has {pdf.page_count} pages, exceeding the pilot limit of {MAX_PDF_PAGES} pages. "
                "Please upload a single chapter PDF."
            )
            db.commit()
            return document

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
            )[:600]
        elif warnings:
            document.processing_status = "partial"
            document.error_message = " | ".join(warnings[:3])[:600]
        else:
            document.processing_status = "ready"

        db.commit()
        db.refresh(document)
        return document
    except Exception as exc:
        logger.exception("Failed processing PDF document %s", document.id)
        document.processing_status = "failed"
        document.error_message = f"Extraction error: {str(exc)[:220]}"
        db.commit()
        return document
    finally:
        pdf.close()
