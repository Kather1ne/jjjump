import Phaser from 'phaser';
import { BASE_SKIN_ART, BASE_SKIN_ID, SKINS, SKINS_KEY } from '../config.js';
import { getCoins, spendCoins, addCoins } from './coins.js';

// Hamster skins: the catalog (SKINS in config.js), which ones the player owns and
// which one is worn, kept in localStorage as { owned: [id], equipped: id }.
// The original hamster (BASE_SKIN_ID) is always owned and is worn by default, also
// by players from before skins. Owned ids are never dropped, even when their entry
// leaves the catalog; a worn skin whose art is gone shows as the original hamster.
//
// Skin art: every src/assets/skins/*.png, loaded at boot as skin_<file name>.
// Thumbnails and previews are plain images, gameplay looks sheets of 96 px frames
// (3 poses across, cloth phases down; see SKINS in config.js).

export const skinsEvents = new Phaser.Events.EventEmitter(); // 'change' after a buy or equip

const ART = import.meta.glob('../assets/skins/*.png', { eager: true, import: 'default' });
const ART_FILES = Object.fromEntries(
  Object.entries(ART).map(([path, url]) => [path.match(/([\w-]+)\.png$/)[1], url]),
);
const textureKey = (ref) => `skin_${ref}`;

export const SKIN_FRAME = 96; // a gameplay frame; the base hamster's 72 px one sits at (12,12)

export function preloadSkinArt(scene) {
  [BASE_SKIN_ART, ...SKINS].forEach((skin) => {
    if (ART_FILES[skin.thumbnailRef]) scene.load.image(textureKey(skin.thumbnailRef), ART_FILES[skin.thumbnailRef]);
    if (ART_FILES[skin.previewRef]) scene.load.image(textureKey(skin.previewRef), ART_FILES[skin.previewRef]);
    if (ART_FILES[skin.gameplayVisualRef]) {
      scene.load.spritesheet(textureKey(skin.gameplayVisualRef), ART_FILES[skin.gameplayVisualRef], {
        frameWidth: SKIN_FRAME,
        frameHeight: SKIN_FRAME,
      });
    }
  });
}

let state = load();

function load() {
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(SKINS_KEY));
  } catch {
    // broken save: start over
  }
  const owned = new Set(Array.isArray(saved?.owned) ? saved.owned.filter((id) => typeof id === 'string') : []);
  owned.add(BASE_SKIN_ID);
  const equipped = typeof saved?.equipped === 'string' && owned.has(saved.equipped) ? saved.equipped : BASE_SKIN_ID;
  return { owned, equipped };
}

// Throws if the browser won't store it; the caller then keeps the old state.
function save(next) {
  localStorage.setItem(SKINS_KEY, JSON.stringify({ owned: [...next.owned], equipped: next.equipped }));
  state = next;
  skinsEvents.emit('change');
}

// Entries shown in the window: available ones, in sortOrder.
export function visibleCatalog() {
  return SKINS.filter((skin) => skin.isAvailable)
    .slice()
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
}

export function findSkin(id) {
  return SKINS.find((skin) => skin.id === id) ?? null;
}

export const isOwned = (id) => state.owned.has(id);
export const equippedSkinId = () => state.equipped;

// A valid price: a whole number of coins, 0 included. null / missing: not for sale.
export function priceOf(skin) {
  const price = skin?.priceCoins;
  return Number.isInteger(price) && price >= 0 ? price : null;
}

// Texture of a skin's art, or null if it isn't loaded (no file yet).
export function skinTexture(scene, ref) {
  return ref && scene.textures.exists(textureKey(ref)) ? textureKey(ref) : null;
}

// What the hamster wears in the game: the worn skin's sheet, or the original one.
// { texture, frame (px), jumpPhases, landPhase }; the original has no cloth phases.
export function gameplayLook(scene) {
  const skin = findSkin(state.equipped);
  const texture = skin && skinTexture(scene, skin.gameplayVisualRef);
  if (!texture) return { texture: 'hamster', frame: 72, jumpPhases: [0], landPhase: 0 };
  // phases the sheet doesn't have are dropped, so a short sheet never shows a missing frame
  const rows = Math.floor(scene.textures.get(texture).source[0].height / SKIN_FRAME);
  const phase = (p) => (Number.isInteger(p) && p >= 0 && p < rows ? p : 0);
  const jumpPhases = (Array.isArray(skin.jumpPhases) ? skin.jumpPhases : [0]).map(phase);
  return { texture, frame: SKIN_FRAME, jumpPhases: jumpPhases.length ? jumpPhases : [0], landPhase: phase(skin.landPhase) };
}

// Buys a skin and puts it on. Everything is checked again here, against the
// catalog and the real balance, never against what the window shows; `shownPrice`
// is the price the player saw, so a changed price is not charged unasked.
// Returns { ok: true } or { ok: false, reason: 'owned' | 'unavailable' | 'price-changed' | 'coins' | 'failed' }.
export function buySkin(id, shownPrice) {
  const skin = findSkin(id);
  if (isOwned(id)) return { ok: false, reason: 'owned' };
  if (!skin || !skin.isAvailable) return { ok: false, reason: 'unavailable' };
  const price = priceOf(skin);
  if (price === null) return { ok: false, reason: 'unavailable' };
  if (price !== shownPrice) return { ok: false, reason: 'price-changed' };
  if (getCoins() < price) return { ok: false, reason: 'coins' };

  // the skin is saved first; the coins go only once it is, and if taking them
  // fails the skin is taken back, so the two never get out of step
  const before = state;
  const owned = new Set(state.owned);
  owned.add(id);
  try {
    save({ owned, equipped: id });
  } catch {
    return { ok: false, reason: 'failed' };
  }
  let paid = false;
  try {
    paid = spendCoins(price);
  } catch {
    // the balance write failed after the coins were taken in memory: give them back
    try {
      addCoins(price);
    } catch {
      // storage is failing altogether; the saved balance never changed
    }
  }
  if (!paid) {
    try {
      save(before);
    } catch {
      state = before;
    }
    return { ok: false, reason: 'failed' };
  }
  return { ok: true };
}

// Puts on an owned skin (or the original hamster), free. Returns whether it did.
export function equipSkin(id) {
  if (!isOwned(id)) return false;
  if (id !== BASE_SKIN_ID) {
    const skin = findSkin(id);
    if (!skin || !skin.gameplayVisualRef || !ART_FILES[skin.gameplayVisualRef]) return false;
  }
  try {
    save({ owned: state.owned, equipped: id });
    return true;
  } catch {
    return false;
  }
}
