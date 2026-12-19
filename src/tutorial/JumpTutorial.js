import handUrl from '../assets/tutorial/hand.png';
import tapEffectUrl from '../assets/tutorial/tap_effect.png';
import narrowHintUrl from '../assets/font/tutor-narrow.png';
import evilHintUrl from '../assets/font/tutor-evil.png';
import { WIDTH, HEIGHT, CENTER_X } from '../config.js';

// Jump tutorial: when a platform is at the perfect moment to jump, the game
// freezes, a fader dims everything but the hamster and that platform, and a hint
// shows with a tapping hand. The tap resumes the game. One per kind of platform:
// the first one, the first narrow one and the first evil one; only the hint differs
// (drawn text from scripts/build_font.py).
export const TUTORIAL_HINTS = {
  first: 'tap_to_jump', // "Tap to jump", loaded by GameScene
  narrow: 'tutor_narrow', // "Tiny one! / Land in the middle"
  evil: 'tutor_evil', // "Careful! / Jump over it"
};
//
// hand.png and tap_effect.png share one canvas (cropped from the 1024 px sources
// in ./source and box-averaged down to 83 × 91, the on-screen size), so with the
// same origin and position the burst sits right around the fingertip. Like the
// hamster they are drawn 1:1 with the pixel-art filter and never scaled: any
// scaling on the fly makes the pixels uneven.
const FINGERTIP = { x: 0.228, y: 0.241 }; // origin: the fingertip, as a share of the canvas
export const FADER_ALPHA = 0.85;
const FADE_IN = 200; // ms
const HINT_SCALE = 0.3; // same size as the old start hint
const HINT_Y = HEIGHT / 2 - 120;
const TAP_POINT = { x: CENTER_X + 6, y: HEIGHT / 2 - 10 }; // where the finger presses
const HAND_REST = { dx: 13, dy: 15 }; // hand lifted off the screen between taps
const PRESS = 220; // ms, hand moves in and presses
const HOLD = 120; // ms, finger stays down
const RELEASE = 260; // ms, hand lifts back
const PAUSE = 380; // ms, before the next tap

export default class JumpTutorial {
  static preload(scene) {
    scene.load.image('tutor_hand', handUrl);
    scene.load.image('tutor_tap', tapEffectUrl);
    scene.load.image(TUTORIAL_HINTS.narrow, narrowHintUrl);
    scene.load.image(TUTORIAL_HINTS.evil, evilHintUrl);
  }

  // container: where the fader goes (the tower), drawn just under `lifted`, the
  // objects that stay bright. The fader is placed in that container's local
  // space so that it covers the whole screen.
  constructor(scene, { hint, container, lifted, screenOffsetY }) {
    this.scene = scene;

    const firstLifted = Math.min(...lifted.map((obj) => container.getIndex(obj)));
    this.fader = scene.add
      .rectangle(CENTER_X, HEIGHT / 2 - screenOffsetY, WIDTH + 40, HEIGHT + 40, 0x000000)
      .setAlpha(0);
    container.addAt(this.fader, firstLifted);
    scene.tweens.add({ targets: this.fader, alpha: FADER_ALPHA, duration: FADE_IN });

    this.hint = scene.add.image(WIDTH / 2, HINT_Y, hint).setScale(HINT_SCALE).setAlpha(0);
    scene.tweens.add({
      targets: this.hint,
      alpha: 1,
      duration: FADE_IN,
      onComplete: () =>
        scene.tweens.add({ targets: this.hint, alpha: 0.3, duration: 650, yoyo: true, repeat: -1 }),
    });

    this.effect = scene.add
      .image(TAP_POINT.x, TAP_POINT.y, 'tutor_tap')
      .setOrigin(FINGERTIP.x, FINGERTIP.y)
      .setAlpha(0);
    this.hand = scene.add
      .image(TAP_POINT.x + HAND_REST.dx, TAP_POINT.y + HAND_REST.dy, 'tutor_hand')
      .setOrigin(FINGERTIP.x, FINGERTIP.y)
      .setAlpha(0);
    scene.tweens.add({ targets: this.hand, alpha: 1, duration: FADE_IN });
    this.tapLoop();
  }

  // One tap: the hand moves in and presses, the burst pops at the fingertip,
  // the hand lifts back, a short pause, again.
  tapLoop() {
    const { scene, hand } = this;
    this.loop = scene.tweens.chain({
      loop: -1,
      tweens: [
        {
          targets: hand,
          x: TAP_POINT.x,
          y: TAP_POINT.y,
          duration: PRESS,
          ease: 'Quad.easeIn',
          onComplete: () => this.burst(),
        },
        { targets: hand, alpha: 1, duration: HOLD },
        {
          targets: hand,
          x: TAP_POINT.x + HAND_REST.dx,
          y: TAP_POINT.y + HAND_REST.dy,
          duration: RELEASE,
          ease: 'Quad.easeOut',
        },
        { targets: hand, alpha: 1, duration: PAUSE },
      ],
    });
  }

  burst() {
    const { scene, effect } = this;
    scene.tweens.killTweensOf(effect);
    effect.setAlpha(1);
    scene.tweens.add({ targets: effect, alpha: 0, delay: 200, duration: 200 });
  }

  destroy() {
    const { scene } = this;
    this.loop?.destroy();
    [this.fader, this.hint, this.hand, this.effect].forEach((obj) => {
      scene.tweens.killTweensOf(obj);
      obj.destroy();
    });
  }
}
