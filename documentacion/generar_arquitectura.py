#!/usr/bin/env python3
"""Genera la documentacion de arquitectura de software de OmniCommerce."""

from __future__ import annotations

import math
import os
from pathlib import Path
from typing import Iterable, Sequence

from PIL import Image, ImageDraw, ImageFont
from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "documentacion" / "Documentacion_Arquitectura_Software_OmniCommerce.docx"
BUILD_DIR = Path("/private/tmp/omnicommerce-arquitectura-build")
BUILD_DIR.mkdir(parents=True, exist_ok=True)

FONT_REGULAR = "/System/Library/Fonts/Supplemental/Arial.ttf"
FONT_BOLD = "/System/Library/Fonts/Supplemental/Arial Bold.ttf"

BLUE = "2E74B5"
DARK_BLUE = "1F4D78"
NAVY = "18344A"
INK = "1F2933"
MUTED = "5E6B75"
LIGHT_BLUE = "E8EEF5"
LIGHT_GRAY = "F2F4F7"
CALLOUT = "F4F6F9"
WHITE = "FFFFFF"
GREEN = "2D6A4F"
GREEN_FILL = "E9F5EE"
GOLD = "8A6500"
GOLD_FILL = "FFF6D8"
RED = "9B1C1C"
RED_FILL = "FDECEC"
GRID = "C9D1D9"

PAGE_WIDTH_DXA = 12240
PAGE_HEIGHT_DXA = 15840
CONTENT_WIDTH_DXA = 9360
TABLE_INDENT_DXA = 120


def rgb(hex_value: str) -> RGBColor:
    return RGBColor.from_string(hex_value)


def set_run_font(
    run,
    name: str = "Calibri",
    size: float | None = None,
    color: str | None = None,
    bold: bool | None = None,
    italic: bool | None = None,
):
    run.font.name = name
    run._element.get_or_add_rPr().rFonts.set(qn("w:ascii"), name)
    run._element.get_or_add_rPr().rFonts.set(qn("w:hAnsi"), name)
    run._element.get_or_add_rPr().rFonts.set(qn("w:eastAsia"), name)
    if size is not None:
        run.font.size = Pt(size)
    if color is not None:
        run.font.color.rgb = rgb(color)
    if bold is not None:
        run.bold = bold
    if italic is not None:
        run.italic = italic


def set_repeat_table_header(row):
    tr_pr = row._tr.get_or_add_trPr()
    tbl_header = OxmlElement("w:tblHeader")
    tbl_header.set(qn("w:val"), "true")
    tr_pr.append(tbl_header)


def set_cell_shading(cell, fill: str):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = tc_pr.find(qn("w:shd"))
    if shd is None:
        shd = OxmlElement("w:shd")
        tc_pr.append(shd)
    shd.set(qn("w:fill"), fill)


def set_cell_margins(cell, top=80, start=120, bottom=80, end=120):
    tc = cell._tc
    tc_pr = tc.get_or_add_tcPr()
    tc_mar = tc_pr.first_child_found_in("w:tcMar")
    if tc_mar is None:
        tc_mar = OxmlElement("w:tcMar")
        tc_pr.append(tc_mar)
    for margin, value in (("top", top), ("start", start), ("bottom", bottom), ("end", end)):
        node = tc_mar.find(qn(f"w:{margin}"))
        if node is None:
            node = OxmlElement(f"w:{margin}")
            tc_mar.append(node)
        node.set(qn("w:w"), str(value))
        node.set(qn("w:type"), "dxa")


def set_table_borders(table, color=GRID, size=6):
    tbl_pr = table._tbl.tblPr
    borders = tbl_pr.find(qn("w:tblBorders"))
    if borders is None:
        borders = OxmlElement("w:tblBorders")
        tbl_pr.append(borders)
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        tag = qn(f"w:{edge}")
        element = borders.find(tag)
        if element is None:
            element = OxmlElement(f"w:{edge}")
            borders.append(element)
        element.set(qn("w:val"), "single")
        element.set(qn("w:sz"), str(size))
        element.set(qn("w:space"), "0")
        element.set(qn("w:color"), color)


def set_table_geometry(table, widths_dxa: Sequence[int], indent_dxa=TABLE_INDENT_DXA):
    if sum(widths_dxa) != CONTENT_WIDTH_DXA:
        raise ValueError(f"Los anchos deben sumar {CONTENT_WIDTH_DXA}: {widths_dxa}")

    table.autofit = False
    table.alignment = WD_TABLE_ALIGNMENT.LEFT
    tbl_pr = table._tbl.tblPr

    tbl_w = tbl_pr.find(qn("w:tblW"))
    if tbl_w is None:
        tbl_w = OxmlElement("w:tblW")
        tbl_pr.append(tbl_w)
    tbl_w.set(qn("w:w"), str(CONTENT_WIDTH_DXA))
    tbl_w.set(qn("w:type"), "dxa")

    tbl_ind = tbl_pr.find(qn("w:tblInd"))
    if tbl_ind is None:
        tbl_ind = OxmlElement("w:tblInd")
        tbl_pr.append(tbl_ind)
    tbl_ind.set(qn("w:w"), str(indent_dxa))
    tbl_ind.set(qn("w:type"), "dxa")

    layout = tbl_pr.find(qn("w:tblLayout"))
    if layout is None:
        layout = OxmlElement("w:tblLayout")
        tbl_pr.append(layout)
    layout.set(qn("w:type"), "fixed")

    grid = table._tbl.tblGrid
    for child in list(grid):
        grid.remove(child)
    for width in widths_dxa:
        col = OxmlElement("w:gridCol")
        col.set(qn("w:w"), str(width))
        grid.append(col)

    for row in table.rows:
        for idx, cell in enumerate(row.cells):
            width = widths_dxa[idx]
            tc_pr = cell._tc.get_or_add_tcPr()
            tc_w = tc_pr.find(qn("w:tcW"))
            if tc_w is None:
                tc_w = OxmlElement("w:tcW")
                tc_pr.append(tc_w)
            tc_w.set(qn("w:w"), str(width))
            tc_w.set(qn("w:type"), "dxa")
            cell.width = Inches(width / 1440)
            set_cell_margins(cell)
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER


def set_paragraph_keep(paragraph, keep_next=False, keep_lines=True, page_break_before=False):
    p_pr = paragraph._p.get_or_add_pPr()
    for tag, enabled in (
        ("keepNext", keep_next),
        ("keepLines", keep_lines),
        ("pageBreakBefore", page_break_before),
    ):
        existing = p_pr.find(qn(f"w:{tag}"))
        if enabled and existing is None:
            p_pr.append(OxmlElement(f"w:{tag}"))
        elif not enabled and existing is not None:
            p_pr.remove(existing)


def add_field(paragraph, instruction: str, placeholder: str = ""):
    run = paragraph.add_run()
    begin = OxmlElement("w:fldChar")
    begin.set(qn("w:fldCharType"), "begin")
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = instruction
    separate = OxmlElement("w:fldChar")
    separate.set(qn("w:fldCharType"), "separate")
    text = OxmlElement("w:t")
    text.text = placeholder
    end = OxmlElement("w:fldChar")
    end.set(qn("w:fldCharType"), "end")
    run._r.extend([begin, instr, separate, text, end])
    return run


def add_page_number(paragraph):
    return add_field(paragraph, "PAGE", "1")


def configure_styles(doc: Document):
    styles = doc.styles

    normal = styles["Normal"]
    normal.font.name = "Calibri"
    normal._element.rPr.rFonts.set(qn("w:ascii"), "Calibri")
    normal._element.rPr.rFonts.set(qn("w:hAnsi"), "Calibri")
    normal.font.size = Pt(11)
    normal.font.color.rgb = rgb(INK)
    normal.paragraph_format.space_before = Pt(0)
    normal.paragraph_format.space_after = Pt(6)
    normal.paragraph_format.line_spacing = 1.10

    for name, size, color, before, after in (
        ("Heading 1", 16, BLUE, 16, 8),
        ("Heading 2", 13, BLUE, 12, 6),
        ("Heading 3", 12, DARK_BLUE, 8, 4),
    ):
        style = styles[name]
        style.font.name = "Calibri"
        style._element.rPr.rFonts.set(qn("w:ascii"), "Calibri")
        style._element.rPr.rFonts.set(qn("w:hAnsi"), "Calibri")
        style.font.size = Pt(size)
        style.font.bold = True
        style.font.color.rgb = rgb(color)
        style.paragraph_format.space_before = Pt(before)
        style.paragraph_format.space_after = Pt(after)
        style.paragraph_format.keep_with_next = True
        style.paragraph_format.keep_together = True

    caption = styles["Caption"]
    caption.font.name = "Calibri"
    caption._element.rPr.rFonts.set(qn("w:ascii"), "Calibri")
    caption._element.rPr.rFonts.set(qn("w:hAnsi"), "Calibri")
    caption.font.size = Pt(9)
    caption.font.italic = True
    caption.font.color.rgb = rgb(MUTED)
    caption.paragraph_format.space_before = Pt(4)
    caption.paragraph_format.space_after = Pt(8)
    caption.paragraph_format.keep_with_next = True


def configure_sections(doc: Document):
    for section in doc.sections:
        section.page_width = Inches(8.5)
        section.page_height = Inches(11)
        section.top_margin = Inches(1)
        section.right_margin = Inches(1)
        section.bottom_margin = Inches(1)
        section.left_margin = Inches(1)
        section.header_distance = Inches(0.492)
        section.footer_distance = Inches(0.492)


def configure_header_footer(section, first_page=False):
    section.different_first_page_header_footer = first_page
    header = section.header
    p = header.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    p.paragraph_format.space_after = Pt(0)
    r = p.add_run("Arquitectura de Software | OmniCommerce")
    set_run_font(r, size=9, color=MUTED, bold=True)

    footer = section.footer
    table = footer.add_table(rows=1, cols=2, width=Inches(6.5))
    set_table_geometry(table, [6000, 3360], indent_dxa=0)
    set_table_borders(table, color=WHITE, size=0)
    set_repeat_table_header(table.rows[0])
    left = table.cell(0, 0).paragraphs[0]
    left.alignment = WD_ALIGN_PARAGRAPH.LEFT
    left.paragraph_format.space_after = Pt(0)
    r = left.add_run("Grupo N4 | Documento técnico")
    set_run_font(r, size=8.5, color=MUTED)
    right = table.cell(0, 1).paragraphs[0]
    right.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    right.paragraph_format.space_after = Pt(0)
    r = right.add_run("Página ")
    set_run_font(r, size=8.5, color=MUTED)
    page_run = add_page_number(right)
    set_run_font(page_run, size=8.5, color=MUTED)


def add_custom_numbering(doc: Document):
    numbering = doc.part.numbering_part.element
    existing_abs = [
        int(node.get(qn("w:abstractNumId")))
        for node in numbering.findall(qn("w:abstractNum"))
        if node.get(qn("w:abstractNumId")) is not None
    ]
    existing_num = [
        int(node.get(qn("w:numId")))
        for node in numbering.findall(qn("w:num"))
        if node.get(qn("w:numId")) is not None
    ]
    next_abs = max(existing_abs, default=0) + 1
    next_num = max(existing_num, default=0) + 1

    def create(abstract_id: int, num_id: int, fmt: str, text: str):
        abstract = OxmlElement("w:abstractNum")
        abstract.set(qn("w:abstractNumId"), str(abstract_id))
        multi = OxmlElement("w:multiLevelType")
        multi.set(qn("w:val"), "singleLevel")
        abstract.append(multi)
        lvl = OxmlElement("w:lvl")
        lvl.set(qn("w:ilvl"), "0")
        start = OxmlElement("w:start")
        start.set(qn("w:val"), "1")
        num_fmt = OxmlElement("w:numFmt")
        num_fmt.set(qn("w:val"), fmt)
        lvl_text = OxmlElement("w:lvlText")
        lvl_text.set(qn("w:val"), text)
        suff = OxmlElement("w:suff")
        suff.set(qn("w:val"), "tab")
        p_pr = OxmlElement("w:pPr")
        tabs = OxmlElement("w:tabs")
        tab = OxmlElement("w:tab")
        tab.set(qn("w:val"), "num")
        tab.set(qn("w:pos"), "720")
        tabs.append(tab)
        ind = OxmlElement("w:ind")
        ind.set(qn("w:left"), "720")
        ind.set(qn("w:hanging"), "360")
        spacing = OxmlElement("w:spacing")
        spacing.set(qn("w:after"), "160")
        spacing.set(qn("w:line"), "280")
        spacing.set(qn("w:lineRule"), "auto")
        p_pr.extend([tabs, ind, spacing])
        lvl.extend([start, num_fmt, lvl_text, suff, p_pr])
        abstract.append(lvl)
        numbering.append(abstract)

        num = OxmlElement("w:num")
        num.set(qn("w:numId"), str(num_id))
        abs_id = OxmlElement("w:abstractNumId")
        abs_id.set(qn("w:val"), str(abstract_id))
        num.append(abs_id)
        numbering.append(num)

    create(next_abs, next_num, "bullet", "•")
    create(next_abs + 1, next_num + 1, "decimal", "%1.")
    return next_num, next_num + 1


def new_numbering_instance(doc: Document, source_num_id: int) -> int:
    numbering = doc.part.numbering_part.element
    source = None
    for node in numbering.findall(qn("w:num")):
        if node.get(qn("w:numId")) == str(source_num_id):
            source = node
            break
    if source is None:
        raise ValueError(f"No existe numId {source_num_id}")
    abstract = source.find(qn("w:abstractNumId"))
    abstract_id = abstract.get(qn("w:val"))
    existing = [
        int(node.get(qn("w:numId")))
        for node in numbering.findall(qn("w:num"))
        if node.get(qn("w:numId")) is not None
    ]
    new_id = max(existing, default=0) + 1
    num = OxmlElement("w:num")
    num.set(qn("w:numId"), str(new_id))
    abstract_ref = OxmlElement("w:abstractNumId")
    abstract_ref.set(qn("w:val"), abstract_id)
    num.append(abstract_ref)
    level_override = OxmlElement("w:lvlOverride")
    level_override.set(qn("w:ilvl"), "0")
    start_override = OxmlElement("w:startOverride")
    start_override.set(qn("w:val"), "1")
    level_override.append(start_override)
    num.append(level_override)
    numbering.append(num)
    return new_id


def add_numbered_paragraph(doc, text: str, num_id: int, bold_prefix: str | None = None):
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(8)
    p.paragraph_format.line_spacing = 1.167
    p_pr = p._p.get_or_add_pPr()
    num_pr = OxmlElement("w:numPr")
    ilvl = OxmlElement("w:ilvl")
    ilvl.set(qn("w:val"), "0")
    num_id_node = OxmlElement("w:numId")
    num_id_node.set(qn("w:val"), str(num_id))
    num_pr.extend([ilvl, num_id_node])
    p_pr.append(num_pr)
    if bold_prefix and text.startswith(bold_prefix):
        r = p.add_run(bold_prefix)
        set_run_font(r, bold=True)
        r = p.add_run(text[len(bold_prefix):])
        set_run_font(r)
    else:
        r = p.add_run(text)
        set_run_font(r)
    return p


def add_heading(doc, text: str, level: int):
    p = doc.add_paragraph(text, style=f"Heading {level}")
    set_paragraph_keep(p, keep_next=True, keep_lines=True)
    return p


def add_body(doc, text: str, bold_prefix: str | None = None, italic=False):
    p = doc.add_paragraph()
    if bold_prefix and text.startswith(bold_prefix):
        first = p.add_run(bold_prefix)
        set_run_font(first, bold=True)
        rest = p.add_run(text[len(bold_prefix):])
        set_run_font(rest, italic=italic)
    else:
        run = p.add_run(text)
        set_run_font(run, italic=italic)
    return p


def add_callout(doc, label: str, text: str, fill=CALLOUT, accent=BLUE):
    table = doc.add_table(rows=1, cols=1)
    set_table_geometry(table, [CONTENT_WIDTH_DXA])
    set_table_borders(table, color=accent, size=8)
    set_repeat_table_header(table.rows[0])
    cell = table.cell(0, 0)
    set_cell_shading(cell, fill)
    set_cell_margins(cell, top=140, bottom=140, start=120, end=120)
    p = cell.paragraphs[0]
    p.paragraph_format.space_after = Pt(0)
    r = p.add_run(f"{label}: ")
    set_run_font(r, size=10.5, color=accent, bold=True)
    r = p.add_run(text)
    set_run_font(r, size=10.5, color=INK)
    after = doc.add_paragraph()
    after.paragraph_format.space_after = Pt(2)
    return table


def add_table(
    doc,
    headers: Sequence[str],
    rows: Iterable[Sequence[str]],
    widths_dxa: Sequence[int],
    center_cols: set[int] | None = None,
    font_size=9.5,
):
    rows = list(rows)
    table = doc.add_table(rows=1, cols=len(headers))
    set_table_geometry(table, widths_dxa)
    set_table_borders(table)
    table.rows[0].height = None
    set_repeat_table_header(table.rows[0])
    for idx, header in enumerate(headers):
        cell = table.rows[0].cells[idx]
        set_cell_shading(cell, LIGHT_GRAY)
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_after = Pt(0)
        r = p.add_run(header)
        set_run_font(r, size=font_size, color=NAVY, bold=True)

    center_cols = center_cols or set()
    for row_idx, values in enumerate(rows):
        cells = table.add_row().cells
        for idx, value in enumerate(values):
            cell = cells[idx]
            if row_idx % 2 == 1:
                set_cell_shading(cell, "FAFBFC")
            p = cell.paragraphs[0]
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER if idx in center_cols else WD_ALIGN_PARAGRAPH.LEFT
            p.paragraph_format.space_after = Pt(0)
            p.paragraph_format.line_spacing = 1.05
            r = p.add_run(str(value))
            set_run_font(r, size=font_size, color=INK)
    spacer = doc.add_paragraph()
    spacer.paragraph_format.space_after = Pt(2)
    return table


def add_caption(doc, text: str):
    p = doc.add_paragraph(text, style="Caption")
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    set_paragraph_keep(p, keep_next=False, keep_lines=True)
    return p


def add_picture(doc, path: Path, width_inches=6.35, alt_text=""):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(4)
    p.paragraph_format.space_after = Pt(0)
    run = p.add_run()
    inline_shape = run.add_picture(str(path), width=Inches(width_inches))
    doc_pr = inline_shape._inline.docPr
    if alt_text:
        doc_pr.set("descr", alt_text)
        doc_pr.set("title", alt_text)
    set_paragraph_keep(p, keep_next=True, keep_lines=True)
    return p


def font(size: int, bold=False):
    return ImageFont.truetype(FONT_BOLD if bold else FONT_REGULAR, size)


def wrap_text(draw: ImageDraw.ImageDraw, text: str, fnt, max_width: int) -> list[str]:
    words = text.split()
    lines: list[str] = []
    current = ""
    for word in words:
        candidate = word if not current else f"{current} {word}"
        box = draw.textbbox((0, 0), candidate, font=fnt)
        if box[2] - box[0] <= max_width:
            current = candidate
        else:
            if current:
                lines.append(current)
            current = word
    if current:
        lines.append(current)
    return lines


def draw_box(
    draw: ImageDraw.ImageDraw,
    xy,
    title: str,
    lines: Sequence[str],
    fill: str,
    outline: str,
    title_color=NAVY,
    body_color=INK,
    radius=18,
):
    x1, y1, x2, y2 = xy
    draw.rounded_rectangle(xy, radius=radius, fill=f"#{fill}", outline=f"#{outline}", width=3)
    title_font = font(27, True)
    body_font = font(21)
    draw.text((x1 + 20, y1 + 16), title, font=title_font, fill=f"#{title_color}")
    y = y1 + 56
    for item in lines:
        wrapped = wrap_text(draw, item, body_font, x2 - x1 - 40)
        for part in wrapped:
            draw.text((x1 + 20, y), part, font=body_font, fill=f"#{body_color}")
            y += 27


def draw_arrow(draw: ImageDraw.ImageDraw, start, end, color=BLUE, width=5):
    draw.line([start, end], fill=f"#{color}", width=width)
    angle = math.atan2(end[1] - start[1], end[0] - start[0])
    length = 18
    spread = 0.6
    p1 = (
        end[0] - length * math.cos(angle - spread),
        end[1] - length * math.sin(angle - spread),
    )
    p2 = (
        end[0] - length * math.cos(angle + spread),
        end[1] - length * math.sin(angle + spread),
    )
    draw.polygon([end, p1, p2], fill=f"#{color}")


def create_overview_diagram(path: Path):
    image = Image.new("RGB", (1600, 1030), "white")
    draw = ImageDraw.Draw(image)
    draw.text((60, 35), "Vista de contenedores y comunicaciones", font=font(38, True), fill=f"#{NAVY}")
    draw.text(
        (60, 86),
        "Topología actual: llamadas REST/JSON síncronas y base relacional compartida",
        font=font(23),
        fill=f"#{MUTED}",
    )

    draw_box(draw, (60, 165, 325, 310), "Usuario", ["Administrador / operador", "Navegador web"], LIGHT_BLUE, BLUE)
    draw_box(draw, (420, 145, 750, 330), "Frontend", ["React 18 + Vite", "SPA administrativa", "Puerto 5173"], "F7FAFC", BLUE)
    draw_box(draw, (845, 145, 1190, 330), "API Gateway", ["Express 4", "Proxy HTTP transparente", "Puerto 3000"], GOLD_FILL, GOLD)
    draw_arrow(draw, (325, 237), (420, 237))
    draw_arrow(draw, (750, 237), (845, 237))

    services = [
        ("Catálogo", "3001", "categorías, productos"),
        ("Inventario", "3002", "stock, sucursales"),
        ("Ventas", "3003", "clientes, ventas"),
        ("Compras", "3004", "proveedores, compras"),
        ("Pagos", "3005", "pagos, CxC, CxP"),
        ("Facturación", "3006", "facturas"),
        ("Operaciones", "3007", "bajas, transformaciones"),
        ("Usuarios", "3008", "roles, usuarios, login"),
    ]
    positions = []
    for row in range(2):
        for col in range(4):
            idx = row * 4 + col
            x1 = 90 + col * 375
            y1 = 430 + row * 190
            x2 = x1 + 320
            y2 = y1 + 145
            name, port, desc = services[idx]
            draw_box(draw, (x1, y1, x2, y2), name, [f"Express | puerto {port}", desc], "F8FAFC", GRID)
            positions.append(((x1 + x2) // 2, y1))
            draw_arrow(draw, (1015, 330), ((x1 + x2) // 2, y1), color=MUTED, width=3)

    draw_box(
        draw,
        (410, 850, 1190, 980),
        "MySQL / MariaDB",
        ["db_omnicommerce | 26 tablas InnoDB | acceso compartido por los 8 servicios"],
        GREEN_FILL,
        GREEN,
    )
    for idx, (cx, _) in enumerate(positions):
        row = idx // 4
        start_y = 575 if row == 0 else 765
        draw_arrow(draw, (cx, start_y), (800, 850), color=GREEN, width=3)

    image.save(path, quality=95)


def create_sequence_diagram(path: Path):
    image = Image.new("RGB", (1600, 1050), "white")
    draw = ImageDraw.Draw(image)
    draw.text((60, 35), "Secuencia crítica: registrar una venta", font=font(38, True), fill=f"#{NAVY}")
    draw.text(
        (60, 86),
        "El servicio de ventas coordina inventario, movimiento de stock y pago/deuda dentro de una transacción SQL",
        font=font(22),
        fill=f"#{MUTED}",
    )
    actors = [
        ("Operador", 130),
        ("Frontend", 430),
        ("Gateway", 730),
        ("Sales Service", 1040),
        ("MySQL", 1420),
    ]
    header_y = 155
    for name, x in actors:
        draw.rounded_rectangle((x - 105, header_y, x + 105, header_y + 70), 14, fill=f"#{LIGHT_BLUE}", outline=f"#{BLUE}", width=3)
        box = draw.textbbox((0, 0), name, font=font(22, True))
        draw.text((x - (box[2] - box[0]) / 2, header_y + 22), name, font=font(22, True), fill=f"#{NAVY}")
        draw.line((x, header_y + 70, x, 990), fill=f"#{GRID}", width=2)

    steps = [
        (1, 130, 430, "Completa venta y confirma", BLUE),
        (2, 430, 730, "POST /api/sales/ventas", BLUE),
        (3, 730, 1040, "Reenvía ruta y cuerpo JSON", BLUE),
        (4, 1040, 1420, "BEGIN + valida producto e inventario FOR UPDATE", GREEN),
        (5, 1040, 1420, "INSERT venta y detalles", GREEN),
        (6, 1040, 1420, "UPDATE inventario + INSERT movimiento", GREEN),
        (7, 1040, 1420, "INSERT pago o cuenta por cobrar", GREEN),
        (8, 1040, 1420, "COMMIT", GREEN),
        (9, 1420, 1040, "Resultado: código, total y estado", DARK_BLUE),
        (10, 1040, 730, "HTTP 201", DARK_BLUE),
        (11, 730, 430, "HTTP 201", DARK_BLUE),
        (12, 430, 130, "Confirma venta registrada", DARK_BLUE),
    ]
    y = 270
    for number, x1, x2, label, color in steps:
        direction = 1 if x2 > x1 else -1
        start = (x1 + direction * 10, y)
        end = (x2 - direction * 10, y)
        draw_arrow(draw, start, end, color=color, width=4)
        wrapped = wrap_text(draw, f"{number}. {label}", font(19, True if number in {4, 8} else False), abs(x2 - x1) - 55)
        text_x = min(x1, x2) + 22
        text_y = y - 32
        for line in wrapped:
            draw.rectangle((text_x - 3, text_y - 2, text_x + draw.textlength(line, font=font(19)) + 4, text_y + 23), fill="white")
            draw.text((text_x, text_y), line, font=font(19), fill=f"#{color}")
            text_y += 23
        y += 60

    draw.rounded_rectangle((900, 930, 1520, 1010), 14, fill=f"#{GOLD_FILL}", outline=f"#{GOLD}", width=3)
    draw.text((925, 950), "Ante cualquier error: ROLLBACK y respuesta HTTP 4xx/5xx.", font=font(20, True), fill=f"#{GOLD}")
    image.save(path, quality=95)


def create_data_diagram(path: Path):
    image = Image.new("RGB", (1600, 1100), "white")
    draw = ImageDraw.Draw(image)
    draw.text((60, 35), "Mapa de dominios y tablas", font=font(38, True), fill=f"#{NAVY}")
    draw.text(
        (60, 86),
        "Las fronteras lógicas existen en el código; físicamente todos los servicios comparten el mismo esquema",
        font=font(22),
        fill=f"#{MUTED}",
    )
    domains = [
        ("Seguridad", ["roles", "usuarios"], 2, BLUE, LIGHT_BLUE),
        ("Catálogo", ["categorias", "productos", "promociones", "3 tablas de asociación"], 6, DARK_BLUE, "EAF1F7"),
        ("Organización", ["sucursales", "almacenes"], 2, GOLD, GOLD_FILL),
        ("Inventario", ["inventario", "movimientos_inventario"], 2, GREEN, GREEN_FILL),
        ("Ventas", ["clientes", "ventas", "detalles_venta"], 3, "6A4C93", "F1ECF7"),
        ("Compras", ["proveedores", "compras", "detalles_compra"], 3, "A15C38", "F8EEE8"),
        ("Finanzas", ["cuentas_por_cobrar", "cuentas_por_pagar", "pagos"], 3, "0F6B78", "E8F4F5"),
        ("Facturación", ["facturas"], 1, "9B1C1C", RED_FILL),
        ("Operaciones", ["devoluciones_bajas", "transformaciones", "insumos", "resultados"], 4, "596B2D", "F0F4E8"),
    ]
    box_w = 450
    box_h = 225
    for idx, (name, tables, count, accent, fill) in enumerate(domains):
        row, col = divmod(idx, 3)
        x1 = 70 + col * 510
        y1 = 160 + row * 285
        x2, y2 = x1 + box_w, y1 + box_h
        draw.rounded_rectangle((x1, y1, x2, y2), 20, fill=f"#{fill}", outline=f"#{accent}", width=4)
        draw.text((x1 + 20, y1 + 16), name, font=font(28, True), fill=f"#{accent}")
        draw.rounded_rectangle((x2 - 80, y1 + 15, x2 - 20, y1 + 58), 12, fill=f"#{accent}")
        count_text = str(count)
        box = draw.textbbox((0, 0), count_text, font=font(23, True))
        draw.text((x2 - 50 - (box[2] - box[0]) / 2, y1 + 24), count_text, font=font(23, True), fill="white")
        y = y1 + 68
        for table_name in tables:
            draw.text((x1 + 24, y), f"• {table_name}", font=font(21), fill=f"#{INK}")
            y += 33
    image.save(path, quality=95)


def add_cover(doc: Document):
    section = doc.sections[0]
    section.different_first_page_header_footer = True

    for _ in range(4):
        p = doc.add_paragraph()
        p.paragraph_format.space_after = Pt(8)

    kicker = doc.add_paragraph()
    kicker.alignment = WD_ALIGN_PARAGRAPH.CENTER
    kicker.paragraph_format.space_after = Pt(18)
    r = kicker.add_run("INFORME TÉCNICO")
    set_run_font(r, size=11, color=GOLD, bold=True)

    title = doc.add_paragraph()
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    title.paragraph_format.space_after = Pt(10)
    r = title.add_run("Arquitectura de Software")
    set_run_font(r, size=30, color=NAVY, bold=True)

    subtitle = doc.add_paragraph()
    subtitle.alignment = WD_ALIGN_PARAGRAPH.CENTER
    subtitle.paragraph_format.space_after = Pt(8)
    r = subtitle.add_run("OmniCommerce - Tienda de la Abuela Serafina")
    set_run_font(r, size=17, color=DARK_BLUE, bold=True)

    scope = doc.add_paragraph()
    scope.alignment = WD_ALIGN_PARAGRAPH.CENTER
    scope.paragraph_format.space_after = Pt(26)
    r = scope.add_run("Arquitectura actual, decisiones, riesgos y evolución recomendada")
    set_run_font(r, size=12, color=MUTED, italic=True)

    metric = doc.add_table(rows=2, cols=4)
    set_table_geometry(metric, [2340, 2340, 2340, 2340])
    set_table_borders(metric, color=GRID, size=5)
    set_repeat_table_header(metric.rows[0])
    values = [("8", "microservicios"), ("65", "rutas de negocio"), ("26", "tablas"), ("1", "API Gateway")]
    for idx, (value, label) in enumerate(values):
        set_cell_shading(metric.cell(0, idx), LIGHT_BLUE)
        set_cell_shading(metric.cell(1, idx), "FAFBFC")
        p = metric.cell(0, idx).paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_after = Pt(0)
        r = p.add_run(value)
        set_run_font(r, size=20, color=BLUE, bold=True)
        p = metric.cell(1, idx).paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_after = Pt(0)
        r = p.add_run(label)
        set_run_font(r, size=9.5, color=MUTED, bold=True)

    for _ in range(5):
        p = doc.add_paragraph()
        p.paragraph_format.space_after = Pt(7)

    meta = doc.add_paragraph()
    meta.alignment = WD_ALIGN_PARAGRAPH.CENTER
    meta.paragraph_format.space_after = Pt(3)
    r = meta.add_run("Proyecto académico: Grupo N4")
    set_run_font(r, size=11, color=INK, bold=True)
    meta = doc.add_paragraph()
    meta.alignment = WD_ALIGN_PARAGRAPH.CENTER
    meta.paragraph_format.space_after = Pt(3)
    r = meta.add_run("Versión del documento: 1.0")
    set_run_font(r, size=10.5, color=MUTED)
    meta = doc.add_paragraph()
    meta.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = meta.add_run("Fecha de referencia: 13 de junio de 2026")
    set_run_font(r, size=10.5, color=MUTED)
    doc.add_page_break()


def add_toc(doc: Document):
    add_heading(doc, "Contenido", 1)
    toc_rows = [
        ("Control del documento", "3"),
        ("1. Resumen ejecutivo", "3"),
        ("2. Alcance, contexto y motivadores", "3"),
        ("3. Estilo arquitectónico y principios", "4"),
        ("4. Vistas arquitectónicas", "5"),
        ("5. Catálogo de servicios", "7"),
        ("6. Vista de ejecución y transacciones", "7"),
        ("7. Arquitectura de datos", "9"),
        ("8. Seguridad", "10"),
        ("9. Despliegue y operación", "11"),
        ("10. Evaluación de calidad", "11"),
        ("11. Riesgos y deuda técnica priorizada", "12"),
        ("12. Arquitectura objetivo y hoja de ruta", "12"),
        ("13. Registro de decisiones arquitectónicas", "13"),
        ("14. Conclusión", "13"),
        ("Apéndice A. Inventario resumido de API", "13"),
        ("Apéndice B. Trazabilidad de fuentes", "14"),
        ("Apéndice C. Glosario", "14"),
    ]
    add_table(
        doc,
        ["Sección", "Página"],
        toc_rows,
        [8160, 1200],
        center_cols={1},
        font_size=9,
    )
    add_callout(
        doc,
        "Lectura del documento",
        "Las secciones 1 a 10 describen la arquitectura vigente. Las secciones 11 y 12 separan claramente los riesgos observados y la arquitectura objetivo recomendada.",
        fill=LIGHT_BLUE,
        accent=BLUE,
    )
    doc.add_page_break()


def build_document():
    overview_path = BUILD_DIR / "vista_contenedores.png"
    sequence_path = BUILD_DIR / "secuencia_venta.png"
    data_path = BUILD_DIR / "mapa_datos.png"
    create_overview_diagram(overview_path)
    create_sequence_diagram(sequence_path)
    create_data_diagram(data_path)

    doc = Document()
    configure_styles(doc)
    configure_sections(doc)
    configure_header_footer(doc.sections[0], first_page=True)
    bullet_num, decimal_num = add_custom_numbering(doc)
    decimal_flow_num = new_numbering_instance(doc, decimal_num)
    add_cover(doc)
    add_toc(doc)

    add_heading(doc, "Control del documento", 1)
    add_table(
        doc,
        ["Campo", "Valor"],
        [
            ("Nombre", "Documentación de Arquitectura de Software de OmniCommerce"),
            ("Estado", "Arquitectura actual (as-is) con recomendaciones de evolución"),
            ("Versión del sistema", "API Gateway 1.2.0; servicios 1.0.0; frontend 1.1.0"),
            ("Base de análisis", "Código fuente, scripts de ejecución y esquema SQL del repositorio"),
            ("Audiencia", "Equipo de desarrollo, docentes, evaluadores y responsables de operación"),
        ],
        [2700, 6660],
    )

    add_heading(doc, "1. Resumen ejecutivo", 1)
    add_body(
        doc,
        "OmniCommerce es una aplicación web administrativa para la Tienda de la Abuela Serafina. "
        "Cubre catálogo, inventario, ventas, compras, pagos, facturación, operaciones y usuarios. "
        "La solución está desplegada como una SPA React, un API Gateway y ocho procesos Node.js/Express "
        "que intercambian JSON sobre HTTP."
    )
    add_callout(
        doc,
        "Conclusión arquitectónica",
        "La solución implementa una arquitectura de microservicios a nivel de procesos y rutas, pero utiliza una base de datos relacional compartida. Por tanto, es técnicamente más preciso describirla como una arquitectura modular distribuida con gateway y datos compartidos, no como microservicios completamente autónomos.",
        fill=GOLD_FILL,
        accent=GOLD,
    )
    add_body(
        doc,
        "Los flujos críticos se resuelven con transacciones InnoDB, bloqueo pesimista mediante "
        "SELECT ... FOR UPDATE y registro de movimientos de inventario. Esta decisión proporciona "
        "consistencia fuerte en una instalación única, a cambio de acoplamiento entre dominios y menor "
        "independencia de despliegue."
    )
    for item in [
        "El frontend consume exclusivamente el API Gateway mediante una URL configurable.",
        "El gateway conserva la ruta completa /api/... y la reenvía al servicio correspondiente.",
        "Cada servicio aplica una organización por server, app, rutas, controladores y acceso a datos.",
        "Los borrados de catálogos y maestros son lógicos mediante el campo estado.",
        "La autenticación JWT existe en users-service, pero el resto de rutas aún no exige el token.",
    ]:
        add_numbered_paragraph(doc, item, bullet_num)

    add_heading(doc, "2. Alcance, contexto y motivadores", 1)
    add_heading(doc, "2.1 Alcance funcional", 2)
    add_body(
        doc,
        "El sistema administra el ciclo comercial completo: compra de mercadería, ingreso a inventario, "
        "venta, cobro, facturación, devoluciones, bajas y transformaciones. También mantiene datos maestros "
        "de productos, clientes, proveedores, sucursales, almacenes, usuarios y roles."
    )
    add_table(
        doc,
        ["Capacidad", "Resultado de negocio"],
        [
            ("Catálogo", "Clasifica productos y administra SKU, unidad, costo referencial, precio y stock mínimo."),
            ("Inventario", "Controla existencias por producto y almacén, con trazabilidad de cada movimiento."),
            ("Ventas", "Registra ventas al contado, parciales o a crédito y descuenta stock."),
            ("Compras", "Registra compras, bonificaciones, pagos o deuda y aumenta stock."),
            ("Finanzas", "Consolida ingresos, egresos, cuentas por cobrar y cuentas por pagar."),
            ("Facturación", "Asocia una factura única a una venta completada."),
            ("Operaciones", "Gestiona devoluciones, bajas y transformaciones de productos."),
            ("Seguridad", "Mantiene usuarios y roles; emite JWT durante el inicio de sesión."),
        ],
        [2250, 7110],
    )

    add_heading(doc, "2.2 Actores y sistemas externos", 2)
    for item in [
        "Administrador u operador: utiliza la interfaz web para ejecutar operaciones del negocio.",
        "MySQL/MariaDB: almacena todos los datos transaccionales y maestros.",
        "Servicios futuros: notificaciones por WhatsApp o correo y generación física de PDF, aún no integrados.",
    ]:
        add_numbered_paragraph(doc, item, bullet_num)

    add_heading(doc, "2.3 Atributos de calidad prioritarios", 2)
    add_table(
        doc,
        ["Atributo", "Mecanismo actual", "Evaluación"],
        [
            ("Consistencia", "Transacciones SQL, claves foráneas y bloqueos FOR UPDATE.", "Alta en un único esquema."),
            ("Trazabilidad", "Tabla movimientos_inventario con stock anterior, nuevo y referencia.", "Buena para existencias."),
            ("Mantenibilidad", "Separación por dominios y capas dentro de cada servicio.", "Media; existe duplicación."),
            ("Disponibilidad", "Procesos locales independientes, sin redundancia ni autorecuperación.", "Baja a media."),
            ("Seguridad", "Hash bcrypt y emisión JWT.", "Parcial; falta autorización transversal."),
            ("Escalabilidad", "Servicios separables por puerto.", "Limitada por base compartida y despliegue manual."),
        ],
        [1800, 4800, 2760],
    )

    add_heading(doc, "3. Estilo arquitectónico y principios", 1)
    add_heading(doc, "3.1 Estilo vigente", 2)
    add_body(
        doc,
        "La solución combina cuatro estilos: cliente-servidor web, SPA, API Gateway y servicios por "
        "capacidad de negocio. La comunicación de aplicación es síncrona y no existe mensajería, "
        "eventos de dominio ni procesamiento asíncrono."
    )
    add_table(
        doc,
        ["Decisión", "Implementación observada", "Consecuencia"],
        [
            ("SPA administrativa", "React y Vite en el puerto 5173.", "Interfaz única, rápida y desacoplada del HTML del backend."),
            ("API Gateway", "Express en el puerto 3000 con proxy HTTP manual.", "Punto de entrada estable y ocultamiento de puertos internos."),
            ("Servicios por dominio", "Ocho aplicaciones Express en puertos 3001 a 3008.", "Separación conceptual y posibilidad de despliegue individual."),
            ("Base compartida", "Todos los pools mysql2 apuntan a db_omnicommerce.", "Consistencia simple, pero fuerte acoplamiento de datos."),
            ("REST/JSON", "Rutas /api/{dominio}/... con GET, POST, PUT y DELETE.", "Integración simple; contratos no versionados formalmente."),
            ("Transacciones locales", "BEGIN/COMMIT/ROLLBACK dentro del mismo MySQL.", "Atomicidad de flujos que atraviesan varias áreas funcionales."),
        ],
        [2100, 3900, 3360],
    )

    add_heading(doc, "3.2 Principios aplicados", 2)
    principles = [
        "Separación por capacidad de negocio: cada servicio concentra rutas y controladores relacionados.",
        "Punto único de acceso: el frontend no llama directamente a los puertos 3001-3008.",
        "Configuración externa: puertos, credenciales y URLs de servicios se leen desde variables de entorno.",
        "Consistencia antes que autonomía: ventas, compras y operaciones modifican varias tablas en una única transacción.",
        "Trazabilidad de inventario: todo cambio de stock genera un movimiento con referencia de origen.",
        "Borrado lógico: los maestros conservan registros y filtran por estado = 1.",
    ]
    for item in principles:
        add_numbered_paragraph(doc, item, bullet_num)

    add_heading(doc, "4. Vistas arquitectónicas", 1)
    add_body(
        doc,
        "La documentación utiliza vistas equivalentes al modelo 4+1: contexto y contenedores, componentes, "
        "datos, ejecución, despliegue y escenarios críticos."
    )
    add_picture(
        doc,
        overview_path,
        alt_text="Diagrama de contenedores: usuario, frontend React, API Gateway, ocho servicios Express y base MySQL compartida.",
    )
    add_caption(doc, "Figura 1. Vista de contenedores y comunicaciones de la arquitectura actual.")

    add_heading(doc, "4.1 Responsabilidad de cada contenedor", 2)
    add_table(
        doc,
        ["Contenedor", "Tecnología", "Responsabilidad", "Interfaz"],
        [
            ("Frontend", "React 18 + Vite", "UI administrativa, formularios, tablas y dashboard.", "HTTP a Gateway"),
            ("API Gateway", "Node.js + Express", "Enrutamiento, CORS, JSON, logging y errores 502/404.", "REST /api/*"),
            ("Servicios", "Node.js + Express", "Validación, reglas de negocio, transacciones y consultas.", "REST por dominio"),
            ("Base de datos", "MySQL/MariaDB InnoDB", "Persistencia, integridad referencial, índices y atomicidad.", "SQL mediante mysql2"),
        ],
        [1650, 1800, 4110, 1800],
    )

    add_heading(doc, "4.2 Modelo interno de los microservicios", 2)
    add_body(
        doc,
        "Los ocho servicios comparten la misma estructura interna. server.js carga variables de entorno y "
        "abre el puerto; src/app.js configura middleware y monta rutas; routes/*.js define el contrato HTTP; "
        "controllers/*.js implementa reglas y SQL; src/config/db.js expone un pool mysql2/promise."
    )
    for step in [
        "server.js: inicia el proceso y selecciona el puerto.",
        "app.js: habilita CORS, JSON, Morgan, health check y manejador 404.",
        "routes: asocia método y URL con una función de controlador.",
        "controllers: valida entradas, ejecuta consultas y construye respuestas HTTP.",
        "db.js: crea un pool de conexiones con límite de 10 conexiones por servicio.",
    ]:
        add_numbered_paragraph(doc, step, decimal_num)

    add_heading(doc, "5. Catálogo de servicios", 1)
    service_rows = [
        ("catalog-service", "3001", "/api/catalog", "Categorías y productos", "10"),
        ("inventory-service", "3002", "/api/inventory", "Sucursales, almacenes, stock y movimientos", "15"),
        ("sales-service", "3003", "/api/sales", "Clientes y ventas", "8"),
        ("purchases-service", "3004", "/api/purchases", "Proveedores y compras", "8"),
        ("payments-service", "3005", "/api/payments", "Pagos, CxC, CxP y resumen", "6"),
        ("billing-service", "3006", "/api/billing", "Facturas y ventas sin factura", "5"),
        ("operations-service", "3007", "/api/operations", "Devoluciones, bajas y transformaciones", "5"),
        ("users-service", "3008", "/api/users", "Roles, usuarios y login JWT", "8"),
    ]
    add_table(
        doc,
        ["Servicio", "Puerto", "Ruta base", "Responsabilidad", "Rutas"],
        service_rows,
        [2050, 850, 1900, 3660, 900],
        center_cols={1, 4},
        font_size=9,
    )
    add_callout(
        doc,
        "Conteo",
        "El repositorio define 65 rutas de negocio en 19 archivos de rutas. A ellas se suman los health checks de los servicios y las rutas raíz/salud del gateway.",
        fill=LIGHT_BLUE,
        accent=BLUE,
    )

    add_heading(doc, "5.1 API Gateway", 2)
    add_body(
        doc,
        "El gateway versión 1.2.0 usa los módulos nativos http/https para reconstruir la URL destino con "
        "req.originalUrl. Esta implementación conserva la ruta completa, copia encabezados, recalcula "
        "Content-Length para cuerpos JSON y transmite la respuesta del servicio mediante streaming."
    )
    for item in [
        "Mapeo configurable de ocho nombres de servicio a URLs base.",
        "Límite de 10 MB para solicitudes JSON.",
        "CORS abierto y logging de solicitudes con Morgan.",
        "Respuesta 502 cuando el servicio destino no está disponible.",
        "Sin autenticación, rate limiting, timeout explícito, reintentos ni circuit breaker.",
    ]:
        add_numbered_paragraph(doc, item, bullet_num)

    add_heading(doc, "6. Vista de ejecución y transacciones", 1)
    add_heading(doc, "6.1 Flujo general de una solicitud", 2)
    for step in [
        "El usuario ejecuta una acción desde la SPA.",
        "api.js construye la URL con VITE_API_URL y envía JSON al gateway.",
        "El gateway identifica el prefijo /api/{dominio} y reenvía la ruta completa.",
        "El servicio valida parámetros y ejecuta consultas o una transacción.",
        "El resultado JSON vuelve por el mismo canal hasta el frontend.",
    ]:
        add_numbered_paragraph(doc, step, decimal_flow_num)

    add_heading(doc, "6.2 Registro de venta", 2)
    add_picture(
        doc,
        sequence_path,
        alt_text="Diagrama de secuencia del registro de una venta con frontend, gateway, sales-service y MySQL.",
    )
    add_caption(doc, "Figura 2. Secuencia de venta y actualización atómica de stock, movimientos y pagos.")
    add_body(
        doc,
        "sales-service valida usuario, sucursal, detalles, precio y stock. Después bloquea cada registro de "
        "inventario, inserta la venta y sus detalles, descuenta existencias, registra movimientos y crea un "
        "pago o una cuenta por cobrar. Todo ocurre dentro de una sola transacción."
    )

    add_heading(doc, "6.3 Registro de compra", 2)
    add_body(
        doc,
        "purchases-service aplica un patrón simétrico: calcula subtotales y bonificaciones, inserta la compra, "
        "crea o bloquea el inventario por producto/almacén, aumenta stock, registra movimientos y genera pago "
        "o cuenta por pagar. El proceso finaliza con COMMIT o se revierte completamente con ROLLBACK."
    )

    add_heading(doc, "6.4 Otras operaciones consistentes", 2)
    add_table(
        doc,
        ["Operación", "Bloqueo/validación", "Actualizaciones atómicas"],
        [
            ("Ajuste de inventario", "Bloqueo del registro producto-almacén.", "Stock y movimiento AJUSTE_ENTRADA/SALIDA."),
            ("Pago de CxC", "Bloqueo de cuenta y control de sobrepago.", "Pago, saldo y estado de venta."),
            ("Pago de CxP", "Bloqueo de cuenta y control de sobrepago.", "Pago, saldo y estado de compra."),
            ("Devolución o baja", "Validación de tipo y disponibilidad.", "Registro, stock y movimiento."),
            ("Transformación", "Bloqueo de insumos y validación de stock.", "Salida de insumos, entrada de resultados y movimientos."),
            ("Facturación", "Bloqueo de venta y unicidad de factura.", "Inserción única de factura por venta."),
        ],
        [2100, 3180, 4080],
    )

    add_heading(doc, "7. Arquitectura de datos", 1)
    add_picture(
        doc,
        data_path,
        alt_text="Mapa de nueve dominios de datos y las 26 tablas de db_omnicommerce.",
    )
    add_caption(doc, "Figura 3. Agrupación lógica de las 26 tablas del esquema compartido.")

    add_heading(doc, "7.1 Características del modelo", 2)
    for item in [
        "Motor InnoDB con claves primarias autoincrementales y claves foráneas restrictivas.",
        "Índices sobre relaciones y fechas de consulta frecuente.",
        "Restricción única de inventario por producto y almacén.",
        "Relación uno a uno entre venta y factura, venta y cuenta por cobrar, compra y cuenta por pagar.",
        "Campos de auditoría creado_en, actualizado_en, fecha y estado según la entidad.",
        "Enumeraciones para estados, condiciones de pago, unidades y tipos de movimiento.",
    ]:
        add_numbered_paragraph(doc, item, bullet_num)

    add_heading(doc, "7.2 Propiedad lógica y acceso físico", 2)
    add_table(
        doc,
        ["Dominio lógico", "Tablas principales", "Servicio que lidera"],
        [
            ("Seguridad", "roles, usuarios", "users-service"),
            ("Catálogo", "categorias, productos, promociones y asociaciones", "catalog-service; promociones aún sin API"),
            ("Inventario", "sucursales, almacenes, inventario, movimientos_inventario", "inventory-service"),
            ("Ventas", "clientes, ventas, detalles_venta", "sales-service"),
            ("Compras", "proveedores, compras, detalles_compra", "purchases-service"),
            ("Finanzas", "cuentas_por_cobrar, cuentas_por_pagar, pagos", "payments-service"),
            ("Facturación", "facturas", "billing-service"),
            ("Operaciones", "devoluciones_bajas, transformaciones, insumos, resultados", "operations-service"),
        ],
        [1800, 4620, 2940],
        font_size=9.2,
    )
    add_callout(
        doc,
        "Implicación",
        "La propiedad es lógica, no física. Cualquier servicio puede consultar o modificar tablas de otros dominios mediante el mismo usuario de base de datos. Esto simplifica transacciones, pero evita el aislamiento característico de microservicios independientes.",
        fill=GOLD_FILL,
        accent=GOLD,
    )

    add_heading(doc, "8. Seguridad", 1)
    add_heading(doc, "8.1 Controles implementados", 2)
    for item in [
        "Contraseñas almacenadas con bcrypt y factor de costo 10.",
        "Login que emite JWT con identidad, rol, correo y expiración configurable.",
        "Consultas parametrizadas mediante mysql2 para reducir inyección SQL.",
        "Separación de secretos y conexiones mediante variables de entorno.",
        "Validaciones básicas de campos obligatorios, cantidades y estados.",
    ]:
        add_numbered_paragraph(doc, item, bullet_num)

    add_heading(doc, "8.2 Brechas relevantes", 2)
    add_table(
        doc,
        ["Brecha", "Impacto", "Prioridad"],
        [
            ("JWT no validado en rutas de negocio", "Cualquier cliente con acceso al puerto puede operar sin autenticación.", "Crítica"),
            ("JWT_SECRET con valor por defecto", "Tokens predecibles si no se configura el entorno.", "Alta"),
            ("CORS abierto", "Amplía la superficie de uso desde orígenes no autorizados.", "Alta"),
            ("Sin autorización por rol", "Los roles existen, pero no restringen acciones.", "Alta"),
            ("Sin rate limiting ni bloqueo de login", "Facilita fuerza bruta y abuso de API.", "Media"),
            ("Errores internos devueltos al cliente", "Puede exponer detalles SQL o de infraestructura.", "Media"),
        ],
        [3450, 4110, 1800],
        center_cols={2},
    )

    add_heading(doc, "9. Despliegue y operación", 1)
    add_heading(doc, "9.1 Topología actual", 2)
    add_body(
        doc,
        "El despliegue de referencia es local y de un solo nodo. Los scripts .bat para Windows y .sh para "
        "macOS instalan dependencias y ejecutan diez procesos: frontend, gateway y ocho servicios. MySQL debe "
        "estar iniciado y el esquema db_omnicommerce importado previamente."
    )
    add_table(
        doc,
        ["Puerto", "Proceso", "Exposición"],
        [
            ("5173", "Frontend Vite", "Interfaz de usuario"),
            ("3000", "API Gateway", "Entrada pública de API"),
            ("3001-3008", "Ocho microservicios", "Interna en la topología recomendada"),
            ("3306 configurable", "MySQL/MariaDB", "Solo backend"),
        ],
        [1500, 3480, 4380],
        center_cols={0},
    )

    add_heading(doc, "9.2 Configuración y observabilidad", 2)
    add_table(
        doc,
        ["Área", "Estado actual", "Recomendación"],
        [
            ("Configuración", ".env.example por servicio y valores por defecto.", "Centralizar secretos fuera del repositorio."),
            ("Salud", "/health en gateway y servicios.", "Agregar verificación real de DB y dependencias."),
            ("Logs", "Morgan y archivos locales de los scripts.", "Estructurar JSON, correlación y agregación central."),
            ("Métricas", "No implementadas.", "Latencia, errores, conexiones, transacciones y stock."),
            ("Trazas", "No implementadas.", "Propagar correlation-id desde gateway."),
            ("Recuperación", "Reinicio manual.", "Supervisor de procesos, contenedores y políticas de restart."),
        ],
        [1800, 3420, 4140],
    )

    add_heading(doc, "10. Evaluación de calidad", 1)
    add_table(
        doc,
        ["Atributo", "Fortaleza", "Limitación actual"],
        [
            ("Rendimiento", "Acceso SQL directo, pools y consultas indexadas.", "Gateway sin timeout y dashboard con múltiples solicitudes paralelas."),
            ("Escalabilidad", "Servicios ejecutables por separado.", "Base compartida, sesiones de DB por servicio y ausencia de balanceo."),
            ("Disponibilidad", "Fallo de un servicio no detiene todos los procesos.", "Gateway, DB y cada servicio son puntos únicos de fallo."),
            ("Mantenibilidad", "Capas homogéneas y dominios reconocibles.", "SQL embebido, duplicación y contratos sin OpenAPI."),
            ("Testabilidad", "Controladores y rutas son separables.", "No se observaron pruebas automatizadas ni CI."),
            ("Portabilidad", "Node.js, npm y configuración por entorno.", "Scripts específicos por sistema y sin contenedores."),
            ("Auditabilidad", "Movimientos de stock y estados persistidos.", "Sin auditoría transversal de usuario, IP y cambios de maestros."),
        ],
        [1800, 3720, 3840],
        font_size=9.2,
    )

    add_heading(doc, "11. Riesgos y deuda técnica priorizada", 1)
    risk_rows = [
        ("R-01", "Rutas sin autenticación/autorización", "Crítica", "Alta", "Proteger gateway y servicios con JWT/RBAC."),
        ("R-02", "Base compartida entre dominios", "Alta", "Alta", "Definir propiedad y contratos antes de separar esquemas."),
        ("R-03", "Sin timeout/circuit breaker en gateway", "Alta", "Media", "Configurar límites, cancelación y manejo de dependencia."),
        ("R-04", "Sin pruebas automatizadas", "Alta", "Alta", "Cubrir transacciones, saldos, stock y rutas críticas."),
        ("R-05", "Procesos y DB sin redundancia", "Alta", "Media", "Contenedores, supervisor, backups y restauración probada."),
        ("R-06", "Contratos no versionados", "Media", "Alta", "OpenAPI y estrategia /api/v1."),
        ("R-07", "Sin observabilidad distribuida", "Media", "Alta", "Logs JSON, correlation-id, métricas y alertas."),
        ("R-08", "Identificadores fijos en algunos formularios", "Media", "Media", "Tomar usuario y sucursal de sesión/contexto."),
        ("R-09", "Promociones modeladas pero sin API/UI", "Baja", "Alta", "Completar módulo o retirar alcance documental."),
    ]
    add_table(
        doc,
        ["ID", "Riesgo", "Impacto", "Prob.", "Tratamiento"],
        risk_rows,
        [700, 3000, 1200, 1100, 3360],
        center_cols={0, 2, 3},
        font_size=8.8,
    )

    add_heading(doc, "12. Arquitectura objetivo y hoja de ruta", 1)
    add_body(
        doc,
        "La evolución debe priorizar seguridad y operación antes de dividir la base de datos. Separar datos "
        "sin contratos, observabilidad y pruebas aumentaría el riesgo de inconsistencias."
    )
    phases = [
        (
            "Fase 1 - Endurecimiento",
            "JWT obligatorio en gateway, RBAC, CORS por lista, secretos seguros, validación central, timeouts, OpenAPI y pruebas de integración.",
        ),
        (
            "Fase 2 - Operación reproducible",
            "Docker Compose, health checks de dependencia, supervisor, logs estructurados, correlation-id, métricas, backups y CI.",
        ),
        (
            "Fase 3 - Límites de dominio",
            "Definir propiedad exclusiva de tablas, impedir acceso SQL cruzado y reemplazarlo por APIs internas o eventos.",
        ),
        (
            "Fase 4 - Escalamiento selectivo",
            "Separar esquemas o bases solo donde exista necesidad real; introducir outbox/eventos para inventario y finanzas.",
        ),
    ]
    for idx, (title, description) in enumerate(phases, 1):
        p = doc.add_paragraph()
        p.paragraph_format.space_after = Pt(8)
        r = p.add_run(f"{idx}. {title}. ")
        set_run_font(r, color=DARK_BLUE, bold=True)
        r = p.add_run(description)
        set_run_font(r)

    add_heading(doc, "12.1 Topología objetivo recomendada", 2)
    for item in [
        "Reverse proxy/TLS delante del gateway.",
        "Gateway con autenticación, autorización, rate limiting y trazabilidad.",
        "Servicios en contenedores con red interna y puertos no expuestos.",
        "Gestión de secretos y configuración por ambiente.",
        "Base de datos con backups, usuario por servicio y privilegios mínimos.",
        "Observabilidad central y pruebas automáticas antes de despliegue.",
    ]:
        add_numbered_paragraph(doc, item, bullet_num)

    add_heading(doc, "13. Registro de decisiones arquitectónicas", 1)
    add_table(
        doc,
        ["ADR", "Decisión", "Motivo", "Consecuencia"],
        [
            ("ADR-001", "Separar backend por capacidades de negocio.", "Claridad funcional y trabajo paralelo.", "Ocho procesos y configuración repetida."),
            ("ADR-002", "Usar un API Gateway central.", "Entrada única para la SPA.", "Gateway se vuelve componente crítico."),
            ("ADR-003", "Mantener una base relacional compartida.", "Transacciones simples y consistencia fuerte.", "Acoplamiento y autonomía limitada."),
            ("ADR-004", "Comunicación REST/JSON síncrona.", "Simplicidad tecnológica.", "Dependencia temporal entre componentes."),
            ("ADR-005", "Usar bloqueos FOR UPDATE.", "Evitar sobreventa y carreras de stock/saldo.", "Contención bajo alta concurrencia."),
            ("ADR-006", "Aplicar borrado lógico.", "Conservar referencias e historial.", "Todas las consultas deben filtrar estado."),
        ],
        [1100, 2850, 2580, 2830],
        font_size=8.8,
    )

    add_heading(doc, "14. Conclusión", 1)
    add_body(
        doc,
        "OmniCommerce presenta una descomposición funcional clara y flujos transaccionales sólidos para un "
        "entorno local o académico. El uso de un gateway corregido, servicios homogéneos y trazabilidad de "
        "inventario facilita comprender y demostrar el sistema completo."
    )
    add_body(
        doc,
        "La principal decisión estructural es la base de datos compartida. Es adecuada para la etapa actual "
        "porque permite transacciones atómicas, pero debe administrarse conscientemente como un compromiso. "
        "La prioridad inmediata no es multiplicar componentes, sino completar seguridad, pruebas, contratos, "
        "observabilidad y despliegue reproducible."
    )

    add_heading(doc, "Apéndice A. Inventario resumido de API", 1)
    api_rows = [
        ("Catálogo", "/categorias", "GET lista/detalle, POST, PUT, DELETE"),
        ("Catálogo", "/productos", "GET lista/detalle, POST, PUT, DELETE"),
        ("Inventario", "/sucursales", "GET lista/detalle, POST, PUT, DELETE"),
        ("Inventario", "/almacenes", "GET lista/detalle, POST, PUT, DELETE"),
        ("Inventario", "/stock", "GET lista/detalle/movimientos, POST ajustes entrada/salida"),
        ("Ventas", "/clientes", "GET lista/detalle, POST, PUT, DELETE"),
        ("Ventas", "/ventas", "GET lista/detalle, POST"),
        ("Compras", "/proveedores", "GET lista/detalle, POST, PUT, DELETE"),
        ("Compras", "/compras", "GET lista/detalle, POST"),
        ("Pagos", "/pagos", "GET"),
        ("Pagos", "/cuentas-cobrar", "GET, POST /:id/pagar"),
        ("Pagos", "/cuentas-pagar", "GET, POST /:id/pagar"),
        ("Pagos", "/resumen", "GET"),
        ("Facturación", "/facturas", "GET lista/detalle/ventas-sin-factura, POST, DELETE"),
        ("Operaciones", "/devoluciones-bajas", "GET, POST"),
        ("Operaciones", "/transformaciones", "GET lista/detalle, POST"),
        ("Usuarios", "/roles", "GET, POST"),
        ("Usuarios", "/usuarios", "GET lista/detalle, POST, PUT, DELETE"),
        ("Usuarios", "/auth/login", "POST"),
    ]
    add_table(
        doc,
        ["Dominio", "Recurso relativo", "Operaciones"],
        api_rows,
        [1800, 2640, 4920],
        font_size=9,
    )

    add_heading(doc, "Apéndice B. Trazabilidad de fuentes", 1)
    source_rows = [
        ("Gateway", "backend/gateway/server.js"),
        ("Servicios", "backend/services/*/server.js y src/{app,routes,controllers,config}"),
        ("Frontend", "frontend/src/App.jsx y frontend/src/api.js"),
        ("Modelo de datos", "database/db_omnicommerce_v3_compatible.sql"),
        ("Despliegue", "README.md, LEEME_MAC.md y scripts iniciar/instalar/detener"),
        ("Pruebas funcionales", "CHECKLIST_PRUEBAS_EQUIPO.md y CHECKLIST_PRUEBAS_FINAL.txt"),
    ]
    add_table(doc, ["Área", "Archivos revisados"], source_rows, [2100, 7260])

    add_heading(doc, "Apéndice C. Glosario", 1)
    glossary = [
        ("API Gateway", "Punto de entrada que enruta solicitudes a servicios internos."),
        ("CxC", "Cuenta por cobrar originada por una venta a crédito o parcial."),
        ("CxP", "Cuenta por pagar originada por una compra a crédito o parcial."),
        ("SPA", "Aplicación web de una sola página ejecutada en el navegador."),
        ("Transacción ACID", "Unidad atómica de operaciones SQL con commit o rollback."),
        ("FOR UPDATE", "Bloqueo de filas para evitar modificaciones concurrentes inconsistentes."),
        ("Borrado lógico", "Desactivación de un registro mediante estado = 0 sin eliminarlo físicamente."),
        ("RBAC", "Control de acceso basado en roles."),
    ]
    add_table(doc, ["Término", "Definición"], glossary, [2100, 7260])

    configure_sections(doc)
    for idx, section in enumerate(doc.sections):
        if idx > 0:
            configure_header_footer(section)

    settings = doc.settings._element
    update_fields = settings.find(qn("w:updateFields"))
    if update_fields is None:
        update_fields = OxmlElement("w:updateFields")
        settings.append(update_fields)
    update_fields.set(qn("w:val"), "true")

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    doc.save(OUTPUT)
    print(OUTPUT)


if __name__ == "__main__":
    build_document()
