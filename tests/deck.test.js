import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildDeck, versionOf } from '../scripts/build-deck.js';
import { migrate } from '../src/storage.js';

test('file names decide the version', () => {
  assert.deepEqual(
    ['album-2.jpg', 'Instagram_01.PNG', 'xmas.webp', 'signed.jpg', 'IMG_4432.jpg'].map(versionOf),
    ['album', 'selfie', 'winter', 'fansign', 'album']);
});

test('every photo becomes its own card', () => {
  const root = mkdtempSync(join(tmpdir(), 'deck-'));
  try {
    mkdirSync(join(root, 'My Group', 'Ari'), { recursive: true });
    mkdirSync(join(root, 'My Group', 'Empty'));
    for (const f of ['album-1.jpg', 'album-2.jpg', 'pet.png', 'notes.txt'])
      writeFileSync(join(root, 'My Group', 'Ari', f), '');
    const { members, skipped } = buildDeck(root);
    assert.deepEqual(skipped, ['My Group/Empty']);
    assert.deepEqual(members[0].photos, [
      { id: 'album', version: 'album', url: 'cards/local/My%20Group/Ari/album-1.jpg' },
      { id: 'album-2', version: 'album', url: 'cards/local/My%20Group/Ari/album-2.jpg' },
      { id: 'pet', version: 'pet', url: 'cards/local/My%20Group/Ari/pet.png' },
    ]);
  } finally { rmSync(root, { recursive: true }); }
});

test('frame files become the member frame, not a card', () => {
  const root = mkdtempSync(join(tmpdir(), 'deck-'));
  try {
    for (const m of ['Ari', 'Bo']) {
      mkdirSync(join(root, 'My Group', m), { recursive: true });
      writeFileSync(join(root, 'My Group', m, 'album.jpg'), '');
    }
    writeFileSync(join(root, 'My Group', 'frame.png'), '');
    writeFileSync(join(root, 'My Group', 'Ari', 'frame.webp'), '');
    const [ari, bo] = buildDeck(root).members;
    assert.equal(ari.photos.length, 1);
    assert.equal(ari.frame, 'cards/local/My%20Group/Ari/frame.webp');
    assert.equal(bo.frame, 'cards/local/My%20Group/frame.png');
  } finally { rmSync(root, { recursive: true }); }
});

test('old saves keep their cards', () => {
  assert.deepEqual(migrate({ collection: { 'haru-standard': 2, 'haru-album': 1, 'rion-signed': 1 } }).collection,
    { 'haru-album': 3, 'rion-fansign': 1 });
});