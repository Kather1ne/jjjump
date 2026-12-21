// 3 poses, pre-shrunk from 724 px to 72 px frames (the on-screen size) by
// averaging, so the hamster is drawn 1:1. Shrinking 10× on the fly with the
// pixel-art filter skipped pixels and left a ragged outline with white specks.
import hamsterSpriteUrl from '../objects/assets/hamster-pose-set-72.png';
import loadingBgUrl from '../assets/ui/loading_bg.webp';
import progressFillUrl from '../assets/ui/progress_fill.png';
import Background from '../objects/Background.js';
import Snowfall from '../objects/Snowfall.js';
import Platform from '../objects/Platform.js';
import GameScene from './GameScene.js';
import MenuScene from './MenuScene.js';
import ResultScene from './ResultScene.js';
import LivesBadge from '../ui/LivesBadge.js';
import NoLivesScene from './NoLivesScene.js';
import LocationsScene from './LocationsScene.js';
import SkinsScene from './SkinsScene.js';
import { preloadSkinArt } from '../economy/skins.js';
import { preloadEconomyArt } from '../ui/economyArt.js';
import { COLORS, WIDTH, HEIGHT, CENTER_X, MIN_LOADING_TIME, fitCamera } from '../config.js';
import { fitArt, smoothTextures } from '../ui/artLayout.js';

// Loading screen art (source picture 941 × 1672; its 477 × 839 window is rows 8–1663).
const ART = { width: 941, height: 1672, crop: { y: 8, height: 1655 } };
const FILL = { x: 196, y: 990, width: 548, height: 53 }; // progress bar fill, picture px

// Loading screen: loads every asset once, then opens the main menu.
export default class BootScene extends Phaser.Scene {
  constructor() {
    // the loading screen's own art comes first, before preload() runs
    super({
      key: 'Boot',
      pack: {
        files: [
          { type: 'image', key: 'loading_bg', url: loadingBgUrl },
          { type: 'image', key: 'progress_fill', url: progressFillUrl },
        ],
      },
    });
  }

  preload() {
    fitCamera(this);
    smoothTextures(this, ['loading_bg', 'progress_fill']);
    this.add.rectangle(CENTER_X, HEIGHT / 2, WIDTH, HEIGHT, COLORS.background);

    const art = fitArt(ART);
    art.place(this.add.image(0, 0, 'loading_bg'), 0, 0);

    // the fill is revealed left to right, never stretched
    const fill = art.place(this.add.image(0, 0, 'progress_fill'), FILL.x, FILL.y);
    fill.setCrop(0, 0, 0, FILL.height);
    this.load.on('progress', (value) => {
      fill.setCrop(0, 0, Math.floor(FILL.width * value), FILL.height);
    });

    this.load.spritesheet('hamster', hamsterSpriteUrl, {
      frameWidth: 72,
      frameHeight: 72,
    });
    Background.preload(this);
    Snowfall.preload(this);
    Platform.preload(this);
    GameScene.preload(this);
    MenuScene.preload(this);
    ResultScene.preload(this);
    LivesBadge.preload(this);
    NoLivesScene.preload(this);
    LocationsScene.preload(this);
    SkinsScene.preload(this);
    preloadSkinArt(this);
    preloadEconomyArt(this);
  }

  create() {
    this.time.delayedCall(MIN_LOADING_TIME, () => {
      this.scene.launch('Cheats');
      this.scene.start('Menu');
    });
  }
}
