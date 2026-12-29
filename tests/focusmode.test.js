import test from 'node:test';
import assert from 'node:assert/strict';
import { wantsFocus } from '../src/focusmode.js';
import { createTimer, pause, start } from '../src/timer.js';

test('focus mode only opens during a focus session, and only if you want it', () => {
  const ready = createTimer('focus', 1000);
  const running = start(ready, 0);
  assert.equal(wantsFocus({ on: true, timer: ready }), false); // not started
  assert.equal(wantsFocus({ on: true, timer: running }), true);
  assert.equal(wantsFocus({ on: undefined, timer: running }), false); // off by default
  assert.equal(wantsFocus({ on: true, timer: running, left: true }), false); // you pressed Exit
  assert.equal(wantsFocus({ on: true, timer: pause(running, 400) }), true); // stays while paused
  assert.equal(wantsFocus({ on: true, timer: start(createTimer('short', 1000), 0) }), false);
});
