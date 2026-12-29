import test from 'node:test';
import assert from 'node:assert/strict';
import { LIVE_MAX, MAX_TRIES, SHOWS, addTry, judge, liveScore, makeChant, recordRound, showArt, stageStatus, tripleCrown, typeable, wordCount } from '../src/shows.js';
import { getCard } from '../src/cards.js';

const card = getCard('haru-album');
const session = (minutes) => ({ hobby: 'Study', minutes, member: 'haru', card: 'haru-album', name: 'Haru' });

test('the stage opens after a first ascension, and hours become votes', () => {
  const state = { sessions: [session(600)], ascended: {} };
  assert.equal(stageStatus(card.member, [card], state).open, false);
  const now = stageStatus(card.member, [card], { ...state, ascended: { 'haru-album': 1 } });
  assert.equal(now.open, true);
  assert.equal(now.votes, 2000); // 10 hours
  assert.equal(now.next, SHOWS[0]);
});

test('sessions earn tries, up to a limit', () => {
  let stage;
  for (let i = 0; i < 9; i++) stage = addTry(stage, 'haru');
  assert.equal(stage.haru.tries, MAX_TRIES);
});

test('a win is saved once with its date, and a loss only uses the try', () => {
  const [show] = SHOWS;
  const start = addTry(undefined, 'haru');
  const lost = recordRound(start, 'haru', show, 2000, 1000, 5);
  assert.equal(lost.won, false);
  assert.deepEqual(lost.stage.haru, { tries: 0, wins: {} });
  const won = recordRound(start, 'haru', show, 2000, 4000, 5);
  assert.deepEqual(won.stage.haru, { tries: 0, wins: { [show.id]: { at: 5, score: 6000 } } });
  assert.deepEqual(recordRound(won.stage, 'haru', show, 9000, 0, 99).stage.haru.wins, won.stage.haru.wins);
});

test('enough study time wins without typing anything', () => {
  assert.equal(recordRound(undefined, 'haru', SHOWS[0], 6000, 0, 1).won, true);
});

test('typing counts most, and shouting on the beat adds the rest', () => {
  const word = { typed: 5, length: 5 };
  assert.equal(liveScore([{ ...word, timing: 1 }]), LIVE_MAX);
  assert.equal(liveScore([{ ...word, timing: 0 }]), LIVE_MAX * 0.6);
  assert.equal(liveScore([{ typed: 0, length: 5, timing: 0 }]), 0);
  assert.equal(judge(-0.05).name, 'Perfect');
  assert.equal(judge(0.5), null);
});

test('chants use only letters, and end on the member', () => {
  const who = { name: 'Haru', group: 'Velvet Orbit', members: ['Haru', 'Jisol', '원희'] };
  for (const { bpm } of SHOWS) {
    const words = makeChant(who, wordCount(bpm), () => 0.5);
    assert.equal(words.length, wordCount(bpm));
    assert.ok(words.every((w) => /^[a-z]{2,10}$/.test(w)), words.join());
    assert.equal(words.at(-1), 'haru');
  }
  assert.equal(typeable('Chloé 2'), 'chloe');
});

test('the frame carries the name and the date', () => {
  const art = showArt(SHOWS[0], 'Haru', new Date(2026, 11, 28).getTime());
  assert.match(art, /HARU/);
  assert.match(art, /2026\.12\.28/);
});

test('three wins with one member earn the Triple Crown, dated by the third', () => {
  const wins = (...list) => ({ haru: { tries: 0, wins: Object.fromEntries(list.map(([id, at]) => [id, { at, score: 1 }])) } });
  assert.equal(tripleCrown(undefined, 'haru'), null);
  assert.equal(tripleCrown(wins(['a', 1], ['b', 2]), 'haru'), null);
  assert.deepEqual(tripleCrown(wins(['c', 30], ['a', 10], ['d', 40], ['b', 20]), 'haru'), { at: 30, shows: ['a', 'b', 'c'] });
  assert.equal(tripleCrown(wins(['a', 1], ['b', 2], ['c', 3]), 'seha'), null);
  assert.match(showArt(SHOWS[0], 'Haru', 0, new Date(2026, 11, 29).getTime()), /TRIPLE CROWN 2026\.12\.29/);
  assert.doesNotMatch(showArt(SHOWS[0], 'Haru', 0), /TRIPLE/);
});
