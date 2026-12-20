"""Xuất 40 câu đầu cố định (dùng chung cho HIỆPTB, vuduchuy, hoang2f) kèm đáp án
-> 40-cau-co-dinh-hieptb.docx

Nguồn: data/questions.json (lấy 40 câu id nhỏ nhất — đúng 40 câu server phát cho 3 người chơi cố định).
Thứ tự phương án A–D giữ y như trên game.

Chạy: python -X utf8 -B tools/export-fixed.py
"""

import io
import json
import os

from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_COLOR_INDEX
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
FIXED = 40
OUT = os.path.join(ROOT, f"{FIXED}-cau-co-dinh-hieptb.docx")
LETTERS = "ABCD"


def shade_paragraph(p, hex_fill):
    """Tô nền nhạt cho cả đoạn (đè lên chữ vẫn rõ khi in)."""
    p_pr = p._p.get_or_add_pPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), hex_fill)
    p_pr.insert_element_before(
        shd,
        "w:tabs",
        "w:suppressAutoHyphens",
        "w:kinsoku",
        "w:wordWrap",
        "w:overflowPunct",
        "w:topLinePunct",
        "w:autoSpaceDE",
        "w:autoSpaceDN",
        "w:bidi",
        "w:adjustRightInd",
        "w:snapToGrid",
        "w:spacing",
        "w:ind",
        "w:contextualSpacing",
        "w:mirrorIndents",
        "w:suppressOverlap",
        "w:jc",
        "w:textDirection",
        "w:textAlignment",
        "w:textboxTightWrap",
        "w:outlineLvl",
        "w:divId",
        "w:cnfStyle",
        "w:rPr",
        "w:sectPr",
        "w:pPrChange",
    )


def shade(cell, hex_fill):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), hex_fill)
    tc_pr.append(shd)


def set_cell(
    cell, text, bold=False, color=None, size=9, align=WD_ALIGN_PARAGRAPH.CENTER
):
    cell.text = ""
    p = cell.paragraphs[0]
    p.alignment = align
    p.paragraph_format.space_before = Pt(1)
    p.paragraph_format.space_after = Pt(1)
    r = p.add_run(text)
    r.font.size = Pt(size)
    r.font.bold = bold
    if color:
        r.font.color.rgb = RGBColor.from_string(color)


def add_answer_grid(doc, start, answers, title):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(4)
    p.paragraph_format.space_after = Pt(2)
    r = p.add_run(title)
    r.font.size = Pt(10)
    r.font.bold = True

    t = doc.add_table(rows=2, cols=10)
    t.style = "Table Grid"
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    for i in range(10):
        n = start + i
        c1 = t.cell(0, i)
        set_cell(c1, f"Câu {n}", bold=True, size=8.5)
        shade(c1, "EFE7D8")
        c2 = t.cell(1, i)
        set_cell(c2, answers[n - 1], bold=True, color="1F7A4E", size=11)
        shade(c2, "E7F6EE")
    return t


def build():
    with io.open(os.path.join(ROOT, "data", "questions.json"), encoding="utf-8") as f:
        questions = json.load(f)
    fixed = sorted(questions, key=lambda q: q["id"])[:FIXED]

    doc = Document()
    sec = doc.sections[0]
    sec.page_width = Cm(21)
    sec.page_height = Cm(29.7)
    sec.top_margin = Cm(1.6)
    sec.bottom_margin = Cm(1.5)
    sec.left_margin = Cm(1.7)
    sec.right_margin = Cm(1.7)

    normal = doc.styles["Normal"]
    normal.font.name = "Arial"
    normal.font.size = Pt(10.5)
    rpr = normal.element.get_or_add_rPr()
    rfonts = rpr.find(qn("w:rFonts"))
    if rfonts is None:
        rfonts = OxmlElement("w:rFonts")
        rpr.append(rfonts)
    rfonts.set(qn("w:eastAsia"), "Arial")

    doc.core_properties.title = "40 câu đầu cố định — HIỆPTB, vuduchuy, hoang2f"
    doc.core_properties.language = "vi-VN"
    doc.core_properties.author = "Đấu trường trắc nghiệm"

    # Tiêu đề
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_after = Pt(2)
    r = p.add_run("40 CÂU ĐẦU CỐ ĐỊNH — HIỆPTB · VUDUCHUY · HOANG2F")
    r.font.size = Pt(13.5)
    r.font.bold = True
    r.font.color.rgb = RGBColor.from_string("2B2138")

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_after = Pt(2)
    r = p.add_run("Đấu trường trắc nghiệm · Chương 8 — Khí cụ điện và mạch điều khiển")
    r.font.size = Pt(10)
    r.font.color.rgb = RGBColor.from_string("555555")

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_after = Pt(10)
    r = p.add_run(
        "Dùng chung cho 3 người chơi cố định: HIỆPTB, vuduchuy, hoang2f. "
        "Cả 40 câu đều là Quái 1 (+1 điểm nếu đúng, −1 điểm nếu sai). "
        "Thứ tự phương án A–D giống hệt trên game."
    )
    r.font.size = Pt(9.5)
    r.font.italic = True
    r.font.color.rgb = RGBColor.from_string("555555")

    # Bảng đáp án nhanh
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(2)
    r = p.add_run("BẢNG ĐÁP ÁN NHANH")
    r.font.size = Pt(11)
    r.font.bold = True
    answers = [LETTERS[q["correct"]] for q in fixed]
    for start in range(1, FIXED + 1, 10):
        add_answer_grid(doc, start, answers, "")

    # Câu hỏi
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(12)
    p.paragraph_format.space_after = Pt(4)
    r = p.add_run("NỘI DUNG 40 CÂU (kèm đáp án + giải thích)")
    r.font.size = Pt(11.5)
    r.font.bold = True

    for idx, q in enumerate(fixed, start=1):
        # Đề
        pq = doc.add_paragraph()
        pq.paragraph_format.space_before = Pt(9)
        pq.paragraph_format.space_after = Pt(2)
        pq.paragraph_format.keep_with_next = True
        rn = pq.add_run(f"Câu {idx}. ")
        rn.font.bold = True
        rn.font.color.rgb = RGBColor.from_string("8A4B12")
        rs = pq.add_run(q["stem"])
        rs.font.bold = True

        # Phương án
        for i, opt in enumerate(q["opts"]):
            po = doc.add_paragraph()
            po.paragraph_format.left_indent = Cm(0.75)
            po.paragraph_format.space_before = Pt(0)
            po.paragraph_format.space_after = Pt(1)
            po.paragraph_format.keep_with_next = True
            is_right = i == q["correct"]
            letter = po.add_run(f"{LETTERS[i]}. ")
            letter.font.bold = is_right
            if is_right:
                letter.font.color.rgb = RGBColor.from_string("14532D")
            body = po.add_run(opt)
            if is_right:
                body.font.bold = True
                body.font.color.rgb = RGBColor.from_string("14532D")
                shade_paragraph(po, "E3F7EA")
                mark = po.add_run("   ✓")
                mark.font.bold = True
                mark.font.size = Pt(10)
                mark.font.color.rgb = RGBColor.from_string("1F7A4E")

        # Đáp án + giải thích
        pa = doc.add_paragraph()
        pa.paragraph_format.left_indent = Cm(0.75)
        pa.paragraph_format.space_before = Pt(1)
        pa.paragraph_format.space_after = Pt(0)
        pa.paragraph_format.keep_with_next = bool(q.get("explain"))
        la = pa.add_run("→ Đáp án: ")
        la.font.size = Pt(10)
        la.font.bold = True
        lv = pa.add_run(LETTERS[q["correct"]])
        lv.font.size = Pt(10.5)
        lv.font.bold = True
        lv.font.color.rgb = RGBColor.from_string("1F7A4E")

        if q.get("explain"):
            pe = doc.add_paragraph()
            pe.paragraph_format.left_indent = Cm(0.75)
            pe.paragraph_format.space_before = Pt(0)
            pe.paragraph_format.space_after = Pt(2)
            le = pe.add_run("Giải thích: ")
            le.font.size = Pt(9)
            le.font.bold = True
            le.font.color.rgb = RGBColor.from_string("555555")
            lb = pe.add_run(q["explain"])
            lb.font.size = Pt(9)
            lb.font.italic = True
            lb.font.color.rgb = RGBColor.from_string("444444")

    # Chân trang
    footer_p = sec.footer.paragraphs[0]
    footer_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    fr = footer_p.add_run(
        "Đấu trường trắc nghiệm — 40 câu đầu cố định của HIỆPTB, vuduchuy, hoang2f"
    )
    fr.font.size = Pt(8)
    fr.font.color.rgb = RGBColor.from_string("888888")

    # Sửa zoom để python-docx không sinh thẻ thiếu w:percent
    z = doc.settings.element.find(qn("w:zoom"))
    if z is not None and z.get(qn("w:percent")) is None:
        z.set(qn("w:percent"), "100")

    doc.save(OUT)
    print("Đã xuất:", OUT)
    print("Đáp án:", " ".join(f"{i + 1}{a}" for i, a in enumerate(answers)))


if __name__ == "__main__":
    build()
