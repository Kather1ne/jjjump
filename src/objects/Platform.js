import woodUrl from './assets/platforms/wood.png';
import cloudUrl from './assets/platforms/cloud.png';
import spaceUrl from './assets/platforms/space.png';
import { PLATFORM_WIDTH, PLATFORM_HEIGHT, WIDTH, CENTER_X } from '../config.js';

// Platform looks, from the bottom of the sky up (picked in GameScene by sky zone).
export const PLATFORM_SKINS = { wood: woodUrl, cloud: cloudUrl, space: spaceUrl };
const textureKey = (skin) => `platform_${skin}`;

// A block that flies in from the side and slides across the tower without stopping,
// so a late jump can overshoot it. A landing freezes it wherever it is.
// Pass `x` to create a static block (the first one of the tower).
// `width` defaults to PLATFORM_WIDTH; narrow platforms pass a smaller one.
export default class Platform extends Phaser.GameObjects.Container {
  static preload(scene) {
    Object.entries(PLATFORM_SKINS).forEach(([skin, url]) => scene.load.image(textureKey(skin), url));
  }

  constructor(scene, y, speed, x = null, width = PLATFORM_WIDTH, skin = 'wood') {
    const fromLeft = Math.random() < 0.5;
    const spawnDistance = WIDTH / 2 + width / 2 + 10; // just off-screen
    const startX = x ?? (fromLeft ? CENTER_X - spawnDistance : CENTER_X + spawnDistance);

    super(scene, startX, y);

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
    this.setSize(width, PLATFORM_HEIGHT);

    this.width = width;
    this.skin = skin;

    this.speed = speed;
    this.direction = fromLeft ? 1 : -1;
    this.moving = x === null;

    scene.add.existing(this);
  }

  update(deltaMs) {
    if (!this.moving) return;

    this.x += this.direction * this.speed * (deltaMs / 1000);
  }

  // True once the block has crossed the tower centre.
  pastCenter() {
    return this.direction > 0 ? this.x > CENTER_X : this.x < CENTER_X;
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
