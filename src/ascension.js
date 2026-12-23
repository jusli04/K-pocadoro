// Ascension: spend a spare copy of one card to give that card a new frame.
//   Stage 1 at Lv 5:  the group's pixel frame
//   Stage 2 at Lv 10: the final frame (the member's own art, if there is one)
// Pure logic and art, no page access.
import { getLevel, rankMembers } from './companion.js';

export const STAGE_LEVELS = [5, 10];
export const COPIES_NEEDED = 2; // one to keep, one to use up

export function ascensionStatus(card, { collection, ascended = {}, sessions }) {
  const minutes = rankMembers(sessions).find((m) => m.id === card.member.id)?.minutes ?? 0;
  const level = getLevel(minutes).number;
  const copies = collection[card.id] ?? 0;
  const stage = Number(ascended[card.id] ?? 0); // early saves stored `true` for stage 1
  const needs = STAGE_LEVELS[stage] ?? null; // null = nothing left to reach
  return {
    stage, needs, level, minutes, copies,
    ready: needs !== null && level >= needs && copies >= COPIES_NEEDED,
  };
}

// Uses up one copy. Returns only the parts of the state that change.
export function ascend(card, state) {
  const { ready, stage } = ascensionStatus(card, state);
  if (!ready) throw new Error('This card cannot ascend yet');
  return {
    collection: { ...state.collection, [card.id]: state.collection[card.id] - 1 },
    ascended: { ...state.ascended, [card.id]: stage + 1 },
  };
}

// Every card in a group shares these colours. Groups not listed use DEFAULT.
const DEFAULT = { main: '#3f86ff', light: '#d9efff', dark: '#14387f' };
export const GROUP_FRAMES = {
  'Velvet Orbit': { main: '#a06bff', light: '#f3e2ff', dark: '#3f1f7d' },
  'Static Bloom': { main: '#ff6f91', light: '#ffe6d9', dark: '#7d1f43' },
};

const HEART = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];

// Draws the frame on a 32 x 32 grid. CSS border-image keeps the 12 x 12 corners
// and repeats the 8 blocks between them, so one drawing fits any size.
// `final` is the Lv 10 version for members without their own art.
const PASTELS = ['#ffd1e8', '#fff2b8', '#c9f2ff', '#dccbff'];
export function frameArt(group, final = false) {
  const { main, light, dark } = GROUP_FRAMES[group] ?? DEFAULT;
  const grid = new Map();
  const put = (x, y, color) => grid.set(`${x},${y}`, color);
  for (let i = 0; i < 32; i++) {
    const step = Math.floor(i / 2) % 4;
    const block = final ? PASTELS[step] : step === 0 ? light : main; // a light block every 8
    const rows = [dark, block, final ? block : main, dark];
    rows.forEach((color, depth) => {
      if (i < depth || i > 31 - depth) return;
      put(i, depth, color);
      put(i, 31 - depth, color);
      put(depth, i, color);
      put(31 - depth, i, color);
    });
  }
  // Stepped inner corners, like an old game window.
  for (const [x, y] of [[4, 4], [5, 4], [4, 5]])
    for (const [cx, cy] of [[x, y], [31 - x, y], [x, 31 - y], [31 - x, 31 - y]]) put(cx, cy, dark);
  // A heart with a dark outline in each top corner.
  for (const left of [2, 23]) {
    const cells = HEART.flatMap((row, y) => [...row].flatMap((c, x) => (c === '#' ? [[left + x, 3 + y]] : [])));
    for (const [x, y] of cells) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(x + dx, y + dy, dark);
    for (const [x, y] of cells) put(x, y, final ? '#ffe45c' : light);
  }
  const rects = [...grid].map(([key, color]) => {
    const [x, y] = key.split(',');
    return `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${color}"/>`;
  }).join('');
  return `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 32 32" shape-rendering="crispEdges">${rects}</svg>`)}`;
}

export const frameColors = (group) => Object.values(GROUP_FRAMES[group] ?? DEFAULT);