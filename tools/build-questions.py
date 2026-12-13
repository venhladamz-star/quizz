"""Bóc 60 câu từ docx -> app/data/questions.json

- Xáo 4 đáp án bằng seed cố định (đề gốc: A=20, B=34, C=6, D=0 -> phải xáo).
- Gán cấp quái: câu 1-40 -> level 1, 41-55 -> level 2, 56-60 -> level 3.
- Giữ `explain` trong file nhưng game không hiển thị (theo yêu cầu).
"""

import io
import json
import os
import random
import re

import docx

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)  # .../dau-truong-trac-nghiem
SRC = os.path.join(ROOT, "source", "60-cau-chuong8.docx")
OUT = os.path.join(ROOT, "app", "data", "questions.json")

SEED = 20261213
LETTERS = "ABCD"


def main():
    if not os.path.exists(SRC):
        raise SystemExit("khong thay file nguon: %s" % SRC)

    doc = docx.Document(SRC)
    parsed, cur = [], None
    for p in doc.paragraphs:
        t = p.text.strip()
        if not t:
            continue
        m = re.match(r"^C[âa]u\s+(\d+)\.\s*(.+)$", t)
        if m:
            cur = {"n": int(m.group(1)), "stem": m.group(2).strip(), "opts": []}
            parsed.append(cur)
            continue
        m = re.match(r"^([A-D])[\.\)]\s*(.+)$", t)
        if m and cur is not None and len(cur["opts"]) < 4:
            cur["opts"].append(m.group(2).strip())

    key = {}
    for row in doc.tables[0].rows[1:]:
        cells = [c.text.strip() for c in row.cells]
        if len(cells) < 3 or not cells[0].isdigit():
            continue
        key[int(cells[0])] = {
            "answer": cells[1].upper()[:1],
            "explain": " ".join(cells[2].split()),
        }

    if len(parsed) != 60:
        raise SystemExit("can 60 cau, boc duoc %d" % len(parsed))

    rnd = random.Random(SEED)
    out = []
    for q in parsed:
        if len(q["opts"]) != 4:
            raise SystemExit("cau %s co %d dap an" % (q["n"], len(q["opts"])))
        k = key[q["n"]]
        correct_text = q["opts"][LETTERS.index(k["answer"])]
        opts = q["opts"][:]
        rnd.shuffle(opts)
        level = 1 if q["n"] <= 40 else (2 if q["n"] <= 55 else 3)
        out.append(
            {
                "id": q["n"],
                "level": level,
                "stem": q["stem"],
                "opts": opts,
                "correct": opts.index(correct_text),  # 0..3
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

    print("questions:", len(out))
    print("correct-option distribution (0..3):", dict(sorted(dist.items())))
    print("per level:", dict(sorted(per_level.items())))
    print("bytes:", os.path.getsize(OUT))


if __name__ == "__main__":
    main()
