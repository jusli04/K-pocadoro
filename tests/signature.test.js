import test from 'node:test';
import assert from 'node:assert/strict';
import { signature } from '../src/signature.js';

test('writes any A to Z name inside its own box', () => {
  for (const name of ['Wonhee', 'Haru', 'Kim Chaewon', 'Jo-Yuri', 'Zoé']) {
    const s = signature(name);
    assert.ok(s.strokes.length > 1, name);
    for (const [x, y] of s.strokes.flat())
      assert.ok(x >= 0 && y >= 0 && x <= s.width + 1e-6 && y <= s.height + 1e-6, name);
  }
});

test('a member always signs the same way, and members differ', () => {
  assert.deepEqual(signature('Wonhee'), signature('Wonhee'));
  assert.notDeepEqual(signature('Minju'), signature('Moka'));
});

test('names in other alphabets use the fallback', () => {
  assert.equal(signature('원희'), null);
});
