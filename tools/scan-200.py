import json
import re

L = "ABCD"
qs = json.load(open("tools/out-200.json", encoding="utf-8"))

print("--- dap an dung la cau phu dinh (de sai khoa) ---")
for q in qs:
    keyed = q["opts"][L.index(q["answer"])]
    if re.search(r"\b(không|chưa)\b", keyed, re.I) and not re.search(
        r"\b(không|sai|ngoại trừ)\b", q["stem"], re.I
    ):
        print(" ", q["n"], "|", keyed[:80])

print("--- phuong an kieu 'tat ca / ca hai' ---")
for q in qs:
    for i, o in enumerate(q["opts"]):
        if re.search(r"^(tất cả|cả hai|cả ba|a và b)", o, re.I):
            print(" ", q["n"], L[i], "|", o[:70], "| khoa =", q["answer"])

print("--- dap an dai nhat / ngan nhat bat thuong (>=3 lan cau khac) ---")
longest = 0
shortest = 0
for q in qs:
    idx = L.index(q["answer"])
    lens = [len(o) for o in q["opts"]]
    if lens[idx] == max(lens) and max(lens) > 2.5 * (sum(lens) / 4):
        longest += 1
    if lens[idx] == min(lens) and min(lens) * 2.5 < (sum(lens) / 4):
        shortest += 1
print(
    f"  dap an dai bat thuong: {longest} cau | dap an ngan bat thuong: {shortest} cau"
)
