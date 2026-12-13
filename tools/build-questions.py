"""Bóc ngân hàng câu hỏi từ docx -> data/questions.json

Nguồn: source/200-cau-chuong8-v3.docx (200 câu, có bảng đáp án + giải thích).

Xử lý:
  - Xáo 4 phương án bằng seed cố định (đề gốc: 160/200 câu đáp án là A).
  - Gán cấp quái THEO CỘT "Mức độ" của chính tài liệu:
        Cơ bản, Dễ        -> level 1 (Quái 1, +1 điểm)
        Khá, Khá (TB)     -> level 2 (Quái 2, +2 điểm)
        Khó               -> level 3 (Trùm,   +3 điểm)
  - Bỏ câu đã phát hiện sai đáp án (xem SKIP bên dưới).

Chạy: python -X utf8 -B tools/build-questions.py
"""

import io
import json
import os
import random
import re
import sys

import docx

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SRC = os.path.join(ROOT, "source", "200-cau-chuong8-v3.docx")
OUT = os.path.join(ROOT, "data", "questions.json")

SEED = 20261213
LETTERS = "ABCD"

# Câu bị loại vì đáp án không đúng vật lý.
# Q187: hỏi điện áp tại điểm 10 khi dây 8-10 đứt; đáp án ghi 0 V, nhưng đo bằng
# vôn-kế (trở kháng rất lớn) qua cuộn dây CD thì phải xấp xỉ 220 V. Chính phần
# giải thích của câu 188 trong cùng tài liệu dùng lý lẽ ngược lại (đo qua cuộn
# dây vẫn thấy đủ áp), nên hai câu mâu thuẫn nhau.
SKIP = {187}

LEVEL_BY_DIFFICULTY = {
    "Cơ bản": 1,
    "Dễ": 1,
    "Khá (Trung bình)": 2,
    "Khá": 2,
    "Khó": 3,
}


def norm(t):
    return re.sub(r"\s+", " ", t).strip()


def parse_questions(doc):
    blocks, cur = [], None
    for p in doc.paragraphs:
        t = p.text.strip()
        if not t:
            continue
        m = re.match(r"^C[âa]u\s+(\d+)\.\s*(.+)$", t)
        if m:
            cur = {"n": int(m.group(1)), "stem": m.group(2).strip(), "raw": []}
            blocks.append(cur)
            continue
        if cur is None:
            continue
        if re.match(r"^(PHẦN|BẢNG|HƯỚNG DẪN|MỤC)", t, re.I):
            cur = None
            continue
        if re.match(r"^[A-D]\.", t):
            cur["raw"].append(t)

    out = []
    for b in blocks:
        found = {}
        for line in b["raw"]:
            for part in re.split(r"\t+|\s{2,}(?=[A-D]\.)", line):
                m = re.match(r"^([A-D])\.\s*(.+)$", part.strip(), re.S)
                if m:
                    found.setdefault(m.group(1), norm(m.group(2)))
        out.append(
            {
                "n": b["n"],
                "stem": norm(b["stem"]),
                "opts": [found.get(l) for l in LETTERS],
            }
        )
    return out


def parse_key(doc):
    table = doc.tables[-1]
    key = {}
    for row in table.rows[1:]:
        c = [x.text.strip() for x in row.cells]
        if len(c) < 3 or not c[0].isdigit():
            continue
        key[int(c[0])] = {
            "answer": c[1].upper()[:1],
            "level": c[2],
            "explain": norm(c[3]) if len(c) > 3 else "",
        }
    return key


def main():
    if not os.path.exists(SRC):
        sys.exit("khong thay file nguon: %s" % SRC)

    doc = docx.Document(SRC)
    qs = parse_questions(doc)
    key = parse_key(doc)

    rnd = random.Random(SEED)
    out = []
    for q in qs:
        if q["n"] in SKIP:
            continue
        if any(o is None for o in q["opts"]):
            sys.exit("cau %d thieu phuong an" % q["n"])
        k = key[q["n"]]
        correct_text = q["opts"][LETTERS.index(k["answer"])]
        opts = q["opts"][:]
        rnd.shuffle(opts)
        level = LEVEL_BY_DIFFICULTY.get(k["level"])
        if level is None:
            sys.exit("cau %d co muc do la: %r" % (q["n"], k["level"]))
        out.append(
            {
                "id": q["n"],
                "level": level,
                "stem": q["stem"],
                "opts": opts,
                "correct": opts.index(correct_text),
                "explain": k["explain"],
            }
        )

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with io.open(OUT, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)

    dist = {}
    for q in out:
        dist[q["correct"]] = dist.get(q["correct"], 0) + 1
    per_level = {}
    for q in out:
        per_level[q["level"]] = per_level.get(q["level"], 0) + 1

    print("nguon:", len(qs), "| bo qua:", sorted(SKIP), "| ghi ra:", len(out))
    print("phan bo dap an (0..3):", dict(sorted(dist.items())))
    print("theo cap quai:", dict(sorted(per_level.items())))
    print("bytes:", os.path.getsize(OUT))


if __name__ == "__main__":
    main()
