import test from 'node:test';
import assert from 'node:assert/strict';
import { byHobby, dayLevel, monthDays, monthRecap, streaks } from '../src/calendar.js';

const at = (day, hour = 12, month = 11) => new Date(2026, month, day, hour).getTime();
const session = (day, minutes, more) => ({ at: at(day), minutes, hobby: 'Study', ...more });

test('sessions land on the right day, even just before midnight', () => {
  const { blanks, days } = monthDays([session(3, 25), { ...session(3, 50), at: at(3, 23.9) }, { ...session(1, 90), at: at(1, 1, 10) }], 2026, 11);
  assert.equal(blanks, 2); // 1 December 2026 is a Tuesday
  assert.equal(days.length, 31);
  assert.equal(days[2].minutes, 75);
  assert.equal(days.reduce((n, d) => n + d.minutes, 0), 75);
});

test('boxes fill in four steps', () => {
  assert.deepEqual([0, 15, 30, 60, 119, 120, 500].map(dayLevel), [0, 1, 2, 3, 3, 4, 4]);
});

test('one missed day a week keeps a streak', () => {
  const on = (...days) => days.map((d) => at(d));
  assert.deepEqual(streaks([], at(5)), { current: 0, best: 0, needsToday: false });
  assert.equal(streaks(on(1, 2, 3), at(3)).current, 3);
  assert.equal(streaks(on(1, 2, 4, 5), at(5)).current, 4); // rested on the 3rd
  assert.equal(streaks(on(1, 2, 4, 6), at(6)).current, 1); // a second rest came too soon
  assert.equal(streaks(on(1, 3, 4, 5, 6, 7, 8, 10), at(10)).current, 8); // a week apart is fine
  assert.equal(streaks(on(1, 2, 5), at(5)).best, 2); // two days off ends it
});

test('the streak says when today is the last chance', () => {
  assert.deepEqual(streaks([at(1), at(2)], at(3)), { current: 2, best: 2, needsToday: false }); // can still rest
  assert.deepEqual(streaks([at(1), at(2)], at(4)), { current: 2, best: 2, needsToday: true });
  assert.equal(streaks([at(1), at(2)], at(5)).current, 0);
  assert.equal(streaks([at(1), at(3)], at(4)).needsToday, true); // the rest day is used up
});

test('the recap only counts its own month', () => {
  const state = {
    sessions: [session(2, 50, { member: 'a', name: 'Ari', card: 'a-1' }), session(3, 60, { hobby: 'Coding', member: 'a', name: 'Ari', card: 'a-2' }), session(3, 25), { ...session(9, 500), at: at(9, 12, 10) }],
    pulls: { x: { at: at(4) }, y: { at: at(4, 12, 10) } },
    stage: { a: { tries: 0, wins: { one: { at: at(5) }, two: { at: at(5, 12, 10) } } } },
  };
  const r = monthRecap(state, 2026, 11);
  assert.deepEqual([r.minutes, r.sessions, r.studied, r.newCards, r.wins, r.streak], [135, 3, 2, 1, 1, 2]);
  assert.deepEqual(r.hobby, { hobby: 'Study', minutes: 75 });
  assert.deepEqual([r.member.name, r.member.cards], ['Ari', ['a-2', 'a-1']]);
  assert.equal(r.best.day, 3);
  assert.equal(monthRecap({ sessions: [] }, 2026, 0).best, null);
  assert.deepEqual(byHobby([]), []);
});
