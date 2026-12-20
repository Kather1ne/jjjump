"""Prepare the "Out of lives" window art for the game.

The window reuses the game over popup (src/assets/ui/gameover_popup.png): same
frame, roof and sad hamster, same colours. Its "Game Over" title and paw divider
are painted out, and the art kit's own lettering is laid on it instead: the title
"Out of Lives!" in the popup's title cream, "Next life in" and "1 life every 10 min"
in their own colours. The divider goes back lower down, under the timer.

Inputs: the unpacked out_of_lives_pack folder (the art kit; not kept in the repo)
and the game over popup. Writes to src/assets/out_of_lives:
  window.png             - 392 x 543, like the game over popup (drawn 1:1)
  button_ok.png          - OK button, 740 px wide in kit px, halved
  counter_zero.png       - heart + "0/10", halved
  clock_face.png, clock_hand.png - 480 px canvases shrunk to 120 px (shared pivot at the centre)
  timer_0..9.png, timer_colon.png - burgundy timer glyphs, 100 px tall cells,
                           trimmed at the sides only so all share one baseline

Run: python scripts/build_out_of_lives.py path/to/out_of_lives_pack
"""
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = Path(sys.argv[1])
OUT = ROOT / "src" / "assets" / "out_of_lives"
POPUP = ROOT / "src" / "assets" / "ui" / "gameover_popup.png"
HALF = 0.5
KIT_SCALE = 0.3775  # kit window px -> popup px (1029 px wide frame -> 392)

# popup px
TITLE_BOX = (66, 138, 328, 192)  # "Game Over" lettering, inside the plank, clear of the rivets
TITLE_CENTER = (196, 163)
DIVIDER_BOX = (100, 274, 292, 318)  # paw + lines
DIVIDER_Y = 383  # its new centre, under the timer
NEXT_Y = 268  # centre of "Next life in"
EVERY_Y = 351  # centre of "1 life every 10 min"

# kit window px
KIT_TITLE = (190, 368, 862, 482)
KIT_NEXT = (330, 700, 730, 772)
KIT_EVERY = (300, 932, 752, 998)


def lum(p):
    return (p[0] * 299 + p[1] * 587 + p[2] * 114) / 1000


def resized(img, scale):
    w, h = img.size
    return img.resize((max(1, round(w * scale)), max(1, round(h * scale))), Image.LANCZOS)


def load(name):
    return Image.open(SRC / name).convert("RGBA")


def paint_out(img, box, is_mark, grow=2):
    """Fills marked pixels in box row by row from the nearest clean pixels left and
    right of them: the wood grain and the parchment both run along the rows."""
    px = img.load()
    x0, y0, x1, y1 = box
    marked = {(x, y) for y in range(y0, y1) for x in range(x0, x1) if is_mark(px[x, y])}
    for _ in range(grow):
        marked |= {(x + dx, y + dy) for x, y in marked for dx in (-1, 0, 1) for dy in (-1, 0, 1)
                   if x0 <= x + dx < x1 and y0 <= y + dy < y1}
    for y in range(y0, y1):
        x = x0
        while x < x1:
            if (x, y) not in marked:
                x += 1
                continue
            start = x
            while x < x1 and (x, y) in marked:
                x += 1
            left = px[start - 1, y]
            right = px[x, y] if x < img.width else left
            n = x - start + 1
            for i in range(start, x):
                t = (i - start + 1) / n
                px[i, y] = tuple(round(left[c] * (1 - t) + right[c] * t) for c in range(4))
    return marked


def lettering(region, color, alpha_of):
    """Lettering lifted off its background: alpha from how far each pixel is from
    the background, one flat colour."""
    out = Image.new("RGBA", region.size)
    src, dst = region.load(), out.load()
    for y in range(region.height):
        for x in range(region.width):
            a = max(0.0, min(1.0, alpha_of(src[x, y])))
            dst[x, y] = (*color, round(255 * a))
    return out


def paste_centered(base, img, cx, cy):
    base.alpha_composite(img, (round(cx - img.width / 2), round(cy - img.height / 2)))


popup = Image.open(POPUP).convert("RGBA")
pp = popup.load()
kit = load("window.png")

# title cream, averaged from the "Game Over" letters before they go
title_px = [pp[x, y] for y in range(TITLE_BOX[1], TITLE_BOX[3]) for x in range(TITLE_BOX[0], TITLE_BOX[2])
            if lum(pp[x, y]) > 200]
cream = tuple(round(sum(p[c] for p in title_px) / len(title_px)) for c in range(3))

divider = popup.crop(DIVIDER_BOX)
parchment = pp[196, 250]
paint_out(popup, TITLE_BOX, lambda p: lum(p) > 150)
paint_out(popup, DIVIDER_BOX, lambda p: sum(abs(p[c] - parchment[c]) for c in range(3)) > 8, grow=3)
paste_centered(popup, divider, 196, DIVIDER_Y)

title = lettering(resized(kit.crop(KIT_TITLE), KIT_SCALE), cream, lambda p: (lum(p) - 110) / 100)
paste_centered(popup, title, *TITLE_CENTER)

for box, y in ((KIT_NEXT, NEXT_Y), (KIT_EVERY, EVERY_Y)):
    region = kit.crop(box)
    dark = [p for p in region.get_flattened_data() if lum(p) < 110]
    ink = tuple(round(sum(p[c] for p in dark) / len(dark)) for c in range(3))
    bg = lum(kit.getpixel((523, 700)))
    text = lettering(region, ink, lambda p, bg=bg, ink_l=lum(ink): (bg - lum(p)) / (bg - ink_l))
    paste_centered(popup, resized(text, KIT_SCALE), 196, y)

popup.save(OUT / "window.png")

button = load("button_ok.png")
resized(button, 740 / button.width * HALF).save(OUT / "button_ok.png")

resized(load("life_counter/counter_zero.png"), HALF).save(OUT / "counter_zero.png")

for name in ("face", "long_hand"):
    out = "clock_hand" if name == "long_hand" else "clock_face"
    resized(load(f"clock/{name}.png"), 0.25).save(OUT / f"{out}.png")

for name in [str(d) for d in range(10)] + ["colon"]:
    img = load(f"timer_digits/{name}.png")
    left, _, right, _ = img.getbbox()
    img = img.crop((left, 0, right, img.height))
    resized(img, 100 / img.height).save(OUT / f"timer_{name}.png")

print("title cream", cream)
