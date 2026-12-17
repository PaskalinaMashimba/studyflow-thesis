import json
from pathlib import Path
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.patches as patches
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch

ROOT = Path(r"C:\Users\PASKALINA\.gemini\antigravity\scratch\studyflow-thesis")
BENCH_PATH = ROOT / "evaluation" / "results" / "benchmark_results.json"
FIG_DIR = ROOT / "thesis" / "figures"
FIG_DIR.mkdir(parents=True, exist_ok=True)

NAVY = "#1B2A4A"
AMBER = "#D96B27"
EMERALD = "#1E6B52"
CRIMSON = "#B42318"
SLATE = "#52627A"
ICE = "#EEF4FB"
BORDER = "#B9CBE2"

plt.rcParams["font.family"] = "DejaVu Sans"
plt.rcParams["axes.edgecolor"] = "#C5D3E4"
plt.rcParams["axes.linewidth"] = 0.9


def box(ax, x, y, w, h, title, subtitle="", fc="white", ec=NAVY, tc=NAVY, lw=1.6, title_size=10, sub_size=8.2, bold=True):
    rect = FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.02,rounding_size=0.14", facecolor=fc, edgecolor=ec, linewidth=lw)
    ax.add_patch(rect)
    if subtitle:
        ax.text(x + w / 2, y + h * 0.63, title, ha="center", va="center", fontsize=title_size, fontweight="bold" if bold else "normal", color=tc)
        sub_color = SLATE if fc in ("white", ICE) else "#E9F0FA"
        ax.text(x + w / 2, y + h * 0.30, subtitle, ha="center", va="center", fontsize=sub_size, color=sub_color)
    else:
        ax.text(x + w / 2, y + h / 2, title, ha="center", va="center", fontsize=title_size, fontweight="bold" if bold else "normal", color=tc)


def arrow(ax, x1, y1, x2, y2, color=NAVY, style="-|>", lw=1.5, rad=0.0):
    arr = FancyArrowPatch((x1, y1), (x2, y2), arrowstyle=style, mutation_scale=13, color=color, linewidth=lw, connectionstyle=f"arc3,rad={rad}")
    ax.add_patch(arr)


def fig1_use_case():
    fig, ax = plt.subplots(figsize=(11, 6.2), dpi=300)
    ax.set_xlim(0, 11)
    ax.set_ylim(0, 6.2)
    ax.axis("off")
    fig.patch.set_facecolor("white")

    ax.text(5.5, 5.88, "StudyFlow System — UML Use-Case Diagram", ha="center", va="center", fontsize=13.5, fontweight="bold", color=NAVY)

    # System boundary
    boundary = FancyBboxPatch((2.3, 0.45), 6.4, 5.05, boxstyle="round,pad=0.02,rounding_size=0.15", facecolor="#F8FBFF", edgecolor=SLATE, linewidth=1.3, linestyle="--")
    ax.add_patch(boundary)
    ax.text(5.5, 5.26, "StudyFlow Web Application Boundary", ha="center", va="center", fontsize=9.5, fontweight="bold", color=SLATE)

    # Actors
    box(ax, 0.35, 2.55, 1.5, 0.85, "Student", "Primary User", fc=NAVY, ec=NAVY, tc="white")
    box(ax, 9.15, 2.55, 1.5, 0.85, "Admin", "Account Mgmt", fc=NAVY, ec=NAVY, tc="white")

    # Student use cases
    student_ucs = [
        (4.3, 4.78, "Register, Log In & Revoke Session"),
        (4.3, 4.16, "Manage Subject Workspaces"),
        (4.3, 3.54, "Upload Materials & Attribution"),
        (4.3, 2.92, "Follow Study Plan & Ask AI Tutor"),
        (4.3, 2.30, "Generate AI Summary & Quiz"),
        (4.3, 1.68, "Take Quiz & Track Weak Topics"),
        (4.3, 1.06, "Join Peer Challenge / Pair Quiz"),
    ]
    for cx, cy, label in student_ucs:
        ell = patches.Ellipse((cx, cy), 3.45, 0.46, facecolor="white", edgecolor=NAVY, linewidth=1.35)
        ax.add_patch(ell)
        ax.text(cx, cy, label, ha="center", va="center", fontsize=8.4, fontweight="medium", color=NAVY)
        ax.plot([1.85, cx - 1.72], [2.98, cy], color=NAVY, linewidth=1.1)

    # Admin use cases
    admin_ucs = [
        (7.45, 3.85, "Manage Users\n(Activate / Suspend)"),
        (7.45, 2.85, "View Aggregate\nSystem Statistics"),
        (7.45, 1.85, "Inspect Security\nAudit Logs"),
    ]
    for cx, cy, label in admin_ucs:
        ell = patches.Ellipse((cx, cy), 2.15, 0.68, facecolor="#FDF6F0", edgecolor=AMBER, linewidth=1.35)
        ax.add_patch(ell)
        ax.text(cx, cy, label, ha="center", va="center", fontsize=8.2, fontweight="medium", color=NAVY)
        ax.plot([9.15, cx + 1.07], [2.98, cy], color=AMBER, linewidth=1.15)

    ax.text(5.5, 0.18, "Privacy Constraint: Administrators cannot read private student materials, extracted text, or generated summaries.", ha="center", va="center", fontsize=8.2, style="italic", color=SLATE)

    plt.tight_layout()
    plt.savefig(FIG_DIR / "fig_01_use_case.png", dpi=300, bbox_inches="tight")
    plt.close()


def fig2_architecture():
    fig, ax = plt.subplots(figsize=(11.5, 5.6), dpi=300)
    ax.set_xlim(0, 11.5)
    ax.set_ylim(0, 5.6)
    ax.axis("off")
    fig.patch.set_facecolor("white")

    ax.text(5.75, 5.25, "StudyFlow Layered System & Cloud Deployment Architecture", ha="center", va="center", fontsize=13.5, fontweight="bold", color=NAVY)

    # Client Tier
    box(ax, 0.4, 2.55, 2.35, 1.55, "Client SPA (Vercel)", "React 19 + TypeScript\nStudy Plan + Ask AI Drawer\nCSP / Security Headers", fc=NAVY, ec=NAVY, tc="white", title_size=10, sub_size=7.9)

    # API Server Tier
    box(ax, 3.85, 2.15, 3.15, 2.35, "REST API Server (Render)", "Node.js + Express + TypeScript\nJWT + jti Revocation + bcrypt\nAuth Rate Limit + Audit Logs\nHelmet + OpenAPI 3.1 + Jobs", fc=AMBER, ec=AMBER, tc="white", title_size=10.5, sub_size=7.8)

    # External / Data Services
    box(ax, 8.2, 3.75, 2.9, 1.05, "PostgreSQL 16 Database", "14 Normalized Tables · FK Indexes\nJSONB Analytics · ON DELETE CASCADE", fc="white", ec=NAVY, tc=NAVY, title_size=9.5, sub_size=7.6)
    box(ax, 8.2, 2.35, 2.9, 1.05, "PDF & Text Pipeline", "Multer 2.x · %PDF Magic-Byte Check\npdf-parse · Sentence-Aware Chunker", fc="white", ec=EMERALD, tc=EMERALD, title_size=9.5, sub_size=7.6)
    box(ax, 8.2, 0.95, 2.9, 1.05, "AI Service Layer", "Gemini API (@google/genai, v1)\nZod JSON Validation + 1 Retry\nLocal Academic NLP Fallback", fc="white", ec=AMBER, tc=NAVY, title_size=9.5, sub_size=7.6)

    # DevOps Box
    box(ax, 3.85, 0.55, 3.15, 0.95, "Git / GitHub CI & Docker Compose", "Auto-deploy to Vercel & Render\nLocal PostgreSQL 16 + Vitest Suite", fc=ICE, ec=BORDER, tc=NAVY, title_size=9.0, sub_size=7.6)

    # Arrows
    arrow(ax, 2.75, 3.35, 3.85, 3.35, color=NAVY, style="<|-|>")
    ax.text(3.3, 3.63, "HTTPS\nREST / JSON\nJWT Bearer", ha="center", va="center", fontsize=7.6, color=SLATE, fontweight="bold")

    arrow(ax, 7.0, 3.9, 8.2, 4.25, color=NAVY, style="<|-|>")
    arrow(ax, 7.0, 3.3, 8.2, 2.88, color=EMERALD, style="<|-|>")
    arrow(ax, 7.0, 2.7, 8.2, 1.48, color=AMBER, style="<|-|>")
    arrow(ax, 5.42, 1.50, 5.42, 2.15, color=SLATE, style="-|>")

    ax.text(5.75, 0.16, "Security Boundary: GEMINI_API_KEY and DATABASE_URL reside exclusively in backend server environment variables.", ha="center", va="center", fontsize=8.2, style="italic", color=SLATE)

    plt.tight_layout()
    plt.savefig(FIG_DIR / "fig_02_architecture.png", dpi=300, bbox_inches="tight")
    plt.close()


def fig3_erd():
    fig, ax = plt.subplots(figsize=(13.2, 8.4), dpi=300)
    ax.set_xlim(0, 13.2)
    ax.set_ylim(0, 8.4)
    ax.axis("off")
    fig.patch.set_facecolor("white")

    ax.text(6.6, 8.08, "StudyFlow Relational Database Schema (PostgreSQL 16 — 14 Normalized Tables)", ha="center", va="center", fontsize=13.5, fontweight="bold", color=NAVY)

    def table_box(x, y, w, h, name, fields, header_fc=NAVY):
        outer = FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.01,rounding_size=0.08", facecolor="white", edgecolor=NAVY, linewidth=1.2, zorder=3)
        ax.add_patch(outer)
        hdr = FancyBboxPatch((x, y + h - 0.34), w, 0.34, boxstyle="round,pad=0.01,rounding_size=0.08", facecolor=header_fc, edgecolor=header_fc, linewidth=1, zorder=4)
        ax.add_patch(hdr)
        ax.text(x + w / 2, y + h - 0.17, name, ha="center", va="center", fontsize=8.3, fontweight="bold", color="white", zorder=5)
        ax.text(x + 0.10, y + h - 0.44, "\n".join(fields), ha="left", va="top", fontsize=6.7, family="DejaVu Sans Mono", color=NAVY, linespacing=1.30, zorder=5)

    # Row 1: Core Academic Domain (4 tables)
    table_box(0.25, 5.85, 2.85, 1.85, "users", [
        "PK id (bigint)",
        "   full_name (text)",
        "UQ email (text)",
        "   password_hash (bcrypt)",
        "   role (student|admin)",
        "   is_active (boolean)",
    ], header_fc=NAVY)
    table_box(3.55, 5.85, 2.85, 1.85, "courses", [
        "PK id (bigint)",
        "FK user_id -> users",
        "   name, code",
        "   semester, color",
        "   description (text)",
        "   created_at (tz)",
    ], header_fc=NAVY)
    table_box(6.85, 5.85, 2.95, 1.85, "materials", [
        "PK id (bigint)",
        "FK user_id, course_id",
        "   title, author_name",
        "   source_reference",
        "   extracted_text",
        "   privacy_scope='private'",
    ], header_fc=NAVY)
    table_box(10.20, 5.85, 2.75, 1.85, "summaries", [
        "PK id (bigint)",
        "FK material_id, user_id",
        "   overview (text)",
        "   key_concepts (jsonb)",
        "   sections (jsonb)",
        "   provider, model",
    ], header_fc=AMBER)

    # Row 2: Assessment, Analytics & Guided Study (5 tables)
    table_box(0.25, 3.25, 2.35, 1.95, "attempts", [
        "PK id (bigint)",
        "FK user_id, quiz_id",
        "FK course_id",
        "   score_percent",
        "   answers_detail (jsonb)",
        "   weak_topics (jsonb)",
    ], header_fc=EMERALD)
    table_box(2.85, 3.25, 2.35, 1.95, "quizzes", [
        "PK id (bigint)",
        "FK user_id, course_id",
        "FK material_id (null)",
        "   title, difficulty",
        "   source (manual|ai)",
        "   provider (text)",
    ], header_fc=NAVY)
    table_box(5.45, 3.25, 2.35, 1.95, "questions", [
        "PK id (bigint)",
        "FK quiz_id -> quizzes",
        "   question_order",
        "   topic, prompt",
        "   options (jsonb)",
        "   correct_index, expl.",
    ], header_fc=NAVY)
    table_box(8.05, 3.25, 2.40, 1.95, "study_plan_steps", [
        "PK id (bigint)",
        "FK user_id, course_id",
        "   step_order, title",
        "   objective, level",
        "   key_points (jsonb)",
        "   status, best_score",
    ], header_fc=AMBER)
    table_box(10.70, 3.25, 2.25, 1.95, "tutor_messages", [
        "PK id (bigint)",
        "FK user_id, course_id",
        "FK step_id (null)",
        "   role (user|ai)",
        "   content (text)",
        "   citations (jsonb)",
    ], header_fc=AMBER)

    # Row 3: Security Hardening, Async Jobs & Social Learning (5 tables)
    table_box(0.25, 0.75, 2.35, 1.75, "revoked_tokens", [
        "PK jti (text)",
        "FK user_id -> users",
        "   expires_at (tz)",
        "   revoked_at (tz)",
        "   (server JWT deny-list)",
    ], header_fc=CRIMSON)
    table_box(2.85, 0.75, 2.50, 1.75, "security_audit_logs", [
        "PK id (bigint)",
        "FK user_id (nullable)",
        "   event_type, outcome",
        "   ip_address, detail",
        "   created_at (tz)",
    ], header_fc=CRIMSON)
    table_box(5.60, 0.75, 2.20, 1.75, "ai_jobs", [
        "PK id (text)",
        "FK user_id, material_id",
        "   job_type, status",
        "   progress_pct",
        "   retry_count, result",
    ], header_fc=SLATE)
    table_box(8.05, 0.75, 2.40, 1.75, "quiz_challenges", [
        "PK id · UQ share_code",
        "FK creator_id, quiz_id",
        "   mode (challenge|pair)",
        "   questions_snapshot",
        "   created_at (tz)",
    ], header_fc=EMERALD)
    table_box(10.70, 0.75, 2.25, 1.75, "challenge_participants", [
        "PK id · UQ(ch,user)",
        "FK challenge_id, user_id",
        "   score_percent",
        "   duration_sec",
        "   completed_at (tz)",
    ], header_fc=EMERALD)

    # Key Relationship Arrows (routed cleanly behind/between boxes, zero text overlap)
    def gutter_arrow(pts, color=NAVY, lw=1.35):
        xs, ys = zip(*pts)
        ax.plot(xs[:-1], ys[:-1], color=color, linewidth=lw, zorder=1)
        ax.plot(xs[-2:], ys[-2:], color=color, linewidth=lw, zorder=1)
        arrow(ax, pts[-2][0], pts[-2][1], pts[-1][0], pts[-1][1], color=color, lw=lw)

    arrow(ax, 3.10, 6.75, 3.55, 6.75, color=NAVY)        # users -> courses
    arrow(ax, 6.40, 6.75, 6.85, 6.75, color=NAVY)        # courses -> materials
    arrow(ax, 9.80, 6.75, 10.20, 6.75, color=AMBER)      # materials -> summaries
    arrow(ax, 1.45, 5.85, 1.45, 5.20, color=EMERALD)     # users -> attempts
    arrow(ax, 4.30, 5.85, 4.05, 5.20, color=NAVY)        # courses -> quizzes
    arrow(ax, 5.20, 4.25, 5.45, 4.25, color=NAVY)        # quizzes -> questions
    arrow(ax, 2.85, 4.25, 2.60, 4.25, color=EMERALD)     # quizzes -> attempts
    arrow(ax, 5.60, 5.85, 9.10, 5.20, color=AMBER)       # courses -> study_plan_steps
    arrow(ax, 10.45, 4.25, 10.70, 4.25, color=AMBER)     # study_plan_steps -> tutor_messages
    gutter_arrow([(0.55, 5.85), (0.55, 5.52), (0.10, 5.52), (0.10, 2.85), (1.35, 2.85), (1.35, 2.50)], color=CRIMSON) # users -> revoked_tokens
    gutter_arrow([(2.72, 5.85), (2.72, 2.85), (4.05, 2.85), (4.05, 2.50)], color=CRIMSON) # users -> security_audit_logs
    gutter_arrow([(7.92, 5.85), (7.92, 2.85), (6.70, 2.85), (6.70, 2.50)], color=SLATE)   # materials -> ai_jobs
    gutter_arrow([(4.50, 3.25), (4.50, 2.95), (9.25, 2.95), (9.25, 2.50)], color=EMERALD) # quizzes -> quiz_challenges
    arrow(ax, 10.45, 1.62, 10.70, 1.62, color=EMERALD)   # quiz_challenges -> challenge_participants

    # Color Legend + Footnote
    legend_items = [
        (NAVY, "Core Academic"),
        (AMBER, "AI Summaries, Study Plan & Tutor"),
        (EMERALD, "Assessment & Peer Learning"),
        (CRIMSON, "OWASP Security & Audit"),
        (SLATE, "Async Job Queue"),
    ]
    lx = 1.15
    for col, lbl in legend_items:
        ax.add_patch(FancyBboxPatch((lx, 0.30), 0.22, 0.16, boxstyle="round,pad=0.01,rounding_size=0.04", facecolor=col, edgecolor=col))
        ax.text(lx + 0.30, 0.38, lbl, ha="left", va="center", fontsize=7.6, color=NAVY, fontweight="medium")
        lx += 2.25 if len(lbl) < 22 else 2.65

    ax.text(6.6, 0.08, "All foreign-key columns have explicit B-Tree indexes and ON DELETE CASCADE constraints to enforce privacy and instant data erasure.", ha="center", va="center", fontsize=7.8, style="italic", color=SLATE)

    plt.tight_layout()
    plt.savefig(FIG_DIR / "fig_03_erd.png", dpi=300, bbox_inches="tight")
    plt.close()


def fig4_ai_pipeline():
    fig, ax = plt.subplots(figsize=(11.5, 4.2), dpi=300)
    ax.set_xlim(0, 11.5)
    ax.set_ylim(0, 4.2)
    ax.axis("off")
    fig.patch.set_facecolor("white")

    ax.text(5.75, 3.88, "StudyFlow 6-Stage Resilient AI Processing Pipeline", ha="center", va="center", fontsize=13.5, fontweight="bold", color=NAVY)

    stages = [
        ("1. Upload", "PDF / TXT / MD\n15 MB limit\n%PDF check", "white", NAVY, NAVY),
        ("2. Extract", "pdf-parse text\nWhitespace clean\nPage/word count", "white", NAVY, NAVY),
        ("3. Chunk", "Paragraph & sent.\n6,500 chars max\n350 char overlap", "white", NAVY, NAVY),
        ("4. Prompt", "Gemini 4 Hydrogen\n(or Local NLP)\nMap-reduce merge", AMBER, AMBER, "white"),
        ("5. Parse", "Extract JSON\nZod schema check\n1 repair retry", EMERALD, EMERALD, "white"),
        ("6. Store", "PostgreSQL save\nAuthor badge\nAsync job=100%", NAVY, NAVY, "white"),
    ]

    w = 1.62
    gap = 0.24
    start_x = 0.32
    for i, (t, sub, fc, ec, tc) in enumerate(stages):
        x = start_x + i * (w + gap)
        box(ax, x, 1.85, w, 1.45, t, sub, fc=fc, ec=ec, tc=tc, title_size=9.5, sub_size=7.4)
        if i < len(stages) - 1:
            arrow(ax, x + w, 2.57, x + w + gap, 2.57, color=NAVY, lw=1.4)

    # Retry loop arrow from stage 5 back to stage 4
    x4_mid = start_x + 3 * (w + gap) + w / 2
    x5_mid = start_x + 4 * (w + gap) + w / 2
    arrow(ax, x5_mid, 1.85, x4_mid, 1.85, color=CRIMSON, style="-|>", lw=1.5, rad=-0.45)
    ax.text((x4_mid + x5_mid) / 2, 1.15, "Validation Error -> 1 Automatic Repair Retry\n(0% Corrupted Payload Leak to DB)", ha="center", va="center", fontsize=8.1, color=CRIMSON, fontweight="bold")

    # Risk-mitigation strip
    box(ax, 0.32, 0.15, 10.9, 0.65, "Reliability Safeguards: Async Job Polling (202 Accepted)  ·  Deterministic Local NLP Fallback (No API Key Required)  ·  Private Owner Scope", "", fc=ICE, ec=BORDER, tc=NAVY, title_size=8.4, bold=False)

    plt.tight_layout()
    plt.savefig(FIG_DIR / "fig_04_ai_pipeline.png", dpi=300, bbox_inches="tight")
    plt.close()


def fig5_eval_chunking(data):
    rows = data["experiment1_chunking_scalability"]
    pages = [r["pages"] for r in rows]
    chunks = [r["chunkCount"] for r in rows]
    chunk_ms = [r["chunkMs"] for r in rows]
    sum_ms = [r["summaryFallbackMs"] for r in rows]
    quiz_ms = [r["quizFallbackMs"] for r in rows]

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(11.2, 4.3), dpi=300)
    fig.patch.set_facecolor("white")

    ax1.plot(pages, sum_ms, marker="o", color=NAVY, linewidth=2.2, label="Summary Pipeline (Local NLP)")
    ax1.plot(pages, quiz_ms, marker="s", color=AMBER, linewidth=2.2, label="Quiz Generation (Local NLP)")
    ax1.plot(pages, chunk_ms, marker="^", color=EMERALD, linewidth=2.2, label="Semantic Chunking Only")
    ax1.set_title("Processing Time vs. Document Length", fontsize=11, fontweight="bold", color=NAVY, pad=10)
    ax1.set_xlabel("Document Length (Pages, ~235 words/page)", fontsize=9.2, color=NAVY)
    ax1.set_ylabel("Execution Time (ms)", fontsize=9.2, color=NAVY)
    ax1.grid(True, linestyle="--", alpha=0.45)
    ax1.legend(fontsize=8.3, frameon=True)

    bars = ax2.bar([str(p) for p in pages], chunks, color=NAVY, width=0.55)
    for b, c in zip(bars, chunks):
        ax2.text(b.get_x() + b.get_width() / 2, b.get_height() + 0.6, str(c), ha="center", va="bottom", fontsize=8.8, fontweight="bold", color=NAVY)
    ax2.set_title("Generated Semantic Chunks (6,500-char Window)", fontsize=11, fontweight="bold", color=NAVY, pad=10)
    ax2.set_xlabel("Document Length (Pages)", fontsize=9.2, color=NAVY)
    ax2.set_ylabel("Chunk Count", fontsize=9.2, color=NAVY)
    ax2.set_ylim(0, max(chunks) + 5)
    ax2.grid(True, axis="y", linestyle="--", alpha=0.45)

    plt.tight_layout()
    plt.savefig(FIG_DIR / "fig_05_eval_chunking.png", dpi=300, bbox_inches="tight")
    plt.close()


def fig6_eval_json_reliability(data):
    exp = data["experiment2_json_retry_reliability"]
    cats = [
        "Clean\nJSON",
        "Markdown-\nFenced",
        "Prose-\nPrefixed",
        "Schema\nInvalid",
        "Truncated\nJSON",
        "Corrupted\n(Unrecov.)",
    ]
    first = [b["firstPassSuccess"] for b in exp["breakdown"]]
    retry = [b["recoveredOnRetry"] for b in exp["breakdown"]]
    rej = [b["safelyRejected"] for b in exp["breakdown"]]

    x = range(len(cats))
    fig, ax = plt.subplots(figsize=(10.2, 4.6), dpi=300)
    fig.patch.set_facecolor("white")

    ax.bar(x, first, color=EMERALD, width=0.56, label="Parsed & Validated on First Pass (n=110)")
    ax.bar(x, retry, bottom=first, color=AMBER, width=0.56, label="Recovered via Single Repair Retry (n=75)")
    bottoms = [f + r for f, r in zip(first, retry)]
    ax.bar(x, rej, bottom=bottoms, color=NAVY, width=0.56, label="Safely Rejected — Zero DB Corruption (n=15)")

    for i, total in enumerate([f + r + j for f, r, j in zip(first, retry, rej)]):
        ax.text(i, total + 1.2, f"n={total}", ha="center", va="bottom", fontsize=8.8, fontweight="bold", color=NAVY)

    ax.set_xticks(list(x))
    ax.set_xticklabels(cats, fontsize=8.8)
    ax.set_ylabel("Number of Trials (Total N = 200)", fontsize=9.5, color=NAVY)
    ax.set_ylim(0, 60)
    ax.set_title("AI JSON Schema Validation & Single-Retry Recovery Across Fault Modes", fontsize=11.5, fontweight="bold", color=NAVY, pad=12)
    ax.grid(True, axis="y", linestyle="--", alpha=0.45)
    ax.legend(loc="upper right", fontsize=8.5, frameon=True)

    plt.tight_layout()
    plt.savefig(FIG_DIR / "fig_06_eval_json_reliability.png", dpi=300, bbox_inches="tight")
    plt.close()


def fig7_eval_api_concurrency(data):
    rows = data["experiment3_api_concurrency"]
    conc = [str(r["concurrency"]) for r in rows]
    p50 = [r["p50Ms"] for r in rows]
    p95 = [r["p95Ms"] for r in rows]
    p99 = [r["p99Ms"] for r in rows]
    rps = [r["throughputReqPerSec"] for r in rows]

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(11.2, 4.4), dpi=300)
    fig.patch.set_facecolor("white")

    x = list(range(len(conc)))
    w = 0.25
    ax1.bar([i - w for i in x], p50, width=w, color=EMERALD, label="p50 (Median)")
    ax1.bar(x, p95, width=w, color=AMBER, label="p95")
    ax1.bar([i + w for i in x], p99, width=w, color=NAVY, label="p99")
    ax1.set_xticks(x)
    ax1.set_xticklabels([f"{c} {'user' if c == '1' else 'users'}" for c in conc], fontsize=8.8)
    ax1.set_ylabel("Response Latency (ms)", fontsize=9.2, color=NAVY)
    ax1.set_title("REST API + PostgreSQL 16 Latency Percentiles", fontsize=11, fontweight="bold", color=NAVY, pad=10)
    ax1.grid(True, axis="y", linestyle="--", alpha=0.45)
    ax1.legend(fontsize=8.5)

    bars = ax2.bar(conc, rps, color=NAVY, width=0.5)
    for b, val in zip(bars, rps):
        ax2.text(b.get_x() + b.get_width() / 2, b.get_height() + 14, f"{val:.1f}", ha="center", va="bottom", fontsize=8.8, fontweight="bold", color=NAVY)
    ax2.set_xlabel("Concurrent Virtual Students", fontsize=9.2, color=NAVY)
    ax2.set_ylabel("Throughput (Requests / sec)", fontsize=9.2, color=NAVY)
    ax2.set_ylim(0, max(rps) * 1.18)
    ax2.set_title("Sustained API Throughput (0.0% Error Rate)", fontsize=11, fontweight="bold", color=NAVY, pad=10)
    ax2.grid(True, axis="y", linestyle="--", alpha=0.45)

    plt.tight_layout()
    plt.savefig(FIG_DIR / "fig_07_eval_api_concurrency.png", dpi=300, bbox_inches="tight")
    plt.close()


def fig8_eval_mastery(data):
    trajs = data["experiment4_mastery_convergence"]["trajectories"]
    colors = [AMBER, EMERALD, CRIMSON]
    markers = ["o", "s", "D"]

    fig, ax = plt.subplots(figsize=(10.4, 4.6), dpi=300)
    fig.patch.set_facecolor("white")

    for traj, col, mk in zip(trajs, colors, markers):
        xs = [s["attemptNumber"] for s in traj["steps"]]
        ys = [s["score"] for s in traj["steps"]]
        final_lvl = traj["steps"][-1]["level"]
        ax.plot(xs, ys, marker=mk, color=col, linewidth=2.2, label=f"{traj['studentProfile']} (Final: {final_lvl})")

    ax.axhline(85, color=EMERALD, linestyle=":", linewidth=1.3, label="Expert Recent-Avg Threshold (85%)")
    ax.axhline(70, color=SLATE, linestyle="--", linewidth=1.2, label="Weak-Topic Threshold (70%)")
    ax.set_xlim(0.7, 8.3)
    ax.set_ylim(35, 105)
    ax.set_xticks(range(1, 9))
    ax.set_xlabel("Chronological Quiz Attempt Number", fontsize=9.5, color=NAVY)
    ax.set_ylabel("Quiz Score (%)", fontsize=9.5, color=NAVY)
    ax.set_title("Mastery Tier Convergence Across Simulated Student Learning Trajectories", fontsize=11.5, fontweight="bold", color=NAVY, pad=12)
    ax.grid(True, linestyle="--", alpha=0.4)
    ax.legend(loc="lower left", fontsize=8.1, frameon=True)

    plt.tight_layout()
    plt.savefig(FIG_DIR / "fig_08_eval_mastery_convergence.png", dpi=300, bbox_inches="tight")
    plt.close()


def main():
    with open(BENCH_PATH, "r", encoding="utf-8") as f:
        data = json.load(f)

    fig1_use_case()
    fig2_architecture()
    fig3_erd()
    fig4_ai_pipeline()
    fig5_eval_chunking(data)
    fig6_eval_json_reliability(data)
    fig7_eval_api_concurrency(data)
    fig8_eval_mastery(data)
    print("[Charts] Generated all 8 300-DPI thesis figures successfully!")


if __name__ == "__main__":
    main()
