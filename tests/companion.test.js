import test from 'node:test';
import assert from 'node:assert/strict';
import { getCompanion, getLevel, phrase, formatMinutes } from '../src/companion.js';

const s = (hobby, member, minutes, card = `${member}-album`) =>
  ({ hobby, minutes, member, card, name: member.toUpperCase() });

test('the companion has the most minutes across all of their cards', () => {
  const c = getCompanion([s('Study', 'ari', 25), s('Study', 'bo', 50), s('Coding', 'ari', 50, 'ari-pet')]);
  assert.equal(c.name, 'ARI');
  assert.equal(c.minutes, 75);
  assert.equal(c.card, 'ari-pet');
});

test('each hobby has its own favourite', () => {
  const c = getCompanion([s('Study', 'ari', 100), s('Drawing', 'ari', 25), s('Drawing', 'bo', 50)]);
  assert.deepEqual(c.most.map((m) => [m.hobby, m.name]), [['Study', 'ARI'], ['Drawing', 'BO']]);
});

test('sessions without a card are ignored', () => {
  assert.equal(getCompanion([{ hobby: 'Study', minutes: 25 }]), null);
});

test('levels go up with time together', () => {
  assert.deepEqual(getLevel(0), { name: 'New friend', next: 'Study buddy', minutesLeft: 60, progress: 0 });
  assert.equal(getLevel(180).name, 'Study buddy');
  assert.equal(getLevel(180).progress, 0.5);
  assert.deepEqual(getLevel(5000), { name: 'Ult bias', next: null, minutesLeft: 0, progress: 1 });
});

test('wording works for any hobby', () => {
  assert.equal(phrase('Drawing'), 'You drew most with');
  assert.equal(phrase('Guitar'), 'Most Guitar time with');
  assert.equal(formatMinutes(125), '2 h 5 min');
});