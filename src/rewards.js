// Pure reward logic. `rng` is a function returning 0..1 (Math.random in the
// app, a fixed value in tests), so randomness is testable.
import { TIERS, inSeason } from './cards.js';

export const CARDS_PER_PACK = 3;
export const SESSIONS_PER_SET = 4;

// Every 4th finished focus session earns an album: its last card is Rare or better.
export const packForSession = (sessionNumber) =>
  sessionNumber % SESSIONS_PER_SET === 0 ? 'album' : 'pack';

// Returns a position in TIERS: 0 is common, higher is rarer.
export function rollTier(rng, minIndex = 0) {
  const pool = TIERS.slice(minIndex);
  let roll = rng() * pool.reduce((sum, t) => sum + t.chance, 0);
  for (const [i, t] of pool.entries()) {
    if (roll < t.chance) return minIndex + i;
    roll -= t.chance;
  }
  return TIERS.length - 1;
}

// The cards you'd draw from after rolling a tier, including where an empty
// tier falls back to.
function poolFor(available, rolled, minIndex = 0) {
  const order = [...TIERS.keys()].sort((a, b) =>
    (a < minIndex) - (b < minIndex) || (a > rolled) - (b > rolled) || Math.abs(a - rolled) - Math.abs(b - rolled));
  for (const i of order) {
    const pool = available.filter((c) => c.tier.id === TIERS[i].id);
    if (pool.length) return pool;
  }
  return [];
}

// How often one group's cards land in each tier, with fallbacks counted.
export function tierChances(available) {
  const chances = Object.fromEntries(TIERS.map((t) => [t.id, 0]));
  TIERS.forEach((t, i) => {
    const pool = poolFor(available, i);
    if (pool.length) chances[pool[0].tier.id] += t.chance;
  });
  return chances;
}

// Roll a tier, then pick any card in it. If that tier has no cards right now
// (out of season, or no photos yet), step down a tier, then try higher ones.
export function drawCard(cards, rng, month, minIndex = 0) {
  const seasonal = cards.filter((c) => inSeason(c.version, month));
  const available = seasonal.length ? seasonal : cards;
  const rolled = rollTier(rng, minIndex);
  const pool = poolFor(available, rolled, minIndex);
  if (pool.length) return pool[Math.floor(rng() * pool.length)].id;
  throw new Error('The deck has no cards');
}

// Every group gets the same chance, however many photos it has. Groups that
// can't give what's promised (like a Legendary) sit that card out.
export function drawFairly(cards, rng, month, minIndex = 0) {
  const seasonal = cards.filter((c) => inSeason(c.version, month));
  const available = seasonal.length ? seasonal : cards;
  const promised = available.filter((c) => TIERS.indexOf(c.tier) >= minIndex);
  const groups = [...new Set((promised.length ? promised : available).map((c) => c.member.group))];
  const group = groups[Math.floor(rng() * groups.length)];
  return drawCard(available.filter((c) => c.member.group === group), rng, month, minIndex);
}

export const PITY_LIMIT = 10;

export function openPack(type, cards, month, rng = Math.random, pity = 0) {
  return Array.from({ length: CARDS_PER_PACK }, (_, i) => {
    const isLast = i === CARDS_PER_PACK - 1;
    let minTier = 0; // 0 = Common, so anything can drop
    if (isLast && type === 'album') minTier = 1; // Rare or better
    if (isLast && pity >= PITY_LIMIT) minTier = TIERS.length - 1; // Legendary
    return drawFairly(cards, rng, month, minTier);
  });
}

// collection looks like { 'haru-holo': 2 }
export function addCards(collection, cardIds) {
  const next = { ...collection };
  for (const id of cardIds) next[id] = (next[id] ?? 0) + 1;
  return next;
}

// pity = packs opened in a row without a Legendary
export function nextPity(pity, gotLegendary) {
  if (gotLegendary) {
    return 0;
  }
  return pity + 1;
}
