"""Bóc 200 câu từ docx v3 và KIỂM TRA ĐÁP ÁN (không ghi vào app vội).

Kiểm tra tự động:
  1. đủ 200 câu, đánh số liền mạch
  2. mỗi câu đúng 4 phương án A-D
  3. đáp án trích từ bảng chính (Câu | Đáp án | Mức độ | Giải thích)
  4. đối chiếu với BẢNG ĐÁP ÁN RÚT GỌN (bảng 20x10) — hai nguồn độc lập trong cùng file
  5. trùng đề, trùng phương án trong cùng câu
  6. phân bố đáp án A/B/C/D
"""

import io
import json
import os
import re
import sys
from collections import Counter

import docx

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SRC = os.path.join(ROOT, "source", "200-cau-chuong8-v3.docx")
OUT = os.path.join(ROOT, "tools", "out-200.json")

LETTERS = "ABCD"


def norm(text):
    return re.sub(r"\s+", " ", text).strip()


def parse_questions(doc):
    """Trả về list {n, stem, opts[4]}."""
    blocks = []
    cur = None
    for p in doc.paragraphs:
        t = p.text.strip()
        if not t:
            continue
        m = re.match(r"^C[âa]u\s+(\d+)\.\s*(.+)$", t)
        if m:
            cur = {"n": int(m.group(1)), "stem": m.group(2).strip(), "raw": []}
            blocks.append(cur)
            continue
        if cur is not None:
            # dòng tiêu đề phần / hết phần thì dừng
            if re.match(r"^(PHẦN|BẢNG|HƯỚNG DẪN|MỤC)", t, re.I):
                cur = None
                continue
            if re.match(r"^[A-D]\.", t):
                cur["raw"].append(t)

    questions = []
    for b in blocks:
        # mỗi dòng có thể chứa 2 phương án ngăn bằng tab hoặc >=2 dấu cách
        opts = []
        for line in b["raw"]:
            parts = re.split(r"\t+|\s{2,}(?=[A-D]\.)", line)
            for part in parts:
                part = part.strip()
                m = re.match(r"^([A-D])\.\s*(.+)$", part, re.S)
                if m:
                    opts.append((m.group(1), norm(m.group(2))))
        # sắp theo A,B,C,D
        by_letter = {}
        for letter, text in opts:
            by_letter.setdefault(letter, text)
        ordered = [by_letter.get(l) for l in LETTERS]
        questions.append({"n": b["n"], "stem": norm(b["stem"]), "opts": ordered})

    return questions


def parse_main_key(doc):
    """Bảng chính: Câu | Đáp án | Mức độ | Giải thích."""
    table = doc.tables[-1]
    key = {}
    for row in table.rows[1:]:
        cells = [c.text.strip() for c in row.cells]
        if len(cells) < 3 or not cells[0].isdigit():
            continue
        key[int(cells[0])] = {
            "answer": cells[1].upper()[:1],
            "level": cells[2],
            "explain": norm(cells[3]) if len(cells) > 3 else "",
        }
    return key


def parse_compact_key(doc):
    """Bảng rút gọn 20x10 dạng '1. A'."""
    grid = {}
    for table in doc.tables:
        for row in table.rows:
            for cell in row.cells:
                for m in re.finditer(r"(\d{1,3})\s*\.\s*([A-D])\b", cell.text):
                    n = int(m.group(1))
                    if 1 <= n <= 300:
                        grid.setdefault(n, m.group(2))
    return grid


def main():
    doc = docx.Document(SRC)
    qs = parse_questions(doc)
    main_key = parse_main_key(doc)
    grid_key = parse_compact_key(doc)

    print(f"câu bóc được        : {len(qs)}")
    print(f"bảng đáp án chính   : {len(main_key)}")
    print(f"bảng đáp án rút gọn : {len(grid_key)}")

    problems = []

    numbers = [q["n"] for q in qs]
    if numbers != list(range(1, len(qs) + 1)):
        missing = sorted(set(range(1, len(qs) + 1)) - set(numbers))
        problems.append(f"đánh số không liền mạch, thiếu {missing[:10]}")

    for q in qs:
        if any(o is None for o in q["opts"]):
            problems.append(
                f"câu {q['n']}: thiếu phương án ({sum(o is not None for o in q['opts'])}/4)"
            )
        elif len(set(q["opts"])) < 4:
            problems.append(f"câu {q['n']}: có phương án trùng nhau")
        if q["n"] not in main_key:
            problems.append(f"câu {q['n']}: không có trong bảng đáp án")

    # đối chiếu 2 nguồn đáp án trong cùng file
    disagree = []
    for n, k in main_key.items():
        if n in grid_key and grid_key[n] != k["answer"]:
            disagree.append((n, k["answer"], grid_key[n]))
    if disagree:
        problems.append(
            f"HAI BẢNG ĐÁP ÁN LỆCH NHAU ở {len(disagree)} câu: {disagree[:12]}"
        )

    stems = Counter(q["stem"] for q in qs)
    dup = [s for s, c in stems.items() if c > 1]
    if dup:
        problems.append(f"{len(dup)} đề bài trùng nhau: {[d[:60] for d in dup[:5]]}")

    dist = Counter(main_key[n]["answer"] for n in main_key)
    levels = Counter(main_key[n]["level"] for n in main_key)

    print(f"phân bố đáp án      : {dict(sorted(dist.items()))}")
    print(f"phân bố mức độ      : {dict(levels)}")
    print(f"bảng lệch nhau       : {len(disagree)}")

    if problems:
        print("\nVẤN ĐỀ:")
        for p in problems:
            print("  -", p)
    else:
        print("\nKhông thấy vấn đề cấu trúc.")

    # ghi bản nháp để soi nội dung
    draft = []
    for q in qs:
        k = main_key.get(q["n"], {})
        draft.append(
            {
                "n": q["n"],
                "stem": q["stem"],
                "opts": q["opts"],
                "answer": k.get("answer"),
                "level": k.get("level"),
                "explain": k.get("explain"),
                "grid": grid_key.get(q["n"]),
            }
        )
    with io.open(OUT, "w", encoding="utf-8") as fh:
        json.dump(draft, fh, ensure_ascii=False, indent=1)
    print(f"\nnháp: {OUT}")

    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
