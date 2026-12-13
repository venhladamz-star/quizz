import io

edits = [
    (
        "tools/run-all.mjs",
        '    ["test-load.mjs", envN],',
        '    ["test-load.mjs", envN],\n    ["test-device.mjs", envN],',
    ),
    (
        "tools/run-remote.mjs",
        '"test-links.mjs", "test-security.mjs", "test-4g.mjs", "test-load.mjs",',
        '"test-links.mjs", "test-security.mjs", "test-4g.mjs", "test-load.mjs", "test-device.mjs",',
    ),
]

for path, old, new in edits:
    s = io.open(path, encoding="utf-8").read()
    if "test-device.mjs" in s:
        print(path, "da co")
        continue
    if old not in s:
        print(path, "KHONG THAY")
        continue
    io.open(path, "w", encoding="utf-8", newline="\n").write(s.replace(old, new, 1))
    print(path, "ok")
