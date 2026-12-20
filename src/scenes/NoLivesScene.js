import windowUrl from '../assets/out_of_lives/window.png';
import buttonOkUrl from '../assets/out_of_lives/button_ok.png';
import counterZeroUrl from '../assets/out_of_lives/counter_zero.png';
import clockFaceUrl from '../assets/out_of_lives/clock_face.png';
import clockHandUrl from '../assets/out_of_lives/clock_hand.png';
import { WIDTH, HEIGHT, CENTER_X } from '../config.js';
import { getLives } from '../lives/lives.js';
import { formatTime } from '../ui/LivesBadge.js';
import { smoothTextures } from '../ui/artLayout.js';

// "Out of lives" window, opened over the menu or the game over popup when the player
// tries to start a game with no lives. The frame is the game over popup's (same roof,
// sad hamster and colours) with the title, "Next life in" and "1 life every 10 min"
// drawn in: see scripts/build_out_of_lives.py. It is drawn 1:1, like that popup.
// While it is open the lives badges and the game over popup are hidden, so the same
// facts don't show twice and the windows don't stack.
// It closes on OK, or by itself once the player can play again (a life came back).
//
// Layout in popup px (centres); sizes come from the art kit, scaled by KIT.
const POPUP_W = 392;
const POPUP_H = 543;
const KIT = 0.3775; // art kit window px -> popup px
// between the title plank (ends at y 205) and "Next life in" (starts at 257),
// a bit smaller than in the kit so it clears both
const COUNTER = { y: 231, width: 140 };
const TIMER = { y: 313, clock: 86 * KIT, height: 76 * KIT }; // height: digit glyphs themselves
const OK = { y: 440, width: 740 * KIT };
const GLYPH_CELL = 240 / 218; // timer glyph cells are a bit taller than the glyphs
const GLYPH_GAP = 2 * KIT; // between digit slots (each slot already fits the widest digit)
const CLOCK_GAP = 10 * KIT; // between the clock and the digits
const HAND_SPEED = 90; // deg per second, clockwise: a full turn in 4 s

const DIGITS = Object.fromEntries(
  Object.entries(import.meta.glob('../assets/out_of_lives/timer_*.png', { eager: true, import: 'default' }))
    .map(([path, url]) => [path.match(/timer_(\w+)\.png$/)[1], url]),
);
const glyphKey = (ch) => `nolives_timer_${ch === ':' ? 'colon' : ch}`;
const TEXTURES = {
  nolives_window: windowUrl,
  nolives_ok: buttonOkUrl,
  nolives_counter_zero: counterZeroUrl,
  nolives_clock_face: clockFaceUrl,
  nolives_clock_hand: clockHandUrl,
  ...Object.fromEntries(Object.entries(DIGITS).map(([name, url]) => [`nolives_timer_${name}`, url])),
};

export default class NoLivesScene extends Phaser.Scene {
  constructor() {
    super('NoLives');
  }

  static preload(scene) {
    Object.entries(TEXTURES).forEach(([key, url]) => scene.load.image(key, url));
  }

  create() {
    smoothTextures(this, Object.keys(TEXTURES));
    // the overlay catches every tap, so nothing underneath reacts
    const overlay = this.add.rectangle(CENTER_X, HEIGHT / 2, WIDTH, HEIGHT, 0x211827, 0.7).setInteractive();

    const left = Math.round((WIDTH - POPUP_W) / 2);
    const top = Math.round((HEIGHT - POPUP_H) / 2);
    const panel = this.add.container(left, top);
    const place = (key, y, width) => {
      const img = this.add.image(POPUP_W / 2, y, key);
      return img.setScale(width / img.width);
    };

    panel.add(this.add.image(0, 0, 'nolives_window').setOrigin(0));
    panel.add(place('nolives_counter_zero', COUNTER.y, COUNTER.width));

    // clock: face and long hand share one canvas and pivot; the hand spins on its own
    this.clock = this.add.container(0, TIMER.y);
    const face = this.add.image(0, 0, 'nolives_clock_face');
    face.setScale(TIMER.clock / face.width);
    this.hand = this.add.image(0, 0, 'nolives_clock_hand').setScale(face.scale);
    this.clock.add([face, this.hand]);
    panel.add(this.clock);

    // timer digits, rebuilt when the text changes
    this.timer = this.add.container(0, TIMER.y);
    panel.add(this.timer);
    this.timerText = null;

    const ok = place('nolives_ok', OK.y, OK.width).setInteractive({ useHandCursor: true });
    const okY = ok.y;
    ok.on('pointerover', () => ok.setTint(0xfff3dc));
    ok.on('pointerout', () => {
      ok.clearTint();
      ok.y = okY;
    });
    ok.on('pointerdown', () => {
      ok.y = okY + 2;
    });
    ok.on('pointerup', () => {
      ok.y = okY;
      this.close();
    });
    panel.add(ok);

    // the game over popup steps aside while this window is up
    this.hidden = ['Result'].filter((key) => this.scene.isActive(key));
    this.hidden.forEach((key) => this.scene.setVisible(false, key));
    this.game.events.emit('lives-window', true);
    this.events.once('shutdown', () => {
      this.hidden.forEach((key) => this.scene.setVisible(true, key));
      this.game.events.emit('lives-window', false);
    });

    this.refresh();
    this.time.addEvent({ delay: 250, loop: true, callback: () => this.refresh() });

    overlay.setAlpha(0);
    panel.setAlpha(0);
    panel.y = top - 24;
    this.tweens.add({ targets: overlay, alpha: 1, duration: 200 });
    this.tweens.add({ targets: panel, alpha: 1, y: top, duration: 260, ease: 'Quad.easeOut' });
  }

  update(time, delta) {
    this.hand.angle = (this.hand.angle + (HAND_SPEED * delta) / 1000) % 360;
  }

  refresh() {
    const { canPlay, nextLifeMs } = getLives();
    if (canPlay) {
      this.close();
      return;
    }
    const text = formatTime(nextLifeMs);
    if (text !== this.timerText) this.drawTimer(text);
  }

  // Clock + digits as one row centred under "Next life in".
  drawTimer(text) {
    this.timerText = text;
    this.timer.removeAll(true);
    const cellH = TIMER.height * GLYPH_CELL;
    // every digit gets the widest digit's slot, so the clock and the digits
    // stay put while the time ticks, whatever the digit widths
    const widthOf = (key) => {
      const frame = this.textures.get(key).get();
      return (frame.width * cellH) / frame.height;
    };
    const digitSlot = Math.max(...[...'0123456789'].map((d) => widthOf(glyphKey(d))));
    let x = 0;
    [...text].forEach((ch, i) => {
      if (i > 0) x += GLYPH_GAP;
      const slot = ch === ':' ? widthOf(glyphKey(':')) : digitSlot;
      const glyph = this.add.image(x + slot / 2, 0, glyphKey(ch)).setOrigin(0.5);
      glyph.setScale(cellH / glyph.height);
      this.timer.add(glyph);
      x += slot;
    });
    const rowW = TIMER.clock + CLOCK_GAP + x;
    const rowLeft = POPUP_W / 2 - rowW / 2;
    this.clock.x = rowLeft + TIMER.clock / 2;
    this.timer.x = rowLeft + TIMER.clock + CLOCK_GAP;
  }

  close() {
    this.scene.stop();
  }
}
