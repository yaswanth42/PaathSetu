"""Configurable LLM provider abstraction supporting LIVE AI, LOCAL (Ollama), and DEMO fallback."""
from __future__ import annotations

import json
import logging
from typing import Any, Dict, List, Optional

import httpx

from app.ai.prompts import TUTOR_SYSTEM_PROMPT
from app.core.config import get_settings

logger = logging.getLogger(__name__)


class LLMProvider:
    """Modular LLM adapter. Never exposes keys to the frontend."""

    def __init__(self) -> None:
        self.settings = get_settings()

    @property
    def mode(self) -> str:
        forced = self.settings.AI_MODE.lower().strip()
        if forced == "demo":
            return "DEMO"
        provider = self.settings.LLM_PROVIDER.lower().strip()
        if provider == "ollama" and self.settings.LLM_BASE_URL:
            return "LOCAL"
        if provider == "openai_compatible" and self.settings.LLM_BASE_URL and self.settings.LLM_API_KEY:
            return "LIVE AI"
        return "DEMO"

    @property
    def provider_name(self) -> str:
        if self.mode == "DEMO":
            return "deterministic-grounded-fallback"
        return f"{self.settings.LLM_PROVIDER}:{self.settings.LLM_MODEL or 'default'}"

    def generate_tutor_answer(
        self,
        question: str,
        passages: List[Dict[str, Any]],
        glossary_terms: List[Dict[str, str]],
        evidence_status: str,
    ) -> Optional[Dict[str, Any]]:
        """Call configured external/local LLM when available. Returns None to trigger deterministic fallback."""
        if self.mode == "DEMO":
            return None

        context_lines = []
        for idx, p in enumerate(passages, start=1):
            context_lines.append(
                f"[Excerpt {idx} | {p['document_title']} | Page {p['page_number']}, Paragraph {p['paragraph_index']}]\n{p['text']}"
            )
        glossary_lines = [
            f"- {g['term_en']}: {g['explanation_te']} (teacher-approved)"
            for g in glossary_terms
        ]

        user_prompt = (
            f"Teacher-approved glossary:\n{chr(10).join(glossary_lines) or 'None'}\n\n"
            f"Textbook excerpts:\n{chr(10).join(context_lines)}\n\n"
            f"Retrieval status hint: {evidence_status}\n"
            f"Student question: {question}"
        )

        url = self.settings.LLM_BASE_URL.rstrip("/") + "/chat/completions"
        headers = {"Content-Type": "application/json"}
        if self.settings.LLM_API_KEY:
            headers["Authorization"] = f"Bearer {self.settings.LLM_API_KEY}"

        payload = {
            "model": self.settings.LLM_MODEL or "gpt-4o-mini",
            "temperature": 0.2,
            "messages": [
                {"role": "system", "content": TUTOR_SYSTEM_PROMPT},
                {"role": "user", "content": user_prompt},
            ],
        }

        try:
            with httpx.Client(timeout=20.0) as client:
                resp = client.post(url, headers=headers, json=payload)
                resp.raise_for_status()
                content = resp.json()["choices"][0]["message"]["content"]
            # Try parsing structured JSON if returned
            try:
                parsed = json.loads(content)
                return {
                    "answer_en": str(parsed.get("answer_en", content)),
                    "answer_te": str(parsed.get("answer_te", content)),
                    "evidence_status": parsed.get("evidence_status", evidence_status),
                    "ai_mode": self.mode,
                }
            except json.JSONDecodeError:
                return {
                    "answer_en": content,
                    "answer_te": content,
                    "evidence_status": evidence_status,
                    "ai_mode": self.mode,
                }
        except Exception as exc:
            logger.warning("LLM provider call failed (%s); falling back to grounded DEMO response.", exc)
            return None
