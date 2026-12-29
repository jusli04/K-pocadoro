// Fansign raffles: pure logic, no page access.
// `raffle` looks like { entries: { Study: 3 }, losses: { Study: 1 } }
import { drawFairly } from './rewards.js';
import { TIERS } from './cards.js';

export const MIN_MINUTES = 25; // shorter sessions don't earn an entry
export const ENTRIES_NEEDED = 5;
export const BASE_PERCENT = 30;
export const LOSS_BONUS = 10;

// YOUR TURN: chance to win, as a whole number from 0 to 100.
// Starts at BASE_PERCENT, goes up by LOSS_BONUS per loss, never above 100.
// Right now it ignores losses, so one test in tests/fansign.test.js fails.
export function winPercent(losses) {
  return Math.min(100, BASE_PERCENT + losses * LOSS_BONUS);
}

export function addEntry(raffle, hobby, minutes) {
  if (minutes < MIN_MINUTES) return raffle;
  return { ...raffle, entries: { ...raffle.entries, [hobby]: (raffle.entries[hobby] ?? 0) + 1 } };
}

// Uses up 5 entries. A win resets this hobby's losses, a loss adds one.
export function enterRaffle(raffle, hobby, rng = Math.random) {
  const entries = raffle.entries[hobby] ?? 0;
  if (entries < ENTRIES_NEEDED) throw new Error('Not enough entries');
  const losses = raffle.losses[hobby] ?? 0;
  const won = rng() * 100 < winPercent(losses);
  return {
    won,
    raffle: {
      entries: { ...raffle.entries, [hobby]: entries - ENTRIES_NEEDED },
      losses: { ...raffle.losses, [hobby]: won ? 0 : losses + 1 },
    },
  };
}

// A deck with no fansign photos gives its best tier instead.
export function drawFansign(cards, month, rng = Math.random) {
  const fansigns = cards.filter((c) => c.version.id === 'fansign');
  return drawFairly(fansigns.length ? fansigns : cards, rng, month, TIERS.length - 1);
}
