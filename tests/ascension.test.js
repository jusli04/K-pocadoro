import test from 'node:test';
import assert from 'node:assert/strict';
import { ascensionStatus, ascend } from '../src/ascension.js';
import { getCard } from '../src/cards.js';

const card = getCard('haru-fansign');
const study = (minutes, member = 'haru', c = 'haru-album') => ({ hobby: 'Study', minutes, member, card: c, name: member });

test('needs Lv 5 with the member and a spare copy of that exact card', () => {
  const ready = (sessions, collection) => ascensionStatus(card, { sessions, collection }).ready;
  assert.equal(ready([study(600)], { 'haru-fansign': 2 }), true); // any Haru card earns the time
  assert.equal(ready([study(599)], { 'haru-fansign': 2 }), false);
  assert.equal(ready([study(600)], { 'haru-fansign': 1, 'haru-album': 30 }), false);
  assert.equal(ready([study(600, 'rion')], { 'haru-fansign': 2 }), false);
});

test('ascending uses one copy, once', () => {
  const state = { sessions: [study(600)], collection: { 'haru-fansign': 3, 'haru-album': 1 }, ascended: {} };
  const next = ascend(card, state);
  assert.deepEqual(next, { collection: { 'haru-fansign': 2, 'haru-album': 1 }, ascended: { 'haru-fansign': 1 } });
  assert.throws(() => ascend(card, { ...state, ...next })); // still Lv 5
});

test('the final ascension needs Lv 10 and one more spare copy', () => {
  const state = { sessions: [study(3000)], collection: { 'haru-fansign': 2 }, ascended: { 'haru-fansign': true } };
  assert.equal(ascensionStatus(card, state).needs, 10);
  const next = ascend(card, state);
  assert.deepEqual(next, { collection: { 'haru-fansign': 1 }, ascended: { 'haru-fansign': 2 } });
  assert.equal(ascensionStatus(card, { ...state, ...next, collection: { 'haru-fansign': 9 } }).ready, false);
});