# PaataSethu (పాఠసేతు)

**Offline-Friendly, Telugu-First AI Learning Companion for Engineering & STEM Students**

> Team: **DUAL LENS** | Team Lead: **Dandu Yaswanth Kumar** | GHCI 2027 Round 2 — Problem Statement 2: Accessible Learning

---

## 1. What Is PaataSethu?

PaataSethu bridges the language gap for first-generation Telugu-medium students entering government polytechnic and degree colleges. While students often understand core scientific concepts easily when explained in Telugu, textbooks and examinations require English technical terminology.

The current codebase (`7c4ec6b`) centers around a streamlined, **student-first experience** combining a redesigned **AI Tutor chat home** with two distinct study modes:

1. **AI Tutor Chat & History (`/`, `/dashboard`, `/tutor`, `/history`)** — Chat-first interface supporting Telugu, English, and mixed queries, PDF attachments, real page/paragraph citations, `"Explain More Simply"`, and persistent local chat sessions (pin, rename, delete, clear).
2. **Learn Mode (`/learn`)** — Converts textbook content or uploaded PDFs into simple/detailed Telugu explanations, difficult term breakdowns, everyday real-world analogies, step-by-step reasoning, worked numericals, formulas, audio playback, and offline downloads.
3. **Exam Ready Mode (`/exam`)** — Preserves exact **English technical terms, definitions, formulas, symbols, and SI units** alongside Telugu meanings, plus downloadable one-page revision notes, short/long exam questions, and misconception-aware practice quizzes.

---

## 2. System Architecture (Current Codebase)

```mermaid
flowchart TB
    subgraph Client["Frontend — React 18 + TypeScript + Vite PWA (:5173 dev / :4173 preview)"]
        UI["Pages (App.tsx)<br/>Login / Signup · Dashboard & AI Tutor Chat<br/>Learn Mode · Exam Ready · Downloads<br/>Chat History · Settings"]
        Layout["AppLayout + Contexts<br/>AuthContext · AccessibilityContext · OfflineContext"]
        Hooks["Voice & Media Hooks<br/>useSpeechRecognition · useSpeechSynthesis"]
        Services["Client Services<br/>api.ts · indexedDb.ts · chatHistory.ts"]
        SW["Service Worker v2 (sw.js)<br/>App-shell & font caching"]
        IDB["IndexedDB<br/>paathasetu-offline-db<br/>(lesson_packs + sync_queue)"]
        LS["localStorage<br/>paatasethu_chat_sessions_v1<br/>& bearer token"]
    end

    subgraph Backend["Backend — FastAPI + Python 3.13 (:8000)"]
        Main["main.py<br/>CORS · Security Headers<br/>validate_runtime_security()"]
        Routers["REST API Routers (8 active modules)<br/>/api/health · /api/auth · /api/subjects<br/>/api/documents · /api/lessons · /api/tutor<br/>/api/exam · /api/progress"]
        AuthSec["core/security.py + api/deps.py<br/>scrypt + HS256 JWT<br/>get_current_user / get_optional_user"]
        DocSvc["services/document_processor.py<br/>PyMuPDF extraction · heading-aware chunking<br/>optional Tesseract OCR (eng+tel)"]
        LessonSvc["services/lesson_generator.py<br/>sample_pdf_builder.py"]
        RAG["rag/<br/>embeddings.py (bilingual TF-IDF)<br/>vector_store.py (cosine retriever + citation check)"]
        AI["ai/ Swappable Providers<br/>llm_provider.py (DEMO / Ollama / OpenAI-compat)<br/>translation_provider.py (DEMO / IndicTrans2 / HTTP)<br/>prompts.py"]
    end

    subgraph Storage["Local Persistence"]
        SQLite[("SQLite + SQLAlchemy 2.0<br/>backend/data/paathasetu.db")]
        Uploads["backend/data/uploads/<br/>PDF files"]
        Sample["sample_data/<br/>engineering_physics_waves_demo.pdf"]
    end

    UI --> Layout
    UI --> Hooks
    UI --> Services
    Services --> SW
    Services --> IDB
    Services --> LS
    Services -->|"REST /api/* (Vite proxy)"| Main
    Main --> Routers
    Routers --> AuthSec
    Routers --> DocSvc
    Routers --> LessonSvc
    Routers --> RAG
    Routers --> AI
    DocSvc --> Uploads
    DocSvc --> RAG
    LessonSvc --> Sample
    Routers --> SQLite
    RAG --> SQLite
```

### RAG & Document Processing Flow

```mermaid
flowchart LR
    PDF["PDF Upload<br/>(<= 20 MB, %PDF check)"] --> Extract["PyMuPDF<br/>Page-by-Page Text"]
    Extract -->|"Empty / scanned page"| OCR["Optional Tesseract OCR<br/>(eng+tel, graceful fallback)"]
    Extract --> Chunk["Heading-Aware Chunking<br/>(page_number + paragraph_index)"]
    OCR --> Chunk
    Chunk --> Index["Bilingual TF-IDF Vectors<br/>stored in SQLite ContentChunks"]
    Query["Student Question<br/>(Telugu / English / Mixed)"] --> Expand["STEM Phrase & Telugu<br/>Query Expansion"]
    Expand --> Retrieve["Cosine Similarity<br/>within Selected Chapter"]
    Index --> Retrieve
    Retrieve --> Guard{"Evidence Score &<br/>OOS Check"}
    Guard -->|"Supported / Partial"| Ans["Grounded Answer +<br/>Verified Citations +<br/>Preserved English Terms"]
    Guard -->|"Not Found"| Refuse["Exact Refusal Message<br/>(Telugu + English)"]
```

### Frontend Routes (`frontend/src/App.tsx`)

| Route | Component | Purpose |
|---|---|---|
| `/login`, `/signup` | `LoginPage.tsx` | Sign in or create a student account (demo quick-access available) |
| `/`, `/dashboard`, `/tutor` | `DashboardPage.tsx` | Unified AI Tutor chat workspace, quick prompts, and PDF entry |
| `/learn` | `LearnModePage.tsx` | Bilingual Learn Mode (English + Simple/Detailed Telugu, analogies, formulas, TTS, offline save) |
| `/exam` | `ExamReadyPage.tsx` | Exam Ready revision notes, formulas, SI units, short/long Qs, and misconception-aware quizzes |
| `/downloads` | `DownloadsPage.tsx` | Offline IndexedDB lesson packs & pending sync queue |
| `/history` | `ChatHistoryPage.tsx` | Manage local chat sessions (open, pin, rename, delete, clear via `chatHistory.ts`) |
| `/settings` | `SettingsPage.tsx` | Language, learning preferences, accessibility, and provider/account settings |

### Backend API Surface (`backend/app/api/` — 28 Active Endpoints)

| Router | Prefix | Endpoints |
|---|---|---|
| `health.py` | `/api` | `GET /health` |
| `auth.py` | `/api/auth` | `POST /login`, `POST /register`, `GET /me`, `PATCH /preferences` |
| `subjects.py` | `/api/subjects` | `GET /`, `GET /{subject_id}/chapters`, `GET /{subject_id}/glossary` |
| `documents.py` | `/api/documents` | `POST /upload`, `GET /`, `GET /{document_id}`, `GET /{document_id}/pages/{page_number}` |
| `lessons.py` | `/api/lessons` | `GET /`, `GET /{lesson_id}`, `POST /generate`, `POST /{lesson_id}/bookmark` |
| `tutor.py` | `/api/tutor` | `POST /ask`, `POST /explain-simply`, `GET /history`, `DELETE /history/{record_id}`, `DELETE /history` |
| `exam.py` | `/api/exam` | `POST /notes`, `POST /questions`, `POST /quiz`, `POST /quiz/{quiz_id}/submit` |
| `progress.py` | `/api/progress` | `GET /`, `POST /update`, `POST /downloads` |

---

## 3. Key Features

- **Unified AI Tutor Chat & Local Session History** — Telugu/English/mixed questions, verified textbook citations, `"Explain More Simply"`, server history delete endpoints (`DELETE /api/tutor/history`), and local session pin/rename/delete via `chatHistory.ts`.
- **PDF Upload & Processing Pipeline** — **PyMuPDF** page-by-page extraction, file validation, graceful **Tesseract OCR** fallback for scanned pages, heading-aware chunking, and lesson generation from any uploaded page.
- **Voice Learning & Privacy** — Browser Speech-to-Text (with graceful fallback when Telugu STT is unsupported) and Text-to-Speech with play/pause/replay/speed control. Voice audio is processed transiently and not retained by default.
- **Offline-First Progressive Web App** — PWA manifest + Service Worker v2 (`sw.js`) app-shell caching + **IndexedDB** downloadable lesson packs & cached quizzes + idempotent per-user offline-to-online sync queue.
- **Quiz & Misconception Detection** — Supports MCQ, True/False, and Short-Answer questions with Telugu misconception explanations, real-world analogies, and immediate follow-up questions.
- **Accessibility** — Adjustable reading font size (14–22 px), high-contrast toggle, semantic HTML, visible focus indicators, and readable `Noto Sans Telugu` typography.
- **Truthful Mode Transparency** — Live badges and `/api/health` diagnostics show whether services are operating in `DEMO`, `LOCAL`, or `LIVE AI` mode.

---

## 4. Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, React Router, Lucide Icons, PWA (Service Worker + Manifest), IndexedDB, `localStorage` chat sessions |
| **Backend** | Python 3.13, FastAPI, Uvicorn, SQLAlchemy 2.0, SQLite, Pydantic v2, scrypt + HMAC-SHA256 tokens |
| **PDF / OCR** | PyMuPDF (`pymupdf`), optional Tesseract OCR (`eng+tel`) |
| **AI / RAG** | Bilingual TF-IDF cosine retriever (configurable `sentence-transformers` plug-in), configurable OpenAI-compatible/Ollama LLM adapter, configurable IndicTrans2/HTTP translation adapter, deterministic grounded `DEMO` fallback |
| **Docs & Deck** | `python-pptx` for 12-slide Round 2 deck, Markdown storyboard & architecture docs |

---

## 5. Repository Structure

```text
GHCI ProtoType/
├── frontend/                   # React + TS + Vite PWA
│   ├── public/                 # manifest.webmanifest, sw.js, SVG icon
│   ├── src/
│   │   ├── pages/              # DashboardPage, LearnModePage, ExamReadyPage, DownloadsPage, ChatHistoryPage, LoginPage, SettingsPage
│   │   ├── layouts/            # AppLayout
│   │   ├── context/            # AuthContext, AccessibilityContext, OfflineContext
│   │   ├── hooks/              # useSpeechRecognition, useSpeechSynthesis
│   │   ├── services/           # api.ts, indexedDb.ts, chatHistory.ts
│   │   ├── components/         # ui.tsx
│   │   └── types/              # index.ts
│   └── tests/e2e/              # Playwright suite (note: authored prior to 7c4ec6b rebrand)
├── backend/                    # FastAPI REST API
│   ├── app/
│   │   ├── api/                # health, auth, subjects, documents, lessons, tutor, exam, progress, deps
│   │   ├── ai/                 # prompts, llm_provider, translation_provider
│   │   ├── rag/                # embeddings & vector_store retriever
│   │   ├── services/           # document_processor, lesson_generator, sample_pdf_builder
│   │   ├── models/             # SQLAlchemy ORM models
│   │   ├── schemas/            # Pydantic v2 schemas
│   │   ├── database/           # session.py & seed.py
│   │   ├── core/               # config.py & security.py
│   │   └── main.py             # FastAPI app entrypoint
│   ├── scripts/init_db.py      # Standalone DB init & seed script
│   ├── tests/test_api.py       # Pytest suite (note: authored prior to 7c4ec6b rebrand)
│   └── requirements.txt
├── sample_data/                # Engineering Physics DEMO PDF (4p) + RAG eval datasets
├── docs/
│   ├── PaathaSetu_GHCI_2027_Round2.pptx
│   ├── DEMO_VIDEO_SCRIPT_AND_STORYBOARD.md
│   ├── RAG_EVALUATION_REPORT.md
│   ├── RAG_EVALUATION_EXTENDED_REPORT.md
│   ├── TELUGU_FACULTY_REVIEW_CHECKLIST.md
│   ├── screenshots/            # 4 live screenshots embedded in PPT Slide 10
│   ├── qa_screenshots/         # 8 pre-rebrand Playwright evidence screenshots
│   └── ARCHITECTURE.md
├── scripts/                    # start_*.ps1, generate_ppt.py, evaluate_rag*.py
├── .env.example
└── .gitignore
```

---

## 6. Quick Start (Runs Locally Without Paid API Keys)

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

## 7. Seeded Demonstration Account

> **Prototype notice:** Seeded demo credentials are for hackathon demonstration and pilot preview only — not production institutional SSO.

| Role | Email | Password |
|---|---|---|
| **Student** | `student@paathasetu.demo` | `DemoStudent@2026` |

---

## 8. Core Workflows

### Uploading a PDF & Learning
1. Upload a readable `.pdf` (≤ 20 MB) using the PDF upload control in the workspace (`POST /api/documents/upload`).
2. Pages are extracted with PyMuPDF (graceful OCR fallback if scanned), chunked with headings preserved, and indexed into SQLite.
3. Generate a structured Telugu lesson (`POST /api/lessons/generate`) and open it in **Learn Mode**.

### How Source-Grounded RAG Works
1. Every extracted page is split into heading-aware chunks with preserved `page_number` and `paragraph_index`.
2. Telugu queries are expanded with domain bilingual keywords and ranked using IDF-weighted cosine similarity strictly within the selected chapter/document.
3. Top passages are returned with real citations. Approved `GlossaryTerm` records override fallback definitions.
4. When similarity falls below `RAG_MIN_SCORE`, the tutor returns the exact refusal message (Telugu + English) instead of fabricating facts.

### Offline Functionality
1. Open any lesson in **Learn Mode** and click **Save Offline**.
2. The complete lesson pack (English, Telugu, terms, formulas, audio script, and optional chapter quiz) is stored in **IndexedDB**.
3. When offline (or in DevTools → Network → Offline), previously saved lessons and quizzes remain usable via **Downloads**.
4. Offline progress updates and quiz submissions are queued with per-user namespaced `client_submission_id` values to prevent duplicates upon reconnection.
5. **Limitation:** New AI Tutor LLM queries require connectivity or a locally installed Ollama model.

---

## 9. Running Tests, Evaluations & Production PWA Preview

```powershell
# Frontend TypeScript check, production build & PWA preview (port 4173, proxies /api -> 8000)
cd frontend
npx tsc --noEmit
npm run build
npx vite preview --port 4173 --strictPort

# RAG evaluations (4-page Engineering Physics demo PDF)
backend\.venv\Scripts\python scripts\evaluate_rag.py
backend\.venv\Scripts\python scripts\evaluate_rag_extended.py

# Backend tests (note: update teacher-route assertions before running against 7c4ec6b)
backend\.venv\Scripts\python -m pytest backend\tests\test_api.py -v
```
*(Service Worker `sw.js` registers only in production builds like `vite preview`, not in `vite dev`.)*

---

## 10. Round 2 Deliverables

- **Presentation (12 slides with live screenshots):** [`docs/PaathaSetu_GHCI_2027_Round2.pptx`](docs/PaathaSetu_GHCI_2027_Round2.pptx)
- **Demo Video Script & Storyboard:** [`docs/DEMO_VIDEO_SCRIPT_AND_STORYBOARD.md`](docs/DEMO_VIDEO_SCRIPT_AND_STORYBOARD.md) *(MP4 screen recording pending manual capture)*
- **RAG Baseline & Extended Reports:** [`docs/RAG_EVALUATION_REPORT.md`](docs/RAG_EVALUATION_REPORT.md) · [`docs/RAG_EVALUATION_EXTENDED_REPORT.md`](docs/RAG_EVALUATION_EXTENDED_REPORT.md)
- **Telugu Faculty Review Checklist (Pending Human Review):** [`docs/TELUGU_FACULTY_REVIEW_CHECKLIST.md`](docs/TELUGU_FACULTY_REVIEW_CHECKLIST.md)
- **Architecture Notes:** [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
- **Historical Pre-Rebrand QA Reports (before `7c4ec6b`):** [`FINAL_QA_SUMMARY.md`](FINAL_QA_SUMMARY.md) · [`E2E_TEST_REPORT.md`](E2E_TEST_REPORT.md) · [`BUGS_AND_FIXES.md`](BUGS_AND_FIXES.md) · [`TEST_COVERAGE_MATRIX.md`](TEST_COVERAGE_MATRIX.md)
- **Sample Textbook PDF:** [`sample_data/engineering_physics_waves_demo.pdf`](sample_data/engineering_physics_waves_demo.pdf)

---

## 11. Known Limitations & Future Improvements

- **Post-Rebrand Test Suite Alignment:** `backend/tests/test_api.py`, `frontend/tests/e2e/paathasetu.spec.ts`, and the pre-rebrand QA reports were executed prior to commit `7c4ec6b` (which removed the teacher workspace and consolidated pages into `DashboardPage` + `ChatHistoryPage`). Only `tsc -b && vite build` and live `/api/health` + frontend HTTP checks have been run on `7c4ec6b`.
- **Single-Chapter Evaluation Scope:** Baseline (24-Q) and extended (10-Q) RAG evaluations run on **one 4-page demo PDF** with local TF-IDF (no LLM entailment). Mixed queries that pair an in-syllabus keyword with an out-of-chapter sub-topic can still score `supported` until a LIVE/Ollama LLM entailment check is connected.
- **Human Telugu Review Pending:** All 18 seeded Telugu explanations are tracked in `docs/TELUGU_FACULTY_REVIEW_CHECKLIST.md`, awaiting actual faculty sign-off.
- **Translation & LLM in DEMO Mode:** Without an external API key or local Ollama/IndicTrans2 server, new uploaded PDFs use deterministic glossary-guided fallback explanations rather than full neural Telugu translation.
- **OCR:** Tesseract is optional and not installed by default on this machine; scanned image-only PDFs gracefully report the missing binary instead of failing silently.
- **Browser Voice Support:** Web Speech API Telugu recognition varies by browser (works best in Chrome/Edge); text input is always provided as an automatic fallback.
- **Authentication & Demo Accounts:** Prototype uses SQLite + `scrypt` + HMAC-SHA256 tokens; institutional deployment should adopt OAuth2/OIDC + PostgreSQL and remove demo shortcuts.
- **Next Steps:** Re-align pytest/Playwright tests to `7c4ec6b`, record the 3–5 min MP4 demo video (< 100 MB), execute faculty Telugu review, run the planned 20–30 student Engineering Physics pilot (targeting a +15 percentage-point gain — **not yet experimentally measured**), and expand subjects/languages.
