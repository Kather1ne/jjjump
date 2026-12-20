"""Slice src/assets/lives/lives-source.webp into the lives badge sprites.

Outputs (next to the source), each trimmed to its visible pixels and halved:
  plank.png, heart.png, heart_empty.png, heart_gold.png,
  sparkles.png, clock.png, infinity.png, slash.png, colon.png

Run: python scripts/build_lives_ui.py
"""
from pathlib import Path
from PIL import Image

DIR = Path(__file__).resolve().parent.parent / "src" / "assets" / "lives"
SCALE = 0.5

# rough regions in the 1536 x 1024 source; each is trimmed to its alpha bounds
BOXES = {
    "plank": (270, 25, 1260, 320),
    "heart": (115, 345, 505, 695),
    "heart_empty": (570, 345, 965, 695),
    "heart_gold": (1020, 340, 1425, 700),
    "sparkles": (160, 740, 355, 960),
    "clock": (405, 750, 630, 975),
    "infinity": (660, 760, 1010, 965),
    "slash": (1035, 740, 1215, 980),
    "colon": (1260, 760, 1390, 965),
}

src = Image.open(DIR / "lives-source.webp").convert("RGBA")

for name, box in BOXES.items():
    img = src.crop(box)
    mask = img.split()[3].point(lambda a: 255 if a > 40 else 0)
    img = img.crop(mask.getbbox())
    w, h = img.size
    img = img.resize((round(w * SCALE), round(h * SCALE)), Image.LANCZOS)
    img.save(DIR / f"{name}.png")
    print(name, img.size)
