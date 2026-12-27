"""Source-grounded RAG retriever over SQLite-stored document chunks."""
from __future__ import annotations

import math
from collections import Counter
from typing import Any, Dict, List, Optional

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.models import ContentChunk, Document
from app.rag.embeddings import EmbeddingProvider, expand_bilingual_query, tokenize


class RagRetriever:
    """Retrieves top-k textbook chunks strictly from selected chapter/document with IDF weighting."""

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

        # Compute IDF across scoped corpus
        num_docs = len(rows)
        df: Counter[str] = Counter()
        chunk_tokens: List[List[str]] = []
        for chunk, _doc in rows:
            toks = tokenize(chunk.text)
            chunk_tokens.append(toks)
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

        scored: List[Dict[str, Any]] = []
        for (chunk, doc), toks in zip(rows, chunk_tokens):
            d_vec = tfidf(toks)
            cos = self.embedder.similarity(q_vec, d_vec)
            # Bonus for exact keyword overlap on technical nouns
            overlap_ratio = len(q_set.intersection(toks)) / max(1, len(q_set))
            score = round(0.7 * cos + 0.3 * overlap_ratio, 4)
            if score > 0.0:
                snippet = chunk.text.strip()
                if len(snippet) > 360:
                    snippet = snippet[:357] + "..."
                scored.append(
                    {
                        "chunk_id": chunk.id,
                        "document_id": doc.id,
                        "document_title": doc.title,
                        "page_number": chunk.page_number,
                        "paragraph_index": chunk.paragraph_index,
                        "text": chunk.text,
                        "snippet": snippet,
                        "score": score,
                    }
                )

        scored.sort(key=lambda x: x["score"], reverse=True)
        return scored[:k]

    def classify_evidence(self, passages: List[Dict[str, Any]]) -> tuple[str, float]:
        if not passages:
            return "not_found", 0.0
        best = float(passages[0]["score"])
        if best < self.settings.RAG_MIN_SCORE:
            return "not_found", best
        if best < self.settings.RAG_PARTIAL_SCORE:
            return "partial", best
        return "supported", best
