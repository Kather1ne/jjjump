import Phaser from 'phaser';
import { LOCATIONS, PROGRESS_KEY, SELECTED_LOCATION_KEY } from '../config.js';

// Locations: which one is selected, which are open, and each one's progress toward
// the next: landed platforms added up over every game played on it, kept per
// location in localStorage as { [locationId]: jumps }.
// The first location is always open; every other opens once the one before it is
// Finished (its jumps reached its unlockJumps), and stays open: progress never goes
// down (only the cheats reset it). Opening a location doesn't select it.
// A location with no next one has no goal: it just counts.

export const progressEvents = new Phaser.Events.EventEmitter(); // 'change' after any change

let jumps = loadJumps();
let selected = localStorage.getItem(SELECTED_LOCATION_KEY);

function loadJumps() {
  try {
    const saved = JSON.parse(localStorage.getItem(PROGRESS_KEY));
    if (saved && typeof saved === 'object') {
      // the first location was called "meadow" before there was a second one
      if ('meadow' in saved && !('village' in saved)) saved.village = saved.meadow;
      delete saved.meadow;
      return saved;
    }
  } catch {
    // broken save: start over
  }
  return {};
}

function save() {
  localStorage.setItem(PROGRESS_KEY, JSON.stringify(jumps));
  progressEvents.emit('change');
}

function location(id) {
  return LOCATIONS.find((loc) => loc.id === id) ?? LOCATIONS[0];
}

function count(id) {
  return Math.max(0, Math.floor(Number(jumps[id]) || 0));
}

export function isUnlocked(id) {
  const index = LOCATIONS.findIndex((loc) => loc.id === id);
  if (index < 0) return false;
  return index === 0 || getProgress(LOCATIONS[index - 1].id).finished;
}

// The location games are played on. Falls back to the first one if the saved
// one is gone or locked again (cheats).
export function selectedLocation() {
  return isUnlocked(selected) ? selected : LOCATIONS[0].id;
}

// Selects an open location. Returns whether it did.
export function selectLocation(id) {
  if (!isUnlocked(id) || id === selectedLocation()) return false;
  selected = id;
  localStorage.setItem(SELECTED_LOCATION_KEY, id);
  progressEvents.emit('change');
  return true;
}

// { id, name, jumps, required, finished, next: { id, name } | null }
// required is null (and finished false) for a location with no goal yet.
export function getProgress(id = selectedLocation()) {
  const loc = location(id);
  const required = loc.unlockJumps;
  const value = required ? Math.min(required, count(loc.id)) : count(loc.id);
  const next = loc.next ? location(loc.next) : null;
  return {
    id: loc.id,
    name: loc.name,
    jumps: value,
    required,
    finished: !!required && value >= required,
    next: next && { id: next.id, name: next.name },
  };
}

// Landed platforms on a location (cheats may pass a negative count). A finished
// location counts no further.
export function addJumps(count, id = selectedLocation()) {
  const before = getProgress(id);
  if (count > 0 && before.finished) return;
  const value = Math.max(0, before.jumps + count);
  jumps[id] = before.required ? Math.min(before.required, value) : value;
  save();
}

// Cheats: back to 0 on a location.
export function resetProgress(id = selectedLocation()) {
  delete jumps[id];
  save();
}
