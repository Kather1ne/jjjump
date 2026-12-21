export const WIDTH = 400;

// Height follows the screen's aspect ratio on phones (e.g. ~870 on a modern iPhone),
// so the game fills the screen without empty bands. Desktop and tablets keep 800.
function pickHeight() {
  const ratio = window.innerHeight / window.innerWidth;
  if (ratio < 1.6) return 800;
  return Math.round(Math.min(Math.max(WIDTH * ratio, 680), 960));
}
export const HEIGHT = pickHeight();

// The game is laid out in 400 × HEIGHT px, but drawn RES times finer: the canvas has
// the screen's real pixels and every camera zooms by RES (see fitCamera). Drawn at
// 400 px and stretched, text and small digits came out blurry and jagged.
function pickResolution() {
  const cssWidth = Math.min(window.innerWidth, (window.innerHeight * WIDTH) / HEIGHT);
  const devicePx = cssWidth * (window.devicePixelRatio || 1);
  return Math.min(4, Math.max(1, Math.ceil(devicePx / WIDTH - 0.05)));
}
export const RES = pickResolution();

// Every scene calls this first: its camera shows the 400 × HEIGHT layout at RES.
export function fitCamera(scene) {
  scene.cameras.main.setZoom(RES).centerOn(WIDTH / 2, HEIGHT / 2);
}

export const CENTER_X = WIDTH / 2;
export const CHAR_Y = Math.round(HEIGHT * 0.7); // fixed screen row where the top of the tower always sits

export const PLATFORM_WIDTH = 128; // matches the platform art 1:1
export const PLATFORM_HEIGHT = 21; // blocks stack directly on top of each other

// Special platforms: from SHRINK_START on, one platform in every SHRINK_WINDOW
// (10–16, 17–23, 24–30, …) is special, but never closer than SHRINK_MIN_GAP to the
// previous one. They alternate narrow, evil, narrow, evil… (see below).
// The first SHRINK_FIXED_SLOTS of them sit at the start of their window, as they
// carry the tutorials: the first narrow one is platform 10, the first evil one 17.
// Later ones are random within their window.
export const SHRINK_START = 10;
export const SHRINK_WINDOW = 7;
export const SHRINK_MIN_GAP = 5;
export const SHRINK_FIXED_SLOTS = 2;
export const SHRINK_SMALL = 0.33; // −33% width
export const SHRINK_LARGE = 0.5; // −50% width
export const SHRINK_LARGE_FROM = 3; // the 3rd narrow platform and on shrink by SHRINK_LARGE
// Narrow platforms from the NARROW_SLOW_FROM-th one on fly slower: that one at 70%
// of the usual speed, each next one 10% faster, up to (never above) the usual speed.
export const NARROW_SLOW_FROM = 2;
export const NARROW_SLOW_FIRST = 0.7;
export const NARROW_SLOW_STEP = 0.1;

// Evil platform: from SHRINK_START on, the narrow slots alternate — narrow, evil,
// narrow, evil… The evil one is always 64 px (the narrowest width), even where
// narrow platforms are still 86 px.
// The hamster must jump over it; touching it knocks the hamster off.
// Its deadly part is smaller than the art, so a well-timed hop always clears it:
export const EVIL_HIT_WIDTH = 0.75; // share of its half-width that hurts
export const EVIL_HIT_HEIGHT = 0.6; // share of its art height that hurts
export const HAMSTER_BODY_HALF_W = 16; // px, half of the hamster's body for this check
// It flies faster than a platform: a slow one would still be under the hamster when
// it comes down. ×1.6 leaves a ~400 ms tap window; capped so it stays readable.
export const EVIL_SPEED_MULTIPLIER = 1.6;
export const EVIL_MAX_SPEED = 420; // px/s

export const JUMP_HEIGHT = 90; // px above the current tower top
export const JUMP_DURATION = 660; // ms, whole hop: up + down
export const FALL_SPEED_X = 170; // px/s, sideways drift when falling off the tower
export const CAMERA_SMOOTH_TIME = 160; // ms, how softly the view catches up with the tower top
export const START_GROUND_GAP = 50; // px from the screen bottom to the first block's bottom, on the meadow path

export const BASE_PLATFORM_SPEED = 160; // px/sec, platform flying in from the side
export const DIFFICULTY_START = 10; // no speed increase before this platform
export const SPEED_INCREASE_PER_PLATFORM = 0.01; // +1% of base per platform after DIFFICULTY_START
export const MAX_SPEED_MULTIPLIER = 2.0; // cap at 200% of base

// Landing offset from the platform centre, as a share of half the platform width
export const PERFECT_ZONE = 0.15; // up to 15% — Perfect
export const GOOD_ZONE = 0.49; // 16–49% — Good
export const SAFE_LANDING_ZONE = 1; // 50–100% — Bad; beyond the platform edge — Miss

export const MAX_STABILITY = 100;
export const STABILITY_START_PLATFORM = 5; // stability (and sway) is untouched up to and including this platform
export const STABILITY_PERFECT_BONUS = 5;
export const STABILITY_GOOD_PENALTY = 0; // Good keeps stability as it is
export const STABILITY_BAD_PENALTY = 15;
export const MAX_SWAY = 36; // px the tower top sways at zero stability; the base stays put
export const SWAY_BEND_BLOCKS = 12; // how many top blocks bend; lower ones stay still

// Each location's look (see LOCATION_LOOKS below):
//
// skyKeyframes: how far its sky picture (src/assets/background, 400 x 4000) has
// scrolled up, in px, against the number of blocks the view has climbed (the view
// starts moving once the tower top reaches CHAR_Y, ~8 blocks in, so platform N is
// ~N - 8 blocks). The first leg moves with the tower (1 block = PLATFORM_HEIGHT px)
// until its base leaves the screen, so it stays planted on the ground; after that
// the sky climbs at one steady pace (past the last keyframe it keeps that pace) up
// to the picture's top (3200 px on an 800 px tall screen), where it stops moving,
// unless the sky has an endless night above it (objects/Background.js).
//
// platformSkins: platform look by platform number (1 = first one to jump on; the
// tower's base block wears the first skin). From here on a location has two stages:
// two halves of its sky and two platform skins.
const FIRST_SKY_LEG = [4, 4 * PLATFORM_HEIGHT];
export const LOCATION_LOOKS = {
  // meadow -> clouds by platform 30 -> sunset by 50 -> space at the top by 60 (~65 px a block)
  village: {
    skyKeyframes: [[0, 0], FIRST_SKY_LEG, [52, 3200]],
    platformSkins: [
      { skin: 'wood', fromPlatform: 1 },
      { skin: 'cloud', fromPlatform: 30 },
      { skin: 'space', fromPlatform: 50 },
    ],
  },
  // snowy day -> nightfall -> endless night with ever new auroras, all at one
  // steady 105 px a block: the picture's aurora peeks in around platform 30, its
  // top passes by ~38, and the night keeps scrolling on. Ice platforms from 31.
  christmas: {
    skyKeyframes: [[0, 0], FIRST_SKY_LEG, [5, FIRST_SKY_LEG[1] + 105]],
    platformSkins: [
      { skin: 'snow', fromPlatform: 1 },
      { skin: 'ice', fromPlatform: 31 },
    ],
    // falling snow (objects/Snowfall.js): a flake every 250 ms (~50 on screen),
    // half as many once the aurora is in sight (the screen's top above row 1300)
    snow: { every: 250, nightRate: 0.5, nightFromRow: 1300 },
  },
};
export const lookFor = (locationId) => LOCATION_LOOKS[locationId] ?? LOCATION_LOOKS.village;

export const MIN_LOADING_TIME = 600; // ms, so the loading screen doesn't just flash

export const BEST_SCORE_KEY = 'jjjamp_best_score';
export const SESSIONS_KEY = 'jjjamp_sessions';

// Lives: a lost game costs one; they come back one at a time, every LIFE_REGEN_MS,
// up to MAX_LIVES. With none left the game can't be started. Unlimited lives for a
// while (INFINITE_LIVES_STEP per grant) is a future reward; for now only cheats give it.
export const MAX_LIVES = 10;
export const LIFE_REGEN_MS = 10 * 60 * 1000;
export const INFINITE_LIVES_STEP = 60 * 60 * 1000;
export const LIVES_KEY = 'jjjamp_lives';

// Coins: earned for every landed platform by its grade (a dodged evil one gives
// nothing); spent on lives, LIFE_PRICE each, in the "Out of lives" window only.
export const COINS_PER_GRADE = { perfect: 2, good: 1, bad: 1 };
export const LIFE_PRICE = 100;
export const COINS_KEY = 'jjjamp_coins';

// Locations, in the order they open. Games are played on the selected one, and its
// landed platforms add up over every game; at `unlockJumps` it is Finished and
// `next` opens (for good). A location with no `next` has no goal yet.
// Christmas Village plays like Village, with its own sky and platforms (LOCATION_LOOKS).
export const LOCATIONS = [
  { id: 'village', name: 'Village', next: 'christmas', unlockJumps: 200 },
  { id: 'christmas', name: 'Christmas Village', next: null, unlockJumps: null },
];
// Skins: hamster looks sold for coins in the Skins window (src/scenes/SkinsScene.js).
// Purely cosmetic: hitbox, physics, rewards, lives and locations never change.
// The original hamster (BASE_SKIN_ID) is free and worn by default; it is not a
// catalog entry, only its shop art is named here. A catalog entry:
//   { id, displayName, thumbnailRef, previewRef, gameplayVisualRef,
//     priceCoins (integer >= 0, or null: not for sale yet), sortOrder, isAvailable,
//     jumpPhases, landPhase }
// The refs name files in src/assets/skins (without .png). Shop art shares one canvas
// per kind (thumbnails 224×224; previews 256×288, feet at 128,250) so the hamster
// keeps its size from skin to skin. The gameplay sheet has 96 px frames: the base
// 72 px frame sits at (12,12) inside, so hats and capes fit; columns are the poses
// (jump, stand, land), rows the cloth phases (0 rest, 1 lift, 2 settle). In the air
// the cloth steps through jumpPhases every 100 ms, on landing it shows landPhase
// for 100 ms, then rest. A one-row sheet (Knight) never moves.
export const BASE_SKIN_ID = 'classic';
export const BASE_SKIN_ART = { thumbnailRef: 'default_thumb', previewRef: 'default_preview' };
export const SKINS = [
  { id: 'forest_hat', displayName: 'Forest Hat', priceCoins: 200, sortOrder: 1, isAvailable: true,
    thumbnailRef: 'forest_hat_thumb', previewRef: 'forest_hat_preview', gameplayVisualRef: 'forest_hat_game',
    jumpPhases: [1, 2], landPhase: 2 },
  { id: 'knight', displayName: 'Knight', priceCoins: 300, sortOrder: 2, isAvailable: true,
    thumbnailRef: 'knight_thumb', previewRef: 'knight_preview', gameplayVisualRef: 'knight_game',
    jumpPhases: [0], landPhase: 0 },
  { id: 'royal_cape', displayName: 'Royal Cape', priceCoins: 400, sortOrder: 3, isAvailable: true,
    thumbnailRef: 'royal_cape_thumb', previewRef: 'royal_cape_preview', gameplayVisualRef: 'royal_cape_game',
    // lands straight in the resting shape: its flared landing shape is far from it
    // and swapping the two mid-squash made the whole cape jump
    jumpPhases: [1, 2, 0, 2], landPhase: 0 },
  { id: 'classic_santa', displayName: 'Classic Santa', priceCoins: 800, sortOrder: 4, isAvailable: true,
    thumbnailRef: 'classic_santa_thumb', previewRef: 'classic_santa_preview', gameplayVisualRef: 'classic_santa_game',
    jumpPhases: [1, 2], landPhase: 2 },
];
export const SKINS_KEY = 'jjjamp_skins'; // { owned: [id], equipped: id }

export const PROGRESS_KEY = 'jjjamp_location_progress'; // { [locationId]: jumps }
export const SELECTED_LOCATION_KEY = 'jjjamp_selected_location';

export const COLORS = {
  background: 0x2b2130,
  backgroundAlt: 0x372a42,
  character: 0xe0a35c,
  characterEar: 0xc97f3f,
  characterFace: 0x3a2a1a,
  textLight: '#f7ecd8',
};
