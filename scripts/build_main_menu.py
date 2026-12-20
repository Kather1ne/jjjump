"""Prepare the main menu art (meadow layout) for the game.

Input: the unpacked main_menu_meadow_pack folder (art kit; not kept in the repo).
Its hud/ copies (lives, coins, progress bar) are already in the game and unused here.
Writes to src/assets/menu:
  background.webp   - 894 x 1760 meadow, village and hill, no interface
  logo.png, hamster.png, hamster_shadow.png, attention_rays.png, start_button.png,
  stat_badge_short.png, stat_badge_long.png
                    - each resized to its size in the kit's layout.json (reference
                      894 x 1760 px, about twice the on-screen size); the stat
                      badges take the layout's explicit heights

Run: python scripts/build_main_menu.py path/to/main_menu_meadow_pack
"""
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = Path(sys.argv[1])
OUT = ROOT / "src" / "assets" / "menu"
OUT.mkdir(parents=True, exist_ok=True)

# sprite -> (layout width, layout height or None to keep the aspect ratio)
SPRITES = {
    "logo": (642, None),
    "hamster": (150, None),
    "hamster_shadow": (140, None),
    "attention_rays": (77, None),
    "start_button": (620, None),
    "stat_badge_short": (276, 76),
    "stat_badge_long": (350, 76),
}

Image.open(SRC / "background.png").convert("RGB").save(OUT / "background.webp", quality=90, method=6)
print("background.webp")

for name, (width, height) in SPRITES.items():
    img = Image.open(SRC / "ui" / f"{name}.png").convert("RGBA")
    if height is None:
        height = round(img.height * width / img.width)
    img = img.resize((width, height), Image.LANCZOS)
    img.save(OUT / f"{name}.png", optimize=True)
    print(f"{name}.png", img.size)
