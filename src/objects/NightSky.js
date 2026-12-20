import Phaser from 'phaser';
import mintWaveUrl from '../assets/background/christmas/aurora/mint_wave.webp';
import violetWispUrl from '../assets/background/christmas/aurora/violet_wisp.webp';
import emeraldCurtainUrl from '../assets/background/christmas/aurora/emerald_curtain.webp';
import tallHookUrl from '../assets/background/christmas/aurora/tall_hook.webp';
import cyanArcUrl from '../assets/background/christmas/aurora/cyan_arc.webp';
import { WIDTH, HEIGHT } from '../config.js';

// The night of Christmas Village (its second stage): auroras over the night sky,
// under the tower and the falling snow, and an endless night above the sky
// picture's top in that picture's top colour, with stars.
// Everything lives in the sky's container, in picture coordinates: the picture's
// top is y = 0, the night above it is y < 0.
//
// Auroras: five sprites (christmas_aurora_pack), taken from a shuffle bag so each
// shows as often as the others and never twice in a row, not even across bags.
// Each gets its own size (BASE_WIDTH x 0.8-1.2, proportions kept), opacity
// (0.35-0.75), height gap and side position; never mirrored. They fade in, slowly
// breathe and drift. They never overlap one another, and stay off the bands of
// aurora already painted into the picture: one goes in the calm sky between those
// bands, the rest above the picture.
//
// Cheap on phones: one screen-sized star tile and a handful of sprites at a time,
// made as they come into view and removed once below the screen.

const AURORAS = {
  mint_wave: mintWaveUrl,
  violet_wisp: violetWispUrl,
  emerald_curtain: emeraldCurtainUrl,
  tall_hook: tallHookUrl,
  cyan_arc: cyanArcUrl,
};
const auroraKey = (id) => `aurora_${id}`;
const BASE_WIDTH = { mint_wave: 330, violet_wisp: 310, emerald_curtain: 330, tall_hook: 190, cyan_arc: 330 };
const SCALE = { min: 0.8, max: 1.2 };
const OPACITY = { min: 0.35, max: 0.75 };
const GAP = { min: 90, max: 240 }; // px of plain night between two auroras
const EDGE_OVERHANG = 60; // px an aurora may hang off a side of the screen

// In the picture: the calm sky between its two painted aurora bands (centre row
// for one sprite), and the row the sprites above the picture start from (just
// over its upper band).
const CALM_ROW = 740;
const ABOVE_PAINTED_ROW = 120;

const STARS_KEY = 'night_stars';
const STARS_TILE = 400; // px, square star tile, repeats seamlessly

const rand = (min, max) => min + Math.random() * (max - min);

export default class NightSky {
  static preload(scene) {
    Object.entries(AURORAS).forEach(([id, url]) => scene.load.image(auroraKey(id), url));
  }

  // color: the picture's top row colour, 0xRRGGBB.
  constructor(scene, container, color) {
    this.scene = scene;
    this.container = container;
    // sprites are scaled: smooth, not pixelated
    Object.keys(AURORAS).forEach((id) => scene.textures.get(auroraKey(id)).setFilter(Phaser.Textures.FilterMode.LINEAR));

    if (!scene.textures.exists(STARS_KEY)) makeStarsTexture(scene, color);
    this.stars = scene.add.tileSprite(0, 0, WIDTH, HEIGHT, STARS_KEY).setOrigin(0, 0).setVisible(false);
    container.addAt(this.stars, 0);

    this.bag = [];
    this.lastId = null;
    this.auroras = [];
    this.calmSlotUsed = false;
    this.nextBottom = ABOVE_PAINTED_ROW; // bottom edge of the next aurora above the picture
  }

  // top: the picture row at the top of the screen (negative once past the picture).
  update(top) {
    // the star tile covers the part of the screen above the picture's top
    const above = Math.min(HEIGHT, -top);
    this.stars.setVisible(above > 0);
    if (above > 0) {
      this.stars.setPosition(0, Math.round(top));
      this.stars.setSize(WIDTH, Math.ceil(above) + 1);
      this.stars.tilePositionY = Math.round(top);
    }

    const soon = top - HEIGHT / 2; // made a little before they scroll into view
    if (!this.calmSlotUsed && CALM_ROW + 200 > soon) {
      this.calmSlotUsed = true;
      this.auroras.push(this.makeAurora((height) => CALM_ROW - height / 2));
    }
    while (this.nextBottom > soon) {
      const aurora = this.makeAurora((height) => this.nextBottom - height);
      this.auroras.push(aurora);
      this.nextBottom = aurora.y - rand(GAP.min, GAP.max);
    }

    // gone once it has left the screen at the bottom
    this.auroras = this.auroras.filter((aurora) => {
      if (aurora.y < top + HEIGHT + 20) return true;
      aurora.destroy();
      return false;
    });
  }

  // Shuffle bag: every sprite once per bag, and a new bag never starts with the
  // sprite the last one ended on.
  nextId() {
    if (this.bag.length === 0) {
      this.bag = Phaser.Utils.Array.Shuffle(Object.keys(AURORAS));
      const last = this.bag.length - 1; // the bag is taken from its end
      if (this.bag[last] === this.lastId) {
        const swap = Math.floor(Math.random() * last);
        [this.bag[swap], this.bag[last]] = [this.bag[last], this.bag[swap]];
      }
    }
    this.lastId = this.bag.pop();
    return this.lastId;
  }

  // topFor(height) -> the picture row of the new aurora's top edge.
  // Returns the sprite; its y is its top edge (origin at the top).
  makeAurora(topFor) {
    const scene = this.scene;
    const id = this.nextId();
    const image = scene.add.image(0, 0, auroraKey(id)).setOrigin(0.5, 0);
    const width = BASE_WIDTH[id] * rand(SCALE.min, SCALE.max);
    image.setScale(width / image.width);

    const half = width / 2;
    const minX = Math.min(WIDTH / 2, half - EDGE_OVERHANG);
    const maxX = Math.max(WIDTH / 2, WIDTH - half + EDGE_OVERHANG);
    image.setPosition(rand(minX, maxX), topFor(image.displayHeight));

    const opacity = rand(OPACITY.min, OPACITY.max);
    image.setAlpha(0);
    this.container.add(image);

    // a soft fade in, then a slow breathing of intensity and a gentle drift
    scene.tweens.add({
      targets: image,
      alpha: opacity,
      duration: 1500,
      ease: 'Sine.Out',
      onComplete: () => {
        scene.tweens.add({ targets: image, alpha: opacity * 0.65, duration: rand(3000, 5500), yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      },
    });
    scene.tweens.add({ targets: image, x: image.x + rand(-12, 12), duration: rand(6000, 9000), yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    return image;
  }
}

function makeStarsTexture(scene, color) {
  const canvas = scene.textures.createCanvas(STARS_KEY, STARS_TILE, STARS_TILE);
  const ctx = canvas.getContext();
  ctx.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
  ctx.fillRect(0, 0, STARS_TILE, STARS_TILE);
  for (let i = 0; i < 90; i += 1) {
    const x = Math.floor(Math.random() * STARS_TILE);
    const y = Math.floor(Math.random() * STARS_TILE);
    const tint = Math.random() < 0.3 ? '200, 215, 255' : '255, 255, 255';
    ctx.fillStyle = `rgba(${tint}, ${rand(0.25, 0.85).toFixed(2)})`;
    ctx.fillRect(x, y, 1, 1);
    if (Math.random() < 0.08) {
      // a few brighter ones get a small cross
      ctx.fillStyle = `rgba(${tint}, 0.35)`;
      ctx.fillRect(x - 1, y, 3, 1);
      ctx.fillRect(x, y - 1, 1, 3);
    }
  }
  canvas.refresh();
}
