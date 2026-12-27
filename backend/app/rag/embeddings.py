"""Lightweight local embedding engine (bilingual TF-IDF + STEM phrase awareness)."""
from __future__ import annotations

import logging
import math
import re
from collections import Counter
from typing import Dict, List

from app.core.config import get_settings

logger = logging.getLogger(__name__)

TELUGU_QUERY_EXPANSIONS: Dict[str, str] = {
    "తరంగ చలనం": "wave motion propagation disturbance energy matter",
    "తరంగం": "wave motion disturbance",
    "తరంగాలు": "waves transverse longitudinal mechanical electromagnetic",
    "తరంగ": "wave waves motion",
    "పౌనఃపున్యం": "frequency hertz hz oscillations cycles second",
    "ఫ్రీక్వెన్సీ": "frequency hertz hz oscillations",
    "తరంగదైర్ఘ్యం": "wavelength lambda crest trough distance",
    "కంపన పరిమితి": "amplitude maximum displacement energy",
    "కంపన": "amplitude vibration oscillation",
    "ఆవర్తన కాలం": "time period oscillations second reciprocal",
    "తరంగ వేగం": "wave velocity speed lambda frequency",
    "వేగం": "velocity speed",
    "తిర్యక్": "transverse perpendicular crest trough string",
    "అనుదైర్ఘ్య": "longitudinal parallel compression rarefaction sound",
    "యాంత్రిక": "mechanical medium solid liquid gas sound water",
    "విద్యుదయస్కాంత": "electromagnetic light vacuum speed",
    "కాంతి": "light electromagnetic vacuum",
    "శూన్యం": "vacuum space electromagnetic",
    "యానకం": "medium material solid liquid gas",
    "శక్తి": "energy momentum transport matter",
    "పదార్థం": "matter transport medium",
    "శృంగాలు": "crests highest points transverse",
    "ద్రోణులు": "troughs lowest points transverse",
    "సంపీడనాలు": "compressions high pressure longitudinal",
    "విరళీకరణాలు": "rarefactions low pressure longitudinal",
    "అధ్యారోపణ": "superposition principle resultant displacement vector sum",
    "వ్యతికరణం": "interference constructive destructive coherent path difference",
    "నిర్మాణాత్మక": "constructive interference crests path difference",
    "వినాశకర": "destructive interference crest trough",
    "అనునాదం": "resonance natural frequency driving force maximum amplitude",
    "స్థిర తరంగం": "standing stationary wave nodes antinodes opposite",
    "స్థిర తరంగాలు": "standing stationary waves nodes antinodes",
    "నిస్పందన": "nodes zero displacement standing wave",
    "ప్రస్పందన": "antinodes maximum displacement standing wave",
    "డాప్లర్": "doppler effect apparent frequency source observer siren ambulance",
    "అంబులెన్స్": "ambulance siren doppler effect pitch",
    "సూత్రం": "formula equation relation unit",
    "ఫార్ములా": "formula equation lambda",
    "యూనిట్": "unit si hertz meter second",
    "తేడా": "difference compare distinguish between",
    "వ్యత్యాసం": "difference compare distinguish between",
    "ఉదాహరణ": "example ripples pond sound string ambulance",
    "దశా భేదం": "phase difference path difference radian",
    "పథ భేదం": "path difference phase difference",
    "నిర్వచనం": "definition meaning concept",
    "శబ్దం": "sound longitudinal wave air",
    "ధ్వని": "sound longitudinal wave air speed",
    "చెరువు": "pond ripples water wave",
    "రాయి": "stone ripples pond water wave",
    "న్యూటన్": "newton second law force mass acceleration",
}

STEM_PHRASES: List[str] = [
    "wave motion",
    "mechanical wave",
    "electromagnetic wave",
    "transverse wave",
    "longitudinal wave",
    "time period",
    "wave velocity",
    "phase difference",
    "path difference",
    "principle of superposition",
    "constructive interference",
    "destructive interference",
    "standing wave",
    "stationary wave",
    "doppler effect",
    "apparent frequency",
    "natural frequency",
    "newton's second law",
    "speed of light",
    "si unit",
]

OUT_OF_SYLLABUS_HINTS: List[str] = [
    "quantum tunneling", "semiconductor", "feudal", "taxation", "medieval", "photosynthesis",
    "mitosis", "dna", "rna", "blockchain", "cryptocurrency", "sql", "database", "compiler",
    "thermodynamics", "entropy", "carnot", "relativity", "schrodinger", "stock market",
    "recipe", "politics", "economy", "organic chemistry", "benzene", "eigenvalue",
    "matrix determinant", "operating system", "deadlock", "machine learning", "neural network",
    "clausius", "black hole", "photoelectric", "refraction index", "snell's law",
    "పత్రహరితం", "కిరణజన్య", "క్వాంటం", "సెమీకండక్టర్",
]

STOPWORDS = {
    "the", "is", "are", "was", "were", "a", "an", "of", "to", "in", "for", "on", "at",
    "with", "by", "from", "as", "it", "this", "that", "and", "or", "be", "can", "will",
    "what", "why", "how", "when", "where", "which", "who", "me", "my", "please", "explain",
    "give", "tell", "about", "does", "do", "into", "through", "between", "more", "very",
    "its", "their", "them", "they", "has", "have", "had", "calculate", "find", "define",
    "describe", "state", "write", "concept", "simply", "short", "brief",
    "నాకు", "ఈ", "ఒక", "మరియు", "ఏమిటి", "ఎందుకు", "ఎలా", "చేయండి", "చెప్పండి", "గురించి",
    "వివరించండి", "సులభంగా", "తెలుగులో", "యొక్క", "అంటే", "ఏది", "ఎంత",
}


def expand_bilingual_query(text: str) -> str:
    additions: List[str] = []
    for te_term, en_expansion in TELUGU_QUERY_EXPANSIONS.items():
        if te_term in text:
            additions.append(en_expansion)
    lower = text.lower()
    if "λ" in text or "lambda" in lower:
        additions.append("wavelength lambda")
    if "f'" in text or "apparent" in lower:
        additions.append("doppler effect apparent frequency")
    if "v = f" in lower or "v=f" in lower:
        additions.append("wave velocity frequency wavelength")
    if "t = 1" in lower or "t=1" in lower:
        additions.append("time period frequency reciprocal")
    if "δφ" in text or "delta_phi" in lower:
        additions.append("phase difference path difference")
    if additions:
        return text + " " + " ".join(additions)
    return text


def detect_out_of_syllabus_terms(text: str) -> List[str]:
    lower = text.lower()
    return [term for term in OUT_OF_SYLLABUS_HINTS if term in lower]


def matched_stem_phrases(text: str) -> List[str]:
    lower = expand_bilingual_query(text).lower()
    return [phrase for phrase in STEM_PHRASES if phrase in lower]


def tokenize(text: str) -> List[str]:
    cleaned = re.sub(r"[^a-zA-Z0-9\u0C00-\u0C7F]+", " ", text.lower())
    return [t for t in cleaned.split() if len(t) >= 2 and t not in STOPWORDS]


def compute_tf_vector(text: str) -> Dict[str, float]:
    tokens = tokenize(expand_bilingual_query(text))
    if not tokens:
        return {}
    counts = Counter(tokens)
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

    @property
    def mode(self) -> str:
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
        return compute_tf_vector(text)

    def similarity(self, query_vec: Dict[str, float], doc_vec: Dict[str, float]) -> float:
        return cosine_similarity_sparse(query_vec, doc_vec)
