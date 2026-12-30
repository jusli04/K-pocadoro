import test from 'node:test';
import assert from 'node:assert/strict';
import { TITLE_LOOKS } from '../src/titles.js';
import { contrast } from '../src/palette.js';
import { TITLES, cardStats, cardOdds, getCardLevel, longestStreak, recordPulls } from '../src/cardstats.js';
import { drawFairly } from '../src/rewards.js';
import { ALL_CARDS, getCard } from '../src/cards.js';

const at = (day, hour = 14) => new Date(2026, 11, day, hour).getTime();
const s = (id, minutes, time, hobby = 'Study') =>
  ({ hobby, minutes, at: time, card: id, member: getCard(id).member.id, name: getCard(id).member.name });

test('time on one card is separate from the member total', () => {
  const state = { collection: { 'haru-pet': 2 }, sessions: [s('haru-pet', 50, at(1)), s('haru-album', 100, at(2)), s('haru-pet', 25, at(3), 'Coding')] };
  const x = cardStats(getCard('haru-pet'), state, ALL_CARDS, 12);
  assert.equal(x.minutes, 75);
  assert.equal(x.memberMinutes, 175);
  assert.equal(x.sessions, 2);
  assert.deepEqual(x.hobbies[0], { hobby: 'Study', minutes: 50 });
  assert.equal(x.cardLevel.number, 3);
});

test('titles come from how you used the card', () => {
  const state = { collection: { 'haru-pet': 1 }, sessions: [s('haru-pet', 25, at(1, 1)), s('haru-album', 25, at(1, 6))] };
  const names = (id) => cardStats(getCard(id), state, ALL_CARDS, 12).titles.map((t) => t.name);
  assert.deepEqual(names('haru-pet'), ['Day One', 'Night Owl']);
  assert.deepEqual(names('haru-album'), ['Early Bird']);
  assert.equal(cardStats(getCard('haru-album'), state, ALL_CARDS, 12).nextTitle.name, 'Study Partner'); // Day One is taken
});

test('holiday, comeback, focus, soulmate and pity titles', () => {
  const earned = (sessions, pulls = {}) => cardStats(getCard('haru-pet'),
    { collection: { 'haru-pet': 1 }, sessions, pulls }, ALL_CARDS, 12).titles.map((t) => t.name);
  assert.ok(earned([s('haru-pet', 25, at(25))]).includes('Holiday Bias'));
  assert.ok(!earned([s('haru-pet', 25, at(24, 23))]).includes('Holiday Bias'));
  assert.ok(earned([s('haru-pet', 25, at(1)), s('haru-pet', 25, at(15))]).includes('Comeback'));
  assert.ok(!earned([s('haru-pet', 25, at(1)), s('haru-pet', 25, at(14))]).includes('Comeback'));
  const fifties = (n) => Array.from({ length: n }, (_, i) => s('haru-pet', 50, at(1 + (i % 20))));
  assert.ok(earned(fifties(5)).includes('Deep Focus'));
  assert.ok(!earned(fifties(4)).includes('Deep Focus'));
  assert.ok(earned(fifties(36)).includes('Soulmate')); // 30 hours
  assert.ok(!earned(fifties(35)).includes('Soulmate'));
  assert.ok(earned([], { 'haru-pet': { at: at(1), from: 'pity', number: 1 } }).includes('Pity Princess'));
});

test('streaks count days in a row, not sessions', () => {
  assert.equal(longestStreak([at(1), at(1, 18), at(2), at(3), at(5), at(6)]), 3);
  assert.equal(longestStreak([]), 0);
});

test('only the first pull is remembered', () => {
  const one = recordPulls({ collection: { 'haru-album': 4 } }, ['haru-pet', 'haru-album'], ['pack', 'pack'], 100);
  assert.deepEqual(one, { pulls: { 'haru-pet': { at: 100, from: 'pack', number: 5 } }, pulled: 6 });
  const two = recordPulls({ collection: { 'haru-pet': 1 }, ...one }, ['haru-pet'], ['raffle'], 200);
  assert.equal(two.pulls['haru-pet'].at, 100);
});

test('the shown odds match real pulls, and add up to 1', () => {
  const total = ALL_CARDS.reduce((sum, c) => sum + cardOdds(c, ALL_CARDS, 4), 0);
  assert.ok(Math.abs(total - 1) < 1e-9);
  let hits = 0;
  for (let i = 0; i < 40_000; i++) if (drawFairly(ALL_CARDS, Math.random, 4) === 'haru-album') hits++;
  assert.ok(Math.abs(hits / 40_000 - cardOdds(getCard('haru-album'), ALL_CARDS, 4)) < 0.01);
});

test('card levels go from 1 to 10', () => {
  assert.equal(getCardLevel(0).number, 1);
  assert.deepEqual(getCardLevel(99_999), { number: 10, minutesLeft: 0, progress: 1 });
});

test('a card wears a title only if it earned it', () => {
  const state = { collection: { 'haru-pet': 1 }, sessions: [s('haru-pet', 25, at(1, 1))] };
  const worn = (titleChoice) => cardStats(getCard('haru-pet'), { ...state, titleChoice }, ALL_CARDS, 12).worn;
  assert.equal(worn(undefined), null);
  assert.equal(worn({ 'haru-pet': 'Night Owl' }), 'Night Owl');
  assert.equal(worn({ 'haru-pet': 'Divine' }), null);
  assert.equal(worn({ 'haru-album': 'Night Owl' }), null); // another card's choice
});

test('every title has its own look, and its text is readable', () => {
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  assert.deepEqual(Object.keys(TITLE_LOOKS).sort(), TITLES.map(([name]) => name).sort());
  for (const [name, [from, to, text]] of Object.entries(TITLE_LOOKS)) {
    for (const side of [from, to]) assert.ok(contrast(rgb(side), rgb(text)) >= 4.5, name);
  }
});
