import { WIDTH, HEIGHT, INFINITE_LIVES_STEP, fitCamera } from '../config.js';
import { addLives, addInfiniteTime } from '../lives/lives.js';
import { addCoins } from '../economy/coins.js';
import { addJumps, resetProgress } from '../economy/progress.js';

// Always-on layer over every screen: a faint "Читы" button in the bottom-right corner
// (the top row belongs to lives and coins) opens a small cheat panel above it for
// testing lives, coins and location progress. A tap outside the panel closes it
// (and doesn't reach the game underneath). Progress cheats show on the next menu or
// game over.
const BUTTON = { w: 64, h: 26, margin: 8 };
const PANEL_W = 210;
const ROW_H = 34;
const FONT = 'Arial, sans-serif';

const CHEATS = [
  ['+1 жизнь', () => addLives(1)],
  ['+10 жизней', () => addLives(10)],
  ['+1 час бесконечных', () => addInfiniteTime(INFINITE_LIVES_STEP)],
  ['−1 жизнь', () => addLives(-1)],
  ['−1 час бесконечных', () => addInfiniteTime(-INFINITE_LIVES_STEP)],
  ['+100 монет', () => addCoins(100)],
  ['+1000 монет', () => addCoins(1000)],
  ['−100 монет', () => addCoins(-100)],
  ['+50 к прогрессу локации', () => addJumps(50)],
  ['Сбросить прогресс локации', () => resetProgress()],
];

export default class CheatsScene extends Phaser.Scene {
  constructor() {
    super('Cheats');
  }

  create() {
    fitCamera(this);
    const right = WIDTH - BUTTON.margin;
    const bottom = HEIGHT - BUTTON.margin;

    // closes the panel on a tap anywhere else; off while the panel is closed
    this.blocker = this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0x000000, 0.001)
      .setInteractive()
      .setVisible(false);
    this.blocker.on('pointerdown', () => this.toggle(false));

    const button = this.add.container(right - BUTTON.w / 2, bottom - BUTTON.h / 2);
    const bg = this.add.graphics();
    bg.fillStyle(0x211827, 1).fillRoundedRect(-BUTTON.w / 2, -BUTTON.h / 2, BUTTON.w, BUTTON.h, 8);
    button.add([bg, this.add.text(0, 0, 'Читы', { fontFamily: FONT, fontSize: '14px', color: '#ffffff' }).setOrigin(0.5)]);
    button.setSize(BUTTON.w, BUTTON.h).setAlpha(0.35).setInteractive({ useHandCursor: true });
    button.on('pointerdown', () => this.toggle(!this.panel.visible));
    this.button = button;

    const panelH = CHEATS.length * ROW_H + 10;
    this.panel = this.add.container(right - PANEL_W, bottom - BUTTON.h - 6 - panelH).setVisible(false);
    const panelBg = this.add.graphics();
    panelBg.fillStyle(0x211827, 0.92).fillRoundedRect(0, 0, PANEL_W, panelH, 10);
    this.panel.add(panelBg);
    CHEATS.forEach(([label, action], i) => {
      const row = this.add.container(PANEL_W / 2, 5 + ROW_H * i + ROW_H / 2);
      const rowBg = this.add.graphics();
      const paint = (color) => rowBg.clear().fillStyle(color, 1).fillRoundedRect(-PANEL_W / 2 + 6, -ROW_H / 2 + 3, PANEL_W - 12, ROW_H - 6, 6);
      paint(0x3d2c4a);
      row.add([rowBg, this.add.text(0, 0, label, { fontFamily: FONT, fontSize: '14px', color: '#f7ecd8' }).setOrigin(0.5)]);
      row.setSize(PANEL_W - 12, ROW_H - 6).setInteractive({ useHandCursor: true });
      row.on('pointerover', () => paint(0x56406a));
      row.on('pointerout', () => paint(0x3d2c4a));
      row.on('pointerdown', () => {
        paint(0x7a5a96);
        action();
      });
      row.on('pointerup', () => paint(0x56406a));
      this.panel.add(row);
    });
    this.toggle(false);
  }

  toggle(open) {
    this.panel.setVisible(open);
    this.blocker.setVisible(open);
    if (open) this.blocker.setInteractive();
    else this.blocker.disableInteractive();
    this.button.setAlpha(open ? 0.8 : 0.35);
  }
}
