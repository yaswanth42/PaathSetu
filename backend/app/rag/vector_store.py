"""Source-grounded RAG retriever with heading preservation, phrase boosting, OOS guard, and citation verification."""
from __future__ import annotations

import math
from collections import Counter
from typing import Any, Dict, List, Optional

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.models import ContentChunk, Document
from app.rag.embeddings import (
    EmbeddingProvider,
    detect_out_of_syllabus_terms,
    expand_bilingual_query,
    matched_stem_phrases,
    tokenize,
)


def _extract_heading(chunk_text: str) -> str:
    lines = [ln.strip() for ln in chunk_text.splitlines() if ln.strip()]
    if len(lines) >= 2 and len(lines[0]) <= 95 and not lines[0].endswith("."):
        return lines[0]
    return ""


class RagRetriever:
    """Retrieves top-k textbook chunks strictly from selected chapter/document with citation verification."""

    def __init__(self) -> None:
        self.settings = get_settings()
        self.embedder = EmbeddingProvider()

    def retrieve(
        self,
        db: Session,
        question: str,
        chapter_id: Optional[int] = None,
        document_id: Optional[int] = None,
        top_k: Optional[int] = None,
    ) -> List[Dict[str, Any]]:
        k = top_k or self.settings.RAG_TOP_K

        query = db.query(ContentChunk, Document).join(Document, ContentChunk.document_id == Document.id)
        if document_id is not None:
            query = query.filter(ContentChunk.document_id == document_id)
        elif chapter_id is not None:
            query = query.filter(ContentChunk.chapter_id == chapter_id)

        rows = query.all()
        if not rows:
            return []

        num_docs = len(rows)
        df: Counter[str] = Counter()
        chunk_tokens: List[List[str]] = []
        chunk_lower: List[str] = []
        for chunk, _doc in rows:
            toks = tokenize(chunk.text)
            chunk_tokens.append(toks)
            chunk_lower.append(chunk.text.lower())
            for tok in set(toks):
                df[tok] += 1

        def tfidf(tokens: List[str]) -> Dict[str, float]:
            counts = Counter(tokens)
            vec: Dict[str, float] = {}
            for tok, cnt in counts.items():
                idf = math.log((num_docs + 1.0) / (df.get(tok, 0) + 1.0)) + 1.0
                tf = 1.0 + math.log(cnt) if cnt > 1 else 1.0
                vec[tok] = tf * idf
            return vec

        expanded_q = expand_bilingual_query(question)
        q_tokens = tokenize(expanded_q)
        if not q_tokens:
            return []
        q_vec = tfidf(q_tokens)
        q_set = set(q_tokens)
        q_phrases = matched_stem_phrases(question)
        oos_hits = detect_out_of_syllabus_terms(question)

        if oos_hits:
            chapter_contains_oos = any(term in body for term in oos_hits for body in chunk_lower)
            if not chapter_contains_oos:
                return []

        scored: List[Dict[str, Any]] = []
        for (chunk, doc), toks, body_low in zip(rows, chunk_tokens, chunk_lower):
            d_vec = tfidf(toks)
            cos = self.embedder.similarity(q_vec, d_vec)
            matched_tokens = q_set.intersection(toks)
            overlap_ratio = len(matched_tokens) / max(1, len(q_set))

            phrase_hits = [ph for ph in q_phrases if ph in body_low]
            phrase_boost = min(0.28, 0.16 * len(phrase_hits))
            heading = _extract_heading(chunk.text)
            heading_boost = 0.08 if (heading and any(t in heading.lower() for t in q_set)) else 0.0

            score = round(min(1.0, 0.62 * cos + 0.24 * overlap_ratio + phrase_boost + heading_boost), 4)
            if score > 0.0:
                verified = bool(phrase_hits or len(matched_tokens) >= 2 or (len(q_set) == 1 and len(matched_tokens) == 1))
                snippet = chunk.text.strip()
                if len(snippet) > 420:
                    snippet = snippet[:417] + "..."
                scored.append(
                    {
                        "chunk_id": chunk.id,
                        "document_id": doc.id,
                        "document_title": doc.title,
                        "page_number": chunk.page_number,
                        "paragraph_index": chunk.paragraph_index,
                        "heading": heading,
                        "text": chunk.text,
                        "snippet": snippet,
                        "score": score,
                        "verified": verified,
                        "matched_terms": sorted(matched_tokens)[:8],
                    }
                )

        scored.sort(key=lambda x: x["score"], reverse=True)
        return scored[:k]

    def classify_evidence(self, passages: List[Dict[str, Any]]) -> tuple[str, float]:
        if not passages:
            return "not_found", 0.0
        top = passages[0]
        best = float(top["score"])
        if best < self.settings.RAG_MIN_SCORE or not top.get("verified", True):
            return "not_found", best
        if best < self.settings.RAG_PARTIAL_SCORE:
            return "partial", best
        return "supported", best
