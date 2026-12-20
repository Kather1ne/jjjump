import Phaser from 'phaser';
import { COINS_KEY } from '../config.js';

// The player's coin balance, kept in localStorage.
export const coinsEvents = new Phaser.Events.EventEmitter(); // 'change' (balance) after any change

let coins = load();

function load() {
  const saved = Number(localStorage.getItem(COINS_KEY));
  return Number.isFinite(saved) && saved > 0 ? Math.floor(saved) : 0;
}

function set(value) {
  coins = Math.max(0, Math.floor(value));
  localStorage.setItem(COINS_KEY, String(coins));
  coinsEvents.emit('change', coins);
}

export function getCoins() {
  return coins;
}

// Rewards and cheats; a negative amount takes coins away, never below 0.
export function addCoins(amount) {
  if (amount) set(coins + amount);
}

// Pays `price` if the balance covers it. Returns whether it was paid.
export function spendCoins(price) {
  if (coins < price) return false;
  set(coins - price);
  return true;
}
