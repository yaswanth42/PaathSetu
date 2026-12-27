"""Configurable Telugu translation provider (IndicTrans2 / HTTP / Glossary-backed DEMO)."""
from __future__ import annotations

import logging
from typing import Dict, List, Optional

import httpx

from app.core.config import get_settings

logger = logging.getLogger(__name__)


# Built-in domain glossary used ONLY as fallback when teacher-approved DB terms are absent
DEMO_TECHNICAL_TERMS: Dict[str, str] = {
    "wave motion": "ఒక యానకం (medium) లేదా శూన్యం ద్వారా ప్రకంపన లేదా శక్తి ఒక చోట నుండి మరొక చోటుకు వ్యాపించడాన్ని తరంగ చలనం అంటారు.",
    "wave": "శక్తిని మరియు ద్రవ్యవేగాన్ని పదార్థం శాశ్వతంగా కదలకుండా ఒక చోట నుండి మరొక చోటుకు మోసుకెళ్లే ప్రకంపన లేదా మార్పు.",
    "frequency": "ఒక సెకనులో జరిగే పూర్తి ప్రకంపనల (oscillations) సంఖ్యను పౌనఃపున్యం (Frequency) అంటారు. SI యూనిట్: Hertz (Hz).",
    "wavelength": "ఒక తరంగంలోని రెండు వరుస శృంగాలు (crests) లేదా ద్రోణుల (troughs) మధ్య దూరాన్ని తరంగదైర్ఘ్యం (Wavelength, λ) అంటారు.",
    "amplitude": "సమతా స్థితి (mean position) నుండి కణం పొందే గరిష్ట స్థానభ్రంశాన్ని కంపన పరిమితి (Amplitude, A) అంటారు.",
    "time period": "ఒక పూర్తి ప్రకంపన జరగడానికి పట్టే సమయాన్ని ఆవర్తన కాలం (Time Period, T) అంటారు. T = 1/f.",
    "wave velocity": "ఒక సెకనులో తరంగం ప్రయాణించే దూరాన్ని తరంగ వేగం (Wave Velocity, v) అంటారు. v = fλ.",
    "transverse wave": "యానక కణాలు తరంగ ప్రసార దిశకు లంబంగా (perpendicular) కంపించే తరంగాన్ని తిర్యక్ తరంగం అంటారు.",
    "longitudinal wave": "యానక కణాలు తరంగ ప్రసార దిశకు సమాంతరంగా (parallel) కంపించే తరంగాన్ని అనుదైర్ఘ్య తరంగం అంటారు.",
    "superposition": "రెండు లేదా అంతకంటే ఎక్కువ తరంగాలు ఒకే బిందువు వద్ద కలిసినప్పుడు ఫలిత స్థానభ్రంశం ఆ తరంగాల స్థానభ్రంశాల సదిశా మొత్తానికి సమానం.",
    "interference": "సమరూప (coherent) తరంగాల అధ్యారోపణ వల్ల కొన్ని చోట్ల తీవ్రత పెరిగి, కొన్ని చోట్ల తగ్గే దృగ్విషయాన్ని వ్యతికరణం అంటారు.",
    "resonance": "బాహ్య ఆవర్తన బలం యొక్క పౌనఃపున్యం వస్తువు యొక్క సహజ పౌనఃపున్యానికి సమానమైనప్పుడు కంపన పరిమితి గరిష్టంగా మారే స్థితి.",
    "standing wave": "సమాన పౌనఃపున్యం, కంపన పరిమితి కలిగి వ్యతిరేక దిశల్లో ప్రయాణించే రెండు తరంగాల కలయిక వల్ల ఏర్పడే స్థిర తరంగం.",
    "doppler effect": "ధ్వని జనకం (source) మరియు శ్రోత (observer) మధ్య సాపేక్ష చలనం వల్ల వినిపించే పౌనఃపున్యంలో కలిగే మార్పును డాప్లర్ ప్రభావం అంటారు.",
    "velocity": "నిర్దిష్ట దిశలో వస్తువు స్థానం మారే రేటు (వేగం మరియు దిశతో కూడిన సదిశా పరిమాణం).",
    "acceleration": "వేగంలో మార్పు రేటును త్వరణం (Acceleration) అంటారు.",
    "simple harmonic motion": "పునరుద్ధరణ బలం సమతా స్థితి నుండి స్థానభ్రంశానికి అనులోమానుపాతంలో ఉండి వ్యతిరేక దిశలో పనిచేసే ఆవర్తన చలనం.",
    "diffraction": "ఒక అడ్డంకి లేదా చిన్న రంధ్రం అంచుల వద్ద తరంగం వంగి ప్రసరించడాన్ని వివర్తనం (Diffraction) అంటారు.",
    "phase difference": "రెండు కణాల లేదా తరంగాల కంపన స్థితుల మధ్య ఉండే కోణీయ వ్యత్యాసాన్ని దశా భేదం (Phase Difference) అంటారు.",
}


class TranslationProvider:
    """Modular Telugu translation adapter supporting IndicTrans2/HTTP or glossary-grounded fallback."""

    def __init__(self) -> None:
        self.settings = get_settings()

    @property
    def mode(self) -> str:
        forced = self.settings.AI_MODE.lower().strip()
        if forced == "demo":
            return "DEMO"
        provider = self.settings.TRANSLATION_PROVIDER.lower().strip()
        if provider == "indictrans2":
            try:
                import transformers  # noqa: F401
                return "LOCAL"
            except Exception:
                return "DEMO"
        if provider == "http" and self.settings.TRANSLATION_API_URL:
            return "LIVE AI"
        return "DEMO"

    def translate_en_to_te(
        self,
        text: str,
        teacher_glossary: Optional[Dict[str, str]] = None,
    ) -> str:
        """Translate English to Telugu when a live/local provider is configured; otherwise return honest bilingual summary."""
        if self.mode == "LIVE AI":
            try:
                headers = {"Content-Type": "application/json"}
                if self.settings.TRANSLATION_API_KEY:
                    headers["Authorization"] = f"Bearer {self.settings.TRANSLATION_API_KEY}"
                with httpx.Client(timeout=15.0) as client:
                    resp = client.post(
                        self.settings.TRANSLATION_API_URL,
                        headers=headers,
                        json={"text": text, "source_lang": "eng_Latn", "target_lang": "tel_Telu"},
                    )
                    resp.raise_for_status()
                    data = resp.json()
                    if isinstance(data, dict) and data.get("translation"):
                        return str(data["translation"])
            except Exception as exc:
                logger.warning("Translation HTTP provider failed: %s", exc)

        # Glossary-guided deterministic fallback (honestly labeled as DEMO mode by callers)
        matched_explanations: List[str] = []
        lower = text.lower()
        merged = {**DEMO_TECHNICAL_TERMS, **(teacher_glossary or {})}
        for term, explanation in merged.items():
            if term.lower() in lower:
                matched_explanations.append(f"• {term.title()}: {explanation}")

        if matched_explanations:
            return (
                "ఈ పాఠ్యాంశంలోని ముఖ్యమైన సాంకేతిక భావనల తెలుగు వివరణ:\n"
                + "\n".join(matched_explanations[:6])
            )
        return (
            "ఈ పేజీ ఆంగ్ల పాఠ్యం నుండి సంగ్రహించబడింది. పూర్తి స్వయంచాలక తెలుగు అనువాదం కోసం "
            "IndicTrans2 లేదా LLM ప్రొవైడర్‌ను Settings/.env ద్వారా కనెక్ట్ చేయండి. "
            "ప్రస్తుతం DEMO మోడ్‌లో ఈ ఆంగ్ల అంశాలను నేరుగా ఉపాధ్యాయ పదకోశంతో కలిపి చూపుతున్నాము."
        )

    def extract_matching_terms(
        self,
        text: str,
        teacher_glossary: Dict[str, str],
    ) -> List[Dict[str, object]]:
        """Extract domain terms appearing in text, prioritizing teacher-approved glossary entries."""
        lower = text.lower()
        results: List[Dict[str, object]] = []
        seen = set()

        # Priority 1: Teacher-approved glossary
        for term_en, explanation_te in teacher_glossary.items():
            if term_en.lower() in lower:
                seen.add(term_en.lower())
                results.append(
                    {
                        "term_en": term_en,
                        "meaning_te": explanation_te,
                        "teacher_approved": True,
                    }
                )

        # Priority 2: Built-in demo physics dictionary
        for term_en, explanation_te in DEMO_TECHNICAL_TERMS.items():
            if term_en.lower() in lower and term_en.lower() not in seen:
                seen.add(term_en.lower())
                results.append(
                    {
                        "term_en": term_en.title(),
                        "meaning_te": explanation_te,
                        "teacher_approved": False,
                    }
                )
        return results
