import Phaser from 'phaser';
import { MAX_LIVES, LIFE_REGEN_MS, LIVES_KEY, LIFE_PRICE } from '../config.js';
import { spendCoins } from '../economy/coins.js';

// The player's lives, kept in localStorage as timestamps, so lives come back
// while the game is closed too.
//   lives         – lives as of regenStart
//   regenStart    – when the life now coming back started regenerating (null when full)
//   infiniteUntil – unlimited lives until this time (0: none); when they end,
//                   lives refill to MAX_LIVES
// Every read first credits the lives regenerated since regenStart.

export const livesEvents = new Phaser.Events.EventEmitter(); // 'change' after any change

let state = load();

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(LIVES_KEY));
    if (saved && Number.isFinite(saved.lives)) {
      return {
        lives: Phaser.Math.Clamp(Math.floor(saved.lives), 0, MAX_LIVES),
        regenStart: Number.isFinite(saved.regenStart) ? saved.regenStart : null,
        infiniteUntil: Number.isFinite(saved.infiniteUntil) ? saved.infiniteUntil : 0,
      };
    }
  } catch {
    // broken save: start over with full lives
  }
  return { lives: MAX_LIVES, regenStart: null, infiniteUntil: 0 };
}

function save() {
  localStorage.setItem(LIVES_KEY, JSON.stringify(state));
}

// Credits regenerated lives up to `now`.
function sync(now) {
  let changed = false;
  // unlimited lives over: the player is back on a full set
  if (state.infiniteUntil && state.infiniteUntil <= now) {
    state.infiniteUntil = 0;
    state.lives = MAX_LIVES;
    changed = true;
  }
  if (state.lives >= MAX_LIVES) {
    if (state.regenStart !== null) changed = true;
    state.regenStart = null;
  } else if (state.regenStart === null) {
    state.regenStart = now; // shouldn't happen, but never leave lives stuck
    changed = true;
  } else {
    const gained = Math.floor((now - state.regenStart) / LIFE_REGEN_MS);
    if (gained > 0) {
      state.lives = Math.min(MAX_LIVES, state.lives + gained);
      state.regenStart = state.lives >= MAX_LIVES ? null : state.regenStart + gained * LIFE_REGEN_MS;
      changed = true;
    }
  }
  if (changed) save();
  return changed;
}

function setLives(lives, now) {
  const next = Phaser.Math.Clamp(lives, 0, MAX_LIVES);
  if (next >= MAX_LIVES) state.regenStart = null;
  else if (state.lives >= MAX_LIVES) state.regenStart = now; // first one lost: the clock starts
  state.lives = next;
}

function commit() {
  save();
  livesEvents.emit('change', getLives());
}

// { lives, max, nextLifeMs (0 when full), infiniteMs (0 when none), canPlay }
export function getLives(now = Date.now()) {
  sync(now); // badges poll this every second, so regeneration needs no event
  const infiniteMs = Math.max(0, state.infiniteUntil - now);
  return {
    lives: state.lives,
    max: MAX_LIVES,
    nextLifeMs: state.regenStart === null ? 0 : state.regenStart + LIFE_REGEN_MS - now,
    infiniteMs,
    canPlay: infiniteMs > 0 || state.lives > 0,
  };
}

export function canPlay() {
  return getLives().canPlay;
}

// A lost game. Free while unlimited lives last.
export function loseLife() {
  const now = Date.now();
  sync(now);
  if (state.infiniteUntil > now) return;
  setLives(state.lives - 1, now);
  commit();
}

// Cheats (and later rewards): add or take lives, add or take unlimited time.
export function addLives(count) {
  const now = Date.now();
  sync(now);
  setLives(state.lives + count, now);
  commit();
}

// Buys one life for LIFE_PRICE coins. Returns whether it was bought.
export function buyLife() {
  if (getLives().lives >= MAX_LIVES || !spendCoins(LIFE_PRICE)) return false;
  addLives(1);
  return true;
}

// Taking time away can end the unlimited lives early, which refills lives as
// any end of them does; with none active it does nothing.
export function addInfiniteTime(ms) {
  const now = Date.now();
  sync(now);
  if (ms < 0 && !state.infiniteUntil) return;
  state.infiniteUntil = Math.max(now, state.infiniteUntil) + ms;
  sync(now);
  commit();
}
