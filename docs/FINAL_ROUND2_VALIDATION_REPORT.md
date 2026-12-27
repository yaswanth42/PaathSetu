# PaathaSetu — Final Round 2 Validation Report

**Date:** `2026-12-27`
**Repository:** `https://github.com/yaswanth42/PaathSetu.git` (`main`)
**Baseline Commit Before Fixes:** `d8970f8`
**Scope:** Targeted Round 2 pre-submission risk remediation (no architecture rebuild, no unnecessary dependencies, zero fabricated metrics).

---

## 1. Fixes & Improvements Applied

| # | Area | Targeted Change | File(s) Changed |
|---|---|---|---|
| 1 | **Production Preview Proxy** | Added `preview` server config on port `4173` proxying `/api` → `http://127.0.0.1:8000` so production PWA builds (`vite preview`) communicate cleanly with FastAPI. | [frontend/vite.config.ts](../frontend/vite.config.ts) |
| 2 | **Production Security Guard** | Replaced warning-only default `SECRET_KEY` check with fail-fast `validate_runtime_security(cfg)`: refuses startup in `ENVIRONMENT=production` if `SECRET_KEY` is default/<24 chars or `CORS_ORIGINS` contains `*`. Added unit test coverage. | [backend/app/main.py](../backend/app/main.py), [backend/tests/test_api.py](../backend/tests/test_api.py) |
| 3 | **Deterministic Test Cleanup** | Added `engine.dispose()` in pytest module teardown to release the SQLite file lock on Windows so `test_paathasetu.db` does not persist across runs and cause false duplicate-submission failures. | [backend/tests/test_api.py](../backend/tests/test_api.py) |
| 4 | **RAG Edge-Case Evaluation & Citation Verification** | Preserved original 24-Q baseline report untouched. Created separate 10-Q edge-case dataset (ambiguous, partial support, boundary OOS in EN/TE) and verified every returned citation snippet verbatim against `DocumentPage.extracted_text`. | [sample_data/rag_eval_edge_cases.json](../sample_data/rag_eval_edge_cases.json), [scripts/evaluate_rag_extended.py](../scripts/evaluate_rag_extended.py), [docs/RAG_EVALUATION_EXTENDED_REPORT.md](RAG_EVALUATION_EXTENDED_REPORT.md), [docs/RAG_EVALUATION_EXTENDED_REPORT.json](RAG_EVALUATION_EXTENDED_REPORT.json) |
| 5 | **Telugu QA & Review Status** | Created 18-item faculty-review checklist grounded in actual seeded glossary, lesson, formula, SI unit, and misconception entries (all explicitly `Pending Human Review`). Added explicit `Pending Review` badge in Exam Ready Mode for non-approved terms. | [docs/TELUGU_FACULTY_REVIEW_CHECKLIST.md](TELUGU_FACULTY_REVIEW_CHECKLIST.md), [frontend/src/pages/ExamReadyPage.tsx](../frontend/src/pages/ExamReadyPage.tsx) |
| 6 | **WatchFiles Scope Fix** | Scoped `--reload-dir backend/app` in PowerShell helper script so `backend\.venv` changes do not trigger reload noise. | [scripts/start_backend.ps1](../scripts/start_backend.ps1) |
| 7 | **Presentation Upgrade (Live Screenshots & Telugu Font)** | Captured 6 real PNG screenshots from the live production build (`vite preview` + FastAPI), embedded 4 centered screenshots into Slide 10, applied `Nirmala UI` font on Telugu text runs (Slide 1 & Telugu bullets), and synced Slide 8/12 metrics with measured values. | [scripts/generate_ppt.py](../scripts/generate_ppt.py), [docs/PaathaSetu_GHCI_2027_Round2.pptx](PaathaSetu_GHCI_2027_Round2.pptx), `docs/screenshots/*.png` |
| 8 | **Documentation & OCR Guide** | Updated `README.md` with accurate `11` pytest test count, `pymupdf` naming, Windows Tesseract (`eng+tel`) optional install guide, production `SECRET_KEY`/CORS rules, `vite preview` PWA steps, extended RAG links, and honest limitations. | [README.md](../README.md) |

---

## 2. Tests Executed & Actual Measured Results

### A. Backend Automated Suite (`pytest backend/tests/test_api.py -v`)
- **Result:** **11 passed, 0 failed, 1 upstream Starlette `TestClient` deprecation warning** (`3.37s`).
- Zero PyMuPDF warnings.
- New test added: `test_production_security_validation` (verifies `RuntimeError` on weak/default `SECRET_KEY` or wildcard `CORS_ORIGINS` in production; accepts strong secret + explicit origin).
- Note on initial run before fix: `test_exam_quiz_misconception_and_idempotent_sync` failed once because a leftover `backend/tests/test_paathasetu.db` from an earlier run still held `sync-test-uuid-001` due to missing `engine.dispose()`. Fixed and re-verified `11/11 PASS`.

### B. Frontend TypeScript Check & Production Build (`npx tsc --noEmit && npm run build`)
- **Result:** **PASS** (zero TypeScript or Vite errors).
- Output bundle: `dist/assets/index-x18qbowU.js` **298.30 kB** (`85.01 kB` gzipped), `dist/assets/index-eL5oOXjO.css` **30.05 kB** (`5.93 kB` gzipped), `dist/index.html` **1.17 kB** (`0.62 kB` gzipped).

### C. Production PWA Offline Validation (Headless Google Chrome via CDP against `vite preview` on `http://localhost:4173`)
| Check | Actual Result |
|---|---|
| Login & Dashboard load (`Demo Student`) | **PASS** (`true`) |
| Service Worker registration | **PASS** (`scope: http://localhost:4173/`, `state: activated`, `scriptURL: http://localhost:4173/sw.js`) |
| Cache Storage (`paathasetu-shell-v2`) | **PASS** (4 core entries: `/`, `/index.html`, `/manifest.webmanifest`, `/icons/paathasetu-icon.svg`) |
| Save lesson pack to IndexedDB (`paathasetu-offline-db`) | **PASS** (`count: 1`) |
| Offline reload of `/dashboard` (`Network.emulateNetworkConditions({ offline: true })`) | **PASS** (`bodyLength: 987`) |
| Offline navigation to `/downloads` | **PASS** (`Saved in IndexedDB` rendered) |
| Offline navigation to `/learn` (Telugu lesson text `తరంగ చలనం`) | **PASS** |
| Offline **browser refresh (`Page.reload`)** on `/learn` | **PASS** |
| **Full Chrome restart** → immediately offline → `/learn` + IndexedDB count | **PASS** (`after_restart_offline_learn: true`, `after_restart_indexeddb_count: 1`) |
| Teacher Workspace load (`Demo Teacher`) | **PASS** (`true`) |
| Console/script errors captured by harness | **0** (`errors: []`) |

### D. RAG Evaluations (Baseline Preserved + Extended Edge Cases)
- **Corpus scope:** **1 sample chapter PDF (4 pages: `sample_data/engineering_physics_waves_demo.pdf`).**
- **Baseline 24-Q report (preserved intact):** [RAG_EVALUATION_REPORT.md](RAG_EVALUATION_REPORT.md) — Hit@1 `95.0%` (`19/20`), Hit@3 `100.0%` (`20/20`), Keyword Faithfulness `100.0%` (`20/20`), Formula Preservation `100.0%` (`7/7`), Telugu Glossary Coverage `100.0%` (`20/20`), OOS Rejection `100.0%` (`4/4`).
- **Extended 10-Q edge-case & citation check:** [RAG_EVALUATION_EXTENDED_REPORT.md](RAG_EVALUATION_EXTENDED_REPORT.md):
  - Baseline citations verified verbatim in `DocumentPage.extracted_text`: **`56/56` (`100.0%`)**
  - Edge-case citations verified verbatim in PDF: **`20/20` (`100.0%`)**
  - Boundary OOS rejection (`Snell's law`, Telugu `quantum tunneling`): **`2/2`**
  - Ambiguous / partial queries flagged (`partial` or `not_found`): **`3/8`** — honestly records that sparse TF-IDF cannot downgrade mixed queries (e.g., `resonance + RLC circuits`, `doppler + Hubble's law`, `wave velocity + FM bandwidth`) without an LLM entailment check.

### E. Security, Secrets & OCR Checks
- **`.env` check:** Only `.env.example` exists in repo; zero `.env` files committed.
- **Frontend source & built bundle (`frontend/dist/assets/*.js`) scan:** Zero matches for `OPENAI_API_KEY`, `SECRET_KEY`, `sk-proj-`, or `paathasetu-dev-secret`.
- **Intentional prototype disclosure:** `LoginPage.tsx` visibly displays non-production demo account credentials (`student@paathasetu.demo` / `teacher@paathasetu.demo`) for easy live hackathon walkthroughs; documented in `README.md` as requiring removal before production deployment.
- **Tesseract OCR check:** `tesseract` is **not installed** on PATH on this machine. Text-based PDFs work without OCR via `pymupdf`; scanned image-only PDFs fail gracefully with explicit guidance. Windows installation steps added to `README.md`.

### F. Live UI Screenshots Captured (`docs/screenshots/`)
- `01_dashboard.png` (207 KB) — Student Dashboard (embedded in PPT Slide 10)
- `02_learn_mode.png` (200 KB) — Learn Mode with `Explain More Simply` expanded
- `03_ai_tutor.png` (158 KB) — Source-Grounded AI Tutor refusal + supported cards (embedded in PPT Slide 10)
- `04_exam_ready.png` (262 KB) — Exam Ready Mode with `Approved Glossary` vs `Pending Review` badges (embedded in PPT Slide 10)
- `05_offline_learn.png` (210 KB) — Learn Mode running in genuine **Offline Mode** (embedded in PPT Slide 10)
- `06_teacher_workspace.png` (159 KB) — Teacher Review & Glossary Workspace

Visual inspection of all 6 PNGs confirmed crisp Telugu rendering (`Noto Sans Telugu` / system fallback), clean alignment, no overflow clipping, and honest status badges.

---

## 3. Remaining Honest Limitations & Unexecuted Manual Items

1. **Demo video MP4 not yet recorded:** Narration script, timing, and recording checklist are complete in [DEMO_VIDEO_SCRIPT_AND_STORYBOARD.md](DEMO_VIDEO_SCRIPT_AND_STORYBOARD.md), but manual screen recording & MP4 export (< 100 MB, 3–5 min) still needs to be completed.
2. **PPT visual rendering check:** LibreOffice (`soffice`) is not installed on this machine, so the regenerated `PaathaSetu_GHCI_2027_Round2.pptx` was verified programmatically (`12` slides, `4` embedded pictures, `Nirmala UI` set for Telugu text runs) — please open it once in Microsoft PowerPoint before final upload to visually confirm layout and Telugu shaping.
3. **Human Telugu faculty validation pending:** All 18 seeded Telugu explanations in [TELUGU_FACULTY_REVIEW_CHECKLIST.md](TELUGU_FACULTY_REVIEW_CHECKLIST.md) await real faculty review.
4. **No external paid LLM / IndicTrans2 / Tesseract installed locally:** App honestly operates in `DEMO` (LLM/Translation) + `LOCAL` (TF-IDF embeddings) mode.
5. **Single-chapter RAG eval:** Both baseline and extended evaluations test one 4-page demo PDF; multi-chapter faculty PDFs are required for production benchmarking.
6. **Prototype authentication only:** Local SQLite + `scrypt` + HS256 bearer tokens (not institutional SSO/OAuth2 + PostgreSQL).

---

## 4. Final GHCI 2027 Round 2 Readiness Checklist

- [x] Backend tests passing (`11/11`)
- [x] Frontend TypeScript check & production build passing
- [x] Production PWA verified offline (SW v2 activation, offline dashboard reload, offline `/downloads`, offline `/learn` + refresh, full browser restart IndexedDB persistence)
- [x] Baseline RAG report preserved & extended edge-case + verbatim PDF citation check completed
- [x] Telugu faculty review checklist created (honestly marked pending)
- [x] OCR check completed + graceful fallback confirmed + Windows install guide added
- [x] Production `SECRET_KEY` & wildcard CORS validation enforced and tested; zero API keys in frontend bundle
- [x] Real live screenshots captured and embedded in 12-slide PPT (`docs/PaathaSetu_GHCI_2027_Round2.pptx`)
- [x] `README.md` updated with accurate limitations & deployment instructions
- [x] Committed & pushed to `origin/main` *(final step)*
- [ ] **Manual:** Visually spot-check `PaathaSetu_GHCI_2027_Round2.pptx` in PowerPoint
- [ ] **Manual:** Record & export 3–5 min MP4 demo video (< 100 MB) following `DEMO_VIDEO_SCRIPT_AND_STORYBOARD.md`
- [ ] **Manual (if faculty available before deadline):** Complete sign-off in `TELUGU_FACULTY_REVIEW_CHECKLIST.md`
