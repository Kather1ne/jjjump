import Phaser from 'phaser';
import snowflakeUrl from '../assets/effects/snowflake.png';
import { WIDTH, HEIGHT } from '../config.js';

const KEY = 'snowflake';

// Gentle side-to-side drift and a slow spin: each flake swings on its own phase
// and spins its own way (both taken from its random size, so no extra per-flake
// state is needed).
class Sway extends Phaser.GameObjects.Particles.ParticleProcessor {
  update(particle, delta, step) {
    particle.x += Math.sin(particle.lifeCurrent / 700 + particle.scaleX * 40) * 10 * step;
    particle.angle += (particle.scaleX - 0.42) * 300 * step;
  }
}

// Snow falling over a location's sky and under the tower (config.js, LOCATION_LOOKS
// `snow`). One emitter, one small texture: a few dozen flakes on screen are drawn
// in a single batch, so it costs next to nothing even on weak phones.
// `every` ms between flakes by day; at night (the screen's top edge above
// `nightFromRow` of the sky picture) they come `nightRate` times as often.
export default class Snowfall {
  static preload(scene) {
    scene.load.image(KEY, snowflakeUrl);
  }

  constructor(scene, { every, nightRate, nightFromRow }) {
    scene.textures.get(KEY).setFilter(Phaser.Textures.FilterMode.LINEAR); // flakes are scaled down
    this.every = every;
    this.nightRate = nightRate;
    this.nightFromRow = nightFromRow;
    this.night = false;

    this.emitter = scene.add.particles(0, 0, KEY, {
      x: { min: -10, max: WIDTH + 10 },
      y: -16,
      speedY: { min: 35, max: 75 },
      speedX: { min: -6, max: 6 },
      scale: { min: 0.25, max: 0.6 },
      alpha: { min: 0.55, max: 0.95 },
      rotate: { min: 0, max: 360 },
      lifespan: ((HEIGHT + 40) / 35) * 1000, // long enough for the slowest flake to cross the screen
      // gone as soon as it leaves the screen, so only visible flakes are kept
      deathZone: { type: 'onLeave', source: new Phaser.Geom.Rectangle(-30, -30, WIDTH + 60, HEIGHT + 60) },
      frequency: every,
    });
    this.emitter.addParticleProcessor(new Sway());
    this.emitter.fastForward(15000); // the screen starts already snowy
  }

  // topRow: the sky picture's row at the top of the screen (Background.topRowFor).
  // Flakes already falling keep falling, so the change shows gradually.
  setSkyTop(topRow) {
    const night = topRow <= this.nightFromRow;
    if (night === this.night) return;
    this.night = night;
    this.emitter.frequency = night ? this.every / this.nightRate : this.every;
  }
}
