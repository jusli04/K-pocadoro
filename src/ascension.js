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

// Every card in a group shares its frame colours. They come from, in order:
//   1. color.txt in the group's folder (private decks): one or two hex colours,
//      and the word cyber for the chrome look
//   2. this list, for the built-in groups
//   3. a colour worked out from the group's name, so new groups need no setup
export const GROUP_FRAMES = {
  'Velvet Orbit': { main: '#a06bff', light: '#f3e2ff', dark: '#3f1f7d' },
  'Static Bloom': { main: '#ff6f91', light: '#ffe6d9', dark: '#7d1f43' },
};

const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (rgb) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
const mix = (a, b, share) => {
  const other = channels(b);
  return toHex(channels(a).map((v, i) => v + (other[i] - v) * share));
};

// The same name always gives the same colour.
function colorFromName(name) {
  let hash = 0;
  for (const letter of name.trim().toLowerCase()) hash = (hash * 31 + letter.codePointAt(0)) >>> 0;
  const hue = hash % 360;
  // A bright, fairly light colour: hsl(hue, 90%, 66%) as hex.
  const channel = (n) => {
    const k = (n + hue / 30) % 12;
    return 255 * (0.66 - 0.306 * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  };
  return toHex([channel(0), channel(8), channel(4)]);
}

export function groupColors({ group, colors, look }) {
  if (look === 'cyber') {
    const [main, light] = colors ?? [];
    return { main: main ?? '#a63dff', light: light ?? '#c6ff3d', dark: '#07080f' }; // neon purple, acid green
  }
  if (!colors?.length && GROUP_FRAMES[group]) return GROUP_FRAMES[group];
  const [main, light] = colors?.length ? colors : [colorFromName(group)];
  return { main, light: light ?? mix(main, '#ffffff', 0.78), dark: mix(main, '#0c0620', 0.68) };
}

const HEART = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];

// Draws the frame on a 32 x 32 grid. CSS border-image keeps the 12 x 12 corners
// and repeats the 8 blocks between them, so one drawing fits any size.
// `final` is the Lv 10 version for members without their own art.
const PASTELS = ['#ffd1e8', '#fff2b8', '#c9f2ff', '#dccbff'];
export function frameArt(member, final = false) {
  const { main, light, dark } = groupColors(member);
  if (member.look === 'cyber') return cyberArt({ main, light }, final);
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
  return toImage(grid, 32);
}

// Turns a grid of coloured pixels into an SVG picture, one shape per colour.
function toImage(grid, size) {
  const shapes = {};
  for (const [key, color] of grid) (shapes[color] ??= []).push(`M${key.replace(',', ' ')}h1v1h-1z`);
  const paths = Object.entries(shapes).map(([color, d]) => `<path fill="${color}" d="${d.join('')}"/>`).join('');
  return `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges">${paths}</svg>`)}`;
}

// The cyber look: a chrome rail with a neon line, and spiked chrome stars that
// glitch into cyan and magenta. Drawn on a 64 x 64 grid for finer detail, so
// the corners are 24 x 24 and the 16 blocks between them repeat.
const INK = '#07080f';
const CHROME = ['#ffffff', '#dfe8f6', '#a9b8d0', '#65738f', '#2a3246', '#7f93b5', '#e9f2ff'];
function cyberArt({ main, light }, final) {
  const N = 64;
  const grid = new Map();
  const put = (x, y, color) => { if (x >= 0 && y >= 0 && x < N && y < N) grid.set(`${x},${y}`, color); };
  // Lv 10 turns the silver into black chrome that catches the neon.
  const metal = (tone, i) => (final ? mix(mix(CHROME[tone], INK, tone ? 0.42 : 0), main, i % 16 < 8 ? 0.3 : 0.5) : CHROME[tone]);
  for (let i = 0; i < N; i++) {
    // Dark bands with a thin slanted glare read as polished metal.
    const tones = [3, 1, 2, 4, 3].map((tone, depth) => {
      const at = (i + 40 - depth) % 16;
      return at < 2 ? 0 : at === 2 ? Math.max(tone - 1, 0) : tone;
    });
    const rail = [INK, ...tones.map((tone) => metal(tone, i)), INK, main];
    if (i % 16 === 1 || i % 16 === 2) rail[4] = light; // one small light per block
    rail.forEach((color, depth) => {
      if (i < depth || i > N - 1 - depth) return;
      put(i, depth, color);
      put(i, N - 1 - depth, color);
      put(depth, i, color);
      put(N - 1 - depth, i, color);
    });
  }
  // A four-point star: long thin spikes, split into light and dark facets.
  const star = (cx, cy, radius) => {
    const inside = (x, y) => Math.sqrt(Math.abs(x)) + Math.sqrt(Math.abs(y)) <= Math.sqrt(radius);
    const cells = [];
    for (let y = -radius; y <= radius; y++) for (let x = -radius; x <= radius; x++) if (inside(x, y)) cells.push([x, y]);
    for (const [x, y] of cells) { // the glitch: two ghosts, pulled apart
      const ghost = (gx, color) => { if (gx < 24 || gx >= N - 24) put(gx, cy + y, color); }; // stay in the corner
      if (y % 3 === 0) ghost(cx + x - 3, '#36f1ff');
      else ghost(cx + x + 3, '#ff3df2');
    }
    for (const [x, y] of cells) for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) put(cx + x + dx, cy + y + dy, INK);
    for (const [x, y] of cells) {
      const facet = x === 0 || y === 0 ? 0 : (x < 0) === (y < 0) ? (x < 0 ? 1 : 4) : (y < 0 ? 5 : 2);
      put(cx + x, cy + y, metal(facet, x + y + 32));
    }
    put(cx, cy, main);
  };
  // Every corner has a chrome thorn running along both edges.
  const far = N - 1;
  for (const flip of [(x, y) => [x, y], (x, y) => [far - x, far - y], (x, y) => [far - x, y], (x, y) => [x, far - y]]) {
    const set = (x, y, color) => put(...flip(x, y), color);
    for (let k = 0; k < 16; k++) for (let w = 0; w < Math.ceil((16 - k) / 3); w++) {
      const color = w === 0 ? metal(0, k) : metal(3, k);
      set(8 + k, 8 + w, color);
      set(8 + w, 8 + k, color);
      set(8 + k, 8 + Math.ceil((16 - k) / 3), INK);
      set(8 + Math.ceil((16 - k) / 3), 8 + k, INK);
    }
    if (flip(0, 0)[1] === 0) for (const k of [2, 5, 8]) for (const dx of [0, 1]) for (const dy of [0, 1]) set(13 + k + dx, 13 + dy, k === 8 ? main : light);
  }
  star(11, 11, 11);
  star(N - 12, N - 12, 11);
  return toImage(grid, N);
}

// The colours of the pixels that fly in when a card ascends.
export const frameColors = (member) => [...Object.values(groupColors(member)),
  ...(member.look === 'cyber' ? ['#ffffff', '#a9b8d0', '#36f1ff', '#ff3df2'] : [])];
