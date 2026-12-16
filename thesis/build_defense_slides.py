from pathlib import Path
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN
from pptx.util import Inches, Pt

THESIS_DIR = Path(r"C:\Users\PASKALINA\.gemini\antigravity\scratch\studyflow-thesis\thesis")
FIG_DIR = THESIS_DIR / "figures"
PPTX_PATH = THESIS_DIR / "Paskalina_Mashimba_Defense_Presentation.pptx"

NAVY = RGBColor(0x1B, 0x2A, 0x4A)
AMBER = RGBColor(0xD9, 0x6B, 0x27)
EMERALD = RGBColor(0x1E, 0x6B, 0x52)
SLATE = RGBColor(0x52, 0x62, 0x7A)
ICE_BG = RGBColor(0xE8, 0xF2, 0xFC)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
BORDER = RGBColor(0xC9, 0xD8, 0xEB)
DARK = RGBColor(0x15, 0x22, 0x38)


def set_bg(slide, color):
    bg = slide.background
    fill = bg.fill
    fill.solid()
    fill.fore_color.rgb = color


def add_header(slide, title, subtitle="", slide_num=None):
    # Subtle top amber accent strip
    strip = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0), Inches(0), Inches(13.333), Inches(0.1))
    strip.fill.solid()
    strip.fill.fore_color.rgb = AMBER
    strip.line.fill.background()

    tb = slide.shapes.add_textbox(Inches(0.6), Inches(0.28), Inches(11.4), Inches(0.65))
    tf = tb.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    r = p.add_run()
    r.text = title
    r.font.name = "Calibri"
    r.font.size = Pt(26)
    r.font.bold = True
    r.font.color.rgb = NAVY

    if subtitle:
        tb2 = slide.shapes.add_textbox(Inches(0.6), Inches(0.88), Inches(12.1), Inches(0.38))
        tf2 = tb2.text_frame
        tf2.word_wrap = True
        p2 = tf2.paragraphs[0]
        r2 = p2.add_run()
        r2.text = subtitle
        r2.font.name = "Calibri"
        r2.font.size = Pt(13)
        r2.font.color.rgb = SLATE

    if slide_num is not None:
        ft = slide.shapes.add_textbox(Inches(0.6), Inches(7.05), Inches(12.1), Inches(0.3))
        ftf = ft.text_frame
        fp = ftf.paragraphs[0]
        fp.alignment = PP_ALIGN.RIGHT
        fr = fp.add_run()
        fr.text = f"StudyFlow · Diploma Defense · Paskalina Mashimba (96823)   |   {slide_num} / 15"
        fr.font.name = "Calibri"
        fr.font.size = Pt(10)
        fr.font.color.rgb = SLATE


def add_card(slide, left, top, width, height, title, bullets, accent=NAVY, fill_color=WHITE):
    shape = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(left), Inches(top), Inches(width), Inches(height))
    shape.fill.solid()
    shape.fill.fore_color.rgb = fill_color
    shape.line.color.rgb = BORDER
    shape.line.width = Pt(1.2)

    # Top bar inside card
    bar = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(left + 0.02), Inches(top + 0.02), Inches(width - 0.04), Inches(0.08))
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
    r0.font.color.rgb = accent

    for b in bullets:
        p = tf.add_paragraph()
        p.space_after = Pt(6)
        r = p.add_run()
        r.text = f"•  {b}"
        r.font.name = "Calibri"
        r.font.size = Pt(13)
        r.font.color.rgb = DARK


def add_notes(slide, text):
    notes_slide = slide.notes_slide
    notes_slide.notes_text_frame.text = text


def add_table(slide, left, top, width, height, headers, rows):
    table_shape = slide.shapes.add_table(len(rows) + 1, len(headers), Inches(left), Inches(top), Inches(width), Inches(height))
    tbl = table_shape.table
    for c, h in enumerate(headers):
        cell = tbl.cell(0, c)
        cell.fill.solid()
        cell.fill.fore_color.rgb = NAVY
        p = cell.text_frame.paragraphs[0]
        r = p.add_run()
        r.text = h
        r.font.name = "Calibri"
        r.font.size = Pt(12.5)
        r.font.bold = True
        r.font.color.rgb = WHITE

    for r_idx, row in enumerate(rows):
        for c_idx, val in enumerate(row):
            cell = tbl.cell(r_idx + 1, c_idx)
            cell.fill.solid()
            cell.fill.fore_color.rgb = WHITE if r_idx % 2 == 0 else RGBColor(0xF5, 0xF9, 0xFE)
            p = cell.text_frame.paragraphs[0]
            r = p.add_run()
            r.text = val
            r.font.name = "Calibri"
            r.font.size = Pt(11.5)
            r.font.bold = c_idx == 0
            r.font.color.rgb = NAVY if c_idx == 0 else DARK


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
    set_bg(s1, NAVY)

    accent_bar = s1.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0.75), Inches(1.15), Inches(1.2), Inches(0.1))
    accent_bar.fill.solid()
    accent_bar.fill.fore_color.rgb = AMBER
    accent_bar.line.fill.background()

    tb = s1.shapes.add_textbox(Inches(0.75), Inches(1.4), Inches(11.8), Inches(4.8))
    tf = tb.text_frame
    tf.word_wrap = True

    p_kicker = tf.paragraphs[0]
    p_kicker.space_after = Pt(10)
    rk = p_kicker.add_run()
    rk.text = "DIPLOMA THESIS DEFENSE · FIRST-DEGREE COMPUTER SCIENCE STUDIES"
    rk.font.name = "Calibri"
    rk.font.size = Pt(13)
    rk.font.bold = True
    rk.font.color.rgb = RGBColor(0xF5, 0xA2, 0x66)

    p_title = tf.add_paragraph()
    p_title.space_after = Pt(12)
    rt = p_title.add_run()
    rt.text = "Design and Implementation of a System to Manage Students' Learning Process"
    rt.font.name = "Calibri"
    rt.font.size = Pt(36)
    rt.font.bold = True
    rt.font.color.rgb = WHITE

    p_pl = tf.add_paragraph()
    p_pl.space_after = Pt(30)
    rpl = p_pl.add_run()
    rpl.text = "Projekt i implementacja systemu wspomagającego proces uczenia"
    rpl.font.name = "Calibri"
    rpl.font.size = Pt(18)
    rpl.font.italic = True
    rpl.font.color.rgb = RGBColor(0xC2, 0xD4, 0xEC)

    p_meta = tf.add_paragraph()
    p_meta.space_after = Pt(6)
    rm = p_meta.add_run()
    rm.text = "Author: Paskalina Mashimba (Album No.: 96823)"
    rm.font.name = "Calibri"
    rm.font.size = Pt(16)
    rm.font.bold = True
    rm.font.color.rgb = WHITE

    p_sup = tf.add_paragraph()
    p_sup.space_after = Pt(6)
    rs = p_sup.add_run()
    rs.text = "Thesis Supervisor: dr inż. Adam Krechowicz   ·   Kielce University of Technology (WEAiI)   ·   2026/27"
    rs.font.name = "Calibri"
    rs.font.size = Pt(14)
    rs.font.color.rgb = RGBColor(0xB3, 0xC6, 0xE0)

    add_notes(s1, "Good morning/afternoon Committee Members. My name is Paskalina Mashimba, album number 96823. Today I am presenting my engineering diploma thesis: Design and Implementation of a System to Manage Students' Learning Process, supervised by dr inż. Adam Krechowicz.")

    # ---------- SLIDE 2: Problem, Objective & Work Plan ----------
    s2 = prs.slides.add_slide(blank)
    set_bg(s2, ICE_BG)
    add_header(s2, "Motivation, Objective & Thesis Scope", "Turning scattered lecture PDFs and passive reading into measurable active mastery", 2)
    add_card(s2, 0.6, 1.45, 5.9, 5.2, "The Student Learning Problem", [
        "Lecture PDFs, textbook chapters, and personal notes live across disconnected folders and portals.",
        "Passive re-reading gives an illusion of competence with little diagnostic feedback (Roediger & Karpicke, 2006; Dunlosky et al., 2013).",
        "Quizzes, summaries, and longitudinal progress tracking are rarely unified per course.",
        "Students need private ownership of their study records without compromising lecturers' copyrights."
    ], accent=NAVY)
    add_card(s2, 6.8, 1.45, 5.9, 5.2, "Official Thesis Objective & Delivered System", [
        "Develop StudyFlow: a full-stack web application managing the personal student learning process.",
        "One unified workspace per course: PDF/text uploads, AI summaries, manual & AI quizzes, attempt history, and weak-topic analytics (<70%).",
        "Implemented extensions: Beginner → Medium → Expert mastery tiers, opt-in Peer Challenges / Pair Quizzes, JSON data export, and privacy-preserving Admin.",
        "Verified via 15 automated Vitest tests, 0-error Playwright checks, and 4 reproducible benchmark experiments."
    ], accent=AMBER)
    add_notes(s2, "This thesis directly fulfills all five parts of the official assignment: characteristics of learning applications, system design, implementation, experimental testing, and conclusions. Cognitive psychology proves active retrieval practice dramatically outperforms passive re-reading.")

    # ---------- SLIDE 3: Existing Solutions Comparison ----------
    s3 = prs.slides.add_slide(blank)
    set_bg(s3, ICE_BG)
    add_header(s3, "Characteristics of Existing Learning Applications", "How StudyFlow fills the gap left by Moodle, NotebookLM, Quizlet, and Anki", 3)
    add_table(
        s3, 0.6, 1.45, 12.1, 4.9,
        ["Platform", "What It Does Well", "Gap Relative to StudyFlow"],
        [
            ["Moodle", "Full institutional LMS: official course management, assignments, formal grading.", "Teacher-centered, heavy setup; passive PDF downloads with no personal weak-topic tracker or AI self-test generation."],
            ["Google NotebookLM", "Strong source-grounded summaries and Q&A from uploaded documents.", "Organized as ad-hoc notebooks rather than a course progress tracker; no longitudinal quiz attempt history or open self-hosting."],
            ["Quizlet", "Popular flashcards, practice tests, and AI study guides.", "Full AI features require paid subscription; closed proprietary ecosystem."],
            ["Anki", "Gold-standard spaced-repetition flashcards (SM-2 / FSRS).", "Manual card authoring; no PDF text ingestion, summaries, or course-level topic diagnostics."],
            ["StudyFlow (Thesis)", "Student-centered per-course workspaces + PDF-to-summary/quiz AI pipeline + longitudinal weak-topic & mastery analytics.", "Open, self-hostable PostgreSQL stack with teacher attribution, private isolation, and 1-click JSON export."]
        ]
    )
    add_notes(s3, "Note that AI summarization alone is already solved by others—so AI generation is a feature here, not our main contribution. StudyFlow's value is unifying course workspaces, longitudinal attempt & weak-topic analytics, student data ownership, and privacy-respecting design.")

    # ---------- SLIDE 4: Teachers' Rights & Privacy ----------
    s4 = prs.slides.add_slide(blank)
    set_bg(s4, ICE_BG)
    add_header(s4, "Teachers' Rights & Responsible Use by Design", "Concrete database and UI controls protecting lecturers' intellectual property", 4)
    add_table(
        s4, 0.6, 1.45, 12.1, 4.9,
        ["Teacher / Academic Concern", "StudyFlow Architectural Implementation"],
        [
            ["Who owns uploaded slides?", "Lecturer stays the author: author_name & source_reference are required on upload and shown on every summary and quiz via AttributionBadge."],
            ["Could materials leak publicly?", "Strict privacy_scope = 'private' check + SQL WHERE user_id = $1 isolation. Peer challenges snapshot ONLY quiz questions—never PDFs or raw text."],
            ["External AI transmission?", "Text is sent strictly for the owner's personal output; GEMINI_API_KEY stays server-side only; built-in local NLP fallback supports zero external transmission."],
            ["Immediate removal right?", "PostgreSQL ON DELETE CASCADE atomically erases a material and all derived summaries, quizzes, questions, and attempts upon confirmation."],
            ["Admin overreach?", "Admin panel manages accounts and aggregate counts only—no endpoint exposes private student materials or summaries."]
        ]
    )
    add_notes(s4, "Ethical handling of teacher materials was engineered directly into the schema and SQL queries rather than left as a disclaimer. We even verified cross-user isolation and cascading deletion automatically in our integration test suite.")

    # ---------- SLIDE 5: Use Case Diagram ----------
    s5 = prs.slides.add_slide(blank)
    set_bg(s5, WHITE)
    add_header(s5, "Functional Scope & UML Use-Case Model", "14 Functional Requirements (FR-01 to FR-14) across Student and Admin actors", 5)
    add_picture_fit(s5, FIG_DIR / "fig_01_use_case.png", 0.7, 1.35, 11.9, 5.5)
    add_notes(s5, "Students handle registration, course workspaces, attributed PDF/text upload, AI summary and quiz generation, manual quizzes, weak-topic tracking, and peer challenges. Administrators manage user activation and aggregate stats without seeing private student content.")

    # ---------- SLIDE 6: System Architecture ----------
    s6 = prs.slides.add_slide(blank)
    set_bg(s6, WHITE)
    add_header(s6, "Layered System & Cloud Deployment Architecture", "React 19 + TypeScript (Vercel) · Node.js + Express + TypeScript (Render) · PostgreSQL 16", 6)
    add_picture_fit(s6, FIG_DIR / "fig_02_architecture.png", 0.6, 1.35, 12.1, 5.5)
    add_notes(s6, "StudyFlow uses a clean three-tier REST architecture. The browser communicates only via HTTPS JSON and Bearer JWT with the Express API. Secrets such as DATABASE_URL and GEMINI_API_KEY remain strictly on the backend server.")

    # ---------- SLIDE 7: Database Model ----------
    s7 = prs.slides.add_slide(blank)
    set_bg(s7, WHITE)
    add_header(s7, "Normalized Relational Database Schema (PostgreSQL 16)", "9 tables · BIGINT IDENTITY PKs · Explicit FK B-Tree indexes · JSONB analytics · ON DELETE CASCADE", 7)
    add_picture_fit(s7, FIG_DIR / "fig_03_erd.png", 0.6, 1.35, 12.1, 5.55)
    add_notes(s7, "Because PostgreSQL does not auto-index foreign keys, every foreign-key column has an explicit B-Tree index to speed up JOINs and cascading deletes. JSONB stores structured summary sections, MCQ options, and per-question answer details cleanly.")

    # ---------- SLIDE 8: AI Pipeline ----------
    s8 = prs.slides.add_slide(blank)
    set_bg(s8, WHITE)
    add_header(s8, "6-Stage Resilient AI Processing Pipeline", "PDF validation, overlapping semantic chunking, Gemini structured JSON + retry & local fallback", 8)
    add_picture_fit(s8, FIG_DIR / "fig_04_ai_pipeline.png", 0.6, 1.45, 12.1, 5.3)
    add_notes(s8, "Long PDFs are checked for %PDF magic bytes, extracted, and split into 6,500-character sentence-aware chunks with 350-char overlap. Outputs are validated with strict Zod schemas with one automatic repair retry, and a local academic NLP engine guarantees availability even without a Gemini key.")

    # ---------- SLIDE 9: Live UI - Dashboard ----------
    s9 = prs.slides.add_slide(blank)
    set_bg(s9, ICE_BG)
    add_header(s9, "Implementation: Course Workspaces & Mastery Dashboard", "Live screenshot: global KPIs, <70% weak-topic alerts, and Beginner / Medium / Expert tiers", 9)
    add_picture_fit(s9, FIG_DIR / "ui_02_dashboard.png", 0.8, 1.35, 11.7, 5.55)
    add_notes(s9, "Here is the live student dashboard captured from our running application. Notice the three CS course workspaces showing Beginner, Medium, and Expert mastery badges calculated automatically from quiz attempt history, alongside flagged weak topics.")

    # ---------- SLIDE 10: Live UI - Material & AI Summary ----------
    s10 = prs.slides.add_slide(blank)
    set_bg(s10, ICE_BG)
    add_header(s10, "Implementation: Material View, Attribution & Structured Summary", "Live screenshot: lecturer attribution banner, async AI job controls, and key concepts", 10)
    add_picture_fit(s10, FIG_DIR / "ui_04_material_ai_summary.png", 0.8, 1.35, 11.7, 5.55)
    add_notes(s10, "Inside each uploaded material, the top attribution bar cites the original lecturer and confirms private study scope. Students trigger async AI summaries or topic-tagged quizzes and can delete the material and all derived outputs atomically via a native HTML dialog confirmation.")

    # ---------- SLIDE 11: Live UI - Quiz Results & Peer Challenges ----------
    s11 = prs.slides.add_slide(blank)
    set_bg(s11, ICE_BG)
    add_header(s11, "Implementation: Active Feedback, Analytics & Peer Challenges", "Immediate answer explanations, topic accuracy bars, and opt-in social learning extension", 11)
    add_picture_fit(s11, FIG_DIR / "ui_06_quiz_results.png", 0.5, 1.4, 6.0, 5.35)
    add_picture_fit(s11, FIG_DIR / "ui_08_peer_challenges.png", 6.8, 1.4, 6.0, 5.35)
    add_notes(s11, "On the left, quiz submission delivers instant percentage scoring, weak-topic alerts, and per-question explanations. On the right, our optional social learning extension allows Peer Challenges and Pair Quizzes using short invite codes like SF-DB2026.")

    # ---------- SLIDE 12: Experiments 1 & 2 ----------
    s12 = prs.slides.add_slide(blank)
    set_bg(s12, WHITE)
    add_header(s12, "Experimental Evaluation: Scalability & AI Reliability", "Exp 1: 100 pages chunked in 2.61 ms  ·  Exp 2: 59.5% → 100% recovery (0% DB corruption, N=200)", 12)
    add_picture_fit(s12, FIG_DIR / "fig_05_eval_chunking.png", 0.45, 1.45, 6.1, 5.25)
    add_picture_fit(s12, FIG_DIR / "fig_06_eval_json_reliability.png", 6.75, 1.45, 6.1, 5.25)
    add_notes(s12, "In Experiment 1, semantic chunking scaled linearly up to 100 pages in 2.61 milliseconds at 98.4% chunk utilization. In Experiment 2 across 200 fault-injected trials, single-retry schema repair raised recovery of recoverable AI faults from 59.5% to 100% while safely rejecting all 15 unrecoverable payloads with zero database corruption.")

    # ---------- SLIDE 13: Experiments 3 & 4 ----------
    s13 = prs.slides.add_slide(blank)
    set_bg(s13, WHITE)
    add_header(s13, "Experimental Evaluation: API Concurrency & Mastery Analytics", "Exp 3: 542 req/s @ 50 users (p95 = 85.35 ms, 0% errors)  ·  Exp 4: Variance-aware mastery", 13)
    add_picture_fit(s13, FIG_DIR / "fig_07_eval_api_concurrency.png", 0.45, 1.45, 6.1, 5.25)
    add_picture_fit(s13, FIG_DIR / "fig_08_eval_mastery_convergence.png", 6.75, 1.45, 6.1, 5.25)
    add_notes(s13, "In Experiment 3 against live PostgreSQL 16, the API sustained 542 requests/sec across 50 concurrent virtual students with 0% errors and 85.35 ms p95 latency. In Experiment 4, our mastery model promoted consistent high achievers to Expert by attempt 3 while preventing high-variance crammers from earning Expert status.")

    # ---------- SLIDE 14: Limitations & Future Work ----------
    s14 = prs.slides.add_slide(blank)
    set_bg(s14, ICE_BG)
    add_header(s14, "Critical Comments, Limitations & Future Work", "Honest engineering reflection and next research steps", 14)
    add_card(s14, 0.6, 1.45, 5.9, 5.2, "Current Limitations", [
        "Image-only scanned PDFs without an embedded text layer require OCR (detected cleanly with HTTP 422 guidance).",
        "Live abstractive AI quality depends on external Gemini API quotas; local NLP fallback ensures availability but is extractive.",
        "Evaluation verified automated correctness, API performance, and synthetic trajectories rather than a multi-semester classroom RCT.",
        "Global lifetime average (≥80%) can temporarily hold recovering students at Medium after early diagnostic struggles."
    ], accent=NAVY)
    add_card(s14, 6.8, 1.45, 5.9, 5.2, "Future Work Roadmap", [
        "Integrate optional OCR / multimodal PDF processing for handwritten and scanned lecture handouts.",
        "Add spaced-repetition review scheduling (FSRS / SM-2) tied directly to flagged weak topics.",
        "Adopt exponentially weighted moving averages for mastery tier decay.",
        "Expand social learning with moderated per-subject Q&A threads where students can ask verified Expert peers for help.",
        "Conduct a formal System Usability Scale (SUS) study with Kielce University of Technology cohorts."
    ], accent=EMERALD)
    add_notes(s14, "Every engineering system has trade-offs. We explicitly document scanned PDF limits, external LLM quota dependencies, and our planned transition to FSRS spaced repetition and a real classroom SUS usability study.")

    # ---------- SLIDE 15: Conclusions ----------
    s15 = prs.slides.add_slide(blank)
    set_bg(s15, NAVY)

    accent_bar2 = s15.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0.75), Inches(0.85), Inches(1.2), Inches(0.1))
    accent_bar2.fill.solid()
    accent_bar2.fill.fore_color.rgb = AMBER
    accent_bar2.line.fill.background()

    tb = s15.shapes.add_textbox(Inches(0.75), Inches(1.15), Inches(11.8), Inches(5.6))
    tf = tb.text_frame
    tf.word_wrap = True

    p_h = tf.paragraphs[0]
    p_h.space_after = Pt(18)
    rh = p_h.add_run()
    rh.text = "Conclusions & Thank You"
    rh.font.name = "Calibri"
    rh.font.size = Pt(34)
    rh.font.bold = True
    rh.font.color.rgb = WHITE

    conclusions = [
        "Delivered StudyFlow: a complete, typed React + Express + PostgreSQL 16 web system fulfilling 100% of core and extended thesis objectives.",
        "Unified course workspaces, resilient 6-stage AI summarization/quiz pipeline, weak-topic detection, mastery tiers, and peer challenges.",
        "Embedded teachers' rights, owner-only privacy, cascading erasure, and open JSON student data export directly at the database layer.",
        "Verified via 15/15 automated Vitest/PostgreSQL tests, 0-error Playwright browser checks, and 4 reproducible empirical benchmarks."
    ]
    for c in conclusions:
        p = tf.add_paragraph()
        p.space_after = Pt(12)
        r = p.add_run()
        r.text = f"✓   {c}"
        r.font.name = "Calibri"
        r.font.size = Pt(16)
        r.font.color.rgb = RGBColor(0xE8, 0xF0, 0xFB)

    p_q = tf.add_paragraph()
    p_q.space_before = Pt(24)
    rq = p_q.add_run()
    rq.text = "Thank you for your attention — I am ready for your questions and live demonstration."
    rq.font.name = "Calibri"
    rq.font.size = Pt(18)
    rq.font.bold = True
    rq.font.color.rgb = RGBColor(0xF5, 0xA2, 0x66)

    add_notes(s15, "In summary, StudyFlow demonstrates both solid software engineering and measurable reliability across all four experiments. Thank you very much for your attention—I would be happy to answer any questions or demonstrate the live application.")

    prs.save(str(PPTX_PATH))
    print(f"[PPTX] Saved 15-slide defense deck to {PPTX_PATH}")


if __name__ == "__main__":
    build()
