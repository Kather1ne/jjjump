import plankUrl from '../assets/lives/plank.png';
import heartUrl from '../assets/lives/heart.png';
import heartEmptyUrl from '../assets/lives/heart_empty.png';
import heartGoldUrl from '../assets/lives/heart_gold.png';
import sparklesUrl from '../assets/lives/sparkles.png';
import clockUrl from '../assets/lives/clock.png';
import infinityUrl from '../assets/lives/infinity.png';
import colonUrl from '../assets/lives/colon.png';
import { getLives, livesEvents } from '../lives/lives.js';
import { smoothTextures } from './artLayout.js';

// Lives badge: a heart with the lives count on it, on a wooden plank that shows the
// time to the next life (clock + mm:ss), or "Full". Unlimited lives: a golden heart
// with ∞ and sparkles, and the time left. No lives: a faded heart with 0.
// With timer: false (during a game) only the heart is shown.
// Sprites come from scripts/build_lives_ui.py.
const TEXTURES = {
  lives_plank: plankUrl,
  lives_heart: heartUrl,
  lives_heart_empty: heartEmptyUrl,
  lives_heart_gold: heartGoldUrl,
  lives_sparkles: sparklesUrl,
  lives_clock: clockUrl,
  lives_infinity: infinityUrl,
  lives_colon: colonUrl,
};

export const PLANK_H = 38; // on-screen px (at scale 1)
const PLANK_CAP = 62; // texture px of each rounded end, kept unstretched
export const HEART_H = 50;
const DIGIT_H = 19; // timer digits (digits art is 114 px tall)
const COUNT_H = 21; // count on the heart
const DIGIT_SPACING = -6; // texture px, as the score counter
const DIGIT_SLOT = 84; // texture px per timer digit: the widest digit, a little tightened
const GAP = 4;
const TEXT_COLOR = '#FBE6B8';
const TEXT_STROKE = '#4A1A0E';
const FONT = 'Georgia, "Times New Roman", serif';

// 9:05 → "09:05"; an hour or more → "1:09:05"
export function formatTime(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

export default class LivesBadge extends Phaser.GameObjects.Container {
  static preload(scene) {
    Object.entries(TEXTURES).forEach(([key, url]) => scene.load.image(key, url));
  }

  // align 'left': x is the badge's left edge; 'center': x is its centre.
  // overlay: drawn by the "Out of lives" window itself, so it stays shown there.
  constructor(scene, x, y, { align = 'left', scale = 1, timer = true, overlay = false } = {}) {
    super(scene, x, y);
    this.setScale(scale);
    scene.add.existing(this);
    smoothTextures(scene, [...Object.keys(TEXTURES), 'digits']);
    this.anchorX = x;
    this.align = align;
    this.showTimer = timer;
    this.shown = null; // what is drawn now, to rebuild only on change

    const plank = scene.textures.get('lives_plank');
    if (!plank.has('cap_l')) {
      const { width, height } = plank.get();
      plank.add('cap_l', 0, 0, 0, PLANK_CAP, height);
      plank.add('mid', 0, PLANK_CAP, 0, width - 2 * PLANK_CAP, height);
      plank.add('cap_r', 0, width - PLANK_CAP, 0, PLANK_CAP, height);
    }

    this.refresh();
    const ticker = scene.time.addEvent({ delay: 250, loop: true, callback: () => this.refresh() });
    const onChange = () => this.refresh();
    livesEvents.on('change', onChange);
    // hidden while the "Out of lives" window is up: it shows the same facts
    const onWindow = (open) => this.setVisible(overlay || !open);
    scene.game.events.on('lives-window', onWindow);
    if (!overlay && scene.scene.isActive('NoLives')) this.setVisible(false);
    this.once('destroy', () => {
      ticker.remove();
      livesEvents.off('change', onChange);
      scene.game.events.off('lives-window', onWindow);
    });
  }

  refresh() {
    const { lives, nextLifeMs, infiniteMs } = getLives();
    const infinite = infiniteMs > 0;
    let label = infinite ? formatTime(infiniteMs) : nextLifeMs > 0 ? formatTime(nextLifeMs) : 'Full';
    if (!this.showTimer) label = null;
    const key = `${infinite}|${lives}|${label}`;
    if (key === this.shown) return;
    this.shown = key;
    this.build(lives, infinite, label);
  }

  build(lives, infinite, label) {
    this.removeAll(true);
    const scene = this.scene;
    const heartKey = infinite ? 'lives_heart_gold' : lives > 0 ? 'lives_heart' : 'lives_heart_empty';
    const heartScale = HEART_H / scene.textures.get(heartKey).get().height;
    // layout always goes by the plain heart, so the gold one doesn't shift anything
    const plainHeart = scene.textures.get('lives_heart').get();
    const heartHalfW = (plainHeart.width * HEART_H) / plainHeart.height / 2;

    // The plank has one fixed width, sized for the longest label ("0:00:00");
    // the label is centred on it. Digits sit in equal slots, so a ticking timer
    // never shifts, whatever the digit widths.
    const plankScale = PLANK_H / scene.textures.get('lives_plank').get().height;
    const cap = PLANK_CAP * plankScale;
    const areaLeft = heartHalfW + GAP + 2;
    const areaWidth = this.timerRow('0:00:00').width;
    const plankEnd = areaLeft + areaWidth + cap * 0.85;

    if (label !== null) {
      const capL = scene.add.image(0, 0, 'lives_plank', 'cap_l').setOrigin(0, 0.5).setScale(plankScale);
      const capR = scene.add.image(plankEnd, 0, 'lives_plank', 'cap_r').setOrigin(1, 0.5).setScale(plankScale);
      // the middle runs 1 px under each end, so no seam shows between the pieces
      const mid = scene.add.image(cap - 1, 0, 'lives_plank', 'mid').setOrigin(0, 0.5)
        .setScale((plankEnd - 2 * cap + 2) / scene.textures.get('lives_plank').get('mid').width, plankScale);
      this.add([mid, capL, capR]);

      const areaCenter = areaLeft + areaWidth / 2;
      if (label === 'Full') {
        this.add(scene.add.text(areaCenter, 0, 'Full', {
          fontFamily: FONT,
          fontSize: '20px',
          fontStyle: 'bold',
          color: TEXT_COLOR,
          stroke: TEXT_STROKE,
          strokeThickness: 4,
        }).setOrigin(0.5));
      } else {
        const row = this.timerRow(label, true);
        row.items.forEach((item) => {
          item.x += areaCenter - row.width / 2;
          this.add(item);
        });
      }
    }

    const heart = scene.add.image(0, 0, heartKey).setScale(heartScale);
    this.add(heart);
    if (infinite) {
      this.add(this.image('lives_infinity', 15).setOrigin(0.5).setPosition(0, -2));
      const sparkles = this.image('lives_sparkles', 22).setOrigin(0.5).setPosition(heartHalfW - 2, -HEART_H / 2 + 4);
      this.add(sparkles);
      scene.tweens.add({
        targets: sparkles,
        alpha: 0.35,
        scale: sparkles.scale * 0.8,
        duration: 600,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    } else {
      const count = scene.add.bitmapText(0, -2, 'digits', String(lives))
        .setLetterSpacing(DIGIT_SPACING)
        .setScale(COUNT_H / 114)
        .setOrigin(0.5);
      this.add(count);
    }

    // left edge of the badge is the heart's left edge
    this.badgeWidth = label === null ? 2 * heartHalfW : heartHalfW + plankEnd;
    const s = this.scaleX;
    this.x = this.align === 'center'
      ? Math.round(this.anchorX + (heartHalfW - this.badgeWidth / 2) * s)
      : this.anchorX + heartHalfW * s;
  }

  image(key, height) {
    const img = this.scene.add.image(0, 0, key).setOrigin(0, 0.5);
    return img.setScale(height / img.height);
  }

  // Clock + time as a row starting at x 0: each digit in an equal slot (the widest
  // digit's), so the row's width depends only on how many digits there are.
  // With create false, only measures. Returns { width, items }.
  timerRow(text, create = false) {
    const scale = DIGIT_H / 114;
    const digitSlot = DIGIT_SLOT * scale;
    const clockH = DIGIT_H + 2;
    const clockTex = this.scene.textures.get('lives_clock').get();
    const colonTex = this.scene.textures.get('lives_colon').get();
    const colonH = DIGIT_H * 0.72;
    const colonSlot = (colonTex.width * colonH) / colonTex.height + 2;
    const items = [];
    let x = (clockTex.width * clockH) / clockTex.height;
    if (create) items.push(this.image('lives_clock', clockH));
    x += GAP;
    [...text].forEach((ch) => {
      const slot = ch === ':' ? colonSlot : digitSlot;
      if (create) {
        const glyph = ch === ':'
          ? this.image('lives_colon', colonH).setOrigin(0.5)
          : this.scene.add.bitmapText(0, 0, 'digits', ch).setScale(scale).setOrigin(0.5);
        glyph.x = x + slot / 2;
        items.push(glyph);
      }
      x += slot;
    });
    return { width: x, items };
  }
}
