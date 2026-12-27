# PaathaSetu — End-to-End (E2E) Test Report

**Testing Date:** `2026-12-27`
**Environment:** Windows 11, PowerShell 5.1, Python `3.13.14` (`backend/.venv`), Node `v22.17.0`, FastAPI (`http://127.0.0.1:8000`), Vite Production Preview (`http://localhost:4173` proxying `/api` → `8000`), AI Mode: `DEMO` (`LOCAL` TF-IDF embeddings), Tesseract OCR: **unavailable**.
**Browser & Viewports:** Google Chrome (headless via `@playwright/test`, `channel: 'chrome'`), tested at **Mobile `375×812`**, **Tablet `768×1024`**, and **Desktop `1366×768`**.
**Tested Roles:** Unauthenticated, **Student** (`student@paathasetu.demo`), **Teacher / Faculty** (`teacher@paathasetu.demo`), plus synthetic test student (`reg_student@test.local` / `student2@test.local` in isolated test DB).

---

## Executed Test Cases

### A. Playwright Browser E2E Suite (`frontend/tests/e2e/paathasetu.spec.ts` — `8 passed`, `54.6s`)

| Test ID | Module | Steps Executed | Expected Result | Actual Result | Status | Evidence |
|---|---|---|---|---|---|---|
| `AUTH-01..06` | Authentication & Protected Routes | Visit `/dashboard`, `/teacher`, `/learn` logged out → test invalid email (`not-an-email`) & empty fields → wrong password → valid student login → reload → logout → revisit `/dashboard`. | Redirects to `/login` when logged out; HTML5 rejects invalid/empty email; 401 message shown; valid login persists on reload; logout locks routes. | All assertions passed (`3.5s`); zero unexpected console errors. | **PASS** | `docs/qa_screenshots/qa_01_student_dashboard.png` |
| `DASH-01` | Student Dashboard | Check KPIs (`Completed Lessons`, `Saved Offline`, `Recommended Next`), subject card (`Engineering Physics`). | Live backend metrics & cards visible. | Rendered cleanly without errors. | **PASS** | `docs/qa_screenshots/qa_01_student_dashboard.png` |
| `LEARN-01` | Learn Mode & A11y | Open `/learn`, verify EN/TE rendering, toggle `Detailed`/`Simple`, test `A+`/`A-` font controls, toggle `Contrast` mode, check `Play Audio`, run `Explain More Simply`, switch to Page 2 (`v = fλ`). | Bilingual content toggles cleanly; font/contrast apply; audio button & simplified view retain English technical terms. | All assertions passed (`3.5s`). | **PASS** | `docs/qa_screenshots/qa_02_learn_high_contrast.png` |
| `PDF-01` | PDF Upload & Validation (UI) | Upload `bad_notes.txt` → upload renamed non-PDF `fake_renamed.pdf` → verify existing demo PDF card stays intact. | Both rejected with clear error banners; existing demo PDF untouched. | Rejected cleanly (`2.0s`); demo PDF intact. | **PASS** | `docs/qa_screenshots/qa_03_my_learning_pdf_validation.png` |
| `TUTOR-01` | AI Tutor / RAG (UI) | Ask Telugu (`తరంగ వేగం సూత్రం వివరించండి`), mixed Telugu+English (`ఈ Frequency concept...`), out-of-syllabus (`medieval feudal taxation laws`), click `Explain More Simply`. | Supported EN/TE citations shown; OOS refused with Telugu+English message & `Flagged for Teacher Review`; simplified view opens. | All assertions passed (`4.0s`). | **PASS** | `docs/qa_screenshots/qa_04_ai_tutor.png` |
| `EXAM-01` & `QUIZ-01` | Exam Ready, Quiz & Progress | Check revision summary, `Approved Glossary` vs `Pending Review`, formulas, Short/Long Qs tab → blank quiz blocked → submit mixed quiz (1 wrong, 1 right) → verify Telugu misconception note → check `/progress` after reload. | Blank guard works; score & misconception feedback show; progress persists across refresh. | All assertions passed (`4.5s`). | **PASS** | `docs/qa_screenshots/qa_05_quiz_feedback.png` |
| `TEACH-01` & `RBAC-01` | Teacher Workspace & RBAC | Student fetches `/api/teacher/documents` (expect 403), opens `/teacher` (expect `Access Restricted`, zero Approve buttons, zero auto-login switch) → sign out → Teacher login → add glossary term `QA Test Interference` → open Flagged Questions tab. | Student blocked at API & UI; teacher manages glossary & views flagged queue. | All assertions passed (`3.6s`). | **PASS** | `docs/qa_screenshots/qa_06_student_teacher_restricted.png`, `docs/qa_screenshots/qa_07_teacher_workspace.png` |
| `RESP-01` & `A11Y-01` | Responsive & Keyboard A11y | Visit 8 routes (`/dashboard`, `/my-learning`, `/learn`, `/exam`, `/tutor`, `/downloads`, `/progress`, `/settings`) at `375×812`, `768×1024`, `1366×768`; check body text, horizontal overflow, console errors, failed requests, Tab keyboard focus. | Zero blank screens, zero horizontal overflow, zero unexpected console/network errors, visible keyboard focus. | **PASS** after fixing BUG-07 (`/my-learning` mobile overflow `570px → <= 375px`) (`20.0s`). | `docs/qa_screenshots/qa_08_mobile_learn.png` |
| `PWA-OFFLINE-01` | Production PWA Offline | Launch persistent Chrome → confirm SW v2 `activated` + `paathasetu-shell-v2` cache → Save Offline → `setOffline(true)` → open `/dashboard`, `/downloads`, `/learn` + `reload()` → check `/tutor` offline notice → **close & relaunch Chrome offline** → verify `/learn` persists → reconnect `setOffline(false)` → check `Online`. | App shell & saved lesson work offline across reload AND full browser restart; reconnect restores `Online`. | All assertions passed (`8.1s`). | Verified in Playwright trace |

### B. API, Security & PDF Edge-Case Suite (`qa_api_and_security_suite.py` — `22 PASS, 0 FAIL` after fixes)

| Test ID | Area | Check Executed | Initial Run | After Fix | Status |
|---|---|---|---|---|---|
| `LIVE-01` | Live Backend | `GET http://127.0.0.1:8000/api/health` + security headers | `200`, `nosniff`, `DENY` | `200`, `nosniff`, `DENY` | **PASS** |
| `SEC-01` | Auth | `GET /api/auth/me` without token | `401` | `401` | **PASS** |
| `SEC-02` | Auth | `GET /api/auth/me` malformed token | `401` | `401` | **PASS** |
| `SEC-03` | Auth | `GET /api/auth/me` tampered HS256 signature | `401` | `401` | **PASS** |
| `API-01` | Validation | Malformed JSON body on `/api/auth/login` | `422` | `422` | **PASS** |
| `BUG-CHECK-EMAIL` | Validation | `POST /api/auth/register` with `email='not-an-email'` | **FAIL (`201`)** | `422` | **PASS** |
| `SEC-04` | RBAC | `POST /api/auth/register` with `role='teacher'` | **FAIL (`201`, `teacher`)** | `201`, forced `role='student'` | **PASS** |
| `BUG-CHECK-IDEM` | Isolation | Student 2 reusing Student 1's `client_submission_id` | **FAIL (leaked score `20.0`)** | `duplicate_skipped=False`, isolated | **PASS** |
| `BUG-CHECK-DL` | Integrity | `POST /api/progress/downloads` nonexistent `lesson_id=99999` | **FAIL (HTTP `500` `IntegrityError`)** | `404` | **PASS** |
| `BUG-CHECK-GLOSS` | Integrity | `GET /api/subjects/1/glossary` as student | **FAIL (`['approved','pending_review']`)** | `['approved']` only | **PASS** |
| `SEC-RBAC` (×4) | RBAC | Student GET `/api/teacher/{documents,glossary,flagged-questions,analytics}` | `403` (×4) | `403` (×4) | **PASS** |
| `SEC-05` | SQLi | `' OR 1=1; DROP TABLE users; --` into `/api/tutor/ask` | `200`, DB intact | `200`, DB intact | **PASS** |
| `SEC-06` | XSS | `<script>alert(1)</script> frequency?` into `/api/tutor/ask` | `200`, `application/json` | `200`, `application/json` | **PASS** |
| `API-02` | Validation | Empty `""` & `2500`-char question on `/api/tutor/ask` | `422` / `422` | `422` / `422` | **PASS** |
| `PDF-BIG` | Upload | 21 MB PDF exceeding 20 MB limit | `413` | `413` | **PASS** |
| `PDF-ZERO` | Upload | 0-byte empty PDF | `400` | `400` | **PASS** |
| `PDF-SCAN` | Upload | Image-only PDF without Tesseract installed | `201`, `status=failed`, clear Tesseract msg | `201`, `status=failed`, clear Tesseract msg | **PASS** |
| `SEC-07` | CORS | Preflight from `https://evil.example` | `ACAO: None` | `ACAO: None` | **PASS** |
| `TEACH-API` | Teacher | Teacher GET analytics & POST glossary upsert | `200` / `200` | `200` / `200` | **PASS** |

### C. Backend Automated Pytest Suite (`backend/tests/test_api.py` — `12 passed, 0 failed`, `4.42s`)
Includes new `test_qa_regression_fixes` covering all 5 backend bug fixes permanently.

### D. Blocked / Not Applicable Tests
| Test ID | Feature | Status | Reason |
|---|---|---|---|
| `OCR-01` | Actual Tesseract OCR text extraction of scanned image PDF | **BLOCKED** | Tesseract OCR binary (`eng+tel`) is not installed on this host machine. Graceful failure (`PDF-SCAN`) **PASS**. |
| `VOICE-01` | Live Telugu microphone speech-to-text | **BLOCKED** | No physical microphone in headless CI environment. Automatic text-input fallback & TTS button rendering verified. |
| `TEACH-DEL-01` | Delete glossary term | **BLOCKED (Not Implemented)** | `backend/app/api/teacher.py` supports create/edit/approve/reject upsert only; no `DELETE` endpoint exists. |
| `RAG-LLM-01` | Live neural LLM / IndicTrans2 translation quality | **BLOCKED** | No paid LLM or IndicTrans2 API key configured; system truthfully operates in `DEMO` + `LOCAL` TF-IDF mode. |
| `HUMAN-TE-01` | Human faculty Telugu linguistic sign-off | **BLOCKED** | Pending external faculty reviewer (`docs/TELUGU_FACULTY_REVIEW_CHECKLIST.md`). |
