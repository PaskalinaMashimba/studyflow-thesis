import base64
import html
import re
from pathlib import Path
from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn
from docx.shared import Inches, Mm, Pt, RGBColor
from playwright.sync_api import sync_playwright

THESIS_DIR = Path(r"C:\Users\PASKALINA\.gemini\antigravity\scratch\studyflow-thesis\thesis")
MD_PATH = THESIS_DIR / "thesis_full.md"
DOCX_PATH = THESIS_DIR / "Paskalina_Mashimba_Diploma_Thesis.docx"
PDF_PATH = THESIS_DIR / "Paskalina_Mashimba_Diploma_Thesis.pdf"
HTML_PATH = THESIS_DIR / "thesis_print.html"
VERIFY_DIR = THESIS_DIR / "_pdf_verify"
VERIFY_DIR.mkdir(exist_ok=True)

NAVY_HEX = "1B2A4A"
AMBER_HEX = "D96B27"
SLATE_HEX = "52627A"
LIGHT_BG = "F4F7FB"


def set_cell_shading(cell, fill_hex):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{fill_hex}"/>')
    tcPr.append(shd)


def set_cell_margins(cell, top=80, bottom=80, left=110, right=110):
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = OxmlElement("w:tcMar")
    for m, val in [("top", top), ("bottom", bottom), ("left", left), ("right", right)]:
        node = OxmlElement(f"w:{m}")
        node.set(qn("w:w"), str(val))
        node.set(qn("w:type"), "dxa")
        tcMar.append(node)
    tcPr.append(tcMar)


def add_page_number_footer(section):
    footer = section.footer
    p = footer.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run()
    fldChar1 = parse_xml(r'<w:fldChar %s w:fldCharType="begin"/>' % nsdecls("w"))
    instrText = parse_xml(r'<w:instrText %s xml:space="preserve"> PAGE </w:instrText>' % nsdecls("w"))
    fldChar2 = parse_xml(r'<w:fldChar %s w:fldCharType="separate"/>' % nsdecls("w"))
    fldChar3 = parse_xml(r'<w:fldChar %s w:fldCharType="end"/>' % nsdecls("w"))
    run._r.append(fldChar1)
    run._r.append(instrText)
    run._r.append(fldChar2)
    run._r.append(fldChar3)
    run.font.name = "Times New Roman"
    run.font.size = Pt(10)
    run.font.color.rgb = RGBColor(0x52, 0x62, 0x7A)


def add_inline_formatted_runs(p, text, base_size=11.5, font_name="Times New Roman"):
    # Handles **bold**, *italic*, `code`, and simple inline math $...$
    pattern = re.compile(r"(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\$[^$]+\$)")
    pos = 0
    for m in pattern.finditer(text):
        if m.start() > pos:
            r = p.add_run(text[pos : m.start()])
            r.font.name = font_name
            r.font.size = Pt(base_size)
        token = m.group(0)
        if token.startswith("**"):
            r = p.add_run(token[2:-2])
            r.bold = True
            r.font.name = font_name
            r.font.size = Pt(base_size)
        elif token.startswith("*"):
            r = p.add_run(token[1:-1])
            r.italic = True
            r.font.name = font_name
            r.font.size = Pt(base_size)
        elif token.startswith("`"):
            r = p.add_run(token[1:-1])
            r.font.name = "Consolas"
            r.font.size = Pt(base_size - 1.5)
            r.font.color.rgb = RGBColor(0x1B, 0x2A, 0x4A)
        elif token.startswith("$"):
            cleaned = (
                token[1:-1]
                .replace(r"\ge", "≥")
                .replace(r"\le", "≤")
                .replace(r"\land", "∧")
                .replace(r"\bar{s}_{\text{recent}}", "s̄_recent")
                .replace(r"\bar{s}", "s̄")
                .replace(r"\sigma_{\text{recent}}", "σ_recent")
                .replace(r"\dots", "…")
            )
            r = p.add_run(cleaned)
            r.italic = True
            r.font.name = font_name
            r.font.size = Pt(base_size)
        pos = m.end()
    if pos < len(text):
        r = p.add_run(text[pos:])
        r.font.name = font_name
        r.font.size = Pt(base_size)


def parse_markdown_blocks(md_text):
    lines = md_text.splitlines()
    blocks = []
    i = 0
    # Skip top metadata block until first "---"
    while i < len(lines) and lines[i].strip() != "---":
        i += 1
    if i < len(lines):
        i += 1

    while i < len(lines):
        line = lines[i]
        stripped = line.strip()
        if not stripped or stripped == "---":
            i += 1
            continue

        # Code block
        if stripped.startswith("```"):
            lang = stripped[3:].strip()
            code_lines = []
            i += 1
            while i < len(lines) and not lines[i].strip().startswith("```"):
                code_lines.append(lines[i])
                i += 1
            i += 1
            blocks.append(("code", lang, "\n".join(code_lines)))
            continue

        # Display math $$...$$
        if stripped.startswith("$$") and stripped.endswith("$$"):
            blocks.append(("math", stripped[2:-2].strip()))
            i += 1
            continue

        # Headings
        if stripped.startswith("## "):
            blocks.append(("h1", stripped[3:].strip()))
            i += 1
            continue
        if stripped.startswith("### "):
            blocks.append(("h2", stripped[4:].strip()))
            i += 1
            continue

        # Image
        img_m = re.match(r"^!\[([^\]]*)\]\(([^)]+)\)$", stripped)
        if img_m:
            alt, rel_path = img_m.group(1), img_m.group(2)
            caption = alt
            if i + 1 < len(lines) and lines[i + 1].strip().startswith("*") and lines[i + 1].strip().endswith("*"):
                caption = lines[i + 1].strip().strip("*")
                i += 1
            blocks.append(("image", rel_path, caption))
            i += 1
            continue

        # Table
        if stripped.startswith("|") and i + 1 < len(lines) and lines[i + 1].strip().startswith("|"):
            table_lines = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                table_lines.append(lines[i].strip())
                i += 1
            caption = ""
            if i < len(lines) and lines[i].strip().startswith("*Table ") and lines[i].strip().endswith("*"):
                caption = lines[i].strip().strip("*")
                i += 1
            rows = []
            for idx_t, tl in enumerate(table_lines):
                if idx_t == 1 and set(tl.replace("|", "").replace(":", "").replace("-", "").strip()) == set():
                    continue
                cells = [c.strip() for c in tl.strip("|").split("|")]
                rows.append(cells)
            blocks.append(("table", rows, caption))
            continue

        # Bullet / numbered lists
        if re.match(r"^([-*]|\d+\.)\s+", stripped):
            items = []
            is_ordered = bool(re.match(r"^\d+\.\s+", stripped))
            while i < len(lines) and re.match(r"^(\s*[-*]|\s*\d+\.)\s+", lines[i]):
                item_text = re.sub(r"^(\s*[-*]|\s*\d+\.)\s+", "", lines[i]).strip()
                items.append(item_text)
                i += 1
            blocks.append(("list", is_ordered, items))
            continue

        # Caption italic line standalone (e.g., Listing caption)
        if stripped.startswith("*Listing ") and stripped.endswith("*"):
            blocks.append(("caption", stripped.strip("*")))
            i += 1
            continue

        # Paragraph
        para_lines = [stripped]
        i += 1
        while (
            i < len(lines)
            and lines[i].strip()
            and not lines[i].strip().startswith(("#", "|", "```", "![", "---", "$$"))
            and not re.match(r"^([-*]|\d+\.)\s+", lines[i].strip())
        ):
            para_lines.append(lines[i].strip())
            i += 1
        blocks.append(("para", " ".join(para_lines)))

    return blocks


def build_docx(blocks):
    doc = Document()

    for sec in doc.sections:
        sec.page_width = Mm(210)
        sec.page_height = Mm(297)
        sec.top_margin = Mm(25)
        sec.bottom_margin = Mm(25)
        sec.left_margin = Mm(30)
        sec.right_margin = Mm(20)
        sec.different_first_page_header_footer = True
        add_page_number_footer(sec)

    normal = doc.styles["Normal"]
    normal.font.name = "Times New Roman"
    normal.font.size = Pt(11.5)
    normal.paragraph_format.line_spacing = 1.35
    normal.paragraph_format.space_after = Pt(6)

    # ---------- Official Title Page ----------
    def tp_line(text, size=13, bold=False, italic=False, space_before=0, space_after=6, color=(0x15, 0x22, 0x38), align=WD_ALIGN_PARAGRAPH.CENTER):
        p = doc.add_paragraph()
        p.alignment = align
        p.paragraph_format.space_before = Pt(space_before)
        p.paragraph_format.space_after = Pt(space_after)
        r = p.add_run(text)
        r.font.name = "Times New Roman"
        r.font.size = Pt(size)
        r.bold = bold
        r.italic = italic
        r.font.color.rgb = RGBColor(*color)
        return p

    tp_line("KIELCE UNIVERSITY OF TECHNOLOGY", 14, bold=True, color=(0x1B, 0x2A, 0x4A), space_before=12, space_after=2)
    tp_line("POLITECHNIKA ŚWIĘTOKRZYSKA", 11.5, bold=True, color=(0x52, 0x62, 0x7A), space_after=6)
    tp_line("Faculty of Electrical Engineering, Automatic Control and Computer Science", 12, space_after=2)
    tp_line("Full-Time First-Degree Studies · Course: Computer Science", 11.2, italic=True, space_after=52)

    tp_line("DIPLOMA THESIS OF THE FIRST DEGREE STUDY", 11.5, bold=True, color=(0xD9, 0x6B, 0x27), space_after=14)
    tp_line("Design and Implementation of a System to Manage Students' Learning Process", 19.5, bold=True, color=(0x1B, 0x2A, 0x4A), space_after=10)
    tp_line("Projekt i implementacja systemu wspomagającego proces uczenia", 13, italic=True, color=(0x52, 0x62, 0x7A), space_after=58)

    tp_line("Author:", 11, color=(0x52, 0x62, 0x7A), align=WD_ALIGN_PARAGRAPH.RIGHT, space_after=2)
    tp_line("Paskalina Mashimba", 14, bold=True, color=(0x1B, 0x2A, 0x4A), align=WD_ALIGN_PARAGRAPH.RIGHT, space_after=2)
    tp_line("Album No. (nr albumu): 96823", 10.5, italic=True, color=(0x52, 0x62, 0x7A), align=WD_ALIGN_PARAGRAPH.RIGHT, space_after=20)

    tp_line("Thesis Supervisor:", 11, color=(0x52, 0x62, 0x7A), align=WD_ALIGN_PARAGRAPH.RIGHT, space_after=2)
    tp_line("dr inż. Adam Krechowicz", 13.5, bold=True, color=(0x1B, 0x2A, 0x4A), align=WD_ALIGN_PARAGRAPH.RIGHT, space_after=72)

    tp_line("Kielce, 2026/27", 12, bold=True, color=(0x1B, 0x2A, 0x4A))
    doc.add_page_break()

    # ---------- Mandatory Polish & English Declaration of Originality ----------
    tp_line("OŚWIADCZENIE AUTORA PRACY DYPLOMOWEJ", 13.5, bold=True, color=(0x1B, 0x2A, 0x4A), space_before=6, space_after=2)
    tp_line("AUTHOR'S DECLARATION OF ORIGINALITY", 10.5, bold=True, color=(0x52, 0x62, 0x7A), space_after=18)

    decl_pl = (
        "Świadoma odpowiedzialności prawnej oświadczam, że niniejsza praca dyplomowa pt. "
        "„Design and Implementation of a System to Manage Students' Learning Process” "
        "(„Projekt i implementacja systemu wspomagającego proces uczenia”) "
        "została napisana przeze mnie samodzielnie i nie zawiera treści uzyskanych w sposób "
        "niezgodny z obowiązującymi przepisami. Oświadczam ponadto, że przedstawiona praca nie "
        "była wcześniej przedmiotem procedur związanych z uzyskaniem tytułu zawodowego w wyższej "
        "uczelni oraz że jej wersja elektroniczna jest tożsama z załączoną wersją drukowaną."
    )
    decl_en = (
        "Aware of legal liability, I hereby declare that this diploma thesis entitled "
        "\"Design and Implementation of a System to Manage Students' Learning Process\" "
        "has been prepared independently and does not contain content obtained in violation of "
        "applicable law. I further declare that this thesis has not previously been submitted for "
        "the award of an academic degree at any higher education institution and that the electronic "
        "version is identical to the printed submission."
    )
    for txt in (decl_pl, decl_en):
        dp = doc.add_paragraph()
        dp.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        dp.paragraph_format.space_after = Pt(12)
        dr = dp.add_run(txt)
        dr.font.name = "Times New Roman"
        dr.font.size = Pt(11)

    tp_line("Kielce, .........................................                    .....................................................................", 10.5, color=(0x15, 0x22, 0x38), space_before=36, space_after=2)
    tp_line("(Date / Data)                                                              (Author's Signature / Podpis autora)", 9.5, italic=True, color=(0x52, 0x62, 0x7A), space_after=12)
    doc.add_page_break()

    # ---------- Table of Contents Page ----------
    toc_h = doc.add_paragraph()
    toc_h.paragraph_format.space_after = Pt(12)
    r = toc_h.add_run("Table of Contents")
    r.bold = True
    r.font.name = "Times New Roman"
    r.font.size = Pt(16)
    r.font.color.rgb = RGBColor(0x1B, 0x2A, 0x4A)

    toc_entries = [b[1] for b in blocks if b[0] in ("h1", "h2")]
    for entry in toc_entries:
        is_major = any(entry.startswith(p) for p in ("Chapter ", "Abstract", "Streszczenie", "References", "List of ", "Appendix "))
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(3 if is_major else 1)
        p.paragraph_format.space_after = Pt(2)
        p.paragraph_format.left_indent = Inches(0 if is_major else 0.3)
        rr = p.add_run(entry)
        rr.font.name = "Times New Roman"
        rr.font.size = Pt(11 if is_major else 10.2)
        rr.bold = is_major
        rr.font.color.rgb = RGBColor(0x1B, 0x2A, 0x4A) if is_major else RGBColor(0x33, 0x41, 0x55)

    doc.add_page_break()

    # ---------- Body Content ----------
    first_h1 = True
    for block in blocks:
        kind = block[0]

        if kind == "h1":
            title = block[1]
            if not first_h1 and (title.startswith("Chapter ") or title.startswith("List of ") or title.startswith("Appendix ") or title in ("Streszczenie", "References")):
                doc.add_page_break()
            first_h1 = False
            p = doc.add_paragraph()
            p.paragraph_format.space_before = Pt(6)
            p.paragraph_format.space_after = Pt(10)
            p.paragraph_format.keep_with_next = True
            r = p.add_run(title)
            r.bold = True
            r.font.name = "Times New Roman"
            r.font.size = Pt(16)
            r.font.color.rgb = RGBColor(0x1B, 0x2A, 0x4A)

        elif kind == "h2":
            p = doc.add_paragraph()
            p.paragraph_format.space_before = Pt(12)
            p.paragraph_format.space_after = Pt(5)
            p.paragraph_format.keep_with_next = True
            r = p.add_run(block[1])
            r.bold = True
            r.font.name = "Times New Roman"
            r.font.size = Pt(13)
            r.font.color.rgb = RGBColor(0x1B, 0x2A, 0x4A)

        elif kind == "para":
            p = doc.add_paragraph()
            p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
            p.paragraph_format.space_after = Pt(6)
            add_inline_formatted_runs(p, block[1])

        elif kind == "list":
            is_ordered, items = block[1], block[2]
            for idx_item, it in enumerate(items, 1):
                p = doc.add_paragraph()
                p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
                p.paragraph_format.left_indent = Inches(0.32)
                p.paragraph_format.first_line_indent = Inches(-0.18)
                p.paragraph_format.space_after = Pt(4)
                prefix = f"{idx_item}. " if is_ordered else "• "
                pr = p.add_run(prefix)
                pr.bold = True
                pr.font.name = "Times New Roman"
                pr.font.size = Pt(11.5)
                add_inline_formatted_runs(p, it)

        elif kind == "math":
            p = doc.add_paragraph()
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p.paragraph_format.space_before = Pt(6)
            p.paragraph_format.space_after = Pt(8)
            r = p.add_run("Accuracy(t) = (c_t / n_t) × 100%,    isWeak(t) ⇔ Accuracy(t) < 70%")
            r.italic = True
            r.bold = True
            r.font.name = "Times New Roman"
            r.font.size = Pt(11.5)
            r.font.color.rgb = RGBColor(0x1B, 0x2A, 0x4A)

        elif kind == "code":
            code_text = block[2]
            tbl = doc.add_table(rows=1, cols=1)
            tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
            cell = tbl.cell(0, 0)
            set_cell_shading(cell, LIGHT_BG)
            set_cell_margins(cell, top=100, bottom=100, left=140, right=140)
            p = cell.paragraphs[0]
            p.paragraph_format.line_spacing = 1.12
            p.paragraph_format.space_after = Pt(0)
            r = p.add_run(code_text)
            r.font.name = "Consolas"
            r.font.size = Pt(8.5)
            r.font.color.rgb = RGBColor(0x15, 0x22, 0x38)

        elif kind == "caption":
            p = doc.add_paragraph()
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p.paragraph_format.space_before = Pt(4)
            p.paragraph_format.space_after = Pt(10)
            r = p.add_run(block[1])
            r.italic = True
            r.font.name = "Times New Roman"
            r.font.size = Pt(9.8)
            r.font.color.rgb = RGBColor(0x52, 0x62, 0x7A)

        elif kind == "image":
            rel_path, caption = block[1], block[2]
            img_file = THESIS_DIR / rel_path
            if img_file.exists():
                p = doc.add_paragraph()
                p.alignment = WD_ALIGN_PARAGRAPH.CENTER
                p.paragraph_format.space_before = Pt(8)
                p.paragraph_format.space_after = Pt(3)
                p.paragraph_format.keep_with_next = True
                run = p.add_run()
                run.add_picture(str(img_file), width=Inches(5.9))

                cp = doc.add_paragraph()
                cp.alignment = WD_ALIGN_PARAGRAPH.CENTER
                cp.paragraph_format.space_after = Pt(10)
                cr = cp.add_run(caption)
                cr.italic = True
                cr.font.name = "Times New Roman"
                cr.font.size = Pt(9.8)
                cr.font.color.rgb = RGBColor(0x52, 0x62, 0x7A)

        elif kind == "table":
            rows, caption = block[1], block[2]
            if not rows:
                continue
            tbl = doc.add_table(rows=len(rows), cols=len(rows[0]))
            tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
            tbl.style = "Table Grid"
            for r_idx, row_data in enumerate(rows):
                for c_idx, cell_text in enumerate(row_data):
                    if c_idx >= len(tbl.rows[r_idx].cells):
                        continue
                    cell = tbl.rows[r_idx].cells[c_idx]
                    set_cell_margins(cell, top=65, bottom=65, left=95, right=95)
                    p = cell.paragraphs[0]
                    p.paragraph_format.line_spacing = 1.15
                    p.paragraph_format.space_after = Pt(0)
                    if r_idx == 0:
                        set_cell_shading(cell, NAVY_HEX)
                        r = p.add_run(cell_text.replace("**", ""))
                        r.bold = True
                        r.font.name = "Times New Roman"
                        r.font.size = Pt(9.5)
                        r.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
                    else:
                        if r_idx % 2 == 0:
                            set_cell_shading(cell, "F8FBFF")
                        add_inline_formatted_runs(p, cell_text, base_size=9.4)
            if caption:
                cp = doc.add_paragraph()
                cp.alignment = WD_ALIGN_PARAGRAPH.CENTER
                cp.paragraph_format.space_before = Pt(4)
                cp.paragraph_format.space_after = Pt(10)
                cr = cp.add_run(caption)
                cr.italic = True
                cr.font.name = "Times New Roman"
                cr.font.size = Pt(9.8)
                cr.font.color.rgb = RGBColor(0x52, 0x62, 0x7A)

    doc.save(str(DOCX_PATH))
    print(f"[DOCX] Saved {DOCX_PATH}")


def inline_md_to_html(text):
    esc = html.escape(text)
    esc = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", esc)
    esc = re.sub(r"\*([^*]+)\*", r"<em>\1</em>", esc)
    esc = re.sub(r"`([^`]+)`", r"<code>\1</code>", esc)
    # Clean inline math
    def repl_math(m):
        val = (
            m.group(1)
            .replace(r"\ge", "&ge;")
            .replace(r"\le", "&le;")
            .replace(r"\land", "&and;")
            .replace(r"\bar{s}_{\text{recent}}", "s&#772;<sub>recent</sub>")
            .replace(r"\bar{s}", "s&#772;")
            .replace(r"\sigma_{\text{recent}}", "&sigma;<sub>recent</sub>")
            .replace(r"\dots", "&hellip;")
        )
        return f"<em>{val}</em>"

    esc = re.sub(r"\$([^$]+)\$", repl_math, esc)
    return esc


def build_html_and_pdf(blocks):
    parts = []
    # Title Page
    parts.append(
        """
        <section class="title-page">
          <div class="tp-top">
            <div class="tp-uni">KIELCE UNIVERSITY OF TECHNOLOGY</div>
            <div class="tp-uni-pl">POLITECHNIKA ŚWIĘTOKRZYSKA</div>
            <div class="tp-fac">Faculty of Electrical Engineering, Automatic Control and Computer Science</div>
            <div class="tp-field">Full-Time First-Degree Studies &middot; Course: Computer Science</div>
          </div>

          <div class="tp-mid">
            <div class="tp-badge">DIPLOMA THESIS OF THE FIRST DEGREE STUDY</div>
            <h1 class="tp-title">Design and Implementation of a System to Manage Students&apos; Learning Process</h1>
            <div class="tp-subtitle">Projekt i implementacja systemu wspomagającego proces uczenia</div>
          </div>

          <div class="tp-meta">
            <div class="tp-meta-label">Author</div>
            <div class="tp-meta-val">Paskalina Mashimba</div>
            <div style="font-size: 9.8pt; color: #52627A; font-style: italic; margin-top: 2px;">Album No. (nr albumu): 96823</div>
            <div class="tp-meta-label" style="margin-top: 18px;">Thesis Supervisor</div>
            <div class="tp-meta-val">dr inż. Adam Krechowicz</div>
          </div>

          <div class="tp-bottom">Kielce, 2026/27</div>
        </section>

        <section class="chapter-break" style="padding-top: 8mm;">
          <h2 class="chapter-h1" style="text-align: center; border-bottom: none;">OŚWIADCZENIE AUTORA PRACY DYPLOMOWEJ</h2>
          <div style="text-align: center; font-size: 10pt; font-weight: 700; color: #52627A; margin-top: -6px; margin-bottom: 22px;">AUTHOR&apos;S DECLARATION OF ORIGINALITY</div>
          <p>Świadoma odpowiedzialności prawnej oświadczam, że niniejsza praca dyplomowa pt. <em>&bdquo;Design and Implementation of a System to Manage Students&apos; Learning Process&rdquo;</em> (<em>&bdquo;Projekt i implementacja systemu wspomagającego proces uczenia&rdquo;</em>) została napisana przeze mnie samodzielnie i nie zawiera treści uzyskanych w sposób niezgodny z obowiązującymi przepisami. Oświadczam ponadto, że przedstawiona praca nie była wcześniej przedmiotem procedur związanych z uzyskaniem tytułu zawodowego w wyższej uczelni oraz że jej wersja elektroniczna jest tożsama z załączoną wersją drukowaną.</p>
          <p style="margin-top: 14px;">Aware of legal liability, I hereby declare that this diploma thesis entitled <em>&ldquo;Design and Implementation of a System to Manage Students&apos; Learning Process&rdquo;</em> has been prepared independently and does not contain content obtained in violation of applicable law. I further declare that this thesis has not previously been submitted for the award of an academic degree at any higher education institution and that the electronic version is identical to the printed submission.</p>
          <div style="display: flex; justify-content: space-between; margin-top: 64px; font-size: 9.8pt; color: #52627A;">
            <div style="text-align: center;">Kielce, .................................<br/><em>(Date / Data)</em></div>
            <div style="text-align: center;">................................................................<br/><em>(Author&apos;s Signature / Podpis autora)</em></div>
          </div>
        </section>
        """
    )

    # TOC
    toc_items = []
    for b in blocks:
        if b[0] in ("h1", "h2"):
            cls = "toc-major" if b[0] == "h1" else "toc-sub"
            toc_items.append(f'<li class="{cls}">{html.escape(b[1])}</li>')
    parts.append(
        f"""
        <section class="chapter-break">
          <h2 class="chapter-h1">Table of Contents</h2>
          <ul class="toc-list">{"".join(toc_items)}</ul>
        </section>
        """
    )

    first_h1 = True
    for block in blocks:
        kind = block[0]
        if kind == "h1":
            cls = "chapter-h1"
            if not first_h1 and (block[1].startswith("Chapter ") or block[1].startswith("List of ") or block[1].startswith("Appendix ") or block[1] in ("Streszczenie", "References")):
                cls += " chapter-break"
            first_h1 = False
            parts.append(f'<h2 class="{cls}">{html.escape(block[1])}</h2>')
        elif kind == "h2":
            parts.append(f'<h3 class="section-h2">{html.escape(block[1])}</h3>')
        elif kind == "para":
            parts.append(f"<p>{inline_md_to_html(block[1])}</p>")
        elif kind == "list":
            tag = "ol" if block[1] else "ul"
            lis = "".join(f"<li>{inline_md_to_html(it)}</li>" for it in block[2])
            parts.append(f"<{tag}>{lis}</{tag}>")
        elif kind == "math":
            parts.append(
                '<div class="math-block"><em>Accuracy(t) = (c<sub>t</sub> / n<sub>t</sub>) &times; 100%, &nbsp;&nbsp; isWeak(t) &hArr; Accuracy(t) &lt; 70%</em></div>'
            )
        elif kind == "code":
            parts.append(f'<pre class="code-box"><code>{html.escape(block[2])}</code></pre>')
        elif kind == "caption":
            parts.append(f'<div class="caption">{inline_md_to_html(block[1])}</div>')
        elif kind == "image":
            img_file = THESIS_DIR / block[1]
            if img_file.exists():
                b64 = base64.b64encode(img_file.read_bytes()).decode("ascii")
                parts.append(
                    f"""
                    <figure class="fig-block">
                      <img src="data:image/png;base64,{b64}" alt="{html.escape(block[2])}" />
                      <figcaption>{html.escape(block[2])}</figcaption>
                    </figure>
                    """
                )
        elif kind == "table":
            rows, caption = block[1], block[2]
            if not rows:
                continue
            head_cells = "".join(f"<th>{inline_md_to_html(c)}</th>" for c in rows[0])
            body_rows = []
            for r in rows[1:]:
                tds = "".join(f"<td>{inline_md_to_html(c)}</td>" for c in r)
                body_rows.append(f"<tr>{tds}</tr>")
            cap_html = f'<div class="caption">{html.escape(caption)}</div>' if caption else ""
            parts.append(
                f"""
                <div class="table-block">
                  <table>
                    <thead><tr>{head_cells}</tr></thead>
                    <tbody>{"".join(body_rows)}</tbody>
                  </table>
                  {cap_html}
                </div>
                """
            )

    html_doc = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Diploma Thesis — Paskalina Mashimba</title>
<style>
  @page {{
    size: A4 portrait;
    margin: 22mm 18mm 22mm 25mm;
    @bottom-center {{
      content: counter(page);
      font-family: Georgia, "Times New Roman", serif;
      font-size: 9.5pt;
      color: #52627A;
    }}
  }}
  @page :first {{
    @bottom-center {{ content: none; }}
  }}
  *, *::before, *::after {{ box-sizing: border-box; }}
  body {{
    font-family: Georgia, "Times New Roman", serif;
    font-size: 10.8pt;
    line-height: 1.55;
    color: #152238;
    margin: 0;
    padding: 0;
  }}
  .title-page {{
    page-break-after: always;
    min-height: 245mm;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    text-align: center;
    padding: 8mm 4mm;
  }}
  .tp-uni {{ font-size: 14pt; font-weight: 700; color: #1B2A4A; letter-spacing: 0.05em; }}
  .tp-uni-pl {{ font-size: 10.5pt; font-weight: 700; color: #52627A; margin-top: 3px; }}
  .tp-fac {{ font-size: 11pt; margin-top: 10px; }}
  .tp-field {{ font-size: 10.5pt; font-style: italic; color: #52627A; margin-top: 3px; }}
  .tp-badge {{ font-size: 10.5pt; font-weight: 700; color: #D96B27; letter-spacing: 0.08em; margin-bottom: 12px; }}
  .tp-title {{ font-size: 20pt; line-height: 1.25; color: #1B2A4A; margin: 0 0 12px; }}
  .tp-subtitle {{ font-size: 12pt; font-style: italic; color: #52627A; }}
  .tp-meta {{ text-align: right; padding-right: 6mm; }}
  .tp-meta-label {{ font-size: 9.5pt; color: #52627A; text-transform: uppercase; letter-spacing: 0.04em; }}
  .tp-meta-val {{ font-size: 13pt; font-weight: 700; color: #1B2A4A; margin-top: 2px; }}
  .tp-bottom {{ font-size: 11.5pt; font-weight: 700; color: #1B2A4A; }}

  .chapter-break {{ page-break-before: always; }}
  h2.chapter-h1 {{
    font-size: 15.5pt;
    color: #1B2A4A;
    border-bottom: 2px solid #D96B27;
    padding-bottom: 4px;
    margin: 0 0 12px;
    page-break-after: avoid;
  }}
  h3.section-h2 {{
    font-size: 12.2pt;
    color: #1B2A4A;
    margin: 16px 0 6px;
    page-break-after: avoid;
  }}
  p {{
    text-align: justify;
    margin: 0 0 8px;
  }}
  ul, ol {{
    margin: 4px 0 10px;
    padding-left: 20px;
  }}
  li {{
    text-align: justify;
    margin-bottom: 4px;
  }}
  code {{
    font-family: Consolas, "Courier New", monospace;
    font-size: 9pt;
    background: #F1F5FA;
    padding: 1px 4px;
    border-radius: 3px;
    color: #1B2A4A;
  }}
  pre.code-box {{
    background: #F4F7FB;
    border: 1px solid #C9D8EB;
    border-left: 3.5px solid #1B2A4A;
    border-radius: 5px;
    padding: 8px 11px;
    font-size: 7.7pt;
    line-height: 1.3;
    white-space: pre-wrap;
    word-break: break-word;
    break-inside: auto;
    margin: 8px 0 3px;
  }}
  pre.code-box code {{ background: transparent; padding: 0; font-size: 7.7pt; }}
  .math-block {{
    text-align: center;
    padding: 8px 12px;
    margin: 10px 0;
    background: #F8FBFF;
    border: 1px solid #D7E2F0;
    border-radius: 5px;
    color: #1B2A4A;
    break-inside: avoid;
  }}
  .toc-list {{ list-style: none; padding: 0; margin: 10px 0; }}
  .toc-major {{ font-weight: 700; color: #1B2A4A; margin-top: 7px; font-size: 10.8pt; }}
  .toc-sub {{ padding-left: 18px; color: #334155; font-size: 9.8pt; margin-top: 2px; }}

  figure.fig-block {{
    margin: 12px 0 14px;
    text-align: center;
    break-inside: avoid;
    max-width: 100%;
  }}
  figure.fig-block img {{
    max-width: 100%;
    max-height: 138mm;
    width: auto;
    height: auto;
    border: 1px solid #D7E2F0;
    border-radius: 4px;
  }}
  figcaption, .caption {{
    font-size: 9pt;
    font-style: italic;
    color: #52627A;
    text-align: center;
    margin-top: 4px;
    margin-bottom: 10px;
    page-break-before: avoid;
  }}
  .table-block {{
    margin: 10px 0 14px;
    break-inside: avoid;
    max-width: 100%;
  }}
  table {{
    width: 100%;
    border-collapse: collapse;
    font-size: 8.8pt;
    line-height: 1.35;
  }}
  thead th {{
    background: #1B2A4A;
    color: #FFFFFF;
    text-align: left;
    padding: 6px 8px;
    border: 1px solid #1B2A4A;
  }}
  tbody td {{
    padding: 5.5px 8px;
    border: 1px solid #CFDCEB;
    vertical-align: top;
  }}
  tbody tr:nth-child(even) td {{
    background: #F8FBFF;
  }}
</style>
</head>
<body>
{"".join(parts)}
</body>
</html>"""

    HTML_PATH.write_text(html_doc, encoding="utf-8")

    with sync_playwright() as p:
        try:
            browser = p.chromium.launch(headless=True, channel="chrome")
        except Exception:
            browser = p.chromium.launch(headless=True, channel="msedge")
        page = browser.new_page()
        page.goto(HTML_PATH.as_uri(), wait_until="networkidle")
        page.pdf(
            path=str(PDF_PATH),
            format="A4",
            print_background=True,
            display_header_footer=False,
            prefer_css_page_size=True,
        )
        browser.close()
    print(f"[PDF] Saved {PDF_PATH}")


def main():
    md_text = MD_PATH.read_text(encoding="utf-8")
    blocks = parse_markdown_blocks(md_text)
    build_docx(blocks)
    build_html_and_pdf(blocks)


if __name__ == "__main__":
    main()
