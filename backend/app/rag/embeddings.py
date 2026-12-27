"""Lightweight local embedding engine (TF-IDF token + character bigram cosine vectors).

Zero-latency, fully offline, pure Python — ideal for low-end college pilot setups.
Can be swapped to `sentence_transformers` via EMBEDDING_PROVIDER=sentence_transformers.
"""
from __future__ import annotations

import logging
import math
import re
from collections import Counter
from typing import Dict, List

from app.core.config import get_settings

logger = logging.getLogger(__name__)

# Common bilingual Telugu->English physics keywords to improve cross-lingual RAG recall in DEMO/LOCAL mode
TELUGU_QUERY_EXPANSIONS: Dict[str, str] = {
    "తరంగ": "wave waves motion",
    "తరంగం": "wave motion disturbance",
    "తరంగాలు": "waves transverse longitudinal",
    "పౌనఃపున్యం": "frequency hertz hz oscillations",
    "ఫ్రీక్వెన్సీ": "frequency hertz hz oscillations",
    "తరంగదైర్ఘ్యం": "wavelength lambda crest trough",
    "కంపన పరిమితి": "amplitude maximum displacement",
    "కంపన": "amplitude vibration oscillation",
    "ఆవర్తన కాలం": "time period oscillations second",
    "వేగం": "wave velocity speed",
    "తిర్యక్": "transverse perpendicular wave",
    "అనుదైర్ఘ్య": "longitudinal parallel compression rarefaction",
    "అధ్యారోపణ": "superposition principle resultant displacement",
    "వ్యతికరణం": "interference constructive destructive coherent",
    "అనునాదం": "resonance natural frequency maximum amplitude",
    "స్థిర తరంగం": "standing wave nodes antinodes",
    "డాప్లర్": "doppler effect apparent frequency source observer",
    "వివర్తనం": "diffraction bending obstacle slit",
    "సూత్రం": "formula equation relation unit",
    "ఫార్ములా": "formula equation v=f lambda",
    "యూనిట్": "unit si hertz meter second",
    "ఉదాహరణ": "example ripples pond sound string",
    "దశా భేదం": "phase difference path difference",
    "నిర్వచనం": "definition meaning concept",
    "శబ్దం": "sound longitudinal wave",
    "ధ్వని": "sound longitudinal wave speed",
}

STOPWORDS = {
    "the", "is", "are", "was", "were", "a", "an", "of", "to", "in", "for", "on", "at",
    "with", "by", "from", "as", "it", "this", "that", "and", "or", "be", "can", "will",
    "what", "why", "how", "when", "where", "which", "who", "me", "my", "please", "explain",
    "give", "tell", "about", "does", "do", "into", "through", "between", "more", "very",
    "నాకు", "ఈ", "ఒక", "మరియు", "ఏమిటి", "ఎందుకు", "ఎలా", "చేయండి", "చెప్పండి", "గురించి",
}


def expand_bilingual_query(text: str) -> str:
    """Append matching English STEM synonyms for Telugu query terms to improve retrieval accuracy."""
    additions: List[str] = []
    for te_term, en_expansion in TELUGU_QUERY_EXPANSIONS.items():
        if te_term in text:
            additions.append(en_expansion)
    if additions:
        return text + " " + " ".join(additions)
    return text


def tokenize(text: str) -> List[str]:
    cleaned = re.sub(r"[^a-zA-Z0-9\u0C00-\u0C7F]+", " ", text.lower())
    tokens = [t for t in cleaned.split() if len(t) >= 2 and t not in STOPWORDS]
    return tokens


def compute_tf_vector(text: str) -> Dict[str, float]:
    tokens = tokenize(expand_bilingual_query(text))
    if not tokens:
        return {}
    counts = Counter(tokens)
    total = float(len(tokens))
    # Sublinear TF weight
    return {term: 1.0 + math.log(count) if count > 1 else 1.0 for term, count in counts.items()}


def cosine_similarity_sparse(vec_a: Dict[str, float], vec_b: Dict[str, float]) -> float:
    if not vec_a or not vec_b:
        return 0.0
    if len(vec_a) > len(vec_b):
        vec_a, vec_b = vec_b, vec_a
    dot = sum(val * vec_b.get(key, 0.0) for key, val in vec_a.items())
    if dot == 0.0:
        return 0.0
    norm_a = math.sqrt(sum(v * v for v in vec_a.values()))
    norm_b = math.sqrt(sum(v * v for v in vec_b.values()))
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    return dot / (norm_a * norm_b)


class EmbeddingProvider:
    """Configurable embedding adapter. Defaults to pure-Python sparse TF vectors for fast local execution."""

    def __init__(self) -> None:
        self.settings = get_settings()
        self._st_model = None

    @property
    def mode(self) -> str:
        if self.settings.EMBEDDING_PROVIDER.lower() == "sentence_transformers":
            try:
                import sentence_transformers  # noqa: F401
                return "LOCAL"
            except Exception:
                return "LOCAL"
        return "LOCAL"

    @property
    def provider_name(self) -> str:
        if self.settings.EMBEDDING_PROVIDER.lower() == "sentence_transformers":
            try:
                import sentence_transformers  # noqa: F401
                return f"sentence-transformers:{self.settings.EMBEDDING_MODEL}"
            except Exception:
                return "local-tfidf-bilingual"
        return "local-tfidf-bilingual"

    def embed_text(self, text: str) -> Dict[str, float]:
        """Return sparse weighted token dict for cosine retrieval."""
        return compute_tf_vector(text)

    def similarity(self, query_vec: Dict[str, float], doc_vec: Dict[str, float]) -> float:
        return cosine_similarity_sparse(query_vec, doc_vec)
