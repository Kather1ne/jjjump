import sky0 from '../assets/background/sky_0.png';
import sky1 from '../assets/background/sky_1.png';
import sky2 from '../assets/background/sky_2.png';
import sky3 from '../assets/background/sky_3.png';
import sky4 from '../assets/background/sky_4.png';
import { WIDTH, HEIGHT, BG_KEYFRAMES, BG_SPACE_PERIOD } from '../config.js';

// The sky is one tall picture (meadow at the bottom, space at the top), cut into
// strips no taller than 2000 px so it fits the texture size limit on phones.
const STRIPS = [
  { key: 'sky_0', url: sky0 },
  { key: 'sky_1', url: sky1 },
  { key: 'sky_2', url: sky2 },
  { key: 'sky_3', url: sky3 },
  { key: 'sky_4', url: sky4 },
];

// How far the sky has scrolled up (px) once the tower is `blocks` blocks tall:
// linear between the keyframes, and past the last one at the last segment's rate.
export function skyClimbFor(blocks) {
  let i = 1;
  while (i < BG_KEYFRAMES.length - 1 && blocks > BG_KEYFRAMES[i][0]) i += 1;
  const [b0, c0] = BG_KEYFRAMES[i - 1];
  const [b1, c1] = BG_KEYFRAMES[i];
  return c0 + ((blocks - b0) * (c1 - c0)) / (b1 - b0);
}

export default class Background {
  static preload(scene) {
    STRIPS.forEach(({ key, url }) => scene.load.image(key, url));
  }

  constructor(scene) {
    this.container = scene.add.container(0, 0);

    let y = 0;
    STRIPS.forEach(({ key }) => {
      const strip = scene.add.image(WIDTH / 2, y, key).setOrigin(0.5, 0);
      this.container.add(strip);
      y += strip.height;
    });
    this.height = y;

    this.climb = 0;
    this.setClimb(0);
  }

  // Picture row at the top of the screen for a given climb (negative above the picture).
  topRowFor(climb) {
    return this.height - HEIGHT - climb;
  }

  // climb: px the view has moved up from the very bottom of the picture.
  setClimb(climb) {
    this.climb = climb;
    let top = this.topRowFor(climb);
    // Above the picture's top edge the space just repeats: its top rows tile
    // with a period of BG_SPACE_PERIOD, so wrap back into them.
    if (top < 0) top = ((top % BG_SPACE_PERIOD) + BG_SPACE_PERIOD) % BG_SPACE_PERIOD;
    this.container.y = -Math.round(top); // whole pixels keep the pixel art crisp
  }
}
