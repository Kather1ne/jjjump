import Phaser from 'phaser';
import { WIDTH, HEIGHT, RES, COLORS } from './config.js';
import BootScene from './scenes/BootScene.js';
import MenuScene from './scenes/MenuScene.js';
import GameScene from './scenes/GameScene.js';
import ResultScene from './scenes/ResultScene.js';
import NoLivesScene from './scenes/NoLivesScene.js';
import LocationsScene from './scenes/LocationsScene.js';
import SkinsScene from './scenes/SkinsScene.js';
import CheatsScene from './scenes/CheatsScene.js';

// Text is rasterised at the canvas's real resolution too (see RES in config.js).
const factory = Phaser.GameObjects.GameObjectFactory.prototype;
const addText = factory.text;
factory.text = function (...args) {
  return addText.apply(this, args).setResolution(RES);
};

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: WIDTH * RES,
  height: HEIGHT * RES,
  backgroundColor: COLORS.background,
  pixelArt: true,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  // later in the list = drawn on top; Cheats stays over everything
  scene: [BootScene, MenuScene, GameScene, ResultScene, LocationsScene, SkinsScene, NoLivesScene, CheatsScene],
});

if (import.meta.env.DEV) {
  window.__game = game;
  // import('./debug/DebugPanel.js').then(({ createDebugPanel }) => createDebugPanel());
}
