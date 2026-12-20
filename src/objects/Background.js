import sky0 from '../assets/background/sky_0.webp';
import sky1 from '../assets/background/sky_1.webp';
import christmasSky0 from '../assets/background/christmas/sky_0.webp';
import christmasSky1 from '../assets/background/christmas/sky_1.webp';
import { WIDTH, HEIGHT } from '../config.js';
import { selectedLocation } from '../economy/progress.js';
import NightSky from './NightSky.js';

// Each location has its own sky: one tall picture (400 x 4000, the village at the
// bottom, the top of the sky at the top), cut into strips no taller than 2000 px
// so it fits the texture size limit on phones. Strips go top to bottom.
// Village: meadow -> clouds -> sunset -> space, where the sky stops.
// Christmas Village: snowy village and day sky -> nightfall, stars, aurora, and
// then an endless night (NightSky.js) in the picture's top colour, `night`.
const SKIES = {
  village: {
    strips: [
      { key: 'sky_0', url: sky0 },
      { key: 'sky_1', url: sky1 },
    ],
  },
  christmas: {
    strips: [
      { key: 'christmas_sky_0', url: christmasSky0 },
      { key: 'christmas_sky_1', url: christmasSky1 },
    ],
    night: 0x0b0d44,
  },
};

// How far the sky has scrolled up (px) once the view has climbed `blocks` blocks:
// linear between a location's sky keyframes (config.js, LOCATION_LOOKS), and past
// the last one at the last segment's rate.
export function skyClimbFor(blocks, keyframes) {
  let i = 1;
  while (i < keyframes.length - 1 && blocks > keyframes[i][0]) i += 1;
  const [b0, c0] = keyframes[i - 1];
  const [b1, c1] = keyframes[i];
  return c0 + ((blocks - b0) * (c1 - c0)) / (b1 - b0);
}

export default class Background {
  static preload(scene) {
    Object.values(SKIES).forEach(({ strips }) => strips.forEach(({ key, url }) => scene.load.image(key, url)));
    NightSky.preload(scene);
  }

  // The sky of the given location (the selected one by default).
  constructor(scene, locationId = selectedLocation()) {
    const sky = SKIES[locationId] ?? SKIES.village;
    this.container = scene.add.container(0, 0);

    let y = 0;
    sky.strips.forEach(({ key }) => {
      const strip = scene.add.image(WIDTH / 2, y, key).setOrigin(0.5, 0);
      this.container.add(strip);
      y += strip.height;
    });
    this.height = y;
    this.night = sky.night !== undefined ? new NightSky(scene, this.container, sky.night) : null;

    this.climb = 0;
    this.setClimb(0);
  }

  // Picture row at the top of the screen for a given climb (negative past the picture's top).
  topRowFor(climb) {
    return this.height - HEIGHT - climb;
  }

  // climb: px the view has moved up from the very bottom of the picture.
  setClimb(climb) {
    this.climb = climb;
    let top = this.topRowFor(climb);
    if (this.night) {
      this.night.update(top); // the night goes on above the picture
    } else {
      top = Math.max(0, top); // once space at the picture's top is reached, the sky stays put
    }
    this.container.y = -Math.round(top); // whole pixels keep the pixel art crisp
  }
}
