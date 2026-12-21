import { WIDTH, HEIGHT, CENTER_X, RES, BASE_SKIN_ID, BASE_SKIN_ART, fitCamera } from '../config.js';
import { smoothTextures } from '../ui/artLayout.js';
import { smoothEconomyArt } from '../ui/economyArt.js';
import { addTopBar } from '../ui/TopBar.js';
import { getCoins, coinsEvents } from '../economy/coins.js';
import {
  visibleCatalog,
  isOwned,
  equippedSkinId,
  priceOf,
  skinTexture,
  buySkin,
  equipSkin,
  skinsEvents,
} from '../economy/skins.js';

// "Skins" window, opened over the main menu by its hanger icon. The menu dims and
// takes no taps (a tap on the dimming doesn't close the window either); X or Esc
// closes it, back to the same menu.
// Left: the hamster on the podium wearing the card picked on the right. Right: two
// columns of cards, scrolled by dragging (or the wheel). A tap on a card only tries
// the skin on: nothing is saved until Buy or Equip. Bottom: one button, its label
// from the picked skin (see updateButton). Buying puts the skin on at once; the
// window stays open. Trying on a skin and closing leaves the worn one as it was.
// Lives and coins stay lit above the dimming, so the balance is in sight.
//
// The catalog is empty for now (SKINS in config.js): the window says
// "No skins available yet", shows the original hamster and a dimmed Buy. Once there
// are skins, the original hamster is the first card, owned and free to put back on.
//
// Art: src/assets/skins_ui, built by scripts/build_skins_ui.py. Every position
// below is in the window's reference px (the kit's layout.json, window 992 x 1586);
// the whole window is one container scaled to the screen.
const WINDOW = { width: 992, height: 1586, maxShare: 0.9 };
const OVERLAY_ALPHA = 0.65;
const TITLE = { x: 497.5, y: 326, size: 72, text: 'Skins' };
const CLOSE = { x: 800, y: 270, size: 126 };
const STAGE = { x: 98, y: 610 };
// the kit's box is 280 x 366; the hamster fills it only up to `fill`, so the mirror
// still shows behind it
const PREVIEW = { width: 280, height: 366, fill: 0.72, feetX: 272, feetY: 1011 };
// skin previews share a 256×288 canvas, feet at (128,250), with the body as big as
// the menu hamster (150×194): scaled like it, every skin keeps the same body size
const PREVIEW_ART = { feetY: 250 / 288, bodyWidth: 150, bodyHeight: 194 };
const CATALOG = { x: 535, y: 545, width: 342, height: 680 };
const CARD = { size: 165, columnGap: 12, rowGap: 14 };
const THUMB = { x: 0.12, y: 0.1, width: 0.76, height: 0.73 }; // share of the card
const BUTTON = { x: 166, y: 1375, width: 660, height: 162, size: 66, disabledAlpha: 0.62 };
const BUTTON_CONTENT = { x: 496, y: 1456, coin: 70, gap: 18 }; // centre of the content rect
const FEEDBACK = { x: 702.5, y: 1271, width: 345, size: 32 };
const EMPTY = { size: 40, text: 'No skins available yet' };
const CREAM = '#FFF0CE';
const OUTLINE = '#562B16';
const BODY = '#71411F';
const FONT = 'Georgia, "Times New Roman", serif';
const TAP_SLOP = 8; // screen px a press may move and still be a tap

const TEXTURES = Object.fromEntries(
  Object.entries(import.meta.glob('../assets/skins_ui/*.{png,webp}', { eager: true, import: 'default' }))
    .map(([path, url]) => [`skins_${path.match(/([\w]+)\.\w+$/)[1]}`, url]),
);

const MESSAGES = {
  coins: 'Not enough coins',
  unavailable: 'Price unavailable',
  failed: 'Purchase failed. Try again.',
  'price-changed': 'The price has changed. Tap Buy again.',
  equipFailed: 'Could not equip skin.',
};

export default class SkinsScene extends Phaser.Scene {
  constructor() {
    super('Skins');
  }

  static preload(scene) {
    Object.entries(TEXTURES).forEach(([key, url]) => scene.load.image(key, url));
  }

  create() {
    fitCamera(this);
    smoothTextures(this, Object.keys(TEXTURES));
    smoothEconomyArt(this);
    this.busy = false;
    this.message = null;

    // the dimming catches every tap, so the menu underneath doesn't react
    const overlay = this.add.rectangle(CENTER_X, HEIGHT / 2, WIDTH, HEIGHT, 0x000000, OVERLAY_ALPHA).setInteractive();

    const scale = Math.min((WIDTH * WINDOW.maxShare) / WINDOW.width, (HEIGHT * WINDOW.maxShare) / WINDOW.height);
    this.winScale = scale;
    const left = (WIDTH - WINDOW.width * scale) / 2;
    const top = (HEIGHT - WINDOW.height * scale) / 2;
    const win = this.add.container(left, top).setScale(scale);
    this.win = win;

    // draw order: frame, stage, hamster, catalog, title, X, button, feedback
    win.add(this.add.image(0, 0, 'skins_shop_frame').setOrigin(0));
    win.add(this.add.image(STAGE.x, STAGE.y, 'skins_dressing_stage').setOrigin(0));
    this.preview = this.add.image(PREVIEW.feetX, PREVIEW.feetY, 'menu_hamster').setOrigin(0.5, 1);
    win.add(this.preview);
    this.addCatalog(win, left, top, scale);
    win.add(this.text(TITLE.x, TITLE.y, TITLE.text, TITLE.size, CREAM, true));
    this.addCloseButton(win);
    this.addButton(win);
    this.feedback = this.text(FEEDBACK.x, FEEDBACK.y, '', FEEDBACK.size, BODY)
      .setWordWrapWidth(FEEDBACK.width)
      .setAlign('center');
    win.add(this.feedback);

    addTopBar(this, { overlay: true });

    // open on the worn skin if it's on show, else on the first card
    const ids = this.items.map((item) => item.id);
    this.select(ids.includes(equippedSkinId()) ? equippedSkinId() : ids[0] ?? null);
    this.scrollToItem(this.selected);

    const onChange = () => this.refresh();
    coinsEvents.on('change', onChange);
    skinsEvents.on('change', onChange);
    this.input.keyboard?.on('keydown-ESC', () => this.close());
    this.events.once('shutdown', () => {
      coinsEvents.off('change', onChange);
      skinsEvents.off('change', onChange);
    });

    overlay.setAlpha(0);
    win.setAlpha(0);
    this.tweens.add({ targets: overlay, alpha: 1, duration: 200 });
    this.tweens.add({ targets: win, alpha: 1, duration: 260, ease: 'Quad.easeOut' });
  }

  // Text inside the scaled window, rasterised at its on-screen size.
  text(x, y, value, size, color, outlined = false) {
    const style = { fontFamily: FONT, fontSize: `${size}px`, fontStyle: 'bold', color };
    if (outlined) Object.assign(style, { stroke: OUTLINE, strokeThickness: Math.round(size / 8) });
    return this.add.text(x, y, value, style).setOrigin(0.5).setResolution(RES * this.winScale);
  }

  // ---- catalog ----

  addCatalog(win, left, top, scale) {
    const skins = visibleCatalog();
    // the original hamster comes first once there is anything to choose from
    const entries = skins.length ? [{ id: BASE_SKIN_ID, base: true }, ...skins] : [];
    this.list = this.add.container(CATALOG.x, CATALOG.y);
    win.add(this.list);
    const step = CARD.size + CARD.rowGap;
    this.items = entries.map((entry, i) => {
      const x = (i % 2) * (CARD.size + CARD.columnGap);
      const y = Math.floor(i / 2) * step;
      return this.addCard(entry, x, y);
    });
    const rows = Math.ceil(entries.length / 2);
    const contentHeight = rows ? rows * CARD.size + (rows - 1) * CARD.rowGap : 0;
    this.maxScroll = Math.max(0, contentHeight - CATALOG.height);
    this.scroll = 0;

    // cards show only inside the catalog area (mask in game px)
    const maskShape = this.make.graphics({ add: false });
    maskShape.fillStyle(0xffffff).fillRect(
      left + CATALOG.x * scale, top + CATALOG.y * scale, CATALOG.width * scale, CATALOG.height * scale,
    );
    this.list.setMask(maskShape.createGeometryMask());

    this.empty = this.text(CATALOG.x + CATALOG.width / 2, CATALOG.y + CATALOG.height / 2, EMPTY.text, EMPTY.size, BODY)
      .setWordWrapWidth(CATALOG.width - 40)
      .setAlign('center')
      .setVisible(!entries.length);
    win.add(this.empty);

    // drag to scroll; a press that hardly moves is a tap on a card
    const zone = this.add.zone(CATALOG.x, CATALOG.y, CATALOG.width, CATALOG.height).setOrigin(0).setInteractive();
    win.add(zone);
    zone.on('pointerdown', (pointer) => {
      this.tweens.killTweensOf(this);
      this.drag = { startY: pointer.y, startScroll: this.scroll, moved: false };
    });
    this.input.on('pointermove', (pointer) => {
      if (!this.drag || !pointer.isDown) return;
      const dy = (pointer.y - this.drag.startY) / RES; // game px
      if (Math.abs(dy) > TAP_SLOP) this.drag.moved = true;
      if (this.drag.moved) this.setScroll(this.drag.startScroll - dy / this.winScale);
    });
    this.input.on('pointerup', (pointer) => {
      const drag = this.drag;
      this.drag = null;
      if (drag && !drag.moved) this.tapAt(pointer);
    });
    zone.on('wheel', (pointer, dx, dy) => this.setScroll(this.scroll + dy / this.winScale));
  }

  addCard(entry, x, y) {
    const card = this.add.container(x, y);
    const back = this.add.image(0, 0, 'skins_skin_card_default').setOrigin(0);
    card.add(back);
    const thumbKey = skinTexture(this, (entry.base ? BASE_SKIN_ART : entry).thumbnailRef) || (entry.base ? 'menu_hamster' : null);
    if (thumbKey) {
      const box = {
        x: THUMB.x * CARD.size,
        y: THUMB.y * CARD.size,
        width: THUMB.width * CARD.size,
        height: THUMB.height * CARD.size,
      };
      const thumb = this.add.image(box.x + box.width / 2, box.y + box.height / 2, thumbKey);
      thumb.setScale(Math.min(box.width / thumb.width, box.height / thumb.height));
      card.add(thumb);
    }
    this.list.add(card);
    return { id: entry.id, skin: entry.base ? null : entry, x, y, back };
  }

  setScroll(value) {
    this.scroll = Phaser.Math.Clamp(value, 0, this.maxScroll);
    this.list.y = CATALOG.y - this.scroll;
  }

  // Scrolls just enough for a card to show whole.
  scrollToItem(id) {
    const item = this.items.find((it) => it.id === id);
    if (!item) return;
    if (item.y < this.scroll) this.setScroll(item.y);
    else if (item.y + CARD.size > this.scroll + CATALOG.height) this.setScroll(item.y + CARD.size - CATALOG.height);
  }

  // A tap inside the catalog: which card is under it?
  tapAt(pointer) {
    if (this.busy) return;
    const localX = (pointer.worldX - this.win.x) / this.winScale - CATALOG.x;
    const localY = (pointer.worldY - this.win.y) / this.winScale - CATALOG.y;
    if (localY < 0 || localY > CATALOG.height) return;
    const y = localY + this.scroll;
    const hit = this.items.find((it) => localX >= it.x && localX <= it.x + CARD.size && y >= it.y && y <= it.y + CARD.size);
    if (hit && hit.id !== this.selected) this.select(hit.id);
  }

  // Tries a skin on: card frame, podium and button change together.
  select(id) {
    this.selected = id;
    this.message = null;
    this.items.forEach((it) => it.back.setTexture(it.id === id ? 'skins_skin_card_selected' : 'skins_skin_card_default'));
    const item = this.items.find((it) => it.id === id);
    const art = skinTexture(this, (item?.skin ?? BASE_SKIN_ART).previewRef);
    // skin art: one body scale, feet on the podium; no art: the menu hamster fits the box
    const fit = art
      ? { w: PREVIEW_ART.bodyWidth, h: PREVIEW_ART.bodyHeight }
      : { w: this.textures.get('menu_hamster').source[0].width, h: this.textures.get('menu_hamster').source[0].height };
    this.preview.setTexture(art || 'menu_hamster').setOrigin(0.5, art ? PREVIEW_ART.feetY : 1);
    this.previewScale = PREVIEW.fill * Math.min(PREVIEW.width / fit.w, PREVIEW.height / fit.h);
    this.preview.setScale(this.previewScale);
    this.refresh();
  }

  // ---- the button ----

  addButton(win) {
    this.button = this.add.image(BUTTON.x + BUTTON.width / 2, BUTTON.y + BUTTON.height / 2, 'skins_purchase_button')
      .setInteractive({ useHandCursor: true });
    this.buttonContent = this.add.container(BUTTON_CONTENT.x, BUTTON_CONTENT.y);
    this.buttonLabel = this.text(0, 0, '', BUTTON.size, CREAM, true);
    this.buttonCoin = this.add.image(0, 0, 'eco_coin');
    this.buttonCoin.setScale(BUTTON_CONTENT.coin / this.buttonCoin.height);
    this.buttonPrice = this.text(0, 0, '', BUTTON.size, CREAM, true);
    this.buttonContent.add([this.buttonLabel, this.buttonCoin, this.buttonPrice]);
    win.add([this.button, this.buttonContent]);

    const restY = this.button.y;
    this.button.on('pointerover', () => this.button.setTint(0xfff3dc));
    this.button.on('pointerout', () => {
      this.button.clearTint();
      this.button.y = restY;
      this.buttonContent.y = BUTTON_CONTENT.y;
    });
    this.button.on('pointerdown', () => {
      this.button.y = restY + 4;
      this.buttonContent.y = BUTTON_CONTENT.y + 4;
    });
    this.button.on('pointerup', () => {
      this.button.y = restY;
      this.buttonContent.y = BUTTON_CONTENT.y;
      this.press();
    });
  }

  // The button's state for the picked skin:
  //   not owned, priced, enough coins -> Buy + coin + price, active
  //   not owned, priced, short        -> the same, dimmed, "Not enough coins"
  //   not owned, no price             -> Buy, dimmed, "Price unavailable"
  //   owned, not worn                 -> Equip, active
  //   worn                            -> Equipped, dimmed
  //   nothing to pick                 -> Buy, dimmed
  buttonState() {
    const item = this.items.find((it) => it.id === this.selected);
    if (!item) return { label: 'Buy', active: false };
    if (item.id === equippedSkinId()) return { label: 'Equipped', active: false };
    if (isOwned(item.id)) return { label: 'Equip', active: true, action: 'equip' };
    const price = priceOf(item.skin);
    if (price === null) return { label: 'Buy', active: false, note: MESSAGES.unavailable };
    const enough = getCoins() >= price;
    return { label: 'Buy', price, active: enough, action: 'buy', note: enough ? null : MESSAGES.coins };
  }

  refresh() {
    const state = this.buttonState();
    this.state = state;
    this.buttonLabel.setText(state.label);
    const hasPrice = state.price !== undefined;
    this.buttonCoin.setVisible(hasPrice);
    this.buttonPrice.setVisible(hasPrice).setText(hasPrice ? String(state.price) : '');
    // label, coin and price centred as one group
    const coinW = hasPrice ? this.buttonCoin.displayWidth : 0;
    const parts = hasPrice
      ? [this.buttonLabel.width, coinW, this.buttonPrice.width]
      : [this.buttonLabel.width];
    const total = parts.reduce((a, b) => a + b, 0) + (parts.length - 1) * BUTTON_CONTENT.gap;
    let x = -total / 2;
    this.buttonLabel.x = x + this.buttonLabel.width / 2;
    x += this.buttonLabel.width + BUTTON_CONTENT.gap;
    if (hasPrice) {
      this.buttonCoin.x = x + coinW / 2;
      x += coinW + BUTTON_CONTENT.gap;
      this.buttonPrice.x = x + this.buttonPrice.width / 2;
    }

    const active = state.active && !this.busy;
    this.button.setAlpha(active ? 1 : BUTTON.disabledAlpha);
    this.buttonContent.setAlpha(active ? 1 : BUTTON.disabledAlpha);
    if (active) this.button.setInteractive({ useHandCursor: true });
    else this.button.disableInteractive().clearTint();
    this.feedback.setText(this.message ?? state.note ?? '');
  }

  press() {
    const state = this.state;
    if (this.busy || !state?.active) return;
    this.busy = true;
    const id = this.selected;
    this.message = null;
    if (state.action === 'buy') {
      const result = buySkin(id, state.price);
      if (!result.ok) this.message = MESSAGES[result.reason] ?? MESSAGES.failed;
    } else if (state.action === 'equip') {
      if (!equipSkin(id)) this.message = MESSAGES.equipFailed;
    }
    this.busy = false;
    this.refresh();
  }

  addCloseButton(win) {
    const close = this.add.image(CLOSE.x + CLOSE.size / 2, CLOSE.y + CLOSE.size / 2, 'skins_close_button')
      .setInteractive({ useHandCursor: true });
    close.on('pointerover', () => close.setTint(0xfff3dc));
    close.on('pointerout', () => close.clearTint().setScale(1));
    close.on('pointerdown', () => close.setScale(0.92));
    close.on('pointerup', () => this.close());
    win.add(close);
  }

  close() {
    if (this.busy) return;
    this.scene.stop();
  }
}
