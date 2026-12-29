// Pinned cards and the short rows in the binder. Pure logic, no page access.
import { TIERS } from './cards.js';

export const SLOTS = 5;
export const emptyPins = () => Array(SLOTS).fill(null);

// Puts a card in a slot. If it was already pinned, the two slots swap.
export function setPin(pins, slot, id) {
  const next = [...pins];
  const old = next.indexOf(id);
  if (old !== -1) next[old] = next[slot];
  next[slot] = id;
  return next;
}

// Pins into the first free slot, or takes the card out if it's pinned.
// Returns null when there's no room.
export function togglePin(pins, id) {
  if (pins.includes(id)) return pins.map((p) => (p === id ? null : p));
  const free = pins.indexOf(null);
  return free === -1 ? null : setPin(pins, free, id);
}

// The cards worth showing in a group's short row: ascended, then rarest, then
// the ones you have most of.
export function highlights(cards, { collection, ascended = {} }) {
  const score = (c) => [Number(ascended[c.id] ?? 0), TIERS.indexOf(c.tier), collection[c.id] ?? 0];
  return [...cards].sort((a, b) => {
    const [x, y] = [score(a), score(b)];
    const i = x.findIndex((v, k) => v !== y[k]);
    return i === -1 ? 0 : y[i] - x[i];
  }).slice(0, SLOTS);
}
