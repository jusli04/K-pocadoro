// Music shows: a short fanchant round that wins a member a dated frame.
// This file holds the shows, the rules and the scoring. No page access.
// The round itself (beat, typing, encore) is in stage.js.
import { formatMinutes, rankMembers } from './companion.js';
import { esc } from './portrait.js';

// Win them in order. Later shows are faster and want a higher score.
const RULES = [
  { bpm: 80, target: 6000 },
  { bpm: 88, target: 7000 },
  { bpm: 96, target: 8000 },
  { bpm: 104, target: 9000 },
  { bpm: 112, target: 11000 }, // the last two are the year-end awards
  { bpm: 120, target: 14000 },
];

// Invented shows. Private decks can bring their own in cards/local/_shows.
const BUILT_IN = [
  { id: 'pop-parade', name: 'Pop Parade', colors: ['#ff9ed2', '#8a5cf0', '#fff4a8'] },
  { id: 'star-studio', name: 'Star Studio', colors: ['#3d4bff', '#17114a', '#ff5fc4'] },
  { id: 'sunday-encore', name: 'Sunday Encore', colors: ['#cbb2ff', '#6a4bc4', '#ffffff'] },
  { id: 'live-wire', name: 'Live Wire', colors: ['#20242c', '#0c0e13', '#c6ff3d'] },
  { id: 'chart-night', name: 'Chart Night Awards', colors: ['#0f5f58', '#06302e', '#ffd76a'] },
  { id: 'golden-lights', name: 'Golden Lights Awards', colors: ['#7d1026', '#26040c', '#ffd98a'] },
];
export let SHOWS = BUILT_IN.map((s, i) => ({ ...s, ...RULES[i] }));
export function useShows(list) {
  SHOWS = list.slice(0, RULES.length).map((s, i) => ({ ...s, ...RULES[i] }));
}
export const getShow = (id) => SHOWS.find((s) => s.id === id);

export const VOTES_PER_HOUR = 200;
export const LIVE_MAX = 5000;
export const MAX_TRIES = 3;
const EMPTY = { tries: 0, wins: {} };

// `cards` are all of the member's cards. The stage opens once one has ascended.
export function stageStatus(member, cards, state) {
  const { tries, wins } = state.stage?.[member.id] ?? EMPTY;
  const minutes = rankMembers(state.sessions).find((m) => m.id === member.id)?.minutes ?? 0;
  return {
    open: cards.some((c) => c.member.id === member.id && state.ascended?.[c.id]),
    votes: Math.floor((minutes * VOTES_PER_HOUR) / 60),
    next: SHOWS.find((s) => !wins[s.id]) ?? null,
    won: SHOWS.filter((s) => wins[s.id]).map((show) => ({ show, ...wins[show.id] })),
    tries,
  };
}

// Each finished session earns one try. They stop piling up at MAX_TRIES.
export function addTry(stage, memberId) {
  const now = stage?.[memberId] ?? EMPTY;
  return { ...stage, [memberId]: { ...now, tries: Math.min(MAX_TRIES, now.tries + 1) } };
}

// Uses the try and, if votes + live score reach the target, records the win.
export function recordRound(stage, memberId, show, votes, live, at) {
  const now = stage?.[memberId] ?? EMPTY;
  const score = votes + live;
  const won = score >= show.target;
  const wins = won && !now.wins[show.id] ? { ...now.wins, [show.id]: { at, score } } : now.wins;
  return { won, score, stage: { ...stage, [memberId]: { tries: Math.max(0, now.tries - 1), wins } } };
}

// The Triple Crown: three different shows won by one member. Returns the date
// of the third win and the three shows, or null.
export const CROWN_WINS = 3;
export function tripleCrown(stage, memberId) {
  const wins = Object.entries(stage?.[memberId]?.wins ?? {}).map(([id, w]) => ({ id, at: w.at })).sort((a, b) => a.at - b.at);
  return wins.length < CROWN_WINS ? null : { at: wins[CROWN_WINS - 1].at, shows: wins.slice(0, CROWN_WINS).map((w) => w.id) };
}

// ---- The chant ----

const CHEERS = ['encore', 'louder', 'shine', 'forever', 'daebak', 'fighting', 'jjang', 'number', 'lucky', 'lets', 'hearts', 'stage', 'saranghae', 'again'];
// Only a to z, so every word can be typed on any keyboard.
export const typeable = (text) => text.normalize('NFD').toLowerCase().replace(/[^a-z]/g, '');

export const wordCount = (bpm) => Math.round(30 / (240 / bpm)); // about 30 seconds, one word per bar

// Like a real fanchant: the group, then members' names and cheers in turn,
// ending on the winner-to-be.
export function makeChant({ name, group, members }, count, rng = Math.random) {
  const fits = (w) => w.length > 1 && w.length <= 10;
  const names = members.map(typeable).filter(fits);
  const cheers = CHEERS.map((w) => [rng(), w]).sort((a, b) => a[0] - b[0]).map(([, w]) => w);
  const star = fits(typeable(name)) ? typeable(name) : 'encore';
  const words = [fits(typeable(group)) ? typeable(group) : 'hello'];
  while (words.length < count - 1) {
    const i = words.length - 1;
    words.push(i % 2 === 0 && names.length ? names[(i / 2) % names.length] : cheers[Math.floor(i / 2) % cheers.length]);
  }
  return [...words.slice(0, count - 1), star];
}

// How well a shout landed. `off` is seconds from the beat.
export const TIMING = [
  { name: 'Perfect', within: 0.08, points: 1 },
  { name: 'Great', within: 0.16, points: 0.75 },
  { name: 'Good', within: 0.28, points: 0.4 },
];
export const judge = (off) => TIMING.find((t) => Math.abs(off) <= t.within) ?? null;

// Typing is worth 60% of a word and shouting on the beat 40%.
export function liveScore(results) {
  if (!results.length) return 0;
  const sum = results.reduce((total, r) => total + 0.6 * (r.typed / r.length) + 0.4 * (r.typed === r.length ? r.timing : 0), 0);
  return Math.round((sum / results.length) * LIVE_MAX);
}

// Studying more always gets you closer, even without the game.
export const hoursLeft = (votes, show) =>
  formatMinutes(Math.max(0, Math.ceil(((show.target - LIVE_MAX - votes) * 60) / VOTES_PER_HOUR)));

// ---- The frame ----

export const winDate = (at) => {
  const d = new Date(at);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('.');
};

const W = 800;
const H = 1310;
// The built-in frame: a broadcast border with a title bar, lights and a plate.
function drawnArt({ name, colors: [main, dark, bright] }) {
  const words = name.toUpperCase().split(' ');
  const split = words.length > 2 ? 2 : 1;
  const lines = [words.slice(0, split).join(' '), words.slice(split).join(' ')].filter(Boolean);
  const bars = [30, 62, 44, 86, 58, 110, 70, 46, 80, 34];
  return `<path fill-rule="evenodd" fill="${main}" d="M24 0H776L800 24V1286L776 1310H24L0 1286V24Z M96 196H470L510 156H700L752 208V1050L694 1120H470L440 1150H110L48 1088V244Z"/>
    <path fill="${dark}" d="M0 24 24 0H520L430 172H0Z M800 1286 776 1310H200L290 1172H800Z"/>
    <path fill="none" stroke="${bright}" stroke-width="7" d="M96 196H470L510 156H700L752 208V1050L694 1120H470L440 1150H110L48 1088V244Z"/>
    <g fill="${bright}"><path d="M0 520 48 470V530L0 580Z M0 620 48 570V630L0 680Z M800 700 752 750V690L800 640Z M800 800 752 850V790L800 740Z"/>
    ${bars.map((h, i) => `<rect x="${70 + i * 20}" y="${1146 - h}" width="13" height="${h}" opacity="${0.6 + (i % 3) * 0.2}"/>`).join('')}
    <path d="M700 1010q8 46 52 54-44 8-52 54-8-46-52-54 44-8 52-54Z M62 170q9 50 57 59-48 9-57 59-9-50-57-59 48-9 57-59Z"/></g>
    <g font-family="'Dela Gothic One',Impact,sans-serif" font-size="${Math.min(66, 560 / Math.max(...lines.map((l) => l.length)) * 1.25)}" fill="#fff" stroke="${dark}" stroke-width="10" paint-order="stroke" stroke-linejoin="round">${lines.map((l, i) => `<text x="34" y="${78 + i * 70}">${l}</text>`).join('')}</g>
    <rect x="628" y="50" width="136" height="60" rx="14" fill="${dark}" stroke="${bright}" stroke-width="5"/><circle cx="658" cy="80" r="10" fill="#ff4d5e"/><text x="678" y="91" font-size="32" font-weight="700" fill="#fff">LIVE</text>
    <path fill="#fff" d="M330 1190H766V1268L744 1290H290Z"/>`;
}
const DRAWN = { fill: '#1d1530', nameAt: [350, 1257, 50, 'start', 195], dateAt: [738, 1253, 30, 'end'] };

// A gold crown, 120 wide and 84 tall, with its base at y = 0.
export const CROWN = `<path fill="#ffc933" d="M-52-14-60-66-30-42 0-84 30-42 60-66 52-14Z"/><path fill="#ffe58a" d="M-52-14-60-66-30-42-26-14Z M0-84 30-42 26-14H0Z"/>
  <path fill="#d9930a" d="M-52-14H52V0H-52Z"/><circle cx="-60" cy="-68" r="7" fill="#fff3c4"/><circle cy="-86" r="8" fill="#fff3c4"/><circle cx="60" cy="-68" r="7" fill="#fff3c4"/>
  <path fill="#ff5fa8" d="M0-44 11-31 0-18-11-31Z"/>`;

// Sits on the plate: the crown on a ribbon with the date it was earned.
function crownBadge(x, bottom, at) {
  const middle = Math.max(190, Math.min(W - 190, x));
  return `<g transform="translate(${middle} ${bottom})"><path fill="#a86a00" d="M-182-30H-140V10H-182L-168-10Z M182-30H140V10H182L168-10Z"/>
    <rect x="-158" y="-40" width="316" height="40" rx="6" fill="#ffd34d" stroke="#8a5600" stroke-width="3"/><g transform="translate(0 -38) scale(.72)" stroke="#8a5600" stroke-width="3" paint-order="stroke">${CROWN}</g>
    <text y="-12" font-size="23" font-weight="700" text-anchor="middle" fill="#3a2200" font-family="Outfit,system-ui,sans-serif">TRIPLE CROWN ${winDate(at)}</text></g>`;
}

// The frame with the winner's name and the date on its plate, as inline SVG.
// `crown` is the date of the member's Triple Crown, if they have one.
export function showArt(show, name, at, crown) {
  const { fill, nameAt, dateAt } = show.url ? show : DRAWN;
  const text = ([x, y, size, anchor], words, extra) =>
    `<text x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}" ${extra}>${esc(words)}</text>`;
  const [x, y, size, anchor, room = 300] = nameAt;
  const fit = Math.round(Math.min(size, room / (0.72 * name.length))); // long names get smaller letters
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
    ${show.url ? `<image href="${esc(show.url)}" width="${W}" height="${H}" preserveAspectRatio="none"/>` : drawnArt(show)}
    <g fill="${esc(fill)}" font-family="Outfit,system-ui,sans-serif">
    ${text([x, y, fit, anchor], name.toUpperCase(), 'font-weight="700" font-style="italic" letter-spacing="1"')}
    ${text(dateAt, winDate(at), 'font-weight="700" letter-spacing="1"')}</g>
    ${crown ? crownBadge(anchor === 'middle' ? x : (x + dateAt[0]) / 2, y - size - 8, crown) : ''}</svg>`;
}
