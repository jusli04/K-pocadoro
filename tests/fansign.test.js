import test from 'node:test';
import assert from 'node:assert/strict';
import { winPercent, addEntry, enterRaffle, drawFansign } from '../src/fansign.js';
import { ALL_CARDS, getCard } from '../src/cards.js';

test('win chance starts at 30, adds 10 per loss, and stops at 100', () => {
  assert.equal(winPercent(0), 30);
  assert.equal(winPercent(1), 40);
  assert.equal(winPercent(3), 60);
  assert.equal(winPercent(20), 100);
});

test('only sessions of 25 minutes or more earn an entry', () => {
  const none = { entries: {}, losses: {} };
  assert.deepEqual(addEntry(none, 'Study', 15), none);
  assert.deepEqual(addEntry(none, 'Study', 25).entries, { Study: 1 });
});

test('a raffle uses 5 entries and only changes that hobby', () => {
  const before = { entries: { Study: 6, Coding: 2 }, losses: { Study: 1 } };
  const lost = enterRaffle(before, 'Study', () => 0.99);
  assert.equal(lost.won, false);
  assert.deepEqual(lost.raffle, { entries: { Study: 1, Coding: 2 }, losses: { Study: 2 } });
  const won = enterRaffle(before, 'Study', () => 0);
  assert.equal(won.won, true);
  assert.deepEqual(won.raffle.losses, { Study: 0 });
  assert.throws(() => enterRaffle(before, 'Coding'));
});

test('winning gives a fansign card', () => {
  assert.equal(getCard(drawFansign(ALL_CARDS, 4, () => 0)).version.id, 'fansign');
});
