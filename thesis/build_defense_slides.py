from pathlib import Path
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN
from pptx.util import Inches, Pt

THESIS_DIR = Path(r"C:\Users\PASKALINA\.gemini\antigravity\scratch\studyflow-thesis\thesis")
FIG_DIR = THESIS_DIR / "figures"
PPTX_PATH = THESIS_DIR / "Paskalina_Mashimba_Defense_Presentation.pptx"

TOTAL_SLIDES = 17

# Calm Academic Baby Blue / Warm Cream / Soft Beige / Neutral Gray Palette
BABY_BLUE = RGBColor(0xCB, 0xE7, 0xF7)
BABY_BLUE_ACCENT = RGBColor(0x6E, 0xB5, 0xDE)
CREAM_BG = RGBColor(0xFA, 0xF7, 0xF2)
BEIGE_SOFT = RGBColor(0xF2, 0xEB, 0xE0)
GRAY_DARK = RGBColor(0x2C, 0x31, 0x38)
GRAY_MID = RGBColor(0x5A, 0x62, 0x6E)
GRAY_SOFT = RGBColor(0x6C, 0x72, 0x7D)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
BORDER = RGBColor(0xD8, 0xD4, 0xCC)


def set_bg(slide, color):
    bg = slide.background
    fill = bg.fill
    fill.solid()
    fill.fore_color.rgb = color


def add_header(slide, title, subtitle="", slide_num=None):
    # Subtle top baby-blue accent strip
    strip = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0), Inches(0), Inches(13.333), Inches(0.12))
    strip.fill.solid()
    strip.fill.fore_color.rgb = BABY_BLUE_ACCENT
    strip.line.fill.background()

    tb = slide.shapes.add_textbox(Inches(0.6), Inches(0.26), Inches(11.8), Inches(0.62))
    tf = tb.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    r = p.add_run()
    r.text = title
    r.font.name = "Calibri"
    r.font.size = Pt(25)
    r.font.bold = True
    r.font.color.rgb = GRAY_DARK

    if subtitle:
        tb2 = slide.shapes.add_textbox(Inches(0.6), Inches(0.84), Inches(12.1), Inches(0.36))
        tf2 = tb2.text_frame
        tf2.word_wrap = True
        p2 = tf2.paragraphs[0]
        r2 = p2.add_run()
        r2.text = subtitle
        r2.font.name = "Calibri"
        r2.font.size = Pt(13)
        r2.font.color.rgb = GRAY_SOFT

    if slide_num is not None:
        ft = slide.shapes.add_textbox(Inches(0.6), Inches(7.05), Inches(12.1), Inches(0.3))
        ftf = ft.text_frame
        fp = ftf.paragraphs[0]
        fp.alignment = PP_ALIGN.RIGHT
        fr = fp.add_run()
        fr.text = f"StudyFlow · Diploma Defense · Paskalina Mashimba (96823)   |   {slide_num} / {TOTAL_SLIDES}"
        fr.font.name = "Calibri"
        fr.font.size = Pt(10)
        fr.font.color.rgb = GRAY_SOFT


def add_card(slide, left, top, width, height, title, bullets, accent=BABY_BLUE_ACCENT, fill_color=WHITE):
    shape = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(left), Inches(top), Inches(width), Inches(height))
    shape.fill.solid()
    shape.fill.fore_color.rgb = fill_color
    shape.line.color.rgb = BORDER
    shape.line.width = Pt(1.2)

    bar = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(left + 0.02), Inches(top + 0.02), Inches(width - 0.04), Inches(0.09))
    bar.fill.solid()
    bar.fill.fore_color.rgb = accent
    bar.line.fill.background()

    tb = slide.shapes.add_textbox(Inches(left + 0.25), Inches(top + 0.22), Inches(width - 0.5), Inches(height - 0.35))
    tf = tb.text_frame
    tf.word_wrap = True

    p0 = tf.paragraphs[0]
    p0.space_after = Pt(8)
    r0 = p0.add_run()
    r0.text = title
    r0.font.name = "Calibri"
    r0.font.size = Pt(16)
    r0.font.bold = True
    r0.font.color.rgb = GRAY_DARK

    for b in bullets:
        p = tf.add_paragraph()
        p.space_after = Pt(6)
        r = p.add_run()
        r.text = f"•  {b}"
        r.font.name = "Calibri"
        r.font.size = Pt(12.8)
        r.font.color.rgb = GRAY_DARK


def add_notes(slide, text):
    notes_slide = slide.notes_slide
    notes_slide.notes_text_frame.text = text


def add_table(slide, left, top, width, height, headers, rows):
    table_shape = slide.shapes.add_table(len(rows) + 1, len(headers), Inches(left), Inches(top), Inches(width), Inches(height))
    tbl = table_shape.table
    for c, h in enumerate(headers):
        cell = tbl.cell(0, c)
        cell.fill.solid()
        cell.fill.fore_color.rgb = BABY_BLUE
        p = cell.text_frame.paragraphs[0]
        r = p.add_run()
        r.text = h
        r.font.name = "Calibri"
        r.font.size = Pt(12.5)
        r.font.bold = True
        r.font.color.rgb = GRAY_DARK

    for r_idx, row in enumerate(rows):
        for c_idx, val in enumerate(row):
            cell = tbl.cell(r_idx + 1, c_idx)
            cell.fill.solid()
            cell.fill.fore_color.rgb = WHITE if r_idx % 2 == 0 else CREAM_BG
            p = cell.text_frame.paragraphs[0]
            r = p.add_run()
            r.text = val
            r.font.name = "Calibri"
            r.font.size = Pt(11.3)
            r.font.bold = c_idx == 0
            r.font.color.rgb = GRAY_DARK


def add_picture_fit(slide, img_path, left, top, max_w, max_h):
    from PIL import Image
    with Image.open(img_path) as im:
        iw, ih = im.size
    ratio = iw / ih
    w = max_w
    h = w / ratio
    if h > max_h:
        h = max_h
        w = h * ratio
    x = left + (max_w - w) / 2
    y = top + (max_h - h) / 2
    slide.shapes.add_picture(str(img_path), Inches(x), Inches(y), width=Inches(w), height=Inches(h))


def build():
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    blank = prs.slide_layouts[6]

    # ---------- SLIDE 1: Title ----------
    s1 = prs.slides.add_slide(blank)
    set_bg(s1, CREAM_BG)

    left_panel = s1.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0), Inches(0), Inches(0.55), Inches(7.5))
    left_panel.fill.solid()
    left_panel.fill.fore_color.rgb = BABY_BLUE_ACCENT
    left_panel.line.fill.background()

    accent_bar = s1.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0.95), Inches(1.1), Inches(1.4), Inches(0.1))
    accent_bar.fill.solid()
    accent_bar.fill.fore_color.rgb = BABY_BLUE_ACCENT
    accent_bar.line.fill.background()

    tb = s1.shapes.add_textbox(Inches(0.95), Inches(1.38), Inches(11.5), Inches(5.2))
    tf = tb.text_frame
    tf.word_wrap = True

    p_kicker = tf.paragraphs[0]
    p_kicker.space_after = Pt(10)
    rk = p_kicker.add_run()
    rk.text = "DIPLOMA THESIS DEFENSE · FIRST-DEGREE COMPUTER SCIENCE STUDIES"
    rk.font.name = "Calibri"
    rk.font.size = Pt(13)
    rk.font.bold = True
    rk.font.color.rgb = GRAY_SOFT

    p_title = tf.add_paragraph()
    p_title.space_after = Pt(12)
    rt = p_title.add_run()
    rt.text = "Design and Implementation of a System to Manage Students' Learning Process"
    rt.font.name = "Calibri"
    rt.font.size = Pt(36)
    rt.font.bold = True
    rt.font.color.rgb = GRAY_DARK

    p_pl = tf.add_paragraph()
    p_pl.space_after = Pt(28)
    rpl = p_pl.add_run()
    rpl.text = "Projekt i implementacja systemu wspomagającego proces uczenia"
    rpl.font.name = "Calibri"
    rpl.font.size = Pt(18)
    rpl.font.italic = True
    rpl.font.color.rgb = GRAY_MID

    p_meta = tf.add_paragraph()
    p_meta.space_after = Pt(6)
    rm = p_meta.add_run()
    rm.text = "Author: Paskalina Mashimba (Album No.: 96823)"
    rm.font.name = "Calibri"
    rm.font.size = Pt(16)
    rm.font.bold = True
    rm.font.color.rgb = GRAY_DARK

    p_sup = tf.add_paragraph()
    p_sup.space_after = Pt(14)
    rs = p_sup.add_run()
    rs.text = "Thesis Supervisor: dr inż. Adam Krechowicz   ·   Kielce University of Technology (WEAiI)   ·   2026/27"
    rs.font.name = "Calibri"
    rs.font.size = Pt(14)
    rs.font.color.rgb = GRAY_SOFT

    p_url = tf.add_paragraph()
    ru = p_url.add_run()
    ru.text = "Live Application: https://studyflow-thesis.vercel.app   ·   Open Source: github.com/PaskalinaMashimba/studyflow-thesis"
    ru.font.name = "Calibri"
    ru.font.size = Pt(12)
    ru.font.color.rgb = GRAY_MID

    add_notes(s1, "Good morning/afternoon Committee Members. My name is Paskalina Mashimba, album number 96823. Today I am presenting my engineering diploma thesis: Design and Implementation of a System to Manage Students' Learning Process, supervised by dr inż. Adam Krechowicz.")

    # ---------- SLIDE 2: Motivation, Objective & Scope ----------
    s2 = prs.slides.add_slide(blank)
    set_bg(s2, CREAM_BG)
    add_header(s2, "Motivation, Objective & Thesis Scope", "Turning dense lecture PDFs and passive reading into guided, measurable active mastery", 2)
    add_card(s2, 0.6, 1.45, 5.9, 5.2, "The Student Learning Problem", [
        "Lecture PDFs, textbook chapters, and notes live across disconnected portals and folders.",
        "Passive re-reading gives an illusion of competence with little diagnostic feedback (Roediger & Karpicke, 2006; Dunlosky et al., 2013).",
        "Dense teacher handouts overwhelm students who lack a step-by-step roadmap or guided follow-up Q&A.",
        "Students need private ownership of their study records while respecting lecturers' copyrights."
    ], accent=GRAY_MID)
    add_card(s2, 6.8, 1.45, 5.9, 5.2, "Official Thesis Objective & Delivered System", [
        "StudyFlow: a live cloud full-stack web app managing each student's personal learning process.",
        "Dedicated subject workspaces: Materials → Step-by-Step Study Plan → Quizzes → Progress + Ask AI Side Tutor.",
        "Automatic weak-topic alerts (<70%), Beginner → Medium → Expert mastery tiers, Peer Challenges, JSON export, and OWASP security hardening.",
        "Verified via 16 automated Vitest/PostgreSQL tests, 0-error live Playwright checks, and 4 reproducible benchmarks."
    ], accent=BABY_BLUE_ACCENT)
    add_notes(s2, "This thesis fulfills all five parts of the official assignment: characteristics of learning applications, system design, implementation, experimental testing, and conclusions. Cognitive psychology proves active retrieval practice dramatically outperforms passive re-reading.")

    # ---------- SLIDE 3: Existing Solutions Comparison ----------
    s3 = prs.slides.add_slide(blank)
    set_bg(s3, CREAM_BG)
    add_header(s3, "Characteristics of Existing Learning Applications", "How StudyFlow fills the gap left by Moodle, NotebookLM, Quizlet, and Anki", 3)
    add_table(
        s3, 0.6, 1.45, 12.1, 4.95,
        ["Platform", "What It Does Well", "Gap Relative to StudyFlow"],
        [
            ["Moodle", "Full institutional LMS: official course management, assignments, formal grading.", "Teacher-centered; passive PDF downloads with no personal step-by-step study plan, side AI tutor, or weak-topic tracker."],
            ["Google NotebookLM", "Strong source-grounded summaries and Q&A from uploaded documents.", "Ad-hoc notebooks rather than a course progress tracker; no longitudinal quiz attempt history or open self-hosting."],
            ["Quizlet", "Popular flashcards, practice tests, and AI study guides.", "Advanced AI modes require paid subscription; closed proprietary ecosystem."],
            ["Anki", "Gold-standard spaced-repetition flashcards (SM-2 / FSRS).", "Manual card authoring; no PDF text ingestion, study plans, or course-level topic diagnostics."],
            ["StudyFlow (Thesis)", "Student-centered subject workspaces + clickable Study Plans + Ask AI Tutor + PDF-to-quiz pipeline + weak-topic & mastery analytics.", "Open, self-hostable 14-table PostgreSQL stack with teacher attribution, OWASP security hardening, and 1-click JSON export."]
        ]
    )
    add_notes(s3, "AI summarization alone is already solved by commercial tools. StudyFlow's engineering contribution is unifying subject workspaces, step-by-step guided study plans, source-cited AI follow-up Q&A, longitudinal weak-topic mastery tracking, and privacy-respecting OWASP security.")

    # ---------- SLIDE 4: Teachers' Rights & OWASP Security Hardening ----------
    s4 = prs.slides.add_slide(blank)
    set_bg(s4, CREAM_BG)
    add_header(s4, "OWASP Security Hardening & Teachers' Rights by Design", "Defense-in-depth authentication, session revocation, audit trails, and copyright controls", 4)
    add_table(
        s4, 0.6, 1.45, 12.1, 5.05,
        ["Security / Ethical Dimension", "StudyFlow Architectural Implementation"],
        [
            ["Authentication & Sessions", "bcrypt (cost 12) + strong password policy (>=8 chars, upper/lower/digit) + JWT with unique jti + server-side revoked_tokens deny-list on logout (verified 401 on reuse)."],
            ["Brute-Force & Edge Protection", "Dedicated auth rate limiter (25 req / 15 min on login & register), strict CORS allowlist, Helmet + Vercel headers (X-Frame-Options: DENY, nosniff, Referrer-Policy, Permissions-Policy)."],
            ["Auditability & Privacy", "security_audit_logs records REGISTER, LOGIN_SUCCESS/FAILED, LOGOUT, deletions & admin actions—visible in Admin Console with ZERO access to private student PDFs/notes."],
            ["Lecturer Attribution & Isolation", "Mandatory author_name & source_reference shown on every summary/quiz/citation; SQL WHERE user_id = $1 + privacy_scope='private'; Peer Challenges share question snapshots only."],
            ["Immediate Erasure Right", "PostgreSQL ON DELETE CASCADE atomically erases a material and all derived summaries, quizzes, questions, and attempts after native <dialog> confirmation."]
        ]
    )
    add_notes(s4, "Security and teachers' rights were engineered directly into the database and middleware rather than left as disclaimers. Even after signing out, a stolen JWT is rejected with HTTP 401 via our server-side revoked_tokens table, and every auth event is audited for the administrator without ever exposing private student documents.")

    # ---------- SLIDE 5: Use Case Diagram ----------
    s5 = prs.slides.add_slide(blank)
    set_bg(s5, WHITE)
    add_header(s5, "Functional Scope & UML Use-Case Model", "18 Functional Requirements (FR-01 to FR-18) across Student and Administrator actors", 5)
    add_picture_fit(s5, FIG_DIR / "fig_01_use_case.png", 0.7, 1.35, 11.9, 5.5)
    add_notes(s5, "Students manage subjects, attributed PDFs, clickable Study Plans, Ask AI follow-up Q&A, AI summaries and quizzes, weak-topic tracking, and peer challenges. Administrators manage account status, aggregate metrics, and Security Audit Logs without ever accessing private student notes.")

    # ---------- SLIDE 6: System Architecture ----------
    s6 = prs.slides.add_slide(blank)
    set_bg(s6, WHITE)
    add_header(s6, "Layered System & Cloud Deployment Architecture", "React 19 SPA (Vercel) · Express + TypeScript REST API (Render) · PostgreSQL 16", 6)
    add_picture_fit(s6, FIG_DIR / "fig_02_architecture.png", 0.6, 1.35, 12.1, 5.5)
    add_notes(s6, "StudyFlow runs live on zero-cost cloud infrastructure: Vercel serves the React SPA with security headers, Render runs the TypeScript Express API with JWT revocation and rate limiting, and Render PostgreSQL 16 stores 14 normalized tables. All secrets stay strictly server-side.")

    # ---------- SLIDE 7: Database Model (14 Tables) ----------
    s7 = prs.slides.add_slide(blank)
    set_bg(s7, WHITE)
    add_header(s7, "Normalized Relational Database Schema (PostgreSQL 16)", "14 tables · BIGINT IDENTITY PKs · Explicit FK B-Tree indexes · JSONB · ON DELETE CASCADE", 7)
    add_picture_fit(s7, FIG_DIR / "fig_03_erd.png", 0.5, 1.32, 12.3, 5.6)
    add_notes(s7, "Our PostgreSQL 16 schema spans 14 normalized tables across five subsystems: core academic records, AI summaries/study plans/tutor chat, assessment & peer challenges, OWASP security (revoked_tokens, security_audit_logs), and async AI jobs—every foreign key explicitly indexed.")

    # ---------- SLIDE 8: AI Pipeline ----------
    s8 = prs.slides.add_slide(blank)
    set_bg(s8, WHITE)
    add_header(s8, "6-Stage Resilient AI Processing Pipeline", "PDF magic-byte check, semantic chunking, Gemini JSON + retry repair & local NLP fallback", 8)
    add_picture_fit(s8, FIG_DIR / "fig_04_ai_pipeline.png", 0.6, 1.45, 12.1, 5.3)
    add_notes(s8, "Long PDFs pass magic-byte verification, text extraction, and 6,500-char sentence-aware overlapping chunking. Model outputs are validated with strict Zod schemas plus one automatic repair retry, and our deterministic local academic NLP engine guarantees 100% uptime even without external API keys.")

    # ---------- SLIDE 9: Live UI - Minimal Login & My Subjects Workspace ----------
    s9 = prs.slides.add_slide(blank)
    set_bg(s9, CREAM_BG)
    add_header(s9, "Live UI: Progressive-Disclosure Baby Blue Workspace", "User-centered redesign: calm Baby Blue/Cream/Gray theme, 17px Inter font, zero visual clutter", 9)
    add_picture_fit(s9, FIG_DIR / "ui_01_login.png", 0.45, 1.4, 5.95, 5.35)
    add_picture_fit(s9, FIG_DIR / "ui_02_dashboard.png", 6.65, 1.4, 6.2, 5.35)
    add_notes(s9, "Guided by iterative usability feedback, we redesigned StudyFlow with progressive disclosure: a minimal centered login screen on the left and a clean AI-workspace subject sidebar on the right using a calm Baby Blue, Cream, Beige, White, and Gray palette at 17px Inter typography.")

    # ---------- SLIDE 10: Live UI - Step-by-Step Study Plan & Ask AI Side Tutor ----------
    s10 = prs.slides.add_slide(blank)
    set_bg(s10, CREAM_BG)
    add_header(s10, "Live UI: Clickable Study Plan & Ask AI Side Tutor", "Breaking overwhelming notes into simplified key points, step quizzes & cited follow-up Q&A", 10)
    add_picture_fit(s10, FIG_DIR / "ui_03_course_workspace.png", 0.45, 1.4, 6.1, 5.35)
    add_picture_fit(s10, FIG_DIR / "ui_11_ask_ai_tutor.png", 6.75, 1.4, 6.1, 5.35)
    add_notes(s10, "This is StudyFlow's key pedagogical advantage over Moodle: inside each subject, dense teacher notes become clickable Study Plan steps. Clicking a step reveals a Simple Guide with exam shortcuts, a targeted Practice Quiz, and the Ask AI side drawer answering follow-up questions with explicit lecturer citations.")

    # ---------- SLIDE 11: Live UI - Country-Aware Career & AI Outlook + Bilingual EN/PL ----------
    s11_career = prs.slides.add_slide(blank)
    set_bg(s11_career, CREAM_BG)
    add_header(s11_career, "Live UI: Career & AI Relevance by Country + Bilingual EN/PL", "Combating student demotivation in the AI era — dynamic country hiring focus in English & Polish", 11)
    add_picture_fit(s11_career, FIG_DIR / "ui_12_career_ai_en.png", 0.45, 1.38, 6.1, 5.45)
    add_picture_fit(s11_career, FIG_DIR / "ui_13_career_ai_pl.png", 6.75, 1.38, 6.1, 5.45)
    add_notes(s11_career, "Many students lose motivation wondering whether their coursework still matters in the age of AI. StudyFlow adds a dedicated Career & AI tab inside every subject that explains why the subject remains critical, how AI is applied in that field, human skills AI cannot replace, and country-specific hiring priorities—with instant English and Polish switching.")

    # ---------- SLIDE 12: Live UI - Material Summary & Active Quiz Feedback ----------
    s11 = prs.slides.add_slide(blank)
    set_bg(s11, CREAM_BG)
    add_header(s11, "Live UI: Attributed Summaries & Instant Quiz Feedback", "Clean 3-tab material view (Summary | Quizzes | Original Text) + per-question explanations", 12)
    add_picture_fit(s11, FIG_DIR / "ui_04_material_ai_summary.png", 0.45, 1.4, 6.1, 5.35)
    add_picture_fit(s11, FIG_DIR / "ui_06_quiz_results.png", 6.75, 1.4, 6.1, 5.35)
    add_notes(s11, "On the left, each uploaded material organizes Summary, Quizzes, and Original Text into clean tabs while preserving lecturer attribution. On the right, quiz submission grades answers instantly, flags weak topics below 70%, and explains every answer.")

    # ---------- SLIDE 13: Live UI - Progress Analytics & Privacy-Preserving Admin Audit Log ----------
    s12 = prs.slides.add_slide(blank)
    set_bg(s12, CREAM_BG)
    add_header(s12, "Live UI: Longitudinal Analytics & Security Audit Console", "Mastery progression + JSON export (left) · Admin user management & live OWASP audit log (right)", 13)
    add_picture_fit(s12, FIG_DIR / "ui_07_progress_analytics.png", 0.45, 1.4, 6.1, 5.35)
    add_picture_fit(s12, FIG_DIR / "ui_09_admin_panel.png", 6.75, 1.4, 6.1, 5.35)
    add_notes(s12, "On the left, students monitor score trends, weak topics, and mastery badges across all subjects and export their data in open JSON. On the right, the live Administrator console tracks user accounts and displays the real-time Security Audit Log including server-side JWT revocations—while blocking access to private student materials.")

    # ---------- SLIDE 14: Experiments 1 & 2 ----------
    s13 = prs.slides.add_slide(blank)
    set_bg(s13, WHITE)
    add_header(s13, "Experimental Evaluation: Scalability & AI Reliability", "Exp 1: 100 pages chunked in 2.61 ms  ·  Exp 2: 59.5% → 100% recovery (0% DB corruption, N=200)", 14)
    add_picture_fit(s13, FIG_DIR / "fig_05_eval_chunking.png", 0.45, 1.45, 6.1, 5.25)
    add_picture_fit(s13, FIG_DIR / "fig_06_eval_json_reliability.png", 6.75, 1.45, 6.1, 5.25)
    add_notes(s13, "In Experiment 1, semantic chunking scaled linearly up to 100 pages in 2.61 ms at 98.4% chunk utilization. In Experiment 2 across 200 fault-injected trials, single-retry schema repair raised recoverable AI fault recovery from 59.5% to 100% while rejecting all 15 unrecoverable payloads with zero database corruption.")

    # ---------- SLIDE 15: Experiments 3 & 4 ----------
    s14 = prs.slides.add_slide(blank)
    set_bg(s14, WHITE)
    add_header(s14, "Experimental Evaluation: API Concurrency & Mastery Analytics", "Exp 3: 542 req/s @ 50 users (p95 = 85.35 ms, 0% errors)  ·  Exp 4: Variance-aware mastery", 15)
    add_picture_fit(s14, FIG_DIR / "fig_07_eval_api_concurrency.png", 0.45, 1.45, 6.1, 5.25)
    add_picture_fit(s14, FIG_DIR / "fig_08_eval_mastery_convergence.png", 6.75, 1.45, 6.1, 5.25)
    add_notes(s14, "In Experiment 3 against PostgreSQL 16, the API sustained 542 requests/sec across 50 concurrent virtual students with 0% errors and 85.35 ms p95 latency. In Experiment 4, our mastery model promoted consistent high achievers to Expert by attempt 3 while preventing high-variance crammers from earning Expert status.")

    # ---------- SLIDE 16: Limitations & Future Work ----------
    s15 = prs.slides.add_slide(blank)
    set_bg(s15, CREAM_BG)
    add_header(s15, "Critical Comments, Limitations & Future Work", "Honest engineering reflection and planned next research steps", 16)
    add_card(s15, 0.6, 1.45, 5.9, 5.2, "Current Limitations", [
        "Image-only scanned PDFs without embedded text require OCR (detected cleanly with HTTP 422 guidance).",
        "Live abstractive AI quality depends on external Gemini API quotas; local NLP fallback guarantees uptime but is extractive.",
        "Evaluation verified automated correctness, live cloud security, API concurrency, and synthetic trajectories rather than a multi-semester RCT.",
        "Lifetime score average (>=80%) can temporarily keep recovering students at Medium after early low scores."
    ], accent=GRAY_MID)
    add_card(s15, 6.8, 1.45, 5.9, 5.2, "Future Work Roadmap", [
        "Integrate optional OCR / multimodal vision parsing for handwritten and scanned lecture notes.",
        "Add spaced-repetition scheduling (FSRS / SM-2) tied directly to flagged weak topics and study-plan steps.",
        "Adopt exponentially weighted moving averages for mastery tier decay.",
        "Conduct a formal System Usability Scale (SUS) study with Kielce University of Technology cohorts."
    ], accent=BABY_BLUE_ACCENT)
    add_notes(s15, "Every real engineering system involves explicit trade-offs. We document scanned PDF limits, external LLM quota dependencies, and our roadmap toward FSRS spaced repetition and a real university SUS usability study.")

    # ---------- SLIDE 16: Conclusions ----------
    s16 = prs.slides.add_slide(blank)
    set_bg(s16, CREAM_BG)

    left_p2 = s16.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0), Inches(0), Inches(0.55), Inches(7.5))
    left_p2.fill.solid()
    left_p2.fill.fore_color.rgb = BABY_BLUE_ACCENT
    left_p2.line.fill.background()

    accent_bar2 = s16.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0.95), Inches(0.85), Inches(1.4), Inches(0.1))
    accent_bar2.fill.solid()
    accent_bar2.fill.fore_color.rgb = BABY_BLUE_ACCENT
    accent_bar2.line.fill.background()

    tb = s16.shapes.add_textbox(Inches(0.95), Inches(1.15), Inches(11.6), Inches(5.7))
    tf = tb.text_frame
    tf.word_wrap = True

    p_h = tf.paragraphs[0]
    p_h.space_after = Pt(18)
    rh = p_h.add_run()
    rh.text = "Conclusions & Live Demonstration"
    rh.font.name = "Calibri"
    rh.font.size = Pt(34)
    rh.font.bold = True
    rh.font.color.rgb = GRAY_DARK

    conclusions = [
        "Delivered StudyFlow: a live cloud React 19 + Express + 14-table PostgreSQL 16 system fulfilling 100% of core and extended thesis objectives.",
        "Solved passive reading overload with clickable Step-by-Step Study Plans, simplified notes, source-cited Ask AI side tutor, and adaptive weak-topic quizzes.",
        "Engineered OWASP security hardening (server-side JWT revocation, brute-force auth rate limits, security audit logs, CSP/HTTP headers) and teachers' copyright controls.",
        "Verified via 16 automated Vitest tests, 0-error live Playwright cloud checks, and 4 reproducible empirical benchmarks."
    ]
    for c in conclusions:
        p = tf.add_paragraph()
        p.space_after = Pt(12)
        r = p.add_run()
        r.text = f"✓   {c}"
        r.font.name = "Calibri"
        r.font.size = Pt(15.5)
        r.font.color.rgb = GRAY_DARK

    p_q = tf.add_paragraph()
    p_q.space_before = Pt(22)
    rq = p_q.add_run()
    rq.text = "Thank you for your attention — ready for questions & live demo at studyflow-thesis.vercel.app"
    rq.font.name = "Calibri"
    rq.font.size = Pt(17.5)
    rq.font.bold = True
    rq.font.color.rgb = GRAY_MID

    add_notes(s16, "In summary, StudyFlow delivers solid full-stack software engineering, OWASP security hardening, user-centered guided study plans, and measurable performance across all four experiments. Thank you very much—I am ready for your questions and live demonstration.")

    prs.save(str(PPTX_PATH))
    print(f"[PPTX] Saved {TOTAL_SLIDES}-slide defense deck to {PPTX_PATH}")


if __name__ == "__main__":
    build()
