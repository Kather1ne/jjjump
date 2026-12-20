import { WIDTH } from '../config.js';
import LivesBadge from './LivesBadge.js';
import CoinBadge from './CoinBadge.js';

// The top row of the menu, the game over popup and the "Out of lives" window: lives
// on the left, coins on the right, the same size and in the same spots everywhere.
// Each takes a third of the screen at most: the middle is kept for crystals.
export const TOP_BAR = { y: 30, margin: 8, slot: 120 };

export function addTopBar(scene, { overlay = false } = {}) {
  const lives = new LivesBadge(scene, TOP_BAR.margin, TOP_BAR.y, { overlay });
  // the lives badge has one fixed width; scale it, and the coins badge, to a slot
  const scale = TOP_BAR.slot / lives.badgeWidth;
  lives.destroy();
  const badges = {
    lives: new LivesBadge(scene, TOP_BAR.margin, TOP_BAR.y, { scale, overlay }),
  };
  badges.coins = new CoinBadge(scene, WIDTH - TOP_BAR.margin, TOP_BAR.y, {
    width: badges.lives.badgeWidth,
    scale,
    overlay,
  });
  return badges;
}

// Bottom edge of the top row, game px.
export const TOP_BAR_BOTTOM = TOP_BAR.y + 22;
