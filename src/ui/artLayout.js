import { WIDTH, HEIGHT } from '../config.js';

// Fits a full-screen painted screen (menu, loading) to the game's 400 × HEIGHT view.
// The art comes as one big picture; its designed 477 × 839 window sits at `crop`
// inside it. One uniform scale fills the screen height with that window, but never
// so much that the part that must stay whole (`safe`, x range in picture px) gets
// cut at the sides; any picture beyond the window fills extra height on tall phones.
// With anchor 'top' the picture's top stays at the screen's top and a short screen
// loses its bottom instead.
// Returns a mapper from picture px to game px, used for every layer and text.
export function fitArt({ width, height, crop, safe = null, anchor = 'center' }) {
  let scale = Math.max(WIDTH / width, HEIGHT / crop.height);
  if (safe) scale = Math.min(scale, WIDTH / (safe[1] - safe[0]));
  const x0 = WIDTH / 2 - (width / 2) * scale;
  // window centred on screen, then nudged so the picture still covers the screen
  let y0 = anchor === 'top' ? -crop.y * scale : HEIGHT / 2 - (crop.y + crop.height / 2) * scale;
  y0 = Math.min(0, Math.max(HEIGHT - height * scale, y0));

  return {
    scale,
    x: (px) => x0 + px * scale,
    y: (py) => y0 + py * scale,
    // places an image by its top-left corner in picture px
    place(image, px, py) {
      return image.setOrigin(0).setPosition(x0 + px * scale, y0 + py * scale).setScale(scale);
    },
  };
}

// The painted art is downscaled, so it is filtered smoothly rather than as pixel art.
export function smoothTextures(scene, keys) {
  keys.forEach((key) => scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.LINEAR));
}
