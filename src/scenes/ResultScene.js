import popupUrl from '../assets/ui/gameover_popup.png';
import playAgainUrl from '../assets/ui/button_play_again.png';
import menuUrl from '../assets/ui/button_menu.png';
import { WIDTH, HEIGHT, CENTER_X, fitCamera } from '../config.js';
import { canPlay } from '../lives/lives.js';
import { addTopBar } from '../ui/TopBar.js';
import LocationProgressBar from '../ui/LocationProgressBar.js';
import { getProgress } from '../economy/progress.js';

// Layout from the art's manifest, in px relative to the popup's top-left
// corner. The art is drawn 1:1 so the pixels stay crisp.
const POPUP_W = 392;
const POPUP_H = 543;
const PLAY_AGAIN = { x: 52, y: 331 }; // button top-left
const MENU = { x: 52, y: 412 };
const SCORE_Y = 228; // text centres
const BEST_Y = 268;
const FONT = 'Georgia, "Times New Roman", serif';
const PROGRESS_W = WIDTH * 0.65; // location progress bar, under the popup
const PROGRESS_GAP = 14;

export default class ResultScene extends Phaser.Scene {
  constructor() {
    super('Result');
  }

  static preload(scene) {
    scene.load.image('gameover_popup', popupUrl);
    scene.load.image('button_play_again', playAgainUrl);
    scene.load.image('button_menu', menuUrl);
  }

  init(data) {
    this.score = data.score;
    this.best = data.best;
    this.isNewBest = data.isNewBest;
    this.progressBefore = data.progressBefore ?? getProgress();
  }

  create() {
    fitCamera(this);
    const overlay = this.add.rectangle(CENTER_X, HEIGHT / 2, WIDTH, HEIGHT, 0x211827, 0.65);

    // lives and coins stay lit above the dimming, level with the popup
    addTopBar(this);

    // the popup and everything on it live in one container, positioned by its top-left
    const left = Math.round((WIDTH - POPUP_W) / 2);
    const top = Math.round((HEIGHT - POPUP_H) / 2);
    const popup = this.add.container(left, top);
    popup.add(this.add.image(0, 0, 'gameover_popup').setOrigin(0));

    popup.add(this.add.text(POPUP_W / 2, SCORE_Y, `Score: ${this.score}`, {
      fontFamily: FONT,
      fontSize: '33px',
      color: '#53283B',
      fontStyle: 'bold',
    }).setOrigin(0.5));

    popup.add(this.add.text(POPUP_W / 2, BEST_Y, this.isNewBest ? 'New record!' : `Best: ${this.best}`, {
      fontFamily: FONT,
      fontSize: '26px',
      color: this.isNewBest ? '#D9822B' : '#AA644C',
      fontStyle: 'bold',
    }).setOrigin(0.5));

    popup.add(this.addButton(PLAY_AGAIN, 'button_play_again', () => this.restart()));
    popup.add(this.addButton(MENU, 'button_menu', () => this.toMenu()));

    // progress toward the next location: counts up from where this game started
    const bar = new LocationProgressBar(this, CENTER_X, 0, { size: 'compact', width: PROGRESS_W });
    bar.y = Math.min(top + POPUP_H + PROGRESS_GAP + bar.displayHeightPx() / 2, HEIGHT - bar.displayHeightPx());
    const now = getProgress(this.progressBefore.id);
    const from = this.progressBefore.finished ? now.required : this.progressBefore.jumps;
    bar.animate(from, now.jumps, now.required, { delay: 450 });

    // dim in, then the popup drops in from a little above
    overlay.setAlpha(0);
    popup.setAlpha(0);
    popup.y = top - 24;
    bar.setAlpha(0);
    this.tweens.add({ targets: overlay, alpha: 1, duration: 200 });
    this.tweens.add({ targets: bar, alpha: 1, delay: 200, duration: 200 });
    this.tweens.add({
      targets: popup,
      alpha: 1,
      y: top,
      duration: 260,
      ease: 'Quad.easeOut',
    });
  }

  // Pixel-art button: lights up on hover and sinks a pixel or two when pressed.
  addButton({ x, y }, key, onClick) {
    const button = this.add.image(x, y, key).setOrigin(0).setInteractive({ useHandCursor: true });
    button.on('pointerover', () => button.setTint(0xfff3dc));
    button.on('pointerout', () => {
      button.clearTint();
      button.y = y;
    });
    button.on('pointerdown', () => {
      button.y = y + 2;
    });
    button.on('pointerup', () => {
      button.y = y;
      onClick();
    });
    return button;
  }

  // No lives: the "Out of lives" window opens over this popup instead.
  restart() {
    if (!canPlay()) {
      this.scene.launch('NoLives');
      return;
    }
    this.scene.get('Game').scene.restart();
    this.scene.stop();
  }

  toMenu() {
    this.scene.stop('Game');
    this.scene.start('Menu');
  }
}
