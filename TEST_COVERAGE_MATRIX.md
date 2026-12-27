# PaathaSetu — Test Coverage Matrix

**Date:** `2026-12-27`

## 1. Frontend Routes Coverage

| Route | Component | Roles Tested | Viewports Tested | Offline Tested | Playwright Status |
|---|---|---|---|---|---|
| `/login` | `LoginPage.tsx` | Unauthenticated, Student, Teacher | 1366×768 | App shell cached | **PASS** |
| `/onboarding` | `OnboardingPage.tsx` | Protected route guard checked | — (seeded users already onboarded) | — | **PARTIAL** (route exists; demo users pre-onboarded) |
| `/dashboard` | `DashboardPage.tsx` | Student | 375×812, 768×1024, 1366×768 | Reload offline **PASS** | **PASS** |
| `/my-learning` | `MyLearningPage.tsx` | Student | 375×812, 768×1024, 1366×768 | — | **PASS** (BUG-07 fixed) |
| `/learn` | `LearnModePage.tsx` | Student | 375×812, 768×1024, 1366×768 | Open + refresh + restart **PASS** | **PASS** |
| `/exam` | `ExamReadyPage.tsx` | Student | 375×812, 768×1024, 1366×768 | Quiz cached inside pack | **PASS** |
| `/tutor` | `AiTutorPage.tsx` | Student | 375×812, 768×1024, 1366×768 | Offline notice verified **PASS** | **PASS** |
| `/downloads` | `DownloadsPage.tsx` | Student | 375×812, 768×1024, 1366×768 | Saved pack visible offline **PASS** | **PASS** |
| `/progress` | `ProgressPage.tsx` | Student | 375×812, 768×1024, 1366×768 | — | **PASS** |
| `/teacher` | `TeacherWorkspacePage.tsx` | Student (restricted), Teacher (full) | 1366×768 | — | **PASS** (BUG-06 fixed) |
| `/settings` | `SettingsPage.tsx` | Student | 375×812, 768×1024, 1366×768 | — | **PASS** |

---

## 2. Backend API Groups Coverage

| API Group | Endpoints | Automated Test Coverage | Auth/RBAC Verified | Status |
|---|---|---|---|---|
| **Health** | `GET /api/health` | `pytest` + live probe (`LIVE-01`) | Public (intentional) | **PASS** |
| **Auth** | `POST /api/auth/login`, `POST /api/auth/register`, `GET /api/auth/me`, `PATCH /api/auth/preferences` | `pytest` + `SEC-01..04` + `BUG-CHECK-EMAIL` | Bearer HS256, public signup forced to `student` | **PASS** (BUG-02, BUG-03 fixed) |
| **Subjects & Glossary** | `GET /api/subjects`, `GET /api/subjects/{id}/chapters`, `GET /api/subjects/{id}/glossary` | `pytest` + `BUG-CHECK-GLOSS` | Authenticated; student glossary filtered to `approved` | **PASS** (BUG-05 fixed) |
| **Documents (PDF)** | `POST /api/documents/upload`, `GET /api/documents`, `GET /api/documents/{id}`, `GET /api/documents/{id}/pages/{page}` | `pytest` + `PDF-BIG`, `PDF-ZERO`, `PDF-SCAN` + UI `PDF-01` | Authenticated; 20MB limit, `%PDF` header, graceful OCR miss | **PASS** (`OCR-01` blocked: no Tesseract) |
| **Lessons** | `GET /api/lessons`, `GET /api/lessons/{id}`, `POST /api/lessons/generate`, `POST /api/lessons/{id}/bookmark` | `pytest` + UI `LEARN-01` | Authenticated | **PASS** |
| **AI Tutor & RAG** | `POST /api/tutor/ask`, `POST /api/tutor/explain-simply`, `GET /api/tutor/history` | `pytest` + `API-02` + `SEC-05/06` + `TUTOR-01` + 24-Q baseline & 10-Q edge-case evals | Authenticated; grounded citations & OOS teacher flag | **PASS** (DEMO/LOCAL TF-IDF mode) |
| **Exam & Quiz** | `POST /api/exam/notes`, `POST /api/exam/questions`, `POST /api/exam/quiz`, `POST /api/exam/quiz/{id}/submit` | `pytest` + `BUG-CHECK-IDEM` + UI `EXAM-01`/`QUIZ-01` | Authenticated; per-user namespaced idempotency | **PASS** (BUG-01 fixed) |
| **Progress & Downloads** | `GET /api/progress`, `POST /api/progress/update`, `POST /api/progress/downloads` | `pytest` + `BUG-CHECK-DL` + UI `QUIZ-01` | Authenticated; authoritative `chapter_id`, 404 on invalid `lesson_id` | **PASS** (BUG-04 fixed) |
| **Teacher Workspace** | `GET /api/teacher/documents`, `POST /api/teacher/reviews`, `GET /api/teacher/glossary`, `POST /api/teacher/glossary`, `GET /api/teacher/flagged-questions`, `POST /api/teacher/flagged-questions/{id}/resolve`, `GET /api/teacher/analytics` | `pytest` + `SEC-RBAC` (×4) + `TEACH-API` + UI `TEACH-01` | Strict `require_teacher` HTTP `403` for students | **PASS** (`DELETE` glossary not implemented) |

---

## 3. Non-Functional Coverage

| Category | Executed Checks | Result |
|---|---|---|
| **Security** | Auth bypass, malformed/tampered tokens, self-role escalation, cross-user quiz collision, CORS evil origin, SQLi, XSS, security headers, bundle secret scan, oversized/fake/empty PDFs | **PASS** (with demo credentials disclosure documented) |
| **Offline PWA** | SW v2 registration, `paathasetu-shell-v2` cache, IndexedDB save, offline `/dashboard` reload, `/downloads`, `/learn` + refresh, full browser restart persistence, reconnect online badge | **PASS** |
| **Responsive** | 8 routes × 3 viewports (`375×812`, `768×1024`, `1366×768`) = **24 route-viewport checks** | **PASS** (BUG-07 fixed) |
| **Accessibility** | Font-size `A+`/`A-`, High Contrast toggle, keyboard Tab focus, `aria-live` status banners, accessible button/nav labels, Telugu `Noto Sans Telugu` readability | **PASS** (automated + visual check; manual screen-reader session not executed) |
