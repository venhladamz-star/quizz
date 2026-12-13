import io

TAG = '<script src="js/config.js"></script>'
ADD = '<script src="js/config.js"></script>\n<script src="js/device.js"></script>'

for name in ["play.html", "board.html", "host.html"]:
    p = "app/" + name
    s = io.open(p, encoding="utf-8").read()
    if "js/device.js" in s:
        print(name, "da co")
        continue
    if TAG not in s:
        print(name, "KHONG THAY TAG")
        continue
    s = s.replace(TAG, ADD, 1)
    io.open(p, "w", encoding="utf-8", newline="\n").write(s)
    print(name, "da them device.js")
