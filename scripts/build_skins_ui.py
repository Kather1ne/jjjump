"""Prepare the Skins window art for the game.

Input: the unpacked customization_shop_pack folder (art kit; not kept in the repo).
Writes to src/assets/skins_ui, every sprite at its size in the window's reference
px (the kit's layout.json: the 992 x 1586 window), so the window places everything
at scale 1 inside one scaled container:
  shop_frame.webp       - wooden wardrobe frame, awning, parchment, empty title plate
  dressing_stage.png    - mirror, shelf and podium behind the hamster
  skin_card_default.png, skin_card_selected.png - catalog card backs
  purchase_button.png   - the wide golden button, no text on it
  close_button.png
  meta_icon.png         - the menu icon (hanger with a cloak), 4x its 58 px size

Run: python scripts/build_skins_ui.py path/to/customization_shop_pack
"""
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = Path(sys.argv[1]) / "assets"
OUT = ROOT / "src" / "assets" / "skins_ui"
OUT.mkdir(parents=True, exist_ok=True)

CARD = (165, 165)
# source -> (output name, size in window reference px)
SPRITES = {
    "shop_frame.png": ("shop_frame.webp", (992, 1586)),
    "dressing_stage.png": ("dressing_stage.png", (373, 598)),
    "skin_card_default.png": ("skin_card_default.png", CARD),
    "skin_card_selected.png": ("skin_card_selected.png", CARD),
    "purchase_button.png": ("purchase_button.png", (660, 162)),
    "close_button.png": ("close_button.png", (126, 126)),
    "meta_customization_icon.png": ("meta_icon.png", (232, 232)),
}

for src, (name, size) in SPRITES.items():
    img = Image.open(SRC / src).convert("RGBA")
    if img.size != size:
        img = img.resize(size, Image.LANCZOS)
    path = OUT / name
    if path.suffix == ".webp":
        img.save(path, "WEBP", quality=90, method=6)
    else:
        img.save(path, optimize=True)
    print(f"{name}: {size[0]} x {size[1]}, {path.stat().st_size // 1024} KB")
