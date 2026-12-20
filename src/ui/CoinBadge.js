import { getCoins, coinsEvents } from '../economy/coins.js';
import { glyphRow, smoothEconomyArt, woodPanel, woodPanelCapR } from './economyArt.js';
import { PLANK_H, HEART_H } from './LivesBadge.js';

// Coins badge: the golden paw coin over the left end of a wooden counter with the
// balance on it. Built like the lives badge (same heights, one fixed width passed
// in), so the two read as a pair in the top row.
const COUNT_H = 20; // balance digits
const GAP = 4;

export default class CoinBadge extends Phaser.GameObjects.Container {
  // align 'right': x is the badge's right edge; 'left': its left edge.
  // width: the whole badge, in px at scale 1. overlay: as LivesBadge's.
  constructor(scene, x, y, { width, align = 'right', scale = 1, overlay = false }) {
    super(scene, x, y);
    this.setScale(scale);
    scene.add.existing(this);
    smoothEconomyArt(scene);

    // x 0 is the coin's centre; the counter runs from there to the badge's end
    const coinTex = scene.textures.get('eco_coin').get();
    const coinHalfW = (coinTex.width * HEART_H) / coinTex.height / 2;
    const panelEnd = width - coinHalfW;
    this.add(woodPanel(scene, 0, panelEnd, PLANK_H));
    const capR = woodPanelCapR(PLANK_H);
    this.count = scene.add.container((coinHalfW + GAP + panelEnd - capR) / 2, 0);
    this.add(this.count);
    this.coin = scene.add.image(0, 0, 'eco_coin').setScale(HEART_H / coinTex.height);
    this.add(this.coin);

    this.x = align === 'right' ? x - (width - coinHalfW) * scale : x + coinHalfW * scale;

    this.shown = null;
    this.refresh();
    const onChange = () => this.refresh(true);
    coinsEvents.on('change', onChange);
    const onWindow = (open) => this.setVisible(overlay || !open);
    scene.game.events.on('lives-window', onWindow);
    if (!overlay && scene.scene.isActive('NoLives')) this.setVisible(false);
    this.once('destroy', () => {
      coinsEvents.off('change', onChange);
      scene.game.events.off('lives-window', onWindow);
    });
  }

  refresh(animate = false) {
    const coins = getCoins();
    if (coins === this.shown) return;
    const grew = this.shown !== null && coins > this.shown;
    this.shown = coins;
    this.count.removeAll(true);
    const row = glyphRow(this.scene, String(coins), COUNT_H);
    row.items.forEach((item) => {
      item.x -= row.width / 2;
      this.count.add(item);
    });
    if (!animate) return;
    // a little bounce of the coin: up for income, a shake for spending
    const base = HEART_H / this.scene.textures.get('eco_coin').get().height;
    this.scene.tweens.killTweensOf(this.coin);
    this.coin.setScale(base).setAngle(0);
    this.scene.tweens.add(grew
      ? { targets: this.coin, scale: base * 1.2, duration: 110, yoyo: true, ease: 'Quad.easeOut' }
      : { targets: this.coin, angle: { from: -12, to: 12 }, duration: 70, yoyo: true, repeat: 1,
        onComplete: () => this.coin.setAngle(0) });
  }
}
