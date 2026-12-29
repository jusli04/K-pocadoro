import test from 'node:test';
import assert from 'node:assert/strict';
import { backupName, makeBackup, readBackup, summarize } from '../src/backup.js';
import { DEFAULT_STATE } from '../src/storage.js';

const progress = {
  ...DEFAULT_STATE,
  timer: { mode: 'focus', durationMs: 1500000, remainingMs: 0, endsAt: 5 },
  collection: { 'haru-album': 2, 'seha-pet': 1 },
  ascended: { 'haru-album': 1 },
  sessions: [{ hobby: 'Study', minutes: 50, at: 1000, member: 'haru', card: 'haru-album', name: 'Haru' }],
  stage: { haru: { tries: 1, wins: { 'pop-parade': { at: 9, score: 6100 } } } },
  notes: { 'haru-album': 'first pull' },
  pins: ['haru-album'],
};

test('a backup brings everything back, except a running timer', () => {
  const { savedAt, state } = readBackup(makeBackup(progress, 77));
  assert.equal(savedAt, 77);
  assert.deepEqual(state, { ...progress, timer: null });
});

test('other files are refused with a clear message', () => {
  for (const text of ['', 'hello', '[]', 'null', '{"app":"other","state":{}}', '{"app":"pocadoro"}']) {
    assert.throws(() => readBackup(text), /isn't a Pocadoro backup/);
  }
  assert.throws(() => readBackup('{"app":"pocadoro","format":99,"state":{}}'), /newer version/);
});

test('damaged parts are dropped instead of breaking the app', () => {
  const { state } = readBackup(JSON.stringify({ app: 'pocadoro', format: 1, state: {
    collection: { 'haru-album': '<b>', 'seha-pet': 2 }, sessions: [null, { hobby: 'Study', minutes: 'x', at: 1 }], hobbies: 'no', packs: ['pack', 'gold'], stage: { haru: null },
  } }));
  assert.deepEqual(state.collection, { 'seha-pet': 2 });
  assert.deepEqual(state.sessions, []);
  assert.deepEqual(state.hobbies, DEFAULT_STATE.hobbies);
  assert.deepEqual(state.packs, ['pack']);
  assert.deepEqual(state.stage, {});
});

test('the summary counts what matters', () => {
  assert.deepEqual(summarize(progress), { minutes: 50, sessions: 1, cards: 2, wins: 1, latest: 1000 });
  assert.equal(backupName(new Date(2026, 11, 8).getTime()), 'pocadoro-backup-2026-12-08.json');
});
