import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../src/timer.js';

test('time left comes from the clock, not from ticks', () => {
  const t = T.start(T.createTimer('focus', 60_000), 1_000);
  assert.equal(T.getRemaining(t, 31_000), 30_000);
});

test('pause keeps the remaining time, resume continues from it', () => {
  let t = T.start(T.createTimer('focus', 60_000), 0);
  t = T.pause(t, 20_000);
  assert.equal(T.getRemaining(t, 999_999), 40_000);
  t = T.start(t, 100_000);
  assert.equal(T.isDone(t, 139_999), false);
  assert.equal(T.isDone(t, 140_000), true);
});

test('the card is blank at the start, full at zero, and stays up on breaks', () => {
  const t = T.start(T.createTimer('focus', 60_000), 0);
  assert.equal(T.getReveal(t, 0), 0);
  assert.equal(T.getReveal(t, 15_000), 0.25);
  assert.equal(T.getReveal(t, 60_000), 1);
  assert.equal(T.getReveal(T.createTimer('short', 60_000), 0), 1);
});

test('formats minutes and seconds', () => {
  assert.equal(T.formatTime(25 * 60_000), '25:00');
  assert.equal(T.formatTime(9_001), '00:10');
});
