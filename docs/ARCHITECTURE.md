# PaathaSetu System Architecture

## Overview

PaathaSetu uses a lightweight, decoupled full-stack architecture designed to work smoothly on modest hardware, run cleanly with zero paid API subscriptions in `DEMO` mode, and swap in real AI/translation/embedding services via environment variables without rewriting application code.

```
┌────────────────────────────────────────────────────────────────────┐
│                     React 18 + TypeScript PWA                      │
│  Learn Mode | Exam Ready | AI Tutor | Downloads | Teacher | A11y  │
│        Service Worker (App Shell) + IndexedDB (Lesson Packs)       │
└─────────────────────────────┬──────────────────────────────────────┘
                              │ REST JSON / Multipart PDF
                              ▼
┌────────────────────────────────────────────────────────────────────┐
│                     FastAPI Backend (Python 3.13)                  │
│  /auth  /subjects  /documents  /lessons  /tutor  /exam  /teacher  │
├─────────────────┬───────────────────────┬──────────────────────────┤
│ Document Layer  │     AI / RAG Layer    │     Persistence Layer    │
│ • PyMuPDF text  │ • Bilingual TF-IDF    │ • SQLAlchemy 2.0 ORM     │
│ • Tesseract OCR │   retriever (page &   │ • SQLite (prototype)     │
│   fallback      │   paragraph citations)│ • Local PDF uploads      │
│ • Chunking      │ • Teacher glossary    │ • Idempotent sync IDs    │
│   pipeline      │   priority injection  │   for offline quizzes    │
│                 │ • LLM / IndicTrans2   │                          │
│                 │   swappable adapters  │                          │
└─────────────────┴───────────────────────┴──────────────────────────┘
```

## Provider Mode Transparency

Every service truthfully reports its operational mode through `GET /api/health` and UI badges:
- **`DEMO`**: Deterministic, textbook-grounded Engineering Physics fallback (zero external APIs required).
- **`LOCAL`**: Local embeddings/vector search (TF-IDF or SentenceTransformers) or local Ollama/IndicTrans2 when installed.
- **`LIVE AI`**: External OpenAI-compatible LLM or HTTP translation endpoint configured in `.env`.

## Anti-Hallucination & Teacher-in-the-Loop Design

1. **Scoped retrieval:** RAG searches only chunks belonging to the student's selected chapter or document.
2. **Evidence classification:** Best similarity score classifies answers as `supported`, `partial`, or `not_found`.
3. **Strict refusal:** Below `RAG_MIN_SCORE`, the tutor emits the standardized Telugu + English refusal message with zero invented citations and flags the row in `tutor_conversations.flagged_for_teacher`.
4. **Glossary priority:** `GlossaryTerm` entries with `status="approved"` always override fallback terminology in Learn Mode, Exam Ready Mode, and AI Tutor.

## Offline Synchronization Flow

1. Student saves a lesson pack (lesson + formulas + audio script + optional chapter quiz) into **IndexedDB** (`paathasetu-offline-db`).
2. Service Worker (`frontend/public/sw.js`) caches the SPA shell so routes load offline.
3. Offline lesson completions and quiz submissions append to the IndexedDB `sync_queue` store.
4. Quiz submissions carry a unique `client_submission_id` so retries when connectivity returns never create duplicate database rows.
