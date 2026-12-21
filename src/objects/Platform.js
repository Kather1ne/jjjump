import woodUrl from './assets/platforms/wood.png';
import cloudUrl from './assets/platforms/cloud.png';
import spaceUrl from './assets/platforms/space.png';
import snowUrl from './assets/platforms/snow.png';
import iceUrl from './assets/platforms/ice.png';
import evil64Url from './assets/platforms/evil_64.png';
import { PLATFORM_WIDTH, PLATFORM_HEIGHT, WIDTH, CENTER_X } from '../config.js';

// Platform looks (which location uses which, and from what height: config.js,
// LOCATION_LOOKS). Village: wood, cloud, space. Christmas Village: snow (snowy
// wood), ice.
export const PLATFORM_SKINS = { wood: woodUrl, cloud: cloudUrl, space: spaceUrl, snow: snowUrl, ice: iceUrl };
const textureKey = (skin) => `platform_${skin}`;
// The evil platform comes pre-shrunk to the narrowest width (64 px), drawn 1:1.
const EVIL_ART = { 64: evil64Url };
const evilKey = (width) => `platform_evil_${width}`;

// A block that flies in from the side and slides across the tower without stopping,
// so a late jump can overshoot it. A landing freezes it wherever it is.
// Pass `x` to create a static block (the first one of the tower).
// `width` defaults to PLATFORM_WIDTH; narrow platforms pass a smaller one.
export default class Platform extends Phaser.GameObjects.Container {
  static preload(scene) {
    Object.entries(PLATFORM_SKINS).forEach(([skin, url]) => scene.load.image(textureKey(skin), url));
    Object.entries(EVIL_ART).forEach(([width, url]) => scene.load.image(evilKey(width), url));
  }

  constructor(scene, y, speed, x = null, width = PLATFORM_WIDTH, skin = 'wood') {
    const fromLeft = Math.random() < 0.5;
    const spawnDistance = WIDTH / 2 + width / 2 + 10; // just off-screen
    const startX = x ?? (fromLeft ? CENTER_X - spawnDistance : CENTER_X + spawnDistance);

    super(scene, startX, y);

    this.width = width;
    this.skin = skin;
    this.evil = skin === 'evil';

    if (this.evil) {
      // a monster sitting on the tower top: its bottom edge on the block's bottom
      const art = scene.add.image(0, PLATFORM_HEIGHT / 2, evilKey(width)).setOrigin(0.5, 1);
      this.add(art);
      this.artHeight = art.height;
    } else {
      this.addBlockArt(scene, width, skin);
    }
    this.setSize(width, PLATFORM_HEIGHT);

    this.speed = speed;
    this.direction = fromLeft ? 1 : -1;
    this.moving = x === null;

    scene.add.existing(this);
  }

  addBlockArt(scene, width, skin) {
    // The art's top edge sits on the block's top; the few px of art below the
    // block hide behind the next block down. A narrow block keeps both ends of
    // the art at full scale and drops the middle, so pixels are never squashed.
    const key = textureKey(skin);
    const artWidth = scene.textures.get(key).getSourceImage().width;
    const top = -PLATFORM_HEIGHT / 2;
    const leftPart = Math.ceil(width / 2);
    const rightPart = width - leftPart;
    const left = scene.add.image(-width / 2, top, key).setOrigin(0, 0).setCrop(0, 0, leftPart, 100);
    const right = scene.add.image(width / 2 - artWidth, top, key).setOrigin(0, 0)
      .setCrop(artWidth - rightPart, 0, rightPart, 100);

    this.add([left, right]);
  }

  update(deltaMs) {
    if (!this.moving) return;

    this.x += this.direction * this.speed * (deltaMs / 1000);
  }

  // True once the block has crossed targetX (where the hamster is; the tower
  // centre by default).
  pastCenter(targetX = CENTER_X) {
    return this.direction > 0 ? this.x > targetX : this.x < targetX;
  }

  freeze() {
    this.moving = false;
  }

  // Landing offset from targetX as a share of half the platform width (0 = dead centre).
  offsetRatio(targetX) {
    return Math.abs(this.x - targetX) / (this.width / 2);
  }

  // True once the leading edge reaches a character standing at targetX.
  touches(targetX, halfCharWidth) {
    return Math.abs(this.x - targetX) <= this.width / 2 + halfCharWidth;
  }
}
