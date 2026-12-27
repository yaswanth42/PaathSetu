# PaathaSetu (పాఠసేతు)

**Offline-Friendly, Telugu-First AI Learning Companion for Engineering & STEM Students**

> Team: **DUAL LENS** | Team Lead: **Dandu Yaswanth Kumar** | GHCI 2027 Round 2 — Problem Statement 2: Accessible Learning

---

## 1. What Is PaathaSetu?

PaathaSetu bridges the language gap for first-generation Telugu-medium students entering government polytechnic and degree colleges. While students often understand core scientific concepts easily when explained in Telugu, textbooks and examinations require English technical terminology.

Unlike a basic translator, PaathaSetu connects **two distinct learning modes**:

1. **Learn Mode** — Converts textbook content or uploaded PDFs into simple/detailed Telugu explanations, difficult term breakdowns, everyday real-world analogies, step-by-step reasoning, worked numericals, formulas, audio playback, and offline downloads.
2. **Exam Ready Mode** — Preserves exact **English technical terms, definitions, formulas, symbols, and SI units** alongside Telugu meanings, plus downloadable one-page revision notes, short/long exam questions, and misconception-aware practice quizzes.

---

## 2. Key Features

- **Student Dashboard** — Connected to real backend metrics: completed lessons, quiz scores, active streak, offline packs, available subjects, and personalized next learning step.
- **PDF Upload & Processing Pipeline** — Real **PyMuPDF** page-by-page extraction, file validation, graceful **Tesseract OCR** fallback for scanned pages, paragraph chunking, and lesson generation from any uploaded page.
- **Source-Grounded AI Tutor (RAG)** — Accepts Telugu or English queries (text or browser voice input), retrieves passages strictly from the selected chapter PDF, returns real document/page/paragraph citations, refuses unsupported questions with an exact Telugu + English message, and flags uncertain questions for teachers.
- **Voice Learning & Privacy** — Browser Speech-to-Text (with graceful fallback when Telugu STT is unsupported) and Text-to-Speech with play/pause/replay/speed control. Voice audio is processed transiently and not retained by default.
- **Offline-First Progressive Web App** — PWA manifest + Service Worker app-shell caching + **IndexedDB** downloadable lesson packs & cached quizzes + idempotent offline-to-online sync queue.
- **Quiz & Misconception Detection** — Supports MCQ, True/False, and Short-Answer questions with Telugu misconception explanations, real-world analogies, and immediate follow-up questions.
- **Teacher Workspace** — Faculty approval/rejection workflow, technical glossary management (**teacher-approved terms take priority**), flagged question resolution queue, and basic analytics.
- **Accessibility** — Adjustable reading font size (14–22 px), high-contrast toggle, semantic HTML, visible focus indicators, and readable `Noto Sans Telugu` typography.
- **Truthful Mode Transparency** — Live badges and `/api/health` diagnostics show whether services are operating in `DEMO`, `LOCAL`, or `LIVE AI` mode.

---

## 3. Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, React Router, Lucide Icons, PWA (Service Worker + Manifest), IndexedDB |
| **Backend** | Python 3.13, FastAPI, Uvicorn, SQLAlchemy 2.0, SQLite, Pydantic v2, scrypt + HMAC-SHA256 tokens |
| **PDF / OCR** | PyMuPDF (`pymupdf`), optional Tesseract OCR (`eng+tel`) |
| **AI / RAG** | Bilingual TF-IDF cosine retriever (configurable `sentence-transformers` plug-in), configurable OpenAI-compatible/Ollama LLM adapter, configurable IndicTrans2/HTTP translation adapter, deterministic grounded `DEMO` fallback |
| **Docs & Deck** | `python-pptx` for 12-slide Round 2 deck, Markdown storyboard & architecture docs |

---

## 4. Repository Structure

```text
GHCI ProtoType/
├── frontend/                   # React + TS + Vite PWA
│   ├── public/                 # manifest.webmanifest, sw.js, SVG icon
│   └── src/                    # pages, layouts, context, hooks, services, types
├── backend/                    # FastAPI REST API
│   ├── app/
│   │   ├── api/                # auth, subjects, documents, lessons, tutor, exam, progress, teacher, health
│   │   ├── ai/                 # prompts, llm_provider, translation_provider
│   │   ├── rag/                # bilingual embeddings & vector_store retriever
│   │   ├── services/           # document_processor, lesson_generator, sample_pdf_builder
│   │   ├── models/             # SQLAlchemy ORM models
│   │   ├── schemas/            # Pydantic v2 schemas
│   │   ├── database/           # session.py & seed.py
│   │   ├── core/               # config.py & security.py
│   │   └── main.py             # FastAPI app entrypoint
│   ├── scripts/init_db.py      # Standalone DB init & seed script
│   ├── tests/test_api.py       # 11 end-to-end automated pytest tests
│   └── requirements.txt
├── sample_data/                # Engineering Physics DEMO PDF (4p) + RAG eval datasets
├── docs/
│   ├── PaathaSetu_GHCI_2027_Round2.pptx
│   ├── DEMO_VIDEO_SCRIPT_AND_STORYBOARD.md
│   ├── RAG_EVALUATION_REPORT.md
│   ├── RAG_EVALUATION_EXTENDED_REPORT.md
│   ├── TELUGU_FACULTY_REVIEW_CHECKLIST.md
│   ├── screenshots/            # 4 live screenshots embedded in PPT Slide 10
│   ├── qa_screenshots/         # 8 Playwright E2E evidence screenshots
│   └── ARCHITECTURE.md
├── scripts/                    # start_*.ps1, generate_ppt.py, evaluate_rag*.py
├── .env.example
└── .gitignore
```

---

## 5. Quick Start (Runs Locally Without Paid API Keys)

### Prerequisites
- **Python 3.11+** (tested on Python 3.13.14)
- **Node.js 18+** & npm (tested on Node v22.17.0)
- *(Optional)* Tesseract OCR with `eng+tel` traineddata for scanned PDFs

### Optional: Windows Tesseract OCR Setup (Only for Scanned Image-Only PDFs)
Normal text-based PDFs work immediately via PyMuPDF — **OCR is NOT required.**
If you need to process scanned image-only PDFs on Windows:
1. Install Tesseract OCR from the UB Mannheim installer (`tesseract-ocr-w64-setup-*.exe`).
2. During installation, check **Additional language data → Telugu (`tel`)** alongside English (`eng`).
3. Add `C:\Program Files\Tesseract-OCR` to your Windows `PATH`, or set `TESSERACT_CMD=C:\Program Files\Tesseract-OCR\tesseract.exe` in `.env`.
4. Verify with `tesseract --version` and `tesseract --list-langs` (confirm `eng` and `tel` appear).
5. Restart the backend; `/api/health` will report `"ocr_tesseract_available": true`.

### Step 1 — Environment Variables & Production Security
Copy `.env.example` to `.env` if configuring external AI providers or deploying outside local dev. **Never commit `.env`.**
- When `ENVIRONMENT=production`, FastAPI **refuses to start** unless `SECRET_KEY` is at least 24 characters (not the default dev placeholder) and `CORS_ORIGINS` contains explicit origins (no `*` wildcard).

### Step 2 — Backend Setup & Run
```powershell
python -m venv backend\.venv
backend\.venv\Scripts\pip install -r backend\requirements.txt
backend\.venv\Scripts\python backend\scripts\init_db.py
backend\.venv\Scripts\python -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000 --reload --reload-dir backend/app
```
- Backend API: `http://127.0.0.1:8000`
- Interactive Swagger docs: `http://127.0.0.1:8000/docs`
- Health / Provider diagnostics: `http://127.0.0.1:8000/api/health`

### Step 3 — Frontend Setup & Run
```powershell
cd frontend
npm install
npm run dev
```
- Local Web App: `http://localhost:5173`

*(Shortcut scripts are also included: `scripts/start_backend.ps1` and `scripts/start_frontend.ps1`.)*

---

## 6. Seeded Demonstration Credentials

> **Prototype notice:** These are seeded demo accounts for hackathon demonstration and pilot preview only — not production institutional SSO.

| Role | Email | Password |
|---|---|---|
| **Student** | `student@paathasetu.demo` | `DemoStudent@2026` |
| **Teacher / Faculty** | `teacher@paathasetu.demo` | `DemoTeacher@2026` |

---

## 7. Core Workflows

### Uploading a PDF & Generating a Telugu Lesson
1. Go to **My Learning**.
2. Select subject/chapter, choose a readable `.pdf` (≤ 20 MB), and click **Upload & Process PDF**.
3. Click the uploaded document to inspect extracted pages (with PyMuPDF / OCR status).
4. Click **Generate Telugu Lesson** on any page, then open it in **Learn Mode**.

### How Source-Grounded RAG Works
1. Every extracted page is split into paragraph-aligned chunks with preserved `page_number` and `paragraph_index`.
2. Telugu queries are expanded with domain bilingual keywords and ranked using IDF-weighted cosine similarity strictly within the selected chapter/document.
3. Top passages are returned with real citations. Approved `GlossaryTerm` records override fallback definitions.
4. When similarity falls below `RAG_MIN_SCORE`, the tutor returns the exact refusal message (Telugu + English) and flags the question for Teacher Review.

### Offline Functionality
1. Open any lesson in **Learn Mode** and click **Save Offline**.
2. The complete lesson pack (English, Telugu, terms, formulas, audio script, and optional chapter quiz) is stored in **IndexedDB**.
3. When offline (or in DevTools → Network → Offline), previously saved lessons and quizzes remain usable via **My Downloads**.
4. Offline progress updates and quiz submissions are queued with unique `client_submission_id` values to prevent duplicates upon reconnection.
5. **Limitation:** New AI Tutor LLM queries require connectivity or a locally installed Ollama model.

---

## 8. Running Tests, Evaluations & Production PWA Preview

```powershell
# Backend end-to-end tests (11 tests)
backend\.venv\Scripts\python -m pytest backend\tests\test_api.py -v

# Baseline 24-question RAG evaluation + Extended edge-case & citation check
backend\.venv\Scripts\python scripts\evaluate_rag.py
backend\.venv\Scripts\python scripts\evaluate_rag_extended.py

# Frontend TypeScript check, production build & PWA preview (port 4173, proxies /api -> 8000)
cd frontend
npx tsc --noEmit
npm run build
npx vite preview --port 4173 --strictPort
```
*(Service Worker `paathasetu-shell-v2` registers only in production builds like `vite preview`, not in `vite dev`.)*

---

## 9. Round 2 Deliverables

- **Presentation (12 slides with live screenshots):** [`docs/PaathaSetu_GHCI_2027_Round2.pptx`](docs/PaathaSetu_GHCI_2027_Round2.pptx)
- **Final QA Summary & E2E Reports:** [`FINAL_QA_SUMMARY.md`](FINAL_QA_SUMMARY.md) · [`E2E_TEST_REPORT.md`](E2E_TEST_REPORT.md) · [`BUGS_AND_FIXES.md`](BUGS_AND_FIXES.md) · [`TEST_COVERAGE_MATRIX.md`](TEST_COVERAGE_MATRIX.md)
- **Demo Video Script & Storyboard:** [`docs/DEMO_VIDEO_SCRIPT_AND_STORYBOARD.md`](docs/DEMO_VIDEO_SCRIPT_AND_STORYBOARD.md) *(MP4 screen recording pending manual capture)*
- **RAG Baseline & Extended Reports:** [`docs/RAG_EVALUATION_REPORT.md`](docs/RAG_EVALUATION_REPORT.md) · [`docs/RAG_EVALUATION_EXTENDED_REPORT.md`](docs/RAG_EVALUATION_EXTENDED_REPORT.md)
- **Telugu Faculty Review Checklist (Pending Human Review):** [`docs/TELUGU_FACULTY_REVIEW_CHECKLIST.md`](docs/TELUGU_FACULTY_REVIEW_CHECKLIST.md)
- **Architecture Notes:** [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
- **Sample Textbook PDF:** [`sample_data/engineering_physics_waves_demo.pdf`](sample_data/engineering_physics_waves_demo.pdf)

---

## 10. Known Limitations & Future Improvements

- **Single-Chapter Evaluation Scope:** Baseline (24-Q) and extended (10-Q) RAG evaluations run on **one 4-page demo PDF** with local TF-IDF (no LLM entailment). Mixed queries that pair an in-syllabus keyword with an out-of-chapter sub-topic (e.g., `resonance` + `RLC circuits`) can still score `supported` until a LIVE/Ollama LLM entailment check is connected.
- **Human Telugu Review Pending:** All 18 seeded Telugu explanations are tracked in `docs/TELUGU_FACULTY_REVIEW_CHECKLIST.md`, awaiting actual faculty sign-off. Seeded `approved` flags are prototype demo states only.
- **Translation & LLM in DEMO Mode:** Without an external API key or local Ollama/IndicTrans2 server, new uploaded PDFs use deterministic glossary-guided fallback explanations rather than full neural Telugu translation.
- **OCR:** Tesseract is optional and not installed by default on this machine; scanned image-only PDFs gracefully report the missing binary instead of failing silently.
- **Browser Voice Support:** Web Speech API Telugu recognition varies by browser (works best in Chrome/Edge); text input is always provided as an automatic fallback.
- **Authentication & Demo Accounts:** Prototype uses SQLite + `scrypt` + HMAC-SHA256 tokens, and `LoginPage.tsx` intentionally displays non-production demo credentials for quick hackathon walkthroughs. Remove demo buttons/credentials and adopt OAuth2/OIDC + PostgreSQL before institutional deployment.
- **Next Steps:** Record the 3–5 min MP4 demo video (< 100 MB), execute faculty Telugu review, run the planned 20–30 student Engineering Physics pilot (targeting a +15 percentage-point gain — **not yet experimentally measured**), and expand subjects/languages.
