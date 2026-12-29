import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSand, grainOpacity, seededRandom } from '../src/reveal.js';

const sand = (seed) => makeSand(40, 48, seededRandom(seed));
const shown = (times, progress) =>
  times.reduce((sum, t) => sum + grainOpacity(t, progress), 0) / times.length;

test('the picture is blank at the start, about half at halfway, full at the end', () => {
  const times = sand('a');
  assert.equal(shown(times, 0), 0);
  assert.ok(Math.abs(shown(times, 0.5) - 0.5) < 0.02);
  assert.equal(shown(times, 1), 1);
});

test('the same seed gives the same pattern, a new seed gives a new one', () => {
  assert.deepEqual(sand('haru-pet:3'), sand('haru-pet:3'));
  assert.notDeepEqual(sand('haru-pet:3'), sand('haru-pet:4'));
});
