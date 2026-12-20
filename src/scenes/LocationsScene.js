import { WIDTH, HEIGHT, CENTER_X, RES, LOCATIONS, fitCamera } from '../config.js';
import { smoothTextures } from '../ui/artLayout.js';
import LocationProgressBar from '../ui/LocationProgressBar.js';
import {
  getProgress,
  isUnlocked,
  progressEvents,
  selectedLocation,
  selectLocation,
} from '../economy/progress.js';

// "Locations" window, opened over the main menu by a tap on its progress bar.
// The menu dims and takes no taps; X closes the window. A carousel shows the
// locations (Village, Christmas Village, then a Coming Soon card): two cards whole
// and the edge of the next, scrolled by dragging and snapped to its stops, with a
// dot per stop. A tap (not a drag) on an open card selects that location at once:
// the Current badge moves, the choice is saved and the menu's bar follows. The
// window stays open; the game starts from Start in the menu.
// Under the cards: progress of the selected location toward the next one, the same
// figures as the menu's bar.
//
// Art: src/assets/locations, built by scripts/build_locations_ui.py. Every position
// below is in the window's reference px (the kit's layout.json, window 1185 px wide);
// the whole window is one container scaled to the screen.
const WINDOW = { width: 1185, height: 1327, peek: 128 }; // the hamster peeks 128 px above
const SCREEN_SHARE = 918 / 894; // the window is a little wider than the screen
const CENTER_Y = 0.52; // window centre, share of the screen height
// the hamster sits on the roof ridge (the kit had it floating 32 px higher)
const HAMSTER = { x: 454, y: -128 };
const RAYS = { x: 692, y: -122 };
const CLOSE = { x: 1014, y: 203, size: 122 };
const VIEWPORT = { x: 155, y: 430, width: 885, height: 456 };
const CARD = { width: 380, height: 454, gap: 22 };
// names wider than `wrap` go on two lines, like Christmas Village in the kit's previews
const CARD_LABEL = { x: 27, y: 285, width: 326, height: 71, size: 35, wrap: 270 };
const LOCK = { x: 132, y: 99 };
const CURRENT = { x: 81, y: 354 };
const DOTS = { x: 592, y: 909, size: 24, gap: 12 };
const DIVIDER = { x: 325, y: 929 };
const PROGRESS_TITLE = { x: 593, y: 1024, size: 40 };
const PROGRESS_BAR = { x: 592.5, y: 1088.5, width: 691 };
const NO_NEXT = { x: 593, y: 1057, size: 40, text: 'More locations coming soon!' };
const TEXT_COLOR = '#713214';
const FONT = 'Georgia, "Times New Roman", serif';
const OVERLAY_ALPHA = 0.78; // the menu behind is dimmed well down, so it doesn't distract
const TAP_SLOP = 8; // screen px a press may move and still be a tap
const COMING_SOON = 'coming_soon';

const TEXTURES = Object.fromEntries(
  Object.entries(import.meta.glob('../assets/locations/*.{png,webp}', { eager: true, import: 'default' }))
    .map(([path, url]) => [`loc_${path.match(/([\w]+)\.\w+$/)[1]}`, url]),
);
const CARD_ART = { village: 'loc_card_village', christmas: 'loc_card_christmas', [COMING_SOON]: 'loc_card_coming_soon' };

export default class LocationsScene extends Phaser.Scene {
  constructor() {
    super('Locations');
  }

  static preload(scene) {
    Object.entries(TEXTURES).forEach(([key, url]) => scene.load.image(key, url));
  }

  create() {
    fitCamera(this);
    smoothTextures(this, Object.keys(TEXTURES));
    // the dimming catches every tap, so the menu underneath doesn't react
    const overlay = this.add.rectangle(CENTER_X, HEIGHT / 2, WIDTH, HEIGHT, 0x000000, OVERLAY_ALPHA).setInteractive();

    // one scale for the window: as wide as in the layout, but never taller than fits
    const scale = Math.min(
      (WIDTH * SCREEN_SHARE) / WINDOW.width,
      (HEIGHT - 16) / (WINDOW.height + WINDOW.peek),
    );
    this.winScale = scale;
    const left = (WIDTH - WINDOW.width * scale) / 2;
    let top = HEIGHT * CENTER_Y - (WINDOW.height * scale) / 2;
    top = Phaser.Math.Clamp(top, WINDOW.peek * scale + 8, HEIGHT - WINDOW.height * scale - 8);
    const win = this.add.container(left, top).setScale(scale);
    this.win = win;

    win.add(this.add.image(0, 0, 'loc_window_frame').setOrigin(0));
    const rays = this.add.image(RAYS.x, RAYS.y, 'loc_attention_rays').setOrigin(0);
    win.add([rays, this.add.image(HAMSTER.x, HAMSTER.y, 'loc_hamster_peek').setOrigin(0)]);
    this.tweens.add({ targets: rays, alpha: 0.25, duration: 500, ease: 'Sine.easeInOut', yoyo: true, repeat: -1 });

    this.addCarousel(win, left, top, scale);
    this.addProgress(win);
    this.addCloseButton(win);

    this.refresh();
    const onChange = () => this.refresh();
    progressEvents.on('change', onChange);
    this.events.once('shutdown', () => progressEvents.off('change', onChange));

    // dim in, the window fades in (it doesn't move: the carousel's mask is fixed)
    overlay.setAlpha(0);
    win.setAlpha(0);
    this.tweens.add({ targets: overlay, alpha: 1, duration: 200 });
    this.tweens.add({ targets: win, alpha: 1, duration: 260, ease: 'Quad.easeOut' });
  }

  // Text sits in the scaled window: rasterise it at its on-screen size, so it is
  // neither blurry nor shrunk with jagged edges.
  textResolution() {
    return RES * this.winScale;
  }

  // ---- carousel ----

  addCarousel(win, left, top, scale) {
    const ids = [...LOCATIONS.map((loc) => loc.id), COMING_SOON];
    const step = CARD.width + CARD.gap;
    const contentWidth = ids.length * CARD.width + (ids.length - 1) * CARD.gap;
    this.maxScroll = Math.max(0, contentWidth - VIEWPORT.width);
    // stops: each card's start, held within the scroll range (repeats dropped)
    this.stops = [...new Set(ids.map((_, i) => Math.min(i * step, this.maxScroll)))];

    this.strip = this.add.container(VIEWPORT.x, VIEWPORT.y);
    win.add(this.strip);
    this.cards = ids.map((id, i) => this.addCard(id, i * step));

    // the strip shows only inside the viewport (mask in game px)
    const maskShape = this.make.graphics({ add: false });
    maskShape.fillStyle(0xffffff).fillRect(
      left + VIEWPORT.x * scale, top + VIEWPORT.y * scale, VIEWPORT.width * scale, VIEWPORT.height * scale,
    );
    this.strip.setMask(maskShape.createGeometryMask());

    this.dots = this.stops.map((_, i) => {
      const x = DOTS.x + (i - (this.stops.length - 1) / 2) * (DOTS.size + DOTS.gap);
      const dot = this.add.image(x, DOTS.y, 'loc_dot_inactive');
      win.add(dot);
      return dot;
    });
    this.dots.forEach((dot) => dot.setVisible(this.stops.length > 1));

    // open with the selected location in view
    const index = ids.indexOf(selectedLocation());
    this.setScroll(Phaser.Math.Clamp(index * step, 0, this.maxScroll));

    // drag to scroll; a press that hardly moves is a tap on a card
    const zone = this.add.zone(VIEWPORT.x, VIEWPORT.y, VIEWPORT.width, VIEWPORT.height)
      .setOrigin(0)
      .setInteractive();
    win.add(zone);
    zone.on('pointerdown', (pointer) => {
      this.tweens.killTweensOf(this);
      this.drag = { startX: pointer.x, startScroll: this.scroll, moved: false };
    });
    this.input.on('pointermove', (pointer) => {
      if (!this.drag || !pointer.isDown) return;
      const dx = (pointer.x - this.drag.startX) / RES; // game px
      if (Math.abs(dx) > TAP_SLOP) this.drag.moved = true;
      if (this.drag.moved) this.setScroll(this.drag.startScroll - dx / this.winScale);
    });
    this.input.on('pointerup', (pointer) => {
      const drag = this.drag;
      this.drag = null;
      if (!drag) return;
      if (drag.moved) {
        // settle on the stop in the direction of the drag
        const dir = Math.sign(this.scroll - drag.startScroll);
        const target = dir > 0
          ? this.stops.find((s) => s >= this.scroll) ?? this.maxScroll
          : [...this.stops].reverse().find((s) => s <= this.scroll) ?? 0;
        this.scrollTo(target);
        return;
      }
      this.tapAt(pointer);
    });
  }

  addCard(id, x) {
    const card = this.add.container(x, 0);
    card.add(this.add.image(0, 0, CARD_ART[id]).setOrigin(0));
    if (id !== COMING_SOON) {
      const name = LOCATIONS.find((loc) => loc.id === id).name;
      card.add(this.add.text(CARD_LABEL.x + CARD_LABEL.width / 2, CARD_LABEL.y + CARD_LABEL.height / 2, name, {
        fontFamily: FONT,
        fontSize: `${CARD_LABEL.size}px`,
        fontStyle: 'bold',
        color: TEXT_COLOR,
        align: 'center',
        lineSpacing: -8,
        wordWrap: { width: CARD_LABEL.wrap },
      }).setOrigin(0.5).setResolution(this.textResolution()));
    }
    const overlay = this.add.image(0, 0, 'loc_card_locked_overlay').setOrigin(0);
    const lock = this.add.image(LOCK.x, LOCK.y, 'loc_lock').setOrigin(0);
    const current = this.add.image(CURRENT.x, CURRENT.y, 'loc_current_badge').setOrigin(0);
    card.add([overlay, lock, current]);
    this.strip.add(card);
    return { id, x, card, overlay, lock, current };
  }

  setScroll(value) {
    this.scroll = Phaser.Math.Clamp(value, 0, this.maxScroll);
    this.strip.x = VIEWPORT.x - this.scroll;
    // the dot of the nearest stop is lit
    let nearest = 0;
    this.stops.forEach((s, i) => {
      if (Math.abs(s - this.scroll) < Math.abs(this.stops[nearest] - this.scroll)) nearest = i;
    });
    this.dots.forEach((dot, i) => dot.setTexture(i === nearest ? 'loc_dot_active' : 'loc_dot_inactive'));
  }

  scrollTo(target) {
    const state = { value: this.scroll };
    this.tweens.add({
      targets: state,
      value: target,
      duration: 220,
      ease: 'Quad.easeOut',
      onUpdate: () => this.setScroll(state.value),
    });
  }

  // A tap inside the viewport: which card is under it? Open locations get selected.
  tapAt(pointer) {
    // game px -> window px -> strip px (the strip moves inside the scaled window)
    const localX = (pointer.worldX - this.win.x) / this.winScale - this.strip.x;
    const hit = this.cards.find((c) => localX >= c.x && localX <= c.x + CARD.width);
    if (!hit || hit.id === COMING_SOON || !isUnlocked(hit.id)) return;
    if (!selectLocation(hit.id)) return;
    this.tweens.add({ targets: hit.current, scale: { from: 0.8, to: 1 }, duration: 180, ease: 'Back.easeOut' });
  }

  // ---- progress under the cards ----

  addProgress(win) {
    win.add(this.add.image(DIVIDER.x, DIVIDER.y, 'loc_paw_divider').setOrigin(0));
    const style = (size) => ({ fontFamily: FONT, fontSize: `${size}px`, fontStyle: 'bold', color: TEXT_COLOR });
    this.progressTitle = this.add.text(PROGRESS_TITLE.x, PROGRESS_TITLE.y, '', style(PROGRESS_TITLE.size))
      .setOrigin(0.5)
      .setResolution(this.textResolution());
    this.bar = new LocationProgressBar(this, PROGRESS_BAR.x, PROGRESS_BAR.y, { size: 'compact', width: PROGRESS_BAR.width });
    this.noNext = this.add.text(NO_NEXT.x, NO_NEXT.y, NO_NEXT.text, style(NO_NEXT.size))
      .setOrigin(0.5)
      .setResolution(this.textResolution());
    win.add([this.progressTitle, this.bar, this.noNext]);
  }

  // Card states and the progress line, from the saved state.
  refresh() {
    const selected = selectedLocation();
    this.cards.forEach(({ id, overlay, lock, current }) => {
      const locked = id !== COMING_SOON && !isUnlocked(id);
      overlay.setVisible(locked);
      lock.setVisible(locked);
      current.setVisible(id === selected);
    });

    const progress = getProgress(selected);
    const hasGoal = !!progress.next;
    this.progressTitle.setVisible(hasGoal);
    this.bar.setVisible(hasGoal);
    this.noNext.setVisible(!hasGoal);
    if (!hasGoal) return;
    this.progressTitle.setText(progress.finished ? `${progress.next.name} unlocked` : `Unlock ${progress.next.name}`);
    this.bar.setProgress(progress.jumps, progress.required);
  }

  addCloseButton(win) {
    const close = this.add.image(CLOSE.x + CLOSE.size / 2, CLOSE.y + CLOSE.size / 2, 'loc_close_button')
      .setInteractive({ useHandCursor: true });
    close.on('pointerover', () => close.setTint(0xfff3dc));
    close.on('pointerout', () => close.clearTint().setScale(1));
    close.on('pointerdown', () => close.setScale(0.92));
    close.on('pointerup', () => this.scene.stop());
    win.add(close);
  }
}
