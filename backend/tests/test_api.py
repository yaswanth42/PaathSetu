"""Automated end-to-end backend tests for critical PaathaSetu workflows."""
from __future__ import annotations

import io
import os
import sys
from pathlib import Path

import pymupdf
import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

# Use isolated test SQLite DB
os.environ["DATABASE_URL"] = f"sqlite:///{(Path(__file__).resolve().parent / 'test_paathasetu.db').as_posix()}"
os.environ["AI_MODE"] = "demo"

from app.core.config import get_settings

get_settings.cache_clear()

from app.database.seed import (
    DEMO_STUDENT_EMAIL,
    DEMO_STUDENT_PASSWORD,
    DEMO_TEACHER_EMAIL,
    DEMO_TEACHER_PASSWORD,
)
from app.main import app
from app.database.session import engine


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c
    engine.dispose()
    db_file = Path(__file__).resolve().parent / "test_paathasetu.db"
    if db_file.exists():
        try:
            db_file.unlink()
        except OSError:
            pass


def _auth_header(client: TestClient, email: str, password: str) -> dict:
    resp = client.post("/api/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200, resp.text
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_health_endpoint(client: TestClient):
    resp = client.get("/api/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert data["ai_overall_mode"] in ("DEMO", "LOCAL", "LIVE AI")
    assert "providers" in data


def test_demo_login_and_me(client: TestClient):
    headers = _auth_header(client, DEMO_STUDENT_EMAIL, DEMO_STUDENT_PASSWORD)
    me = client.get("/api/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["role"] == "student"

    bad = client.post("/api/auth/login", json={"email": DEMO_STUDENT_EMAIL, "password": "wrong"})
    assert bad.status_code == 401


def test_subjects_chapters_and_lessons(client: TestClient):
    headers = _auth_header(client, DEMO_STUDENT_EMAIL, DEMO_STUDENT_PASSWORD)
    subjs = client.get("/api/subjects", headers=headers)
    assert subjs.status_code == 200
    physics = next(s for s in subjs.json() if s["code"] == "PHY101")

    chapters = client.get(f"/api/subjects/{physics['id']}/chapters", headers=headers)
    assert chapters.status_code == 200
    ch = chapters.json()[0]

    lessons = client.get(f"/api/lessons?chapter_id={ch['id']}", headers=headers)
    assert lessons.status_code == 200
    assert len(lessons.json()) >= 4
    assert lessons.json()[0]["telugu_simple"]
    assert lessons.json()[0]["exam_notes"]


def test_rag_tutor_supported_and_unsupported_questions(client: TestClient):
    headers = _auth_header(client, DEMO_STUDENT_EMAIL, DEMO_STUDENT_PASSWORD)
    # Supported question (English)
    r_ok = client.post(
        "/api/tutor/ask",
        headers=headers,
        json={"question": "What is frequency and its SI unit?", "chapter_id": 1},
    )
    assert r_ok.status_code == 200
    data_ok = r_ok.json()
    assert data_ok["evidence_status"] in ("supported", "partial")
    assert len(data_ok["citations"]) >= 1
    assert data_ok["citations"][0]["page_number"] >= 1

    # Supported Telugu question
    r_te = client.post(
        "/api/tutor/ask",
        headers=headers,
        json={"question": "తరంగ వేగం సూత్రం మరియు పౌనఃపున్యం వివరించండి", "chapter_id": 1},
    )
    assert r_te.status_code == 200
    assert len(r_te.json()["citations"]) >= 1

    # Out-of-syllabus unsupported question -> MUST NOT hallucinate citations
    r_miss = client.post(
        "/api/tutor/ask",
        headers=headers,
        json={"question": "Explain medieval European feudal taxation systems in 14th century", "chapter_id": 1},
    )
    assert r_miss.status_code == 200
    data_miss = r_miss.json()
    assert data_miss["evidence_status"] == "not_found"
    assert data_miss["citations"] == []
    assert "అందుబాటులో లేదు" in data_miss["answer_te"]


def test_pdf_upload_extraction_and_invalid_handling(client: TestClient):
    headers = _auth_header(client, DEMO_STUDENT_EMAIL, DEMO_STUDENT_PASSWORD)

    # Reject non-PDF
    bad_ext = client.post(
        "/api/documents/upload",
        headers=headers,
        files={"file": ("notes.txt", b"hello world", "text/plain")},
    )
    assert bad_ext.status_code == 400

    # Reject corrupted fake PDF header
    bad_pdf = client.post(
        "/api/documents/upload",
        headers=headers,
        files={"file": ("fake.pdf", b"not a real pdf", "application/pdf")},
    )
    assert bad_pdf.status_code == 400

    # Upload real generated 1-page PDF
    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text(
        (50, 80),
        "Resonance and Simple Harmonic Motion\n"
        "Simple harmonic motion occurs when restoring force is proportional to displacement.\n"
        "Frequency is the number of oscillations per second measured in Hertz (Hz).\n"
        "Formula: f = 1 / T and v = f * lambda.",
    )
    pdf_bytes = doc.tobytes()
    doc.close()

    up = client.post(
        "/api/documents/upload",
        headers=headers,
        data={"title": "Test Uploaded Notes", "chapter_id": "1"},
        files={"file": ("test_shm.pdf", io.BytesIO(pdf_bytes), "application/pdf")},
    )
    assert up.status_code == 201, up.text
    uploaded = up.json()
    assert uploaded["processing_status"] == "ready"
    assert uploaded["page_count"] == 1
    assert "Resonance" in uploaded["pages"][0]["extracted_text"]

    # Generate lesson from uploaded PDF page
    gen = client.post(
        "/api/lessons/generate",
        headers=headers,
        json={"chapter_id": 1, "document_id": uploaded["id"], "page_number": 1},
    )
    assert gen.status_code == 201, gen.text
    assert gen.json()["document_id"] == uploaded["id"]


def test_exam_quiz_misconception_and_idempotent_sync(client: TestClient):
    headers = _auth_header(client, DEMO_STUDENT_EMAIL, DEMO_STUDENT_PASSWORD)
    quiz_resp = client.post("/api/exam/quiz", headers=headers, json={"chapter_id": 1, "mode": "exam"})
    assert quiz_resp.status_code == 200
    quiz = quiz_resp.json()
    assert len(quiz["questions"]) >= 4

    # Intentionally pick a wrong answer for Q1 to verify misconception feedback
    answers = [
        {"question_id": q["id"], "selected_answer": "meter (m)" if idx == 0 else "Perpendicular to wave propagation"}
        for idx, q in enumerate(quiz["questions"])
    ]
    sub1 = client.post(
        f"/api/exam/quiz/{quiz['id']}/submit",
        headers=headers,
        json={"answers": answers, "time_spent_seconds": 45, "client_submission_id": "sync-test-uuid-001"},
    )
    assert sub1.status_code == 200
    s1 = sub1.json()
    assert s1["feedback"][0]["is_correct"] is False
    assert s1["feedback"][0]["misconception_note_te"]

    # Resubmit same client_submission_id -> must skip duplicate
    sub2 = client.post(
        f"/api/exam/quiz/{quiz['id']}/submit",
        headers=headers,
        json={"answers": answers, "time_spent_seconds": 45, "client_submission_id": "sync-test-uuid-001"},
    )
    assert sub2.status_code == 200
    assert sub2.json()["duplicate_skipped"] is True


def test_progress_and_bookmark(client: TestClient):
    headers = _auth_header(client, DEMO_STUDENT_EMAIL, DEMO_STUDENT_PASSWORD)
    bm = client.post("/api/lessons/1/bookmark", headers=headers)
    assert bm.status_code == 200
    assert "bookmarked" in bm.json()

    upd = client.post(
        "/api/progress/update",
        headers=headers,
        json={"chapter_id": 1, "lesson_id": 1, "status": "completed", "completion_percent": 100, "time_spent_seconds": 120, "last_mode": "learn"},
    )
    assert upd.status_code == 200
    assert upd.json()["status"] == "completed"

    prog = client.get("/api/progress", headers=headers)
    assert prog.status_code == 200
    assert prog.json()["completed_lessons"] >= 1


def test_explain_more_simply_and_security_headers(client: TestClient):
    headers = _auth_header(client, DEMO_STUDENT_EMAIL, DEMO_STUDENT_PASSWORD)
    h = client.get("/api/health")
    assert h.headers.get("x-content-type-options") == "nosniff"
    assert h.headers.get("x-frame-options") == "DENY"

    res = client.post(
        "/api/tutor/explain-simply",
        headers=headers,
        json={
            "concept_title": "Wave Motion",
            "original_english": "Wave motion is the propagation of a disturbance transferring energy without net matter transport.",
            "chapter_id": 1,
            "lesson_id": 1,
        },
    )
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["simpler_telugu"]
    assert body["real_world_example_te"]
    assert len(body["step_by_step"]) >= 1
    assert body["follow_up_question_en"]


def test_telugu_oos_rejection_and_progress_integrity(client: TestClient):
    headers = _auth_header(client, DEMO_STUDENT_EMAIL, DEMO_STUDENT_PASSWORD)
    oos = client.post(
        "/api/tutor/ask",
        headers=headers,
        json={"question": "మొక్కల్లో కిరణజన్య సంయోగక్రియ (photosynthesis) ఎలా జరుగుతుంది?", "chapter_id": 1},
    )
    assert oos.status_code == 200
    assert oos.json()["evidence_status"] == "not_found"
    assert oos.json()["citations"] == []
    assert "అందుబాటులో లేదు" in oos.json()["answer_te"]

    # Client sends bogus chapter_id=999 -> backend must enforce authoritative lesson.chapter_id (1)
    upd = client.post(
        "/api/progress/update",
        headers=headers,
        json={"chapter_id": 999, "lesson_id": 1, "status": "in_progress", "completion_percent": 75, "time_spent_seconds": 30, "last_mode": "learn"},
    )
    assert upd.status_code == 200
    assert upd.json()["lesson_id"] == 1


def test_guest_access_tutor_history_delete_and_removed_teacher_routes(client: TestClient):
    # Removed teacher endpoints return 404
    student_headers = _auth_header(client, DEMO_STUDENT_EMAIL, DEMO_STUDENT_PASSWORD)
    assert client.get("/api/teacher/documents", headers=student_headers).status_code == 404
    assert client.get("/api/teacher/glossary").status_code == 404

    # Guest access allowed on reading & AI Tutor ask, denied on private account endpoints
    assert client.get("/api/subjects").status_code == 200
    assert client.get("/api/lessons?chapter_id=1").status_code == 200
    guest_ask = client.post("/api/tutor/ask", json={"question": "What is frequency?", "chapter_id": 1})
    assert guest_ask.status_code == 200
    assert guest_ask.json()["evidence_status"] in ("supported", "partial")
    assert client.get("/api/tutor/history").status_code == 401
    assert client.get("/api/progress").status_code == 401

    # Authenticated tutor history delete & clear endpoints (scoped per user)
    ask = client.post("/api/tutor/ask", headers=student_headers, json={"question": "Define amplitude", "chapter_id": 1})
    assert ask.status_code == 200
    rec_id = ask.json()["id"]
    assert rec_id > 0

    del_one = client.delete(f"/api/tutor/history/{rec_id}", headers=student_headers)
    assert del_one.status_code == 200
    assert del_one.json()["deleted"] is True
    assert client.delete(f"/api/tutor/history/{rec_id}", headers=student_headers).status_code == 404

    clr = client.delete("/api/tutor/history", headers=student_headers)
    assert clr.status_code == 200
    assert clr.json()["cleared"] is True
    assert client.get("/api/tutor/history", headers=student_headers).json() == []


def test_production_security_validation():
    from types import SimpleNamespace
    from app.main import validate_runtime_security

    # Insecure default SECRET_KEY in production must raise
    with pytest.raises(RuntimeError):
        validate_runtime_security(
            SimpleNamespace(
                ENVIRONMENT="production",
                SECRET_KEY="paathasetu-dev-secret-change-in-production",
                cors_origin_list=["https://paathasetu.example"],
            )
        )

    # Wildcard CORS in production must raise
    with pytest.raises(RuntimeError):
        validate_runtime_security(
            SimpleNamespace(
                ENVIRONMENT="production",
                SECRET_KEY="a" * 32,
                cors_origin_list=["*"],
            )
        )

    # Strong secret + explicit origins in production passes
    validate_runtime_security(
        SimpleNamespace(
            ENVIRONMENT="production",
            SECRET_KEY="s" * 32,
            cors_origin_list=["https://paathasetu.example"],
        )
    )


def test_qa_regression_fixes(client: TestClient):
    # 1. Invalid email rejected on register (422)
    bad_email = client.post(
        "/api/auth/register",
        json={"name": "Bad Email", "email": "not-an-email", "password": "Password@123"},
    )
    assert bad_email.status_code == 422

    # 2. Public registration cannot self-escalate to teacher role
    self_reg = client.post(
        "/api/auth/register",
        json={"name": "Reg Student", "email": "reg_student@test.local", "password": "Password@123", "role": "teacher"},
    )
    assert self_reg.status_code == 201
    assert self_reg.json()["user"]["role"] == "student"
    s2_headers = {"Authorization": f"Bearer {self_reg.json()['access_token']}"}

    # 3. Cross-user quiz client_submission_id isolation
    st_headers = _auth_header(client, DEMO_STUDENT_EMAIL, DEMO_STUDENT_PASSWORD)
    quiz = client.post("/api/exam/quiz", headers=st_headers, json={"chapter_id": 1, "mode": "exam"}).json()
    sub1 = client.post(
        f"/api/exam/quiz/{quiz['id']}/submit",
        headers=st_headers,
        json={
            "answers": [{"question_id": quiz["questions"][0]["id"], "selected_answer": "Hertz (Hz)"}],
            "time_spent_seconds": 15,
            "client_submission_id": "cross-user-iso-key",
        },
    )
    sub2 = client.post(
        f"/api/exam/quiz/{quiz['id']}/submit",
        headers=s2_headers,
        json={
            "answers": [{"question_id": quiz["questions"][0]["id"], "selected_answer": "meter (m)"}],
            "time_spent_seconds": 15,
            "client_submission_id": "cross-user-iso-key",
        },
    )
    assert sub1.status_code == 200 and sub2.status_code == 200
    assert sub2.json()["duplicate_skipped"] is False
    assert sub2.json()["attempt_id"] != sub1.json()["attempt_id"]

    # 4. Nonexistent lesson_id on /api/progress/downloads returns 404 (not 500 IntegrityError)
    missing_dl = client.post(
        "/api/progress/downloads",
        headers=st_headers,
        json={"lesson_id": 99999, "chapter_id": 999, "pack_size_kb": 10},
    )
    assert missing_dl.status_code == 404

    # 5. Student glossary endpoint exposes only approved terms
    gl = client.get("/api/subjects/1/glossary", headers=st_headers)
    assert gl.status_code == 200
    assert all(t["status"] == "approved" for t in gl.json())
