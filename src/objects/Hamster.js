import { gameplayLook } from '../economy/skins.js';

const FRAME = {
  JUMP: 0,
  STAND: 1,
  LAND: 2,
};

const BASE_FRAME = 72; // the original hamster's frame; sizes are given for it
const PHASE_STEP = 100; // ms between cloth shapes in the air
const LAND_SETTLE = 100; // ms the cloth keeps its landing shape

export default class Hamster extends Phaser.GameObjects.Container {
  constructor(scene, x, y) {
    super(scene, x, y);

    // the worn skin, or the original hamster. A skin frame is larger (96 px, room
    // for hats and capes) with the same body in its middle, so it is scaled like
    // the 72 px one and the body keeps its size; the hitbox is the same for all.
    this.look = gameplayLook(scene);
    this.pose = FRAME.STAND;
    this.phase = 0;
    this.sprite = scene.add.sprite(0, 0, this.look.texture, this.frameIndex());
    this.setSpriteSize(BASE_FRAME);

    // Размер персонажа для игровой логики.
    this.setSize(52, 60);

    this.add(this.sprite);
    scene.add.existing(this);
    this.once('destroy', () => this.stopCloth());
  }

  // On-screen size of the body's 72 px frame (the debug panel tunes it).
  setSpriteSize(size) {
    const scale = size / BASE_FRAME;
    this.sprite.setDisplaySize(this.look.frame * scale, this.look.frame * scale);
  }

  frameIndex() {
    return this.phase * 3 + this.pose;
  }

  show(pose, phase) {
    this.pose = pose;
    this.phase = phase;
    this.sprite.setFrame(this.frameIndex());
  }

  // Cloth timers run on the scene clock, so they stop with a pause.
  stopCloth() {
    this.clothTimer?.remove();
    this.clothTimer = null;
  }

  stand() {
    this.stopCloth();
    this.show(FRAME.STAND, 0);
  }

  jump() {
    this.stopCloth();
    const phases = this.look.jumpPhases;
    this.show(FRAME.JUMP, phases[0]);
    if (phases.length < 2) return;
    let step = 0;
    this.clothTimer = this.scene.time.addEvent({
      delay: PHASE_STEP,
      loop: true,
      callback: () => {
        step = (step + 1) % phases.length;
        this.show(this.pose, phases[step]);
      },
    });
  }

  land() {
    this.stopCloth();
    this.show(FRAME.LAND, this.look.landPhase);
    if (this.look.landPhase === 0) return;
    this.clothTimer = this.scene.time.delayedCall(LAND_SETTLE, () => {
      this.clothTimer = null;
      this.show(this.pose, 0);
    });
  }
}
