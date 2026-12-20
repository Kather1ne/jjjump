import { smoothTextures } from './artLayout.js';

// Coins and location progress art (src/assets/economy, built by
// scripts/build_economy_ui.py), loaded once as eco_<file name>.
const FILES = import.meta.glob('../assets/economy/*.png', { eager: true, import: 'default' });
export const ECONOMY_TEXTURES = Object.fromEntries(
  Object.entries(FILES).map(([path, url]) => [`eco_${path.match(/([\w]+)\.png$/)[1]}`, url]),
);

export function preloadEconomyArt(scene) {
  Object.entries(ECONOMY_TEXTURES).forEach(([key, url]) => scene.load.image(key, url));
}

export function smoothEconomyArt(scene) {
  smoothTextures(scene, Object.keys(ECONOMY_TEXTURES));
}

const GLYPH_H = 64; // texture px of a digit; the slash shares their scale
const GLYPH_GAP = 4; // texture px between glyphs (they are trimmed to their pixels)

// Digits (and '/') as images in a row, `height` px tall digits, vertically centred
// on y 0 and starting at x 0. Returns { width, items }.
export function glyphRow(scene, text, height) {
  const scale = height / GLYPH_H;
  const items = [];
  let x = 0;
  [...text].forEach((ch, i) => {
    if (i > 0) x += GLYPH_GAP * scale;
    const glyph = scene.add.image(x, 0, ch === '/' ? 'eco_slash' : `eco_digit_${ch}`)
      .setOrigin(0, 0.5)
      .setScale(scale);
    items.push(glyph);
    x += glyph.width * scale;
  });
  return { width: x, items };
}

const PANEL_CAP_L = 24; // texture px of the wooden counter's ends, kept unstretched
const PANEL_CAP_R = 34; // (the right one carries the rivet)

// The wooden counter stretched to `width` × `height` px, its left edge at x and
// centred on y 0. Returns its images (left cap, middle, right cap).
export function woodPanel(scene, x, width, height) {
  const panel = scene.textures.get('eco_wood_panel');
  if (!panel.has('cap_l')) {
    const { width: w, height: h } = panel.get();
    panel.add('cap_l', 0, 0, 0, PANEL_CAP_L, h);
    panel.add('mid', 0, PANEL_CAP_L, 0, w - PANEL_CAP_L - PANEL_CAP_R, h);
    panel.add('cap_r', 0, w - PANEL_CAP_R, 0, PANEL_CAP_R, h);
  }
  const scale = height / panel.get().height;
  const capL = PANEL_CAP_L * scale;
  const capR = PANEL_CAP_R * scale;
  // the middle goes first and runs 1 px under each end, so no seam shows
  return [
    scene.add.image(x + capL - 1, 0, 'eco_wood_panel', 'mid').setOrigin(0, 0.5)
      .setScale((width - capL - capR + 2) / panel.get('mid').width, scale),
    scene.add.image(x, 0, 'eco_wood_panel', 'cap_l').setOrigin(0, 0.5).setScale(scale),
    scene.add.image(x + width, 0, 'eco_wood_panel', 'cap_r').setOrigin(1, 0.5).setScale(scale),
  ];
}

// Inner right end of a counter of this height: where its rivet cap starts.
export function woodPanelCapR(height) {
  return (PANEL_CAP_R * height) / 80;
}
