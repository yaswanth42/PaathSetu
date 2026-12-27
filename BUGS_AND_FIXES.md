# PaathaSetu — Bugs Discovered & Fixes Applied

All **7 confirmed bugs** below were reproduced on the actual running application or isolated API/Playwright test suite, fixed with minimal targeted changes, and re-verified with regression tests.

---

| Bug ID | Severity | Affected Component | Description & Root Cause | Fix Applied | Regression Test Result |
|---|---|---|---|---|---|
| **BUG-01** | **High** (Security / Data Isolation) | `backend/app/api/exam.py` (`POST /api/exam/quiz/{quiz_id}/submit`) | `QuizAttempt.client_submission_id` was looked up globally without filtering by `user_id == current_user.id` AND had a global `UNIQUE` index in SQLite. If Student 2 reused/collided with Student 1's `client_submission_id`, Student 2 received Student 1's score (`20.0`) with `duplicate_skipped=True`. | Namespaced `client_submission_id` per user (`f"u{current_user.id}:{raw_id}"`) and filtered query by both `user_id == current_user.id` and `client_submission_id == scoped_id`. Zero schema migration required. | **PASS** (`BUG-CHECK-IDEM` + `test_qa_regression_fixes`) |
| **BUG-02** | **High** (Security / Privilege Escalation) | `backend/app/api/auth.py` (`POST /api/auth/register`) & `frontend/src/pages/LoginPage.tsx` | Public self-registration accepted `role="teacher"`, allowing any anonymous user to register as a teacher and access `/api/teacher/*` endpoints (analytics, lesson approvals, glossary overrides). | Hard-enforced `role="student"` on public `/api/auth/register`. Replaced signup role dropdown in `LoginPage.tsx` with a clear notice that faculty accounts are provisioned (seeded `Demo Teacher` sign-in button retained for live demos). | **PASS** (`SEC-04` + `test_qa_regression_fixes`) |
| **BUG-03** | **Medium** (Input Validation) | `backend/app/schemas/schemas.py` (`RegisterRequest`) | `email` only enforced `min_length=4`, allowing invalid emails like `"not-an-email"` to register with HTTP `201`. | Added `@field_validator("email")` enforcing standard email format (`^[^@\s]+@[^@\s]+\.[^@\s]+$`), returning clean HTTP `422`. | **PASS** (`BUG-CHECK-EMAIL` + `test_qa_regression_fixes`) |
| **BUG-04** | **High** (Crash / HTTP 500) | `backend/app/api/progress.py` (`POST /api/progress/downloads`) | Submitting a nonexistent `lesson_id` bypassed validation and triggered an unhandled `sqlite3.IntegrityError: FOREIGN KEY constraint failed` (**HTTP `500`**). | Verified `Lesson` exists before write (returns clean HTTP `404`) and derived authoritative `chapter_id = lesson.chapter_id`. | **PASS** (`BUG-CHECK-DL` + `test_qa_regression_fixes`) |
| **BUG-05** | **Medium** (Workflow / Data Exposure) | `backend/app/api/subjects.py` (`GET /api/subjects/{id}/glossary`) | Student-facing glossary endpoint returned unapproved (`pending_review`) terms alongside `approved` terms. | Filtered query to `GlossaryTerm.status == "approved"` for non-teacher users; teachers retain full access on `/api/teacher/glossary`. | **PASS** (`BUG-CHECK-GLOSS` + `test_qa_regression_fixes`) |
| **BUG-06** | **Medium** (UI RBAC / Credential Hygiene) | `frontend/src/pages/TeacherWorkspacePage.tsx` | When a student navigated to `/teacher`, the page rendered a `"Switch to Demo Teacher Account"` button calling `login('teacher@paathasetu.demo', 'DemoTeacher@2026')` right inside the authenticated workspace. | Removed the auto-switch button and hardcoded teacher password from `TeacherWorkspacePage.tsx`; rendered a clean `"Access Restricted — Faculty Only"` screen linking back to `/dashboard`. | **PASS** (`TEACH-01 & RBAC-01` Playwright spec + screenshot `qa_06_student_teacher_restricted.png`) |
| **BUG-07** | **Medium** (Mobile Responsive UI) | `frontend/src/pages/MyLearningPage.tsx` & `frontend/src/layouts/AppLayout.tsx` | At Mobile `375×812`, `/my-learning` overflowed horizontally (`scrollWidth = 570px > 375px`) because grid `<Card>` containers lacked `min-w-0`. | Added `min-w-0` / `overflow-hidden` to grid cards in `MyLearningPage.tsx` and `min-w-0 overflow-x-hidden` to `<main>` in `AppLayout.tsx`. | **PASS** (`RESP-01 & A11Y-01` — all 8 routes × 3 viewports pass with zero overflow) |

---

## Test-Side Selector Fixes (Not Application Bugs)
During initial Playwright execution, 4 assertions failed solely due to strict-mode/timing selectors in the new test script:
- `LEARN-01`: `/Electromagnetic Waves|యానకం అవసరం/` matched 2 visible elements → scoped with `.first()`.
- `PDF-01`: `/Waves & Wave Motion/` matched hidden `<option>` inside `<select>` → asserted visible document card title.
- `TUTOR-01`: Cleared input while query 1 was still in-flight (button disabled) → waited for input reset/button enabled.
- `EXAM-01`: `getByRole('link', { name: 'Exam Ready' })` matched both sidebar and Dashboard CTA → scoped to `Main navigation`.

## Known Non-Bug Limitations Logged (Not Changed)
- `DemoTeacher@2026` remains in `LoginPage.tsx` (and thus the built `index-*.js` bundle) solely for the **Quick Demo Teacher** button on `/login`. Remove demo buttons/credentials before any real institutional deployment.
- No `DELETE` endpoint exists for glossary terms (only create/edit/approve/reject upsert).
- Running Playwright `TEACH-01` against the live local SQLite demo DB inserted a synthetic glossary term `"QA Test Interference"` (`is_demo=0`, id `11`). **Cleaned up** after final regression testing (deleted `1` row; all `10` genuine seeded glossary terms and both demo accounts remain intact and verified).
