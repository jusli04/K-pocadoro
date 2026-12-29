import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildDeck, readShows, versionOf } from '../scripts/build-deck.js';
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

test('photos in type folders need no renaming', () => {
  const root = mkdtempSync(join(tmpdir(), 'deck-'));
  try {
    const ari = join(root, 'My Group', 'Ari');
    mkdirSync(join(ari, 'fansign'), { recursive: true });
    mkdirSync(join(ari, 'winter'));
    writeFileSync(join(ari, 'album-1.jpg'), '');
    writeFileSync(join(ari, 'fansign', 'IMG_4432 (1).JPG'), '');
    const { members } = buildDeck(root);
    assert.deepEqual(members[0].photos.map((p) => [p.id, p.version]),
      [['album', 'album'], ['fansign-img-4432-1-jpg', 'fansign']]);
    assert.equal(members[0].photos[1].url, 'cards/local/My%20Group/Ari/fansign/IMG_4432%20(1).JPG');
  } finally { rmSync(root, { recursive: true }); }
});

test('old saves keep their cards', () => {
  assert.deepEqual(migrate({ collection: { 'haru-standard': 2, 'haru-album': 1, 'rion-signed': 1 } }).collection,
    { 'haru-album': 3, 'rion-fansign': 1 });
});

test('color.txt sets the group frame colors', () => {
  const root = mkdtempSync(join(tmpdir(), 'deck-'));
  try {
    for (const g of ['Plain', 'Colored', 'Notepad', 'Chrome']) {
      mkdirSync(join(root, g, 'Ari'), { recursive: true });
      writeFileSync(join(root, g, 'Ari', 'album.jpg'), '');
    }
    writeFileSync(join(root, 'Colored', 'color.txt'), '#7a5cff #B8FFF0\r\n');
    writeFileSync(join(root, 'Notepad', 'color.txt'), '#ff8fc7', 'utf16le');
    writeFileSync(join(root, 'Chrome', 'color.txt'), 'cyber');
    assert.equal(buildDeck(root).members.find((m) => m.group === 'Chrome').look, 'cyber');
    const colors = Object.fromEntries(buildDeck(root).members.map((m) => [m.group, m.colors]));
    assert.deepEqual(colors, { Chrome: undefined, Plain: undefined, Colored: ['#7a5cff', '#B8FFF0'], Notepad: ['#ff8fc7'] });
  } finally { rmSync(root, { recursive: true }); }
});

test('_shows adds your own music show frames, and is not a group', () => {
  const root = mkdtempSync(join(tmpdir(), 'deck-'));
  try {
    mkdirSync(join(root, '_shows'));
    writeFileSync(join(root, '_shows', 'one.webp'), '');
    writeFileSync(join(root, '_shows', 'shows.json'), JSON.stringify([{ id: 'one', name: 'One', file: 'one.webp' }, { id: 'gone', name: 'Gone', file: 'gone.webp' }]));
    assert.deepEqual(buildDeck(root), { members: [], skipped: [] });
    assert.deepEqual(readShows(root), [{ id: 'one', name: 'One', url: 'cards/local/_shows/one.webp' }]);
  } finally { rmSync(root, { recursive: true }); }
});
