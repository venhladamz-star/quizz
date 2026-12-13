"""Sửa mojibake do Windows PowerShell đọc UTF-8 bằng bảng mã ANSI.

Nguyên lý: chữ đã bị "dịch hai lần" — bytes UTF-8 gốc bị hiểu là cp1252 rồi ghi lại
thành UTF-8. Đảo ngược: encode chuỗi hiện tại về cp1252 để lấy lại bytes gốc,
rồi decode các bytes đó bằng UTF-8.
"""

import io
import sys

FILES = [
    "app/index.html",
    "app/js/join.js",
    "tools/test-device.mjs",
    "tools/test-ui.mjs",
]

BAD = ("Ã", "Â", "Æ", "áº", "á»", "Ä‘")


def repair(path):
    raw = io.open(path, "rb").read()
    text = raw.decode("utf-8-sig")
    for enc in ("cp1252", "latin-1"):
        try:
            fixed = text.encode(enc).decode("utf-8")
        except (UnicodeEncodeError, UnicodeDecodeError):
            continue
        if fixed != text:
            io.open(path, "w", encoding="utf-8", newline="\n").write(fixed)
            return enc
    return None


for p in FILES:
    used = repair(p)
    text = io.open(p, encoding="utf-8").read()
    leftover = [b for b in BAD if b in text]
    print(f"{p:28} sua bang {used or '-':8} con mojibake: {leftover or 'khong'}")
