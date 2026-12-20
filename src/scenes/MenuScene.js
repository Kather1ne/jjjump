import menuBgUrl from '../assets/ui/menu_bg.webp';
import hamsterUrl from '../assets/ui/menu_hamster.png';
import emotionUrl from '../assets/ui/menu_hamster_emotion.png';
import startUrl from '../assets/ui/button_start.png';
import { COLORS, WIDTH, HEIGHT, CENTER_X, BEST_SCORE_KEY, SESSIONS_KEY } from '../config.js';
import { fitArt, smoothTextures } from '../ui/artLayout.js';
import { addTopBar, TOP_BAR_BOTTOM } from '../ui/TopBar.js';
import LocationProgressBar from '../ui/LocationProgressBar.js';
import { getProgress } from '../economy/progress.js';
import { canPlay } from '../lives/lives.js';

// Menu art: source picture 884 × 1779; its 477 × 839 window is rows 112–1667.
// The wooden frame (x 65–815) must stay whole.
const ART = { width: 884, height: 1779, crop: { y: 112, height: 1555 }, safe: [60, 824] };
// Layer positions (top-left) and text centres, picture px.
const HAMSTER = { x: 391, y: 656 };
const EMOTION = { x: 505, y: 602 };
const START = { x: 174, y: 1128 };
const BEST = { y: 944, size: 61, color: '#5B2C2B' };
const PLAYED = { y: 1007, size: 43, color: '#82513D' };
const FONT = 'Georgia, "Times New Roman", serif';
const PROGRESS_W = WIDTH * 0.9; // location progress bar, under the top row
const PROGRESS_GAP = 10;
const TEXTURES = ['menu_bg', 'menu_hamster', 'menu_hamster_emotion', 'button_start'];

export default class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu');
  }

  static preload(scene) {
    scene.load.image('menu_bg', menuBgUrl);
    scene.load.image('menu_hamster', hamsterUrl);
    scene.load.image('menu_hamster_emotion', emotionUrl);
    scene.load.image('button_start', startUrl);
  }

  create() {
    smoothTextures(this, TEXTURES);
    this.add.rectangle(CENTER_X, HEIGHT / 2, WIDTH, HEIGHT, COLORS.background);

    const art = fitArt(ART);
    art.place(this.add.image(0, 0, 'menu_bg'), 0, 0);

    // the hamster hops on its stump now and then; the excited lines flicker
    const hamster = art.place(this.add.image(0, 0, 'menu_hamster'), HAMSTER.x, HAMSTER.y);
    this.tweens.add({
      targets: hamster,
      y: hamster.y - 10 * art.scale * 2,
      duration: 260,
      ease: 'Quad.easeOut',
      yoyo: true,
      repeat: -1,
      repeatDelay: 1400,
    });
    const emotion = art.place(this.add.image(0, 0, 'menu_hamster_emotion'), EMOTION.x, EMOTION.y);
    this.tweens.add({
      targets: emotion,
      alpha: 0.25,
      duration: 500,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: -1,
    });

    const best = Number(localStorage.getItem(BEST_SCORE_KEY) || 0);
    const sessions = Number(localStorage.getItem(SESSIONS_KEY) || 0);
    this.addText(art, BEST, `Best: ${best}`);
    this.addText(art, PLAYED, `Games played: ${sessions}`);

    addTopBar(this);
    const bar = new LocationProgressBar(this, CENTER_X, 0, { size: 'wide', width: PROGRESS_W });
    bar.y = TOP_BAR_BOTTOM + PROGRESS_GAP + bar.displayHeightPx() / 2;
    const { jumps, required } = getProgress();
    bar.setProgress(jumps, required);

    this.addButton(art, START, 'button_start', () => this.startGame());
  }

  // No lives: the "Out of lives" window instead of a game.
  startGame() {
    if (canPlay()) this.scene.start('Game');
    else this.scene.launch('NoLives');
  }

  addText(art, { y, size, color }, label) {
    this.add.text(CENTER_X, art.y(y), label, {
      fontFamily: FONT,
      fontSize: `${Math.round(size * art.scale)}px`,
      color,
      fontStyle: 'bold',
    }).setOrigin(0.5);
  }

  // Lights up on hover and sinks a little when pressed.
  addButton(art, { x, y }, key, onClick) {
    const button = art.place(this.add.image(0, 0, key), x, y).setInteractive({ useHandCursor: true });
    const restY = button.y;
    button.on('pointerover', () => button.setTint(0xfff3dc));
    button.on('pointerout', () => {
      button.clearTint();
      button.y = restY;
    });
    button.on('pointerdown', () => {
      button.y = restY + 2;
    });
    button.on('pointerup', () => {
      button.y = restY;
      onClick();
    });
  }
}
