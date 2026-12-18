J-j-jump! — Magic bitmap font
All PNG files have transparent RGBA backgrounds.

uppercase/ : A-Z, 26 PNG files.
lowercase/ : a-z, 26 PNG files.
Each letter uses a 260 × 270 px canvas, with common approximate baseline y=215.
Descenders extend below that baseline.
For proportional text spacing, use the visible alpha bounds and adjust advance/kerning in your game engine.

uppercase_atlas.png / lowercase_atlas.png:
1560 × 1350 px, 6 columns × 5 rows.
Cell size: 260 × 270 px. Row-major order A-Z / a-z.
Index i = 0–25, x = (i mod 6)*260, y = floor(i/6)*270.
Final 4 cells are empty.

digits/ : 0–9, 240 × 240 px.
digits_atlas.png : 1200 × 480 px, 5 columns × 2 rows.
ratings/ : perfect.png, good.png, bad.png (original colored labels).

Bitmap sprite artwork, not a TTF/OTF font. No automatic kerning.
