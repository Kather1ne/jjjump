"""Prepare the coins and location progress art for the game.

Inputs: the unpacked coin_paw_pack and location_progress_pack folders (art kits;
not kept in the repo). Writes to src/assets/economy, everything shrunk to about
twice its on-screen size (the game is 400 px wide):
  coin.png                     - golden paw coin, 80 px tall
  wood_panel.png               - blank wooden counter for the coins badge, 80 px tall
  reward_1.png, reward_2.png   - "+1"/"+2" with the coin, floating over a landed platform
  plus_1.png                   - "+1" without the coin (the buy-a-life button)
  digit_0..9.png, slash.png    - balance and progress glyphs, trimmed to their visible
                                 pixels at one shared scale (so all keep their sizes)
  bar_wide_frame.png, bar_wide_fill.png, bar_wide_finished.png       - menu bar
  bar_compact_frame.png, bar_compact_fill.png, bar_compact_finished.png - game over bar
    (frame, fill and finished share one canvas: the fill is fill_aligned.png)

Run: python scripts/build_economy_ui.py path/to/coin_paw_pack path/to/location_progress_pack
"""
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
COIN = Path(sys.argv[1])
PROGRESS = Path(sys.argv[2])
OUT = ROOT / "src" / "assets" / "economy"
OUT.mkdir(parents=True, exist_ok=True)

BAR_SCALE = 0.6  # wide 1200 px -> 720 (360 on screen); compact 900 -> 540 (260)
GLYPH_SCALE = 64 / 224  # digit glyphs are 224 px tall -> 64


def load(path):
    return Image.open(path).convert("RGBA")


def resized(img, scale):
    w, h = img.size
    return img.resize((max(1, round(w * scale)), max(1, round(h * scale))), Image.LANCZOS)


def trimmed(img):
    return img.crop(img.split()[3].point(lambda a: 255 if a > 8 else 0).getbbox())


def save(img, name):
    img.save(OUT / name, optimize=True)
    print(name, img.size)


coin = trimmed(load(COIN / "coin.png"))
save(resized(coin, 80 / coin.height), "coin.png")
panel = trimmed(load(COIN / "wood_panel.png"))
save(resized(panel, 80 / panel.height), "wood_panel.png")
for n in (1, 2):
    img = trimmed(load(COIN / "rewards" / f"reward_{n}_coin.png"))
    save(resized(img, 0.2), f"reward_{n}.png")
save(resized(trimmed(load(COIN / "rewards" / "plus_1.png")), 0.2), "plus_1.png")

# both packs carry the same digits; the progress pack also has the slash
for d in range(10):
    save(resized(trimmed(load(PROGRESS / "digits" / f"{d}.png")), GLYPH_SCALE), f"digit_{d}.png")
save(resized(trimmed(load(PROGRESS / "common" / "slash.png")), GLYPH_SCALE), "slash.png")

for size in ("wide", "compact"):
    for src, dst in (("frame", "frame"), ("fill_aligned", "fill"), ("finished_state", "finished")):
        save(resized(load(PROGRESS / size / f"{src}.png"), BAR_SCALE), f"bar_{size}_{dst}.png")
