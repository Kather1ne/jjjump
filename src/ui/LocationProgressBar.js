import { glyphRow, smoothEconomyArt } from './economyArt.js';

// Green progress bar toward the next location: "128/200" over a fill revealed left
// to right (never stretched), or the Finished state once the location is done.
// 'wide' sits in the menu, 'compact' under the game over popup.
// Frame, fill and finished art share one canvas; positions below are texture px
// (layout.json of the art kit × 0.6, see scripts/build_economy_ui.py).
const SIZES = {
  wide: { fillX: 15.6, fillWidth: 688.8, labelH: 0.36 },
  compact: { fillX: 13.2, fillWidth: 513.6, labelH: 0.38 },
};

export default class LocationProgressBar extends Phaser.GameObjects.Container {
  // x, y: the bar's centre; width: on-screen px.
  constructor(scene, x, y, { size = 'wide', width }) {
    super(scene, x, y);
    scene.add.existing(this);
    smoothEconomyArt(scene);
    this.layout = SIZES[size];
    this.frame = scene.add.image(0, 0, `eco_bar_${size}_frame`);
    this.setScale(width / this.frame.width);
    this.fill = scene.add.image(0, 0, `eco_bar_${size}_fill`);
    this.finishedArt = scene.add.image(0, 0, `eco_bar_${size}_finished`);
    this.label = scene.add.container(0, 0);
    this.add([this.frame, this.fill, this.label, this.finishedArt]);
    this.shown = null;
  }

  // On-screen height, px.
  displayHeightPx() {
    return this.frame.height * this.scale;
  }

  // required null: a location with no goal yet, shown as Finished.
  setProgress(jumps, required) {
    const value = required ? Math.min(Math.round(jumps), required) : 0;
    const key = `${value}/${required}`;
    if (key === this.shown) return this;
    this.shown = key;
    const finished = !required || value >= required;
    this.frame.setVisible(!finished);
    this.fill.setVisible(!finished && value > 0);
    this.label.setVisible(!finished);
    this.finishedArt.setVisible(finished);
    if (finished) return this;

    const { fillX, fillWidth, labelH } = this.layout;
    this.fill.setCrop(0, 0, fillX + fillWidth * (value / required), this.fill.height);
    // the text is centred on the whole bar, not on the filled part
    this.label.removeAll(true);
    const row = glyphRow(this.scene, key, this.frame.height * labelH);
    row.items.forEach((item) => {
      item.x -= row.width / 2;
      this.label.add(item);
    });
    return this;
  }

  // Counts up from one value to another; reaching `required` turns the bar to
  // Finished with a little pop.
  animate(from, to, required, { delay = 0, duration = 900 } = {}) {
    this.setProgress(from, required);
    if (!required || to <= from) return;
    const counter = { value: from };
    this.scene.tweens.add({
      targets: counter,
      value: to,
      delay,
      duration,
      ease: 'Quad.easeOut',
      onUpdate: () => this.setProgress(counter.value, required),
      onComplete: () => {
        this.setProgress(to, required);
        if (to < required) return;
        const scale = this.scale;
        this.scene.tweens.add({ targets: this, scale: scale * 1.08, duration: 140, yoyo: true, ease: 'Quad.easeOut' });
      },
    });
  }
}
