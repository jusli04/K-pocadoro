import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyPins, setPin, togglePin, highlights } from '../src/pins.js';
import { getCard } from '../src/cards.js';

test('pinning a card twice moves it instead of copying it', () => {
  const pins = setPin(setPin(emptyPins(), 0, 'a'), 3, 'b');
  assert.deepEqual(pins, ['a', null, null, 'b', null]);
  assert.deepEqual(setPin(pins, 3, 'a'), ['b', null, null, 'a', null]);
});

test('the pin button fills the first free slot, unpins, and stops at five', () => {
  assert.deepEqual(togglePin(['a', null, 'c', null, null], 'x'), ['a', 'x', 'c', null, null]);
  assert.deepEqual(togglePin(['a', 'x', 'c', null, null], 'x'), ['a', null, 'c', null, null]);
  assert.equal(togglePin(['a', 'b', 'c', 'd', 'e'], 'x'), null);
});

test('short rows show ascended, then rarest, then most copies', () => {
  const ids = ['haru-album', 'jisol-album', 'haru-pet', 'haru-winter', 'haru-fansign', 'minae-album', 'jisol-pet'];
  const state = { collection: { 'jisol-album': 9, 'haru-album': 2, 'minae-album': 1 }, ascended: { 'haru-pet': 1 } };
  assert.deepEqual(highlights(ids.map(getCard), state).map((c) => c.id),
    ['haru-pet', 'haru-fansign', 'haru-winter', 'jisol-pet', 'jisol-album']);
});
