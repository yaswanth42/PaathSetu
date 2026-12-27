"""Deterministic seed data for PaathaSetu pilot demonstration."""
from __future__ import annotations

from pathlib import Path

from sqlalchemy.orm import Session

from app.core.config import WORKSPACE_ROOT
from app.core.security import hash_password
from app.models.models import (
    Chapter,
    Document,
    GlossaryTerm,
    Lesson,
    Question,
    Quiz,
    StudentProgress,
    Subject,
    TutorConversation,
    User,
)
from app.services.document_processor import process_pdf_document
from app.services.sample_pdf_builder import ensure_sample_pdf

DEMO_STUDENT_EMAIL = "student@paathasetu.demo"
DEMO_STUDENT_PASSWORD = "DemoStudent@2026"
DEMO_TEACHER_EMAIL = "teacher@paathasetu.demo"
DEMO_TEACHER_PASSWORD = "DemoTeacher@2026"


def seed_database(db: Session) -> None:
    """Idempotently seed demo users, subjects, PDF document, lessons, glossary, quizzes, and sample progress."""
    # 1. Users
    student = db.query(User).filter(User.email == DEMO_STUDENT_EMAIL).first()
    if not student:
        student = User(
            name="Kiran Kumar (Demo Student)",
            email=DEMO_STUDENT_EMAIL,
            password_hash=hash_password(DEMO_STUDENT_PASSWORD),
            role="student",
            preferred_language="te",
            education_level="First-Year B.Tech / Polytechnic",
            preferred_subject="Engineering Physics",
            learning_preference="both",
            onboarded=True,
        )
        db.add(student)

    teacher = db.query(User).filter(User.email == DEMO_TEACHER_EMAIL).first()
    if not teacher:
        teacher = User(
            name="Dr. Lakshmi Narayana (Demo Faculty)",
            email=DEMO_TEACHER_EMAIL,
            password_hash=hash_password(DEMO_TEACHER_PASSWORD),
            role="teacher",
            preferred_language="te",
            education_level="Faculty — Applied Physics",
            preferred_subject="Engineering Physics",
            learning_preference="both",
            onboarded=True,
        )
        db.add(teacher)
    db.commit()
    db.refresh(student)
    db.refresh(teacher)

    # 2. Subjects
    physics = db.query(Subject).filter(Subject.code == "PHY101").first()
    if not physics:
        physics = Subject(
            code="PHY101",
            name_en="Engineering Physics",
            name_te="ఇంజనీరింగ్ ఫిజిక్స్",
            description="First-year Engineering Physics pilot subject covering waves, acoustics, oscillations, and exam-ready formulas.",
            level="First-Year Engineering / Polytechnic",
            is_demo=True,
        )
        db.add(physics)
        db.commit()
        db.refresh(physics)

    maths = db.query(Subject).filter(Subject.code == "MAT101").first()
    if not maths:
        maths = Subject(
            code="MAT101",
            name_en="Engineering Mathematics I",
            name_te="ఇంజనీరింగ్ గణితం I",
            description="Starter subject slot for future chapters — upload your own faculty-approved PDF to start learning.",
            level="First-Year Engineering / Polytechnic",
            is_demo=True,
        )
        db.add(maths)
        db.commit()
        db.refresh(maths)

    # 3. Chapter
    waves_ch = (
        db.query(Chapter)
        .filter(Chapter.subject_id == physics.id, Chapter.chapter_number == 1)
        .first()
    )
    if not waves_ch:
        waves_ch = Chapter(
            subject_id=physics.id,
            chapter_number=1,
            title_en="First-Year Engineering Physics – Waves & Wave Motion (DEMO)",
            title_te="తరంగాలు మరియు తరంగ చలనం (డెమో అధ్యాయం)",
            description="Illustrative demonstration chapter covering wave motion, transverse & longitudinal waves, wave parameters, superposition, standing waves, resonance, and Doppler effect.",
            is_demo=True,
            approval_status="approved",
            estimated_minutes=45,
        )
        db.add(waves_ch)
        db.commit()
        db.refresh(waves_ch)

    # 4. Generate & process real demo PDF
    sample_pdf_path = WORKSPACE_ROOT / "sample_data" / "engineering_physics_waves_demo.pdf"
    ensure_sample_pdf(sample_pdf_path)

    demo_doc = db.query(Document).filter(Document.chapter_id == waves_ch.id, Document.is_demo == True).first()  # noqa: E712
    if not demo_doc:
        demo_doc = Document(
            chapter_id=waves_ch.id,
            uploaded_by=teacher.id,
            title="Engineering Physics — Waves & Wave Motion (DEMO PDF)",
            filename="engineering_physics_waves_demo.pdf",
            file_path=str(sample_pdf_path),
            file_size_bytes=sample_pdf_path.stat().st_size,
            processing_status="pending",
            is_demo=True,
            approval_status="approved",
            ai_mode="DEMO",
        )
        db.add(demo_doc)
        db.commit()
        db.refresh(demo_doc)
        process_pdf_document(db, demo_doc)

    # 5. Glossary Terms (teacher-approved + pending review example)
    if db.query(GlossaryTerm).filter(GlossaryTerm.subject_id == physics.id).count() == 0:
        glossary_seed = [
            ("Wave Motion", "ఒక చోట ఏర్పడిన ప్రకంపన లేదా మార్పు మరొక ప్రాంతానికి శక్తిని మోసుకెళ్తూ వ్యాపించడాన్ని తరంగ చలనం అంటారు.", "Propagation of a disturbance through a medium or space transferring energy without net matter transport.", "", "", "approved"),
            ("Frequency", "ఒక సెకనులో జరిగే పూర్తి ప్రకంపనల సంఖ్య", "Number of complete oscillations passing a fixed point per second.", "f = 1 / T", "Hz (s⁻¹)", "approved"),
            ("Wavelength", "రెండు వరుస శృంగాలు (crests) లేదా ద్రోణుల (troughs) మధ్య దూరం", "Distance between two successive crests or troughs in the same phase.", "λ = v / f", "meter (m)", "approved"),
            ("Amplitude", "సమతా స్థితి నుండి కణం పొందే గరిష్ట స్థానభ్రంశం", "Maximum displacement of a vibrating particle from its mean equilibrium position.", "A", "meter (m)", "approved"),
            ("Time Period", "ఒక పూర్తి ప్రకంపన జరగడానికి పట్టే సమయం", "Time taken to complete one full oscillation.", "T = 1 / f", "second (s)", "approved"),
            ("Wave Velocity", "ఒక సెకనులో తరంగం ప్రయాణించే దూరం", "Distance travelled by a wave disturbance per unit time.", "v = fλ", "m/s", "approved"),
            ("Velocity", "వేగం మరియు దిశతో కూడిన పరిమాణం", "Rate of change of displacement in a specific direction (vector quantity).", "v = ds / dt", "m/s", "approved"),
            ("Acceleration", "వేగంలో మార్పు రేటు", "Rate of change of velocity with respect to time.", "a = dv / dt", "m/s²", "approved"),
            ("Resonance", "బాహ్య బలం పౌనఃపున్యం వస్తువు సహజ పౌనఃపున్యానికి సమానమైనప్పుడు గరిష్ట కంపన పరిమితి వచ్చే స్థితి", "Condition where driving frequency equals natural frequency producing maximum amplitude.", "f_drive = f_natural", "Hz", "approved"),
            ("Doppler Effect", "ధ్వని జనకం మరియు శ్రోత మధ్య సాపేక్ష చలనం వల్ల వినిపించే పౌనఃపున్యంలో కలిగే మార్పు", "Apparent change in wave frequency due to relative motion between source and observer.", "f' = f(v + vo)/(v - vs)", "Hz", "pending_review"),
        ]
        for term_en, exp_te, def_en, formula, unit, status in glossary_seed:
            db.add(
                GlossaryTerm(
                    subject_id=physics.id,
                    term_en=term_en,
                    explanation_te=exp_te,
                    definition_en=def_en,
                    formula=formula,
                    unit=unit,
                    status=status,
                    is_demo=True,
                    approved_by=teacher.id if status == "approved" else None,
                )
            )
        db.commit()

    # 6. Structured Bilingual Lessons (4 rich topics mapped to pages 1-4)
    if db.query(Lesson).filter(Lesson.chapter_id == waves_ch.id).count() == 0:
        lessons_seed = [
            Lesson(
                chapter_id=waves_ch.id,
                document_id=demo_doc.id,
                page_number=1,
                topic_order=1,
                title_en="Wave Motion & Types of Waves",
                title_te="తరంగ చలనం మరియు తరంగాల రకాలు",
                original_english=(
                    "Wave motion is the propagation of a disturbance through a medium or space that transfers "
                    "energy and momentum from one region to another without the permanent net transport of matter. "
                    "Mechanical waves (such as sound and water waves) require a material medium, while electromagnetic "
                    "waves (such as light) can propagate through vacuum. Mechanical waves are classified into "
                    "Transverse waves (particles vibrate perpendicular to wave propagation) and Longitudinal waves "
                    "(particles vibrate parallel to wave propagation)."
                ),
                telugu_simple=(
                    "ఒక చోట ఏర్పడిన ప్రకంపన లేదా మార్పు మరొక ప్రాంతానికి వ్యాపించడాన్ని తరంగ చలనం (Wave Motion) అంటారు. "
                    "ఇక్కడ ముఖ్యమైన విషయం ఏమిటంటే — శక్తి (energy) మాత్రమే ముందుకు ప్రయాణిస్తుంది, కానీ నీటి లేదా గాలి కణాలు "
                    "శాశ్వతంగా ముందుకు వెళ్లవు; అవి ఉన్న చోటే పైకీ కిందకీ లేదా ముందుకీ వెనుకకీ కంపిస్తాయి. "
                    "తిర్యక్ తరంగాల్లో (Transverse waves) కణాలు తరంగ దిశకు లంబంగా కదులుతాయి. "
                    "అనుదైర్ఘ్య తరంగాల్లో (Longitudinal waves) కణాలు తరంగ దిశకు సమాంతరంగా కదులుతాయి."
                ),
                telugu_detailed=(
                    "తరంగ చలనాన్ని అర్థం చేసుకోవడానికి రెండు ప్రధాన విషయాలు గుర్తుంచుకోవాలి:\n"
                    "1. యానకం అవసరం ఆధారంగా వర్గీకరణ: ధ్వని మరియు నీటి అలలు వంటి యాంత్రిక తరంగాలకు (Mechanical Waves) "
                    "ప్రయాణించడానికి ఘన, ద్రవ లేదా వాయు యానకం తప్పనిసరి. కాంతి వంటి విద్యుదయస్కాంత తరంగాలు (Electromagnetic Waves) "
                    "శూన్యంలో (vacuum) కూడా సెకనుకు 3 × 10⁸ మీటర్ల వేగంతో ప్రయాణిస్తాయి.\n"
                    "2. కణాల కంపన దిశ ఆధారంగా వర్గీకరణ:\n"
                    "• Transverse Wave (తిర్యక్ తరంగం): తాడుపై అలలు లేదా గిటార్ తీగ — కణాలు పైకి-కిందకి (లంబంగా) కంపిస్తాయి; "
                    "వీటిలో crests (శృంగాలు) మరియు troughs (ద్రోణులు) ఉంటాయి.\n"
                    "• Longitudinal Wave (అనుదైర్ఘ్య తరంగం): గాలిలో ధ్వని తరంగాలు — కణాలు ముందుకు-వెనక్కి (సమాంతరంగా) కంపిస్తాయి; "
                    "వీటిలో compressions (సంపీడనాలు) మరియు rarefactions (విరళీకరణాలు) ఏర్పడతాయి."
                ),
                difficult_terms=[
                    {"term_en": "Wave Motion", "meaning_te": "ఒక చోట ఏర్పడిన ప్రకంపన మరొక ప్రాంతానికి వ్యాపించడం", "note_en": "Transfers energy, not matter", "teacher_approved": True},
                    {"term_en": "Transverse Wave", "meaning_te": "యానక కణాలు తరంగ దిశకు లంబంగా కంపించే తరంగం", "note_en": "Has crests and troughs", "teacher_approved": False},
                    {"term_en": "Longitudinal Wave", "meaning_te": "యానక కణాలు తరంగ దిశకు సమాంతరంగా కంపించే తరంగం", "note_en": "Has compressions and rarefactions", "teacher_approved": False},
                    {"term_en": "Medium", "meaning_te": "యానకం (ఘన, ద్రవ లేదా వాయు పదార్థం)", "note_en": "Required by mechanical waves", "teacher_approved": False},
                ],
                real_world_examples=[
                    {
                        "title_en": "Ripples in a Pond",
                        "title_te": "చెరువులో చిన్న రాయి వేసినప్పుడు ఏర్పడే అలలు",
                        "description_en": "When a small stone is dropped into calm water, circular ripples spread outward while a floating leaf only bobs up and down in place.",
                        "description_te": "నిశ్శబ్దంగా ఉన్న చెరువులో రాయి వేస్తే అలలు బయటకు వ్యాపిస్తాయి. కానీ నీటిపై తేలుతున్న ఆకు ముందుకు పోకుండా అక్కడే పైకీ కిందకీ ఊగుతుంది — ఇదే తరంగ చలనం!",
                    },
                    {
                        "title_en": "Stadium Wave & Sound from a Speaker",
                        "title_te": "స్పీకర్ నుండి వచ్చే ధ్వని మరియు స్టేడియం వేవ్",
                        "description_en": "A stadium wave shows transverse motion (people stand up and sit down locally while the wave moves sideways). Sound waves push air molecules back and forth parallel to travel.",
                        "description_te": "క్రికెట్ స్టేడియంలో ప్రేక్షకులు తమ సీట్లలోనే లేచి కూర్చుంటారు కానీ అల మొత్తం స్టేడియం తిరుగుతుంది — ఇది తిర్యక్ తరంగానికి సరళమైన ఉదాహరణ.",
                    },
                ],
                step_by_step=[
                    {"step": 1, "en": "A disturbance injects energy into one particle of the medium.", "te": "మొదట ఒక చోట చిన్న ప్రకంపన వల్ల శక్తి కణానికి అందుతుంది."},
                    {"step": 2, "en": "That particle vibrates around its mean position and transfers energy to neighbors.", "te": "ఆ కణం తన స్థానానికి చుట్టూ కంపిస్తూ ఆ శక్తిని పక్క కణానికి ఇస్తుంది."},
                    {"step": 3, "en": "The pattern (crest/trough or compression/rarefaction) travels forward.", "te": "ఈ విధంగా ప్రకంపన ఆకారం మాత్రమే ముందుకు ప్రయాణిస్తుంది."},
                    {"step": 4, "en": "Particles stay near their original places — zero net matter flow.", "te": "కణాలు మాత్రం శాశ్వతంగా ముందుకు వెళ్లవు."},
                ],
                worked_examples=[
                    {
                        "problem_en": "Classify: (a) Light from the Sun, (b) Sound in air, (c) Plucked sitar string.",
                        "problem_te": "వీటిని వర్గీకరించండి: (a) సూర్యకాంతి, (b) గాలిలో ధ్వని, (c) సితార్ తీగ అలలు.",
                        "steps": [
                            "Light travels through empty space → Electromagnetic (Transverse) wave.",
                            "Sound causes air pressure compressions parallel to travel → Mechanical Longitudinal wave.",
                            "Sitar string moves sideways/up-down perpendicular to wave travel → Mechanical Transverse wave.",
                        ],
                        "answer": "(a) Electromagnetic Transverse, (b) Mechanical Longitudinal, (c) Mechanical Transverse.",
                    }
                ],
                formulas=[
                    {
                        "expression": "c = 3 × 10⁸ m/s",
                        "name_en": "Speed of Electromagnetic Waves in Vacuum",
                        "name_te": "శూన్యంలో విద్యుదయస్కాంత తరంగాల వేగం",
                        "variables": ["c = speed of light in vacuum"],
                        "unit": "m/s",
                    }
                ],
                key_takeaways=[
                    {"en": "Waves transport energy and momentum, NOT matter.", "te": "తరంగాలు శక్తిని మాత్రమే మోసుకెళ్తాయి, పదార్థాన్ని కాదు."},
                    {"en": "Transverse = perpendicular vibration; Longitudinal = parallel vibration.", "te": "తిర్యక్ = లంబ కంపనం; అనుదైర్ఘ్య = సమాంతర కంపనం."},
                    {"en": "Sound is longitudinal; light is electromagnetic transverse.", "te": "ధ్వని అనుదైర్ఘ్య తరంగం; కాంతి విద్యుదయస్కాంత తిర్యక్ తరంగం."},
                ],
                check_questions=[
                    {"question_en": "Does a water wave carry water molecules permanently across the pond?", "question_te": "నీటి అలలు నీటి కణాలను చెరువు అవతలి ఒడ్డుకు మోసుకెళ్తాయా?", "answer_en": "No. Each particle oscillates around its mean position while only energy propagates outward.", "answer_te": "లేదు. నీటి కణాలు ఉన్న చోటే పైకీ కిందకీ ఊగుతాయి; శక్తి మాత్రమే ముందుకు వెళ్తుంది."},
                    {"question_en": "Why can't sound travel through outer space?", "question_te": "శూన్యంలో (outer space) ధ్వని ఎందుకు ప్రయాణించలేదు?", "answer_en": "Because sound is a mechanical wave and requires a material medium.", "answer_te": "ధ్వని యాంత్రిక తరంగం కాబట్టి దానికి గాలి వంటి యానకం తప్పనిసరి."},
                ],
                exam_notes={
                    "one_page_summary": "Wave motion transfers energy without net matter transfer. Distinguish mechanical vs. electromagnetic and transverse (crest/trough, perpendicular) vs. longitudinal (compression/rarefaction, parallel).",
                    "key_definitions": [
                        {"term": "Wave Motion", "definition_en": "Propagation of a disturbance through a medium or space transferring energy and momentum without net transport of matter.", "explanation_te": "ఒక చోట ఏర్పడిన ప్రకంపన మరొక ప్రాంతానికి శక్తిని మోసుకెళ్తూ వ్యాపించడం.", "exam_tip": "Always write 'without permanent net transport of matter'."},
                        {"term": "Transverse Wave", "definition_en": "A wave in which particles of the medium vibrate perpendicular to the direction of wave propagation.", "explanation_te": "యానక కణాలు తరంగ ప్రసార దిశకు లంబంగా కంపించే తరంగం.", "exam_tip": "Mention crests, troughs, and one example (water ripples / string)."},
                        {"term": "Longitudinal Wave", "definition_en": "A wave in which particles of the medium vibrate parallel to the direction of wave propagation.", "explanation_te": "యానక కణాలు తరంగ ప్రసార దిశకు సమాంతరంగా కంపించే తరంగం.", "exam_tip": "Mention compressions, rarefactions, and sound waves."},
                    ],
                    "formulas": [
                        {"expression": "c = 3 × 10⁸ m/s", "meaning": "Speed of light (EM waves) in vacuum", "unit": "m/s"}
                    ],
                    "units_and_symbols": [
                        {"symbol": "c", "name": "Speed of light in vacuum", "unit": "m/s"}
                    ],
                    "short_answer_questions": [
                        {"q_en": "Distinguish between mechanical and electromagnetic waves.", "a_en": "Mechanical waves need a material medium (e.g., sound); EM waves propagate even in vacuum (e.g., light).", "a_te": "యాంత్రిక తరంగాలకు యానకం అవసరం (ధ్వని). విద్యుదయస్కాంత తరంగాలకు యానకం అవసరం లేదు (కాంతి)."},
                        {"q_en": "Give two differences between transverse and longitudinal waves.", "a_en": "Transverse: perpendicular vibration, crests & troughs. Longitudinal: parallel vibration, compressions & rarefactions.", "a_te": "తిర్యక్: లంబ కంపనం, శృంగం-ద్రోణి. అనుదైర్ఘ్య: సమాంతర కంపనం, సంపీడనం-విరళీకరణం."},
                    ],
                    "long_answer_questions": [
                        {"q_en": "Define wave motion and explain the classification of waves with neat examples.", "points": ["Definition of wave motion", "Mechanical vs. Electromagnetic waves", "Transverse vs. Longitudinal waves", "Real-world examples"]},
                    ],
                },
                audio_script_te="పాఠసేతు లెర్న్ మోడ్. తరంగ చలనం. ఒక చోట ఏర్పడిన ప్రకంపన మరొక ప్రాంతానికి శక్తిని మోసుకెళ్తూ వ్యాపించడాన్ని తరంగ చలనం అంటారు. చెరువులో రాయి వేసినప్పుడు అలలు వ్యాపించడం దీనికి మంచి ఉదాహరణ. పరీక్షల కోసం Wave Motion, Transverse Wave, Longitudinal Wave అనే ఆంగ్ల పదాలను తప్పకుండా గుర్తుంచుకోండి.",
                approval_status="approved",
                content_source="DEMO",
                is_demo=True,
            ),
            Lesson(
                chapter_id=waves_ch.id,
                document_id=demo_doc.id,
                page_number=2,
                topic_order=2,
                title_en="Wave Parameters & Wave Equation (v = fλ)",
                title_te="తరంగ పారామితులు మరియు తరంగ సమీకరణం (v = fλ)",
                original_english=(
                    "A wave is characterized by Amplitude (A, maximum displacement, unit: m), Wavelength (λ, distance "
                    "between two consecutive crests or troughs, unit: m), Frequency (f, complete oscillations per second, "
                    "unit: Hz), and Time Period (T = 1/f, time for one oscillation, unit: s). "
                    "Since the wave moves a distance λ in time T, Wave Velocity is given by v = λ / T = fλ."
                ),
                telugu_simple=(
                    "ఒక తరంగాన్ని కొలవడానికి 4 ముఖ్య పదాలు వాడతాము:\n"
                    "• Amplitude (A): మధ్య స్థితి నుండి అల ఎంత ఎత్తుకు వెళ్లిందో చెప్పే గరిష్ట దూరం (యూనిట్: m).\n"
                    "• Wavelength (λ): రెండు వరుస శిఖరాల (crests) మధ్య దూరం (యూనిట్: m).\n"
                    "• Frequency (f): ఒక సెకనులో ఎన్ని పూర్తి అలలు వస్తాయో చెప్పే సంఖ్య (యూనిట్: Hz).\n"
                    "• Time Period (T): ఒక పూర్తి అల జరగడానికి పట్టే సమయం (T = 1/f, యూనిట్: s).\n"
                    "వీటి మధ్య ముఖ్య సంబంధం: v = fλ (తరంగ వేగం = పౌనఃపున్యం × తరంగదైర్ఘ్యం)."
                ),
                telugu_detailed=(
                    "చాలా మంది విద్యార్థులు Frequency (f) మరియు Wavelength (λ) మధ్య గందరగోళానికి గురవుతారు. "
                    "ఒక సులభమైన పోలిక: ఒక రహదారిపై ఒక సెకనులో మీ ముందు ఎన్ని బస్సులు వెళ్లాయో అది Frequency (f). "
                    "రెండు వరుస బస్సుల మధ్య ఎంత దూరం ఉందో అది Wavelength (λ). ఆ బస్సులు ప్రయాణించే వేగం v = fλ.\n"
                    "అదే యానకంలో వేగం (v) స్థిరంగా ఉన్నప్పుడు, Frequency పెరిగితే Wavelength తగ్గుతుంది (విలోమానుపాతం)."
                ),
                difficult_terms=[
                    {"term_en": "Frequency", "meaning_te": "ఒక సెకనులో జరిగే పూర్తి ప్రకంపనల సంఖ్య", "note_en": "SI unit: Hz", "teacher_approved": True},
                    {"term_en": "Wavelength", "meaning_te": "రెండు వరుస శృంగాలు (crests) లేదా ద్రోణుల (troughs) మధ్య దూరం", "note_en": "Symbol: λ, SI unit: m", "teacher_approved": True},
                    {"term_en": "Amplitude", "meaning_te": "సమతా స్థితి నుండి కణం పొందే గరిష్ట స్థానభ్రంశం", "note_en": "Indicates wave energy", "teacher_approved": True},
                    {"term_en": "Wave Velocity", "meaning_te": "ఒక సెకనులో తరంగం ప్రయాణించే దూరం", "note_en": "v = fλ", "teacher_approved": True},
                ],
                real_world_examples=[
                    {
                        "title_en": "Tuning Fork & Mobile Ringtone",
                        "title_te": "మొబైల్ రింగ్‌టోన్ పిచ్ మరియు అలల ఎత్తు",
                        "description_en": "Higher frequency gives a sharper, high-pitched sound (like a whistle). Higher amplitude gives a louder sound (turning up speaker volume).",
                        "description_te": "పౌనఃపున్యం (Frequency) ఎక్కువైతే ధ్వని సన్నగా/తీక్షణంగా (whistle లాగా) ఉంటుంది. కంపన పరిమితి (Amplitude) ఎక్కువైతే ధ్వని పెద్దగా (volume) వినిపిస్తుంది.",
                    }
                ],
                step_by_step=[
                    {"step": 1, "en": "Identify given values: frequency f (Hz) and wavelength λ (m).", "te": "ఇచ్చిన f (Hz) మరియు λ (m) విలువలను రాయండి."},
                    {"step": 2, "en": "Verify all quantities are in SI units (convert cm to m if needed).", "te": "అన్ని యూనిట్లు SI ప్రమాణాల్లో ఉన్నాయో చూసుకోండి (cm ఉంటే m లోకి మార్చండి)."},
                    {"step": 3, "en": "Apply T = 1/f and v = fλ.", "te": "సూత్రాలు T = 1/f మరియు v = fλ ఉపయోగించండి."},
                    {"step": 4, "en": "Write final answer with proper SI unit (m/s or s).", "te": "చివరి సమాధానానికి సరైన SI యూనిట్ (m/s లేదా s) తప్పకుండా రాయండి."},
                ],
                worked_examples=[
                    {
                        "problem_en": "A sound wave in air has frequency f = 512 Hz and wavelength λ = 0.67 m. Find its velocity (v) and time period (T).",
                        "problem_te": "గాలిలో ప్రయాణించే ధ్వని తరంగం పౌనఃపున్యం 512 Hz, తరంగదైర్ఘ్యం 0.67 m అయితే వేగం (v) మరియు ఆవర్తన కాలం (T) కనుగొనండి.",
                        "steps": [
                            "Given: f = 512 Hz, λ = 0.67 m",
                            "v = f × λ = 512 × 0.67 = 343.04 m/s",
                            "T = 1 / f = 1 / 512 = 0.00195 s (≈ 1.95 ms)",
                        ],
                        "answer": "v = 343.04 m/s, T = 1.95 ms",
                    }
                ],
                formulas=[
                    {"expression": "v = fλ", "name_en": "Wave Velocity Equation", "name_te": "తరంగ వేగ సూత్రం", "variables": ["v = velocity (m/s)", "f = frequency (Hz)", "λ = wavelength (m)"], "unit": "m/s"},
                    {"expression": "T = 1 / f", "name_en": "Time Period – Frequency Relation", "name_te": "ఆవర్తన కాలం – పౌనఃపున్యం సంబంధం", "variables": ["T = time period (s)", "f = frequency (Hz)"], "unit": "s"},
                ],
                key_takeaways=[
                    {"en": "Frequency measures oscillations per second (Hz); wavelength measures distance (m).", "te": "పౌనఃపున్యం సమయానికి సంబంధించినది (Hz); తరంగదైర్ఘ్యం దూరానికి సంబంధించినది (m)."},
                    {"en": "v = fλ connects speed, frequency, and wavelength.", "te": "v = fλ సూత్రం వేగం, పౌనఃపున్యం మరియు తరంగదైర్ఘ్యాన్ని కలుపుతుంది."},
                ],
                check_questions=[
                    {"question_en": "If frequency doubles while speed stays constant, what happens to wavelength?", "question_te": "తరంగ వేగం మారకుండా పౌనఃపున్యం రెట్టింపు అయితే తరంగదైర్ఘ్యం ఏమవుతుంది?", "answer_en": "Wavelength is halved (λ = v/f).", "answer_te": "తరంగదైర్ఘ్యం సగం అవుతుంది (λ = v/f)."},
                ],
                exam_notes={
                    "one_page_summary": "Core numericals in Waves revolve around T = 1/f and v = fλ. Also recall Newton's Second Law F = ma when analyzing restoring forces in mechanical oscillations.",
                    "key_definitions": [
                        {"term": "Frequency (f)", "definition_en": "Number of complete oscillations per second.", "explanation_te": "ఒక సెకనులో జరిగే పూర్తి ప్రకంపనల సంఖ్య", "exam_tip": "SI Unit: Hertz (Hz) = s⁻¹."},
                        {"term": "Wavelength (λ)", "definition_en": "Distance between two successive crests or troughs.", "explanation_te": "రెండు వరుస శృంగాలు లేదా ద్రోణుల మధ్య దూరం", "exam_tip": "SI Unit: meter (m)."},
                        {"term": "Newton's Second Law of Motion (Mechanics Recall)", "definition_en": "The rate of change of momentum is proportional to the applied force and occurs in the direction of that force.", "explanation_te": "ఒక వస్తువు యొక్క మొమెంటం మారే రేటు దానిపై ప్రయోగించే బలానికి అనులోమానుపాతంలో ఉంటుంది.", "exam_tip": "F = ma, SI unit: newton (N)."},
                    ],
                    "formulas": [
                        {"expression": "v = fλ", "meaning": "Wave velocity = frequency × wavelength", "unit": "m/s"},
                        {"expression": "T = 1 / f", "meaning": "Time period reciprocal of frequency", "unit": "s"},
                        {"expression": "F = ma", "meaning": "Force = mass × acceleration (reference)", "unit": "N"},
                    ],
                    "units_and_symbols": [
                        {"symbol": "A", "name": "Amplitude", "unit": "m"},
                        {"symbol": "λ", "name": "Wavelength", "unit": "m"},
                        {"symbol": "f", "name": "Frequency", "unit": "Hz"},
                        {"symbol": "T", "name": "Time Period", "unit": "s"},
                        {"symbol": "v", "name": "Wave Velocity", "unit": "m/s"},
                    ],
                    "short_answer_questions": [
                        {"q_en": "Derive the relation v = fλ.", "a_en": "In one time period T, a wave covers distance λ. So v = λ/T. Since f = 1/T, v = fλ.", "a_te": "ఒక ఆవర్తన కాలం T లో తరంగం λ దూరం ప్రయాణిస్తుంది. v = λ/T. f = 1/T కాబట్టి v = fλ."},
                    ],
                    "long_answer_questions": [
                        {"q_en": "Define Amplitude, Wavelength, Frequency, Time Period, and Wave Velocity with SI units and a worked example.", "points": ["All 5 definitions", "SI units", "Relation v = fλ", "One solved numerical"]},
                    ],
                },
                audio_script_te="తరంగ పారామితులు మరియు సూత్రం v = f λ. Frequency అంటే ఒక సెకనులో జరిగే పూర్తి ప్రకంపనల సంఖ్య, దీని యూనిట్ Hertz. Wavelength అంటే రెండు వరుస శృంగాల మధ్య దూరం, దీని యూనిట్ మీటర్. v = f λ సూత్రంలో విలువలు వేసి సులభంగా లెక్కలు చేయవచ్చు.",
                approval_status="approved",
                content_source="DEMO",
                is_demo=True,
            ),
            Lesson(
                chapter_id=waves_ch.id,
                document_id=demo_doc.id,
                page_number=3,
                topic_order=3,
                title_en="Superposition, Interference & Standing Waves",
                title_te="అధ్యారోపణ, వ్యతికరణం మరియు స్థిర తరంగాలు",
                original_english=(
                    "Principle of Superposition: When two or more waves meet simultaneously at a point, the resultant "
                    "displacement equals the vector sum of individual displacements (y = y1 + y2 + ... + yn). "
                    "Coherent waves interfere constructively (path difference = nλ) or destructively (path difference = (n+1/2)λ). "
                    "Standing waves arise from two identical waves travelling in opposite directions, creating nodes "
                    "(zero displacement) and antinodes (maximum displacement). Resonance occurs when driving frequency equals natural frequency."
                ),
                telugu_simple=(
                    "రెండు లేదా అంతకంటే ఎక్కువ తరంగాలు ఒకే బిందువు వద్ద కలిసినప్పుడు, అక్కడ ఏర్పడే ఫలిత కంపనం ఆ తరంగాల "
                    "మొత్తానికి సమానం (y = y₁ + y₂). దీనినే Principle of Superposition (అధ్యారోపణ సూత్రం) అంటారు. "
                    "రెండు అలల శిఖరాలు (crests) కలిసిపోతే పెద్ద అల వస్తుంది — ఇది Constructive Interference. "
                    "ఒక శిఖరం, ఒక లోయ (trough) కలిస్తే రెండూ ఒకదానికొకటి రద్దవుతాయి — ఇది Destructive Interference."
                ),
                telugu_detailed=(
                    "స్థిర తరంగాలు (Standing Waves): సమాన వేగం మరియు పౌనఃపున్యం గల రెండు తరంగాలు ఎదురెదురుగా వచ్చి కలిసినప్పుడు "
                    "అల ముందుకు వెళ్లకుండా అక్కడే కంపిస్తున్నట్లు కనిపిస్తుంది (ఉదాహరణ: రెండు వైపులా కట్టిన గిటార్ తీగ).\n"
                    "• Nodes (నిస్పందన బిందువులు): అస్సలు కదలని బిందువులు (displacement = 0).\n"
                    "• Antinodes (ప్రస్పందన బిందువులు): గరిష్టంగా కదిలే బిందువులు.\n"
                    "• Resonance (అనునాదం): ఉయ్యాలను దాని సహజ లయలో నెడితే అది చాలా ఎత్తుకు వెళ్లినట్లు, బాహ్య పౌనఃపున్యం సహజ పౌనఃపున్యానికి సమానమైనప్పుడు కంపనం గరిష్టమవుతుంది."
                ),
                difficult_terms=[
                    {"term_en": "Superposition", "meaning_te": "ఒకే బిందువు వద్ద కలిసే తరంగాల స్థానభ్రంశాల సదిశా మొత్తం", "note_en": "y = y1 + y2", "teacher_approved": False},
                    {"term_en": "Resonance", "meaning_te": "బాహ్య బలం పౌనఃపున్యం సహజ పౌనఃపున్యానికి సమానమైనప్పుడు గరిష్ట కంపన పరిమితి", "note_en": "f_drive = f_natural", "teacher_approved": True},
                    {"term_en": "Nodes & Antinodes", "meaning_te": "కదలని బిందువులు (Nodes) మరియు గరిష్టంగా కదిలే బిందువులు (Antinodes)", "note_en": "Found in standing waves", "teacher_approved": False},
                ],
                real_world_examples=[
                    {
                        "title_en": "Pushing a Child on a Swing (Resonance)",
                        "title_te": "ఉయ్యాల ఊపడం (అనునాదం)",
                        "description_en": "When you push a swing in sync with its natural rhythm, even tiny pushes produce a huge amplitude.",
                        "description_te": "ఉయ్యాల వెనక్కి వచ్చే సమయానికి సరిగ్గా నెడితే చిన్న బలంతోనే ఉయ్యాల చాలా ఎత్తుకు వెళ్తుంది — ఇదే Resonance!",
                    }
                ],
                step_by_step=[
                    {"step": 1, "en": "Check if the two waves have the same frequency and constant phase difference (coherent).", "te": "రెండు తరంగాలకు ఒకే పౌనఃపున్యం మరియు స్థిర దశా భేదం ఉన్నాయో చూడండి."},
                    {"step": 2, "en": "Compute path difference Δx and phase difference Δφ = (2π/λ)Δx.", "te": "పథ భేదం Δx నుండి దశా భేదం Δφ = (2π/λ)Δx లెక్కించండి."},
                    {"step": 3, "en": "Δx = nλ → Constructive; Δx = (n + 1/2)λ → Destructive.", "te": "Δx = nλ అయితే గరిష్ట తీవ్రత; Δx = (n+1/2)λ అయితే కనిష్ట తీవ్రత."},
                ],
                worked_examples=[],
                formulas=[
                    {"expression": "y = y₁ + y₂", "name_en": "Superposition Principle", "name_te": "అధ్యారోపణ సూత్రం", "variables": ["y = resultant displacement"], "unit": "m"},
                    {"expression": "Δφ = (2π / λ) · Δx", "name_en": "Phase Difference", "name_te": "దశా భేదం", "variables": ["Δφ = phase difference", "Δx = path difference"], "unit": "radian"},
                ],
                key_takeaways=[
                    {"en": "Constructive interference: path difference = nλ.", "te": "నిర్మాణాత్మక వ్యతికరణం: పథ భేదం = nλ."},
                    {"en": "Standing waves have fixed nodes and antinodes.", "te": "స్థిర తరంగాల్లో నిస్పందన మరియు ప్రస్పందన బిందువులు స్థిరంగా ఉంటాయి."},
                ],
                check_questions=[
                    {"question_en": "What is the displacement at a node in a standing wave?", "question_te": "స్థిర తరంగంలోని node వద్ద స్థానభ్రంశం ఎంత?", "answer_en": "Zero.", "answer_te": "సున్నా (0)."},
                ],
                exam_notes={
                    "one_page_summary": "Superposition (y = y1 + y2) explains interference, standing waves (nodes/antinodes), and resonance (driving frequency = natural frequency).",
                    "key_definitions": [
                        {"term": "Superposition", "definition_en": "Resultant displacement is the vector sum of individual wave displacements.", "explanation_te": "తరంగాలు కలిసినప్పుడు ఫలిత స్థానభ్రంశం వాటి సదిశా మొత్తానికి సమానం.", "exam_tip": "State y = y1 + y2 + ... + yn."},
                        {"term": "Resonance", "definition_en": "Maximum amplitude vibration when external driving frequency matches natural frequency.", "explanation_te": "బాహ్య పౌనఃపున్యం సహజ పౌనఃపున్యానికి సమానమైనప్పుడు గరిష్ట కంపనం.", "exam_tip": "Give tuning fork / swing / bridge example."},
                    ],
                    "formulas": [
                        {"expression": "Δφ = (2π / λ) · Δx", "meaning": "Phase difference from path difference", "unit": "rad"}
                    ],
                    "units_and_symbols": [
                        {"symbol": "Δφ", "name": "Phase difference", "unit": "radian"},
                        {"symbol": "Δx", "name": "Path difference", "unit": "meter (m)"},
                    ],
                    "short_answer_questions": [
                        {"q_en": "Define constructive and destructive interference.", "a_en": "Constructive: Δx = nλ (max intensity); Destructive: Δx = (n+1/2)λ (min intensity).", "a_te": "నిర్మాణాత్మక: Δx = nλ (గరిష్ట తీవ్రత); వినాశకర: Δx = (n+1/2)λ (కనిష్ట తీవ్రత)."},
                    ],
                    "long_answer_questions": [
                        {"q_en": "Explain standing waves with nodes and antinodes on a stretched string.", "points": ["Opposite travelling waves", "Nodes & antinodes", "Harmonics condition"]},
                    ],
                },
                audio_script_te="అధ్యారోపణ సూత్రం మరియు అనునాదం. రెండు తరంగాలు కలిసినప్పుడు వాటి స్థానభ్రంశాల మొత్తం ఫలిత స్థానభ్రంశం అవుతుంది. బాహ్య పౌనఃపున్యం సహజ పౌనఃపున్యానికి సమానమైనప్పుడు వచ్చే గరిష్ట కంపనాన్ని అనునాదం అంటారు.",
                approval_status="approved",
                content_source="DEMO",
                is_demo=True,
            ),
            Lesson(
                chapter_id=waves_ch.id,
                document_id=demo_doc.id,
                page_number=4,
                topic_order=4,
                title_en="Doppler Effect & Chapter Revision",
                title_te="డాప్లర్ ప్రభావం మరియు పరీక్షా పునశ్చరణ",
                original_english=(
                    "The Doppler effect is the apparent change in frequency of a wave observed when there is relative "
                    "motion between the source and the observer. For sound waves in stationary air, "
                    "f' = f (v + vo) / (v - vs), where vo is observer velocity (positive toward source) and "
                    "vs is source velocity (positive toward observer)."
                ),
                telugu_simple=(
                    "ధ్వని జనకం (source) మరియు వినేవారు (observer) మధ్య సాపేక్ష చలనం ఉన్నప్పుడు వినిపించే శబ్ద పౌనఃపున్యం "
                    "(pitch) మారుతున్నట్లు అనిపించడాన్ని Doppler Effect అంటారు. "
                    "ఉదాహరణకు అంబులెన్స్ మన వైపు వస్తున్నప్పుడు సైరన్ సన్నగా/ఎక్కువ పిచ్‌తో వినిపిస్తుంది; "
                    "దూరంగా వెళుతున్నప్పుడు తక్కువ పిచ్‌తో వినిపిస్తుంది."
                ),
                telugu_detailed=(
                    "Doppler సూత్రం: f' = f · (v + vₒ) / (v - vₛ)\n"
                    "• v = గాలిలో ధ్వని వేగం\n"
                    "• vₒ = వినేవారి వేగం (జనకం వైపు వస్తుంటే +)\n"
                    "• vₛ = జనకం వేగం (వినేవారి వైపు వస్తుంటే +)\n"
                    "పరీక్షలో sign convention (+ లేదా -) చాలా ముఖ్యం: దగ్గరగా వస్తుంటే f' పెరగాలి; దూరంగా పోతుంటే f' తగ్గాలి."
                ),
                difficult_terms=[
                    {"term_en": "Doppler Effect", "meaning_te": "ధ్వని జనకం మరియు శ్రోత మధ్య సాపేక్ష చలనం వల్ల వినిపించే పౌనఃపున్యంలో కలిగే మార్పు", "note_en": "Used in radar & medical ultrasound", "teacher_approved": False},
                    {"term_en": "Apparent Frequency", "meaning_te": "శ్రోతకు వినిపించే మారిన పౌనఃపున్యం (f')", "note_en": "Differs from actual f during relative motion", "teacher_approved": False},
                ],
                real_world_examples=[
                    {
                        "title_en": "Ambulance Siren Passing By",
                        "title_te": "అంబులెన్స్ సైరన్ శబ్ద మార్పు",
                        "description_en": "As an ambulance approaches, sound waves bunch up and pitch rises. As it drives away, waves stretch out and pitch drops.",
                        "description_te": "అంబులెన్స్ దగ్గరకు వచ్చేటప్పుడు ధ్వని అలలు దగ్గరగా చేరి ఎక్కువ పిచ్‌తో వినిపిస్తాయి. దాటి వెళ్లాక అలలు విస్తరించి తక్కువ పిచ్‌తో వినిపిస్తాయి.",
                    }
                ],
                step_by_step=[
                    {"step": 1, "en": "Check whether source or observer moves toward or away from the other.", "te": "జనకం లేదా శ్రోత దగ్గరకు వస్తున్నారా లేదా దూరంగా వెళ్తున్నారా చూడండి."},
                    {"step": 2, "en": "Assign signs so approaching increases f' and receding decreases f'.", "te": "దగ్గరకు వస్తుంటే f' పెరిగేలా, దూరంగా పోతుంటే తగ్గేలా గుర్తులు పెట్టండి."},
                ],
                worked_examples=[],
                formulas=[
                    {"expression": "f' = f (v + vₒ) / (v - vₛ)", "name_en": "Doppler Effect Formula", "name_te": "డాప్లర్ ప్రభావ సూత్రం", "variables": ["f' = apparent frequency", "f = actual frequency", "v = speed of sound"], "unit": "Hz"},
                ],
                key_takeaways=[
                    {"en": "Approaching → higher apparent pitch (f' > f).", "te": "దగ్గరకు వస్తే ఎక్కువ పిచ్ (f' > f)."},
                    {"en": "Receding → lower apparent pitch (f' < f).", "te": "దూరంగా వెళితే తక్కువ పిచ్ (f' < f)."},
                ],
                check_questions=[
                    {"question_en": "Does actual frequency of the ambulance siren change?", "question_te": "అంబులెన్స్ సైరన్ అసలు పౌనఃపున్యం నిజంగా మారుతుందా?", "answer_en": "No, only the apparent frequency heard by the observer changes.", "answer_te": "లేదు, శ్రోతకు వినిపించే పౌనఃపున్యం (apparent frequency) మాత్రమే మారుతుంది."},
                ],
                exam_notes={
                    "one_page_summary": "Complete Chapter Formula Sheet: T = 1/f, v = fλ, Δφ = (2π/λ)Δx, F = ma, f' = f(v + vo)/(v - vs).",
                    "key_definitions": [
                        {"term": "Doppler Effect", "definition_en": "Apparent change in observed frequency due to relative motion between source and observer.", "explanation_te": "జనకం మరియు శ్రోత మధ్య సాపేక్ష చలనం వల్ల వినిపించే పౌనఃపున్య మార్పు.", "exam_tip": "Check signs carefully before substituting values."},
                    ],
                    "formulas": [
                        {"expression": "f' = f (v + vₒ) / (v - vₛ)", "meaning": "Apparent frequency", "unit": "Hz"}
                    ],
                    "units_and_symbols": [
                        {"symbol": "f'", "name": "Apparent frequency", "unit": "Hz"}
                    ],
                    "short_answer_questions": [
                        {"q_en": "Give two real-life applications of the Doppler effect.", "a_en": "Speed radar guns, medical Doppler ultrasound, and astronomical red-shift measurements.", "a_te": "ట్రాఫిక్ స్పీడ్ రాడార్, మెడికల్ అల్ట్రాసౌండ్, మరియు ఖగోళ శాస్త్రం (red-shift)."},
                    ],
                    "long_answer_questions": [
                        {"q_en": "Explain Doppler effect for a moving source and stationary observer with formula and application.", "points": ["Concept", "Formula", "Approaching vs receding", "Applications"]},
                    ],
                },
                audio_script_te="డాప్లర్ ప్రభావం. అంబులెన్స్ దగ్గరకు వస్తున్నప్పుడు సైరన్ సన్నగా వినిపించడానికి కారణం Doppler Effect. సూత్రం f prime = f into v + vo by v - vs.",
                approval_status="pending_review",
                content_source="DEMO",
                is_demo=True,
            ),
        ]
        db.add_all(lessons_seed)
        db.commit()

    # 7. Seed Quiz with Misconception Detection
    if db.query(Quiz).filter(Quiz.chapter_id == waves_ch.id).count() == 0:
        quiz = Quiz(
            chapter_id=waves_ch.id,
            title="Engineering Physics — Waves & Wave Motion Practice Quiz (DEMO)",
            mode="exam",
            is_demo=True,
        )
        db.add(quiz)
        db.commit()
        db.refresh(quiz)

        questions = [
            Question(
                quiz_id=quiz.id,
                question_type="mcq",
                prompt_en="What is the SI unit of Frequency (f)?",
                prompt_te="పౌనఃపున్యం (Frequency) యొక్క SI యూనిట్ ఏమిటి?",
                options=["meter (m)", "Hertz (Hz)", "m/s", "newton (N)"],
                correct_answer="Hertz (Hz)",
                explanation_en="Frequency counts complete oscillations per second, measured in Hertz (1 Hz = 1 s⁻¹).",
                explanation_te="పౌనఃపున్యం ఒక సెకనులో జరిగే ప్రకంపనల సంఖ్యను కొలుస్తుంది, కాబట్టి దీని యూనిట్ Hertz (Hz).",
                concept_tag="frequency_vs_wavelength",
                misconception_note_te="విద్యార్థులు తరచూ Frequency (Hz) మరియు Wavelength (m) ను గందరగోళానికి గురిచేస్తారు. Frequency అంటే 'సెకనుకు ఎన్ని అలలు', Wavelength అంటే 'రెండు అలల మధ్య దూరం'.",
                misconception_example="ఒక రోడ్డుపై సెకనుకు వెళ్లే బస్సుల సంఖ్య Frequency; రెండు బస్సుల మధ్య దూరం Wavelength.",
                follow_up_question={
                    "prompt_en": "Follow-up: Which quantity measures the physical distance between two consecutive crests?",
                    "prompt_te": "మరోసారి ప్రయత్నించండి: రెండు వరుస శృంగాల (crests) మధ్య దూరాన్ని కొలిచే రాశి ఏది?",
                    "options": ["Frequency (Hz)", "Wavelength (m)", "Time Period (s)"],
                    "correct_answer": "Wavelength (m)",
                    "explanation_te": "సరైనది! రెండు వరుస శృంగాల మధ్య దూరాన్ని Wavelength (λ) అంటారు, యూనిట్ meter (m).",
                },
                difficulty="easy",
            ),
            Question(
                quiz_id=quiz.id,
                question_type="mcq",
                prompt_en="In a transverse wave, particles of the medium vibrate:",
                prompt_te="తిర్యక్ తరంగం (Transverse Wave) లో యానక కణాలు ఏ దిశలో కంపిస్తాయి?",
                options=[
                    "Parallel to wave propagation",
                    "Perpendicular to wave propagation",
                    "In circular orbits only",
                    "They do not vibrate at all",
                ],
                correct_answer="Perpendicular to wave propagation",
                explanation_en="Transverse waves have particle vibrations perpendicular (90°) to the direction of energy travel, forming crests and troughs.",
                explanation_te="తిర్యక్ తరంగంలో కణాలు తరంగ ప్రసార దిశకు లంబంగా (90°) పైకీ కిందకీ కంపిస్తాయి.",
                concept_tag="wave_types",
                misconception_note_te="తిర్యక్ (Transverse) మరియు అనుదైర్ఘ్య (Longitudinal) తరంగాలను వేరుచేసి గుర్తుంచుకోండి: T-రంగం అంటే 'T' ఆకారం లాగా లంబంగా (Perpendicular)!",
                misconception_example="తాడును పైకి-కిందకి కదిపితే అల ముందుకు వెళుతుంది — ఇది Transverse Wave.",
                follow_up_question={
                    "prompt_en": "Follow-up: Sound waves in air are an example of:",
                    "prompt_te": "గాలిలో ధ్వని తరంగాలు దేనికి ఉదాహరణ?",
                    "options": ["Transverse wave", "Longitudinal wave", "Electromagnetic wave"],
                    "correct_answer": "Longitudinal wave",
                    "explanation_te": "ధ్వని తరంగాలలో గాలి కణాలు తరంగ దిశకు సమాంతరంగా కంపిస్తాయి కాబట్టి అవి Longitudinal waves.",
                },
                difficulty="easy",
            ),
            Question(
                quiz_id=quiz.id,
                question_type="mcq",
                prompt_en="A wave has frequency 500 Hz and wavelength 0.68 m. What is its wave velocity?",
                prompt_te="ఒక తరంగం పౌనఃపున్యం 500 Hz మరియు తరంగదైర్ఘ్యం 0.68 m అయితే తరంగ వేగం ఎంత?",
                options=["340 m/s", "735 m/s", "500.68 m/s", "0.34 m/s"],
                correct_answer="340 m/s",
                explanation_en="Using v = fλ = 500 × 0.68 = 340 m/s.",
                explanation_te="v = fλ సూత్రం ప్రకారం: v = 500 × 0.68 = 340 m/s.",
                concept_tag="wave_equation",
                misconception_note_te="సూత్రం v = fλ లో గుణకారం చేయాలి, కూడటం లేదా భాగించడం కాదు.",
                misconception_example="వేగం = సెకనుకు అలల సంఖ్య (500) × ప్రతి అల పొడవు (0.68 m) = 340 m/s.",
                follow_up_question={
                    "prompt_en": "Follow-up: If v = 300 m/s and f = 100 Hz, what is wavelength λ?",
                    "prompt_te": "v = 300 m/s మరియు f = 100 Hz అయితే λ విలువ ఎంత?",
                    "options": ["3 m", "30000 m", "0.33 m"],
                    "correct_answer": "3 m",
                    "explanation_te": "λ = v / f = 300 / 100 = 3 m.",
                },
                difficulty="medium",
            ),
            Question(
                quiz_id=quiz.id,
                question_type="true_false",
                prompt_en="True or False: In a standing wave, nodes are points of maximum displacement.",
                prompt_te="సత్యమా అసత్యమా: స్థిర తరంగంలో నిస్పందన బిందువులు (nodes) గరిష్ట స్థానభ్రంశం కలిగి ఉంటాయి.",
                options=["True", "False"],
                correct_answer="False",
                explanation_en="False. Nodes have ZERO displacement; antinodes have maximum displacement.",
                explanation_te="అసత్యం. Nodes వద్ద స్థానభ్రంశం సున్నా (0). గరిష్ట స్థానభ్రంశం Antinodes వద్ద ఉంటుంది.",
                concept_tag="standing_waves",
                misconception_note_te="Node = No displacement (0) అని ఆంగ్ల అక్షరం 'N' తో గుర్తుంచుకోండి.",
                misconception_example="గిటార్ తీగను కట్టిన రెండు చివరలు కదలవు — అవి Nodes.",
                follow_up_question={
                    "prompt_en": "Follow-up: Points of maximum vibration in a standing wave are called:",
                    "prompt_te": "స్థిర తరంగంలో గరిష్టంగా కంపించే బిందువులను ఏమంటారు?",
                    "options": ["Nodes", "Antinodes", "Crests only"],
                    "correct_answer": "Antinodes",
                    "explanation_te": "సరైనది! Antinodes వద్ద కంపనం గరిష్టంగా ఉంటుంది.",
                },
                difficulty="medium",
            ),
            Question(
                quiz_id=quiz.id,
                question_type="mcq",
                prompt_en="When an ambulance siren approaches a stationary listener, the apparent pitch:",
                prompt_te="అంబులెన్స్ సైరన్ మన వైపు వస్తున్నప్పుడు వినిపించే శబ్ద పిచ్ (apparent frequency):",
                options=["Increases", "Decreases", "Stays zero", "Becomes transverse"],
                correct_answer="Increases",
                explanation_en="By the Doppler effect, relative approach compresses wavefronts, increasing apparent frequency f' > f.",
                explanation_te="డాప్లర్ ప్రభావం వల్ల అంబులెన్స్ దగ్గరకు వస్తున్నప్పుడు ధ్వని అలలు దగ్గరగా చేరి పౌనఃపున్యం (pitch) పెరుగుతుంది.",
                concept_tag="doppler_effect",
                misconception_note_te="సైరన్ అసలు పౌనఃపున్యం మారదు; మనకు వినిపించే (apparent) పౌనఃపున్యం మాత్రమే దగ్గరకు వస్తున్నప్పుడు పెరుగుతుంది.",
                misconception_example="మీరు బైక్ మీద నిలబడి ఉన్నప్పుడు ట్రైన్ హారన్ దగ్గరకు వచ్చే కొద్దీ సన్నగా పెరుగుతున్నట్లు వినిపిస్తుంది.",
                follow_up_question={
                    "prompt_en": "Follow-up: When the ambulance moves away from you, apparent frequency:",
                    "prompt_te": "అంబులెన్స్ మీ నుండి దూరంగా వెళుతున్నప్పుడు వినిపించే పిచ్:",
                    "options": ["Increases", "Decreases"],
                    "correct_answer": "Decreases",
                    "explanation_te": "సరైనది! దూరంగా వెళుతున్నప్పుడు పిచ్ తగ్గుతుంది.",
                },
                difficulty="easy",
            ),
        ]
        db.add_all(questions)
        db.commit()

    # 8. Seed initial student progress on Lesson 1 so Dashboard has real state
    first_lesson = db.query(Lesson).filter(Lesson.chapter_id == waves_ch.id, Lesson.topic_order == 1).first()
    if first_lesson and db.query(StudentProgress).filter(StudentProgress.user_id == student.id).count() == 0:
        db.add(
            StudentProgress(
                user_id=student.id,
                chapter_id=waves_ch.id,
                lesson_id=first_lesson.id,
                status="in_progress",
                completion_percent=65.0,
                time_spent_seconds=540,
                last_mode="learn",
            )
        )
        db.commit()

    # 9. Seed one flagged tutor question so Teacher Workspace shows live review queue
    if db.query(TutorConversation).filter(TutorConversation.user_id == student.id).count() == 0:
        db.add(
            TutorConversation(
                user_id=student.id,
                chapter_id=waves_ch.id,
                document_id=demo_doc.id,
                question="Explain quantum tunneling in semiconductors.",
                answer_en="Information related to this question is not currently available in your selected chapter. Please consult your teacher.",
                answer_te="ఈ ప్రశ్నకు సంబంధించిన సమాచారం ప్రస్తుతం మీరు ఎంచుకున్న పాఠ్యాంశంలో అందుబాటులో లేదు. దయచేసి మీ ఉపాధ్యాయుడిని సంప్రదించండి.",
                technical_terms=[],
                citations=[],
                evidence_status="not_found",
                confidence_score=0.05,
                flagged_for_teacher=True,
                ai_mode="DEMO",
            )
        )
        db.commit()
