"""Generates docs/PaathaSetu_GHCI_2027_Round2.pptx — a clean 12-slide Round 2 deck."""
from __future__ import annotations

from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN
from pptx.util import Inches, Pt

# Theme palette (matches PaathaSetu web app: Indigo + Teal + Slate)
INDIGO = RGBColor(0x4F, 0x46, 0xE5)
INDIGO_DARK = RGBColor(0x31, 0x2E, 0x81)
TEAL = RGBColor(0x0D, 0x94, 0x88)
TEAL_LIGHT = RGBColor(0xCC, 0xFB, 0xF1)
BG_LIGHT = RGBColor(0xF8, 0xFA, 0xFC)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
SLATE_900 = RGBColor(0x0F, 0x17, 0x2A)
SLATE_700 = RGBColor(0x33, 0x41, 0x55)
SLATE_500 = RGBColor(0x64, 0x74, 0x8B)
AMBER_BG = RGBColor(0xFF, 0xFB, 0xEB)
AMBER_TXT = RGBColor(0x92, 0x40, 0x0E)
INDIGO_SOFT = RGBColor(0xEE, 0xF2, 0xFF)
TEAL_SOFT = RGBColor(0xF0, 0xFD, 0xFA)


def set_bg(slide, color):
    bg = slide.background
    fill = bg.fill
    fill.solid()
    fill.fore_color.rgb = color


def add_header(slide, category: str, title: str, slide_num: int):
    # Top accent bar
    bar = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0), Inches(0), Inches(13.333), Inches(0.1))
    bar.fill.solid()
    bar.fill.fore_color.rgb = INDIGO
    bar.line.fill.background()

    tb = slide.shapes.add_textbox(Inches(0.7), Inches(0.32), Inches(10), Inches(0.35))
    tf = tb.text_frame
    p = tf.paragraphs[0]
    p.text = category.upper()
    p.font.size = Pt(11)
    p.font.bold = True
    p.font.color.rgb = TEAL

    tb2 = slide.shapes.add_textbox(Inches(0.7), Inches(0.62), Inches(11.6), Inches(0.7))
    tf2 = tb2.text_frame
    p2 = tf2.paragraphs[0]
    p2.text = title
    p2.font.size = Pt(28)
    p2.font.bold = True
    p2.font.color.rgb = SLATE_900

    # Footer
    ft = slide.shapes.add_textbox(Inches(0.7), Inches(7.02), Inches(11.9), Inches(0.3))
    fp = ft.text_frame.paragraphs[0]
    fp.text = f"PaathaSetu — Team DUAL LENS | GHCI Round 2 Submission  |  Slide {slide_num} of 12"
    fp.font.size = Pt(9.5)
    fp.font.color.rgb = SLATE_500


def add_card(slide, left, top, width, height, title: str, bullets: list[str], fill_color=WHITE, border_color=RGBColor(0xE2, 0xE8, 0xF0), accent=INDIGO):
    shape = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(left), Inches(top), Inches(width), Inches(height))
    shape.fill.solid()
    shape.fill.fore_color.rgb = fill_color
    shape.line.color.rgb = border_color
    shape.line.width = Pt(1.2)
    shape.adjustments[0] = 0.05

    tb = slide.shapes.add_textbox(Inches(left + 0.25), Inches(top + 0.2), Inches(width - 0.5), Inches(height - 0.35))
    tf = tb.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.text = title
    p.font.size = Pt(16)
    p.font.bold = True
    p.font.color.rgb = accent
    p.space_after = Pt(8)

    for b in bullets:
        bp = tf.add_paragraph()
        bp.text = f"•  {b}"
        if any("\u0C00" <= ch <= "\u0C7F" for ch in b):
            bp.font.name = "Nirmala UI"
        bp.font.size = Pt(13)
        bp.font.color.rgb = SLATE_700
        bp.space_after = Pt(6)


def add_flow_box(slide, left, top, width, height, label: str, sub: str, color):
    box = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(left), Inches(top), Inches(width), Inches(height))
    box.fill.solid()
    box.fill.fore_color.rgb = color
    box.line.fill.background()
    box.adjustments[0] = 0.1
    tf = box.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.text = label
    p.alignment = PP_ALIGN.CENTER
    p.font.size = Pt(13)
    p.font.bold = True
    p.font.color.rgb = WHITE
    if sub:
        p2 = tf.add_paragraph()
        p2.text = sub
        p2.alignment = PP_ALIGN.CENTER
        p2.font.size = Pt(10)
        p2.font.color.rgb = TEAL_LIGHT


def build_deck(output_path: Path):
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    blank = prs.slide_layouts[6]

    # ---------- SLIDE 1: TITLE ----------
    s1 = prs.slides.add_slide(blank)
    set_bg(s1, INDIGO_DARK)
    accent = s1.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0), Inches(6.7), Inches(13.333), Inches(0.8))
    accent.fill.solid()
    accent.fill.fore_color.rgb = TEAL
    accent.line.fill.background()

    tb = s1.shapes.add_textbox(Inches(0.9), Inches(1.5), Inches(11.5), Inches(4.5))
    tf = tb.text_frame
    tf.word_wrap = True
    p0 = tf.paragraphs[0]
    p0.text = "GHCI 2027 · ROUND 2 · PROBLEM STATEMENT 2: ACCESSIBLE LEARNING"
    p0.font.size = Pt(13)
    p0.font.bold = True
    p0.font.color.rgb = TEAL_LIGHT
    p0.space_after = Pt(18)

    p1 = tf.add_paragraph()
    p1.text = "PaathaSetu (పాఠసేతు)"
    p1.font.name = "Nirmala UI"
    p1.font.size = Pt(52)
    p1.font.bold = True
    p1.font.color.rgb = WHITE
    p1.space_after = Pt(12)

    p2 = tf.add_paragraph()
    p2.text = "Offline-Friendly, Telugu-First AI Learning Companion"
    p2.font.size = Pt(26)
    p2.font.color.rgb = RGBColor(0xE0, 0xE7, 0xFF)
    p2.space_after = Pt(28)

    p3 = tf.add_paragraph()
    p3.text = "Turning translation into understanding, and understanding into exam success —\nwithout forcing students to choose between their home language and academic vocabulary."
    p3.font.size = Pt(17)
    p3.font.color.rgb = RGBColor(0xCB, 0xD5, 0xE1)

    ft = s1.shapes.add_textbox(Inches(0.9), Inches(6.85), Inches(11.5), Inches(0.5))
    fp = ft.text_frame.paragraphs[0]
    fp.text = "Team: DUAL LENS   |   Team Lead: Dandu Yaswanth Kumar   |   Working Prototype Ready"
    fp.font.size = Pt(14)
    fp.font.bold = True
    fp.font.color.rgb = WHITE

    # ---------- SLIDE 2: PROBLEM STATEMENT ----------
    s2 = prs.slides.add_slide(blank)
    set_bg(s2, BG_LIGHT)
    add_header(s2, "01 · Problem Statement", "The Barrier Is Language, Not Ability", 2)
    add_card(
        s2, 0.7, 1.65, 5.7, 4.9,
        "What Happens Today",
        [
            "First-generation Telugu-medium students enter government polytechnic and degree colleges.",
            "Core STEM textbooks, lecture slides, and university exams are delivered exclusively in academic English.",
            "Students grasp physics & engineering concepts effortlessly when explained in Telugu, yet freeze when reading dense English paragraphs.",
            "Generic translation apps replace exact exam terminology (e.g., Frequency, Wavelength), hurting written exam scores.",
        ],
        accent=INDIGO,
    )
    add_card(
        s2, 6.8, 1.65, 5.8, 4.9,
        "Consequences for Learners",
        [
            "Rote memorization replaces conceptual understanding.",
            "Limited internet connectivity on low-end Android phones blocks cloud-only AI tutors.",
            "Generic chatbots hallucinate outside the syllabus and invent unreliable answers.",
            "Teachers lack tools to review and standardize Telugu technical terminology before students learn from it.",
        ],
        fill_color=AMBER_BG,
        border_color=RGBColor(0xFC, 0xD3, 0x4D),
        accent=AMBER_TXT,
    )

    # ---------- SLIDE 3: TARGET USERS & CHALLENGES ----------
    s3 = prs.slides.add_slide(blank)
    set_bg(s3, BG_LIGHT)
    add_header(s3, "02 · Target Users", "Built for Telugu-Medium STEM Classrooms", 3)
    add_card(s3, 0.7, 1.7, 3.8, 4.7, "First-Year Students", [
        "Government polytechnic & B.Tech/degree learners.",
        "Often studying on budget smartphones with intermittent Wi-Fi.",
        "Need simple Telugu concept clarity while preparing to answer exams in English.",
    ], accent=INDIGO)
    add_card(s3, 4.75, 1.7, 3.8, 4.7, "Visually Impaired / Audio Learners", [
        "Benefit from adjustable text sizing (14–22px) and high-contrast UI.",
        "Keyboard navigation and screen-reader labels built in.",
        "Optional read-aloud audio explanations with playback speed control.",
    ], fill_color=TEAL_SOFT, border_color=TEAL_LIGHT, accent=TEAL)
    add_card(s3, 8.8, 1.7, 3.8, 4.7, "Faculty / Teachers", [
        "Upload approved chapter PDFs directly into the system.",
        "Curate and approve subject glossaries that override auto translations.",
        "Review AI-flagged out-of-syllabus or uncertain student questions.",
    ], accent=INDIGO)

    # ---------- SLIDE 4: PROPOSED SOLUTION ----------
    s4 = prs.slides.add_slide(blank)
    set_bg(s4, BG_LIGHT)
    add_header(s4, "03 · Proposed Solution", "PaathaSetu: Two Connected Modes + Grounded AI + Offline PWA", 4)
    add_card(s4, 0.7, 1.7, 5.75, 2.35, "1. Learn Mode (Comprehension First)", [
        "Simple & detailed Telugu explanations paired with original English.",
        "Difficult terms, everyday analogies, worked numericals & audio.",
        "Bookmark and save complete lesson packs for offline study.",
    ], fill_color=INDIGO_SOFT, border_color=INDIGO, accent=INDIGO)
    add_card(s4, 6.8, 1.7, 5.8, 2.35, "2. Exam Ready Mode (Assessment First)", [
        "Preserves exact English definitions, formulas, symbols & SI units.",
        "One-page downloadable revision notes & short/long exam questions.",
        "Quizzes with Telugu misconception detection & retry questions.",
    ], fill_color=TEAL_SOFT, border_color=TEAL, accent=TEAL)
    add_card(s4, 0.7, 4.35, 5.75, 2.3, "3. Source-Grounded AI Tutor (RAG)", [
        "Accepts Telugu or English questions (text or browser voice).",
        "Answers strictly from uploaded PDF with real page & paragraph citations.",
        "Refuses unsupported questions and flags them for faculty review.",
    ], accent=INDIGO)
    add_card(s4, 6.8, 4.35, 5.8, 2.3, "4. Teacher Workspace & Offline PWA", [
        "Approve/reject Telugu lessons and manage priority glossaries.",
        "IndexedDB caches lesson packs & quizzes; syncs attempts idempotently.",
        "Truthful DEMO / LOCAL / LIVE AI mode badges — zero hidden keys.",
    ], accent=TEAL)

    # ---------- SLIDE 5: LEARN MODE ----------
    s5 = prs.slides.add_slide(blank)
    set_bg(s5, BG_LIGHT)
    add_header(s5, "04 · Core Feature 1", "Learn Mode: From Dense English to Clear Telugu", 5)
    add_card(s5, 0.7, 1.7, 5.8, 4.9, "Workflow (5 Simple Steps)", [
        "Student selects Engineering Physics (or uploads a chapter PDF).",
        "Backend extracts text page-by-page using PyMuPDF (+ OCR fallback).",
        "Student selects a page or topic in Learn Mode.",
        "System renders structured A–I bilingual lesson cards.",
        "Learner plays audio, bookmarks, asks follow-ups, or saves offline.",
    ], accent=INDIGO)
    add_card(s5, 6.8, 1.7, 5.8, 4.9, "9 Structured Elements in Every Lesson", [
        "A. Original English textbook passage",
        "B. Simple / Detailed Telugu explanation toggle",
        "C. Difficult technical terminology (Teacher Approved badge)",
        "D. Familiar real-world analogies (e.g., pond ripples, swing)",
        "E. Step-by-step concept walkthrough & F. Worked numericals",
        "G. Formulas with SI units, H. Takeaways & I. Check questions",
    ], fill_color=INDIGO_SOFT, border_color=RGBColor(0xC7, 0xD2, 0xFE), accent=INDIGO)

    # ---------- SLIDE 6: EXAM READY MODE ----------
    s6 = prs.slides.add_slide(blank)
    set_bg(s6, BG_LIGHT)
    add_header(s6, "05 · Core Feature 2", "Exam Ready Mode: Understand in Telugu, Write in English", 6)
    add_card(s6, 0.7, 1.7, 5.8, 4.9, "Built for Real University Exams", [
        "Distinct visual focus: preserves exact English definitions & exam tips.",
        "Side-by-side Telugu meaning reinforces recall without erasing terminology.",
        "Dedicated Formula Reference Sheet & Symbols / SI Units table.",
        "One-click downloadable revision notes (.txt) + Short & Long Qs.",
    ], fill_color=TEAL_SOFT, border_color=TEAL_LIGHT, accent=TEAL)
    add_card(s6, 6.8, 1.7, 5.8, 4.9, "Misconception-Aware Assessment", [
        "Supports MCQ, True/False, and Short-Answer questions.",
        "Detects common conceptual errors (e.g., confusing Frequency & Wavelength).",
        "Explains WHY the answer is wrong in Telugu with a daily-life analogy.",
        "Offers an immediate follow-up question to confirm understanding.",
        "Feeds actual weak concepts into Dashboard 'Recommended Next'.",
    ], accent=INDIGO)

    # ---------- SLIDE 7: AI TUTOR & RAG ----------
    s7 = prs.slides.add_slide(blank)
    set_bg(s7, BG_LIGHT)
    add_header(s7, "06 · Core Feature 3", "Source-Grounded AI Tutor & RAG Pipeline", 7)
    steps = [
        ("PDF Upload", "PyMuPDF + OCR", INDIGO),
        ("Chunk & Index", "Page/Para IDs", INDIGO),
        ("Bilingual Query", "Telugu / English", TEAL),
        ("Vector Retrieve", "TF-IDF / ST", TEAL),
        ("Grounded Answer", "Cited + Glossary", INDIGO_DARK),
        ("Flag if Missing", "Teacher Queue", AMBER_TXT),
    ]
    x = 0.65
    for idx, (lbl, sub, col) in enumerate(steps):
        add_flow_box(s7, x, 2.0, 1.85, 1.05, lbl, sub, col)
        x += 2.02

    add_card(s7, 0.7, 3.55, 5.8, 3.0, "Strict Anti-Hallucination Policy", [
        "Never invents facts, formulas, or fake page numbers.",
        "Displays evidence status: Supported / Partial / Not Found.",
        "Teacher-approved glossary definitions override automatic text.",
        "Every citation links to real document title, page, and paragraph.",
    ], accent=INDIGO)
    add_card(s7, 6.8, 3.55, 5.8, 3.0, "Exact Refusal When Missing", [
        "Telugu: \"ఈ ప్రశ్నకు సంబంధించిన సమాచారం ప్రస్తుతం మీరు ఎంచుకున్న పాఠ్యాంశంలో అందుబాటులో లేదు.\"",
        "English: \"Information related to this question is not currently available in your selected chapter. Please consult your teacher.\"",
        "Automatically pushes question to Teacher Workspace queue.",
    ], fill_color=AMBER_BG, border_color=RGBColor(0xFC, 0xD3, 0x4D), accent=AMBER_TXT)

    # ---------- SLIDE 8: SYSTEM ARCHITECTURE & TECH STACK ----------
    s8 = prs.slides.add_slide(blank)
    set_bg(s8, BG_LIGHT)
    add_header(s8, "07 · Architecture", "Clean, Lightweight, Swappable Full-Stack Architecture", 8)
    add_card(s8, 0.7, 1.7, 3.8, 4.9, "Frontend (PWA)", [
        "React 18 + TypeScript + Vite",
        "Tailwind CSS (Indigo + Teal)",
        "React Router & Lucide Icons",
        "Noto Sans Telugu typography",
        "SW v2 + IndexedDB (Verified)",
        "298 kB JS (85 kB gzipped)",
    ], accent=INDIGO)
    add_card(s8, 4.75, 1.7, 3.8, 4.9, "Backend (REST API)", [
        "Python 3.13 + FastAPI",
        "SQLAlchemy 2.0 + SQLite",
        "Pydantic v2 validation",
        "scrypt + HMAC-SHA256 auth",
        "PyMuPDF + Tesseract OCR hook",
        "Modular API & service layers",
    ], fill_color=TEAL_SOFT, border_color=TEAL_LIGHT, accent=TEAL)
    add_card(s8, 8.8, 1.7, 3.8, 4.9, "AI & Provider Layer", [
        "ENV-configured LLM adapter",
        "OpenAI-compatible / Ollama / DEMO",
        "IndicTrans2 / HTTP / Glossary fallback",
        "Bilingual TF-IDF + ST plug-in",
        "Browser STT/TTS (Telugu-aware)",
        "Zero API keys in frontend",
    ], accent=INDIGO)

    # ---------- SLIDE 9: OFFLINE-FIRST & ACCESSIBILITY ----------
    s9 = prs.slides.add_slide(blank)
    set_bg(s9, BG_LIGHT)
    add_header(s9, "08 · Inclusion", "Offline-First PWA & Accessibility by Design", 9)
    add_card(s9, 0.7, 1.7, 5.8, 4.9, "Genuine Offline Support (Not a Badge)", [
        "PWA manifest + Service Worker caches application shell.",
        "IndexedDB stores downloadable lesson packs, formulas & quizzes.",
        "Works seamlessly on low-end Android phones during network drops.",
        "Offline quiz attempts & progress queue locally and sync idempotently via client_submission_id.",
        "Transparent notice: new LLM requests require internet or local Ollama.",
    ], fill_color=TEAL_SOFT, border_color=TEAL_LIGHT, accent=TEAL)
    add_card(s9, 6.8, 1.7, 5.8, 4.9, "Accessibility & Voice Privacy", [
        "Live font-size control (14–22 px) & High Contrast mode.",
        "Clear Noto Sans Telugu rendering with generous line height.",
        "Semantic HTML, ARIA labels & visible keyboard focus rings.",
        "Telugu/English voice input with graceful text fallback.",
        "Privacy by default: voice audio is NOT retained or stored.",
    ], accent=INDIGO)

    # ---------- SLIDE 10: WORKING PROTOTYPE SCREENSHOTS ----------
    s10 = prs.slides.add_slide(blank)
    set_bg(s10, BG_LIGHT)
    add_header(s10, "09 · Working Prototype", "Live Application Screenshots (Captured from Production Build)", 10)

    shot_dir = Path(__file__).resolve().parents[1] / "docs" / "screenshots"
    tiles = [
        (0.65, 1.48, "01_dashboard.png", "Student Dashboard — Live KPIs & DEMO Badge"),
        (6.78, 1.48, "05_offline_learn.png", "Learn Mode (Offline Mode) — English + Telugu Side-by-Side"),
        (0.65, 4.02, "03_ai_tutor.png", "AI Tutor (RAG) — Source Refusal & Supported Grounded Cards"),
        (6.78, 4.02, "04_exam_ready.png", "Exam Ready — Approved vs Pending Review Badges"),
    ]
    for tx, ty, fname, caption in tiles:
        img_path = shot_dir / fname
        frame = s10.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(tx), Inches(ty), Inches(5.9), Inches(2.42))
        frame.fill.solid()
        frame.fill.fore_color.rgb = WHITE
        frame.line.color.rgb = RGBColor(0xCB, 0xD5, 0xE1)
        frame.line.width = Pt(1.0)
        frame.adjustments[0] = 0.03
        if img_path.exists():
            pic = s10.shapes.add_picture(str(img_path), Inches(tx + 0.08), Inches(ty + 0.06), height=Inches(2.04))
            pic.left = int(Inches(tx) + (Inches(5.9) - pic.width) / 2)
        cap = s10.shapes.add_textbox(Inches(tx + 0.14), Inches(ty + 2.11), Inches(5.6), Inches(0.28))
        cp = cap.text_frame.paragraphs[0]
        cp.alignment = PP_ALIGN.CENTER
        cp.text = caption
        cp.font.size = Pt(9.5)
        cp.font.bold = True
        cp.font.color.rgb = SLATE_700

    strip = s10.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(0.65), Inches(6.52), Inches(12.03), Inches(0.42))
    strip.fill.solid()
    strip.fill.fore_color.rgb = INDIGO_SOFT
    strip.line.color.rgb = INDIGO
    strip.line.width = Pt(0.8)
    strip.adjustments[0] = 0.15
    stf = strip.text_frame
    sp = stf.paragraphs[0]
    sp.alignment = PP_ALIGN.CENTER
    sp.text = (
        "Verified: 11/11 pytest PASS  |  PWA SW v2 + Offline Refresh + Browser Restart IndexedDB PASS  |  "
        "4-p DEMO PDF RAG: 95% Hit@1, 100% Hit@3, 56/56 Verbatim Citations (Not Human-Pilot Scores)"
    )
    sp.font.size = Pt(9.8)
    sp.font.bold = True
    sp.font.color.rgb = INDIGO_DARK

    # ---------- SLIDE 11: PILOT PLAN & METRICS ----------
    s11 = prs.slides.add_slide(blank)
    set_bg(s11, BG_LIGHT)
    add_header(s11, "10 · Pilot Plan (Proposed)", "College Pilot Evaluation — Targets vs. Validated Status", 11)
    add_card(s11, 0.7, 1.7, 5.8, 4.85, "Planned Pilot Design (NOT Yet Executed)", [
        "Subject: First-Year Engineering Physics (faculty-reviewed chapter).",
        "Cohort: 20–30 Telugu-medium polytechnic / degree students.",
        "Study design: Matched pre- & post-lesson comprehension tests vs. textbook-only control group.",
        "Retention check: One-week delayed recall test.",
        "Prototype demo data is clearly labeled DEMO CONTENT.",
    ], accent=INDIGO)
    add_card(s11, 6.8, 1.7, 5.8, 4.85, "Proposed Target Metrics (Not Claimed Results)", [
        "Comprehension gain target: +15 percentage points average vs. control.",
        "Track time to solve conceptual & numerical questions.",
        "Measure lesson completion rate & offline lesson pack usage.",
        "Track teacher correction rate on generated Telugu explanations.",
        "No fabricated pilot scores or survey claims included.",
    ], fill_color=AMBER_BG, border_color=RGBColor(0xFC, 0xD3, 0x4D), accent=AMBER_TXT)

    # ---------- SLIDE 12: CONCLUSION & FUTURE SCOPE ----------
    s12 = prs.slides.add_slide(blank)
    set_bg(s12, INDIGO_DARK)
    tb = s12.shapes.add_textbox(Inches(0.9), Inches(1.2), Inches(11.5), Inches(5.3))
    tf = tb.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.text = "CONCLUSION & ROADMAP"
    p.font.size = Pt(13)
    p.font.bold = True
    p.font.color.rgb = TEAL_LIGHT
    p.space_after = Pt(14)

    p1 = tf.add_paragraph()
    p1.text = "Turning Translation into Understanding — and Independent Exam Success"
    p1.font.size = Pt(34)
    p1.font.bold = True
    p1.font.color.rgb = WHITE
    p1.space_after = Pt(24)

    roadmap = [
        "Working MVP Complete: FastAPI + React PWA + PyMuPDF + Source-Grounded RAG + IndexedDB + Teacher Workspace (11/11 backend tests passing; real offline restart verified).",
        "Near-Term: Complete 18-item faculty Telugu review, connect IndicTrans2 & Tesseract OCR (eng+tel), run 20–30 student pilot.",
        "Mid-Term: Expand to Mathematics, Electronics & Mechanical subjects across AP/Telangana colleges.",
        "Long-Term: Support additional Indian regional languages (Tamil, Hindi, Kannada, Marathi) using the same modular provider architecture.",
    ]
    for r in roadmap:
        rp = tf.add_paragraph()
        rp.text = f"→  {r}"
        rp.font.size = Pt(16)
        rp.font.color.rgb = RGBColor(0xE2, 0xE8, 0xF0)
        rp.space_after = Pt(12)

    p_end = tf.add_paragraph()
    p_end.text = "\nThank you!  |  PaathaSetu — Team DUAL LENS  |  Lead: Dandu Yaswanth Kumar"
    p_end.font.size = Pt(16)
    p_end.font.bold = True
    p_end.font.color.rgb = TEAL_LIGHT

    output_path.parent.mkdir(parents=True, exist_ok=True)
    prs.save(str(output_path))
    print(f"Saved presentation to: {output_path}")


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1]
    build_deck(root / "docs" / "PaathaSetu_GHCI_2027_Round2.pptx")
