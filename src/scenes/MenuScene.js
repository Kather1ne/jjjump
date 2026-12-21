import backgroundUrl from '../assets/menu/background.webp';
import logoUrl from '../assets/menu/logo.png';
import hamsterUrl from '../assets/menu/hamster.png';
import shadowUrl from '../assets/menu/hamster_shadow.png';
import raysUrl from '../assets/menu/attention_rays.png';
import startUrl from '../assets/menu/start_button.png';
import badgeShortUrl from '../assets/menu/stat_badge_short.png';
import badgeLongUrl from '../assets/menu/stat_badge_long.png';
import { COLORS, WIDTH, HEIGHT, CENTER_X, BEST_SCORE_KEY, SESSIONS_KEY, fitCamera } from '../config.js';
import { fitArt, smoothTextures } from '../ui/artLayout.js';
import { addTopBar, TOP_BAR_BOTTOM } from '../ui/TopBar.js';
import LocationProgressBar from '../ui/LocationProgressBar.js';
import { getProgress, progressEvents } from '../economy/progress.js';
import { canPlay } from '../lives/lives.js';
import { equippedSkinId, findSkin, skinTexture, skinsEvents } from '../economy/skins.js';

// Main menu, meadow layout (art kit main_menu_meadow_pack, built by
// scripts/build_main_menu.py). The background is 894 × 1760 and covers the screen,
// its top at the screen's top (a short screen loses some of the path at the bottom);
// villages at the sides may be cut on tall phones, the stats never are.
// Sprites come at their size in this picture, so they share its scale.
const ART = { width: 894, height: 1760, crop: { y: 0, height: 1760 }, safe: [100, 794], anchor: 'top' };
// Layer top-left corners, picture px (the kit's layout.json). The hamster's feet are
// on the hill's crest (y 725), the shadow under them.
const LOGO = { x: 126, y: 266 };
const HAMSTER = { x: 372, y: 531 };
const SHADOW = { x: 377, y: 708 };
// A skin's look is its shop preview: the same body at the same scale on a 256×288
// canvas, with the menu hamster's top-left corner at (53,60) in it.
const SKIN_BODY = { x: 53, y: 60 };
const RAYS = { x: 522, y: 492 };
const BEST = { x: 120, y: 860, key: 'menu_stat_short' };
const PLAYED = { x: 416, y: 860, key: 'menu_stat_long' };
const START = { x: 137, y: 1478 };
const STATS_BOTTOM = 936;
// The meadow between the stats and Start holds the meta buttons: a column of up to
// META.slots square buttons at the right edge, from the top down. Only Skins (slot
// 0) exists; empty slots aren't drawn. Sizes are shares of the screen width (58 px,
// 14 px from the edge, 8 px apart on the 400 px layout); a short screen shrinks the
// buttons so all slots fit between the stats and Start, but never under MIN px.
const META = { slots: 4, size: 0.145, right: 0.035, gap: 0.02, top: 12, min: 44 };
const START_MARGIN = 14; // game px Start keeps from the screen's bottom on short screens
const STAT_TEXT = { size: 36, color: '#5B2C2B', fill: 0.86 }; // picture px; share of the badge
const FONT = 'Georgia, "Times New Roman", serif';
const PROGRESS_W = WIDTH * 0.9; // location progress bar, under the top row
const PROGRESS_GAP = 10;
const TEXTURES = {
  menu_bg: backgroundUrl,
  menu_logo: logoUrl,
  menu_hamster: hamsterUrl,
  menu_hamster_shadow: shadowUrl,
  menu_rays: raysUrl,
  menu_start: startUrl,
  menu_stat_short: badgeShortUrl,
  menu_stat_long: badgeLongUrl,
};
// the Skins icon comes with the Skins window's art (SkinsScene)
const SKINS_ICON = 'skins_meta_icon';

export default class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu');
  }

  static preload(scene) {
    Object.entries(TEXTURES).forEach(([key, url]) => scene.load.image(key, url));
  }

  create() {
    fitCamera(this);
    smoothTextures(this, Object.keys(TEXTURES));
    this.add.rectangle(CENTER_X, HEIGHT / 2, WIDTH, HEIGHT, COLORS.background);

    const art = fitArt(ART);
    art.place(this.add.image(0, 0, 'menu_bg'), 0, 0);
    art.place(this.add.image(0, 0, 'menu_logo'), LOGO.x, LOGO.y);

    // the hamster hops now and then, its shadow shrinking while it's up;
    // the attention rays flicker
    const shadow = art.place(this.add.image(0, 0, 'menu_hamster_shadow'), SHADOW.x, SHADOW.y);
    const hamster = art.place(this.add.image(0, 0, 'menu_hamster'), HAMSTER.x, HAMSTER.y);
    // wears the worn skin, and changes as soon as one is put on in the Skins window
    const dress = () => {
      const look = skinTexture(this, findSkin(equippedSkinId())?.previewRef);
      hamster.setTexture(look || 'menu_hamster');
      hamster.setOrigin(look ? SKIN_BODY.x / hamster.width : 0, look ? SKIN_BODY.y / hamster.height : 0);
    };
    dress();
    skinsEvents.on('change', dress);
    this.events.once('shutdown', () => skinsEvents.off('change', dress));
    const hop = { duration: 260, ease: 'Quad.easeOut', yoyo: true, repeat: -1, repeatDelay: 1400 };
    this.tweens.add({ targets: hamster, y: hamster.y - 20 * art.scale, ...hop });
    shadow.setOrigin(0.5).setPosition(shadow.x + shadow.displayWidth / 2, shadow.y + shadow.displayHeight / 2);
    this.tweens.add({ targets: shadow, scaleX: shadow.scaleX * 0.75, alpha: 0.6, ...hop });
    const rays = art.place(this.add.image(0, 0, 'menu_rays'), RAYS.x, RAYS.y);
    this.tweens.add({ targets: rays, alpha: 0.25, duration: 500, ease: 'Sine.easeInOut', yoyo: true, repeat: -1 });

    const best = Number(localStorage.getItem(BEST_SCORE_KEY) || 0);
    const sessions = Number(localStorage.getItem(SESSIONS_KEY) || 0);
    this.addStat(art, BEST, `Best: ${best}`);
    this.addStat(art, PLAYED, `Games played: ${sessions}`);

    addTopBar(this);
    // progress of the selected location; a tap opens the Locations window
    const bar = new LocationProgressBar(this, CENTER_X, 0, { size: 'wide', width: PROGRESS_W });
    bar.y = TOP_BAR_BOTTOM + PROGRESS_GAP + bar.displayHeightPx() / 2;
    const showProgress = () => {
      const { jumps, required } = getProgress();
      bar.setProgress(jumps, required);
    };
    showProgress();
    progressEvents.on('change', showProgress);
    this.events.once('shutdown', () => progressEvents.off('change', showProgress));
    bar.setSize(bar.frame.width, bar.frame.height).setInteractive({ useHandCursor: true });
    const barScale = bar.scale;
    bar.on('pointerdown', () => {
      this.tweens.killTweensOf(bar);
      bar.setScale(barScale);
      this.tweens.add({ targets: bar, scale: barScale * 0.97, duration: 70, yoyo: true });
    });
    bar.on('pointerup', () => this.scene.launch('Locations'));

    const start = this.addStartButton(art);
    this.addMetaButtons(art, start);
  }

  // The meta column at the right, between the stats and Start (see META).
  addMetaButtons(art, start) {
    const top = art.y(STATS_BOTTOM) + META.top;
    const room = start.y - META.top - top;
    const gap = WIDTH * META.gap;
    const size = Math.max(META.min, Math.min(WIDTH * META.size, (room - gap * (META.slots - 1)) / META.slots));
    const x = WIDTH - WIDTH * META.right - size / 2;
    const slotY = (i) => top + i * (size + gap) + size / 2;
    this.addMetaButton(SKINS_ICON, x, slotY(0), size, () => this.scene.launch('Skins'));
  }

  // A square menu button: lights up on hover, sinks when pressed.
  addMetaButton(key, x, y, size, onTap) {
    this.textures.get(key).setFilter(Phaser.Textures.FilterMode.LINEAR);
    const button = this.add.image(x, y, key).setInteractive({ useHandCursor: true });
    const scale = size / button.width;
    button.setScale(scale);
    button.on('pointerover', () => button.setTint(0xfff3dc));
    button.on('pointerout', () => button.clearTint().setScale(scale));
    button.on('pointerdown', () => button.setScale(scale * 0.92));
    button.on('pointerup', () => {
      button.setScale(scale);
      onTap();
    });
    return button;
  }

  // No lives: the "Out of lives" window instead of a game.
  startGame() {
    if (canPlay()) this.scene.start('Game');
    else this.scene.launch('NoLives');
  }

  // A blank stat badge with its text centred on it, shrunk if it runs long.
  addStat(art, { x, y, key }, label) {
    const badge = art.place(this.add.image(0, 0, key), x, y);
    const text = this.add.text(badge.x + badge.displayWidth / 2, badge.y + badge.displayHeight / 2, label, {
      fontFamily: FONT,
      fontSize: `${Math.round(STAT_TEXT.size * art.scale)}px`,
      color: STAT_TEXT.color,
      fontStyle: 'bold',
    }).setOrigin(0.5);
    const room = badge.displayWidth * STAT_TEXT.fill;
    if (text.width > room) text.setScale(room / text.width);
  }

  // Start sits low, on the path; a short screen pulls it up to stay whole.
  // Lights up on hover and sinks a little when pressed.
  addStartButton(art) {
    const button = art.place(this.add.image(0, 0, 'menu_start'), START.x, START.y)
      .setInteractive({ useHandCursor: true });
    button.y = Math.min(button.y, HEIGHT - button.displayHeight - START_MARGIN);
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
      this.startGame();
    });
    return button;
  }
}
