import os
import shutil

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TD = os.path.join(ROOT, "research", "assets", "tiny-dungeon", "Tiles")
TB = os.path.join(ROOT, "research", "assets", "tiny-battle", "Tiles")
OUT = os.path.join(ROOT, "app", "assets", "sprites")

COPY = [
    (TD, "tile_0088.png", "hero-4.png"),
    (TD, "tile_0098.png", "hero-1.png"),
    (TD, "tile_0099.png", "hero-2.png"),
    (TD, "tile_0112.png", "hero-3.png"),
    (TD, "tile_0108.png", "mob-slime.png"),
    (TD, "tile_0120.png", "mob-imp.png"),
    (TD, "tile_0122.png", "mob-spider.png"),
    (TD, "tile_0121.png", "mob-ghost.png"),
    (TD, "tile_0110.png", "mob-crab.png"),
    (TD, "tile_0123.png", "mob-crab2.png"),
    (TD, "tile_0104.png", "sword.png"),
    (TD, "tile_0115.png", "potion.png"),
    (TB, "tile_0196.png", "heart.png"),
    (TD, "tile_0014.png", "wall-top.png"),
    (TD, "tile_0026.png", "wall-bottom.png"),
]
for i in range(48, 54):
    COPY.append((TD, "tile_%04d.png" % i, "floor-%d.png" % (i - 47)))

os.makedirs(OUT, exist_ok=True)
missing = []
for src_dir, src, dst in COPY:
    p = os.path.join(src_dir, src)
    if not os.path.exists(p):
        missing.append(src)
        continue
    shutil.copy2(p, os.path.join(OUT, dst))

print("copied:", len(COPY) - len(missing), "missing:", missing)
total = sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT))
print("sprites:", len(os.listdir(OUT)), "files,", total, "bytes")
