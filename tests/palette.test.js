import test from 'node:test';
import assert from 'node:assert/strict';
import { extractColors, buildTheme, contrast, rgbToLab, labToRgb } from '../src/palette.js';

// A pretend photo: 60% blue, 30% dark hair, 10% red.
const photo = (parts) => parts.flatMap(([rgb, n]) => Array.from({ length: n }, () => [...rgb, 255])).flat();
const BLUE = [150, 170, 215];
const HAIR = [35, 28, 30];
const RED = [200, 40, 60];

test('colours survive the trip to OKLab and back', () => {
  for (const c of [BLUE, HAIR, RED]) assert.deepEqual(labToRgb(rgbToLab(c)), c);
});

test('finds the colours, most common first', () => {
  const found = extractColors(photo([[RED, 100], [BLUE, 600], [HAIR, 300]]));
  assert.deepEqual(found.map((c) => c.rgb), [BLUE, HAIR, RED]);
  assert.equal(found[0].share, 0.6);
});

test('the most common colour is the background, the vivid one is for buttons', () => {
  const theme = buildTheme(extractColors(photo([[BLUE, 600], [HAIR, 300], [RED, 100]])));
  assert.deepEqual(theme.bg, BLUE);
  assert.deepEqual(theme.accent, RED);
});

test('text is readable on any photo, even a single flat colour', () => {
  for (let r = 0; r <= 255; r += 51) for (let g = 0; g <= 255; g += 51) for (let b = 0; b <= 255; b += 51) {
    const t = buildTheme(extractColors(photo([[[r, g, b], 20]])));
    for (const [x, y] of [[t.bg, t.onBg], [t.accent, t.onAccent], [t.pop, t.onPop], [t.paper, t.ink]])
      assert.ok(contrast(x, y) >= 4.5, `${r},${g},${b}: ${x} with ${y}`);
  }
});
