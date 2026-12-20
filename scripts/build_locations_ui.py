"""Prepare the Locations window art for the game.

Input: the unpacked location_selection_pack folder (art kit; not kept in the repo).
Its progress/ copies are the progress bar the game already has (src/assets/economy).
Writes to src/assets/locations, every sprite at its size in the window's reference
px (layout.json: the 1185 px wide window), which is about 3x its on-screen size,
so the window places everything at scale 1 inside one scaled container:
  window_frame.webp   - wooden house frame with the "Locations" plank
  hamster_peek.png, attention_rays.png, close_button.png
  card_village.webp, card_christmas.webp, card_coming_soon.webp
                      - whole 380 x 454 cards; the coming soon one has its title in
  card_locked_overlay.png - darkens a card's picture (not its title plate)
  lock.png, current_badge.png, dot_active.png, dot_inactive.png, paw_divider.png

Run: python scripts/build_locations_ui.py path/to/location_selection_pack
"""
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = Path(sys.argv[1])
OUT = ROOT / "src" / "assets" / "locations"
OUT.mkdir(parents=True, exist_ok=True)

CARD = (380, 454)
# source -> (output name, size in window reference px)
SPRITES = {
    "window/window_frame.png": ("window_frame.webp", (1185, 1327)),
    "window/hamster_peek.png": ("hamster_peek.png", (277, 224)),
    "window/attention_rays.png": ("attention_rays.png", (68, 82)),
    "window/close_button.png": ("close_button.png", (122, 122)),
    "cards/village.png": ("card_village.webp", CARD),
    "cards/christmas_village.png": ("card_christmas.webp", CARD),
    "cards/coming_soon.png": ("card_coming_soon.webp", CARD),
    "cards/locked_art_overlay.png": ("card_locked_overlay.png", CARD),
    "icons/lock.png": ("lock.png", (116, 138)),
    "icons/current_badge.png": ("current_badge.png", (218, 64)),
    "icons/dot_active.png": ("dot_active.png", (24, 24)),
    "icons/dot_inactive.png": ("dot_inactive.png", (24, 24)),
    "icons/paw_divider.png": ("paw_divider.png", (535, 74)),
}

for src, (name, size) in SPRITES.items():
    img = Image.open(SRC / src).convert("RGBA").resize(size, Image.LANCZOS)
    if name.endswith(".webp"):
        img.save(OUT / name, quality=92, method=6)
    else:
        img.save(OUT / name, optimize=True)
    print(name, img.size, (OUT / name).stat().st_size // 1024, "KB")
