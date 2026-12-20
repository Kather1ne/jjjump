import { LOCATIONS, PROGRESS_KEY } from '../config.js';

// Progress toward the next location: landed platforms added up over every game on
// a location, kept per location in localStorage as { [locationId]: jumps }.
// A location is Finished once its jumps reach its unlockJumps; that opens the next
// one, which starts from 0. A finished location keeps showing Finished and counts
// no further.

let jumps = load();

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(PROGRESS_KEY));
    if (saved && typeof saved === 'object') return saved;
  } catch {
    // broken save: start over
  }
  return {};
}

function save() {
  localStorage.setItem(PROGRESS_KEY, JSON.stringify(jumps));
}

function location(id) {
  return LOCATIONS.find((loc) => loc.id === id) ?? LOCATIONS[0];
}

// The location games are played on: the newest open one. Only one exists so far.
export function currentLocation() {
  return LOCATIONS[0].id;
}

// { id, jumps, required, finished }
export function getProgress(id = currentLocation()) {
  const { unlockJumps } = location(id);
  const count = Math.min(unlockJumps, Math.max(0, Math.floor(Number(jumps[id]) || 0)));
  return { id, jumps: count, required: unlockJumps, finished: count >= unlockJumps };
}

// Landed platforms on a location (cheats may pass a negative count).
export function addJumps(count, id = currentLocation()) {
  const before = getProgress(id);
  if (count > 0 && before.finished) return;
  jumps[id] = Math.min(before.required, Math.max(0, before.jumps + count));
  save();
}

// Cheats: back to 0 on a location.
export function resetProgress(id = currentLocation()) {
  delete jumps[id];
  save();
}
