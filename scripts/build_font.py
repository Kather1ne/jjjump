"""Slice src/assets/font/font-source.webp into game-ready font assets.

Outputs (next to the source):
  digits.png + digits.xml  - BMFont for 0-9 (score counter)
  perfect.png, good.png, bad.png, miss.png, too-late.png, ouch.png,
  jumped-over.png - popups, typeset from alphabet/ letters in the game's colours
  tap-to-jump.png - tutorial hint, in the letters' own cream
  tutor-narrow.png, tutor-evil.png - two-line tutorial hints

Run: python scripts/build_font.py
"""
from pathlib import Path
from PIL import Image

DIR = Path(__file__).resolve().parent.parent / "src" / "assets" / "font"
SCALE = 0.5   # source glyphs are ~220 px tall; 110 px is plenty for the HUD
PAD = 2

src = Image.open(DIR / "font-source.webp").convert("RGBA")
alpha = src.split()[3].load()
W, H = src.size


def runs(flags):
    out, start = [], None
    for i, f in enumerate(flags + [False]):
        if f and start is None:
            start = i
        elif not f and start is not None:
            out.append((start, i))
            start = None
    return out


def solid(x, y):
    return alpha[x, y] > 40


def tight(box):
    """Crop box to its visible pixels."""
    return src.crop(box).crop(src.crop(box).getbbox())


def scaled(img):
    w, h = img.size
    return img.resize((round(w * SCALE), round(h * SCALE)), Image.LANCZOS)


bands = runs([any(solid(x, y) for x in range(W)) for y in range(H)])
assert len(bands) == 5, bands
glyph_boxes = []
for y0, y1 in bands:
    cols = runs([any(solid(x, y) for y in range(y0, y1)) for x in range(W)])
    glyph_boxes.append([(x0, y0, x1, y1) for x0, x1 in cols])

digit_boxes = glyph_boxes[0] + glyph_boxes[1]
assert len(digit_boxes) == 10

# ── Digits: horizontal strip + BMFont XML ──
digits = [scaled(tight(b)) for b in digit_boxes]
line_h = max(g.height for g in digits)
sheet_w = sum(g.width + PAD * 2 for g in digits)
sheet = Image.new("RGBA", (sheet_w, line_h + PAD * 2))
chars, x = [], 0
for i, g in enumerate(digits):
    sheet.paste(g, (x + PAD, PAD))
    yoff = line_h - g.height  # bottom-aligned on a shared baseline
    chars.append(
        f'    <char id="{48 + i}" x="{x + PAD}" y="{PAD}" width="{g.width}" '
        f'height="{g.height}" xoffset="0" yoffset="{yoff}" xadvance="{g.width}" />'
    )
    x += g.width + PAD * 2
sheet.save(DIR / "digits.png", optimize=True)
(DIR / "digits.xml").write_text(
    f"""<?xml version="1.0"?>
<font>
  <info face="jjjamp-digits" size="{line_h}" />
  <common lineHeight="{line_h}" base="{line_h}" scaleW="{sheet.width}" scaleH="{sheet.height}" pages="1" />
  <pages>
    <page id="0" file="digits.png" />
  </pages>
  <chars count="10">
{chr(10).join(chars)}
  </chars>
</font>
""",
    encoding="utf-8",
)

print("digits", sheet.size, "line", line_h)


# ── Fail words, typeset from the alphabet ──
ALPHA = DIR / "alphabet"
BASELINE = 215          # shared baseline of the 260x270 letter canvases
OVERLAP = 14            # neighbours overlap by about one outline width
SPACE = 56
OUTLINE = (48, 15, 1)
CREAM = (252, 226, 189)
# the game's earlier text colours, softer than the source art
GOLD = (255, 215, 110)   # #ffd76e
LEAF = (155, 226, 122)   # #9be27a
ORANGE = (255, 159, 90)  # #ff9f5a
CORAL = (255, 107, 107)  # #ff6b6b


def fill_share(r, g, b):
    """0 on the dark outline, 1 on the cream fill."""
    t = (r + g + b - sum(OUTLINE)) / (sum(CREAM) - sum(OUTLINE))
    return min(1.0, max(0.0, t))


def recolor(img, color):
    """Cream fill -> color, outline kept. Also returns the fill-only layer."""
    img = img.copy()
    fill = Image.new("RGBA", img.size)
    p, f = img.load(), fill.load()
    for y in range(img.height):
        for x in range(img.width):
            r, g, b, a = p[x, y]
            if not a:
                continue
            t = fill_share(r, g, b)
            c = tuple(round(o + (k - o) * t) for o, k in zip(OUTLINE, color))
            p[x, y] = (*c, a)
            f[x, y] = (*color, round(a * min(1.0, max(0.0, (t - 0.3) / 0.4))))
    return img, fill


PUNCT_SRC = ALPHA / "punctuation" / "punctuation-source.webp"
PUNCT_ORDER = "!?"   # left to right in the source image
CAP_HEIGHT = 196     # visible height of a capital letter, outline included


def punctuation(ch):
    """A punctuation mark on the same 260x270 canvas and baseline as letters."""
    img = Image.open(PUNCT_SRC).convert("RGBA")
    p = img.load()
    for y in range(img.height):  # drop the faint white haze around the art
        for x in range(img.width):
            r, g, b, a = p[x, y]
            if a < 60 or (r + g + b > 600 and a < 200):
                p[x, y] = (0, 0, 0, 0)
    cols = runs([any(p[x, y][3] > 128 for y in range(img.height)) for x in range(img.width)])
    assert len(cols) == len(PUNCT_ORDER), cols
    x0, x1 = cols[PUNCT_ORDER.index(ch)]
    mark = img.crop((x0, 0, x1, img.height))
    mark = mark.crop(mark.getbbox())
    k = CAP_HEIGHT / mark.height
    mark = mark.resize((round(mark.width * k), CAP_HEIGHT), Image.LANCZOS)
    canvas = Image.new("RGBA", (260, 270))
    canvas.alpha_composite(mark, ((260 - mark.width) // 2, BASELINE - CAP_HEIGHT))
    return canvas


def letter(ch):
    if ch in PUNCT_ORDER:
        return punctuation(ch)
    folder = "uppercase" if ch.isupper() else "lowercase"
    return Image.open(ALPHA / folder / f"{ch}.png").convert("RGBA")


def typeset(text, color, crop=True):
    glyphs = []  # letter images cropped to their visible width
    for ch in text:
        if ch == " ":
            glyphs.append(None)
        else:
            g = letter(ch)
            box = g.getbbox()
            glyphs.append(g.crop((box[0], 0, box[2], g.height)))
    width = sum(SPACE if g is None else g.width - OVERLAP for g in glyphs) + OVERLAP
    canvas = Image.new("RGBA", (width, 270))
    fills = Image.new("RGBA", canvas.size)
    x = 0
    for g in glyphs:
        if g is None:
            x += SPACE
            continue
        colored, fill = recolor(g, color)
        canvas.alpha_composite(colored, (x, 0))
        fills.alpha_composite(fill, (x, 0))
        x += g.width - OVERLAP
    # fills on top of all outlines, so neighbours merge into one shape
    canvas.alpha_composite(fills)
    return canvas.crop(canvas.getbbox()) if crop else canvas


LINE_STEP = 236  # baseline to baseline: a capital's height plus a gap


def typeset_lines(lines):
    """Several (text, color) lines, centred one under another."""
    rows = [typeset(text, color, crop=False) for text, color in lines]
    width = max(r.width for r in rows)
    canvas = Image.new("RGBA", (width, LINE_STEP * (len(rows) - 1) + 270))
    for i, r in enumerate(rows):
        canvas.alpha_composite(r, ((width - r.width) // 2, i * LINE_STEP))
    return canvas.crop(canvas.getbbox())


for name, text, color in [
    ("perfect", "Perfect!", GOLD),
    ("good", "Good!", LEAF),
    ("bad", "Bad!", ORANGE),
    ("miss", "Miss!", CORAL),
    ("too-late", "Too late!", CORAL),
    ("ouch", "Ouch!", CORAL),
    ("jumped-over", "Jumped over!", LEAF),
    ("tap-to-jump", "Tap to jump", CREAM),
]:
    scaled(typeset(text, color)).save(DIR / f"{name}.png", optimize=True)
    print(name, Image.open(DIR / f"{name}.png").size)

for name, lines in [
    ("tutor-narrow", [("Tiny one!", GOLD), ("Land in the middle", CREAM)]),
    ("tutor-evil", [("Careful!", CORAL), ("Jump over it", CREAM)]),
]:
    scaled(typeset_lines(lines)).save(DIR / f"{name}.png", optimize=True)
    print(name, Image.open(DIR / f"{name}.png").size)
